import {BufferAttribute} from 'three'
import {garments} from './garments.js'
import {finishLevel,tailored} from './surfaces.js'
// The Blender garment rack is fitted over one neutral rest pose. References
// are taken on the *unpressed* pattern. Recutting sleeves on a larger body
// can insert different midpoints, so runtime vertex numbers are not enough.
const fields=new WeakMap()
const stride=1024, step=224 // 14 mm cells expressed in sixteenths of a mm
const cell=(x,y,z)=>(x*stride+y)*stride+z

function buildField(block,ref){
  let field=fields.get(block)
  if(field)return field
  field=new Map()
  for(let k=0;k<ref.length;k+=3){
    const key=cell(Math.floor(ref[k]/step),Math.floor(ref[k+1]/step),Math.floor(ref[k+2]/step))
    let bucket=field.get(key)
    if(!bucket)field.set(key,bucket=[])
    bucket.push(k)
  }
  fields.set(block,field)
  return field
}

function lookup(field,xyz,delta,x,y,z,total,contact){
  const a=Math.floor(x/step),b=Math.floor(y/step),c=Math.floor(z/step)
  const radius=step*step
  let sx=0,sy=0,sz=0,weight=0,shadow=0
  for(let i=a-1;i<=a+1;i++)for(let j=b-1;j<=b+1;j++)for(let l=c-1;l<=c+1;l++){
    const bucket=field.get(cell(i,j,l))
    if(!bucket)continue
    for(let n=0;n<bucket.length;n++){
      const k=bucket[n]
      const d=(xyz[k]-x)**2+(xyz[k+1]-y)**2+(xyz[k+2]-z)**2
      if(d<5)return k
      if(d>radius)continue
      const w=(1-d/radius)**2/(d+64)
      sx+=w*delta[k]
      sy+=w*delta[k+1]
      sz+=w*delta[k+2]
      if(contact)shadow+=(255-contact[k/3])*w
      weight+=w
    }
  }
  const fade=1/(weight+.000003)
  total[0]=sx*fade
  total[1]=sy*fade
  total[2]=sz*fade
  total[3]=shadow*fade/255
  return -1
}

// A second displacement field is derived by settling the actual Blender
// panel on the fitted form. Adapt the existing grading pass, including its
// midpoints and seam anchors, instead of guessing one runtime vertex order.
const withDrape=new WeakMap(),underCoat=new WeakMap()
function garmentDelta(actor,id,block){
  const {count,units}=block.header
  const pattern=block.array(Int16Array,count*6,count*3)
  const sim=actor.atelier.get('drape_'+id)
  if(finishLevel.value<2||!sim||sim.header.count!==count)return pattern
  const upper=garments[actor.config.clothes[0]]
  const covered=sim.header.yoke&&(upper.layer==='outer'||upper.trench)
  const cache=covered?underCoat:withDrape
  let delta=cache.get(sim)
  if(!delta){
    const detail=sim.array(Int16Array,0,count*3)
    const ratio=units/sim.header.units
    delta=new Float32Array(count*3)
    const yoke=covered&&sim.array(Uint8Array,6*count,count)
    for(let j=0;j<count;j++){
      const gain=yoke?ratio*(yoke[j]/255):ratio
      for(let k=3*j;k<3*j+3;k++)delta[k]=pattern[k]+gain*detail[k]
    }
    cache.set(sim,delta)
  }
  return delta
}

export function garmentSculpt(actor,g,id,indices,stay){
  const block=actor.atelier?.get('shape_'+id),pattern=g.userData.pattern
  if(!block||!pattern||pattern.base!==block.header.original)return
  const {count,units}=block.header
  const ref=block.array(Int16Array,0,count*3)
  const delta=garmentDelta(actor,id,block)
  const scale=1/(units*1000),temp=new Float32Array(4)
  const baked=actor.atelier.get('contact_'+id)
  const assembled=tailored(garments[id])&&actor.atelier.get('sewing_campus')
  const contact=assembled?.header?.shell===count?assembled.array(Uint8Array,0,count)
    :baked?.header.count===count?baked.array(Uint8Array,0,count):null
  // A missing contribution is neutral. Pleats and replacement topology do
  // not inherit stale vertex ids from a different cut.
  const depth=new Float32Array(g.attributes.position.count)
  g.setAttribute('seamDepth',new BufferAttribute(depth,1))
  const pos=g.attributes.position.array,anchor=pattern.points
  let field
  for(const i of indices){
    if(stay?.has(i))continue
    const k=i*3
    let j=k
    if(i>=pattern.base){
      const x=anchor[k]*16000,y=anchor[k+1]*16000,z=anchor[k+2]*16000
      if(i>=count||Math.abs(x-ref[k])>1.2||Math.abs(y-ref[k+1])>1.2||Math.abs(z-ref[k+2])>1.2){
        field??=buildField(block,ref)
        j=lookup(field,ref,delta,x,y,z,temp,contact)
      }
    }
    if(contact)depth[i]=j<0?temp[3]:1-contact[j/3]/255
    const shape=j<0?temp:delta
    if(j<0)j=0
    pos[k]+=shape[j]*scale
    pos[k+1]+=shape[j+1]*scale
    pos[k+2]+=shape[j+2]*scale
  }
  g.userData.sculpt=block.header.id
  // Canonical coordinates survive a different subdivision count when a
  // measurement, sleeve cuff or hem moves through a source triangle.
  g.userData.flatRef=pattern.points
  g.userData.pattern=null
}
