import {lightingSwitch} from './lightCompare.js'
import {shopEntry,newShop,shopLook,duePieces,shopKinds,sales} from './boutique.js'
import {storeSwitch,shopPanel,marketResults,shopBar} from './market.js'
import {accentFor,applyAccent} from './beautyEdit.js'
import {newTrack,setTrack,resetTrack} from './cameraTrack.js'
import {frameClock} from './frameClock.js'
import { createElement, LayoutGrid, Camera, Shirt, Footprints, Eye, Gem, UserRound, UsersRound, RotateCcw, Image, Move, PersonStanding, ScanFace, Scissors, Check, ChevronRight, ArrowLeft, Sparkles, RotateCw, Save, Pipette, Undo2, Sun, Pause, Play } from 'lucide'
import {dailyIcon,daily,previewBar,updateClock,available,atelier,patterns} from './daily.js'
import {game,profile,openProfile,commit,normalizeLook,readOnly,rotationLimit} from './profile.js'
import {pending,owns,findPiece} from './wardrobe.js'
import {allTab} from './pages.js'
import {accessorySlots,validAccessory,accessoryGroups,ornaments,validOrnament} from './accessories.js'
import {startFitting} from './fitting.js'
import {filterBy,turnPage,closet,wearPanel,trialBar,cancelTrial,checkout} from './closet.js'
import {jobs,products} from './game.js'
import {jobFor,uniform} from './work.js'
import {productLook} from './product-look.js'
import {colorSlots,dye,hexDye,resetDye,selectGarment,restoreDyes,matchGarment} from './dyes.js'
import {dyePanel,syncDyePanel} from './dye-panel.js'
import {recolor} from './materials.js'
import { studio } from './studio.js'
import {previewFace} from './sculptPreview.js'
import { file } from './assets.js'
import {studioMusic} from './music.js'
import { shapes } from './fit.js'
import { poses,gestures } from './poses.js'
import { presets, names } from './looks.js'
import { hair, tops, bottoms, shoes, eyePalette, eyeTone, paints, bodySliders, bodyMinimum } from './catalog.js'
import {faceChoice,sculptFace,studioPortrait} from './faces.js'
import {applyMakeup,validStyle,tintFields,retouch,hairTint} from './vanity.js'
import {facePanel,hairPanel,resetPanel} from './vanity-panel.js'

