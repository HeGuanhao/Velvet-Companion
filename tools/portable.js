// Bundle the preview as a local file, with no server or CDN at runtime.
import { build } from 'esbuild'
import { readFile, writeFile, mkdir, rename, unlink } from 'node:fs/promises'
import { createReadStream,createWriteStream } from 'node:fs'
import { pipeline } from 'node:stream/promises'
import { randomUUID } from 'node:crypto'
import {tops,bottoms,shoes,eyes} from '../src/catalog.js'
import {thumbnailKeys} from './thumbnail-keys.js'
import { presets } from '../src/looks.js'
import {garments} from '../src/garments.js'
import {brows} from '../src/vanity.js'
const lab=process.argv.includes('--surfaces')
const files={}
function pack(path){
  files[path]=null
}
const manifest=JSON.parse(await readFile('public/human/manifest.json','utf-8'))
const items=JSON.parse(await readFile('public/human/pieces.json','utf-8'))
const keep=new Set(['high-poly','teeth_base','tongue01',...presets.flatMap(p=>[p.eyebrows,p.eyelashes]),
  'long01','short04',...brows.map(a=>a[0]),...shoes.map(a=>a[0])])
if(!lab)for(const key of thumbnailKeys)pack('thumbs/'+key+'.webp')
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
    if(key)pack('human/'+key)
  }
}
for(const [id] of [...tops.flat(),...bottoms.flat()])if(!items.some(q=>q.id===(garments[id].source||id)))throw Error(id)
for (const [eye] of eyes) pack('human/eyes/'+eye+'.webp')
for (const look of presets) pack('human/skins/'+look.skin+'_2k.webp')
for (const path of ['studio/wardrobe.vlt','studio/cast-F.vlt','studio/cast-M.vlt','human/pieces.json','human/body.glb.gz','human/shapes.bin.gz','atelier.png',...(lab?[]:['audio/afternoon-window.mp3'])])pack(path)
const entry=lab?'tools/finishPreview.js':'src/main.js'
const result=await build({entryPoints:[entry],bundle:true,platform:'browser',format:'iife',write:false,minify:true,target:'es2022'})
const code=result.outputFiles[0].text.replace(/<\/script/gi,'<\\/script')
const styles=lab?['tools/finishPreview']:['src/style','src/market']
const notices=['Velvet portraits · Adapted from Google GNM. Character shapes, wardrobe bindings and detail levels modified for Velvet.\n\n'+await readFile('public/studio/GNM-LICENSE.txt','utf8')]
for(const key of ['humanforge/LICENSE','humanforge/LICENSE.ASSETS.md','three/LICENSE','fflate/LICENSE','lucide/LICENSE']){
  notices.push(key+'\n\n'+await readFile('node_modules/'+key,'utf8'))
}
const noticesText=notices.join('\n\n----------------------------------------\n\n')
const icon='data:image/svg+xml;base64,'+(await readFile('public/velvet.svg')).toString('base64')
let template=(await readFile(lab?'tools/finishPreview.html':'index.html','utf8')).replaceAll('./velvet.svg',icon)
for(const name of styles){
  const path=name+'.css',link='<link rel="stylesheet" href="./'+path+'">'
  if(!template.includes(link))throw Error('Missing stylesheet link: '+path)
  const css=await readFile(path,'utf8')
  template=template.replace(link,()=>'<style>'+css+'</style>')
}
const [before,after,extra]=template.split('<script type="module" src="./'+entry+'"></script>')
if(after===undefined||extra!==undefined)throw Error('Expected one application script in index.html')

// Preserve JSON.stringify's key order and payload, but do not retain every
// base64 asset plus multiple full copies of the page in the build process.
// Node's streaming base64 decoder buffers incomplete groups across reads.
async function* page(){
  yield before+'<script>window.velvetFiles={'
  let separator=''
  for(const [name,inline] of Object.entries(files)){
    yield separator+JSON.stringify(name)+':"'
    if(inline!==null)yield inline
    else yield* createReadStream('public/'+name,{encoding:'base64',highWaterMark:192*1024})
    yield '"'
    separator=','
  }
  yield '}</script><script>'+code+'</script>'+after+'\n<!--\n'+noticesText.replace(/--/g,'—')+'\n-->'
}
await mkdir('preview',{recursive:true})
await writeFile('preview/THIRD-PARTY.txt',noticesText)
const output=lab?'preview/Velvet-Bake-Studio.html':'preview/Velvet.html'
const temp=output+'.'+randomUUID()+'.tmp'
const stream=createWriteStream(temp,{flags:'wx'})
let created=false
stream.once('open',()=>{created=true})
try {
  await pipeline(page(),stream)
  await rename(temp,output)
} catch(error) {
  if(created)await unlink(temp).catch(()=>{})
  throw error
}
console.log(output,Object.keys(files).length,'resources',(stream.bytesWritten/1048576).toFixed(1)+' MiB')
