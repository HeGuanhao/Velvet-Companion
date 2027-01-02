import {MathUtils, Vector3, Mesh, BufferGeometry, Float32BufferAttribute, MeshStandardMaterial, DoubleSide, CatmullRomCurve3} from 'three'
import {fabric} from './textiles.js'
import {currentColors} from './dyes.js'
import {poseFor} from './poses.js'
import {tailor,foldCloth} from './drape.js'
import {garments,lowerCut,bareCalf,legOpening} from './garments.js'
import {biasCut} from './biasCut.js'
import {fitPleats,pleatSides,foldAngle,foldHeight,skirtHem,pleatProfile} from './pleats.js'
import {releasePatterns} from './subdivide.js'
import {sealHem,seatFacing} from './lining.js'
import {legProfile} from './legFit.js'

const {smoothstep,lerp,clamp}=MathUtils
// Authoring sliders are normalized. Products reference an id, never a mesh copy.
export const shapes=[
  {id:'slim',name:'纤细',build:-.9,waist:-.3},
  {id:'classic',name:'自然',build:0,waist:0},
  {id:'curve',name:'曲线',build:.55,waist:-.92},
  {id:'full',name:'丰盈',build:.93,waist:.45},
  {id:'model',name:'秀场',build:-.42,waist:-.8,product:'body-model'}
]
export function dimensions(c){
  const k=clamp(c.build||0,-1,1), w=clamp(c.waistFit||0,-1,1)
  return {gain:k*(k<0 ? .105:.156),waist:w*.07}
}

// Use the native circumference target before the clothing proxies bind.
// Its positive range expands the rib cage faster than the negative range.
export function physique(c){
  const bust=clamp(c.chestFit||0,-1,1)
  const detail={...c.detail,chest:bust*(bust<0?.66:.49)}
  // Applied on the high-resolution portrait after native facial morphs.
  delete detail.jawLine
  delete detail.sculpt
  delete detail.orbitDepth
  if(c.gender){
    const t=clamp(c.taper??.76,0,1)
    detail.shoulders=(detail.shoulders||0)+.16*t
    detail.vShape=(detail.vShape||0)+.52*t
    detail.waist=(detail.waist||0)-.14*t
  }
  return {...c,detail}
}

// Cut in at the natural waist. The hem eases back out over the hip; sleeves,
// hands, neck and collar are outside the field. Each garment starts with
// different amounts of spare fabric, especially the utility jacket.
function contour(p,hip,neck,t,cut){
  const h=(p.y-hip)/(neck-hip), x=Math.abs(p.x)
  if(h<-.4||h>1.046||x>.386)return
  const core=1-smoothstep(x,.212,.291)
  const belt=Math.exp(-Math.pow((h-.176)/.271,2))*core
  const chest=smoothstep(h,.245,.616)*(1-smoothstep(h,.68,1.01))
  const shoulder=smoothstep(x,.116,.22)*(1-smoothstep(x,.256,.386))*smoothstep(h,.41,.72)
  const trim=cut?t*core*(1-smoothstep(h,.18,.68)):0
  const width=t*(.072*chest*core+.049*shoulder-.093*belt)
  p.x*=1+width-trim*(cut?.[0]||0)
  p.z=.025+(p.z-.025)*(1+t*(.065*chest*core-.116*belt)-trim*(cut?.[1]||0))
  // A small convexity on each side of the sternum keeps a fitted cotton
  // tee from reading as a flat plane. Use the same displacement on skin.
  p.z+=.011*t*Math.exp(-Math.pow((x-.091)/.074,2)-Math.pow((h-.624)/.126,2))*smoothstep(p.z,.059,.13)
}

// Ray from the torso centre through a garment vertex. Intersect the full base
// mesh (including triangles masked by clothes) with that vertex's height plane.
function torsoSection(actor,upper=1.12){
  const pos=actor.root.getObjectByName('body').geometry.attributes.position
  const index=actor.baseIndex
  const bands=new Map()
  const read=i=>new Vector3().fromBufferAttribute(pos,i)
  for(let j=0;j<index.length;j+=3){
    const a=index[j],b=index[j+1],c=index[j+2]
    if(pos.getY(a)<.75||pos.getY(a)>upper||Math.abs(pos.getX(a))>.223)continue
    const tri=[read(a),read(b),read(c)]
    const low=Math.min(tri[0].y,tri[1].y,tri[2].y),high=Math.max(tri[0].y,tri[1].y,tri[2].y)
    for(let row=Math.floor(low*100);row<=Math.floor(high*100);row++){
      if(!bands.has(row))bands.set(row,[])
      bands.get(row).push(tri)
    }
  }
  return (x,y,z)=>{
    const centre=.024,dx=x,dz=z-centre
    let scale=0
    for(const tri of bands.get(Math.floor(y*100))||[]){
      let start=false,ax=0,az=0
      for(let k=0;k<3;k++){
        const p=tri[k],q=tri[(k+1)%3]
        if((p.y>y)===(q.y>y))continue
        const s=(y-p.y)/(q.y-p.y)
        const bx=lerp(p.x,q.x,s),bz=lerp(p.z,q.z,s)-centre
        if(!start){start=true;ax=bx;az=bz;continue}
        const den=dx*(bz-az)-dz*(bx-ax)
        if(Math.abs(den)<1e-10)continue
        const ratio=(ax*bz-az*bx)/den
        const edge=(ax*dz-az*dx)/den
        if(edge>=-.00001&&edge<=1.00001&&ratio>scale)scale=ratio
      }
    }
    return scale
  }
}
function waistband(actor,mesh,radius){
  const p=mesh.geometry.attributes.position
  const cut=lowerCut(actor.config)
  const jeans=cut.repair==='highrise',skirt=cut.closed,shorts=cut.paired&&!skirt
  const ring=[]
  const top=Math.max(...Array.from(new Set(mesh.geometry.index.array),i=>p.getY(i)))
  for(const i of new Set(mesh.geometry.index.array)){
    let x=p.getX(i), y=p.getY(i), z=p.getZ(i)
    if(jeans&&y<.38){
      const a=1+.31*(1-smoothstep(y,.1,.38))
      const center=Math.sign(x)*(.16-.055*y)
      p.setXYZ(i,center+(x-center)*a,y-.021*(a-1)*3,(z-.028)*a+.028)
      continue
    }
    if(shorts&&y<.87){
      const f=1-smoothstep(y,.766,.87)
      p.setXYZ(i,x*(1+.065*f),y-.065*f,.022+(z-.022)*(1+.115*f))
    }
    if(y<.818)continue
    const d=top-y,blend=1-smoothstep(d,.052,.126)
    if(!blend)continue
    const newY=y+(jeans ? .048:skirt ? .012:.021)*blend
    const r=radius(x,newY,z), len=Math.hypot(x,z-.024)
    if(r<.58||r>1.45||len<.02)continue
    const ease=skirt ? .008:jeans ? .005+.0009*smoothstep(.024-z,.015,.045):.007
    const seam=1-smoothstep(d,.041,.115)
    const yoke=jeans?.0032*smoothstep(.024-z,.029,.092)*smoothstep(d,.028,.053):0
    const target=r+(ease+yoke+.003*(1-seam))/len
    const scale=lerp(1,Math.max(target,lerp(1,target,seam)),blend)
    p.setXYZ(i,x*scale,newY,.024+(z-.024)*scale)
    if(d<.036)ring.push({i,body:[x*r,newY,.024+(z-.024)*r]})
  }
  return ring
}

