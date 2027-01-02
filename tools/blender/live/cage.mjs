// Capture the fitted wardrobe reference once. Only skeleton-independent
// vertex coordinates and ids are needed by the Blender registration.
import {readFile,writeFile,mkdir} from 'node:fs/promises'
import {join} from 'node:path'
import {loadHumanPackage,DEFAULT_HUMAN} from 'humanforge/human'
import {Texture} from 'three'
import {Actor} from '../../../src/actors.js'
import {presets} from '../../../src/looks.js'
import {loadStudioPack} from '../../../src/library.js'
import {physique} from '../../../src/fit.js'
import {sliders} from '../../../src/catalog.js'

const dir=process.argv[2]||'.work/live'
await mkdir(dir,{recursive:true})
const pkg=await loadHumanPackage('public/human',{
  fetch:async p=>new Uint8Array(await readFile(p)).buffer,loadTexture:async()=>new Texture()})
pkg.atelier=await loadStudioPack(p=>readFile('public/'+p))
pkg.manifest.proxies.push(...JSON.parse(await readFile('public/human/pieces.json')))
const mm=x=>Math.round(x*1e6)/1000
const limits=Object.fromEntries(sliders.flatMap(([,fields])=>fields.map(([key,,max=80])=>[key,max/100])))
for(const g of [1,0]){
  const tag=g?'M':'F',a=new Actor(pkg),orig=presets[g]
  const detail=Object.fromEntries(Object.keys(limits).map(k=>[k,orig.detail[k]??0]))
  const c={...orig,detail:{...orig.detail,...detail},clothes:[],hair:null,eyebrows:null,eyelashes:null,eyes:'grey'}
  a.form.apply(c)
  await a.avatar.setConfig({...DEFAULT_HUMAN,...physique(c)})
  const eyes=a.root.getObjectByName('eyes-high-poly').geometry
  eyes.computeBoundingBox()
  const {min,max}=eyes.boundingBox
  const points=a.avatar.positions.slice(0,3*(pkg.manifest.bodyVertexRange[1]+1))
  const out={tag,limits,aliases:Array.from(a.vertexIds),indices:Array.from(a.baseIndex.array||a.baseIndex),
    origin:[0,.5*(min.y+max.y),max.z].map(mm),positions:Array.from(points,mm)}
  await writeFile(join(dir,'input-'+tag+'.json'),JSON.stringify(out))
  console.log(tag,points.length/3,'points',out.indices.length/3,'triangles',Object.keys(limits).length,'face sliders')
}
