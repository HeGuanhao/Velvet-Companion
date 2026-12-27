// Apply a Blender form to the (unsplit) body before native detail sliders,
// joint helpers and clothing attachments are evaluated. The two avatars never
// share a writable base. Always start from the original for slider scrubbing.
function strength(n=0){
  if(!Number.isFinite(n))return 1
  return 1+Math.max(-1,Math.min(1,n))*(n<0?1:.45)
}
export function formDriver(pkg){
  const base=pkg.base.slice()
  return {base,apply(look){
    const asset=pkg.atelier?.get(look.gender?'avatar_M':'avatar_F')
    base.set(pkg.base)
    if(!asset)return
    const {header,bytes}=asset
    if(header.count*3!==base.length)throw Error('Wrong body cage')
    const deltas=asset.array(Int16Array,0,bytes.byteLength/2)
    const face=strength(look.detail?.sculpt), figure=strength(look.muscleTone)
    let offset=0
    for(const [key,count] of header.keys){
      let gain=['Silhouette','Arms','Legs'].includes(key)?figure:face
      if(key==='Orbit')gain*=strength(look.detail?.orbitDepth)
      gain/=1024*1000
      for(let i=0;i<count;i++){
        const j=3*deltas[offset++]
        base[j]+=deltas[offset++]*gain
        base[j+1]+=deltas[offset++]*gain
        base[j+2]+=deltas[offset++]*gain
      }
    }
    if(offset!==deltas.length)throw Error('Incomplete Blender sculpt')
  }}
}
