import * as T from 'three'
import {reliefSurface} from './relief.js'
import {eyelids,transferLid} from './eyelids.js'
import {shapeJaw} from './jaw.js'
import {browDensity} from './vanity.js'

// Subdivide only the facial patch. Reuse its connectivity across face edits,
// preserve UV splits, and never split the shared edge at the neck. Animation
// targets and skin weights are transferred from both ends of every new edge.
const edgeKey=(a,b)=>Math.min(a,b)*1048576+Math.max(a,b)
const v=()=>new T.Vector3()

function topology(g,index,level=0){
  const originals=[],edges=[],ids=new Map(),lines=new Map(),triangles=[]
  for(const i of index)if(!ids.has(i)){
    ids.set(i,originals.length)
    originals.push(i)
  }
  function line(a,b){
    const key=edgeKey(a,b)
    if(lines.has(key))return lines.get(key).count++
    lines.set(key,{a,b,count:1})
  }
  for(let i=0;i<index.length;i+=3){
    const a=index[i],b=index[i+1],c=index[i+2]
    line(a,b);line(b,c);line(c,a)
  }
  for(const edge of lines.values()){
    if(edge.count===1)continue
    if(level){
      // Restrict the denser rounds to the face, then to the three most
      // mobile patches. Split the neighbouring triangles at the same edges.
      const {a,b}=edge,uv=g.attributes.uv
      const x=Math.abs((uv.getY(a)+uv.getY(b))*1024-1058.4)
      const y=(uv.getX(a)+uv.getX(b))*1024
      if(x>158||y<1610||y>1930)continue
      if(level>1&&!(y>1681&&y<1747&&x<110||x<56&&y>1744&&y<1904))continue
    }
    edge.id=originals.length+edges.length
    edges.push(edge)
  }
  function split(a,b,c){
    const ab=lines.get(edgeKey(a,b)).id,bc=lines.get(edgeKey(b,c)).id,ca=lines.get(edgeKey(c,a)).id
    const A=ids.get(a),B=ids.get(b),C=ids.get(c)
    if(ab===undefined&&bc===undefined&&ca===undefined)return triangles.push(A,B,C)
    if(ab===undefined||bc===undefined&&ca!==undefined)return split(b,c,a)
    if(bc===undefined)return triangles.push(A,ab,C,ab,B,C)
    if(ca===undefined)return triangles.push(A,ab,C,ab,bc,C,ab,B,bc)
    triangles.push(A,ab,ca,B,bc,ab,C,ca,bc,ab,bc,ca)
  }
  for(let i=0;i<index.length;i+=3)split(index[i],index[i+1],index[i+2])
  const n=originals.length+edges.length, geometry=new T.BufferGeometry()
  geometry.setIndex(triangles)
  for(const key of ['position','normal'])geometry.setAttribute(key,new T.BufferAttribute(new Float32Array(n*3),3))
  function transfer(attr){
    const count=attr.itemSize,src=attr.array,dst=new Float32Array(n*count)
    let j=0
    for(const id of originals)for(let i=0;i<count;i++)dst[j++]=src[id*count+i]
    for(const {a,b} of edges)for(let i=0;i<count;i++)dst[j++]=(src[a*count+i]+src[b*count+i])*.5
    return new T.BufferAttribute(dst,count)
  }
  geometry.setAttribute('uv',transfer(g.attributes.uv))
  const indices=new T.Uint16BufferAttribute(new Uint16Array(n*4),4)
  const weights=new T.Float32BufferAttribute(new Float32Array(n*4),4)
  originals.forEach((id,j)=>{
    indices.copyAt(j,g.attributes.skinIndex,id)
    weights.copyAt(j,g.attributes.skinWeight,id)
  })
  for(const {a,b,id} of edges){
    const joints=new Map()
    for(const vertex of [a,b])for(let k=0;k<4;k++){
      const i=vertex*4+k,joint=g.attributes.skinIndex.array[i]
      const w=g.attributes.skinWeight.array[i]
      if(w)joints.set(joint,(joints.get(joint)||0)+w)
    }
    const best=[...joints].sort((a,b)=>b[1]-a[1]).slice(0,4)
    const total=best.reduce((x,q)=>x+q[1],0)
    best.forEach(([joint,w],k)=>{
      indices.array[id*4+k]=joint
      weights.array[id*4+k]=w/total
    })
  }
  geometry.setAttribute('skinIndex',indices)
  geometry.setAttribute('skinWeight',weights)
  geometry.morphTargetsRelative=true
  geometry.morphAttributes.position=g.morphAttributes.position.map(transfer)
  return {originals,edges,index,geometry}
}

