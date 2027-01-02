import * as T from 'three'
import {Surface} from './surface.js'
import {wornUpper} from './shirts.js'
import {placeBow} from './ribbon.js'

import {jewel,cable,polish} from './goldsmith.js'

function decorate(parent,geometry,mat,x=0,y=0,z=0){
  const mesh=new T.Mesh(geometry,mat)
  mesh.position.set(x,y,z)
  parent.add(mesh)
  return mesh
}
function chain(parent,points,width,material,block){
  const path=new T.CatmullRomCurve3(points.map(a=>new T.Vector3(...a)))
  path.arcLengthDivisions=440
  // A very thin core keeps the distant chain continuous at subpixel sizes.
  const line=decorate(parent,new T.TubeGeometry(path,144,.425*width,6),material)
  line.add(cable(block,path,material,width))
  return line
}

function pieces(m,cut,block) {
  const lobes=new T.Group(),pendant=new T.Group(),mounts=[]
  function mount(sign,upper=false){
    const pivot=new T.Group()
    const setting=new T.Group()
    pivot.name=(upper?'helix':'lobe')+'-'+(sign<0?'R':'L')
    pivot.add(setting)
    lobes.add(pivot)
    mounts.push({sign,upper,pivot,setting,hanging:!upper&&cut!=='stud'})
    return setting
  }
  for(const sign of [-1,1]){
    const ear=mount(sign)
    if(!block)continue
    const key=m?cut==='signature'?(sign<0?'M_hoop_long':'M_hoop'):
      cut==='drop'&&sign>0?'M_hoop':'M_'+cut:'F_'+cut
    const ornament=jewel(block,key)
    ornament.rotation.y=sign*(cut==='stud'?.74:cut==='drop'?.64:.82)
    ear.add(ornament)
    if(m&&cut==='signature'){
      const helix=jewel(block,'M_helix')
      helix.rotation.y=sign*1.12
      mount(sign,true).add(helix)
    }
  }
  return {lobes,pendant,cut,mounts,male:m,fitted:new Map()}
}

const gravity=new T.Vector3(0,-1,0),towards=new T.Vector3(),rotation=new T.Quaternion()
export function hangEarrings(actor){
  if(!actor.jewelry.lobes.visible)return
  for(const {hanging,pivot,setting} of actor.jewelry.mounts){
    if(!hanging)continue
    pivot.getWorldQuaternion(rotation)
    towards.copy(gravity).applyQuaternion(rotation.invert())
    setting.quaternion.setFromUnitVectors(gravity,towards)
    setting.updateMatrixWorld(true)
  }
}

// Project onto the front of this particular neckline after fitting. Work in
// millimetres from the eyes so every style can share the same pendant design.
function neckline(actor,pendant){
  // Millimetres in the moving chest frame. Each pose is fitted against
  // skinned surfaces once. Keep the visible lapels, buttons and pendants
  // separate from the lower-resolution mesh used for fitting the body.
  const patch=new Surface(new T.Vector3(0,-215,0),new T.Vector3(0,0,1),300,263)
  const inverse=pendant.matrixWorld.clone().invert(),transform=new T.Matrix4()
  const sample=new T.Vector3()
  const skin=actor.model?.skin.mesh
  for(const mesh of [skin??actor.root.getObjectByName('body'),...wornUpper(actor)]){
    transform.multiplyMatrices(inverse,mesh.matrixWorld)
    patch.add({
      material:skin?mesh.material:null,
      // The portrait and body meet just above the collar. Recover the
      // unmasked neckline from the bind mesh for this contact pass.
      geometry:mesh===skin?{attributes:mesh.geometry.attributes,index:{
        array:actor.model.asset.buffers['skin.t'],count:actor.model.asset.buffers['skin.t'].length
      }}:mesh.geometry,
      getVertexPosition(i,p){return mesh.getVertexPosition(i,p).applyMatrix4(transform)}
    },p=>p.y>actor.eyeY-.383&&p.y<actor.eyeY-.058&&Math.abs(p.x)<.142&&p.z>(skin?-.15:-.049))
  }
  return (x,y)=>Math.max(-143,-patch.gap(sample.set(x,y,0)))
}

