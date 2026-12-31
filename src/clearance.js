import {Vector3,Matrix3,Matrix4,MathUtils} from 'three'
import {garments} from './garments.js'
import {Surface} from './surface.js'
import {settleDetails} from './edging.js'

const {clamp,smoothstep}=MathUtils
const vec=(x,y,z)=>new Vector3(x,y,z)
const TAU=Math.PI*2

// Shell spacings are design tolerances in metres, not a simulated textile
// modulus. Surface thickness, ease and stiffness travel with the fabric.
const cloth={
  wool:[.0023,.65],cable:[.0044,.38],rib:[.0029,.41],velvet:[.0026,.58],
  denim:[.0017,.67],jersey:[.0016,.34],silk:[.0007,.23],cotton:[.0015,.52]
}
export function clearanceProfile(id){
  const g=garments[id],[thickness,stiffness]=cloth[g.yarn]
  const ease=Math.max(...g.ease)*.001
  return {thickness,stiffness,skin:thickness+.0008,move:clamp(ease*.84+.008,.011,.031)}
}

// A correction is measured in posed space and applied to the rest mesh.
// Use the inverse linear part of the actual four-bone blend, not the
// inverse of the strongest bone. Work in actor coordinates throughout.
export function unskin(mesh){
  if(!mesh.isSkinnedMesh)return (_,delta)=>delta
  const {skinIndex,skinWeight}=mesh.geometry.attributes
  const {bones,boneInverses}=mesh.skeleton
  const blend=new Matrix3(),world=new Matrix4()
  const joint=bones.map((b,i)=>new Matrix3().setFromMatrix4(world
    .multiplyMatrices(mesh.bindMatrixInverse,b.matrixWorld)
    .multiply(boneInverses[i]).multiply(mesh.bindMatrix)))
  return (i,delta)=>{
    blend.elements.fill(0)
    for(let j=i*4;j<i*4+4;j++)if(skinWeight.array[j]){
      const m=joint[skinIndex.array[j]].elements
      for(let k=0;k<9;k++)blend.elements[k]+=m[k]*skinWeight.array[j]
    }
    if(Math.abs(blend.determinant())<.018)return delta.set(0,0,0)
    return delta.applyMatrix3(blend.invert())
  }
}

// Wrap a depth grid around the posed skeleton. Vertical coordinates follow
// the bones, horizontal coordinates are azimuth. Across the rear seam we
// rasterise each triangle into both boundary tiles. No camera dependency.
class Shell extends Surface {
  constructor(origin,end,min,max,size=128){
    const up=end.clone().sub(origin).normalize()
    const forward=vec(0,0,1)
    if(Math.abs(up.z)>.93)forward.set(1,0,0)
    const right=vec().crossVectors(up,forward).normalize()
    super(origin,forward,1,size)
    this.right=right
    this.up=up
    this.forward=vec().crossVectors(right,up).normalize()
    this.min=min
    this.step=(size-1)/(max-min)
    this.test=vec()
  }
  project(pt,q){
    const rel=this.temp.subVectors(pt,this.center)
    const x=rel.dot(this.right),z=rel.dot(this.forward)
    return q.set((Math.atan2(x,z)/TAU+.5)*(this.size-1),(rel.dot(this.up)-this.min)*this.step,Math.hypot(x,z))
  }
  triangle(a,b,c){
    const n=this.size-1
    if(Math.max(a.x,b.x,c.x)-Math.min(a.x,b.x,c.x)<n*.5)return super.triangle(a,b,c)
    a=a.clone();b=b.clone();c=c.clone()
    for(const q of [a,b,c])if(q.x<n*.5)q.x+=n
    if(Math.max(a.x,b.x,c.x)-Math.min(a.x,b.x,c.x)>=n*.5)return
    super.triangle(a,b,c)
    a.x-=n;b.x-=n;c.x-=n
    super.triangle(a,b,c)
  }
  radial(pt,out){
    out.subVectors(pt,this.center)
    return out.addScaledVector(this.up,-out.dot(this.up)).normalize()
  }
}

