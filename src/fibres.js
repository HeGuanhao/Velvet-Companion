import * as T from 'three'

// One tile encodes hundreds of non-parallel fibres. R is absorption, G changes
// the specular direction, B stores broken tips. Mipmaps keep them stable when
// the figure is small enough to sit beside the Windows notification area.
let atlas
export function fibreMap(){
  if(atlas)return atlas
  const W=1024,H=384, pixels=new Uint8Array(W*H*4)
  let seed=2914
  const rand=()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296)
  const yarn=Array.from({length:W},(_,i)=>({
    value:rand(), tilt:rand(), length:rand(), phase:rand()*6.28,
    local:.45+.16*Math.sin(i*.101)+.12*Math.cos(i*.32)+.09*Math.sin(i*.031)
  }))
  for(let j=0;j<H;j++){
    const f=j/(H-1)
    for(let i=0;i<W;i++){
      const a=(j*W+i)*4
      const id=(i+Math.floor(2.5*Math.sin(11*f+.02*i)+Math.cos(.08*i-17*f))+W)%W
      const q=yarn[id],wave=Math.sin(f*13+q.phase)
      pixels[a]=Math.min(255,Math.max(0,255*(q.value*.78+q.local*.4+wave*.064-.08)))
      pixels[a+1]=Math.round((q.tilt*.68+.17+wave*.14)*255)
      pixels[a+2]=q.length*255
      pixels[a+3]=255
    }
  }
  atlas=new T.DataTexture(pixels,W,H)
  atlas.wrapS=T.RepeatWrapping
  atlas.magFilter=T.LinearFilter
  atlas.minFilter=T.LinearMipmapLinearFilter
  atlas.generateMipmaps=true
  atlas.anisotropy=8
  atlas.needsUpdate=true
  return atlas
}
