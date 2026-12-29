import * as T from 'three'
import {browDensity,browMax} from './vanity.js'

// Project the editable Blender curves, point by point, onto the personalised
// brow bone. UV triangles are stable between facial edits and between sexes.
const lookup=new WeakMap()
const hash=(x,y)=>Math.floor(x/6)+512*Math.floor(y/6)
const clamp=T.MathUtils.smoothstep
function raster(g){
  const uv=g.attributes.uv,indices=g.index.array
  const bins=new Map()
  for(let i=0;i<indices.length;i+=3){
    const a=indices[i],b=indices[i+1],c=indices[i+2]
    const y0=uv.getX(a)*2048,x0=uv.getY(a)*2048
    if(y0<1641||y0>1722||Math.abs(x0-1058.4)>168)continue
    const y1=uv.getX(b)*2048,y2=uv.getX(c)*2048,x1=uv.getY(b)*2048,x2=uv.getY(c)*2048
    const ax=x1-x0,ay=y1-y0,bx=x2-x0,by=y2-y0,det=ax*by-ay*bx
    if(Math.abs(det)<1.e-7)continue
    for(let j=Math.floor(Math.min(x0,x1,x2)/6);j<=Math.floor(Math.max(x0,x1,x2)/6);j++){
      for(let k=Math.floor(Math.min(y0,y1,y2)/6);k<=Math.floor(Math.max(y0,y1,y2)/6);k++){
        const key=j+512*k
        if(!bins.has(key))bins.set(key,[])
        bins.get(key).push({a,b,c,x0,y0,ax,ay,bx,by,det})
      }
    }
  }
  return (x,y)=>{
    for(const {a,b,c,x0,y0,ax,ay,bx,by,det} of bins.get(hash(x,y))||[]){
      const dx=x-x0,dy=y-y0,u=(dx*by-dy*bx)/det,v=(ax*dy-ay*dx)/det
      if(u<-.000001||v<-.000001||u+v>1.000001)continue
      return {ids:[a,b,c],w:[1-u-v,u,v]}
    }
    return null
  }
}

function bind(g,asset){
  let cache=lookup.get(g)
  if(!cache){cache={surface:raster(g),byStyle:new Map()};lookup.set(g,cache)}
  if(cache.byStyle.has(asset))return cache.byStyle.get(asset)
  const {count,steps}=asset.header
  const data=asset.array(Float32Array,0,count*2*(1+2*steps))
  const lines=[]
  let k=0
  for(const side of [-1,1])for(let i=0;i<count;i++){
    const size=data[k++],line=[]
    for(let j=0;j<steps;j++){
      const x=data[k++],y=data[k++]
      const t=clamp(x,14,39)*(1-clamp(x,87,128))
      const anchor=cache.surface(1058.4+side*x,1686+(y-1686)/1.205+2.5*t)
      if(anchor)line.push(anchor)
    }
    if(line.length===steps)lines.push({size,line,index:i})
  }
  // Pair corresponding hairs on both sides before appending extra layers.
  lines.sort((a,b)=>a.index-b.index)
  cache.byStyle.set(asset,lines)
  return lines
}

export function softStrands(mat){
  mat.forceSinglePass=true
  // A broad low-opacity edge avoids dropping subpixel strokes on WebView2
  // if the driver's transparent surface has no coverage samples.
  mat.onBeforeCompile=shader=>{
    shader.vertexShader='attribute float edgeFalloff;varying float wing;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>','#include <begin_vertex>\nwing=edgeFalloff;')
    shader.fragmentShader='varying float wing;\n'+shader.fragmentShader.replace(
      '#include <color_fragment>','#include <color_fragment>\ndiffuseColor.a*=exp(-3.3*wing*wing)/(1.+.43*fwidth(wing));')
  }
  return mat
}

export function tintBrows(actor,c=actor.config){
  const b=actor.archStrands
  if(!b)return
  b.material.color.set(c.eyebrowColor||'#382723')
  const density=browDensity(c),{base,strands,stride}=b.userData
  b.material.opacity=Math.min(1,density)*(b.userData.fade??1)
  const extra=Math.max(0,density-1)/(browMax-1)
  b.geometry.setDrawRange(0,(base+Math.round((strands-base)*extra))*stride)
}