// Dense export panels and their coarser clearance driver have different
// silhouettes. Measure the last third of the shirt again against the actual
// trousers (including pocket thickness). Smooth over angles so seams, button
// placket and hem all receive the same ease, even across different UV islands.
export function sweepHem(actor,outer,rest){
  const hip=actor.rest.Hips.point.y
  const center=vec(0,hip,.024)
  const belt=new Shell(center,vec(0,hip+.3,.024),-.139,.134,96)
  const inRange=p=>p.y>hip-.185&&p.y<hip+.164
  for(const mesh of [actor.bottom,actor.welts])if(mesh)
    belt.add(mesh,inRange,false)
  const n=belt.size-1
  const indices=[],radius=new Float32Array(n)
  const q=vec(),grid=vec(),p=outer.geometry.attributes.position
  for(let i=0;i<p.count;i++){
    if(rest[i*3+1]>hip+.167||Math.abs(rest[i*3])>.213)continue
    q.fromBufferAttribute(p,i)
    const t=belt.project(q,grid).x
    const gap=belt.gap(q)
    const j=Math.round(t)%n
    if(gap<.005&&gap>-.043)radius[j]=Math.max(radius[j],.006-gap)
    indices.push(i)
  }
  const ease=new Float32Array(n)
  for(let i=0;i<n;i++)for(let j=-9;j<=9;j++)
    ease[i]=Math.max(ease[i],radius[(i+n+j)%n]*Math.exp(-j*j/19))
  for(const i of indices){
    q.fromBufferAttribute(p,i)
    const t=belt.project(q,grid).x,j=Math.floor(t)
    const amount=MathUtils.lerp(ease[j%n],ease[(j+1)%n],t-j)
    if(!amount)continue
    const d=amount*(1.-smoothstep(rest[i*3+1],hip-.024,hip+.144))
    const scale=1+d/Math.max(.077,grid.z)
    p.setXYZ(i,q.x*scale,q.y,center.z+(q.z-center.z)*scale)
  }
}

function anchors(a){
  const positions=new Map()
  return key=>{
    if(!positions.has(key))positions.set(key,a.root.worldToLocal(a.bones[key].getWorldPosition(vec())))
    return positions.get(key)
  }
}

// Apply a continuous clearance field to triangles in a covered region.
// The smoothing step shares displacements across UV splits and adjacent
// vertices. An open collar, a cropped edge and the sewn waistband are
// allowed to end without dragging nearby visible skin along with them.
function resolve(a,layer,test,stats){
  const {p,g,mesh}=layer
  const inv=unskin(mesh),deform=new Map(),sum=new Map(),pt=vec(),move=vec()
  const ix=g.index.array,seen=new Set(ix)
  const profile=clearanceProfile(mesh.name.slice(8))
  const key=i=>Math.round(10000*p.getX(i))*1e9+Math.round(10000*p.getY(i))*30000+Math.round(10000*p.getZ(i))
  const keys=new Map()
  for(const i of seen){
    pt.fromBufferAttribute(p,i)
    move.set(0,0,0)
    if(!test(i,pt,move,profile))continue
    const k=key(i)
    keys.set(i,k)
    if(move.lengthSq()<1e-10)continue
    const amount=move.length()
    stats.candidates++
    stats.overlap=Math.max(stats.overlap,amount)
    inv(i,move).clampLength(0,profile.move)
    if(!deform.has(k)||deform.get(k).lengthSq()<move.lengthSq())deform.set(k,move.clone())
  }
  if(!deform.size)return []
  for(let j=0;j<ix.length;j+=3){
    const a=keys.get(ix[j]),b=keys.get(ix[j+1]),c=keys.get(ix[j+2])
    if(!(deform.has(a)||deform.has(b)||deform.has(c)))continue
    for(let k=0;k<3;k++){
      const id=keys.get(ix[j+k])
      if(id===undefined)continue
      let avg=sum.get(id)
      if(!avg){avg={v:vec(),n:0};sum.set(id,avg)}
      for(let z=1;z<=2;z++){
        const d=deform.get(keys.get(ix[j+(k+z)%3]))
        if(d)avg.v.add(d)
        avg.n++
      }
    }
  }
  const rows=[]
  for(const [i,k] of keys){
    const avg=sum.get(k),own=deform.get(k)
    if(!avg&&!own)continue
    if(own)move.copy(own)
    else move.set(0,0,0)
    if(avg)move.lerp(avg.v.clone().multiplyScalar(1/avg.n),own?.07:.42+.30*profile.stiffness)
    if(move.lengthSq()<1e-11)continue
    pt.fromBufferAttribute(p,i)
    rows.push([i,pt.x,pt.y,pt.z,pt.x+move.x,pt.y+move.y,pt.z+move.z])
    stats.resolved++
    stats.travel=Math.max(stats.travel,move.length())
  }
  return rows
}

