import * as T from 'three'

// The master has quadrilateral loops around lids and lips. Use Catmull-
// Clark on those actual Blender quads. Triangulating first would move the
// eyelids differently depending on each quad's diagonal. Boundary vertices
// remain pinned, keeping a watertight edge on the unsubdivided neck.
function stencil(quads,n){
  const centers=quads.length/4,offset=n+centers
  const neighbours=Array.from({length:n},()=>[]),rings=Array.from({length:n},()=>[])
  const boundary=new Set(),all=new Map(),edge=[],faces=new Uint32Array(quads.length*4)
  for(let i=0;i<quads.length;i+=4){
    const f=n+i/4
    for(let j=0;j<4;j++){
      const a=quads[i+j],b=quads[i+(j+1)%4]
      const id=Math.min(a,b)*n+Math.max(a,b)
      let index=all.get(id)
      if(index==null){
        index=edge.length/4
        edge.push(a,b,f,-1)
        all.set(id,index)
        neighbours[a].push(b)
        neighbours[b].push(a)
      }else edge[4*index+3]=f
      rings[a].push(f)
      const at=4*(i+j)
      faces[at]=a
      faces[at+1]=index+offset
      faces[at+2]=f
      faces[4*(i+(j+1)%4)+3]=index+offset
    }
  }
  for(let j=0;j<edge.length;j+=4)if(edge[j+3]<0){
    boundary.add(edge[j]);boundary.add(edge[j+1])
  }
  const row=new Uint32Array(n+1),idx=[]
  for(let i=0;i<n;i++){
    const k=neighbours[i].length
    if(!boundary.has(i)&&rings[i].length===k)idx.push(...neighbours[i],...rings[i])
    row[i+1]=idx.length
  }
  const count=offset+edge.length/4
  const tri=count>65535?new Uint32Array(faces.length*1.5):new Uint16Array(faces.length*1.5)
  for(let i=0,j=0;i<faces.length;i+=4,j+=6){
    tri[j]=faces[i];tri[j+1]=faces[i+1];tri[j+2]=faces[i+2]
    tri[j+3]=faces[i];tri[j+4]=faces[i+2];tri[j+5]=faces[i+3]
  }
  return {n,offset,centers,row,boundary,index:new Uint32Array(idx),edges:new Int32Array(edge),count,quads,faces,tri}
}
function refine(s,source,attr){
  const {quads,n,edges,row,index,offset,count}=s,size=source.itemSize,raw=source.array
  const result=attr||new T.BufferAttribute(new raw.constructor(count*size),size,source.normalized)
  const data=result.array
  data.set(raw)
  for(let i=0;i<quads.length;i+=4){
    const k=(n+i/4)*size
    for(let j=0;j<size;j++)
      data[k+j]=.25*(raw[quads[i]*size+j]+raw[quads[i+1]*size+j]+raw[quads[i+2]*size+j]+raw[quads[i+3]*size+j])
  }
  for(let i=0;i<edges.length;i+=4){
    const k=(offset+i/4)*size
    for(let j=0;j<size;j++){
      const pair=raw[edges[i]*size+j]+raw[edges[i+1]*size+j]
      data[k+j]=edges[i+3]<0?.5*pair:.25*(pair+data[edges[i+2]*size+j]+data[edges[i+3]*size+j])
    }
  }
  for(let i=0;i<n;i++){
    const k=(row[i+1]-row[i])*.5
    if(!k)continue
    for(let j=0;j<size;j++){
      let sum=0
      for(let h=row[i];h<row[i+1];h++){
        const id=index[h]
        sum+=(id<n?raw:data)[id*size+j]
      }
      data[i*size+j]=(1-2/k)*raw[i*size+j]+sum/(k*k)
    }
  }
  result.name=source.name
  result.needsUpdate=true
  return result
}
function refineLevel(part,level,geo,quads){
  const {levels}=part
  const slot=levels[level]??={stencil:stencil(quads,geo.attributes.position.count)}
  const s=slot.stencil
  if(!slot.fine){
    const fine=slot.fine=new T.BufferGeometry()
    fine.setIndex(new T.BufferAttribute(s.tri,1))
    for(const [k,attr] of Object.entries(geo.attributes)){
      if(k==='normal'||k==='position')continue
      if(k==='skinIndex'||k==='skinWeight'){
        const data=new attr.array.constructor(s.count*4)
        for(let i=0;i<data.length;i+=4)data[i]=attr.array[0]
        fine.setAttribute(k,new T.BufferAttribute(data,4))
      }else fine.setAttribute(k,refine(s,attr))
    }
    fine.morphTargetsRelative=true
    fine.morphAttributes.position=geo.morphAttributes.position.map(m=>refine(s,m))
  }
  const fine=slot.fine
  if(slot.generation!==part.generation){
    fine.setAttribute('position',refine(s,geo.attributes.position,fine.attributes.position))
    if(part.lids&&slot.lidKey!==part.lids.signature){
      for(const k of part.lids.names)refine(s,geo.attributes[k],fine.attributes[k])
      slot.lidKey=part.lids.signature
    }
    fine.computeVertexNormals()
    // Keep the same lighting over the neck seam on every level. Boundary
    // edges get linear midpoints, so interpolate their welded normals too.
    const a=geo.attributes.normal,b=fine.attributes.normal
    for(const i of s.boundary)b.copyAt(i,a,i)
    const v=new T.Vector3(),w=new T.Vector3()
    for(let j=0;j<s.edges.length;j+=4)if(s.edges[j+3]<0){
      v.fromBufferAttribute(a,s.edges[j]).add(w.fromBufferAttribute(a,s.edges[j+1])).normalize()
      b.setXYZ(s.offset+j/4,v.x,v.y,v.z)
    }
    fine.boundingSphere=null
    slot.generation=part.generation
  }
  return slot
}

export function closeup(part,level=1){
  part.levels??=[]
  let geo=part.geo,quads=part.quads
  for(let i=0;i<level;i++){
    const slot=refineLevel(part,i,geo,quads)
    geo=slot.fine
    quads=slot.stencil.faces
  }
  part.mesh.geometry=geo
}

const focus=new T.Vector3(),aim=new T.Vector3(),turn=new T.Quaternion()
export function projectedFace(a,camera,pixels){
  const head=a.bones.Head,rest=a.rest.Head
  turn.copy(rest.w).invert().premultiply(head.getWorldQuaternion(turnQ))
  aim.set(0,a.model.asset.meta.origin[1]*.001,a.model.asset.meta.origin[2]*.001-.067)
  aim.sub(rest.point).applyQuaternion(turn)
  head.getWorldPosition(focus).add(aim).applyMatrix4(camera.matrixWorldInverse)
  if(focus.z>-.02)return 0
  const p=camera.projectionMatrix.elements,z=camera.isOrthographicCamera?1:-focus.z
  if(Math.abs(focus.y)>z/p[5]+.143||Math.abs(focus.x)>z/p[0]+.12)return 0
  return .157*p[5]*pixels/(2*z)
}
const turnQ=new T.Quaternion()
