// WebGL turntables in the shipping scene. No player profile or external requests.
import {createServer} from 'vite'
import {createRequire} from 'node:module'
import {mkdir,writeFile} from 'node:fs/promises'
import path from 'node:path'
import {fileURLToPath} from 'node:url'
const root=fileURLToPath(new URL('../../',import.meta.url))
const {chromium}=createRequire(import.meta.url)(process.env.VELVET_PLAYWRIGHT||'playwright')
const [mode='hair',folder=mode,...flags]=process.argv.slice(2)
if(!/^[a-z0-9_-]+$/i.test(folder))throw Error('Output folder must be a simple name')
const out=path.join(root,'.work','blender','qa',folder)
await mkdir(out,{recursive:true})
const vite=await createServer({root,server:{host:'127.0.0.1',port:0,hmr:false,watch:null},logLevel:'error'})
let browser
try{
 await vite.listen()
 const origin='http://127.0.0.1:'+vite.httpServer.address().port
 browser=await chromium.launch({channel:process.env.VELVET_CHROME||'chrome',headless:true,args:['--mute-audio','--enable-webgl','--enable-unsafe-swiftshader','--disable-background-timer-throttling']})
 const page=await browser.newPage({viewport:{width:1080,height:1080}})
 const errors=[]
 page.on('pageerror',err=>{console.error(err);errors.push(String(err))})
 page.on('console',m=>{
   if(m.type()==='error')errors.push(m.text())
   if(['log','error'].includes(m.type()))console.log(m.text())
 })
 await page.route('**/*',async route=>{
   const req=route.request(),target=new URL(req.url())
   if(target.origin!==origin)return route.abort()
   if(target.pathname==='/')return route.fulfill({contentType:'text/html',body:'<!doctype html><meta charset="utf-8"><link rel="icon" href="data:,"><canvas id="view"></canvas>'})
   if(req.method()==='POST'){
     const file=target.pathname.slice(1)
     if(!/^[a-z0-9_-]+\.(png|jpg|json)$/i.test(file))return route.abort()
     await writeFile(path.join(out,file),req.postDataBuffer())
     return route.fulfill({status:201,body:''})
   }
   return route.continue()
 })
 if(mode==='zoom'){
   await page.goto(origin+'/')
   const data=await page.evaluate(async()=>{
     const {checkZoom}=await import('/tools/blender/zoom.mjs')
     return checkZoom(document.querySelector('canvas'))
   })
   if(errors.length)throw Error(errors[0])
   await writeFile(path.join(out,'zoom.json'),JSON.stringify(data,null,2))
   console.log('Verified',data.frames,'frames. Maximum mean channel difference',
     Math.max(...data.results.map(r=>r.delta.mean)).toFixed(3),'of 255')
 }else if(mode==='thumbs'){
   await page.goto(origin+'/tools/thumbs.html')
   const completed=page.waitForFunction(()=>window.done,null,{timeout:275000})
   const fail=page.waitForEvent('pageerror',{timeout:280000}).then(err=>{throw err})
   await Promise.race([completed,fail])
   const data=await page.evaluate(async()=>{
     const file=await fetch(document.querySelector('[download]').href)
     return file.json()
   })
   if(errors.length)throw Error(errors[0])
   await writeFile(path.join(out,'thumbs.json'),JSON.stringify(data))
   console.log('Exported',Object.keys(data).length,'images to',out)
 }else{
   await page.goto(origin+'/')
   await capture()
 }
 async function capture(){
 await page.evaluate(async({mode,flags})=>{
   const {brows,beards,complexions}=await import('/src/vanity.js')
   const {studio}=await import('/src/studio.js')
   const {presets}=await import('/src/looks.js')
   const catalog=await import('/src/catalog.js')
   const {poses}=await import('/src/poses.js')
   const {gestures}=await import('/src/motion.js')
   const {selectGarment,matchGarment}=await import('/src/dyes.js')
   const {garments}=await import('/src/garments.js')
   const canvas=document.querySelector('canvas'), st=await studio(canvas,structuredClone(presets))
   const {renderer,camera}=st
   renderer.setClearColor(0xeee5de,1)
   const gl=renderer.getContext()
   const dbg=gl.getExtension('WEBGL_debug_renderer_info')
   console.log('renderer',dbg?gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL):'WebGL 2')
   const post=async(file,body)=>{
     if(!body||!(await fetch('/'+file,{method:'POST',body})).ok)throw Error(file)
   }
   const save=(name,cn,jpg=false)=>new Promise(resolve=>cn.toBlob(resolve,jpg?'image/jpeg':'image/png',.96))
     .then(blob=>post(name+(jpg?'.jpg':'.png'),blob))
   const summaries=[]
   const high=flags.includes('hq'),compact=flags.includes('small')
   const strength=flags.find(s=>s.startsWith('density='))
   const density=strength?Number(strength.slice(8)):null
   if(strength&&(!/^density=\d{1,3}$/.test(strength)||density>100))throw Error('Use density=0 to density=100')
   const only=flags.filter(k=>k!==strength&&!['hq','small','all','extreme','close','poses','sit','tailor','front','nine','raw','jpeg','pair','eyes','lips','neutral','mid','blink','smile','combo','center','details','export','bare','heels','slim','skirt','beats','seated','profile'].includes(k))
   const pages=compact?6:4
   const w=high?(mode==='brows'?910:570):compact?249:375
   const h=mode==='brows'?Math.round(w*.45):mode==='body'?Math.round(w*1.75):mode==='poses'?Math.round(w*1.34):mode==='bottom'?Math.round(w*1.48):w
   canvas.style.width=w+'px';canvas.style.height=h+'px'
   const angles=flags.includes('front')?[0]:mode==='brows'?[0,28]:flags.includes('nine')?[0,45,90,135,180,-135,-90,-45,360]:[0,45,90,180]
   const frames=mode==='gesture'?[.16,.31,.47,.63,.82].map(t=>[flags.includes('profile')?68:0,flags.includes('seated')?'sit':'idle',t]):flags.includes('sit')?[3,45,90,-68].map(d=>[d,'sit']):flags.includes('poses')?[[0,'idle'],[42,'hip'],[90,'sit'],[162,'sit']]:angles.map(d=>[d,'idle'])
   const sw=compact?156:217,sh=Math.round(sw*h/w)
   const sheet=document.createElement('canvas'), ctx=sheet.getContext('2d',{alpha:false})
   let t=.48
   for(const m of [1,0]){
     const a=st.actors[m], gender=m?'M':'F'
     t=flags.includes('blink')?(m?1.237:3.147):.48
     const items={brows,beard:m?beards:[],skin:complexions,hair:catalog.hair[m],top:catalog.tops[m],bottom:catalog.bottoms[m],shoe:catalog.shoes,
       gesture:gestures.map(g=>[g.id,g.name]),jewels:[['signature','双链'],['stud','贴耳'],['drop','吊坠']],poses:poses.map(p=>[p.id,p.name]),body:[['figure','人体']],face:[['portrait','面容']],custom:[['top_friday','周五松领衬衫']]}[mode]
     if(!items)throw Error(mode)
     const list=items.map(([id,label],i)=>({id,label,tag:gender+String(i+1).padStart(2,'0')})).filter(({tag,id})=>!only.length||[tag,gender,id].some(k=>only.includes(k)))
     let count=0,index=0
     for(const {id,label,tag} of list){
       if(!count){
         sheet.width=sw*frames.length
         sheet.height=(sh+25)*Math.min(pages,list.length-index)
         ctx.fillStyle='#fff9f4';ctx.fillRect(0,0,sheet.width,sheet.height)
         ctx.fillStyle='#502c37';ctx.font='bold 14px Microsoft YaHei, sans-serif'
         ctx.imageSmoothingQuality='high'
       }
       const y=count*(sh+25)
       ctx.fillText(tag+'   '+label+'     '+id,9,y+18)
       const c={...structuredClone(presets[m]),pose:'idle'}
       if(mode==='hair')c.hair=id
       if(mode==='jewels'){
         c.hair=m?'flow_back':id==='signature'?'flow_half':'rehmanpolanski_hair_bun_brown'
         c.necklace=true;c.earrings=true;c.earStyle=id
         c.chainStyle=id==='stud'?'plain':id==='drop'?'coin':'double'
       }
       if(mode==='shoe'){
         c.clothes[2]=id
         if(flags.includes('bare'))selectGarment(c,1,m?'bottom_bermuda':flags.includes('skirt')?'bottom_pleat':'bottom_shorts')
         if(flags.includes('slim')){c.build=-1;c.calfFit=-1}
       }
       if(mode==='top'||mode==='custom'){
         selectGarment(c,0,id)
         if(garments[id].match)matchGarment(c)
         c.necklace=false
         c.hair=m?'flow_mid':'rehmanpolanski_hair_bun_brown'
       }
       if(mode==='bottom')selectGarment(c,1,id)
       if(mode==='poses'||mode==='face'||mode==='gesture'){
         selectGarment(c,0,m?'top_friday':'top_tweed')
         matchGarment(c)
         c.hair=m?'flow_mid':'flow_lob'
       }
       if(mode==='body'){
         c.hair=m?'flow_back':'rehmanpolanski_hair_bun_brown'
         c.necklace=false
         selectGarment(c,0,m?'top_crew':'top_tee')
         selectGarment(c,1,m?'bottom_tailored':'bottom_jeans')
       }
       if(['face','skin','beard','brows'].includes(mode)){
         if(mode==='brows'){
           c.eyebrows=id
           if(strength)c.eyebrowDensity=density/100
         }
         if(mode==='skin')c.complexion=id
         if(mode==='beard'){c.beard=id;c.stubble=.83}
         c.hair=m?'flow_back':'rehmanpolanski_hair_bun_brown'
         c.necklace=false
       }
       if(flags.includes('combo')&&m)c.beard='short'
       if(flags.includes('combo')&&m)c.complexion='natural'
       if(flags.includes('mid'))c.hair=m?'flow_mid':'rehmanpolanski_hair_bun_brown'
       if(flags.includes('neutral')){c.eyebrowDensity=0;c.lipAmount=0;c.stubble=0;c.shadowAmount=0;c.lowerShadowAmount=0}
       if(flags.includes('extreme')){
         c.build=1;c.chestFit=1;c.waistFit=-.6;c.thighFit=1;c.calfFit=1
         c.detail.earSize=1;c.detail.earAngle=1;c.detail.earLobe=1
       }
       if(mode==='hair'&&!flags.includes('extreme')){
         a.config.hair=id
         a.groom()
       }else await a.dress(c)
       if(!a.hair.userData.studio)throw Error('Missing studio hair '+c.hair)
       const entry={tag,id,label,images:[]}
       if(flags.includes('export')){
          const g=a.root.getObjectByName('body')
          const arr=v=>Array.from(v.array)
          const index=g.morphTargetDictionary
          await post('lid-'+gender+'.json',JSON.stringify({p:arr(g.geometry.attributes.position),uv:arr(g.geometry.attributes.uv),
            origin:[0,a.eyeY,a.eyes.geometry.boundingBox.max.z],vtx:Array.from(a.vertexIds),index,morph:Object.fromEntries(Object.entries(index).filter(([n])=>n.startsWith("eye")).map(([k,v])=>[k,arr(g.geometry.morphAttributes.position[v])])),
            eye:arr(a.eyes.geometry.attributes.position)}))
       }
       for(const [j,[degrees,pose,progress]] of frames.entries()){
         a.config.pose=mode==='poses'?id:pose
         if(mode==='gesture'){
           const g=gestures.find(g=>g.id===id)
           a.reaction={...g,at:t-progress*g.seconds}
         }
         if(flags.includes('smile'))a.reaction={...gestures[0],at:-.376}
         const view=mode==='gesture'?(pose==='sit'?'full':flags.includes('close')?'face':'bust'):mode==='hair'?(degrees===360?'crown':'hair'):['skin','beard','face','brows'].includes(mode)?'face':mode==='shoe'?'feet':
           mode==='body'||mode==='poses'||pose==='sit'?'full':'half'
         const angle=degrees*Math.PI/180
         camera.zoom=1
         st.draw(view==='bust'?'half':view,angle,t,m)
         if(view==='feet'&&flags.includes('heels')){
           camera.zoom=1.23
           camera.updateProjectionMatrix()
           renderer.render(st.scene,camera)
         }
         if(view==='face'){
           entry.faceTriangles=[a.detailMesh.geometry.index.count/3,a.detailMesh.mesh.geometry.index.count/3]
           entry.screen=a.detailMesh.projectedWidth
           entry.brows=a.archStrands?.userData.strands
           camera.zoom=1.33
           if(mode==='brows'||flags.includes('eyes')||flags.includes('lips')){
             st.draw('eyes',angle,t,m)
             camera.zoom=flags.includes('lips')?1.15:1.24
             if(mode==='brows'){
               camera.zoom=1.19*.143*w/(.207*h)
               a.root.position.y-=.008
             }
             if(flags.includes('lips'))a.root.position.y+=m?.067:.061
           }
           camera.updateProjectionMatrix()
           renderer.render(st.scene,camera)
         }
         if(view==='full'&&pose==='sit'&&flags.includes('tailor')){
           camera.zoom=1.27
           camera.updateProjectionMatrix()
           renderer.render(st.scene,camera)
         }
         if(view==='half'){
           const high=mode!=='bottom'
           const span=mode==='jewels'?.45:high?(flags.includes('close')?.52:.94):flags.includes('close')?.756:1.197
           const mid=mode==='jewels'?a.eyeY-.105:high?(flags.includes('close')?a.rest.Neck.point.y-.094:a.rest.Hips.point.y+.244):flags.includes('close')?a.rest.Hips.point.y-.094:.564
           const d=3.14
           a.root.position.set(0,0,0)
           a.root.rotation.y=angle+(m?.037:-.06)
           a.footwear.visible=true
           camera.zoom=d*2*Math.tan(Math.PI*19/360)/span
           camera.position.set(0,mid,d)
           camera.rotation.x=0
           camera.updateProjectionMatrix()
           renderer.render(st.scene,camera)
         }
         if(gl.isContextLost())throw Error('Lost WebGL context')
         ctx.drawImage(canvas,sw*j,y+24,sw-1,sh)
         const file=tag+'-'+j
         entry.images.push(file)
         await save(file,canvas,flags.includes('jpeg')||(!high&&!flags.includes('raw')))
       }
       summaries.push(entry)
       index++;count++
       console.log(tag,id,renderer.info.render.triangles)
       if(count===pages||index===list.length){
         await save('sheet-'+gender+Math.ceil(index/pages),sheet,true)
         count=0
       }
     }
   }
   await post('review.json',JSON.stringify(summaries,null,2))
 },{mode,flags})
 if(errors.length)throw Error(errors[0])
 }
}finally{await browser?.close();await vite.close()}