// Work on the portrait's own morph, once before the higher resolutions
// inherit it. The shared source package stays untouched. Both vermilion
// margins move in concert even though the UV island opens at the seam.
function shapeSmile(geometry,channel){
  const smile=geometry.morphAttributes.position[channel]
  if(!smile)return
  const uv=geometry.attributes.uv
  const bell=t=>Math.exp(-t*t)
  for(let i=0;i<uv.count;i++){
    const u=uv.getY(i)*2048-1058.4,x=Math.abs(u),y=uv.getX(i)*2048
    if(y<1730||y>1910||x>147)continue
    const cheek=bell((x-80)/34)*bell((y-1789-.36*(67-x))/32)
    const corner=bell((x-38)/19)*bell((y-1857)/23)
    // The cheek lifts below the eye as the mouth spreads. Fade before
    // the lid itself to leave its blink and lash attachments untouched.
    const malar=bell((x-77)/34)*bell((y-1760+.24*(x-70))/17)*T.MathUtils.smoothstep(y,1730,1749)
    const centre=bell(x/26)
    const close=centre*(1.49*bell((y-1873)/8.3)-.91*bell((y-1848)/7.3))
    smile.setXYZ(i,
      smile.getX(i)+.001*Math.sign(u)*(.67*cheek-1.43*corner+.24*malar),
      smile.getY(i)+.001*(3.21*cheek+1.06*corner+1.35*malar+close),
      smile.getZ(i)+.001*(2.12*cheek-.77*corner+.86*malar))
  }
}

export function refineFace(actor){
  const body=actor.root.getObjectByName('body')
  const g=body.geometry,{position}=g.attributes
  const tris=g.index.array,face=[],rest=[]
  for(let i=0;i<tris.length;i+=3){
    const a=tris[i],b=tris[i+1],c=tris[i+2]
    const head=position.getY(a)>actor.eyeY-.129&&Math.abs(position.getX(a))<.112
    const target=head?face:rest
    target.push(a,b,c)
  }
  const old=actor.detailMesh
  if(!old||old.index.length!==face.length||old.index.some((id,j)=>id!==face[j])){
    if(old){
      old.mesh.removeFromParent()
      old.geometry.dispose()
      old.fine?.forEach(q=>q.geometry.dispose())
    }
    const patch=actor.detailMesh=topology(g,face)
    shapeSmile(patch.geometry,body.morphTargetDictionary.mouthSmile)
    // A neck triangle can cross the jaw sculpt's falloff even if its first
    // corner is below it. Pin all shared cage vertices, including UV splits.
    const trunk=new Set(rest.map(i=>actor.vertexIds[i]))
    patch.seam=[]
    patch.originals.forEach((i,j)=>{
      if(trunk.has(actor.vertexIds[i]))patch.seam.push([i,j])
    })
    const mesh=patch.mesh=new T.SkinnedMesh(patch.geometry,body.material)
    mesh.name='portrait'
    mesh.frustumCulled=false
    mesh.morphTargetDictionary=body.morphTargetDictionary
    mesh.morphTargetInfluences=body.morphTargetInfluences
    mesh.castShadow=mesh.receiveShadow=true
    actor.root.add(mesh)
  }
  const {mesh}=actor.detailMesh
  mesh.bind(body.skeleton,body.bindMatrix)
  mesh.material=body.material
  mesh.morphTargetInfluences=body.morphTargetInfluences
  mesh.morphTargetDictionary=body.morphTargetDictionary
  refreshPortrait(actor,body)
  g.setIndex(rest)
}

export function refreshPortrait(actor,body){
  const {geometry,mesh}=actor.detailMesh,g=body.geometry
  const {position,normal}=g.attributes
  eyelids(actor,body)
  refineSurface(actor.detailMesh,g)
  transferLid(actor.detailMesh,g,mesh)
  const {position:p,normal:n}=geometry.attributes
  shapeJaw(actor,position,p,n)
  for(const [i,j] of actor.detailMesh.seam){
    p.copyAt(j,position,i)
    n.copyAt(j,normal,i)
  }
  p.needsUpdate=n.needsUpdate=true
  actor.detailMesh.dirty=true
  if(actor.detailMesh.near)showPortrait(actor,!actor.scrubbing)
}