// Use a single continuous deformation field for all layers. The same point
// maps to the same new position on the body, a garment or a decorative trim.
export function reshapePoint(p,yHip,yNeck,gain,waist){
  const h=(p.y-yHip)/(yNeck-yHip)
  const field=smoothstep(h,-1.57,-.22)*(1-smoothstep(h,.46,1))
  const belt=Math.exp(-Math.pow((h-.29)/.27,2))
  const arm=smoothstep(Math.abs(p.x),.20,.32)
  const stretch=gain*field+waist*belt
  const edge=1/(1+Math.pow(Math.abs(p.x)/.29,5))
  p.x=p.x*(1+stretch*edge)+Math.sign(p.x)*arm*gain*.085
  const pivot=arm*.057+.023
  p.z=pivot+(p.z-pivot)*(1+1.27*stretch*edge)
  return p
}

// Keep the belt and the covered skin on the same joint chain. A raised knee
// must not pull one side of the belt down with the front of the thigh.
// Refit from the source binding every time. This also avoids applying an
// armpit blend a second time when only a bottom or a shoe has changed.
function resetWeights(g){
  if(!g.userData.sourceWeights){
    const {skinIndex,skinWeight}=g.attributes
    g.userData.sourceWeights={skinIndex,skinWeight}
    // Some assets share the source buffers between the two characters.
    g.setAttribute('skinWeight',skinWeight.clone())
    g.setAttribute('skinIndex',skinIndex.clone())
  }else{
    const {skinIndex,skinWeight}=g.userData.sourceWeights
    g.attributes.skinWeight.array.set(skinWeight.array)
    g.attributes.skinIndex.array.set(skinIndex.array)
  }
}
function bindWaist(actor,mesh){
  const g=mesh.geometry
  const {position:p,skinIndex:ids,skinWeight:weights}=g.attributes
  const src=g.userData.sourceWeights
  const hip=actor.rest.Hips.point.y
  const hipId=actor.avatar.bones.indexOf(actor.bones.Hips)
  const spineId=actor.avatar.bones.indexOf(actor.bones.Spine)
  for(let i=0;i<p.count;i++){
    const d=p.getY(i)-hip
    const x=Math.abs(p.getX(i))
    if(d<-.16||d>.162||x>.235)continue
    const a=smoothstep(d,-.156,-.012)*(1-smoothstep(d,.096,.162))
    const f=smoothstep(d,.02,.166)
    const mixed=new Map([[hipId,a*(1-f)],[spineId,a*f]])
    for(let k=i*4;k<i*4+4;k++){
      const id=src.skinIndex.array[k]
      mixed.set(id,(mixed.get(id)||0)+(1-a)*src.skinWeight.array[k])
    }
    const sorted=[...mixed].sort((a,b)=>b[1]-a[1]).slice(0,4)
    const total=sorted.reduce((s,q)=>s+q[1],0)
    for(let k=0;k<4;k++){
      ids.array[i*4+k]=sorted[k]?.[0]||0
      weights.array[i*4+k]=(sorted[k]?.[1]||0)/total
    }
  }
  ids.needsUpdate=weights.needsUpdate=true
}
// The two edges of the imported centre-back vent have separate skin
// bindings. Pair their matching rows after shortening this fitted jacket.
// Keep the two UV islands and blend the edge normals to hide the join.
const jacketSeam=[
  [13079,13384],[12807,13094],[12808,13093],[12809,13092],
  [12997,13289],[12998,13288],[13009,13301],[13010,13300],
  [13081,13372],[13066,13361],[13067,13360],[13050,13342]
]
function closeJacket(garment){
  const {position:p,skinWeight:w,skinIndex:b,normal:n}=garment.geometry.attributes
  const v=new Vector3()
  for(const [left,right] of jacketSeam){
    const y=(p.getY(left)+p.getY(right))*.5,z=(p.getZ(left)+p.getZ(right))*.5
    p.setXYZ(left,0,y,z)
    p.setXYZ(right,0,y,z)
    v.set(n.getX(left)+n.getX(right),n.getY(left)+n.getY(right),n.getZ(left)+n.getZ(right)).normalize()
    n.setXYZ(left,v.x,v.y,v.z)
    n.setXYZ(right,v.x,v.y,v.z)
    b.copyAt(right,b,left)
    w.copyAt(right,w,left)
  }
  for(const i of new Set(garment.geometry.index.array)){
    const x=p.getX(i),y=p.getY(i)
    if(Math.abs(x)>.071||p.getZ(i)>-.02||y>1.084)continue
    const a=(1-smoothstep(Math.abs(x),.03,.071))*(1-smoothstep(y,.955,1.084))
    v.fromBufferAttribute(n,i).lerp(new Vector3(x*4.2,-.48,-1),a).normalize()
    n.setXYZ(i,v.x,v.y,v.z)
  }
  p.needsUpdate=n.needsUpdate=b.needsUpdate=w.needsUpdate=true
}

