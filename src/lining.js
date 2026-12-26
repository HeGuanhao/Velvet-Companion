import * as T from 'three'
import {currentColors} from './dyes.js'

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
  const sorted=[...ring].sort((a,b)=>angle(a)-angle(b))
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
export function garmentCamera(camera,actors,view,footTarget){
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
    const base=camera.position.clone().addScaledVector(camera.getWorldDirection(new T.Vector3()),camera.position.z)
    camera.position.y=limit
    camera.lookAt(base)
  }
}
