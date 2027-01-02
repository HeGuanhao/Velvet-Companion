import * as T from 'three'
import {addShape} from './library.js'
import {prepareLids,correctLids} from './lids.js'

function attribute(g,k,data,size,normalized=false){
  const a=new T.BufferAttribute(data,size,normalized)
  g.setAttribute(k,a)
  return a
}
function pick(source,ids,dim){
  if(!ids)return source
  const r=new source.constructor(ids.length*dim)
  for(let i=0;i<ids.length;i++)for(let j=0;j<dim;j++)r[i*dim+j]=source[dim*ids[i]+j]
  return r
}

export function skinPartition(asset){
  if(asset.cut)return asset.cut
  const b=asset.buffers,t=b['skin.t'],pos=b['skin.p'],owner=b['skin.owner']
  const quads=b['skin.quads'],front=[],head=[],body=[],map=new Int32Array(pos.length/3).fill(-1),ids=[],lookup=[]
  const enabled=new Uint8Array(quads.length/4)
  for(let i=0;i<quads.length;i+=4){
    const corners=quads.subarray(i,i+4),j=i/2
    if(owner[j]||owner[j+1]||corners.some(k=>pos[3*k+1]<=-128))continue
    enabled[i/4]=1
    for(const k of corners){
      if(map[k]===-1){map[k]=ids.length;ids.push(k)}
      front.push(map[k])
    }
  }
  for(let i=0;i<t.length;i+=3){
    if(!enabled[Math.floor(i/6)]){
      body.push(t[i],t[i+1],t[i+2])
      lookup.push(owner[i/3])
    }else{
      for(let j=i;j<i+3;j++){
        if(map[t[j]]<0)throw Error('Invalid portrait topology')
        head.push(map[t[j]])
      }
    }
  }
  const edge=new Set(body.filter(k=>map[k]!==-1))
  const seam=Array.from(edge,k=>[k,map[k]])
  return asset.cut={edge,quads:new Uint16Array(front),head:new Uint16Array(head),body:new Uint16Array(body),map,ids,lookup,seam}
}

function lock(a,geo){
  const index=a.avatar.bones.indexOf(a.bones.Head),n=geo.attributes.position.count
  const j=new Uint16Array(4*n),w=new Float32Array(4*n)
  for(let i=0;i<n;i++){j[4*i]=index;w[4*i]=1}
  attribute(geo,'skinIndex',j,4)
  attribute(geo,'skinWeight',w,4)
}

export function build(a,asset,key,mat,group){
  const {meta,buffers:b}=asset,geo=new T.BufferGeometry()
  const face=key==='face',trunk=key==='skin',k=face?'skin':key
  const {ids,map,head,body}=skinPartition(asset)
  const subset=face?ids:null
  const origin=meta.origin,neutral=Float32Array.from(pick(b[k+'.p'],subset,3),(v,i)=>(v+origin[i%3])*.001)
  attribute(geo,'position',neutral.slice(),3)
  geo.setIndex(new T.BufferAttribute(face?head:trunk?body:b[k+'.t'],1))
  if(trunk||face){
    for(const name of ['tone','rose','info','shadow'])attribute(geo,'cast_'+name,pick(b['skin.'+name],subset,4),4,true)
    attribute(geo,'occ',pick(b['skin.ao'],subset,1),1,true)
    attribute(geo,'local',pick(b['skin.p'],subset,3),3)
  }
  if(k==='roots')attribute(geo,'local',b['roots.p'],3)
  if(k==='eye'||k==='cornea')attribute(geo,'disk',b[k+'.disk'],2)
  if(k==='lash'||k==='brow'){
    attribute(geo,'fiber',b[k+'.fiber'],1,true)
    attribute(geo,'local',b[k+'.p'],3)
  }
  const influences=[]
  if(!trunk){
    lock(a,geo)
    geo.morphTargetsRelative=true
    geo.morphAttributes.position=[]
    for(const expr of meta.expression){
      const d=b[k+'@'+expr]
      if(!d)continue
      const data=new Float32Array(neutral.length)
      addShape(data,d,1,face?map:null)
      const morph=new T.BufferAttribute(data,3)
      morph.name=expr
      geo.morphAttributes.position.push(morph)
      if(face)for(let i=0;i<morph.count;i++){
        const fade=T.MathUtils.smoothstep(b['skin.p'][ids[i]*3+1],-126,-108)
        data[3*i]*=fade;data[3*i+1]*=fade;data[3*i+2]*=fade
      }
      influences.push(expr)
    }
    if(!influences.length)delete geo.morphAttributes.position
  }
  const mesh=new T.SkinnedMesh(geo,mat)
  mesh.name='Velvet.'+key
  mesh.frustumCulled=false
  mesh.castShadow=mesh.receiveShadow=face||trunk
  group.add(mesh)
  const part={mesh,geo,key,neutral,influences,quads:face?asset.cut.quads:null}
  if(!trunk)prepareLids(part,asset)
  return part
}