// A cropped variation may originate from a block that hides the entire
// waist. Restore only the band from the fitted trouser/skirt rim into the
// jacket overlap, using full triangles so adjacent cut edges stay joined.
function restoreMidriff(a,g,cut){
  const p=g.attributes.position
  const belt=a.ring.length?Math.max(...a.ring.map(q=>q.body.y)):a.rest.Hips.point.y
  const top=cut.cropBelow?a.rest.Neck.point.y-cut.cropBelow+.023:belt+.062
  // A dropped front waist may sit several cm below the back. Use the
  // closest point along the waist in plan view for each boundary face.
  function overlap(i,j,k){
    const normal=belt-.028
    if(!a.waistPath)return normal
    const x=(p.getX(i)+p.getX(j)+p.getX(k))/3,z=(p.getZ(i)+p.getZ(j)+p.getZ(k))/3
    let closest=Infinity,rim=normal
    for(const q of a.waistPath){
      const d=(x-q.x)**2+(z-q.z)**2
      if(d<closest){closest=d;rim=q.y-.014}
    }
    return Math.max(belt-.072,Math.min(normal,rim))
  }
  const indices=[]
  for(const ix of [g.index.array,a.baseIndex]){
    for(let j=0;j<ix.length;j+=3){
      const u=ix[j],v=ix[j+1],w=ix[j+2]
      const highest=Math.max(p.getY(u),p.getY(v),p.getY(w))
      const torso=Math.max(Math.abs(p.getX(u)),Math.abs(p.getX(v)),Math.abs(p.getX(w)))<.244
      const band=torso&&highest<=top&&highest>=belt-.072&&highest>=overlap(u,v,w)
      if(band===(ix===a.baseIndex))indices.push(u,v,w)
    }
  }
  g.setIndex(indices)
}

// Some imported blocks contain a complete detachable facing. Clear only
// whole triangles on retired UV islands. Leave the foundation fabric and
// the designer's editable source geometry untouched when changing outfits.
const facingMasks=new WeakMap()
function removeFacings(actor,g,rects){
  let index=facingMasks.get(g)
  const full=g.index
  if(!index){
    const uv=g.attributes.uv,ix=full.array,keep=[]
    const masked=new Uint8Array(uv.count)
    for(let i=0;i<uv.count;i++){
      const u=uv.getX(i),v=uv.getY(i)
      masked[i]=+rects.some(([x0,x1,y0,y1])=>u>=x0&&u<=x1&&v>=y0&&v<=y1)
    }
    for(let i=0;i<ix.length;i+=3){
      if(masked[ix[i]]&&masked[ix[i+1]]&&masked[ix[i+2]])continue
      keep.push(ix[i],ix[i+1],ix[i+2])
    }
    g.setIndex(keep)
    index=g.index
    facingMasks.set(g,index)
  }else g.setIndex(index)
  actor.facingSource={g,full}
}

