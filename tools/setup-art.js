import {readFile,writeFile,mkdir} from 'node:fs/promises'
import {Resvg} from '@resvg/resvg-js'

// NSIS Modern UI expects an uncompressed bottom-up 24-bit BMP. Keep
// all text and checkboxes native so they respect the user's DPI.
function bitmap(svg){
  const {pixels,width,height}=new Resvg(svg).render()
  const row=(width*3+3)&~3
  const bmp=Buffer.alloc(54+row*height)
  bmp.write('BM')
  for(const [at,v] of [[2,bmp.length],[10,54],[14,40],[18,width],[22,height],[34,height*row]])
    bmp.writeUInt32LE(v,at)
  bmp.writeUInt16LE(1,26)
  bmp.writeUInt16LE(24,28)
  for(let y=0;y<height;y++)for(let x=0;x<width;x++){
    const i=(y*width+x)*4,dest=54+row*(height-1-y)+3*x
    for(let j=0;j<3;j++)bmp[dest+j]=pixels[i+2-j]
  }
  return bmp
}

const icon=await readFile('public/velvet.svg','utf8')
const emblem=(x,y,size)=>`<g transform="translate(${x} ${y}) scale(${size/512})">${icon}</g>`
const header=`<svg xmlns="http://www.w3.org/2000/svg" width="150" height="57">
  <rect width="150" height="57" fill="white"/>${emblem(91,7,43)}
</svg>`
const finish=`<svg xmlns="http://www.w3.org/2000/svg" width="164" height="314">
  <defs>
    <linearGradient id="paper" x1="0" y1="0" x2=".78" y2="1">
      <stop stop-color="#fff6ed"/><stop offset=".6" stop-color="#f4d8d1"/><stop offset="1" stop-color="#dea1a1"/>
    </linearGradient>
    <linearGradient id="fold" x1="0" y1=".1" x2=".9" y2="1">
      <stop stop-color="#af3657"/><stop offset=".43" stop-color="#8b274e"/><stop offset="1" stop-color="#42102e"/>
    </linearGradient>
    <path id="glint" d="M0 -9 Q1 -1 7 0 Q1 1 0 9 Q-1 1 -7 0 Q-1 -1 0 -9Z"/>
  </defs>
  <rect width="164" height="314" fill="url(#paper)"/>
  <path d="M0 99 Q32 12 164 42 L164 0 H0Z" fill="#fff8ee" opacity=".57"/>
  <path d="M0 220 Q78 266 164 166 V314 H0Z" fill="#d37b88"/>
  <path d="M0 295 C77 173 131 290 164 190 V314 H0Z" fill="url(#fold)"/>
  <path d="M-6 278 C73 159 136 284 170 165 M-5 313 Q45 234 174 267" fill="none" stroke="#ffd5ae" stroke-width="1"/>
  <use href="#glint" x="131" y="63" fill="#fffdf4"/>
  <use href="#glint" x="33" y="186" fill="#fffaf1"/>
  <use href="#glint" x="117" y="268" fill="#ffe4c8"/>
  ${emblem(34,88,96)}
</svg>`

await mkdir('.work',{recursive:true})
await writeFile('.work/header.bmp',bitmap(header))
await writeFile('.work/finish.bmp',bitmap(finish))
