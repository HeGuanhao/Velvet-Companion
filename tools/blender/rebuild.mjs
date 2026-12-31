// Build in a fresh studio so an artist's .blend edits and the last playable
// library survive an interrupted bake. No existing pack is copied into it.
import {spawnSync} from 'node:child_process'
import {cp,mkdir,mkdtemp,readFile,readdir,copyFile,rename} from 'node:fs/promises'
import {fileURLToPath} from 'node:url'
import path from 'node:path'
import {hair,tops,bottoms,shoes} from '../../src/catalog.js'
import {brows} from '../../src/vanity.js'
import {loadStudioPack} from '../../src/library.js'
import {inspectFinish,loomNames,solvedPatterns} from './inspectFinish.mjs'

const root=fileURLToPath(new URL('../../',import.meta.url))
const args=process.argv.slice(2)
let edits
const flags=new Set()
for(let i=0;i<args.length;i++){
  const option=args[i]
  if(option==='--edits'){
    if(edits||!args[i+1]||args[i+1].startsWith('--'))throw Error('Expected --edits <folder>')
    edits=path.resolve(root,args[++i])
  }else if(['--room','--cpu','--install'].includes(option))flags.add(option)
  else throw Error('Unknown option '+option)
}
const blender=process.env.VELVET_BLENDER||'blender'
const work=path.join(root,'.work')
await mkdir(work,{recursive:true})
const stage=await mkdtemp(path.join(work,'bake-'))
const studio=path.join(stage,'.work','blender')
console.log('Isolated build',stage)
for(const name of ['src','public/human','package.json','tools/blender']){
  await cp(path.join(root,name),path.join(stage,name),{recursive:true,filter:file=>!file.endsWith('__pycache__')})
}
// Work on copies only. Rebuild references first so untouched designs stay on
// the same skeleton, and edits cannot reuse stale files from an earlier bake.
const overrides=[]
if(edits){
  const folder=path.join(studio,'overrides')
  await mkdir(folder,{recursive:true})
  for(const entry of await readdir(edits,{withFileTypes:true})){
    if(!entry.isFile()||!entry.name.toLowerCase().endsWith('.blend'))continue
    overrides.push(entry.name)
    await copyFile(path.join(edits,entry.name),path.join(folder,entry.name))
  }
  if(!overrides.length)throw Error('No .blend files in '+edits)
  if(overrides.includes('Atelier.blend'))flags.add('--room')
  console.log('Using Blender edits',overrides.sort())
}
function run(command,...args){
  const result=spawnSync(command,args,{cwd:stage,stdio:'inherit',windowsHide:true})
  if(result.error)throw result.error
  if(result.status!==0)throw Error('Bake failed: '+args.join(' '))
}
function bake(name,...args){
  run(blender,'--background','--factory-startup','--disable-autoexec','--offline-mode','-noaudio',
    '--python-exit-code','1','--python','tools/blender/'+name+'.py',...(args.length?['--',...args]:[]))
}
const extract=(...flags)=>run(process.execPath,'tools/blender/scan.mjs',...flags)
extract('people','hair')
run(process.execPath,'tools/blender/lasts.mjs')
bake('figure')
if(overrides.includes('Figures.blend'))bake('edits','forms')
// The second pass reads only the newly built figures to fit the wardrobe.
bake('bundle')
extract('cloth','fitted')
for(const name of ['brows','groom_face','relief','hair','wardrobe','friday','waist','weave',
  'hosiery','lasts','goldsmith','stage'])bake(name)
const cycles=flags.has('--cpu')?['cpu']:[]
if(overrides.length)bake('edits','collection',...cycles)
// Read the final edited patterns, loom and relief records. The unpacked
// destination contains no copies of old, potentially stale baked maps.
for(const name of ['room_light','surface','contact','skin_maps'])bake(name,...cycles)
bake('dressing')
if(!overrides.includes('Anatomy.blend'))bake('anatomy')
if(!overrides.includes('Knitwear.blend'))bake('knitwear')
if(!overrides.includes('Satin.blend'))bake('gores')
bake('panel_contact',...cycles)
bake('drape_solve',...solvedPatterns)
bake('bundle')
if(flags.has('--room')&&!overrides.includes('Atelier.blend'))bake('showroom','atelier','2880','192',...(flags.has('--cpu')?['cpu']:[]))

bake('audit')
const dest=path.join(stage,'public')
const bank=await loadStudioPack(file=>readFile(path.join(dest,file)))
const patterns=[...tops,...bottoms].flatMap(rack=>rack.map(([id])=>id))
const keys=[
  ...hair.flatMap((rack,s)=>rack.map(([id])=>'hair_'+s+'_'+id)),
  ...patterns.flatMap(id=>['shape_'+id,'contact_'+id]),
  ...brows.map(([id])=>'arch_'+id),
  ...shoes.flatMap(([id])=>[id+'_0',id+'_1']),
  ...loomNames.flatMap(id=>['weave_'+id,'surface_'+id]),
  'studio_probe','studio_display','surface_merino','surface_welt','portrait_M','portrait_F','layers_campus','sewing_campus','gores_satin','sewing_satin',
  ...solvedPatterns.map(id=>'drape_'+id),
  ...['M','F'].flatMap(g=>['avatar_'+g,'lash_'+g,'relief_'+g,'anatomy_'+g]),
  'panel_shirt','waist','knit','jewels','whiskers','whisker_bed','stage'
]
for(const key of keys)if(!bank.get(key)?.bytes.byteLength)throw Error('Empty or missing asset '+key)
if(bank.size!==keys.length)throw Error('Unexpected number of assets '+bank.size)
inspectFinish(bank)
const blends=(await readdir(path.join(studio,'edit'))).filter(name=>name.endsWith('.blend'))
if(blends.length!==(flags.has('--room')?21:20))throw Error('Missing editable Blender scene')
console.log(bank.size,'verified records,',blends.length,'editable files in',path.join(studio,'edit'))
if(flags.has('--install')){
  await mkdir(path.join(root,'public','studio'),{recursive:true})
  for(const name of ['studio/wardrobe.vlt',...(flags.has('--room')?['atelier.png']:[])]){
    const file=path.join(root,'public',name)
    const temp=file+'.'+process.pid+'.tmp'
    await copyFile(path.join(dest,name),temp)
    await rename(temp,file)
    console.log('Installed',file)
  }
}else console.log('Preview assets only, production untouched:',dest)
