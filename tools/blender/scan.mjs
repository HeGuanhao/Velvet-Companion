// Extract editable, unposed fitting blocks in mm from the parametric wardrobe.
// A temporary browser context only visits the preview on the loopback interface.
import {createServer} from 'vite'
import {createRequire} from 'node:module'
import {mkdir,writeFile} from 'node:fs/promises'
import path from 'node:path'
import {fileURLToPath} from 'node:url'

const root=fileURLToPath(new URL('../../',import.meta.url))
const out=path.join(root,'.work','blender','base')
const {chromium}=createRequire(import.meta.url)(process.env.VELVET_PLAYWRIGHT||'playwright')
await mkdir(out,{recursive:true})
// The isolated bake uses an empty document and explicit imports. Skip
// entry scanning and project plugins so it never needs a parent config.
const vite=await createServer({root,configFile:false,optimizeDeps:{noDiscovery:true,include:[]},
  server:{host:'127.0.0.1',port:0,hmr:false,watch:null},logLevel:'error'})
let browser
try{
 await vite.listen()
 const origin='http://127.0.0.1:'+vite.httpServer.address().port
 browser=await chromium.launch({channel:process.env.VELVET_CHROME||'chrome',headless:true,args:['--mute-audio','--enable-webgl','--enable-unsafe-swiftshader']})
 const page=await browser.newPage()
 page.on('console',m=>{if(m.type()==='log')console.log(m.text())})
 await page.route('**/*',route=>{
   const req=route.request(),target=new URL(req.url())
   if(target.origin!==origin)return route.abort()
   if(target.pathname==='/')return route.fulfill({contentType:'text/html',body:'<!doctype html><meta charset="utf-8"><link rel="icon" href="data:,">'})
   if(req.method()==='POST'){
     if(!/^\/[A-Za-z0-9_-]+\.(json|png)$/.test(target.pathname))return route.abort()
     return writeFile(path.join(out,target.pathname.slice(1)),req.postDataBuffer()).then(()=>route.fulfill({body:'ok'}))
   }
   return route.continue()
 })
 await page.goto(origin+'/')
 await page.evaluate(async flags=>{
   const need=k=>!flags.length||flags.includes(k)
   const {presets}=await import('/src/looks.js')
   const {loadActors}=await import('/src/actors.js')
   const {hair,tops,bottoms}=await import('/src/catalog.js')
   const {makeComb}=await import('/src/grooms.js')
   const {barber}=await import('/src/barber.js')
   const {coiffure}=await import('/src/layers.js')
   const {finishNape}=await import('/src/nape.js')
   const {earLayers}=await import('/src/earContour.js')
   const {shapePart}=await import('/src/parting.js')
   const {selectGarment,matchGarment}=await import('/src/dyes.js')
   const {garments}=await import('/src/garments.js')
   const post=async(name,obj)=>{
     const res=await fetch('/'+name,{method:'POST',body:obj instanceof Blob?obj:JSON.stringify(obj)})
     if(!res.ok)throw Error(name)
   }
   const ar=(xs,f=1e6)=>Array.from(xs,n=>Math.round(n*f)/f)
   if(need('hair'))for(const male of [false,true])for(const [i,[id,label]] of hair[+male].entries()){
     const c=makeComb(id,male),cut=male?barber(id,c):coiffure(id,c)
     const rim=earLayers(id,male,cut,c.guides)
     if(male)finishNape(id,cut,c.guides,rim.guides)
     shapePart(id,male,cut,c.guides,rim.guides)
     const encode=list=>list.map(g=>({...g,points:g.points.map(p=>ar(p,1000))}))
     const key='hair_'+(+male)+'_'+id
     console.log(key,c.guides.length,rim.guides.length)
     await post(key+'.json',{label,id,male,number:i+1,g:encode(c.guides),edge:encode(rim.guides),cover:rim.cover})
   }
   if(flags.length===1&&need('hair'))return
   const fitted=flags.includes('fitted')
   // Refit clothes against the finished figures. Never feed a previous
   // garment sculpt back into its own capture.
   const {loadStudioPack}=await import('/src/library.js')
   const figures=fitted?async()=>{
     const bank=await loadStudioPack()
     return new Map([...bank].filter(([key])=>key.startsWith('avatar_')))
   }:null
   const actors=await loadActors(structuredClone(presets),figures)
   if(fitted)for(const actor of actors)actor.atelier=null
   const data=(mesh,extra=[],index)=>{
     if(!mesh||!mesh.geometry)return
     const g=mesh.geometry,idx=index||g.index
     const result={name:mesh.name,attrs:{},indices:idx?Array.from(idx.array||idx):Array.from({length:g.attributes.position.count},(_,k)=>k)}
     for(const k of ['position','skinIndex','skinWeight','uv',...extra]){
       const att=g.attributes[k]
       if(!att)continue
       const values=k==='position'?Array.from(att.array,v=>Math.round(v*1e6)/1e3):ar(att.array)
       result.attrs[k]={size:att.itemSize,values}
     }
     return result
   }
   for(const [m,a] of actors.entries()){
     const locate=k=>a.root.getObjectByName(k)
     const look=()=>({...structuredClone(presets[m]),necklace:false,pose:'idle'})
     const gender=m?'M':'F'
     if(fitted){
       await a.dress(look())
       const body=locate('body')
       await post('form_'+gender+'.json',data(body,[],a.baseIndex))
     }
     if(need('people')||need('sculpt')){
       await a.dress(look())
       const body=locate('body'),sk=body.skeleton
       const hu=a.hair.material.uniforms
       const bones=sk.bones.map((b,i)=>({name:b.name.split(':').at(-1),parent:sk.bones.indexOf(b.parent),rest:sk.boneInverses[i].clone().invert().toArray(),world:b.matrixWorld.toArray()}))
       const parts={}
       for(const o of a.root.children.filter(n=>n.isSkinnedMesh&&/^(body$|portrait$|eyebrows-|eyelashes-|eyes-|teeth-|tongue-)/.test(n.name))){
         const shape=data(o)
         if(o.name==='body')shape.full=Array.from(a.baseIndex.array||a.baseIndex)
         shape.col=o.material.color?.getHexString()
         if(o.material.map?.image){
           const tex=o.material.map,im=tex.image
           const cn=document.createElement('canvas')
           cn.width=im.width;cn.height=im.height
           cn.getContext('2d').drawImage(im,0,0)
           shape.tex={file:gender+'_'+o.name+'.png',flip:tex.flipY}
           await post(shape.tex.file,await new Promise(resolve=>cn.toBlob(resolve)))
         }
         parts[o.name]=shape
       }
       // Use the complete neutral cage, including joint helpers and vertices
       // hidden by clothing. Export seam aliases so a sculpt crosses UV islands.
       const cage=ar(a.avatar.positions).map(n=>n*1000)
       const aliases=Array.from(a.vertexIds)
       const metrics={cage,aliases,bones,config:a.config,parts,origin:ar(hu.origin.value).map(v=>v*1000),headFit:ar(hu.headFit.value),volume:hu.volume.value}
       const {portraitBlock}=await import('/tools/blender/features.mjs')
       await a.dress(portraitBlock(look()))
       metrics.study=ar(a.avatar.positions).map(n=>n*1000)
       metrics.studyOrigin=ar(a.hair.material.uniforms.origin.value).map(v=>v*1000)
       await post('person_'+gender+'.json',metrics)
       console.log(gender,'portrait',parts.portrait?.indices.length/3)
     }
     if(need('cloth'))for(const [slot,items] of [[0,tops[m]],[1,bottoms[m]]])for(const [id] of items){
       const c=look()
       selectGarment(c,slot,id)
       if(!slot&&garments[id].match)matchGarment(c)
       await a.dress(c)
       const obj=a.fabric[slot].mesh
       const input=data(obj,['clothOrigin','clothFrame','opening','sleevePanel'],slot?a.lining?.full:null)
       const block=obj.geometry.userData.pattern
       if(!block||block.points.length!==input.attrs.position.values.length)throw Error('Broken pattern '+id)
       input.block={base:block.base,values:Array.from(block.points,x=>Math.round(x*16000))}
       const trim=data(slot?a.welts:a.edging,['facing'])
       console.log(gender,id,input.indices.length/3,trim?.indices.length/3||0)
       await post(id+'.json',{...input,trim,spec:garments[id],style:c.clothes})
     }
   }
 },process.argv.slice(2))
}finally{await browser?.close();await vite.close()}
