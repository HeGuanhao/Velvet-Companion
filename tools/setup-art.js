import {readFile,writeFile,mkdir} from 'node:fs/promises'
import {Resvg} from '@resvg/resvg-js'

// Modern UI's native header is a bottom-up 24-bit BMP. Render our own ribbon
// directly from the game SVG and leave the native high-DPI text to Windows.
const svg=await readFile('public/velvet.svg','utf8')
const logo=new Resvg(svg,{fitTo:{mode:'width',value:43}}).render()
const {pixels,width,height}=logo
const W=150,H=57,row=(W*3+3)&~3
const bmp=Buffer.alloc(54+row*H,255)
bmp.fill(0,0,54)
bmp.write('BM')
for(const [at,v] of [[2,bmp.length],[10,54],[14,40],[18,W],[22,H],[34,H*row]])bmp.writeUInt32LE(v,at)
bmp.writeUInt16LE(1,26)
bmp.writeUInt16LE(24,28)
for(let y=0;y<height;y++)for(let x=0;x<width;x++){
  const i=(y*width+x)*4,a=pixels[i+3]/255
  const dest=54+row*(H-y-8)+3*(W-width-16+x)
  for(let j=0;j<3;j++)bmp[dest+j]=Math.min(255,Math.round(255*(1-a)+pixels[i+2-j]))
}
await mkdir('.work',{recursive:true})
await writeFile('.work/header.bmp',bmp)
