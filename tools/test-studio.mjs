// Optional end-to-end check. Use the real wardrobe and WebGL scene, with
// a disposable in-memory desktop profile and a manually stepped job clock.
import assert from 'node:assert/strict'
import {createRequire} from 'node:module'
import {fileURLToPath} from 'node:url'
import {createServer} from 'vite'
import {jobs,products,transact} from '../src/game.js'
import {boutique,shopEntry} from '../src/boutique.js'
import {wardrobe} from '../src/wardrobe.js'
import {allTab} from '../src/pages.js'

const {chromium}=createRequire(import.meta.url)(process.env.VELVET_PLAYWRIGHT||'playwright')
const root=fileURLToPath(new URL('../',import.meta.url))
const vite=await createServer({
  root,logLevel:'error',server:{host:'127.0.0.1',port:0,hmr:false,watch:null},
  plugins:[{name:'studio-test',enforce:'pre',transform(code,id){
    if(id.endsWith('/src/main.js'))return code+`
      window.inspectStudio=()=>({
        camera:{angle,view,level:track.level,slide:track.slide,shoes:engine.actors[active]?.footwear?.visible,
          reacting:!!engine.actors[active]?.reaction},
        active,pet,busy,part,trial:preview?.item.id??null,
        actors:engine.actors.map(({config:c})=>({
          brow:c.eyebrows,density:c.eyebrowDensity,role:c.workRole??null,clothes:c.clothes,pose:c.pose,
          makeup:[c.blushStyle,c.shadowStyle,c.lowerShadowStyle,c.lowerShadowSpread].map(x=>x??null),
          jewelry:[c.earrings!==false,c.necklace!==false,c.earStyle??null,c.chainStyle??null],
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
    assert(['job','claim','workwear','unlock'].includes(action),'Unexpected purchase or action '+action)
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
    const expected=[...boutique[gender].filter(q=>q.edition&&q.kind==='套装').map(q=>q.id),
      ...wardrobe[gender].slice(2,5).flat().map(q=>q.key),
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
  // Pan from the face to the actual shoe geometry. A vertical drag must
  // not fire a click gesture, reset the editor, or be lost on zoom.
  const drag=async(x,y,dx,dy)=>{
    await page.mouse.move(x,y)
    await page.mouse.down()
    await page.mouse.move(x+dx,y+dy,{steps:3})
    await page.mouse.up()
  }
  const camera=()=>page.evaluate(()=>window.inspectStudio().camera)
  await hit('view:face')
  const originalAngle=(await camera()).angle
  for(let i=0;i<6;i++)await drag(420,688,0,-555)
  let lens=await camera()
  assert.equal(lens.level,0)
  assert.equal(lens.view,'face')
  assert.equal(lens.angle,originalAngle)
  assert(lens.shoes&&!lens.reacting)
  await drag(420,420,110,0)
  lens=await camera()
  assert(Math.abs(lens.angle-originalAngle)>1)
  assert.equal(lens.level,0)
  await page.mouse.wheel(0,-120)
  await page.waitForFunction(()=>window.inspectStudio().camera.view==='eyes')
  assert.equal((await camera()).level,0)
  await page.keyboard.down('Shift')
  await drag(450,420,80,100)
  await page.keyboard.up('Shift')
  assert((await camera()).slide<0&&(await camera()).level>0)
  assert.equal((await camera()).angle,lens.angle)
  await page.locator('#stage').press('Home')
  assert.equal((await camera()).angle,0)
  assert.equal((await camera()).slide,0)
  assert((await camera()).level>.9)
  await page.locator('#cameraTrack button').last().click()
  assert.equal((await camera()).level,0)
  await page.locator('#cameraTrack button').first().click()
  assert((await camera()).level>.9)
  const stage=page.locator('#stage')
  // Middle-button panning must preserve yaw, and a browser resize must
  // preserve the anatomical position instead of the previous pixel offset.
  await page.mouse.move(420,460)
  await page.mouse.down({button:'middle'})
  await page.mouse.move(510,270,{steps:4})
  await page.mouse.up({button:'middle'})
  const panned=await camera()
  assert(panned.slide<0&&panned.level<.96&&!panned.reacting)
  assert.equal(panned.angle,0)
  const originalSize=page.viewportSize()
  await page.setViewportSize({width:1040,height:720})
  await page.waitForFunction(()=>innerWidth===1040)
  const resized=await camera()
  assert.equal(resized.level,panned.level)
  assert.equal(resized.angle,panned.angle)
  await page.setViewportSize(originalSize)
  // A focus loss should end the captured drag even if pointerup never
  // reached the canvas. Subsequent moves must not manipulate the model.
  await page.mouse.move(350,320)
  await page.mouse.down()
  await page.evaluate(()=>window.dispatchEvent(new Event('blur')))
  await page.mouse.move(610,440)
  await page.mouse.up()
  assert.equal((await camera()).angle,resized.angle)
  assert.equal((await camera()).level,panned.level)
  await stage.press('Home')
  // Follow one manual detail frame through the dedicated and paged lists.
  await stage.press('End')
  await hit('tab:4')
  assert.equal((await camera()).level,0)
  await hit('item:0')
  await check(1,false)
  assert.equal((await camera()).level,0)
  await hit('undo')
  await check(1,false)
  await hit('tab:'+allTab)
  await hit('filter:鞋履')
  await hit('piece:4:1')
  await check(1,false)
  assert.equal((await camera()).level,0)
  await hit('undo')
  await check(1,false)
  await hit('filter:')
  await stage.press('ArrowUp')
  await stage.press('ArrowUp')
  await hit('tab:3')
  assert.equal((await camera()).level,.2)
  await hit('item:0')
  await check(1,false)
  assert.equal((await camera()).level,.2)
  await hit('undo')
  await check(1,false)
  await hit('tab:2')
  assert.equal((await camera()).view,'full')
  await hit('tab:0')
  await hit('view:full')
  assert(await page.locator('#cameraTrack').isHidden())
  console.log('Passed vertical tracking, rotation, free pan, shoe visibility and reset')
  await hit('part:0')
  await hit('view:eyes')
  assert.equal(await page.evaluate(()=>window.inspectStudio().part),1)
  await hit('part:5')
  await hit('set:eyebrows:eyebrow013')
  await check(1,false)
  await page.locator('[data-tint="eyebrowDensity"]').fill('150')
  await page.waitForFunction(()=>window.inspectStudio().actors[1].density===1.5)
  console.log('Passed wheel isolation, explicit eye close-up and brow selection')
  await hit('part:6')
  await hit('makeup:5')
  assert.deepEqual((await check(1,false)).makeup,['sun','haze','wide',.61])
  await hit('placement:blushStyle:tip')
  await hit('placement:shadowStyle:cat')
  await hit('placement:lowerShadowStyle:pearl')
  await page.locator('[data-tint="lowerShadowSpread"]').fill('82')
  assert.deepEqual((await check(1,false)).makeup,['tip','cat','pearl',.82])
  await hit('resetPart')
  assert.deepEqual((await check(1,false)).makeup,[null,null,null,.35])
  await hit('makeup:7')
  await hit('placement:lowerShadowStyle:puff')
  await hit('undo')
  assert.deepEqual((await check(1,false)).makeup,['high','haze','wide',.76])
  await hit('part:4')
  await hit('tab:5:earrings')
  assert.equal(await page.locator('.adornments').count(),1)
  assert.equal(await page.locator('[data-do="adorn:earrings"]').getAttribute('aria-pressed'),'true')
  await hit('ornament:earStyle:drop')
  await check(1,false)
  await hit('adorn:necklace')
  await hit('ornament:chainStyle:coin')
  await check(1,false)
  await hit('adorn:eyewear')
  await page.locator('#trackHeight').fill('970')
  for(const key of ['obsidian','vesper','browline','glint']){
    await hit('accessory:eyewear:'+key)
    assert.equal((await check(1,false)).props[0],key)
    assert.equal((await camera()).level,.97)
  }
  await hit('adorn:handbag')
  for(const key of ['folio','baguette','courier']){
    await hit('accessory:handbag:'+key)
    assert.deepEqual((await check(1,false)).props,['glint',null,key])
  }
  await hit('adorn:watch')
  await hit('accessory:watch:classic')
  const allProps=await check(1,false)
  assert.deepEqual(allProps.props,['glint','classic','courier'])
  assert.deepEqual(allProps.jewelry,[true,true,'drop','coin'])
  await hit('adorn:all')
  assert.equal(await page.locator('.adornments').count(),5)
  assert.equal(await page.locator('.adornments .tick').count(),5)
  await page.locator('.adornments img').evaluateAll(images=>Promise.all(images.map(img=>img.decode())))
  await hit('accessory:eyewear:none')
  assert.deepEqual((await check(1,false)).props,[null,'classic','courier'])
  await hit('jewel:necklace')
  assert.deepEqual((await check(1,false)).jewelry,[true,false,'drop','coin'])
  await hit('ornament:chainStyle:coin')
  await check(1,false)
  console.log('Passed independent makeup, history, accessory filters, model changes and thumbnail decoding')
  await catalogue(1)
  await hit('filter:套装')
  await hit('tryShop:M01')
  assert.deepEqual((await check(1,false,null,'M01')).clothes,shopEntry(1,'M01').items.map(q=>q.key))
  await hit('stopPreview')
  await check(1,false)
  await hit('preview:stars')
  await check(1,false,null,'stars')
  await hit('stopPreview')
  await check(1,false)
  await hit('tab:6')
  const bodyEdits={shoulderFit:-17,hipFit:28,armFit:24,forearmFit:-14,palmFit:12}
  for(const [key,value] of Object.entries(bodyEdits)){
    const slider=page.locator('[data-build="'+key+'"]')
    await slider.fill(String(value))
    await page.waitForFunction(k=>!window.inspectStudio().busy&&
      document.querySelector('[data-build="'+k+'"]').nextElementSibling.value!==undefined,key)
  }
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
  await hit('workwear:own')
  await page.waitForSelector('[data-do="workwear:own"][aria-pressed=true]')
  const personal=await check(1,false,'photo','photo')
  assert.deepEqual(personal.clothes,original.clothes)
  assert.deepEqual(personal.props,['surf','classic',null])
  await hit('job:photo')
  await page.waitForSelector('[data-do="claim"]')
  assert.deepEqual(await check(1,false),original)
  await hit('pet')
  await check(1,true,'photo')
  const saved=structuredClone(account.looks[1])
  assert.deepEqual(original.makeup,['high','haze','wide',.76])
  assert.deepEqual(original.jewelry,[true,true,'drop','coin'])
  assert.equal(saved.watch,'classic')
  assert.equal(saved.eyebrows,'eyebrow013')
  assert.equal(saved.eyebrowDensity,1.5)
  for(const [k,v] of Object.entries(bodyEdits))assert.equal(saved[k],v/100,k)

  // Personal clothes and shift timer both survive a relaunch.
  await page.reload()
  await ready()
  assert.deepEqual(await check(1,true,'photo'),personal)
  const timer=account.game.shift.until
  await tray('daily')
  await hit('workwear:uniform')
  await page.waitForSelector('[data-do="workwear:uniform"][aria-pressed=true]')
  assert.equal(account.game.shift.until,timer)
  assert.deepEqual(await check(1,false),original)
  await hit('pet')
  assert.notDeepEqual((await check(1,true,'photo')).clothes,original.clothes)
  await tray('swap')
  await check(0,true)
  await tray('edit')
  await check(0,false)
  await hit('pair')
  await check(-1,false)
  await hit('view:face')
  await stage.press('End')
  assert.equal((await camera()).level,0)
  assert((await page.evaluate(()=>window.checkPetFrame())).covered>1000,'Pair has no visible shoes')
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

  // Start from the female companion and find a men's outfit by album
  // number. Searching must keep the input alive across Chinese composition.
  await tray('edit')
  await check(0,false)
  await hit('tab:'+allTab)
  await hit('store:shop')
  const search=page.locator('#market-search'),cards=page.locator('.market-grid button')
  const demo=shopEntry(1,'M07'),women=await check(0,false)
  const initialBalance=account.game.coins
  assert.equal(await cards.count(),6)
  await hit('marketPage:1')
  assert.equal(await cards.count(),6)
  await page.locator('.market-art img').evaluateAll(imgs=>Promise.all(imgs.map(img=>img.decode())))
  await hit('marketKind:眼镜')
  assert.equal(await cards.count(),4)
  await hit('tryShop:G01')
  assert.equal((await check(0,false,null,'G01')).props[0],'noir')
  await hit('switch')
  assert.equal((await check(1,false,null,'G01')).props[0],'noir')
  await hit('switch')
  await hit('stopPreview')
  assert.deepEqual(await check(0,false),women)
  await hit('marketClear')
  await search.fill('<b>不存在</b>')
  assert.equal(await cards.count(),0)
  assert.equal(await page.locator('#market-results .empty b').count(),0)
  await search.fill('ｍ ０７')
  assert(await search.evaluate(el=>document.activeElement===el))
  await hit('marketOther')
  const men=await check(1,false)
  assert.equal(await cards.count(),3)
  await hit('marketKind:套装')
  assert.equal(await cards.count(),1)
  const keys=demo.items.map(p=>p.key)
  await hit('tryShop:M07')
  assert.deepEqual((await check(1,false,null,'M07')).clothes,keys)
  await hit('unlockShop:M07')
  await page.locator('#checkout button[value=cancel]').click()
  await hit('takeShop:M07')
  assert.deepEqual((await check(1,false)).clothes,keys)
  await hit('undo')
  assert.deepEqual(await check(1,false),men)
  assert.equal(account.game.coins,initialBalance)
  // Pay for only the trousers first, then buy the rest from the same
  // preview. No currency or ownership changes happen before confirmation.
  await hit('tryShop:M07')
  await check(1,false,null,'M07')
  await hit('unlockShop:M07')
  assert.equal(await page.locator('#checkout .bill label').count(),2)
  await page.locator('#checkout input').first().uncheck()
  await page.locator('#checkout .purchase').click()
  const [top,bottom]=demo.items
  await page.waitForFunction(price=>document.querySelector('[data-do="unlockShop:M07"]')?.textContent.endsWith(String(price)),top.price)
  assert.equal(account.game.coins,initialBalance-bottom.price)
  await hit('unlockShop:M07')
  assert.equal(await page.locator('#checkout .bill label').count(),1)
  await page.locator('#checkout .purchase').click()
  assert.deepEqual((await check(1,false)).clothes,keys)
  assert.equal(account.game.coins,initialBalance-top.price-bottom.price)
  await hit('marketRange:待解锁')
  assert.equal(await cards.count(),0)
  await hit('marketRange:已拥有')
  assert.equal(await cards.count(),3)
  await hit('marketClear')
  await hit('marketRange:新品')
  for(const id of ['P08','G08','E06','B02']){
    await search.fill(id)
    assert.equal(await cards.count(),1)
    await hit('tryShop:'+id)
    await check(1,false,null,id)
    assert.equal(await page.locator('[data-do^="unlockShop:"]').count(),0)
    await hit('takeShop:'+id)
    await check(1,false)
  }
  const complete=await check(1,false)
  assert.deepEqual(complete.props,['sliver','classic','lockbox'])
  assert.deepEqual(complete.makeup,['ember','haze','almond',.39])
  await hit('pet')
  assert.deepEqual(await check(1,true),complete)
  await page.reload()
  await ready()
  assert.deepEqual(await check(1,true),complete)
  assert.equal(account.game.coins,initialBalance-top.price-bottom.price)
  assert.deepEqual(errors,[])
  console.log('Passed store search, cross-gender preview, checkout, partial ownership and reload')
}finally{
  await browser?.close()
  await vite.close()
}