export function detailBrows(actor){
  const old=actor.archStrands
  if(old){
    old.removeFromParent()
    old.geometry.dispose()
    old.material.dispose()
    actor.archStrands=null
  }
  const asset=actor.atelier?.get('arch_'+actor.config.eyebrows)
  if(!asset)return
  const body=actor.root.getObjectByName('body')
  const patch=actor.detailMesh.geometry
  const {position,normal,skinIndex,skinWeight}=patch.attributes
  const paths=bind(patch,asset)
  const steps=asset.header.steps
  const count=paths.length*steps*2,verts=new Float32Array(count*3)
  const colors=new Float32Array(count*4),wing=new Float32Array(count)
  const joints=new T.Uint16BufferAttribute(new Uint16Array(count*4),4)
  const weights=new T.Float32BufferAttribute(new Float32Array(count*4),4)
  const morph=patch.morphAttributes.position.map(()=>new Float32Array(count*3))
  const indices=[]
  const tmp=new T.Vector3(),spine=new T.Vector3(),transverse=new T.Vector3()
  const pt=Array.from({length:steps},()=>new T.Vector3())
  const normals=pt.map(()=>new T.Vector3())
  // At the arch a tilted brow also rotates its local surface normal.
  // Re-evaluate the curve frame while dragging without rebuilding morphs.
  function align(setup){
    let n=0
    for(const {line,size,index} of paths){
      // A spread of heights and a staggered highlight let individual
      // hairs catch the light without turning the brow into a flat bar.
      const variation=1+.241*Math.sin(n*13.413)+.133*Math.cos(n*1.33)
      const sheen=.41+.13*Math.sin(index*4.24)
      for(let j=0;j<steps;j++){
        const {ids,w}=line[j],p=pt[j].set(0,0,0),norm=normals[j].set(0,0,0)
        for(let l=0;l<3;l++){
          p.addScaledVector(tmp.fromBufferAttribute(position,ids[l]),w[l])
          norm.addScaledVector(tmp.fromBufferAttribute(normal,ids[l]),w[l])
        }
        norm.normalize()
        const f=j/(steps-1)
        p.addScaledVector(norm,.000071+.00036*f+.00047*variation*Math.sin(f*Math.PI))
      }
      for(let j=0;j<steps;j++){
        const {ids,w}=line[j],p=pt[j],f=j/(steps-1)
        spine.subVectors(pt[Math.min(steps-1,j+1)],pt[Math.max(0,j-1)]).normalize()
        const radius=size*.000654*(.736+.35*Math.sin(f*Math.PI)-.596*f)
        transverse.crossVectors(spine,normals[j]).normalize().multiplyScalar(radius)
        const hue=(.64+.98*Math.exp(-(((f-sheen)*3.55)**2))+.52*f)*variation**2
        if(setup&&j)indices.push(n-2,n-1,n,n,n-1,n+1)
        for(const sign of [-1,1]){
          const a=n*3,b=n*4
          verts[a]=p.x+transverse.x*sign;verts[a+1]=p.y+transverse.y*sign;verts[a+2]=p.z+transverse.z*sign
          if(!setup){n++;continue}
          wing[n]=sign
          colors[b]=hue;colors[b+1]=hue;colors[b+2]=hue;colors[b+3]=.88*(1-f**3.21)*(.636+.364*Math.sin(f*Math.PI))
          joints.copyAt(n,skinIndex,ids[0])
          weights.copyAt(n,skinWeight,ids[0])
          for(let k=0;k<morph.length;k++){
            const src=patch.morphAttributes.position[k].array
            for(let l=0;l<3;l++){
              const ix=ids[l]*3
              morph[k][a]+=src[ix]*w[l];morph[k][a+1]+=src[ix+1]*w[l];morph[k][a+2]+=src[ix+2]*w[l]
            }
          }
          n++
        }
      }
    }
  }
  align(true)
  const g=new T.BufferGeometry()
  g.setIndex(indices)
  g.setAttribute('position',new T.BufferAttribute(verts,3))
  g.setAttribute('color',new T.BufferAttribute(colors,4))
  g.setAttribute('edgeFalloff',new T.BufferAttribute(wing,1))
  g.setAttribute('skinIndex',joints)
  g.setAttribute('skinWeight',weights)
  g.morphTargetsRelative=true
  g.morphAttributes.position=morph.map(a=>new T.BufferAttribute(a,3))
  const mat=softStrands(new T.MeshBasicMaterial({side:T.DoubleSide,vertexColors:true,depthWrite:false,transparent:true,toneMapped:false}))
  const mesh=actor.archStrands=new T.SkinnedMesh(g,mat)
  mesh.name='portrait-arches'
  mesh.morphTargetDictionary=body.morphTargetDictionary
  mesh.morphTargetInfluences=body.morphTargetInfluences
  mesh.frustumCulled=false
  mesh.renderOrder=1
  mesh.bind(body.skeleton,body.bindMatrix)
  mesh.userData.strands=paths.length
  mesh.userData.base=paths.filter(p=>p.index<(asset.header.base??asset.header.count)).length
  mesh.userData.stride=(steps-1)*6
  mesh.userData.refit=()=>{
    align(false)
    g.attributes.position.needsUpdate=true
  }
  body.add(mesh)
  tintBrows(actor)
}