const $=s=>document.querySelector(s)
const canvas=$('#stage')
const host=window.chrome?.webview
// Only the isolated --check --check-small host installs this flag before boot.
const smallCheck=!!host && window.velvetSmallCheck===true
const music=studioMusic(notice)
let pet=false
const nextReaction=[0,0]
const send=action=>host?.postMessage(action)
const cameras={full:[PersonStanding,'全身'],half:[UserRound,'半身'],face:[ScanFace,'面部'],hair:[Scissors,'发型'],feet:[Footprints,'鞋履'],eyes:[Eye,'眉眼']}
function cameraViews(){
  const extra=preview?.market?preview.item.view:null
  return ['full','half',...(active>=0&&(tab===1||extra==='hair')?['hair']:[]),'face',
    ...(active<0?[]:tab===4||extra==='feet'?['feet']:tab===0||extra==='eyes'?['eyes']:[])]
}
const headings=[['正面',0],['左侧',-Math.PI/2],['背面',Math.PI],['右侧',Math.PI/2],['发顶',0]]
const homeView=()=>tab===0?'face':tab===1?'hair':tab===4?'feet':tab===5?'half':'full'
const pants=['svg',Shirt[1],[['path',{d:'M6 3h12l3 17-6 1-3-12-3 12-6-1Z M6 6h12 M12 6v3'}]]]
const categories=[['捏脸',ScanFace],['发型',Scissors],['全部',LayoutGrid,allTab],['上衣',Shirt,2],['下装',pants,3],['鞋履',Footprints,4],['配饰',Gem,5],['体型',PersonStanding,6],['动作',Sparkles,7]]
const icon=shape=>createElement(shape).outerHTML
const btn=(action,inside,label='',extra='')=>'<button type="button" data-do="'+action+'" '+(label?'aria-label="'+label+'" title="'+label+'" ':'')+extra+'>'+inside+'</button>'
const chosen=flag=>'aria-pressed="'+!!flag+'"'
const tick='<i class="tick">'+icon(Check)+'</i>'
const fresh=()=>structuredClone(presets)
const saved=profile.looks.slice()
const looks=fresh()
let accessoryGroup='all'
let active=-1,tab=0,part=0,view='full',angle=0,time=0,engine,running=!matchMedia('(prefers-reduced-motion:reduce)').matches
const frameStep=frameClock()
let dragging=null,timer,clock=0,room=true,busy=0,changed=false
const history=[[],[]]
let preview=null,shopping=false
const shelves=[newShop(),newShop()]
const background=file('atelier.png')
$('#room').style.backgroundImage='url("'+background+'")'
function notice(text){
  $('#notice').textContent=text
  $('#notice').classList.add('on')
  clearTimeout(timer)
  timer=setTimeout(()=>$('#notice').classList.remove('on'),2350)
}
let contextLost=false,restoreTimer,session
try{session=window.sessionStorage}catch{}
function backupLook(){
  try{
    if(!session)return false
    session.setItem('velvet-backup',JSON.stringify({looks,active,tab,part,angle,view,pet,room,running}))
    session.setItem('velvet-retry','1')
    return true
  }catch{return false}
}
function retryScreen(copy){
  let layer=$('#loading')
  if(!layer){
    layer=document.createElement('div')
    layer.id='loading'
    $('#viewer').append(layer)
  }
  layer.textContent=copy
  const retry=document.createElement('button')
  retry.textContent='重新载入 3D 画面'
  retry.onclick=()=>{
    if(engine)backupLook()
    location.reload()
  }
  layer.append(retry)
}
canvas.addEventListener('webglcontextlost',event=>{
  event.preventDefault()
  contextLost=true
  notice('正在恢复 3D 画面')
  clearTimeout(timer)
  clearTimeout(restoreTimer)
  restoreTimer=setTimeout(()=>{
    if(!contextLost)return
    if(!session?.getItem('velvet-retry')&&backupLook())return location.reload()
    $('#notice').classList.remove('on')
    retryScreen('图形设备暂时不可用，请稍后重试。')
  },7000)
})
canvas.addEventListener('webglcontextrestored',()=>{
  clearTimeout(restoreTimer)
  contextLost=false
  if(engine)$('#loading')?.remove()
  $('#notice').classList.remove('on')
  requestAnimationFrame(draw)
})
function draw(){
  if(!engine||contextLost)return
  for(const [i,a] of engine.actors.entries()){
    a.ambient=running&&view==='full'&&(pet||active<0||tab===8)
    a.onDuty=!!a.config.workRole
  }
  if(!canPan())resetTrack(track)
  const offCentre=track.at!==null
  if(document.body.classList.contains('panning')!==offCentre){
    document.body.classList.toggle('panning',offCentre)
    cameraControls()
  }
  const split=engine.draw(view,angle,time,active,track)
  syncTrack()
  if(active>=0&&tab===1&&!pet){
    const selected=view==='crown'?4:view==='hair'?headings.findIndex(([,yaw])=>Math.cos(angle-yaw)>.998):-1
    const strip=$('#turn')
    if(strip.dataset.snap!==String(selected)){
      strip.dataset.snap=String(selected)
      strip.querySelectorAll('[data-do^="heading:"]').forEach((b,i)=>b.setAttribute('aria-pressed',i===selected))
    }
  }
  $('main').style.setProperty('--split',split*100+'%')
}
function animate(now){
  // In the software probe render on actual changes and sample gestures on
  // demand. A continuous WebGL loop can starve the host between actions.
  if(!smallCheck)requestAnimationFrame(animate)
  const current=engine.actors[active]
  const interacting=!!(current?.reaction||current?.fitting)
  const paused=contextLost||document.hidden||(!running&&!interacting)||dragging||busy
  const resting=pet&&!current?.config?.workRole
  const step=frameStep(now,paused?0:interacting?60:resting?15:30)
  if(!step)return
  // Isolated WebView checks explicitly request a single frame of the wave.
  time+=smallCheck?.61:step
  draw()
}
// Zoom only changes the lens. Keep the editor's DOM, focus and scroll intact.
function cameraControls(){
  document.body.classList.toggle('photo',view!=='full')
  document.body.classList.toggle('shoe-view',view==='feet')
  document.body.classList.toggle('half-view',view==='half')
  document.body.classList.toggle('hair-view',view==='hair'||view==='crown')
  $('#camera').innerHTML=cameraViews().map(id=>btn('view:'+id,icon(cameras[id][0])+cameras[id][1],'',chosen(track.at===null&&(view===id||view==='crown'&&id==='hair')))).join('')
}
function controls(){
  const pair=active<0
  for(const [i,actor] of engine.actors.entries()){
    if(pet||i!==active||tab!==0)actor.showBrows(false)
  }
  document.body.classList.toggle('pet',pet)
  document.body.classList.toggle('pair',pair)
  document.body.classList.toggle('plain',!room)
  $('aside').hidden=pair
  cameraControls()
  $('#studioTools').innerHTML=btn('room',icon(room?Image:Sun),room?'切换纯色背景':'切换到试衣间')+btn('motion',icon(running?Pause:Play),running?'暂停动作':'继续动作')+btn('photo',icon(Camera),'保存角色照片')
  const strip=$('#turn')
  strip.classList.toggle('cuts',!pair&&tab===1)
  delete strip.dataset.snap
  const marks=pair||tab!==1?btn('resetView',icon(Move)+'重置镜头','重置角度和取景'):
    headings.map(([name],i)=>btn('heading:'+i,name,'从'+name+'查看发型')).join('')
  strip.innerHTML=btn('left',icon(RotateCcw),'向左转')+marks+btn('right',icon(RotateCw),'向右转')
  $('#actions').innerHTML=pair?names.map((n,i)=>btn('select:'+i,'<span class="gender">'+(i?'♂':'♀')+'</span><strong>'+n+'</strong><span>'+(i?'男':'女')+'角色</span>'+icon(ChevronRight),'选择'+n)).join(''):btn('pair',icon(UsersRound)+'双人对比')+btn('daily',dailyIcon+'日常商城','',chosen(tab===8))+(host?btn('pet',icon(PersonStanding)+'放到桌面'):btn('react',icon(Sparkles)+'互动'))
  if(!pair){
    $('#profile').innerHTML=btn('pair',icon(ArrowLeft),'返回选角')+'<h1>'+names[active]+'<small>'+(active?'男':'女')+'角色</small></h1>'+btn('switch','切换角色'+icon(ChevronRight))
    $('nav').innerHTML=categories.map(([name,i,j],index)=>btn('tab:'+(j??index),icon(i)+name,'',chosen(tab===(j??index)))).join('')
    $('#savebar').innerHTML=btn('undo',icon(Undo2),'撤销上一步')+btn('reset','还原初始')+btn('save',icon(Save)+'保存造型')
    changedButtons()
  }
  draw()
}
function changedButtons(){
  if(active<0)return
  $('#savebar').hidden=!!preview
  const petButton=$('[data-do=pet]')
  if(petButton)petButton.disabled=!!preview
  if(preview){
    const bar=$('#trialbar')
    delete bar.dataset.items
    bar.hidden=false
    bar.innerHTML=preview.market?shopBar(game,preview.item,btn):previewBar(preview.item,btn)
    return
  }
  $('[data-do=undo]').disabled=history[active].length===0
  $('[data-do=save]').classList.toggle('unsaved',JSON.stringify(looks[active])!==JSON.stringify(saved[active]))
  trialBar(looks[active],btn)
}
function colors(field,list,value){
  const custom=field.endsWith('Color')
  const hex=/^#[0-9a-f]{6}$/i.test(value)?value:'#443731'
  const selected=custom&&!list.includes(value)
  return '<div class="colors">'+list.map((q,i)=>{
    const [key,col]=Array.isArray(q)?q:[q,q]
    return btn('set:'+field+':'+key,key===value?icon(Check):'','色号 '+(i+1),chosen(key===value)+' style="--color:'+col+'"')
  }).join('')+(custom?'<label class="picker'+(selected?' selected':'')+'" style="--color:'+hex+'" title="自定颜色">'+icon(Pipette)+'<input type="color" data-field="'+field+'" value="'+hex+'" aria-label="自定颜色"></label>':'')+'</div>'
}
let zone='main'
const dyeTools={btn,chosen,colors,paints,restore:icon(RotateCcw)}
function dyeOptions(look,index){
  if(!colorSlots(look,look.clothes[index]).some(slot=>slot.key===zone))zone='main'
  return '<div class="dye-panel">'+dyePanel(look,index,zone,dyeTools)+'</div>'
}
function changeDye(c,key,value){
  if(tab!==2&&tab!==3)return
  const index=tab-2
  if(key==='reset')resetDye(c,c.clothes[index],zone)
  else dye(c,c.clothes[index],key,value)
  if(engine&&recolor(engine.actors[active],c,index)){
    draw()
    changedButtons()
  }else update(active)
}
function irisOptions(value){
  const tone=eyeTone(value),preset=eyePalette.find(([key])=>key===value)
  const label=preset?preset[2]:'自选 '+tone.toUpperCase()
  return '<h2 class="iris-title">瞳色 <span>'+label+'</span>'+
    btn('view:eyes',icon(Eye)+'眼部特写','查看眼部特写')+'</h2><div class="colors iris">'+
    eyePalette.map(([key,col,name])=>btn('set:eyes:'+key,key===value?icon(Check):'',name,
      chosen(key===value)+' style="--color:'+col+'"')).join('')+
    '<label class="picker'+(preset?'':' selected')+'" style="--color:'+tone+'" title="自选瞳色">'+icon(Pipette)+
    '<input type="color" data-field="eyes" value="'+tone+'" aria-label="自选瞳色"></label></div>'
}
function options(){
  if(active<0)return
  const c=looks[active]
  const box=$('#options')
  const oldScroll=box.scrollTop
  box.dataset.tab=tab
  const title=t=>'<h2>'+t+'</h2>'
  const sub=(a,s,k)=>'<div class="sub">'+a.map((v,i)=>btn(k+':'+i,v,'',chosen(s===i))).join('')+'</div>'
  let html=''
  if(tab===0){
    html=facePanel(c,part,{btn,chosen,colors,irisOptions,title,browView:!!engine.actors[active].browView})
  }else if(tab<=4||tab===allTab){
    html=closet(c,tab,{btn,chosen,tick})
    if(tab===1)html+=hairPanel(c,{btn,chosen,colors,title})
    if(tab===2||tab===3)html+=dyeOptions(c,tab-2)
    if(tab===2){
      html+=title('面料图案')+'<div class="sub">'+patterns().map(({name,i})=>btn('pattern:'+i,name,'',chosen((c.pattern||0)===i))).join('')+'</div>'+atelier(btn,active)
    }
  }else if(tab===6){
    const idx=shapes.findIndex(s=>s.build===c.build&&s.waist===c.waistFit)
    html=title('体型预设')+sub(shapes.filter(available).map(s=>s.name),idx,'shape')+title('体态微调')
    html+='<div class="sliders">'+bodySliders.filter(([key])=>key in c).map(([key,name])=>{
      const value=Math.round(100*c[key])
      return '<label><span>'+name+'</span><input aria-label="'+name+'" type="range" data-build="'+key+
        '" min="'+100*bodyMinimum[key]+'" max="100" value="'+value+'"><output>'+value+'</output></label>'
    }).join('')+'</div>'
    html+=btn('resetBody',icon(RotateCcw)+'还原体型','仅还原体型，保留五官与穿搭')
  }else if(tab===7){
    html=title('定格姿势')+'<div class="posegrid">'+poses.filter(available).map(q=>btn('pose:'+q.id,q.name,'',chosen(q.id===c.pose))).join('')+'</div>'
    html+=title('互动动作')+'<div class="posegrid">'+gestures.map(q=>btn('gesture:'+q.id,icon(Play)+q.name)).join('')+'</div>'
  }else if(tab===8){
    html=storeSwitch(shopping,btn)+(shopping?shopPanel(game,c,preview?.item,shelves[active],btn):daily(btn,preview?.item))
  }else html=wearPanel(c,accessoryGroup,{btn,chosen,tick})
  box.innerHTML=html
  if(tab===8){
    if(shopping)$('#market-search').value=shelves[active].query
    else updateClock()
  }
  box.scrollTop=oldScroll
  changedButtons()
}
function checkpoint(){
  const list=history[active]
  list.push(structuredClone(looks[active]))
  if(list.length>40)list.shift()
}
// Refit clothing once per face edit. Native range controls also support
// step keys, pointer cancellation and tabbing out during a drag.
let sculpt=null
function finishSculpt(el){
  if(!sculpt||el&&el!==sculpt.el)return
  const {index}=sculpt
  sculpt=null
  cancelAnimationFrame(clock)
  update(index)
}
function dragFace(el){
  const index=active,actor=engine.actors[index]
  const edit=sculpt={el,index}
  cancelAnimationFrame(clock)
  clock=requestAnimationFrame(async()=>{
    if(busy||actor.config!==looks[index]||active!==index||sculpt!==edit)return
    try{
      if(await previewFace(actor,el.dataset.detail)&&sculpt===edit)draw()
    }catch(err){
      console.error(err)
      finishSculpt(el)
    }
  })
}
async function update(index,change){
  if(sculpt?.index===index)sculpt=null
  const trial=active===index?preview:null
  busy++
  try{
    const actor=engine.actors[index]
    const assigned=pet&&active===index?jobFor(game.shift,index):null
    const original=pet&&pending(game,looks[index]).length?saved[index]:looks[index]
    const look=assigned?uniform(original,assigned,game.workwear):trial?.look??original
    if(look.workRole||actor.config?.workRole){
      actor.reaction=actor.queued=null
      if(look.workRole!==actor.config?.workRole)actor.workStart=time
    }
    const serial=actor.dressing=(actor.dressing||0)+1
    await actor.dress(look)
    if(change&&actor.dressing===serial&&index===active&&running&&!pet&&!smallCheck)
      startFitting(actor,change,time)
    draw()
  }catch(err){
    console.error(err)
    if(trial&&trial===preview)stopPreview()
    notice('载入造型失败，请尝试还原初始造型')
  }finally{busy--}
  changedButtons()
}
function tint(c,key,value){
  if((key==='accentColor'||key==='hairColor')&&c.hairMix===(key==='accentColor'?0:1))c.hairMix=.5
  if(key)c[key]=value
  const chip=$('.mix-chip')
  if(chip)chip.style.background='#'+hairTint(c).combined.getHexString()
  retouch(engine.actors[active],c)
  draw()
  changedButtons()
}
function styleHair(volumeOnly=false){
  const actor=engine.actors[active]
  if(busy||actor.config!==looks[active])return update(active)
  if(volumeOnly)actor.adjustVolume()
  else actor.groom()
  draw()
  changedButtons()
}
function edit(field,value){
  checkpoint()
  if(tintFields.has(field))tint(looks[active],field,value)
  else{
    looks[active][field]=value
    if(field==='hair'){
      styleHair()
      if(running&&!smallCheck)startFitting(engine.actors[active],'hair',time)
    }else update(active,['earrings','necklace'].includes(field)?field:null)
  }
  options()
}
// Keep a deliberately chosen detail shot while comparing cuts and colours.
// A different body region still gets its normal, useful entry view.
function inspecting(slot){
  if(track.at===null)return false
  if(slot===allTab)return true
  if(slot===2)return track.at>=.43&&track.at<=.94
  if(slot===3)return track.at<=.66
  return slot===4&&track.at<.22
}
function showAccessory(id,changing=false,refresh=true){
  if(changing&&accessoryGroup===id&&track.at!==null)return
  selectView(id==='eyewear'||id==='earrings'?'face':id==='handbag'?'full':'half')
  angle=id==='handbag'?-.48:id==='earrings'?-1.14:0
  if(refresh)controls()
}
function selectView(id){
  resetTrack(track)
  if(id==='eyes'&&view!=='eyes')angle=0
  if(id==='feet'&&view!=='feet')angle=.67
  if(view==='feet'&&id!=='feet')angle=0
  view=id
}
function focus(i){
  if(preview)stopPreview()
  active=i
  resetTrack(track)
  if(i===0&&part===9)part=0
  angle=0
  view=i<0?'full':homeView()
  if(view==='feet')angle=.67
  controls()
  options()
}
function snapshot(){
  draw()
  const photo=document.createElement('canvas')
  photo.width=canvas.width
  photo.height=canvas.height
  const ctx=photo.getContext('2d')
  const fill=ctx.createLinearGradient(0,0,0,photo.height)
  fill.addColorStop(0,'#dfc9c1')
  fill.addColorStop(.75,'#fff4ed')
  fill.addColorStop(1,'#e9d6cf')
  ctx.fillStyle=fill
  ctx.fillRect(0,0,photo.width,photo.height)
  ctx.drawImage(canvas,0,0)
  const link=document.createElement('a')
  link.download='Velvet-'+(names[active]||'双人')+'-'+Date.now()+'.png'
  link.href=photo.toDataURL()
  link.click()
  notice('已导出纯色背景照片')
}

