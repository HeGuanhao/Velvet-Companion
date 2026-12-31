import * as T from 'three'
import {finishLevel} from './surfaces.js'
import {topology} from './skinTopology.js'

// Two uniformly subdivided, welded neutral studies from Anatomy.blend. The
// live rig keeps its original vertices, including UV duplicates and helpers.
// Each displacement is relative to its immediate parents on the fitted skin.
const fields=new WeakMap()
export function readSkin(asset){
  if(!asset)return null
  if(fields.has(asset))return fields.get(asset)
  const {cage:n,level1:m,level2:k,units}=asset.header,offset=(k-n)*4
  const parents=asset.array(Uint16Array,0,(k-n)*2)
  const delta=asset.array(Int16Array,offset,k*3)
  function link(a,b,fine=false){
    if(a<0||b<0||a===b)return -1
    const key=Math.min(a,b)*65536+Math.max(a,b)
    let lo=fine?m:n,hi=fine?k:m
    while(lo<hi){
      const id=(lo+hi)>>>1,i=2*(id-n)
      const v=parents[i]*65536+parents[i+1]
      if(v===key)return id
      if(v<key)lo=id+1
      else hi=id
    }
    return -1
  }
  const field={link,delta,n,m,k,step:1/(units*1000)}
  fields.set(asset,field)
  return field
}
export function skinField(actor){
  if(finishLevel.value<2)return null
  return readSkin(actor.atelier?.get(actor.male?'anatomy_M':'anatomy_F'))
}

// Resolve physical IDs once. At the clothes mask and the throat, do not
// move boundary points or create one-sided T junctions.
function physical(map,ids,field,fine=false){
  const labels=new Int32Array(map.geometry.attributes.position.count)
  map.originals.forEach((v,i)=>labels[i]=ids[v])
  for(const {a,b,id} of map.edges)labels[id]=field.link(ids[a],ids[b],fine)
  return labels
}
function buildPins(index,ids,field){
  const counts=new Int8Array(field.m)
  const pins=new Uint8Array(field.n)
  const add=(a,b)=>{
    const id=field.link(ids[a],ids[b])
    if(id>=0)counts[id]++
  }
  for(let i=0;i<index.length;i+=3){
    add(index[i],index[i+1])
    add(index[i+1],index[i+2])
    add(index[i+2],index[i])
  }
  for(let j=0;j<index.length;j++){
    const i=ids[index[j]],k=ids[index[j%3===2?j-2:j+1]]
    if(counts[field.link(i,k)]!==2)pins[i]=pins[k]=1
  }
  return pins
}
function relight(g,labels,field,weight){
  // Weld normals by physical ID including the two sides of a UV seam.
  // Suppress local bias where the fitted mask cuts triangles away.
  const v=g.attributes.position,normal=g.attributes.normal,idx=g.index.array
  const accumulator=new Float32Array(3*field.k)
  const p=new T.Vector3(),a=new T.Vector3(),b=new T.Vector3(),r=new T.Vector3()
  function add(v){
    const j=labels[v]*3
    if(j<0)return
    accumulator[j]+=a.x;accumulator[j+1]+=a.y;accumulator[j+2]+=a.z
  }
  for(let i=0;i<idx.length;i+=3){
    const x=idx[i],y=idx[i+1],z=idx[i+2]
    p.fromBufferAttribute(v,x)
    a.fromBufferAttribute(v,y).sub(p)
    b.fromBufferAttribute(v,z).sub(p)
    a.cross(b)
    add(x);add(y);add(z)
  }
  for(let j=0;j<normal.count;j++){
    const id=labels[j]
    if(id<0||!weight[j])continue
    r.fromArray(accumulator,3*id).normalize()
    p.fromBufferAttribute(normal,j)
    if(p.dot(r)<.52)continue
    p.lerp(r,.81*weight[j]).normalize()
    normal.setXYZ(j,p.x,p.y,p.z)
  }
  v.needsUpdate=normal.needsUpdate=true
  g.boundingBox=g.boundingSphere=null
}
function point(position,i,left,a,right,b,field,id,weight){
  const u=id>=0?weight*field.step:0,j=id<0?0:id*3
  const d=field.delta
  position.setXYZ(i,(left.getX(a)+right.getX(b))*.5+d[j]*u,
                    (left.getY(a)+right.getY(b))*.5+d[j+1]*u,
                    (left.getZ(a)+right.getZ(b))*.5+d[j+2]*u)
}

