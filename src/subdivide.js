import {BufferAttribute,BufferGeometry,Vector3} from 'three'

// Refine only long edges. Preserve original indices, including all waist
// constraints, and split each shared edge exactly once. UV seams remain
// separate but get the same rest-space point and blended skinning weights.
export function subdivide(a,mesh,edge=.027,passes=2,plane=null){
  const g=mesh.geometry,lining=a.lining?.geometry===g?a.lining:null
  let full=(lining?.full||g.index).array,trim=lining?.trimmed?.array
  const {position,skinWeight,skinIndex,uv}=g.attributes
  const xyz=Array.from(position.array),weights=Array.from(skinWeight.array)
  const reference=g.userData.pattern,block=reference?Array.from(reference.points):null
  const ids=Array.from(skinIndex.array),coords=Array.from(uv.array)
  const keyCount=1<<20
  const joint=new Int32Array(8),weight=new Float32Array(8)
  const point=new Vector3()
  function midpoint(l,r,t=.5){
    if(l>r){[l,r]=[r,l];t=1-t}
    const p=l*3,q=r*3
    const index=xyz.length/3
    for(let i=0;i<3;i++)xyz.push(xyz[p+i]*(1-t)+xyz[q+i]*t)
    if(block)for(let i=0;i<3;i++)block.push(block[p+i]*(1-t)+block[q+i]*t)
    for(let i=0;i<2;i++)coords.push(coords[l*2+i]*(1-t)+coords[r*2+i]*t)
    let count=0
    weight.fill(0)
    for(let i=0;i<8;i++){
      const k=i<4?l*4+i:r*4+i-4
      if(!weights[k])continue
      const b=ids[k]
      let j=0
      while(j<count&&joint[j]!==b)j++
      if(j===count)joint[count++]=b
      weight[j]+=weights[k]*(i<4?1-t:t)
    }
    // Keep at most four influences, stabilizing ties at UV boundaries.
    const start=weights.length
    let sum=0
    for(let i=0;i<4;i++){
      let best=0
      for(let j=1;j<count;j++)if(weight[j]>weight[best]||weight[j]===weight[best]&&joint[j]<joint[best])best=j
      ids.push(weight[best]?joint[best]:0)
      weights.push(weight[best])
      sum+=weight[best]
      weight[best]=0
    }
    for(let j=start;j<weights.length;j++)weights[j]/=sum
    return index
  }
  // Signed rest-space cut. Share the exact same new point wherever two
  // triangles meet the pattern edge. Both the open and the lined version
  // of the garment retain the same UV, position and bone influences.
  if(plane){
    const cache=new Map()
    const distance=Array.from({length:position.count},(_,i)=>plane(xyz[3*i],xyz[3*i+1],xyz[3*i+2]))
    const crossing=(l,r)=>{
      if(l>r)[l,r]=[r,l]
      const key=l*keyCount+r
      if(cache.has(key))return cache.get(key)
      const t=distance[l]/(distance[l]-distance[r])
      const j=t<1e-6?l:t>1-1e-6?r:midpoint(l,r,t)
      cache.set(key,j)
      return j
    }
    const crop=src=>{
      const result=[]
      for(let k=0;k<src.length;k+=3){
        const polygon=[]
        for(let l=0;l<3;l++){
          const i=src[k+l],j=src[k+(l+1)%3]
          if(distance[i]>=0)polygon.push(i)
          if((distance[i]>=0)!==(distance[j]>=0))polygon.push(crossing(i,j))
        }
        for(let m=2;m<polygon.length;m++){
          const l=polygon[0],r=polygon[m-1],j=polygon[m]
          if(l!==r&&l!==j&&r!==j)result.push(l,r,j)
        }
      }
      return result
    }
    full=crop(full)
    if(trim)trim=crop(trim)
  }
  for(let iter=0;iter<passes;iter++){
    const halves=new Map()
    const split=(i,j)=>{
      const id=i<j?i*keyCount+j:j*keyCount+i
      if(halves.has(id))return halves.get(id)
      const x=i*3,y=j*3
      point.set(xyz[x]-xyz[y],xyz[x+1]-xyz[y+1],xyz[x+2]-xyz[y+2])
      const m=point.lengthSq()>edge*edge?midpoint(i,j):-1
      halves.set(id,m)
      return m
    }
    function faces(src){
      const out=[]
      const one=(x,y,z,m)=>out.push(x,m,z,m,y,z)
      const two=(x,y,z,m,n)=>{
        out.push(m,y,n)
        // Avoid very thin triangles when the two split edges differ in length.
        const dist=(i,j)=>(xyz[3*i]-xyz[3*j])**2+(xyz[3*i+1]-xyz[3*j+1])**2+(xyz[3*i+2]-xyz[3*j+2])**2
        if(dist(m,z)<dist(n,x))out.push(x,m,z,m,n,z)
        else out.push(x,m,n,x,n,z)
      }
      for(let j=0;j<src.length;j+=3){
        const x=src[j],y=src[j+1],z=src[j+2]
        const m=split(x,y),n=split(y,z),o=split(z,x)
        switch((m>=0?1:0)+(n>=0?2:0)+(o>=0?4:0)){
          case 0:out.push(x,y,z);break
          case 1:one(x,y,z,m);break
          case 2:one(y,z,x,n);break
          case 4:one(z,x,y,o);break
          case 3:two(x,y,z,m,n);break
          case 6:two(y,z,x,n,o);break
          case 5:two(z,x,y,o,m);break
          default:out.push(x,m,o,m,y,n,o,n,z,m,n,o)
        }
      }
      return out
    }
    const next=faces(full)
    if(next.length===full.length)break
    full=next
    if(trim)trim=faces(trim)
  }
  if(!plane&&xyz.length===position.array.length)return
  const refined=new BufferGeometry()
  for(const [name,values,size,Type] of [
    ['position',xyz,3,Float32Array],['uv',coords,2,Float32Array],
    ['skinIndex',ids,4,Uint16Array],['skinWeight',weights,4,Float32Array]
  ])refined.setAttribute(name,new BufferAttribute(new Type(values),size))
  if(block)refined.userData.pattern={...reference,points:new Float32Array(block)}
  refined.setIndex(full)
  if(plane){
    const rim=refined.userData.cutEdges=[]
    const points=new Set()
    for(const i of full)if(Math.abs(plane(xyz[3*i],xyz[3*i+1],xyz[3*i+2]))<1e-6)points.add(i)
    for(let i=0;i<full.length;i+=3)for(let j=0;j<3;j++){
      const x=full[i+j],y=full[i+(j+1)%3]
      if(points.has(x)&&points.has(y))rim.push(x,y)
    }
  }
  if(lining){
    g.setIndex(lining.full)
    lining.geometry=refined
    lining.full=refined.index
    refined.setIndex(trim)
    lining.trimmed=refined.index
  }
  a.refined??=[]
  a.refined.push({mesh,source:g,refined})
  mesh.geometry=refined
}
export function releasePatterns(a){
  for(const {mesh,refined,source} of a.refined||[]){
    if(mesh.geometry===refined)mesh.geometry=source
    refined.dispose()
  }
  a.refined=[]
}