function openStore(shop){
  if(active<0||pet)return
  if(preview)stopPreview()
  shopping=shop
  tab=8
  selectView('full')
  angle=0
  $('#options').scrollTop=0
  controls()
  options()
}
async function unlock(next='',items=pending(game,looks[active])){
  const i=active
  if(!items.length)return true
  const list=await checkout(items,next)
  if(!list||i!==active)return false
  if(list==='earn'){openStore(false);return false}
  const bought=await commit('unlock',list.map(q=>q.code),i,notice)
  options()
  return bought&&active===i&&list.length===items.length
}
async function saveLook(toDesktop){
  const i=active
  if(preview||i<0||!await unlock(toDesktop?'放到桌面':'保存'))return false
  if(active!==i)return false
  const look=structuredClone(looks[i])
  if(!await commit('save',{look,desktop:toDesktop},i,notice))return false
  saved[i]=look
  changedButtons()
  if(!toDesktop)notice('已保存'+names[i]+'的造型')
  return active===i
}
document.addEventListener('click',async e=>{
  const button=e.target.closest('button[data-do]')
  if(!button||!engine)return
  const [action,s,v]=button.dataset.do.split(':')
  const i=Number(s),c=looks[active]
  if(action==='store')return openStore(s==='shop')
  if(action==='tryShop')return previewShop(s)
  if(action==='takeShop'||action==='unlockShop')return takeShop(s,action==='unlockShop')
  if(tab===8&&shopping&&active>=0&&!pet){
    const state=shelves[active]
    if(action==='marketOther'){
      const other=1-active
      Object.assign(shelves[other],newShop(),{range:'全店',query:state.query})
      $('#options').scrollTop=0
      return focus(other)
    }
    if(action==='marketClear')Object.assign(state,newShop(),{range:'全店'})
    else if(action==='marketRange'&&sales.includes(s))Object.assign(state,{range:s,page:0,category:''})
    else if(action==='marketKind'&&(!s||shopKinds.includes(s)))Object.assign(state,{category:s,page:0})
    else if(action==='marketPage'&&Number.isInteger(i))state.page=i
    if(action.startsWith('market')){
      $('#options').scrollTop=0
      return options()
    }
  }
  if(action==='preview')return previewProduct(s)
  if(action==='uniform')return previewUniform(s)
  if(action==='stopPreview')return stopPreview()
  if(preview&&['tab','daily','piece','page','filter'].includes(action))stopPreview()
  if(preview&&['checkout','endTrial','save','undo','reset','pet'].includes(action))return
  if(action==='filter'||action==='page'){
    if(action==='filter')filterBy(active,tab,s)
    else turnPage(active,tab,i)
    $('#options').scrollTop=0
    return options()
  }
  if(action==='checkout')return unlock()
  if(action==='endTrial'){
    checkpoint()
    cancelTrial(c,history[active],saved[active])
    update(active)
    return options()
  }
  if(action==='select'){
    focus(i)
    if(host)desktop()
    return
  }
  if(action==='pet')return desktop()
  if(action==='daily'){
    shopping=false
    tab=tab===8?2:8
    selectView('full')
    angle=0
    $('#options').scrollTop=0
    controls()
    return options()
  }
  if(action==='buy'){
    const item=products.find(q=>q.id===s),index=active
    if(!item||game.owned.includes(s))return
    const response=await checkout([item])
    if(index!==active||!response)return
    if(response==='earn'){
      return openStore(false)
    }
    if(await commit('buy',s,index,notice)&&index===active&&(tab===8||tab===allTab))return wear(s)
    return options()
  }
  if(action==='workwear'){
    const index=active
    if(index<0||pet||s===game.workwear||!await commit(action,s,index,notice))return
    if(index===active&&preview?.item.work){
      preview.look=uniform(looks[index],preview.item.id,game.workwear)
      update(index)
    }
    return options()
  }
  if(['job','claim','checkin','collect','forget'].includes(action)){
    if(action==='collect'){
      const top=findPiece(active,2,c.clothes[0])
      if(!owns(game,top)&&!await unlock('收藏',[top]))return
    }
    const index=active
    const ok=await commit(action,action==='collect'?c:action==='forget'?i:s,index,notice)
    // Taking a job only starts the timer. Leave normal trials and unsaved
    // edits alone. A borrowed uniform belongs to the preview or desktop.
    if(ok&&(action==='job'||action==='claim')&&active===index&&preview?.item.work)
      return stopPreview()
    return options()
  }
  if(action==='wear')return wear(s)
  if(action==='apply'){
    const d=game.designs[active][i]
    if(!d)return
    checkpoint()
    selectGarment(c,0,d.top)
    restoreDyes(c,d.top,d.topColor,d.colors)
    c.pattern=d.pattern
    update(active)
    return options()
  }
  if(action==='resetBody'){
    checkpoint()
    const base=presets[active]
    for(const [key] of bodySliders)if(key in base)c[key]=base[key]
    update(active)
    return options()
  }
  if(action==='gesture'||action==='react')return react(s)
  if(action==='pose'){
    if(!poses.some(p=>p.id===s&&available(p)))return
    checkpoint()
    view='full'
    angle=0
    c.pose=s
    engine.actors[active].reaction=null
    engine.actors[active].queued=null
    controls()
    return options()
  }
  if(action==='shape'){
    checkpoint()
    c.build=shapes[i].build
    c.waistFit=shapes[i].waist
    update(active)
    return options()
  }
  if(action==='pair')return focus(-1)
  if(action==='switch'){
    const item=preview?.item,market=preview?.market
    focus(1-active)
    if(market&&shopEntry(active,item.id))previewShop(item.id)
    else if(market)notice('该款仅限'+names[1-active]+'使用，已退出预览')
    else if(item?.work)previewUniform(item.id)
    else if(item)previewProduct(item.id)
    return
  }
  if(action==='photo')return snapshot()
  if(action==='view'){
    selectView(s)
    // Only an explicit click on the eyes shortcut opens that editor.
    if(s==='eyes'&&tab===0&&![1,5,6].includes(part)){
      part=1
      $('#options').scrollTop=0
      options()
    }
  }
  if(action==='left')angle-=Math.PI/6
  if(action==='right')angle+=Math.PI/6
  if(action==='resetView'){angle=0;resetTrack(track)}
  if(action==='heading'&&tab===1&&active>=0){
    selectView(i===4?'crown':'hair')
    angle=headings[i][1]
  }
  if(action==='room')room=!room
  if(action==='motion')running=!running
  if(action==='adorn'&&tab===5){
    if(s!=='all'&&!accessoryGroups.some(group=>group.id===s))return
    accessoryGroup=s
    $('#options').scrollTop=0
    showAccessory(s)
    return options()
  }
  if(action==='tab'){
    tab=i
    if(tab===5)accessoryGroup=v==='earrings'?'earrings':'all'
    zone='main'
    if(!inspecting(tab))selectView(homeView())
    else if(!cameraViews().includes(view))view='face'
    if(tab===5)showAccessory(accessoryGroup)
    if(tab===1)angle=0
    $('#options').scrollTop=0
    options()
  }
  if(action==='browView'&&tab===0&&active>=0&&!pet){
    const actor=engine.actors[active]
    actor.showBrows(!actor.browView)
    if(actor.browView){
      selectView([1,5,6].includes(part)?'eyes':'face')
      notice('仅在捏脸时临时收起头发，保存时保留原发型')
    }
    controls()
    return options()
  }
  if(action==='part'){
    const hadEar=part===4
    part=i
    if(i===4||hadEar)angle=i===4?-1.14:0
    if(i!==1&&i!==5&&i!==6&&view==='eyes')selectView('face')
    if(i===4)selectView('face')
    $('#options').scrollTop=0
    controls()
    return options()
  }
  if(action==='earView'){angle=i*1.23;selectView('face');return controls()}
  if(action==='face'||action==='studioPortrait'){
    if(action==='face'&&faceChoice(c)===i)return
    checkpoint()
    if(action==='studioPortrait'){
      studioPortrait(c)
      notice('已试用定妆，保留耳型、发型和穿搭。可撤销')
    }else sculptFace(c,i)
    selectView('face')
    update(active)
    controls()
    return options()
  }
  if(action==='resetPart'){
    checkpoint()
    resetPanel(c,presets[active],part)
    update(active)
    return options()
  }
  if(action==='placement'&&tab===0&&part===6&&validStyle(s,v)){
    const strength=s.slice(0,-5)+'Amount'
    if((c[s]||'classic')===v&&c[strength]>0)return
    checkpoint()
    if(v==='classic')delete c[s]
    else c[s]=v
    // A bare preset has no pigment. Try just this one zone at low strength.
    if(!c[strength])c[strength]=.35
    tint(c)
    return options()
  }
  if(action==='accent'&&accentFor(s)){
    checkpoint()
    applyAccent(c,s)
    tint(c)
    return options()
  }
  if(action==='makeup'||action==='swapTint'){
    checkpoint()
    if(action==='makeup')applyMakeup(c,i)
    else [c.hairColor,c.accentColor]=[c.accentColor,c.hairColor]
    tint(c)
    return options()
  }
  if(action==='hairMode')return edit('hairMode',i)
  if(action==='zone'){zone=s;return options()}
  if(action==='palette'||action==='resetDye'||(action==='set'&&s==='dyeColor')){
    checkpoint()
    if(action==='resetDye')changeDye(c,'reset')
    else if(action==='palette')changeDye(c,'palette',i)
    else changeDye(c,zone,v)
    return options()
  }
  if(action==='set')return edit(s,v)
  if(action==='pattern')return edit('pattern',i)
  if(action==='jewel'&&tab===5&&ornaments.some(group=>group.id===s)){
    showAccessory(s,true)
    return edit(s,c[s]===false)
  }
  if(action==='accessory'&&tab===5){
    if(!accessorySlots.some(slot=>slot.id===s))return
    if(v!=='none'&&!validAccessory(s,v))return
    if(c[s]===v)return
    checkpoint()
    if(v==='none')delete c[s]
    else c[s]=v
    showAccessory(s,true)
    update(active,s)
    return options()
  }
  if(action==='ornament'&&tab===5&&validOrnament(s,v)){
    const slot=ornaments.find(group=>group.field===s).id
    showAccessory(slot,true)
    if(c[slot]!==false&&(c[s]||'signature')===v)return
    checkpoint()
    c[s]=v
    c[slot]=true
    update(active,slot)
    return options()
  }
  if(action==='match'&&tab===2&&!preview){
    const look=structuredClone(c)
    if(!matchGarment(look))return
    checkpoint()
    looks[active]=look
    selectView('full')
    controls()
    update(active,'trousers')
    return options()
  }
  if(action==='item'||action==='piece'){
    if(tab===1)return edit('hair',hair[active][i][0])
    const slot=action==='piece'?i:tab
    const piece=[null,null,tops[active],bottoms[active],shoes][slot]?.[action==='piece'?Number(v):i]
    if(!piece)return
    const [key]=piece
    checkpoint()
    zone='main'
    if(slot<4)selectGarment(c,slot-2,key)
    else c.clothes[2]=key
    if(tab===allTab&&!inspecting(slot)){
      selectView('full')
      controls()
    }
    update(active,['shirt','trousers','shoe'][slot-2])
    return options()
  }
  if(action==='undo'||action==='reset'){
    if(action==='reset')checkpoint()
    looks[active]=action==='reset'?fresh()[active]:history[active].pop()
    update(active)
    return options()
  }
  if(action==='save')return saveLook(false)
  controls()
})
document.addEventListener('keydown',e=>{
  const el=e.target
  if(!el.matches('[data-hex]')||active<0)return
  if(e.key==='Escape'||e.key==='Enter'){
    e.preventDefault()
    e.stopPropagation()
    el.blur()
  }
})
document.addEventListener('focusout',e=>{
  const el=e.target
  if(!el.matches('[data-hex]')||active<0)return
  changed=false
  if(tab!==2&&tab!==3)return
  const slots=colorSlots(looks[active],looks[active].clothes[tab-2])
  const selected=slots.find(q=>q.key===zone)||slots[0]
  el.value=selected.color.toUpperCase()
  el.removeAttribute('aria-invalid')
})
document.addEventListener('focusin',e=>{
  if(e.target.matches('[data-hex]'))e.target.select()
})
document.addEventListener('input',e=>{
  const el=e.target
  if(el.id==='market-search'&&tab===8&&shopping&&active>=0){
    const state=shelves[active]
    state.query=el.value
    state.page=0
    // Keep the field mounted for Chinese input composition.
    $('#market-results').innerHTML=marketResults(game,looks[active],preview?.item,state,btn)
    return
  }
  if(!el.matches('#options input')||active<0||preview)return
  if(el.hasAttribute('data-hex')){
    const value=hexDye(el.value)
    el.setAttribute('aria-invalid',String(!value))
    if(!value)return
    if(!changed)checkpoint()
    changed=true
    changeDye(looks[active],zone,value)
    return syncDyePanel(looks[active],tab-2,zone,dyeTools)
  }
  if(!changed)checkpoint()
  changed=true
  if(el.dataset.field==='dyeColor')return changeDye(looks[active],zone,el.value)
  if(el.dataset.tint){
    el.nextElementSibling.value=el.value+'%'
    return tint(looks[active],el.dataset.tint,Number(el.value)/100)
  }
  if(tintFields.has(el.dataset.field))return tint(looks[active],el.dataset.field,el.value)
  if(el.dataset.detail){
    looks[active].detail[el.dataset.detail]=Number(el.value)/100
    if(!tab&&!part){
      const index=faceChoice(looks[active])
      for(const b of document.querySelectorAll('[data-do^="face:"]'))
        b.setAttribute('aria-pressed',String(b.dataset.do==='face:'+index))
    }
    el.nextElementSibling.value=el.value
    changedButtons()
    return dragFace(el)
  }else if(el.dataset.build){
    looks[active][el.dataset.build]=Number(el.value)/100
    el.nextElementSibling.value=el.value
    if(el.dataset.build==='volume')return styleHair(true)
    if(el.dataset.build==='build'||el.dataset.build==='waistFit'){
      const c=looks[active]
      const idx=shapes.findIndex(s=>s.build===c.build&&s.waist===c.waistFit)
      for(const b of document.querySelectorAll('[data-do^="shape:"]'))b.setAttribute('aria-pressed',String(b.dataset.do==='shape:'+idx))
    }
  }else looks[active][el.dataset.field]=el.value
  cancelAnimationFrame(clock)
  const i=active
  clock=requestAnimationFrame(()=>update(i))
})
document.addEventListener('pointercancel',e=>finishSculpt(e.target))
document.addEventListener('focusout',e=>finishSculpt(e.target))
window.addEventListener('blur',()=>finishSculpt())
document.addEventListener('change',e=>{
  finishSculpt(e.target)
  changed=false
  if(e.target.type==='color')options()
})
function previewShop(id){
  const item=shopEntry(active,id)
  if(pet||!item||item.product)return
  if(!(tab===8&&shopping||tab===allTab&&item.kind==='套装'))return
  if(preview?.item===item)return stopPreview()
  const look=shopLook(looks[active],item)
  if(!look)return
  preview={market:true,item,look,origin:preview?.origin??{view,angle,track:{...track}}}
  const actor=engine.actors[active]
  actor.reaction=actor.queued=null
  if(item.slot)showAccessory(item.slot.id,false,false)
  else{
    angle=0
    selectView(item.view)
  }
  update(active,item.change)
  controls()
  options()
}
async function takeShop(id,pay){
  const trial=preview
  if(!trial?.market||trial.item!==shopEntry(active,id))return
  if(pay&&!await unlock('',duePieces(game,trial.item)))return
  // A shop preview must never overwrite a different actor or a newer trial.
  if(preview!==trial)return
  checkpoint()
  looks[active]=trial.look
  preview=null
  zone='main'
  if(!cameraViews().includes(view))selectView(view==='feet'?'full':'face')
  update(active)
  controls()
  options()
  if(!pay)notice(duePieces(game,trial.item).length?'已加入试穿，可继续搭配':'已使用，保存造型后生效')
}
function previewUniform(id){
  const job=jobs.find(q=>q.id===id)
  if(!job||active<0||pet||!(tab===8||tab===allTab))return
  if(preview?.item.id===id)return stopPreview()
  preview={item:{...job,work:true},look:uniform(looks[active],id,game.workwear),origin:preview?.origin??{view,angle,track:{...track}}}
  view='full'
  angle=0
  update(active)
  controls()
  options()
}
function previewProduct(id){
  const item=products.find(q=>q.id===id)
  if(!item||!(tab===8||tab===allTab&&item.outfits)||active<0||pet)return
  if(preview?.item===item)return stopPreview()
  const look=productLook(looks[active],item)
  preview={item,look,origin:preview?.origin??{view,angle,track:{...track}}}
  engine.actors[active].reaction=null
  engine.actors[active].queued=null
  if(view!=='half'||!item.outfits)view='full'
  update(active,item.outfits?'shirt':null)
  controls()
  options()
}
function stopPreview(){
  if(!preview)return
  ;({view,angle}=preview.origin)
  Object.assign(track,preview.origin.track)
  preview=null
  update(active)
  controls()
  options()
}
function wear(id){
  const item=products.find(q=>q.id===id)
  if(!item||!game.owned.includes(id))return
  const same=preview?.item===item
  preview=null
  checkpoint()
  looks[active]=productLook(looks[active],item)
  engine.actors[active].reaction=null
  engine.actors[active].queued=null
  if(!same){angle=0;view='full'}
  update(active,item.outfits?'shirt':null)
  controls()
  options()
}
function react(id){
  if(active<0)return
  const actor=engine.actors[active]
  // Keep the cup upright on the working hand during desktop greetings.
  const pool=actor.config.workRole==='coffee'?gestures.filter(g=>g.id!=='spin'):gestures
  const gesture=pool.find(x=>x.id===id)||pool[nextReaction[active]++%pool.length]
  actor.fitting=null
  if(actor.reaction)actor.queued=gesture
  else{
    actor.reaction={...gesture,at:time}
    if(smallCheck)requestAnimationFrame(animate)
  }
  if(view!=='full'){view='full';controls()}
}
async function desktop(resume=false){
  if(preview||active<0||!host||readOnly)return
  if(!resume&&!await saveLook(true))return
  pet=true
  const index=active
  engine.actors[index].fitting=null
  await update(index)
  if(active!==index||!pet)return
  music.setStudio(false)
  angle=profile.turns[active]
  document.body.dataset.facing=String(angle)
  view='full'
  engine.setPet(true)
  controls()
  send('pet')
}
let facingFrame=0
function turnPet(value){
  if(!pet||active<0)return
  if(value==='reset')angle=0
  else if(value!=='save'){
    const delta=Number(value)
    if(!Number.isFinite(delta))return
    angle=Math.min(rotationLimit,Math.max(-rotationLimit,profile.turns[active]+delta))
  }
  document.body.dataset.facing=String(angle)
  if(!facingFrame)facingFrame=requestAnimationFrame(()=>{facingFrame=0;draw()})
  if(value==='save'||value==='reset')commit('turn',angle,active,notice)
}
// The host sent a one-use click ticket. Wait for its protected write
// before showing the coin, and never apply it to a second character.
async function interact(ticket){
  if(!pet||active<0)return
  const i=active
  react()
  if(!ticket||readOnly)return
  const paid=await commit('petCoin',ticket,i,notice)
  if(!paid)return
  if(!pet){
    if(tab===8)options()
    return
  }
  if(active===i)$('#petCoin').hidden=false
}
$('#petCoin').onanimationend=e=>{
  // Sparkles are pseudo-elements. Their shorter animation also targets
  // the parent, but the balance label still needs to finish fading out.
  if(e.target===e.currentTarget&&!e.pseudoElement)e.currentTarget.hidden=true
}
function nativeMessage({data}){
  if(data==='music:hide'||data==='music:show')return music.setMinimized(data==='music:hide')
  if(typeof data!=='string'||$('#checkout').open)return
  if(data==='react'||data.startsWith('react:'))return interact(data.slice(6))
  if(preview)stopPreview()
  if(data.startsWith('facing:'))return turnPet(data.slice(7))
  if(data==='edit'||data==='daily'){
    angle=0
    pet=false
    $('#petCoin').hidden=true
    engine.setPet(false)
    music.setStudio(true)
    view='full'
    shopping=false
    $('#options').scrollTop=0
    resetTrack(track)
    tab=data==='daily'?8:2
    // A tray swap can leave the hidden companion in a borrowed uniform
    // or the saved look used in place of a pending trial. Both actors
    // must show their own editable outfits in the studio and pair view.
    engine.actors.forEach((actor,i)=>{
      if(i===active||actor.config!==looks[i])update(i)
    })
    controls()
    options()
    send('studio')
  }else if(data==='swap'){
    const i=1-active
    focus(i)
    if(pending(game,looks[i]).length){
      nativeMessage({data:'edit'})
      notice('搭档还在试穿，请先确认穿搭')
    }else desktop()
  }
  else if(data.startsWith('pose:')){
    engine.actors[active].reaction=null
    engine.actors[active].queued=null
    const choice=poses.find(p=>p.id===data.slice(5))
    if(choice&&available(choice)){looks[active].pose=choice.id;desktop()}
  }else if(data==='cycle'){
    engine.actors[active].reaction=null
    engine.actors[active].queued=null
    const owned=poses.filter(available)
    const current=owned.findIndex(p=>p.id===looks[active].pose)
    looks[active].pose=owned[(current+1)%owned.length].id
    desktop()
  }
}
const canPan=()=>!pet&&view!=='full'&&view!=='crown'
const rail=$('#cameraTrack')
const heightInput=$('#trackHeight')
const track=newTrack()
rail.prepend(createTrackButton(UserRound,'移到脸部',.96))
rail.append(createTrackButton(Footprints,'移到鞋履',0))
function createTrackButton(symbol,name,level){
  const button=document.createElement('button')
  button.type='button'
  button.title=name
  button.setAttribute('aria-label',name)
  button.innerHTML=icon(symbol)
  button.onclick=()=>{
    if(!engine||!canPan())return
    setTrack(track,level)
    draw()
  }
  return button
}
heightInput.oninput=()=>{
  if(!engine||!canPan())return
  setTrack(track,heightInput.valueAsNumber/1000,track.slide)
  draw()
}
function syncTrack(){
  rail.hidden=!canPan()
  if(rail.hidden)return
  const value=Math.round(track.level*1000)
  if(heightInput.valueAsNumber!==value)heightInput.valueAsNumber=value
  const place=value<115?'鞋履':value<390?'小腿':value<560?'大腿':value<720?'腰部':value<898?'上身':value<1030?'面部':'发顶'
  if(rail.dataset.place!==place){
    rail.dataset.place=place
    heightInput.setAttribute('aria-valuetext',place)
  }
}

