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
    const bytes=atob(embedded[path.replace(/^\.\//,'')])
    return Uint8Array.from(bytes,b=>b.charCodeAt(0)).buffer
  }
  const result=await fetch(path)
  if(!result.ok)throw Error('Missing file '+path)
  return result.arrayBuffer()
}
export const loadTexture=path=>textures.loadAsync(file(path))