export function sculpt(part,asset,values){
  const {geo,neutral,key}=part,face=key==='face'
  const remap=face?asset.cut.map:null
  const prefix=(face?'skin':key)+'@'
  const b=asset.buffers,p=geo.attributes.position
  p.array.set(neutral)
  for(const k in values)addShape(p.array,b[prefix+k],values[k],remap)
  correctLids(part,asset,values)
  p.needsUpdate=true
  geo.computeVertexNormals()
  geo.boundingSphere=null
  geo.boundingBox=null
}

// Match original triangle ids, not just visible points. A single vertex at
// the edge of an armpit can otherwise restore a whole fan through a sleeve.
function owners(a){
  if(a.cageOwners)return a.cageOwners
  const t=a.baseIndex,n=a.vertexIds.length,r=new Map()
  for(let i=0;i<t.length;i+=3)r.set((t[i]*n+t[i+1])*n+t[i+2],1+i/3)
  return a.cageOwners=r
}

export function mask(a,cast){
  const cage=a.avatar.body.geometry.index
  if(cast.maskAt===cage)return
  const {lookup,body}=cast.asset.cut
  const geo=cast.skin.geo
  let index=cast.masks.get(cage)
  if(!index){
    const t=cage.array,n=a.vertexIds.length,ref=owners(a)
    const flag=new Uint8Array(1+a.baseIndex.length/3)
    flag[0]=1
    for(let i=0;i<t.length;i+=3){
      const id=ref.get((t[i]*n+t[i+1])*n+t[i+2])
      if(id)flag[id]=1
    }
    // Jaw triangles are taken out of the cage before this mask is built.
    const h=a.detailMesh.index
    for(let i=0;i<h.length;i+=3){
      const id=ref.get((h[i]*n+h[i+1])*n+h[i+2])
      if(id)flag[id]=1
    }
    const visible=[]
    for(let j=0;j<lookup.length;j++)if(flag[lookup[j]])visible.push(body[3*j],body[3*j+1],body[3*j+2])
    index=new Uint16Array(visible)
    cast.masks.set(cage,index)
  }
  // Keep a single GPU element buffer across dress / sit / stand changes.
  const draw=cast.drawIndex??=new T.BufferAttribute(new Uint16Array(body.length),1).setUsage(T.DynamicDrawUsage)
  draw.array.set(index)
  draw.array.fill(0,index.length,Math.max(index.length,draw.count))
  draw.count=index.length
  draw.needsUpdate=true
  if(geo.index!==draw)geo.setIndex(draw)
  cast.maskAt=cage
}

