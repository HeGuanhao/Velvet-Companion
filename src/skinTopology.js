import * as T from 'three'

// Reuse each patch’s connectivity across edits,
// preserve UV splits, and never split the shared edge at the neck. Animation
// targets and skin weights are transferred from both ends of every new edge.
const edgeKey=(a,b)=>Math.min(a,b)*1048576+Math.max(a,b)
const v=()=>new T.Vector3()

export function topology(g,index,level=0,extra=null,body=false,labels=null){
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
  // An open UV edge can still have a physical neighbour. Split it on both
  // sides in that case, or it would leave a long diagonal at a chart seam.
  const weld=labels?new Map():null
  const physical=edge=>edgeKey(labels[edge.a],labels[edge.b])
  if(weld)for(const edge of lines.values()){
    if(edge.count===1){
      const k=physical(edge)
      weld.set(k,(weld.get(k)||0)+1)
    }
  }
  for(const edge of lines.values()){
    if(edge.count===1&&(!weld||weld.get(physical(edge))!==2))continue
    if(extra&&!level&&!extra(edge.a,edge.b))continue
    if(level){
      // Restrict the denser rounds to the face, then to the three most
      // mobile patches. Split the neighbouring triangles at the same edges.
      const {a,b}=edge,uv=g.attributes.uv
      const x=Math.abs((uv.getY(a)+uv.getY(b))*1024-1058.4)
      const y=(uv.getX(a)+uv.getX(b))*1024
      if((x>158||y<1610||y>1930)&&!extra?.(edge.a,edge.b))continue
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
  // A new point can have more than four influences, e.g. head, neck,
  // spine, shoulder and arm. Truncating the shoulder on one side of an
  // edge causes a visible pit during a wave. Keep the residual weights.
  const tailIds=body?new T.Uint16BufferAttribute(new Uint16Array(n*4),4):null
  const tailWeights=body?new T.Float32BufferAttribute(new Float32Array(n*4),4):null
  const input=body&&g.attributes.skinTailWeight
  originals.forEach((id,j)=>{
    indices.copyAt(j,g.attributes.skinIndex,id)
    weights.copyAt(j,g.attributes.skinWeight,id)
    if(input){
      tailIds.copyAt(j,g.attributes.skinTailIndex,id)
      tailWeights.copyAt(j,input,id)
    }
  })
  let dropped=0
  for(const {a,b,id} of edges){
    const joints=new Map()
    for(const vertex of [a,b]){
      let share=1
      if(input)for(let i=vertex*4;i<vertex*4+4;i++){
        const w=input.array[i],joint=g.attributes.skinTailIndex.array[i]
        if(!w)break
        share-=w
        joints.set(joint,(joints.get(joint)||0)+w)
      }
      for(let i=vertex*4;i<vertex*4+4;i++){
        const joint=g.attributes.skinIndex.array[i],w=share*g.attributes.skinWeight.array[i]
        if(w>0)joints.set(joint,(joints.get(joint)||0)+w)
      }
    }
    const sorted=[...joints].sort((a,b)=>b[1]-a[1]||(body?a[0]-b[0]:0))
    const best=sorted.slice(0,4),total=best.reduce((x,q)=>x+q[1],0)
    best.forEach(([joint,w],k)=>{
      indices.array[id*4+k]=joint
      weights.array[id*4+k]=w/total
    })
    if(body&&sorted.length>4){
      let all=total
      for(let i=4;i<Math.min(8,sorted.length);i++)all+=sorted[i][1]
      for(let i=4;i<Math.min(8,sorted.length);i++){
        tailIds.array[id*4+i-4]=sorted[i][0]
        tailWeights.array[id*4+i-4]=sorted[i][1]/all
      }
      if(sorted.length>8)dropped++
    }
  }
  if(body){
    geometry.setAttribute('skinTailWeight',tailWeights)
    geometry.setAttribute('skinTailIndex',tailIds)
    geometry.userData.truncated=dropped
  }
  geometry.setAttribute('skinIndex',indices)
  geometry.setAttribute('skinWeight',weights)
  geometry.morphTargetsRelative=true
  if(!body)geometry.morphAttributes.position=g.morphAttributes.position.map(transfer)
  // No face expressions affect the trunk. Leave the two eyelid inputs zero
  // without reserving a full GPU texture layer per facial morph.
  else{
    const zero=new T.BufferAttribute(new Float32Array(3*n),3)
    geometry.setAttribute('lidShift',zero)
    geometry.setAttribute('lidTurn',zero)
  }
  return {originals,edges,index,geometry}
}

export function refineSurface({originals,edges,geometry},source){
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
