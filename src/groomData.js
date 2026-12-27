import {Vector3} from 'three'

// Keep the guide itself independent of the live head fit and ear motion. The GPU
// retains those constraints for every LOD, as well as the long-hair shoulder pins.
export function decodeGroom({header,bytes}){
  let offset=0
  const guides=new Array(header.count)
  for(let i=0;i<guides.length;i++){
    const n=bytes.getUint8(offset),flags=bytes.getUint8(offset+1)
    const g={points:new Array(n),finish:header.finish[flags&15],
      radius:bytes.getUint16(offset+2,true)/4096,tone:bytes.getUint16(offset+4,true)/16384,
      anchor:bytes.getInt16(offset+6,true)/1024,end:bytes.getInt16(offset+8,true)/1024,
      shoulder:!!(flags&16),tie:!!(flags&32)}
    offset+=10
    for(let k=0;k<n;k++,offset+=6)g.points[k]=new Vector3(
      bytes.getInt16(offset,true)/32,bytes.getInt16(offset+2,true)/32,bytes.getInt16(offset+4,true)/32)
    guides[i]=g
  }
  if(offset!==bytes.byteLength)throw Error('Incomplete groom')
  return {base:guides.slice(0,header.core),edge:guides.slice(header.core),cover:header.cover}
}
