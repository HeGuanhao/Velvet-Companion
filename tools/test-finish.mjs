// Optional local proof of the actual shaders, fallback path and transparency.
// Accept a 0.4.7 library for a second pass without changing the installed file.
import {createRequire} from 'node:module'
import {fileURLToPath} from 'node:url'
import {resolve} from 'node:path'
import {createServer} from 'vite'
import assert from 'node:assert/strict'

const root=fileURLToPath(new URL('../',import.meta.url))
const {chromium}=createRequire(import.meta.url)(process.env.VELVET_PLAYWRIGHT||'playwright')
const args=process.argv.slice(2)
if(args.length&&(args.length!==2||args[0]!=='--legacy'))throw Error('Expected --legacy <path to wardrobe.vlt>')
const server=await createServer({root,logLevel:'error',server:{host:'127.0.0.1',port:0,watch:null,hmr:false}})
let browser
try {
  await server.listen()
  const origin='http://127.0.0.1:'+server.httpServer.address().port
  browser=await chromium.launch({channel:process.env.VELVET_CHROME||'chrome',headless:true,args:['--mute-audio','--enable-webgl']})
  for(const legacy of [false,...(args.length?[true]:[])]){
    const page=await browser.newPage({viewport:{width:980,height:824}})
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    page.on('console',e=>{
      if(e.type()==='error'||/Shader Error|INVALID_OPERATION/.test(e.text()))errors.push(e.text().slice(0,500))
    })
    await page.route('**/*',route=>{
      const {pathname,origin:serverOrigin}=new URL(route.request().url())
      if(serverOrigin!==origin)return route.abort()
      if(pathname==='/')return route.fulfill({contentType:'text/html',
        body:'<!doctype html><meta charset="utf-8"><link rel="icon" href="data:,"><canvas style="width:640px;height:620px"></canvas>'})
      if(legacy&&pathname==='/studio/wardrobe.vlt')return route.fulfill({path:resolve(args[1])})
      return route.continue()
    })
    await page.goto(origin)
    const result=await page.evaluate(async legacy=>{
      const {studio}=await import('/src/studio.js')
      const {presets}=await import('/src/looks.js')
      const {matchGarment,selectGarment}=await import('/src/dyes.js')
      const {finishLevel}=await import('/src/surfaces.js')
      const check=(ok,label)=>{if(!ok)throw Error(label)}
      const canvas=document.querySelector('canvas')
      const outfits=structuredClone(presets)
      for(const [i,id] of ['top_champagne','top_campus'].entries()){
        selectGarment(outfits[i],0,id)
        matchGarment(outfits[i])
      }
      const st=await studio(canvas,outfits)
      const {renderer,light,scene,actors}=st
      const gl=renderer.getContext()
      const lights=()=>scene.children.filter(x=>x.isDirectionalLight&&x.castShadow).length
      check(actors[0].atelier.has('drape_top_campus')===!legacy,'unexpected pack')
      function sample(mode,view='half',i=1){
        light.setMode(mode)
        st.draw(view,.091,2.25,i)
        const bytes=new Uint8Array(canvas.width*canvas.height*4)
        gl.readPixels(0,0,canvas.width,canvas.height,gl.RGBA,gl.UNSIGNED_BYTE,bytes)
        const error=gl.getError()
        check(!gl.isContextLost()&&error===gl.NO_ERROR,'GL failure in '+view+' / '+error+' restored '+!gl.isContextLost())
        let opaque=0,clear=0,lit=0
        for(let n=0;n<bytes.length;n+=4){
          if(bytes[n+3]===0)clear++
          if(bytes[n+3]>250)opaque++
          if(bytes[n+3]>250&&bytes[n]+bytes[n+1]+bytes[n+2]>110)lit++
        }
        check(clear>500&&opaque>4000&&lit>500,'alpha or colour failure in '+view)
        for(const a of actors)if(a.studioBody){
          check(a.studioBody.body.geometry===a.studioBody.g,'high mesh leaked into fitting')
          check(a.studioBody.body.material===a.studioBody.original,'high material leaked into fitting')
        }
        return bytes
      }
      function delta(a,b){
        check(a.length===b.length,'size changed with light')
        let count=0
        for(let i=0;i<a.length;i+=4){
          if(a[i+3]>250&&b[i+3]>250&&(a[i]!==b[i]||a[i+1]!==b[i+1]||a[i+2]!==b[i+2]))count++
        }
        return count
      }
      const original=sample(0)
      check(renderer.toneMapping===0&&lights()===1,'original lighting')
      const windowLight=sample(1)
      const windowPixels=delta(original,windowLight)
      check(windowPixels>3000&&renderer.toneMapping!==0,'window light did not change')
      const enhanced=light.supported
      let aoPixels=0
      if(enhanced){
        const ao=sample(2)
        aoPixels=delta(ao,windowLight)
        check(aoPixels>400&&lights()===2,'contact pass or second shadow missing')
        if(!legacy){
          finishLevel.value=0
          const raw=sample(2)
          finishLevel.value=2
          check(delta(raw,sample(2))>3000,'no bake contribution')
        }
      }
      let groundPixels=0
      const receivers=()=>scene.children.filter(o=>o.name==='Atelier • Ground contact')
      if(enhanced){
        const ellipse=sample(1,'feet')
        const contact=sample(2,'feet')
        for(let i=3;i<ellipse.length;i+=4){
          if(ellipse[i]<243&&contact[i]<243&&Math.abs(ellipse[i]-contact[i])>12)groundPixels++
        }
        check(groundPixels>400,'no shoe contact on transparent floor')
        check(receivers().length===1&&!receivers()[0].visible,'left floor in scene')
        check(!scene.overrideMaterial&&renderer.shadowMap.autoUpdate,'height pass changed materials')
      }
      for(const i of [0,1]){
        sample(enhanced?2:1,'face',i)
        const a=actors[i],c=a.model
        check(c?.asset.meta.character===(i?'M':'F')&&!a.avatar.body.layers.mask,'missing approved cast')
        check(c.level===2&&c.face.mesh.geometry.index.count===16*c.face.geo.index.count,'high detail missing')
        check(!a.detailMesh.mesh.visible,'legacy portrait visible')
        if(legacy)check(!actors[i].studioBody,'used old library as high skin')
        actors[i].config.pose='sit'
        sample(enhanced?2:1,'full',i)
      }
      if(enhanced){
        sample(2,'full',-1)
        check(receivers().length===2&&!receivers().some(o=>o.visible),'second receiver')
        for(const a of actors)check(a.root.visible&&a.shadow.every(s=>s.visible),'leaked visibility')
      }
      st.setPet(true)
      sample(2,'full',0)
      check(lights()===1&&renderer.toneMapping!==0&&renderer.getRenderTarget()===null,'desktop lighting')
      st.setPet(false)
      canvas.style.width='461px'
      sample(enhanced?2:1,'full',1)
      const ext=gl.getExtension('WEBGL_lose_context')
      if(ext){
        await new Promise((resolve,reject)=>{
          const timeout=setTimeout(()=>reject(Error('restore timeout')),15000)
          canvas.addEventListener('webglcontextlost',event=>{
            event.preventDefault()
            setTimeout(()=>ext.restoreContext(),270)
          },{once:true})
          canvas.addEventListener('webglcontextrestored',()=>{
            clearTimeout(timeout)
            requestAnimationFrame(()=>resolve())
          },{once:true})
          ext.loseContext()
        })
      }else light.reset()
      check(!light.supported&&light.mode===0,'recovery mode')
      check(receivers().length===0,'context retained floor targets')
      sample(1,'half',0)
      check(lights()===1,'fallback lamp')
      // A later refit disposes the previous garments, skin and hair. Their
      // listeners must not refer to handles from the old GL context.
      const next=structuredClone(presets[0])
      next.hair=next.hair==='long01'?'flow_glam':'long01'
      next.build=.6
      selectGarment(next,0,'top_cloud')
      await actors[0].dress(next)
      sample(1,'face',0)
      return {legacy,enhanced,windowPixels,aoPixels,groundPixels,restored:!!ext}
    },legacy)
    console.log(result)
    await page.close()
    assert.deepEqual(errors,[])
  }
}finally{
  await browser?.close()
  await server.close()
}
