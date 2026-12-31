import * as T from 'three'
import {currentColors} from './dyes.js'

// When a bent thigh lifts the fronts of a closed jacket, the trouser
// waistband can sit well below the new hem. Fit a soft, turned-in band
// inside the two pieces. Use the wearer's actual trouser section so the
// facing follows both narrow and relaxed cuts without moving the pockets.
export function seatFacing(a,seated,section){
  if(a.waistFacing){
    a.waistFacing.visible=seated
    return
  }
  if(!seated||!a.male||!a.fabric[0].rows.length)return
  const {mesh,g,p}=a.fabric[1]
  const hip=a.rest.Hips.point.y,centre=.023
  // A long singlet has an exposed waist on the underlying cropped
  // pattern. Grade its inner waistband over the abdomen, independently
  // of the hip width. Measure only once, after all body sliders.
  const waist=section?.(a,hip+.217)
  const count=64,step=Math.PI*2/count
  const ring=new Float32Array(count)
  for(const i of g.index.array){
    const y=p.getY(i)-hip
    if(y<-.068||y>.12)continue
    const x=p.getX(i),z=p.getZ(i)-centre
    const radius=Math.hypot(x,z)
    if(radius>.24)continue
    const k=(Math.round(Math.atan2(x,z)/step)+count)%count
    ring[k]=Math.max(ring[k],radius)
  }
  const {lerp,smoothstep}=T.MathUtils
  const geometry=new T.BufferGeometry()
  const index=[],xyz=[],weights=[],ids=[],colors=[]
  const pelvis=a.avatar.bones.indexOf(a.bones.Hips),spine=a.avatar.bones.indexOf(a.bones.Spine)
  const levels=[-.082,-.036,.004,.028,.034,.037,.055,.061,.064,.083,.089,.092,.117,.158,.205]
  for(let j=0;j<levels.length;j++)for(let k=0;k<count;k++){
    const theta=step*k,sin=Math.sin(theta),cos=Math.cos(theta)
    let r=0,w=0
    for(let d=-3;d<=3;d++){
      const sample=ring[(k+d+count)%count]
      if(sample){const f=4-Math.abs(d);r+=f*sample;w+=f}
    }
    const h=levels[j],bend=smoothstep(h,.02,.166)
    const tuck=(j===5||j===8||j===11)
    // Only the jacket fronts lift. Keep the back of the facing inside
    // the waistband even when the spine bends away from the pelvis.
    const front=smoothstep(cos,-.17,.66)
    const cover=waist?smoothstep(cos,-.39,-.08):0
    // Follow the higher side of the opening above the bent knee.
    const sideRise=cover*(.67+.22*smoothstep(sin,.12,.74))
    const rise=lerp(.34,1,Math.max(front,sideRise))
    const scale=lerp(.858,.756,smoothstep(h,.01,.186))
    let radius=lerp(Math.min(.061,(w?r/w:.118)*.50),(w?r/w:.118)*scale,front)
      -.011*(1-smoothstep(h,-.08,.01))-(tuck?.0013:0)
    const depth=h*rise+.005*sin*smoothstep(h,0,.11)
    if(waist){
      const skin=waist(sin,hip+depth,.024+cos)
      const wrap=cover*smoothstep(h,-.039,.008)*(1-smoothstep(h,.142,.201))
      radius=lerp(radius,Math.max(radius,skin+.006),wrap)
    }
    xyz.push(sin*radius,hip+depth,centre+cos*radius)
    ids.push(pelvis,spine,0,0);weights.push(1-bend,bend,0,0)
    const shade=(tuck?.447:.63)*(1-.22*bend)
    colors.push(shade,shade,shade)
    if(j){
      const i=j*count+k,n=j*count+(k+1)%count
      index.push(i-count,n-count,i,i,n-count,n)
    }
  }
  geometry.setIndex(index)
  geometry.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
  geometry.setAttribute('skinIndex',new T.Uint16BufferAttribute(ids,4))
  geometry.setAttribute('skinWeight',new T.Float32BufferAttribute(weights,4))
  geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  geometry.computeVertexNormals()
  const mat=new T.MeshStandardMaterial({side:T.DoubleSide,vertexColors:true,roughness:.84})
  mat.color=mesh.material.userData.tint
  const lining=a.waistFacing=new T.SkinnedMesh(geometry,mat)
  lining.name='waist-facing'
  lining.frustumCulled=false
  lining.receiveShadow=true
  mesh.add(lining)
  lining.bind(mesh.skeleton,mesh.bindMatrix)
}

