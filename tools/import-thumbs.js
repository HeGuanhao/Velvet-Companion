import {readFile,writeFile} from 'node:fs/promises'
import {hair,tops,bottoms,shoes} from '../src/catalog.js'
const data=JSON.parse(await readFile(process.argv[2]||'.work/finalThumbs.json','utf8'))
const keys=[...hair.flatMap((list,i)=>list.map(([id])=>'hair-'+i+'-'+id)),
  ...[...tops.flat(),...bottoms.flat(),...shoes].map(([id])=>id)]
for(const id of keys){
  const png=Buffer.from(data[id],'base64')
  if(png.toString('ascii',8,12)!=='WEBP'||png.length<420)throw Error('Invalid thumbnail: '+id)
  await writeFile('public/thumbs/'+id+'.webp',png)
}
console.log('已写入',keys.length,'张衣柜缩略图')