export function fitLayers(actor){
  const {root,config,male,rest}=actor
  const {gain,waist}=dimensions(config)
  const base=root.getObjectByName('body')
  const bottom=root.getObjectByName('clothes-'+config.clothes[1])
  const upper=garments[config.clothes[0]],lower=lowerCut(config)
  if(upper.repair==='neckline'||upper.openChest){
    // The source mask may end above the tip of a V. Restore complete
    // triangles including UV splits inside the opening and a small overlap.
    // Measure open fronts down from the neck joint, independent of eye height.
    const g=base.geometry,p=g.attributes.position
    const indices=Array.from(g.index.array),kept=new Set()
    for(let i=0;i<indices.length;i+=3)kept.add(indices[i]+','+indices[i+1]+','+indices[i+2])
    const ix=actor.baseIndex
    for(let i=0;i<ix.length;i+=3){
      const v=ix[i]
      if(upper.openChest){
        const a=ix[i+1],b=ix[i+2],neck=rest.Neck.point.y
        if(Math.max(p.getY(v),p.getY(a),p.getY(b))<neck-upper.openChest||
          Math.min(p.getY(v),p.getY(a),p.getY(b))>neck||
          Math.abs((p.getX(v)+p.getX(a)+p.getX(b))/3)>.049||p.getZ(v)<.016)continue
      }else if(p.getY(v)<actor.eyeY-.257||p.getY(v)>actor.eyeY-.125||Math.abs(p.getX(v))>.084)continue
      if(!kept.has(v+','+ix[i+1]+','+ix[i+2]))indices.push(v,ix[i+1],ix[i+2])
    }
    g.setIndex(indices)
  }
  actor.bottom=bottom
  bottom.visible=true
  if(actor.seatSkirt)actor.seatSkirt.visible=false
  const garment=root.getObjectByName('clothes-'+config.clothes[0])
  if(upper.retired)removeFacings(actor,garment.geometry,upper.retired)
  for(const mesh of [base,garment,bottom])resetWeights(mesh.geometry)
  const cami=upper.sleeveless
  const radius=male&&!cami?null:torsoSection(actor,cami?1.34:1.12)
  actor.ring=male?[]:waistband(actor,bottom,radius)
  if(upper.extend){
    // Extend a cropped tee at the lower edge while retaining its yoke,
    // sleeve and bust darts. Drop the higher back edge a little further.
    const p=garment.geometry.attributes.position
    for(const i of new Set(garment.geometry.index.array)){
      const x=p.getX(i),y=p.getY(i),z=p.getZ(i)
      const fromEdge=y-1.162+.17*z
      const weight=(1-smoothstep(Math.abs(x),.164,.195))*(1-smoothstep(fromEdge,.008,.057))
      if(!weight)continue
      const drop=(upper.extend*.001-.153*(z-.046))*weight
      const ease=.009*smoothstep(z,.073,.139)*Math.sin(weight*Math.PI)
      p.setXYZ(i,x*(1+.014*weight),y-drop,z-.011*weight+ease)
    }
  }
  if(upper.neckDrop){
    // Shape an open V into the bind pose, then bind the edge to this new
    // cut. The full set of torso faces under the neckline was restored above.
    const p=garment.geometry.attributes.position
    for(const i of new Set(garment.geometry.index.array)){
      const x=p.getX(i),y=p.getY(i),z=p.getZ(i)
      const opening=(1-smoothstep(Math.abs(x),.002,.074))*smoothstep(z,.025,.069)
      const fall=smoothstep(y,rest.Neck.point.y-.216,rest.Neck.point.y-.038)*opening
      const shift=upper.neckDrop*.001*fall
      if(shift>0)p.setXYZ(i,x,y-shift,z+shift*.68)
    }
  }
  if(cami){
    const {position:p,skinIndex,skinWeight}=garment.geometry.attributes
    // A bare arm slides past a continuous bias binding. Each shoulder
    // strap uses the same four joints in a fixed order across UV seams.
    // Rotating the arm must not alternate spine and clavicle on the rim.
    const index=name=>actor.avatar.bones.indexOf(actor.bones[name])
    const clavicles=[index('RightShoulder'),index('LeftShoulder')]
    const arms=[index('RightArm'),index('LeftArm')]
    const spine=index('Spine2'),chest=index('Spine1')
    const armpit=actor.rest.LeftArm.point.y
    for(const i of new Set(garment.geometry.index.array)){
      const x=p.getX(i),y=p.getY(i),z=p.getZ(i)
      if(y>armpit-.173){
        const side=+(x>0)
        const edge=smoothstep(Math.abs(x),.047,.162)
        let clavicle=edge*.65*smoothstep(y,armpit-.091,armpit+.026)
        let arm=.38*edge*smoothstep(y,armpit-.076,armpit+.036)*smoothstep(Math.abs(x),.08,.186)
        if(upper.fullTank){
          // Share the shoulder drop over the whole armhole. Restrict the
          // change to the edge so the rib panel stays on the chest.
          const reach=smoothstep(Math.abs(x),.140,.195)*smoothstep(z,.012,.065)
          const load=.866*smoothstep(y,armpit-.174,armpit+.036)
          arm=lerp(arm,load*.57,reach)
          clavicle=lerp(clavicle,load*.43,reach)
        }
        const rib=(1-clavicle-arm)*smoothstep(y,armpit-.171,armpit-.021)
        const bones=[arms[side],clavicles[side],spine,chest]
        const values=[arm,clavicle,rib,Math.max(0,1-arm-clavicle-rib)]
        // Keep the anchor on the skinning of the actual shoulder joint.
        const keep=smoothstep(y,armpit-.032,armpit+.014)
        if(keep<1){
          const prior=[0,0,0,0]
          for(let k=i*4;k<i*4+4;k++){
            const slot=bones.indexOf(skinIndex.array[k])
            prior[slot<0?2:slot]+=skinWeight.array[k]
          }
          skinIndex.setXYZW(i,...bones)
          skinWeight.setXYZW(i,...values.map((v,j)=>lerp(v,prior[j],keep)))
        }
      }
      // Use a continuous, bounded correction around the waist. A section
      // ray can also hit the arm or miss the torso inside a hollow back.
      const len=Math.hypot(x,z-.024)
      if(len<.042||y>armpit+.018)continue
      const r=radius(x,y,z)
      const belt=1-smoothstep(y,armpit-.17,armpit+.018)
      const fitted=clamp(r+.006/len,.977,1.019)
      const scale=lerp(1,fitted,belt)
      if(upper.fullTank&&y<1.23){
        // Recut the high arched back of the camisole into a full length
        // singlet. Ease the hem over the waistband on the pelvis bone.
        const back=1-smoothstep(z,-.075,.05)
        const edge=1.039+.05*back
        const w=1-smoothstep(y,edge,1.23)
        const lift=y-edge, drop=rest.Hips.point.y-.064+.012*back
        const f=lerp(y,drop+lift*.37,w)
        const flare=1-smoothstep(f,.932,1.115)
        // Leave room for the rear trouser yoke at the hem before the
        // contact pass. Taper the extra ease out below the waist.
        const yoke=back*(1-smoothstep(f,drop+.012,drop+.082))
        const spread=scale+(.20-.033*back)*flare+.075*yoke
        p.setXYZ(i,x*spread,f,.024+(z-.024)*(spread+.053*flare))
        if(f<1.091){
          const joint=smoothstep(f,.972,1.091)
          skinIndex.setXYZW(i,index('Hips'),index('Spine'),chest,0)
          skinWeight.setXYZW(i,1-joint,joint*.76,joint*.24,0)
        }
      }else p.setXYZ(i,x*scale,y,.024+(z-.024)*scale)
    }
    skinIndex.needsUpdate=skinWeight.needsUpdate=true
  }
  // Tuck a fitted tee or blouse just inside the actual waistband, including
  // the hollow of the back. Only the hidden strip descends below the belt.
  if(!male&&upper.layer==='tucked'){
    const p=garment.geometry.attributes.position
    const rim=Math.max(...actor.ring.map(q=>q.body[1]))
    for(const i of new Set(garment.geometry.index.array)){
      const x=p.getX(i),y=p.getY(i),z=p.getZ(i)
      if(y>rim+.057||Math.abs(x)>.215)continue
      const r=radius(x,y,z)
      if(r<.47||r>1.39)continue
      const f=lerp(Math.min(1,r+.003),1,smoothstep(y,rim-.011,rim+.057))
      p.setXYZ(i,x*f,y,.024+(z-.024)*f)
    }
  }
  // The top edge of a trouser or skirt is sewn underneath these outer
  // layers. Trim only the permanently covered portion of the lining.
  if(upper.layer==='outer'){
    const covered=rest.Hips.point.y+upper.cover*.001
    const g=bottom.geometry,p=g.attributes.position,visible=[],index=g.index.array
    for(let j=0;j<index.length;j+=3){
      const a=index[j],b=index[j+1],c=index[j+2]
      const back=p.getZ(a)+p.getZ(b)+p.getZ(c)<0
      const limit=back&&upper.repair==='vent'?.931:covered
      if(Math.min(p.getY(a),p.getY(b),p.getY(c))>limit)continue
      if(back&&upper.repair==='vent'&&(p.getY(a)+p.getY(b)+p.getY(c))/3>.927)continue
      visible.push(a,b,c)
    }
    actor.lining={geometry:g,full:g.index}
    g.setIndex(visible)
    actor.lining.trimmed=g.index
  }
  const yHip=rest.Hips.point.y,yNeck=rest.Neck.point.y
  // Sample the undeformed body before changing its vertices. A fitted
  // jacket follows the new height of its hem rather than the seat width
  // at the original length of the coat.
  if(upper.repair==='vent'){
    const p=garment.geometry.attributes.position
    for(const i of new Set(garment.geometry.index.array)){
      const x=p.getX(i),y=p.getY(i),z=p.getZ(i)
      if(y>=1.053||Math.abs(x)>.238)continue
      const h=.103*clamp((1.008-y)/.216,0,1)
      const r=radius(x,y+h,z),len=Math.hypot(x,z-.024)
      if(r<.48||r>1.44||len<.045)continue
      const ease=.015+.005*smoothstep(.024-z,.043,.124)
      const f=lerp(1,r+ease/len,.92*(1-smoothstep(y,.89,1.05)))
      const rear=(1-smoothstep(Math.abs(x),.008,.061))*(1-smoothstep(z,-.064,-.026))
      const seam=rear*(1-smoothstep(y,.963,1.05))
      const smoothBack=.024-.128*radius(.048,y+h,-.104)-.027
      p.setXYZ(i,x*f,y+h,lerp(.024+(z-.024)*f,smoothBack-.004,seam))
    }
  }
  // Body width moves the arm away from the torso. That translation
  // must fade before the wrist: translating the fingers in bind space
  // without their joints would separate them when they curl. Use the
  // same frame for sleeve and skin, including watch and cuff openings.
  const forearms=['Right','Left'].map(side=>{
    const wrist=rest[side+'Hand'].point
    const axis=rest[side+'ForeArm'].point.clone().sub(wrist)
    return {wrist,axis:axis.divideScalar(axis.lengthSq())}
  })
  const armPoint=new Vector3()
  const warp=p=>reshapePoint(p,yHip,yNeck,gain,waist)
  const gradeArm=p=>{
    let weight=1
    if(Math.abs(p.x)>.267&&p.y>yHip-.215){
      const {wrist,axis}=forearms[p.x<0?0:1]
      const h=armPoint.subVectors(p,wrist).dot(axis)
      weight=1-(1-smoothstep(h,.16,.76))*smoothstep(Math.abs(p.x),.267,.334)
    }
    if(weight>0)reshapePoint(p,yHip,yNeck,gain*weight,waist*weight)
  }
  actor.fitLeg=legProfile(actor,gain)
  actor.ring.forEach(s=>{s.body=warp(new Vector3(...s.body))})
  const visibleCalf=bareCalf(lower)
  const pt=new Vector3()
  const t=clamp(config.taper??.76,0,1)
  const visited=new Set()
  const head=actor.avatar.bones.indexOf(actor.bones.Head)
  const {skinIndex,skinWeight}=base.geometry.attributes
  for(const mesh of root.children){
    if(!mesh.visible||!mesh.isMesh||mesh===actor.hair||mesh===actor.footwear||mesh.name==='portrait'||visited.has(mesh.geometry))continue
    visited.add(mesh.geometry)
    const p=mesh.geometry.attributes.position
    const top=mesh.name.startsWith('clothes-top_')
    const cut=top?upper.trim:null
    const shoes=mesh.name.startsWith('clothes-shoes')
    if(mesh===base||mesh===bottom||top)bindWaist(actor,mesh)
    for(let i=0;i<p.count;i++){
      pt.fromBufferAttribute(p,i)
      const {x,y,z}=pt
      // An enlarged ear or a short neck can put the lobule in the old
      // shoulder height band. Never reshape joints rigidly bound to Head.
      if(mesh===base&&skinIndex.getX(i)===head&&skinWeight.getX(i)>.999)continue
      if(male&&config.hair!=='ponytail01'&&mesh.name.startsWith('hair-')){
        // Ease the short undercut into the nape. The imported cap extends
        // several centimetres beyond the head where the neckline narrows.
        const h=actor.eyeY-y, back=actor.eyes.geometry.boundingBox.max.z-z
        const f=smoothstep(h,.009,.092)*smoothstep(back,.128,.184)
        const bound=.169+.014*(1-smoothstep(h,.033,.073))-.009*Math.pow(x/.035,2)
        pt.z+=f*Math.max(0,back-bound)*.877
        pt.x*=1-.058*f
      }
      if(mesh===base&&(upper.neckDrop||upper.edition&&upper.collar)&&z<0&&y>yHip){
        // V-necks restore the skin behind the opening. Beneath the closed
        // back yoke leave room for the shoulder blades to turn when seated.
        const covered=smoothstep(yNeck-y,.056,.109)*(1-smoothstep(yNeck-y,.175,.268))
        const nape=(1-smoothstep(Math.abs(x),.076,.126))*smoothstep(-z,.022,.060)
        pt.z+=.006*nape*covered
      }
      if(mesh===base&&!male&&lower.repair==='highrise'&&y>.883&&y<1.018&&Math.abs(x)<.213){
        // Compress the hidden skin just under the band. At the actual rim
        // this fades out so the fabric still follows the waist closely.
        const f=(1-smoothstep(y,.969,1.014))*smoothstep(.024-z,.008,.057)
        pt.x*=1-.047*f
        pt.z+=.008*f
      }
      if(mesh===bottom&&y<.225&&!visibleCalf){
        const joint=(x>0?'Left':'Right')+'Foot'
        const ankle=rest[joint].point, scale=male?1:.864
        const t=(y-ankle.y)/scale
        const f=1-smoothstep(t,.017,.131)
        const dx=(x-ankle.x)/scale,dz=(z-ankle.z)/scale
        const radius=Math.hypot(dx/.056,(dz+.002)/.075)
        if(f>0&&radius>.18){
          const spread=lerp(1,1/radius,f*.92)
          pt.x=ankle.x+scale*dx*spread
          pt.z=ankle.z+scale*dz*spread
          pt.y+=scale*f*(.012+.018*smoothstep(dz,-.061,.086))
          // Blend the hem towards the foot as the ankle bends in a pose.
          const {skinIndex,skinWeight}=mesh.geometry.attributes
          const footId=actor.avatar.bones.indexOf(actor.bones[joint])
          const legId=actor.avatar.bones.indexOf(actor.bones[joint.replace('Foot','Leg')])
          const w=.81*f
          skinIndex.setXYZW(i,footId,legId,0,0)
          skinWeight.setXYZW(i,w,1-w,0,0)
        }
      }
      if(mesh===base&&visibleCalf&&y<.227){
        const centre=rest[(x>0?'Left':'Right')+'Foot'].point
        const padding=1-.12*(1-smoothstep(y,.157,.195))
        pt.x=centre.x+(x-centre.x)*padding
        pt.z=centre.z+(z-centre.z)*padding
      }
      if(shoes&&y>.086&&!visibleCalf){
        const scale=1-.38*smoothstep(y,.085,.13)
        const center=Math.sign(x)*(male ? .19:.151)
        pt.x=center+(x-center)*scale
        pt.z=(z-.025)*scale+.025
      }
      if(mesh===base&&upper.layer==='short'){
        // Retain the complete torso around a rolled hem and set the covered
        // skin just inside it. Fade before neckline, armholes and bare waist.
        const high=yNeck-(upper.sleeveless?.163:.099)
        const low=upper.cropBelow?yNeck-upper.cropBelow-.014:upper.cut==='crop'&&!upper.extend?1.125:yNeck-.365
        const covered=smoothstep(y,low,low+.039)*(1-smoothstep(y,high,high+.028))
          *(1-smoothstep(Math.abs(x),.142,.166))
        if(covered){
          const ratio=1-(upper.sleeveless?.071:.076)*covered
          pt.x*=ratio
          pt.z=.022+(pt.z-.022)*ratio
        }
      }
      // Keep upper arms inside the sleeve across the full shoulder slider.
      // Fade before the exposed elbow and preserve the bare arm on a tank.
      if(mesh===base&&male&&Math.abs(x)>.178&&y>1.208){
        const arm=smoothstep(Math.abs(x),.178,.251)
        const sleeve=upper.sleeveless?0:smoothstep(y,upper.shortSleeve?1.265:1.208,1.345)
        const layer=arm*sleeve
        pt.z=.043+(pt.z-.043)*(1-.29*layer)
        pt.x-=Math.sign(x)*layer*.003
      }
      if(mesh===base&&male){
        const ax=Math.abs(x)
        if(upper.fullTank){
          // Feather the transition under the binding. A binary 12 mm
          // shoulder step breaks through the strap when the arm turns.
          const roll=smoothstep(ax,.061,.099)*(1-smoothstep(ax,.176,.235))
          pt.y-=.012*roll*smoothstep(y,1.36,1.413)*(1-smoothstep(y,1.525,1.575))
        }else if(y>1.39&&y<1.57&&ax>.068&&ax<.19)pt.y-=.012
      }
      if(top&&male&&Math.abs(x)<.263){
        const f=(1-smoothstep(y,1.037,1.18))*(1-smoothstep(Math.abs(x),.215,.263))
        const expand=upper.cut==='shirt'||upper.cut==='crew'?.043:.039
        pt.x*=1+expand*f
        pt.z=.024+(pt.z-.024)*(1+(expand+.02)*f)
      }
      if(top&&!male&&['vent','coat'].includes(upper.repair)&&Math.abs(x)<.272&&y<1.092){
        const blazer=upper.repair==='vent'
        const h=clamp((.968-y)/(blazer?.176:.25),0,1)
        const f=(1-smoothstep(y,.929,1.092))*(1-smoothstep(Math.abs(x),.213,.272))
        const lift=blazer?0:.069
        pt.y+=lift*h
        pt.x*=1+((blazer?.008:.042)-h*(blazer?.006:.045))*f
        pt.z=.024+(pt.z-.024)*(1+((blazer?.009:.045)-h*(blazer?.006:.067))*f)
        if(y<.93){
          const {skinIndex,skinWeight}=mesh.geometry.attributes
          const hip=actor.avatar.bones.indexOf(actor.bones.Hips)
          skinIndex.setXYZW(i,hip,0,0,0)
          skinWeight.setXYZW(i,1,0,0,0)
        }
      }
      if(male&&(mesh===base||top||mesh===bottom))contour(pt,yHip,yNeck,t,cut)
      if(y<yNeck+.03){
        if(mesh===base||top)gradeArm(pt)
        else warp(pt)
      }
      if(mesh===base||shoes)actor.fitLeg?.(pt)
      p.setXYZ(i,pt.x,pt.y,pt.z)
    }
    p.needsUpdate=true
  }
  // The high-rise waistband covers the lower back, including the seam at
  // the centre of the jeans. Keep the visible rim attached to exposed skin.
  if(!male&&lower.repair==='highrise'){
    const g=base.geometry,p=g.attributes.position,kept=[],idx=g.index.array
    for(let i=0;i<idx.length;i+=3){
      const a=idx[i],b=idx[i+1],c=idx[i+2]
      const hi=Math.max(p.getY(a),p.getY(b),p.getY(c))
      const middle=(p.getY(a)+p.getY(b)+p.getY(c))/3
      if(hi<.978&&middle>.892&&Math.abs(p.getX(a))<.23&&p.getZ(a)<0)continue
      kept.push(a,b,c)
    }
    g.setIndex(kept)
  }
  if(upper.repair==='vent')closeJacket(garment)
  actor.seat=null
  tailor(actor,garment,bottom)
  fitPleats(actor,bottom,lower)
  sealHem(actor,lower)
  if(lower.closed)tailorSkirt(actor,warp)
  const belt=actor.ring.length?Math.max(...actor.ring.map(r=>r.body.y)):yHip
  const covered=upper.cropBelow&&yNeck-upper.cropBelow+.016<belt
  if((upper.cropBelow||actor.waistPath)&&upper.layer==='short'&&!covered)restoreMidriff(actor,base.geometry,upper)
  if(visibleCalf){
    const g=base.geometry,p=g.attributes.position,kept=[],idx=g.index.array
    // Bodies and skirt fronts bend with different joints when seated.
    // Keep only the exposed skin, deriving the covered interval from the
    // fitted waist and the shortest edge of the skirt rather than a pose id.
    const cutShort=!!lower.aboveKnee
    const band=cutShort?yHip:Math.max(...actor.ring.map(row=>row.body.y))-.030
    const hem=lower.closed?Math.min(lower.hem,Math.min(...Array.from(
      new Set(bottom.geometry.index.array),i=>bottom.geometry.attributes.position.getY(i)))+.037):lower.hem
    // The shoe proxy masks entire triangles, including the skin immediately
    // above the back of the ribbed cuff. Restore a continuous band of calf
    // from the original topology, tucked inside the sock below its rim.
    for(const tri of [idx,actor.baseIndex]){
      for(let i=0;i<tri.length;i+=3){
        const a=tri[i],b=tri[i+1],c=tri[i+2]
        const y=(p.getY(a)+p.getY(b)+p.getY(c))/3
        const hi=Math.max(p.getY(a),p.getY(b),p.getY(c))
        // A cropped pattern may originate from a full-length source.
        // Restore the hidden knee as well as the calf, but never select
        // a nearby hand from the unmasked base topology.
        const edge=cutShort?legOpening(actor,lower,p.getX(a),p.getZ(a))+.05:0
        const calf=y>.172&&y<(cutShort?edge:.315)&&Math.abs(p.getX(a))<.265
        // A long triangle can straddle the rim while its centre is hidden.
        // Restore the full skin topology in a narrow belt overlap, testing
        // the highest vertex. Never restore the covered portion of the legs.
        const trunk=Math.max(Math.abs(p.getX(a)),Math.abs(p.getX(b)),Math.abs(p.getX(c)))<.268
        const rim=!cutShort&&trunk&&hi>band-(actor.waistPath?.041:.006)&&hi<band+.055
        // A tucked shirt continues behind the waistband. The bare skin
        // strip needed by cropped tops would poke through that overlap.
        if(rim&&(upper.layer==='tucked'||covered))continue
        if((calf||rim)!==(tri===actor.baseIndex))continue
        if(!trunk||y<(cutShort?edge:hem)||rim||y>(lower.closed?band:.885))kept.push(a,b,c)
      }
    }
    g.setIndex(kept)
  }
}