// Extract a horizontal slice through the nape in the moving chest frame.
// Work from the unmasked topology so a high collar cannot replace the neck
// with an unrelated shoulder triangle. The final two links turn into the
// visible front chain, keeping their pitch continuous across the shoulder.
function collarArc(actor,pendant,height){
  const body=actor.model?.skin.mesh??actor.root.getObjectByName('body')
  const inverse=pendant.matrixWorld.clone().invert().multiply(body.matrixWorld)
  const positions=body.geometry.attributes.position,ix=actor.model?.asset.buffers['skin.t']??actor.baseIndex
  const m=actor.male,level=-height+(m?12:9)
  const memo=new Array(positions.count)
  const point=i=>{
    if(memo[i]!==undefined)return memo[i]
    const dy=actor.eyeY-positions.getY(i)
    if(dy<.065||dy>.222||Math.abs(positions.getX(i))>.142)return memo[i]=null
    return memo[i]=body.getVertexPosition(i,new T.Vector3()).applyMatrix4(inverse)
  }
  const cuts=[],sides=[]
  if(actor.model)for(const sign of [-1,1]){
    const view=new Surface(new T.Vector3(0,-height,-106),new T.Vector3(sign,0,0),198,119)
    const cache=[]
    sides.push({view,map:(i,p)=>cache[i]??=view.project(p,new T.Vector3())})
  }
  function cross(p,q){
    if((p.y<level)===(q.y<level))return
    const t=(level-p.y)/(q.y-p.y)
    const z=T.MathUtils.lerp(p.z,q.z,t)
    if(z<-32)cuts.push([T.MathUtils.lerp(p.x,q.x,t),z])
  }
  for(let i=0;i<ix.length;i+=3){
    const a=point(ix[i]);if(!a)continue
    const b=point(ix[i+1]),c=point(ix[i+2]);if(!b||!c)continue
    cross(a,b);cross(b,c);cross(c,a)
    for(const {view,map} of sides)view.triangle(map(ix[i],a),map(ix[i+1],b),map(ix[i+2],c))
  }
  const x=c=>c[0],z=c=>c[1]
  const low=Math.min(...cuts.map(z)),high=Math.max(...cuts.map(z))
  const nominal=m?116:103
  const cx=cuts.length?T.MathUtils.clamp((Math.min(...cuts.map(x))+Math.max(...cuts.map(x)))*.5,-9,9):0
  const cz=cuts.length?T.MathUtils.clamp(.5*(low+high),-nominal-10,-nominal+10):-nominal
  const polar=cuts.map(([x,z])=>[Math.atan2(x-cx,cz-z),Math.hypot(x-cx,z-cz)])
    .sort((a,b)=>a[0]-b[0])
  if(polar.length>=6){
    polar.unshift([polar.at(-1)[0]-2*Math.PI,polar.at(-1)[1]])
    polar.push([polar[1][0]+2*Math.PI,polar[1][1]])
  }
  function at(angle){
    let r=m?58:47
    const j=polar.findIndex(([q])=>q>angle)
    if(j>0){
      const [t,b]=polar[j-1],[u,c]=polar[j]
      if(u-t<1.07)r=T.MathUtils.lerp(b,c,(angle-t)/(u-t))
    }
    const d=T.MathUtils.clamp(r,m?41:32,m?77:62)+(actor.model?3.75:2.32)
    return [cx+Math.sin(angle)*d,level,cz-Math.cos(angle)*d]
  }
  return {back:at(0),keep(p,surface,k){
    const patch=sides[+(p.x>cx)].view
    const side=patch.gap(p)
    if(!Number.isFinite(side))return
    const front=p.z>cz+20?p.z-surface(p.x,p.y):-Infinity
    if(front>side&&Math.abs(p.x-cx)<(m?49:36)){
      p.z+=k*T.MathUtils.clamp(1.78-front,0,2.5)
    }else if(p.z>cz-31&&front<2.7){
      p.addScaledVector(patch.n,k*T.MathUtils.clamp(2.26-side,0,2.5))
    }
  },side(s,front){
    const arc=[.38,.79,1.22,1.53].map(t=>at(s*t))
    // Keep a stand collar between the chain and the viewer at the back.
    arc[1][1]-=.29
    arc[2][1]-=1.28
    const last=arc[3]
    last[0]=actor.model?s*Math.max(Math.abs(last[0]),Math.abs(front[0])+1.1):T.MathUtils.lerp(last[0],front[0],.28)
    last[1]=T.MathUtils.lerp(last[1],front[1],.48)
    last[2]=Math.min(front[2]-3.5,T.MathUtils.lerp(last[2],front[2],.26))
    if(actor.model){
      // Extra stations wrap the thin outer wall close to the ears.
      arc.splice(2,0,at(s*1.014))
      arc.splice(4,0,at(s*1.405))
      // Begin the descent behind the side of the neck. Two lengths part
      // gradually at this point instead of doubling up over the shoulder.
      for(let j=0;j<arc.length;j++){
        const u=(j+1)/arc.length
        arc[j][1]=T.MathUtils.lerp(level,front[1],u*u*.93)
      }
    }
    return arc
  }}
}

