import {readFile,writeFile,mkdir} from 'node:fs/promises'
import {Resvg} from '@resvg/resvg-js'

const logo=await readFile('public/velvet.svg','utf8')
function png(size){
  const source=size>=48?logo:logo.slice(0,logo.indexOf('  <g clip-path'))+
    '<g transform="translate(-22 -21) scale(1.084)"><use href="#ribbon"/></g></svg>'
  return new Resvg(source,{fitTo:{mode:'width',value:size}}).render().asPng()
}
const sizes=[16,20,24,32,40,48,64,96,128,256]
const images=sizes.map(png)
const header=Buffer.alloc(6+16*images.length)
header.writeUInt16LE(1,2)
header.writeUInt16LE(images.length,4)
let at=header.length
for(const [i,img] of images.entries()){
  const n=6+16*i
  header[n]=header[n+1]=sizes[i]%256
  header.writeUInt16LE(1,n+4)
  header.writeUInt16LE(32,n+6)
  header.writeUInt32LE(img.length,n+8)
  header.writeUInt32LE(at,n+12)
  at+=img.length
}
await mkdir('docs/media',{recursive:true})
await writeFile('desktop/velvet.ico',Buffer.concat([header,...images]))
await writeFile('docs/media/velvet.png',png(512))
console.log('Velvet.ico',sizes.join(' / '),'px')
