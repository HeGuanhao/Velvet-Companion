import * as T from 'three'

// A single shared edge table for moving hands, sleeves and the neckline.
// Keep the contact mesh intact. A visible triangle owns four draw triangles
// and its neighbours share the exact same midpoint and bone influences.
function topology(asset,count){
  const cut=asset.cut
  if(cut.contour)return cut.contour
  const {edge,body}=cut,edges=[],map=new Map()
  const Index=count+body.length<65535?Uint16Array:Uint32Array
  const indices=new Index(body.length*4)
  function half(a,b){
    if(a>b)[a,b]=[b,a]
    const key=a*count+b
    let id=map.get(key)
    if(id===undefined){
      id=count+edges.length/3
      map.set(key,id)
      edges.push(a,b,edge.has(a)&&edge.has(b)?1:0)
    }
    return id
  }
  for(let i=0;i<body.length;i+=3){
    const a=body[i],b=body[i+1],c=body[i+2]
    const d=half(a,b),e=half(b,c),f=half(c,a)
    indices.set([a,d,f,d,b,e,f,e,c,d,e,f],4*i)
  }
  return cut.contour={indices,edges:new Uint16Array(edges),count:count+edges.length/3}
}

function subdivide(c){
  const original=c.skin.mesh,base=original.geometry
  const table=topology(c.asset,base.attributes.position.count)
  const geo=new T.BufferGeometry()
  for(const [name,attr] of Object.entries(base.attributes)){
    const Type=attr.array.constructor
    const fine=new T.BufferAttribute(new Type(table.count*attr.itemSize),attr.itemSize,attr.normalized)
    geo.setAttribute(name,fine)
    if(['position','normal','skinIndex','skinWeight'].includes(name))continue
    const n=attr.itemSize,values=attr.array,edge=table.edges
    fine.array.set(values)
    for(let i=0,j=values.length;i<edge.length;i+=3){
      for(let k=0;k<n;k++)fine.array[j++]=(values[n*edge[i]+k]+values[n*edge[i+1]+k])*.5
    }
  }
  const visible=new table.indices.constructor(table.indices.length)
  geo.setIndex(new T.BufferAttribute(visible,1).setUsage(T.DynamicDrawUsage))
  const mesh=new T.SkinnedMesh(geo,original.material)
  mesh.name='Velvet.skin.close'
  mesh.frustumCulled=false
  mesh.castShadow=mesh.receiveShadow=true
  c.group.add(mesh)
  return {table,mesh,geo,version:-1,mask:-1}
}

function followBody(c,detail){
  const {mesh,geo,table}=detail,base=c.skin.geo.attributes
  if(detail.version!==base.position.version){
    detail.version=base.position.version
    mesh.bind(c.skin.mesh.skeleton,c.skin.mesh.bindMatrix)
    for(const name of ['position','normal','skinIndex','skinWeight']){
      const attr=geo.attributes[name]
      attr.array.set(base[name].array)
      attr.needsUpdate=true
    }
    const {position:p,normal:n,skinIndex:j,skinWeight:w}=geo.attributes
    const a=new T.Vector3(),b=new T.Vector3(),delta=new T.Vector3(),t=new T.Vector3()
    const weight=new Float32Array(mesh.skeleton.bones.length),ids=new Uint16Array(8)
    const edge=table.edges
    for(let i=0,k=base.position.count;i<edge.length;i+=3,k++){
      const left=edge[i],right=edge[i+1]
      a.fromBufferAttribute(n,left)
      b.fromBufferAttribute(n,right)
      delta.fromBufferAttribute(p,right).sub(t.fromBufferAttribute(p,left))
      t.addScaledVector(delta,.5)
      // Evaluate a cubic edge with endpoint tangent planes. The cap keeps
      // the fitted silhouette within the garment's clearance allowance.
      if(!edge[i+2]&&a.dot(b)>.42){
        const first=-.125*delta.dot(a),last=.125*delta.dot(b)
        delta.copy(a).multiplyScalar(first).addScaledVector(b,last).clampLength(0,.00075)
        t.add(delta)
      }
      p.setXYZ(k,t.x,t.y,t.z)
      a.add(b).normalize()
      n.setXYZ(k,a.x,a.y,a.z)
      let used=0
      for(let m=0;m<8;m++){
        const idx=4*(m<4?left:right)+(m%4),bone=j.array[idx],value=w.array[idx]
        if(!value)continue
        if(!weight[bone])ids[used++]=bone
        weight[bone]+=value
      }
      let sum=0
      for(let m=4*k;m<4*k+4;m++){
        let joint=0,best=0
        for(let r=0;r<used;r++)if(weight[ids[r]]>best){
          joint=ids[r];best=weight[joint]
        }
        j.array[m]=joint;w.array[m]=best;sum+=best;weight[joint]=0
      }
      for(let m=4*k;m<4*k+4;m++)w.array[m]/=sum
      while(used)weight[ids[--used]]=0
    }
    geo.boundingSphere=null
  }
  const index=c.skin.geo.index
  if(detail.mask!==index.version){
    const {body}=c.asset.cut,visible=geo.index
    const t=table.indices
    let out=0
    for(let i=0,k=0;i<body.length&&k<index.count;i+=3){
      if(body[i]!==index.array[k]||body[i+1]!==index.array[k+1]||body[i+2]!==index.array[k+2])continue
      for(let j=i*4;j<i*4+12;j++)visible.array[out++]=t[j]
      k+=3
    }
    if(out!==index.count*4)throw Error('Unmatched clothing mask')
    visible.count=out
    visible.needsUpdate=true
    detail.mask=index.version
  }
}

export function contourLOD(c,pitch){
  const show=pitch>(c.contour?.mesh.visible?497:597)
  if(show)followBody(c,c.contour??=subdivide(c))
  if(c.contour)c.contour.mesh.visible=show
  c.skin.mesh.visible=!show
}
