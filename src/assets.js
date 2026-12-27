import { TextureLoader } from 'three'
const embedded = globalThis.velvetFiles
const textures = new TextureLoader()
export function file(path){
  const name=path.replace(/^\.\//,'')
  if(!embedded) return './'+name
  if(!embedded[name])throw new Error('Missing file '+name)
  return 'data:image/'+(name.endsWith('.png')?'png':'webp')+';base64,'+embedded[name]
}
export async function binary(path){
  if(embedded){
    const encoded=embedded[path.replace(/^\.\//,'')]
    if(Uint8Array.fromBase64)return Uint8Array.fromBase64(encoded).buffer
    const bytes=atob(encoded),data=new Uint8Array(bytes.length)
    for(let i=0;i<bytes.length;i++)data[i]=bytes.charCodeAt(i)
    return data.buffer
  }
  const result=await fetch(path)
  if(!result.ok)throw Error('Missing file '+path)
  return result.arrayBuffer()
}
export const loadTexture=path=>textures.loadAsync(file(path))