function refineSurface({originals,edges,geometry},source){
  const {position,normal}=source.attributes
  const p=geometry.attributes.position,n=geometry.attributes.normal
  originals.forEach((vertex,j)=>{
    p.copyAt(j,position,vertex)
    n.copyAt(j,normal,vertex)
  })
  // Cubic Hermite interpolation constrained by both tangent planes. Keep
  // the fine creases of the lips and eyelid by limiting high dihedral angles.
  const l=v(),r=v(),ln=v(),rn=v(),delta=v(),pt=v(),nm=v()
  for(const {a,b,id} of edges){
    l.fromBufferAttribute(position,a)
    r.fromBufferAttribute(position,b)
    ln.fromBufferAttribute(normal,a)
    rn.fromBufferAttribute(normal,b)
    delta.subVectors(r,l)
    const w=.125*T.MathUtils.smoothstep(ln.dot(rn),.06,.71)
    pt.lerpVectors(l,r,.5).addScaledVector(ln,-w*ln.dot(delta)).addScaledVector(rn,w*rn.dot(delta))
    nm.addVectors(ln,rn).normalize()
    p.setXYZ(id,pt.x,pt.y,pt.z)
    n.setXYZ(id,nm.x,nm.y,nm.z)
  }
  p.needsUpdate=n.needsUpdate=true
  geometry.boundingBox=geometry.boundingSphere=null
}

// Preserve the subdivision maps and all morph targets across edits. Only the
// rest positions change. No mesh allocation occurs on subsequent zooms.
export function showPortrait(actor,near){
  const patch=actor.detailMesh
  const field=actor.atelier?.get(actor.male?'relief_M':'relief_F')
  patch.near=!!(near&&field)
  patch.mesh.geometry=patch.geometry
  if(!patch.near)return
  if(!patch.fine){
    const a=topology(patch.geometry,patch.geometry.index.array,1)
    const b=topology(a.geometry,a.geometry.index.array,2)
    patch.fine=[a,b]
    patch.dirty=true
  }
  const [a,b]=patch.fine
  if(patch.dirty){
    refineSurface(a,patch.geometry)
    transferLid(a,patch.geometry,patch.mesh)
    refineSurface(b,a.geometry)
    reliefSurface(field,b.geometry)
    transferLid(b,a.geometry,patch.mesh)
    patch.dirty=false
  }
  patch.mesh.geometry=b.geometry
}

const headPoint=new T.Vector3()
export function portraitLOD(actor,camera,pixels){
  const patch=actor.detailMesh
  // Use projected head width in physical pixels, not zoom steps, so HiDPI
  // displays and portrait screenshots get the same detail at a given size.
  actor.bones.Head.getWorldPosition(headPoint)
  headPoint.applyMatrix4(camera.matrixWorldInverse)
  const width=.154*camera.projectionMatrix.elements[5]*pixels/(2*Math.max(.06,-headPoint.z))
  const close=!actor.scrubbing&&width>(patch.near?108:138)
  if(close!==!!patch.near)showPortrait(actor,close)
  // Let the brow strands and their mipmapped root wash cross-fade well
  // before the head mesh changes. Geometry-only relief has its own fade
  // so a small head and a live slider preview retain the normal map.
  const transition=T.MathUtils.smoothstep(width,86,238)
  const data=patch.mesh.material.userData
  if(data.nearLevel)data.nearLevel.value=transition
  if(data.meshRelief)data.meshRelief.value=patch.near?T.MathUtils.smoothstep(width,138,245):0
  patch.projectedWidth=width
  if(actor.archStrands){
    actor.archStrands.visible=patch.mesh.visible&&transition>.001
    actor.archStrands.userData.fade=transition
    actor.archStrands.material.opacity=Math.min(1,browDensity(actor.config))*transition
  }
  if(actor.lashes){
    actor.lashes.visible=patch.mesh.visible&&width>48
    actor.lashes.material.opacity=T.MathUtils.smoothstep(width,48,161)
  }
  if(actor.whiskers){
    actor.whiskers.visible=patch.mesh.visible&&width>66
    actor.whiskers.material.opacity=(actor.config.stubble??.6)*T.MathUtils.smoothstep(width,66,200)
  }
}
