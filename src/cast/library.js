import {binary} from '../assets.js'
import {presets} from '../looks.js'

const types={i2:Int16Array,u1:Uint8Array,u2:Uint16Array,u4:Uint32Array,f4:Float32Array}

export async function readCast(tag,read=binary){
  const input=await read('./studio/cast-'+tag+'.vlt')
  const stream=new Blob([input]).stream().pipeThrough(new DecompressionStream('gzip'))
  const data=await new Response(stream).arrayBuffer(),view=new DataView(data)
  const string=(i,n)=>new TextDecoder().decode(new Uint8Array(data,i,n))
  const length=view.getUint32(4,true),start=8+length
  if(string(0,4)!=='VLC1'||start%4||start>data.byteLength)throw Error('Invalid portrait package')
  const meta=JSON.parse(string(8,length)),buffers=Object.create(null)
  if(meta.character!==tag||!meta.weld)throw Error('Incompatible portrait '+tag)
  for(const [name,[type,offset,n]] of Object.entries(meta.arrays)){
    const Type=types[type]
    if(!Object.hasOwn(types,type)||!Number.isSafeInteger(offset)||!Number.isSafeInteger(n)||
      offset<0||offset%4||n<0||start+offset+n*Type.BYTES_PER_ELEMENT>data.byteLength)
      throw Error('Damaged portrait stream '+name)
    buffers[name]=new Type(data,start+offset,n)
  }
  validate(meta,buffers)
  for(const key of Object.keys(meta.limits))if(!buffers['skin@'+key])throw Error('Missing face shape '+key)
  for(const key of meta.frames)if(!buffers['cage@'+key])throw Error('Missing body shape '+key)
  return {meta,buffers}
}

// Fail before fitting a partial model. A stale mesh paired with a newer
// cabinet can otherwise leave a visible body with no clothing masks.
function validate(meta,b){
  function check(key,type,count){
    const data=b[key]
    if(!(data instanceof type)||!data.length||data.length!==count)
      throw Error('Invalid character array '+key)
  }
  const counts={cage:meta.points}
  check('cage',Float32Array,3*meta.points)
  if(!b['cage@rest'])throw Error('Missing wardrobe binding')
  for(const part of ['skin','eye','cornea','teeth','brow','lash','tear','roots']){
    const n=counts[part]=Math.floor(b[part+'.p']?.length/3)
    check(part+'.p',Float32Array,3*n)
    const t=b[part+'.t']
    check(part+'.t',Uint16Array,3*Math.floor(t?.length/3))
    if(part==='eye'||part==='cornea')check(part+'.disk',Float32Array,2*n)
    if(part==='brow'||part==='lash')check(part+'.fiber',Uint8Array,n)
  }
  for(const [key,data] of Object.entries(b))if(key.includes('@')){
    const n=counts[key.split('@',1)[0]]
    // Sparse records have ascending unsigned ids in signed short storage.
    if(!(data instanceof Int16Array)||!n||!data.length||data.length%4||(data[data.length-4]&65535)>=n)
      throw Error('Invalid character shape '+key)
  }
  const n=counts.skin
  for(const name of ['tone','rose','info','shadow','j','w'])check('skin.'+name,Uint8Array,4*n)
  for(const name of ['attach','ao'])check('skin.'+name,Uint8Array,n)
  for(const name of ['bary','cage'])check('skin.'+name,Uint16Array,3*n)
  check('skin.owner',Uint16Array,b['skin.t'].length/3)
  check('skin.quads',Uint16Array,4*Math.floor(b['skin.quads']?.length/4))
  check('hair.guides',Uint8Array,meta.guides)
  check('hair.edge',Uint8Array,meta.guides)
  check('hair.path',Int16Array,3*b['hair.guides'].reduce((a,x)=>a+x,0))
}

// The authored neutral is the game's default look, not an all-zero MakeHuman
// face. Keep the old save format and both ends of every slider reachable.
export function controls(look,meta){
  const out={},neutral=presets[look.gender].detail
  for(const [key,max] of Object.entries(meta.limits)){
    const mid=neutral[key]??0,x=look.detail?.[key]??mid
    out[key]=Math.max(-1,Math.min(1,(x-mid)/Math.max(.001,max+(x<mid?mid:-mid))))
  }
  return out
}

export function addShape(target,array,gain,remap){
  if(!array||!gain)return
  const scale=gain/512000
  for(let i=0;i<array.length;i+=4){
    // The first short in each sparse record is an unsigned vertex id.
    const id=array[i]&65535
    const k=remap?remap[id]:id
    if(k<0)continue
    const j=k*3
    target[j]+=scale*array[i+1]
    target[j+1]+=scale*array[i+2]
    target[j+2]+=scale*array[i+3]
  }
}

// Both the clothes and the visible skin sample the same transformed points.
// The original chest/waist/leg tailoring already contributes ease, so those
// fields use only a fraction of the additional Blender shape.
const dimensions={
  'frame.shoulders':['shoulderFit',.61],'frame.chest':['chestFit',.33],
  'frame.waist':['waistFit',.38],'frame.hips':['hipFit',.82],
  'frame.arms':['armFit',.86],'frame.legs':['thighFit',.30],
  'Build.forearm':['forearmFit',.93],'Build.palm':['palmFit',.92],
  'Build.calf':['calfFit',.48]
}
export function fitCast(base,asset,look){
  if(!asset)return
  const {meta,buffers}=asset
  if(meta.points*3>base.length)throw Error('Body cage mismatch')
  addShape(base,buffers['cage@rest'],1)
  for(const name of meta.frames){
    const [key,gain]=dimensions[name]
    addShape(base,buffers['cage@'+name],gain*Math.max(-1,Math.min(1,look[key]||0)))
  }
}