// A narrow skirt cannot follow independent thigh rotations. Shape a seated
// correction with a continuous front, a folded hem and a dark fitted lining.
// Each key section gives the centre, half width and the forward radial vector.
function tailorSkirt(a,warp){
  const mesh=a.seatSkirt??=new Mesh(new BufferGeometry(),new MeshStandardMaterial({
    roughness:.81,side:DoubleSide,vertexColors:true
  }))
  mesh.name='seated-hem'
  mesh.castShadow=mesh.receiveShadow=true
  const mat=mesh.material
  mat.map=a.bottom.material.map
  fabric(mat,a.config.clothes[1],a.config.bottomColor,0,currentColors(a.config,a.config.clothes[1]))
  mat.userData.compression.value.set(.58,.58,1,0)
  const rows=[
    [0,1.005,.022,.154,0,.116],[0,.992,.025,.159,.012,.121],
    [0,.96,.031,.174,.047,.13],[0,.916,.05,.193,.095,.144],
    [0,.89,.10,.20,.135,.113],[.005,.89,.161,.199,.144,.077],
    [.016,.923,.233,.19,.132,.04],[.028,.956,.292,.18,.111,.026],
    [.037,.968,.333,.174,.101,.027],[.038,.962,.354,.174,.096,.034],
    [.039,.949,.366,.172,.091,.042],[.041,.929,.385,.165,.080,.043],
    [.046,.909,.401,.160,.077,.049],
  ]
  const pleated=pleatProfile(lowerCut(a.config))
  const draft=biasCut(a,pleated),seam=[],contact=[]
  const n=draft?.sides??(pleated?pleatSides:96),m=46,pts=[],col=[],tri=[],uv=[],frame=[],originCloth=[]
  const origin=a.rest.Hips.point
  const belt=a.ring.map(r=>r.body)
  const rim=Math.max(...belt.map(p=>p.y))
  const rounded=x=>Math.sign(x)*Math.pow(Math.abs(x),.61)
  for(let i=0;i<n;i++){
    const angle=pleated&&!draft?foldAngle(i,pleated):i*2*Math.PI/n
    // Follow the same waist samples as the standing skirt. A raised
    // thigh does not widen the belt or expose the inside of the garment.
    let sum=0,measure=0
    for(const p of belt){
      const x=p.x-origin.x,z=p.z-.024,r=Math.hypot(x,z)
      const k=(x*Math.sin(angle)+z*Math.cos(angle))/Math.max(.001,r)
      const w=Math.max(0,(k-.91)/.09)**3
      sum+=w
      measure+=w*r
    }
    const curve=new CatmullRomCurve3(rows.map(([x,y,z,w,dy,dz],j)=>{
      const f=smoothstep(j,1,7)
      const u=lerp(Math.sin(angle),rounded(Math.sin(angle)),f)
      const v=lerp(Math.cos(angle),rounded(Math.cos(angle)),f)
      const point=new Vector3(x+w*u,y+dy*v,z+dz*v)
      const wide=warp(point.clone())
      // The hem lies in front of the knees. Preserve its length when the
      // waist grows, leaving only the width coupled to the thighs here.
      wide.z=lerp(wide.z,point.z,f)
      wide.y+=.014*f*v
      wide.x=lerp(wide.x,point.x*(1+.089*a.config.build),f)
      wide.y+=v*.012*f*Math.max(0,a.config.build)
      if(sum>0&&j<3){
        const radius=measure/sum+.008+j*.005
        wide.lerp(new Vector3(origin.x+radius*u,rim-j*.018,.024+radius*v),[1,.89,.47][j])
      }
      // The soft fabric flattens on the floor under the seat.
      const floor=.781-.008*a.config.build
      if(wide.y<floor+.025)wide.y=floor+.025*Math.exp((wide.y-floor-.025)/.025)
      return wide
    }))
    for(let j=0;j<=m+1;j++){
      const k=i*(m+2)+j,l=((i+1)%n)*(m+2)+j
      const p=curve.getPoint(Math.min(j,m)/m)
      const t=j/m,band=smoothstep(t,.09,.29)*(1-smoothstep(t,.87,.99))
      const fold=Math.sin(31*t+3.3*Math.sin(angle))+.46*Math.sin(50*t-1.2*Math.cos(angle*2))
      const strength=pleated?smoothstep(t,.2,.92):0
      // Press the soft ridges flat beneath a resting palm, retaining
      // the folded silhouette at the side and across the free hem.
      const palm=smoothstep(p.y,.985,1.045)*smoothstep(p.z,.132,.24)
        *smoothstep(p.x,-.065,.015)*(1-smoothstep(p.x,.131,.195))
      const node=draft?.sample(i,t)
      if(node){
        contact.push(node.ao*strength)
        seam.push(node.distance)
      }
      const pleat=node?.fold??foldHeight(i,pleated)
      const r=.0034*fold*band+strength*(.007+.018*lerp(pleat,.47,.90*palm))
      p.x+=r*Math.sin(angle)
      p.y+=r*Math.cos(angle)*smoothstep(p.y,.821,.912)
      p.z+=r*Math.cos(angle)*(1-smoothstep(t,.36,.72))
      if(j===m+1)p.set(.046,.901,.406)
      uv.push(i/n,t*.46)
      frame.push((1-t)*.41,Math.abs(p.x)-.112,p.z-.126,1)
      pts.push(p.x,p.y,p.z)
      if(pleated)originCloth.push(p.x,lerp(1.005,skirtHem(pleated),t),p.z)
      const shade=j>m?.44:j===m?.49:j===m-1||j===3?.64:.86+.078*fold*band-(draft?.14:.34)*strength*(1-pleat)
      col.push(shade,shade,shade)
      if(j>0)tri.push(k-1,l-1,k,k,l-1,l)
    }
  }
  // Return the open edge of the seated waistband inwards. Share the
  // boundary positions but keep a separate normal across the rolled seam.
  const turn=pts.length/3
  for(let i=0;i<n;i++){
    const k=i*(m+2),u=pts[3*k]-origin.x,w=pts[3*k+2]-.024
    const radius=Math.max(.001,Math.hypot(u,w))
    for(const [inset,drop,tone] of [[0,0,.82],[.003,-.0007,.9],[.023,.008,.51]]){
      const f=1-inset/radius
      const x=origin.x+u*f,y=rim-drop,z=.024+w*f
      pts.push(x,y,z)
      frame.push(.41,Math.abs(x)-.112,z-.126,1)
      if(pleated)originCloth.push(x,1.005-drop,z)
      uv.push(i/n,drop)
      if(draft){seam.push(120);contact.push(0)}
      col.push(tone,tone,tone)
    }
    const a=turn+3*i,b=turn+3*((i+1)%n)
    for(let j=0;j<2;j++)tri.push(a+j,b+j,a+j+1,b+j,b+j+1,a+j+1)
  }
  mesh.geometry.dispose()
  const g=mesh.geometry=new BufferGeometry()
  g.setAttribute('position',new Float32BufferAttribute(pts,3))
  g.setAttribute('color',new Float32BufferAttribute(col,3))
  g.setAttribute('uv',new Float32BufferAttribute(uv,2))
  if(draft){
    g.setAttribute('seamDepth',new Float32BufferAttribute(contact,1))
    g.setAttribute('satinSeam',new Float32BufferAttribute(seam,1))
    g.userData.draft='gores_satin'
  }
  g.setAttribute('clothOrigin',pleated?new Float32BufferAttribute(originCloth,3):g.attributes.position)
  g.setAttribute('clothFrame',new Float32BufferAttribute(frame,4))
  g.setIndex(tri)
  g.computeVertexNormals()
  g.userData.sealed={rings:n,rows:m+2}
  a.root.add(mesh)
}

