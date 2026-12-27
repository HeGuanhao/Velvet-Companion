import * as T from 'three'
import {shapeJaw} from './jaw.js'

// Subdivide only the facial patch. Reuse its connectivity across face edits,
// preserve UV splits, and never split the shared edge at the neck. Animation
// targets and skin weights are transferred from both ends of every new edge.
const edgeKey=(a,b)=>Math.min(a,b)*65536+Math.max(a,b)
const v=()=>new T.Vector3()

function topology(g,index){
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

export function refineFace(actor){
  const body=actor.root.getObjectByName('body')
  const g=body.geometry,{position,normal}=g.attributes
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
    }
    const patch=actor.detailMesh=topology(g,face)
    const mesh=patch.mesh=new T.SkinnedMesh(patch.geometry,body.material)
    mesh.name='portrait'
    mesh.frustumCulled=false
    mesh.morphTargetDictionary=body.morphTargetDictionary
    mesh.morphTargetInfluences=body.morphTargetInfluences
    mesh.castShadow=mesh.receiveShadow=true
    actor.root.add(mesh)
  }
  const {originals,edges,geometry,mesh}=actor.detailMesh
  mesh.bind(body.skeleton,body.bindMatrix)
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
  shapeJaw(actor,position,p,n)
  p.needsUpdate=n.needsUpdate=true
  g.setIndex(rest)
}