// Transfer the fitted A-pose displacement and the exact per-look skinning
// weights, including the runtime's wrist helpers, to the welded body.
export function bindSurface(a,cast,values){
  const {asset,skin}=cast,{buffers:b,meta}=asset
  const ref=a.avatar.body,source=ref.geometry.attributes,geo=skin.geo
  const pos=geo.attributes.position,old=source.position.array,sourceIds=a.vertexIds
  const table=cast.split??=new Int32Array(meta.points)
  for(let i=0;i<sourceIds.length;i++)table[sourceIds[i]]=i
  const skinIndex=geo.attributes.skinIndex||attribute(geo,'skinIndex',new Uint16Array(4*pos.count),4)
  const skinWeight=geo.attributes.skinWeight||attribute(geo,'skinWeight',new Float32Array(4*pos.count),4)
  const j=skinIndex.array,w=skinWeight.array,bones=ref.skeleton.bones
  const order=meta.bones.map(n=>{
    const bone=a.bones[n==='head'?'Head':n==='neck'?'Neck':n]
    return bones.indexOf(bone||a.bones.Head)
  })
  const oldJ=source.skinIndex.array,oldW=source.skinWeight.array
  const links=b['skin.cage'],bar=b['skin.bary'],join=b['skin.attach'],base=b.cage
  const vote=new Float64Array(bones.length),touched=new Uint16Array(19)
  const headIndex=bones.indexOf(a.bones.Head),neckIndex=bones.indexOf(a.bones.Neck)
  const spineIndex=bones.indexOf(a.bones.Spine2),rest=b['skin.p']
  if(Math.min(headIndex,neckIndex,spineIndex)<0)throw Error('Missing neck chain')
  let used=0
  const push=(bone,weight)=>{
    if(!weight)return
    if(!vote[bone])touched[used++]=bone
    vote[bone]+=weight
  }
  pos.array.set(skin.neutral)
  for(const name in values)addShape(pos.array,b['skin@'+name],values[name])
  for(let i=0;i<pos.count;i++){
    const t=asset.cut.edge.has(i)?0:join[i]/255,i3=3*i,i4=4*i
    if(t<1)for(let k=i4;k<i4+4;k++)push(order[b['skin.j'][k]],(1-t)*b['skin.w'][k]/255)
    for(let k=i3;k<i3+3&&t;k++){
      const u=bar[k]/65535*t
      if(!u)continue
      const source=links[k],id=table[source],p=3*id
      for(let c=0;c<3;c++)pos.array[i3+c]+=u*(old[p+c]-(base[3*source+c]+meta.origin[c])*.001)
      for(let q=4*id;q<4*id+4;q++)push(oldJ[q],oldW[q]*u)
    }
    // Across the throat, switching between a fifth shoulder influence and
    // the rotating head buckles adjacent triangles. Share the turn over
    // Head -> Neck -> Spine2 first. Return to the actual clothing weights
    // only at the outer slopes and where the collar meets the shoulders.
    const y=rest[i3+1],x=Math.abs(rest[i3])
    const pinned=asset.cut.edge.has(i)||y>=-127
    if(pinned||y>-191&&x<95){
      const {smoothstep}=T.MathUtils
      const side=pinned?0:Math.max(1-smoothstep(y,-191,-159),smoothstep(x,64,95))
      for(let r=0;r<used;r++)vote[touched[r]]*=side
      if(!side)used=0
      const head=pinned?1:smoothstep(y,-172,-125)
      const neck=smoothstep(y,-179,-137)
      push(headIndex,(1-side)*head)
      push(neckIndex,(1-side)*(1-head)*neck)
      push(spineIndex,(1-side)*(1-head)*(1-neck))
    }
    let sum=0
    for(let k=i4;k<i4+4;k++){
      let best=0,bone=0
      for(let r=0;r<used;r++)if(vote[touched[r]]>best){bone=touched[r];best=vote[bone]}
      j[k]=bone;w[k]=best;sum+=best;vote[bone]=0
    }
    if(sum<.5)throw Error('Missing bind weight at '+i)
    for(let k=i4;k<i4+4;k++)w[k]/=sum
    while(used)vote[touched[--used]]=0
  }
  pos.needsUpdate=skinIndex.needsUpdate=skinWeight.needsUpdate=true
  // Calculate normals over the continuous mesh, even if the outfit covers
  // part of it. Do not expose a dark rim where the mask cuts a triangle.
  geo.setIndex(cast.bindIndex??=new T.BufferAttribute(asset.cut.body,1))
  geo.computeVertexNormals()
  geo.boundingSphere=null
  cast.maskAt=null
  cast.freshNormals=true
  cast.masks=new WeakMap()
  mask(a,cast)
}

export function weld(cast){
  const face=cast.face.geo.attributes,body=cast.skin.geo.attributes
  const n=new T.Vector3(),v=new T.Vector3()
  const saved=cast.seamNormals??=new Float32Array(cast.asset.cut.seam.length*3)
  let k=0
  for(const [i,j] of cast.asset.cut.seam){
    // Keep the normal on the torso stable across a slider drag.
    face.position.copyAt(j,body.position,i)
    for(const m of cast.face.geo.morphAttributes.position)m.setXYZ(j,0,0,0)
    if(cast.freshNormals)n.fromBufferAttribute(body.normal,i).toArray(saved,k)
    n.fromArray(saved,k).add(v.fromBufferAttribute(face.normal,j)).normalize()
    k+=3
    body.normal.setXYZ(i,n.x,n.y,n.z)
    face.normal.setXYZ(j,n.x,n.y,n.z)
  }
  cast.freshNormals=false
  body.normal.needsUpdate=face.normal.needsUpdate=face.position.needsUpdate=true
}