export function restoreLining(actor){
  if(actor.waistFacing){
    actor.waistFacing.removeFromParent()
    actor.waistFacing.geometry.dispose()
    actor.waistFacing.material.dispose()
    actor.waistFacing=null
  }
  if(actor.legCover){
    lapLining(actor,false)
    actor.legCover=null
  }
  releasePatterns(actor)
  if(actor.facingSource){
    const {g,full}=actor.facingSource
    g.setIndex(full)
    actor.facingSource=null
  }
  if(!actor.lining)return
  // HumanAvatar updates positions and normals on the existing proxy when
  // only the top changes. Restore every seam before fitting the next top.
  const {geometry,full}=actor.lining
  geometry.setIndex(full)
  actor.lining=null
}
// On sitting, skirt volume is drawn by the closed lining, independently
// of the raised thigh. A short skirt leaves more leg exposed upright.
// Mask only whole skin faces behind the sewn edge of the seated mesh.
// Keep the standing index intact so a pose change never loses a knee.
function lapLining(a,visible){
  const body=a.root.getObjectByName('body'),g=body.geometry
  if(visible&&!a.legCover){
    a.root.updateMatrixWorld(true)
    const p=g.attributes.position,tri=g.index.array,standing=g.index,out=[]
    const shell=a.seatSkirt.geometry
    const rim=shell.userData.sealed.rows-2
    const limit=shell.attributes.position.getZ(rim)-.086
    const hidden=new Uint8Array(p.count),pt=new Vector3()
    const hip=a.rest.Hips.point.y,waist=shell.attributes.position.getY(0)
    // The skin strip exposed by crop tops follows the spine when seated.
    // The closed skirt uses a different frame. Re-evaluate that overlap in
    // the seated body pose, retaining all faces which cross the waistband.
    for(let i=0;i<p.count;i++){
      const h=p.getY(i)
      if(h>waist+.053||h<hip-.50||Math.abs(p.getX(i))>.263)continue
      body.getVertexPosition(i,pt)
      if(pt.z<limit&&(h<=hip-.083||pt.y<waist-.009))hidden[i]=1
    }
    for(let i=0;i<tri.length;i+=3){
      if(!hidden[tri[i]]||!hidden[tri[i+1]]||!hidden[tri[i+2]])
        out.push(tri[i],tri[i+1],tri[i+2])
    }
    g.setIndex(out)
    a.legCover={standing,seated:g.index}
  }
  if(a.legCover)g.setIndex(visible?a.legCover.seated:a.legCover.standing)
}

export function drape(actor){
  const seated=!!poseFor(actor.config).seated
  foldCloth(actor,seated)
  seatFacing(actor,seated,garments[actor.config.clothes[0]].fullTank?torsoSection:null)
  const skirt=!!lowerCut(actor.config).closed&&seated
  if(actor.seatSkirt)actor.seatSkirt.visible=skirt
  if(actor.legCover||skirt)lapLining(actor,skirt)
  actor.bottom.visible=!skirt
}