// Trace the cut edge including the back vent. UV duplicates are sewn into
// one physical edge. The hem and its facing have identical skinning so
// yaw, the walk cycle and a change in body proportions cannot open a gap.
export function sealHem(a,cut){
  if(a.hemFacing){
    a.hemFacing.removeFromParent()
    a.hemFacing.geometry.dispose()
    a.hemFacing.material.dispose()
    a.hemFacing=null
  }
  if(!cut.closed)return
  const layer=a.pleats||a.bottom
  const g=layer.geometry,{position:p,skinIndex:ids,skinWeight:w}=g.attributes
  const ix=g.index.array
  const weld=new Map(),edges=new Map(),refs=new Int32Array(p.count)
  for(const i of new Set(ix)){
    const key=[p.getX(i),p.getY(i),p.getZ(i)].map(x=>Math.round(x*1e5)).join('/')
    if(!weld.has(key))weld.set(key,i)
    refs[i]=weld.get(key)
  }
  for(let j=0;j<ix.length;j+=3)for(let k=0;k<3;k++){
    const x=refs[ix[j+k]],y=refs[ix[j+(k+1)%3]]
    if(x===y)continue
    const hash=Math.min(x,y)*p.count+Math.max(x,y)
    if(edges.has(hash))edges.delete(hash)
    else edges.set(hash,[x,y])
  }
  const hip=a.rest.Hips.point
  const ring=new Set()
  for(const [i,j] of edges.values())if(Math.max(p.getY(i),p.getY(j))<hip.y-.11){
    ring.add(i);ring.add(j)
  }
  // A continuous opaque facing is fitted even to a vented skirt. Use
  // the lowest vertex on each ray and close any dart along that ray.
  if(ring.size<8){
    const floor=Math.min(...Array.from(new Set(ix),i=>p.getY(i)))
    for(const i of new Set(ix))if(p.getY(i)<floor+.040)ring.add(i)
  }
  if(ring.size<3)throw new Error('Missing skirt hem: '+cut.id)
  const angle=i=>Math.atan2(p.getX(i)-hip.x,p.getZ(i)-hip.z)
  // The stitched hem already has an ordered boundary. Polar sorting
  // across a concave flute can reverse neighbouring segments.
  const sorted=[...ring].sort(g.userData.draft?(a,b)=>a-b:(a,b)=>angle(a)-angle(b))
  const pos=[],bones=[],weights=[],index=[]
  const influence=new Map()
  let h=0
  for(const i of sorted){
    pos.push(p.getX(i),p.getY(i),p.getZ(i))
    h+=p.getY(i)
    for(let j=4*i;j<4*i+4;j++){
      bones.push(ids.array[j]);weights.push(w.array[j])
      influence.set(ids.array[j],(influence.get(ids.array[j])||0)+w.array[j])
    }
  }
  const n=sorted.length
  for(let i=0;i<n;i++)index.push(i,(i+1)%n,n)
  pos.push(hip.x,h/n+.024,hip.z)
  const joints=[...influence].sort((a,b)=>b[1]-a[1]).slice(0,4)
  const total=joints.reduce((s,k)=>s+k[1],0)
  for(let j=0;j<4;j++){
    bones.push(joints[j]?.[0]||0)
    weights.push((joints[j]?.[1]||0)/total)
  }
  const geometry=new T.BufferGeometry()
  geometry.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  geometry.setAttribute('skinWeight',new T.Float32BufferAttribute(weights,4))
  geometry.setAttribute('skinIndex',new T.Uint16BufferAttribute(bones,4))
  geometry.setIndex(index)
  geometry.computeVertexNormals()
  const material=new T.MeshStandardMaterial({side:T.DoubleSide,roughness:.97})
  material.color.set(currentColors(a.config,cut.id).main).multiplyScalar(.30)
  const facing=a.hemFacing=new T.SkinnedMesh(geometry,material)
  facing.name='opaque-skirt-facing'
  facing.frustumCulled=false
  facing.castShadow=facing.receiveShadow=true
  layer.add(facing)
  facing.bind(layer.skeleton,layer.bindMatrix)
}

// Camera safety is applied on the common path used by the wardrobe,
// desktop pet, paired view, shoe close-up and photo capture.
export function garmentCamera(camera,actors,view,footTarget,focusPoint){
  const seen=actors.filter(a=>a.root.visible&&a.hemFacing)
  if(!seen.length)return
  if(view==='feet'){
    const focus=footTarget
    const dist=focus.distanceTo(camera.position)
    camera.position.y=Math.max(camera.position.y,.98)
    const z=Math.sqrt(Math.max(.16,dist*dist-(camera.position.y-focus.y)**2))
    camera.position.z=focus.z+z
    camera.lookAt(focus)
  }
  for(const actor of seen){
    const hem=actor.root.position.y+actor.rest.Hips.point.y
    const limit=actor.seatSkirt?.visible?hem+.42:hem+.126
    if(view==='feet'||camera.position.y>=limit)continue
    const base=focusPoint||camera.position.clone().addScaledVector(camera.getWorldDirection(new T.Vector3()),camera.position.z)
    camera.position.y=limit
    camera.lookAt(base)
  }
}
