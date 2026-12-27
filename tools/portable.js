// Bundle the preview as a local file, with no server or CDN at runtime.
import { build } from 'esbuild'
import { readFile, writeFile, mkdir } from 'node:fs/promises'
import {tops,bottoms,shoes,eyes} from '../src/catalog.js'
import {thumbnailKeys} from './thumbnail-keys.js'
import { presets } from '../src/looks.js'
import {garments} from '../src/garments.js'
import {brows} from '../src/vanity.js'
const files={}
async function pack(path){
  files[path]=(await readFile('public/'+path)).toString('base64')
}
const manifest=JSON.parse(await readFile('public/human/manifest.json','utf-8'))
const items=JSON.parse(await readFile('public/human/pieces.json','utf-8'))
const keep=new Set(['high-poly','teeth_base','tongue01',...presets.flatMap(p=>[p.eyebrows,p.eyelashes]),
  'long01','short04',...brows.map(a=>a[0]),...shoes.map(a=>a[0])])
for(const key of thumbnailKeys)await pack('thumbs/'+key+'.webp')
manifest.proxies=manifest.proxies.filter(p=>keep.has(p.id))
delete manifest.mobileTextures
manifest.skins=manifest.skins.filter(s=>presets.some(p=>p.skin===s.id))
files['human/manifest.json']=Buffer.from(JSON.stringify(manifest)).toString('base64')
for (const p of [...manifest.proxies,...items]){
  // Only the ankle mesh is retained. Shoes use procedural surfaces.
  if(shoes.some(([id])=>id===p.id)){
    delete p.texture
    delete p.normalTexture
  }
  for (const key of [p.file,p.texture,p.normalTexture]){
    if(key)await pack('human/'+key)
  }
}
for(const [id] of [...tops.flat(),...bottoms.flat()])if(!items.some(q=>q.id===(garments[id].source||id)))throw Error(id)
for (const [eye] of eyes) await pack('human/eyes/'+eye+'.webp')
for (const look of presets) await pack('human/skins/'+look.skin+'_2k.webp')
for (const path of ['studio/wardrobe.vlt','human/pieces.json','human/body.glb.gz','human/shapes.bin.gz','atelier.png','audio/afternoon-window.mp3'])await pack(path)
const result=await build({entryPoints:['src/main.js'],bundle:true,platform:'browser',format:'iife',write:false,minify:true,target:'es2022'})
const code=result.outputFiles[0].text.replace(/<\/script/gi,'<\\/script')
const css=await readFile('src/style.css','utf8')
const notices=[]
for(const key of ['humanforge/LICENSE','humanforge/LICENSE.ASSETS.md','three/LICENSE','fflate/LICENSE','lucide/LICENSE']){
  notices.push(key+'\n\n'+await readFile('node_modules/'+key,'utf8'))
}
const noticesText=notices.join('\n\n----------------------------------------\n\n')
const icon='data:image/svg+xml;base64,'+(await readFile('public/velvet.svg')).toString('base64')
const html=(await readFile('index.html','utf8')).replaceAll('./velvet.svg',icon).replace('<link rel="stylesheet" href="./src/style.css">',()=>'<style>'+css+'</style>')
  .replace('<script type="module" src="./src/main.js"></script>',()=>'<script>window.velvetFiles='+JSON.stringify(files)+'</script><script>'+code+'</script>')
await mkdir('preview',{recursive:true})
await writeFile('preview/THIRD-PARTY.txt',noticesText)
await writeFile('preview/Velvet.html',html+'\n<!--\n'+noticesText.replace(/--/g,'—')+'\n-->')
console.log('preview/Velvet.html',Object.keys(files).length,'resources',(html.length/1048576).toFixed(1)+' MB')