function measure(a,pose){
  const [top,bottom]=a.fabric
  const upper=garments[a.config.clothes[0]],lower=garments[a.config.clothes[1]]
  const hip=a.rest.Hips.point.y,neck=a.rest.Neck.point.y
  const stats={pose:pose.id,candidates:0,resolved:0,overlap:0,travel:0}
  a.root.updateMatrixWorld(true)
  const bone=anchors(a)
  const body=a.root.getObjectByName('body')
  const origin=bone('Hips'),axis=bone('Spine2')
  const skin=new Shell(origin,axis,-.24,neck-hip+.14,144)
  const {skinIndex:ids,skinWeight:w}=body.geometry.attributes
  const reach=body.skeleton.bones.map(b=>/Arm|Hand|Finger/.test(b.name))
  // The hips-to-chest axis runs behind the nape when extended past the
  // shoulder blades. A stand needs a local axis through the actual neck.
  // Otherwise the rear seam gets pushed *into* the neck as the chest turns.
  const neckShell=upper.collar?new Shell(axis,bone('Neck'),.018,.286,96):null
  const torso=(p,i)=>{
    if(Math.abs(p.x)>=.235||p.y<hip-.19||p.y>=neck+.095)return false
    // A torso ray may otherwise strike the near arm first, especially
    // with a bare shoulder or a hand on the hip. These triangles belong
    // to the moving limb and cannot define chest thickness.
    let influence=0
    for(let j=i*4;j<i*4+4;j++)if(reach[ids.array[j]])influence+=w.array[j]
    return influence<.14
  }
  skin.add(body,torso)
  neckShell?.add(body,(p,i)=>p.y>neck-.221&&torso(p,i))
  // Only the lower shell near the seat can actually cross a coat hem.
  // Exclude the lifted knee in front and the free hanging arms at the side.
  const overlap=upper.cropBelow&&neck-upper.cropBelow<hip+.089
  // An outer coat must clear the belt outwards. A tucked blouse has the
  // opposite constraint when the seat rotates under its hidden hem. Take
  // a vertical section of the *posed* skirt, independent of its pattern.
  const tucked=pose.seated&&lower.closed&&upper.layer==='tucked'&&a.seatSkirt
  const rim=tucked?tucked.geometry.attributes.position.getY(0):0
  const belt=tucked?new Shell(origin,origin.clone().add(vec(0,1,0)),-.19,.18,152)
    :(upper.layer==='outer'||overlap)?new Shell(origin,axis,-.24,.31):null
  if(belt){
    const inner=pose.seated&&lower.closed?a.seatSkirt:bottom.mesh
    belt.add(inner,p=>Math.abs(p.x)<.26&&p.y>hip-.185&&p.y<hip+.152&&p.z<.234)
  }
  const lining=clearanceProfile(lower.id)
  const probe=vec()
  const ring=new Set(a.ring.map(s=>s.i))
  const topRows=resolve(a,top,(i,q,d,cloth)=>{
    const x=Math.abs(q.x),h=q.y-hip
    if(h<-.218||q.y>neck+.057||x>.235)return false
    if(top.g.attributes.clothFrame.getW(i)>.32)return false
    if(upper.layer==='tucked'&&!tucked&&h<.057)return false
    top.mesh.getVertexPosition(i,probe)
    if(tucked&&probe.y<rim-.002){
      const distance=belt.gap(probe)
      // Keep a small reserve for the curved high-resolution render patch
      // and the adjacent seam. Never pull a sleeve or exposed edge in.
      if(!Number.isFinite(distance)||distance>.052)return false
      const depth=distance+cloth.thickness+lining.thickness+.0036
      const amount=Math.max(0,depth)*smoothstep(rim-probe.y,.002,.023)
      if(amount)belt.radial(probe,d).multiplyScalar(-amount)
      return true
    }
    const patch=neckShell&&q.y>neck-.116&&x<.141?neckShell:skin
    const gap=patch.gap(probe)
    let amount=gap>-.018?cloth.skin-gap:0
    if(belt&&!tucked&&h<.201){
      const depth=belt.gap(probe)
      const target=cloth.thickness+lining.thickness+.00135
      if(depth>-.040)amount=Math.max(amount,target-depth)
    }
    if(amount>0){
      const taper=1-smoothstep(x,.185,.237)
      patch.radial(probe,d).multiplyScalar(amount*taper)
    }
    return true
  },stats)
  // Inside seams of relaxed trousers must separate even when the ankles
  // touch. Sample the opposing leg in the y/z plane. Do not squeeze fabric
  // just because the legs overlap from one particular view.
  let legs
  if(!lower.paired&&!pose.seated){
    legs=[-1,1].map(s=>{
      const patch=new Surface(vec(0,hip-.532,.018),vec(-s,0,0),1.02,112)
      patch.add(bottom.mesh,p=>p.y<hip-.118&&p.x*s>.003)
      return patch
    })
  }
  const bottomRows=pose.seated&&lower.closed?[]:resolve(a,bottom,(i,q,d,cloth)=>{
    const h=q.y-hip
    if(ring.has(i)||Math.abs(q.x)>.246)return false
    if(h<-.15&&!legs)return false
    bottom.mesh.getVertexPosition(i,probe)
    if(pose.seated&&a.seat&&probe.y<hip-a.seat.height+.031)return false
    if(h>=-.15){
      const gap=skin.gap(probe)
      if(gap<cloth.skin&&gap>-.014)skin.radial(probe,d).multiplyScalar(cloth.skin-gap)
    }
    if(legs&&h<-.18&&Math.abs(probe.x)<.065){
      const s=q.x<0?-1:1
      const gap=legs[s<0?1:0].gap(probe)
      if(gap<cloth.thickness*2&&gap>-.055)
        d.x+=s*(cloth.thickness*2-gap)*.51*(1-smoothstep(h,-.242,-.18))
    }
    return true
  },stats)
  return {topRows,bottomRows,stats}
}

function apply(a,data,offset){
  if(!data)return
  for(const [layer,list,notions] of [[a.fabric[0],data.topRows,a.edging],[a.fabric[1],data.bottomRows,a.welts]]){
    if(!list.length)continue
    for(const row of list)layer.p.setXYZ(row[0],row[offset],row[offset+1],row[offset+2])
    layer.p.needsUpdate=true
    layer.g.computeVertexNormals()
    settleDetails(notions)
  }
}

export function resetClearance(a){
  a.contactFit={active:null,cache:new Map()}
}
export function releaseContact(a,pose){
  const entry=a.contactFit
  if(entry.active&&entry.active.stats.pose!==pose.id){
    apply(a,entry.active,1)
    entry.active=null
  }
}
export function fitContact(a,pose){
  const entry=a.contactFit
  if(entry.active)return
  if(!entry.cache.has(pose.id))entry.cache.set(pose.id,measure(a,pose))
  entry.active=entry.cache.get(pose.id)
  apply(a,entry.active,4)
}
