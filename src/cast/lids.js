import * as T from 'three'
import {addShape} from './library.js'

// The renderer builds a single texture of morph positions the first time a
// geometry is drawn. Its blink targets are immutable. The small, editable
// correction for a different lid shape travels in two vertex attributes so
// changing eye size doesn't rebuild every expression texture on every drag.
function applyCorrection(mat,left,right){
  const original=mat.onBeforeCompile
  const cache=mat.customProgramCacheKey()
  mat.customProgramCacheKey=()=>cache+'-lids-'+left+'-'+right
  mat.onBeforeCompile=function(s,renderer){
    original.call(this,s,renderer)
    s.vertexShader='attribute vec3 blinkL,blinkR;\n'+s.vertexShader.replace('#include <morphtarget_vertex>',`
      #include <morphtarget_vertex>
      #ifdef USE_MORPHTARGETS
        transformed+=blinkL*morphTargetInfluences[${left}]+blinkR*morphTargetInfluences[${right}];
      #endif
    `)
  }
}

const delta=new T.Vector3()
export function prepareLids(part,asset){
  const {key,mesh,geo,influences}=part
  const prefix=(key==='face'?'skin':key)+'@'
  const correctives=Object.keys(asset.buffers).filter(k=>k.startsWith(prefix+'blink')&&k.includes('!'))
  if(!correctives.length)return
  const left=influences.indexOf('blinkL'),right=influences.indexOf('blinkR')
  if(left<0||right<0)throw Error('Incomplete paired eyelid morphs on '+key)
  const data=part.lids={names:['blinkL','blinkR'],keys:new Set(),maps:[]}
  for(const name of data.names){
    geo.setAttribute(name,new T.BufferAttribute(new Float32Array(geo.attributes.position.array.length),3))
    for(const id of correctives){
      if(!id.startsWith(prefix+name+'!'))continue
      const control=id.split('!')[1]
      data.keys.add(control)
      data.maps.push([name,control,asset.buffers[id]])
    }
  }
  applyCorrection(mesh.material,left,right)
  if(mesh.castShadow){
    mesh.customDepthMaterial=new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking})
    applyCorrection(mesh.customDepthMaterial,left,right)
  }
  // CPU probes, including the glasses and seam checks, see the same point.
  mesh.getVertexPosition=function(i,p){
    T.Mesh.prototype.getVertexPosition.call(this,i,p)
    const attr=this.geometry.attributes,w=this.morphTargetInfluences
    if(w[left])p.addScaledVector(delta.fromBufferAttribute(attr.blinkL,i),w[left])
    if(w[right])p.addScaledVector(delta.fromBufferAttribute(attr.blinkR,i),w[right])
    return this.applyBoneTransform(i,p)
  }
}

export function correctLids(part,asset,values){
  const data=part.lids
  if(!data)return
  const signature=Array.from(data.keys,k=>values[k]).join('/')
  if(data.signature===signature)return
  data.signature=signature
  const attr=part.geo.attributes,face=part.key==='face'
  for(const name of data.names)attr[name].array.fill(0)
  for(const [name,k,shape] of data.maps)addShape(attr[name].array,shape,values[k],face?asset.cut.map:null)
  for(const name of data.names){
    if(face)for(const [,id] of asset.cut.seam)attr[name].setXYZ(id,0,0,0)
    attr[name].needsUpdate=true
  }
}
