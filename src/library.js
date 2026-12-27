import {binary} from './assets.js'

// Download once for a pair of avatars. All offsets are aligned so fitted geometry can
// share read-only typed views. Never serialize vertices or rig state to player saves.
const decoder=new TextDecoder()
export async function loadStudioPack(reader=binary){
  const input=await reader('./studio/wardrobe.vlt')
  const stream=new Blob([input]).stream().pipeThrough(new DecompressionStream('gzip'))
  const data=await new Response(stream).arrayBuffer()
  const view=new DataView(data)
  const read=(i,n)=>decoder.decode(new Uint8Array(data,i,n))
  if(read(0,4)!=='VLT1')throw Error('Unrecognized Blender library')
  const length=view.getUint32(4,true)
  const index=JSON.parse(read(8,length)), entries=new Map()
  for(const [key,[start,size]] of Object.entries(index)){
    const offset=8+length+start, end=offset+size
    const n=view.getUint32(offset,true), base=offset+4+n
    if(base>end||end>data.byteLength||base%4)throw Error('Broken asset '+key)
    const header=JSON.parse(read(offset+4,n))
    entries.set(key,{header,bytes:new DataView(data,base,end-base),
      array(Type,at,count){
        if(at<0||at+count*Type.BYTES_PER_ELEMENT>end-base)throw Error('Broken section '+key)
        return new Type(data,base+at,count)
      }})
  }
  return entries
}