// Head mobile regions already have their own subdivision and blink targets.
// Extend the second resolution to ears, scalp and the edge of the jaw.
export function extraProfile(actor,field,patch){
  const ids=physical(patch,actor.vertexIds,field)
  const more=(a,b)=>field.link(ids[a],ids[b],true)>=0
  return {ids,more,pins:buildPins(patch.index,actor.vertexIds,field)}
}
export function sculptProfile(actor,field,patch,pass){
  const {pins,ids}=pass.profile
  const g=pass.geometry,p=g.attributes.position
  const labels=physical(pass,ids,field,true)
  const trunk=actor.root.getObjectByName('body').geometry.attributes.position
  const src=patch.geometry.attributes.position
  const moved=src.clone(),weight=new Float32Array(p.count)
  const smooth=T.MathUtils.smoothstep
  // Place the physical ear over the current width and angle sliders. Leave
  // the expression patch, mouth, brows and dynamic lids completely intact.
  function strength(at){
    const x=Math.abs(src.getX(at)),z=src.getZ(at),y=src.getY(at)
    return Math.max(1-smooth(z,.024,.092),smooth(x,.054,.079),
       smooth(y-actor.eyeY,.026,.090))
  }
  patch.originals.forEach((v,i)=>{
    const id=ids[i],w=pins[id]?0:strength(i)
    if(w)point(moved,i,trunk,v,trunk,v,field,id,1)
  })
  for(const {a,b,id} of patch.edges){
    const x=actor.vertexIds[a],y=actor.vertexIds[b]
    if(ids[id]<0||pins[x]||pins[y])continue
    // Intermediate positions come from the fitted low cage. Both endpoint
    // corrections must travel to the midpoint before the residual is added.
    const j=x*3,k=y*3,d=field.delta,t=.5*field.step
    point(moved,id,trunk,a,trunk,b,field,ids[id],1)
    moved.setXYZ(id,moved.getX(id)+t*(d[j]+d[k]),moved.getY(id)+t*(d[j+1]+d[k]),moved.getZ(id)+t*(d[j+2]+d[k+2]))
  }
  const old=new T.Vector3(),now=new T.Vector3()
  pass.originals.forEach((i,j)=>{
    const w=weight[j]=pins[ids[i]]?0:strength(i)
    if(w){
      old.fromBufferAttribute(p,j).lerp(now.fromBufferAttribute(moved,i),w)
      p.setXYZ(j,old.x,old.y,old.z)
    }
  })
  for(const {a,b,id} of pass.edges){
    const q=labels[id]
    if(q<0)continue
    const w=weight[id]=.5*(strength(a)+strength(b))
    if(w){
      old.fromBufferAttribute(p,id)
      point(p,id,moved,a,moved,b,field,q,1)
      old.lerp(now.fromBufferAttribute(p,id),w)
      p.setXYZ(id,old.x,old.y,old.z)
    }
  }
  relight(g,labels,field,weight)
}