// Walk a smooth arc around the sides of the moving throat. A single
// straight segment between the horizontal collar ring and the hanging
// front makes a right angle, especially with the shorter double chain.
function softenArc(ctrl,collar,surface){
  const path=new T.CatmullRomCurve3(ctrl.map(p=>new T.Vector3(...p)),true)
  path.arcLengthDivisions=360
  const n=120,ring=path.getSpacedPoints(n).slice(0,n),mid=n/2
  const d=new T.Vector3(),old=ring.map(p=>p.clone())
  // Preserve the front pendant and the rise over a fitted lapel. Only
  // relax the curves over the nape and sides, projecting back outside
  // the skin after each pass. The result is cached for this outfit/pose.
  for(let pass=0;pass<52;pass++){
    for(let i=0;i<n;i++)old[i].copy(ring[i])
    for(let i=0;i<ring.length;i++){
      const weight=T.MathUtils.smoothstep(Math.abs(i-mid)/mid,.21,.43)
      if(weight===0)continue
      const p=ring[i]
      d.addVectors(old[(i+n-1)%n],old[(i+1)%n]).multiplyScalar(.5)
      p.lerp(d,.73*weight)
      collar.keep(p,surface,weight)
    }
  }
  return [...ring.map(p=>p.toArray()),ring[0].toArray()]
}

function drapeChains(actor,pendant){
  const block=actor.atelier?.get('jewels')
  if(!block)return
  const m=actor.male,mat=m?polish.platinum:polish.gold,surface=neckline(actor,pendant)
  // The chain bridges the space between the lapels, hanging under gravity.
  const open=['top_shirt','top_jacket','top_blouse','top_cardigan'].includes(actor.config.clothes[0])
  const suit=/suit|tux/.test(actor.config.clothes[0])
  const choice=actor.config.chainStyle
  const width=m?open?48:59:actor.model?47:51
  const height=m?(open||suit?147:138):134
  const collar=collarArc(actor,pendant,height)
  for(const k of choice==='plain'?[0]:choice==='coin'?[1]:[0,1]){
    const drop=(m?243+23*k:177+21*k)-height
    const points=[]
    for(let i=-30;i<=30;i++){
      const t=i/30,u=Math.abs(t)
      const x=width*t*(1+(open?.51:.73)*(1-u))
      const y=-height-drop*(1-Math.pow(u,m?1.43:1.6))
      const back=(m?-84:-80)-23*Math.pow(u,4)
      // A moving shoulder drags the tips of a collar more than it moves
      // the sternum. Sample diagonally as well as across the centreline.
      let z=Math.max(back,surface(x,y))
      if(actor.model){
        for(const s of [-1,1])z=Math.max(z,
          surface(x+s*1.55,y),surface(x,y+s*1.85),
          surface(x+s*2.2,y+1.8)-.72,surface(x+s*2.2,y-1.8)-.72)
      }else for(const s of [-1,1])z=Math.max(z,
        surface(x+s*3,y),surface(x,y+s*3.9),
        surface(x+s*5.4,y+4)-.9,surface(x+s*5.4,y-4)-.9)
      const allowance=actor.model?(m?1.68:1.48)+1.04*u*u:m?2.56+2.87*u*u:2.19+2.16*u*u
      points.push([x,y,z+allowance])
    }
    // A chain spans hollows. Constrain the slope first, then smooth without
    // cutting through any high point of a collar or a button placket.
    for(let pass=0;pass<2;pass++){
      points.reverse()
      for(let i=1;i<points.length;i++){
        const [x,y,z]=points[i-1],p=points[i]
        p[2]=Math.max(p[2],z-(actor.model?1.43:.89)*Math.hypot(x-p[0],y-p[1]))
      }
    }
    for(let pass=0;pass<9;pass++){
      const depth=points.map(p=>p[2])
      for(let i=1;i<points.length-1;i++){
        points[i][2]=Math.max(depth[i],.5*(depth[i+1]+depth[i-1]))
      }
    }
    const [x,y,z]=points[30]
    const arch=[collar.back,...collar.side(-1,points[0]),...points,
      ...collar.side(1,points[60]).reverse()]
    const path=actor.model?softenArc(arch,collar,surface):[...arch,collar.back]
    const line=chain(pendant,path,m?1.07:.91,mat,block)
    line.castShadow=true
    if(k){
      const kind=choice==='coin'?(m?'medal_0':'medal_1'):m?'tag':'pear'
      const charm=jewel(block,kind)
      charm.position.set(x,y,z+1)
      charm.rotation.x=-Math.atan2(Math.max(1,surface(x,y-23)+3.38-z),23)
      pendant.add(charm)
    }else if(!m&&choice!=='plain'){
      for(let j=0;j<=20;j++){
        const p=line.geometry.parameters.path.getPointAt(.29+j*.021)
        decorate(pendant,new T.SphereGeometry(1.58,10,8),mat,...p.toArray())
      }
    }
  }
}