canvas.onpointerdown=e=>{
  if(pet||!engine||dragging||!e.isPrimary||e.button>1)return
  canvas.setPointerCapture(e.pointerId)
  dragging={id:e.pointerId,x:e.clientX,y:e.clientY,start:angle,moved:false,
    move:e.shiftKey||e.button===1,level:track.level,slide:track.slide,
    dx:track.xScale,dy:track.yScale}
}
canvas.onpointermove=e=>{
  const drag=dragging
  if(!drag||drag.id!==e.pointerId||pet)return
  const dx=e.clientX-drag.x,dy=e.clientY-drag.y
  if(!drag.moved&&Math.hypot(dx,dy)<4)return
  drag.moved=true
  // Ignore small cross-axis jitter. A deliberate diagonal can both turn
  // and translate. Shift or the middle button pans freely in two axes.
  if(canPan()&&(drag.move||Math.abs(dy)>Math.max(3,Math.abs(dx)*.25)))
    setTrack(track,drag.level+dy*drag.dy,drag.slide-(drag.move?dx*drag.dx:0))
  if(!(drag.move&&canPan())&&Math.abs(dx)>Math.max(3,Math.abs(dy)*.25))
    angle=drag.start+dx*.011
  draw()
}
canvas.onpointerup=e=>{
  const drag=dragging
  if(!drag||drag.id!==e.pointerId)return
  dragging=null
  if(!pet&&!drag.move&&!drag.moved&&Math.hypot(e.clientX-drag.x,e.clientY-drag.y)<4)react()
}
canvas.onlostpointercapture=canvas.onpointercancel=e=>{
  if(dragging?.id===e.pointerId)dragging=null
}
window.addEventListener('blur',()=>{dragging=null})
canvas.addEventListener('wheel',e=>{
  if(pet)return
  e.preventDefault()
  if(!engine||!e.deltaY||dragging)return
  const views=cameraViews()
  const n=views.indexOf(view==='crown'?'hair':view)-Math.sign(e.deltaY)
  if(!views[n])return
  // Keep inspecting the chosen body part while changing magnification.
  if(track.at!==null&&views[n]!=='full')view=views[n]
  else selectView(views[n])
  cameraControls()
  draw()
},{passive:false})
canvas.onkeydown=e=>{
  if(pet||!engine)return
  if(e.key==='ArrowLeft')angle-=Math.PI/10
  else if(e.key==='ArrowRight')angle+=Math.PI/10
  else if(e.key==='Home'){angle=0;resetTrack(track)}
  else if(canPan()&&e.key==='End')setTrack(track,0)
  else if(canPan()&&['ArrowUp','ArrowDown'].includes(e.key))
    setTrack(track,track.level+(e.key==='ArrowUp'?.1:-.1),track.slide)
  else return
  e.preventDefault()
  draw()
}
window.addEventListener('keydown',e=>{
  if(pet||$('#checkout').open||e.key!=='Escape'||active<0||e.isComposing)return
  if(e.target.id==='market-search'&&e.target.value)return
  if(preview)stopPreview()
  else focus(-1)
})
// The clock keeps running while the host is minimized or rendering is
// paused. Restore only the visual layer. The reward still needs a claim.
setInterval(()=>{
  if(!pet&&tab===8&&!shopping)updateClock()
  if(!engine||active<0||busy)return
  const actor=engine.actors[active]
  if(pet&&(actor.config.workRole||null)!==jobFor(game.shift,active))update(active)
},500)
new ResizeObserver(draw).observe(canvas)
async function boot(){
  try{
    const message=await openProfile()
    saved.splice(0,2,...structuredClone(profile.looks))
    looks.splice(0,2,...structuredClone(saved))
    let recovery
    try{recovery=JSON.parse(session?.getItem('velvet-backup')||'null')}catch{}
    if(recovery?.looks?.length===2&&[-1,0,1].includes(recovery.active)&&!message){
      looks.splice(0,2,...recovery.looks.map((c,i)=>normalizeLook(c,i)))
      ;({active,tab,angle,view,part=0,room=true,running=true}=recovery)
    }else recovery=null
    engine=await studio(canvas,looks,!!session?.getItem('velvet-retry'),smallCheck)
    controls()
    if(new URLSearchParams(location.search).has('compareLight'))lightingSwitch(engine.light,draw)
    if(recovery)options()
    session?.removeItem('velvet-backup')
    setTimeout(()=>session?.removeItem('velvet-retry'),60000)
    $('#loading')?.remove()
    document.body.classList.add('ready')
    if(host){
      host.addEventListener('message',nativeMessage)
      const last=profile.companion
      if(recovery){
        if(recovery.pet&&active>=0&&!pending(game,looks[active]).length)desktop()
        else send('studio')
      }
      else if(last>=0&&!message){focus(last);desktop(true)}
      else send('studio')
    }
    music.setStudio(!pet)
    if(readOnly){
      document.body.classList.add('read-only')
      $('#warning').textContent=message
      $('#warning').hidden=false
    }else if(message)notice(message)
    requestAnimationFrame(animate)
  }catch(err){
    console.error(err)
    send('error')
    retryScreen('模型未能载入，请确认已开启 WebGL 2 和硬件加速。')
  }
}
boot()