function subdivideBody(source,visible,field,ids,pins,previous){
  const extra=previous?(a,b)=>field.link(ids[a],ids[b],true)>=0:null
  const patch=topology(source,visible,0,extra,true,ids)
  const geo=patch.geometry,labels=physical(patch,ids,field,!!previous)
  const weight=new Float32Array(labels.length)
  const {normal:n,position:p}=geo.attributes
  const {normal,position}=source.attributes
  const local=new Int32Array(position.count)
  patch.originals.forEach((i,j)=>{
    local[i]=j
    const id=ids[i]
    const w=weight[j]=previous?previous[i]:pins[id]?0:1
    if(previous)p.copyAt(j,position,i)
    else point(p,j,position,i,position,i,field,id,w)
    n.copyAt(j,normal,i)
  })
  const avg=new T.Vector3(),bNormal=new T.Vector3()
  for(const {a,b,id} of patch.edges){
    const i=local[a],j=local[b]
    const w=weight[id]=Math.min(weight[i],weight[j])
    point(p,id,p,i,p,j,field,labels[id],w)
    avg.fromBufferAttribute(n,i).add(bNormal.fromBufferAttribute(n,j)).normalize()
    n.setXYZ(id,avg.x,avg.y,avg.z)
  }
  return {geo,labels,weight}
}

// Fitted skin can contain thin triangles at the base of the neck and at
// finger webs. Filter curvature in the normal direction on welded vertices,
// not UV positions. Tangential sliding here would distort the painted skin.
function fairSkin({geo:g,labels,weight},field){
  const p=g.attributes.position.array,n=g.attributes.normal.array
  // Shared chart normals may differ in the package. Never open a split
  // during smoothing. Accumulate a single displacement per physical point.
  const axis=new Float32Array(3*field.k)
  for(let i=0;i<labels.length;i++){
    const j=3*labels[i]
    if(j<0)continue
    axis[j]+=n[i*3];axis[j+1]+=n[i*3+1];axis[j+2]+=n[i*3+2]
  }
  for(let i=0;i<axis.length;i+=3){
    const inv=1/Math.max(1.e-8,Math.sqrt(axis[i]**2+axis[i+1]**2+axis[i+2]**2))
    axis[i]*=inv;axis[i+1]*=inv;axis[i+2]*=inv
  }
  const sum=new Float32Array(field.k),mass=new Float32Array(field.k),idx=g.index.array
  const along=new Float32Array(3*field.k)
  function pair(i,j){
    const a=i*3,b=j*3
    const x=p[b]-p[a],y=p[b+1]-p[a+1],z=p[b+2]-p[a+2]
    const w=1/(.000002+x*x+y*y+z*z)
    const l=labels[i],r=labels[j]
    if(l<0||r<0)return
    const u=3*l,v=3*r
    along[u]+=x;along[u+1]+=y;along[u+2]+=z
    along[v]-=x;along[v+1]-=y;along[v+2]-=z
    sum[l]+=w*(x*n[a]+y*n[a+1]+z*n[a+2]);mass[l]+=w
    sum[r]-=w*(x*n[b]+y*n[b+1]+z*n[b+2]);mass[r]+=w
  }
  for(let pass=0;pass<5;pass++){
    along.fill(0)
    mass.fill(0)
    sum.fill(0)
    for(let j=0;j<idx.length;j+=3){
      const x=idx[j],y=idx[j+1],z=idx[j+2]
      pair(x,y);pair(y,z);pair(z,x)
    }
    for(let i=0;i<labels.length;i++){
      const id=labels[i]
      if(id<0||!mass[id]||!weight[i])continue
      const a=i*3
      // Equalize unusually thin triangles in the neck/shoulder transition.
      // Keep the silhouette and the seam fixed during tangential smoothing.
      const gain=Math.abs(p[a])<.142&&p[a+1]>1.25?.82:.32
      const neck=T.MathUtils.smoothstep(p[a+1],1.25,1.35)*(1-T.MathUtils.smoothstep(Math.abs(p[a]),.087,.15))
      if(neck){
        const b=3*id,x=along[b],y=along[b+1],z=along[b+2]
        const h=x*axis[b]+y*axis[b+1]+z*axis[b+2]
        const k=neck*.039/(1+Math.sqrt(x*x+y*y+z*z)*21)
        p[a]+=(x-h*axis[b])*k
        p[a+1]+=(y-h*axis[b+1])*k
        p[a+2]+=(z-h*axis[b+2])*k
      }
      const delta=.00032*Math.tanh(gain*sum[id]/(mass[id]*.00032))
      p[a]+=delta*axis[3*id];p[a+1]+=delta*axis[3*id+1];p[a+2]+=delta*axis[3*id+2]
    }
  }
}