// A change in the armature or clothes invalidates the glass and chain
// positions. Keep a small rack of ready fitted pieces for repeated poses
// (e.g. switching between the wardrobe and the desktop).
function clearChains(jewelry){
  jewelry.pendant.removeFromParent()
  for(const group of jewelry.fitted.values()){
    group.removeFromParent()
    group.traverse(child=>{
      if(child.isInstancedMesh)child.dispose()
      child.geometry?.dispose()
    })
  }
  jewelry.fitted.clear()
  jewelry.pose=null
}

export function layChains(actor){
  const j=actor.jewelry,pose=actor.config.pose||'idle'
  if(!j||actor.config.necklace===false||j.pose===pose)return
  const old=j.pendant
  let next=j.fitted.get(pose)
  const fit=!next
  if(fit){
    next=new T.Group()
    j.fitted.set(pose,next)
  }
  if(next!==old){
    next.position.copy(old.position)
    next.quaternion.copy(old.quaternion)
    next.scale.copy(old.scale)
    old.removeFromParent()
    actor.bones.Spine2.add(next)
  }
  j.pendant=next
  j.pose=pose
  next.visible=true
  next.updateWorldMatrix(true,true)
  if(fit)drapeChains(actor,next)
}

export function adorn(actor){
  const cut=actor.config.earStyle||'signature'
  if(actor.jewelry?.cut!==cut||actor.jewelry?.male!==actor.male){
    if(actor.jewelry){
      clearChains(actor.jewelry)
      for(const part of [actor.jewelry.lobes]){
        part.removeFromParent()
        part.traverse(m=>m.geometry?.dispose())
      }
    }
    actor.jewelry=pieces(actor.male,cut,actor.atelier?.get('jewels'))
  }
  const place=(item,joint)=>{
    const {point,w}=actor.rest[joint]
    const inv=w.clone().invert()
    item.position.set(0,actor.eyeY,actor.eyes.geometry.boundingBox.max.z).sub(point).applyQuaternion(inv)
    item.quaternion.copy(inv)
    item.scale.setScalar(.001)
    actor.bones[joint].add(item)
  }
  placeBow(actor,place)
  const {lobes,pendant}=actor.jewelry
  place(lobes,'Head')
  // Stable MakeHuman IDs locate the two piercings even across UV splits.
  // Attach the pivot to the actual surface normal after every ear morph.
  const {position:p,normal:n}=(actor.model?.face.geo??actor.root.getObjectByName('body').geometry).attributes
  const origin=actor.eyes.geometry.boundingBox.max.z
  const out=new T.Vector3()
  actor.earVertices=actor.model?.ears??[5464,12063,5453,12052].map(id=>actor.vertexIds.indexOf(id))
  for(const mount of actor.jewelry.mounts){
    const {sign,upper,pivot}=mount
    const j=actor.earVertices[(sign>0?1:0)+(upper?2:0)]
    const normal=out.fromBufferAttribute(n,j).normalize()
    pivot.position.set(p.getX(j),p.getY(j)-actor.eyeY,p.getZ(j)-origin)
    pivot.position.multiplyScalar(1000).addScaledVector(normal,upper?.46:.91)
    const yaw=Math.atan2(normal.x*sign,Math.max(.08,normal.z))
    pivot.rotation.set(0,sign*(yaw-(upper?1.12:.82)),0)
    mount.vertex=j
  }
  const key=[actor.config.clothes[0],actor.config.chainStyle,actor.config.build,actor.config.waistFit,actor.config.taper,actor.config.chestFit,
    actor.config.shoulderFit,actor.config.armFit,actor.config.detail.neckWidth,actor.config.detail.neckLength,actor.eyeY,origin,actor.config.cupSize,actor.config.firmness,actor.config.muscleTone].join('/')
  if(actor.jewelry.fit!==key){
    clearChains(actor.jewelry)
    actor.jewelry.fit=key
  }
  place(pendant,'Spine2')
  lobes.visible=actor.config.earrings!==false
  pendant.visible=actor.config.necklace!==false
}