// Smooth only fine irregularities on a high density form. The UV seams
// stay separate for shading but use the same positions and neighbours.
// Open edges move along their own loops so the garment never shrinks away
// from a shoulder or pulls the hem up into the belt.
const neighbours=new WeakMap()
function stitchPattern(g){
  const index=g.index.array,p=g.attributes.position
  const weld=new Map(),nodes=[],edges=new Map()
  const point=i=>{
    if(nodes[i])return nodes[i]
    const key=Math.round(p.getX(i)*10000)*1e9+Math.round(p.getY(i)*10000)*30000+Math.round(p.getZ(i)*10000)
    if(!weld.has(key))weld.set(key,{id:i,group:[],near:new Set(),edge:[]})
    const node=weld.get(key)
    node.group.push(i)
    return nodes[i]=node
  }
  for(let i=0;i<index.length;i+=3)for(let j=0;j<3;j++){
    const a=point(index[i+j]),b=point(index[i+(j+1)%3])
    if(a===b)continue
    a.near.add(b.id)
    b.near.add(a.id)
    const key=Math.min(a.id,b.id)*p.count+Math.max(a.id,b.id)
    if(edges.has(key))edges.delete(key)
    else edges.set(key,[a,b])
  }
  for(const [a,b] of edges.values()){
    a.edge.push(b.id)
    b.edge.push(a.id)
  }
  const pattern=Array.from(weld.values(),({id,group,near,edge})=>({
    id,group,around:edge.length===2?edge:Array.from(near),boundary:edge.length===2
  }))
  neighbours.set(g,pattern)
  return pattern
}
export function relaxPattern(g,passes=4,zone=null){
  const nodes=neighbours.get(g)||stitchPattern(g)
  const out=g.attributes.position.array,src=new Float32Array(out.length)
  for(let pass=0;pass<passes;pass++){
    src.set(out)
    for(const {id,group,around,boundary} of nodes){
      if(around.length<2)continue
      let x=0,y=0,z=0
      for(let j=0;j<around.length;j++){
        const i=3*around[j]
        x+=src[i];y+=src[i+1];z+=src[i+2]
      }
      const k=id*3
      const w=(boundary?.38:.51)*(zone?zone(src[k],src[k+1],src[k+2]):1)
      if(w<=0)continue
      const step=(value,total)=>value*(1-w)+total*w/around.length
      for(const i of group){
        out[i*3]=step(src[k],x)
        out[i*3+1]=step(src[k+1],y)
        out[i*3+2]=step(src[k+2],z)
      }
    }
  }
}
