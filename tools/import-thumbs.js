import {readFile,writeFile} from 'node:fs/promises'
import {thumbnailKeys as keys,verifyThumbnails} from './thumbnail-keys.js'
const data=JSON.parse(await readFile(process.argv[2]||'.work/finalThumbs.json','utf8'))
verifyThumbnails(data)
const images=keys.map(id=>{
  const bytes=Buffer.from(data[id],'base64')
  if(bytes.toString('ascii',8,12)!=='WEBP'||bytes.length<420)throw Error('Invalid thumbnail: '+id)
  return bytes
})
for(const [i,id] of keys.entries())await writeFile('public/thumbs/'+id+'.webp',images[i])
console.log('已写入',keys.length,'张衣柜缩略图')