export function buildSkin(g,ids,field){
  const pins=buildPins(g.index.array,ids,field)
  const a=subdivideBody(g,g.index.array,field,ids,pins)
  const b=subdivideBody(a.geo,a.geo.index.array,field,a.labels,pins,a.weight)
  fairSkin(b,field)
  relight(b.geo,b.labels,field,b.weight)
  a.geo.dispose()
  return b.geo
}
// Add the residual blend to every primary bone matrix. Primary weights
// stay normalized for CPU tools. The stock position and normal chunks then
// sum to exactly the eight-influence transform, including depth-only passes.
function extraJoints(shader){
  shader.vertexShader='attribute vec4 skinTailIndex,skinTailWeight;\n'+shader.vertexShader
    .replace('#include <skinbase_vertex>',`#include <skinbase_vertex>
      #ifdef USE_SKINNING
      if(skinTailWeight.x>0.){
        mat4 tail=getBoneMatrix(skinTailIndex.x)*skinTailWeight.x;
        if(skinTailWeight.y>0.)tail+=getBoneMatrix(skinTailIndex.y)*skinTailWeight.y;
        if(skinTailWeight.z>0.)tail+=getBoneMatrix(skinTailIndex.z)*skinTailWeight.z;
        if(skinTailWeight.w>0.)tail+=getBoneMatrix(skinTailIndex.w)*skinTailWeight.w;
        float share=1.-dot(skinTailWeight,vec4(1.));
        boneMatX=boneMatX*share+tail;
        boneMatY=boneMatY*share+tail;
        boneMatZ=boneMatZ*share+tail;
        boneMatW=boneMatW*share+tail;
      }
      #endif`)
}

function renderMaterials(original){
  // Share the skin shader's live makeup inputs, not JSON copies of the
  // uniforms, which can contain large textures and typed arrays.
  const view=Object.create(original)
  view.userData={}
  const material=new original.constructor().copy(view)
  material.userData=original.userData
  material.color=original.color
  material.customProgramCacheKey=()=>original.customProgramCacheKey()+'-eight'
  material.onBeforeCompile=(s,renderer)=>{
    original.onBeforeCompile(s,renderer)
    extraJoints(s)
  }
  const depth=new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking})
  depth.onBeforeCompile=extraJoints
  depth.customProgramCacheKey=()=>'velvet-depth-eight'
  return {material,depth}
}
export function releaseSkin(actor){
  const prev=actor.studioBody
  if(!prev)return
  prev.geo.dispose()
  prev.material.dispose()
  prev.depth.dispose()
  actor.studioBody=null
}

// Render-time substitution only. Neither poses, fitting nor colliders can
// observe a different topology. One cached skin per actor, no frame uploads.
export function detailedSkin(actor){
  const field=skinField(actor)
  if(!field||actor.scrubbing||!actor.root.visible)return
  const body=actor.root.getObjectByName('body')
  if(!body.visible||!body.geometry.index?.count)return
  const g=body.geometry,pos=g.attributes.position,norm=g.attributes.normal
  const prev=actor.studioBody
  if(prev&&prev.field===field&&prev.g===g&&prev.index===g.index&&prev.version===pos.version&&
      prev.normal===norm.version&&prev.weights===g.attributes.skinWeight.version)return prev
  releaseSkin(actor)
  const geo=buildSkin(g,actor.vertexIds,field)
  actor.studioBody={body,field,g,geo,...renderMaterials(body.material),
    original:body.material,originalDepth:body.customDepthMaterial,index:g.index,version:pos.version,normal:norm.version,
    weights:g.attributes.skinWeight.version}
  return actor.studioBody
}
