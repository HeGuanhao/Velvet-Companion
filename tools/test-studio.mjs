// Optional end-to-end check. Use the real wardrobe and WebGL scene, with
// a disposable in-memory desktop profile and a manually stepped job clock.
import assert from 'node:assert/strict'
import {createRequire} from 'node:module'
import {fileURLToPath} from 'node:url'
import {createServer} from 'vite'
import {jobs,products,transact} from '../src/game.js'
import {wardrobe} from '../src/wardrobe.js'
import {allTab} from '../src/pages.js'

const {chromium}=createRequire(import.meta.url)(process.env.VELVET_PLAYWRIGHT||'playwright')
const root=fileURLToPath(new URL('../',import.meta.url))
const vite=await createServer({
  root,logLevel:'error',server:{host:'127.0.0.1',port:0,hmr:false,watch:null},
  plugins:[{name:'studio-test',enforce:'pre',transform(code,id){
    if(id.endsWith('/src/main.js'))return code+`
      window.inspectStudio=()=>({
        active,pet,busy,part,trial:preview?.item.id??null,
        actors:engine.actors.map(({config:c})=>({
          brow:c.eyebrows,density:c.eyebrowDensity,role:c.workRole??null,clothes:c.clothes,pose:c.pose,
          props:[c.eyewear,c.watch,c.handbag].map(x=>x??null)
        }))
      })
      // Read in the same task as draw(). A non-preserved WebGL buffer
      // may already be transparent by the next animation frame.
      window.checkPetFrame=()=>{
        draw()
        const sample=document.createElement('canvas')
        const w=sample.width=canvas.clientWidth,h=sample.height=canvas.clientHeight
        const ctx=sample.getContext('2d')
        ctx.drawImage(canvas,0,0,w,h)
        const rgba=ctx.getImageData(0,0,w,h).data
        let covered=0,edge=0
        for(let i=0;i<w*h;i++)if(rgba[4*i+3]>120){
          covered++
          if(i<w||i>=w*(h-1)||i%w===0||i%w===w-1)edge++
        }
        return {covered,edge,w,h}
      }
    `
  }}]
})

let browser,account,revision=0,now=Date.now()
function request({request,action,id,gender}){
  if(action==='open'){
    account??=id
  }else if(action==='save'){
    assert(!id.look.workRole,'Borrowed uniform in saved profile')
    account.looks[gender]=id.look
    if(id.desktop)account.companion=gender
  }else{
    assert(['job','claim'].includes(action),'Unexpected purchase or action '+action)
    const result=transact(account.game,action,id,gender,now)
    assert(result.ok,result.message)
    account.game=result.state
    if(action==='job')account.companion=gender
  }
  return {request,revision:++revision,ok:true,profile:account}
}

try{
  await vite.listen()
  const origin='http://127.0.0.1:'+vite.httpServer.address().port
  browser=await chromium.launch({channel:process.env.VELVET_CHROME||'chrome',
    headless:true,args:['--mute-audio','--enable-webgl']})
  const page=await browser.newPage({viewport:{width:1340,height:824}})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
  await page.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort())
  await page.exposeFunction('testCommit',request)
  await page.addInitScript(time=>{
    const host=new EventTarget()
    window.testTime=time
    Date.now=()=>window.testTime
    window.sendToGame=data=>host.dispatchEvent(new MessageEvent('message',{data}))
    host.postMessage=async msg=>{
      if(!msg.startsWith('profile:'))return
      const result=await window.testCommit(JSON.parse(msg.slice(8)))
      window.sendToGame(result)
    }
    Object.defineProperty(window.chrome,'webview',{value:host})
  },now)
  const hit=action=>page.locator('[data-do="'+action+'"]').first().click()
  const tray=msg=>page.evaluate(msg=>window.sendToGame(msg),msg)
  const ready=()=>page.waitForSelector('body.ready',{timeout:150000})
  const check=async(active,pet,role=null,trial=null)=>{
    await page.waitForFunction(([i,desktop,uniform,preview])=>{
      const v=window.inspectStudio()
      return !v.busy&&v.active===i&&v.pet===desktop&&v.trial===preview&&
        (v.actors[i]?.role??null)===uniform
    },[active,pet,role,trial])
    const state=await page.evaluate(()=>window.inspectStudio())
    if(!pet)state.actors.forEach((a,i)=>{
      if(i!==active)assert.equal(a.role,null,'Hidden actor kept the work uniform')
    })
    assert.deepEqual(errors,[])
    return state.actors[active]
  }
  const catalogue=async gender=>{
    await hit('tab:'+allTab)
    const keys=[],count=await page.locator('.page-bar [aria-pressed]').count()
    for(let i=0;i<count;i++){
      if(i)await hit('page:'+i)
      const batch=await page.locator('.pieces button').evaluateAll(nodes=>nodes.map(b=>b.dataset.key))
      assert(batch.length&&batch.length<=9)
      keys.push(...batch)
    }
    const expected=[...wardrobe[gender].slice(2,5).flat().map(q=>q.key),
      ...products.filter(p=>p.outfits).map(p=>p.id),...jobs.map(j=>j.id)]
    assert.deepEqual(keys.sort(),expected.sort())
    console.log('Wardrobe',gender,keys.length,'items on',count,'pages')
  }

  await page.goto(origin)
  await ready()
  await hit('select:1')
  await check(1,true)
  await tray('edit')
  await check(1,false)
  await hit('tab:0')
  // A real wheel event must leave the open subpanel, focus and scroll intact.
  for(const part of [0,1,3,6]){
    await hit('part:'+part)
    await hit('view:face')
    await page.evaluate(()=>{
      const box=document.querySelector('#options')
      box.querySelector('input[type=range]')?.focus({preventScroll:true})
      box.scrollTop=box.scrollHeight
      window.scrollAnchor=[box.firstElementChild,document.activeElement,box.scrollTop]
    })
    await page.mouse.move(420,480)
    for(const [delta,target] of [[-120,'eyes'],[120,'face']]){
      await page.mouse.wheel(0,delta)
      await page.waitForSelector('#camera [data-do="view:'+target+'"][aria-pressed=true]')
      assert.ok(await page.evaluate(p=>{
        const [child,focus,top]=window.scrollAnchor,box=document.querySelector('#options')
        return box.firstElementChild===child&&document.activeElement===focus&&
          box.scrollTop===top&&window.inspectStudio().part===p
      },part))
    }
  }
  await hit('part:0')
  await hit('view:eyes')
  assert.equal(await page.evaluate(()=>window.inspectStudio().part),1)
  await hit('part:5')
  await hit('set:eyebrows:eyebrow013')
  await check(1,false)
  await page.locator('[data-tint="eyebrowDensity"]').fill('150')
  await page.waitForFunction(()=>window.inspectStudio().actors[1].density===1.5)
  console.log('Passed wheel isolation, explicit eye close-up and brow selection')
  await catalogue(1)
  await hit('filter:套装')
  await hit('preview:stars')
  await check(1,false,null,'stars')
  await hit('stopPreview')
  await check(1,false)
  await hit('tab:5')
  for(const item of ['eyewear:surf','watch:classic','handbag:ivory']){
    await hit('accessory:'+item)
    await check(1,false)
  }
  const original=await check(1,false)
  assert.deepEqual(original.props,['surf','classic','ivory'])
  await hit('pet')
  await check(1,true)
  await tray('daily')
  await hit('uniform:photo')
  await check(1,false,'photo','photo')
  await hit('job:photo')
  await page.waitForSelector('[data-do="claim"]')
  assert.deepEqual(await check(1,false),original)
  await hit('pet')
  await check(1,true,'photo')
  const saved=structuredClone(account.looks[1])
  assert.equal(saved.watch,'classic')
  assert.equal(saved.eyebrows,'eyebrow013')
  assert.equal(saved.eyebrowDensity,1.5)

  // Reopening while working should borrow the same look without a save.
  await page.reload()
  await ready()
  await check(1,true,'photo')
  await tray('swap')
  await check(0,true)
  await tray('edit')
  await check(0,false)
  await hit('pair')
  await check(-1,false)
  await hit('select:0')
  await check(0,true)
  await tray('edit')
  await check(0,false)
  await catalogue(0)
  await hit('filter:工作服')
  await hit('uniform:coffee')
  await check(0,false,'coffee','coffee')
  await hit('switch')
  await check(1,false,'coffee','coffee')
  await hit('stopPreview')
  assert.deepEqual(await check(1,false),original)
  await hit('pet')
  await check(1,true,'photo')
  const before=account.game.coins,until=account.game.shift.until
  now=until
  await page.evaluate(t=>{window.testTime=t},now)
  assert.deepEqual(await check(1,true),original)
  assert.deepEqual(account.looks[1],saved)
  assert.equal(account.game.coins,before)
  await tray('daily')
  await hit('claim')
  await page.waitForFunction(()=>!document.querySelector('[data-do="claim"]'))
  assert.equal(account.game.coins,before+jobs.find(q=>q.id==='photo').pay)
  assert.equal(account.game.shift,null)
  assert.deepEqual(errors,[])
  console.log('Passed wardrobe navigation, accessories, shift reload, swap, preview, expiry and claim')

  for(const gender of [1,0]){
    if(gender===0){
      await tray('edit')
      await check(1,false)
      await hit('switch')
      await check(0,false)
      await hit('tab:5')
      await hit('accessory:handbag:ivory')
    }
    await hit('pet')
    await check(gender,true)
    await tray('pose:sit')
    await page.waitForFunction(i=>{
      const {busy,actors}=window.inspectStudio()
      return !busy&&actors[i].pose==='sit'&&actors[i].props[2]==='ivory'
    },gender)
    // The native host rounds the half-pixel minimum to an even width.
    for(const [width,height] of [[150,215],[301,430]]){
      await page.setViewportSize({width,height})
      for(const yaw of [-1.35,-.4,0,.4,1.35]){
        await tray('facing:'+yaw)
        const {w,h,covered,edge}=await page.evaluate(()=>window.checkPetFrame())
        assert(w===width&&h===height&&covered>w*h*.035,'Empty or incorrectly sized desktop view')
        assert.equal(edge,0,'Clipped seated outfit '+[gender,yaw,height])
      }
    }
    await page.setViewportSize({width:1340,height:824})
  }
  assert.deepEqual(errors,[])
  console.log('Seated bag and shoes fit both desktop sizes at five rotations, both companions')
}finally{
  await browser?.close()
  await vite.close()
}
