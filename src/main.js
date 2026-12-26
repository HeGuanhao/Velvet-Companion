import { createElement, Camera, Shirt, Footprints, Eye, Gem, UserRound, UsersRound, RotateCcw, Image, MoveHorizontal, PersonStanding, ScanFace, Scissors, Check, ChevronRight, ArrowLeft, Sparkles, RotateCw, Save, Pipette, Undo2, Sun, Pause, Play } from 'lucide'
import {dailyIcon,daily,updateClock,game,available,commit,atelier,patterns} from './daily.js'
import {products} from './game.js'
import { studio } from './studio.js'
import { file } from './assets.js'
import { shapes } from './fit.js'
import { poses,gestures } from './poses.js'
import { presets, names } from './looks.js'
import { hair, tops, bottoms, shoes, eyePalette, eyeTone, shades, tones, sliders, paints } from './catalog.js'

const $=s=>document.querySelector(s)
const canvas=$('#stage')
const storage='velvet-looks-v1'
const host=window.chrome?.webview
let pet=false, nextReaction=0
const send=action=>host?.postMessage(action)
const cameras={full:[PersonStanding,'全身'],half:[UserRound,'半身'],face:[ScanFace,'面部'],feet:[Footprints,'鞋履'],eyes:[Eye,'眉眼']}
const cameraViews=()=>['full','half','face',...(active<0?[]:tab===4?['feet']:tab===0?['eyes']:[])]
const pants=['svg',Shirt[1],[['path',{d:'M6 3h12l3 17-6 1-3-12-3 12-6-1Z M6 6h12 M12 6v3'}]]]
const categories=[['捏脸',ScanFace],['发型',Scissors],['上衣',Shirt],['下装',pants],['鞋履',Footprints],['配饰',Gem],['体型',PersonStanding],['动作',Sparkles]]
const icon=shape=>createElement(shape).outerHTML
const btn=(action,inside,label='',extra='')=>'<button type="button" data-do="'+action+'" '+(label?'aria-label="'+label+'" title="'+label+'" ':'')+extra+'>'+inside+'</button>'
const chosen=flag=>'aria-pressed="'+!!flag+'"'
const tick='<i class="tick">'+icon(Check)+'</i>'
const fresh=()=>structuredClone(presets)
let saved=fresh()
try{
  const data=JSON.parse(localStorage.getItem(storage))
  if(Array.isArray(data)&&data.length===2&&data.every((q,i)=>q.gender===i&&Array.isArray(q.clothes)&&q.clothes.length===3))saved=data.map((c,i)=>({...saved[i],...c,detail:{...saved[i].detail,...c.detail}}))
}catch{}
const looks=structuredClone(saved)
let active=-1,tab=0,part=0,view='full',angle=0,time=0,engine,running=!matchMedia('(prefers-reduced-motion:reduce)').matches
let dragging=null,last=0,timer,clock=0,room=true,busy=0,changed=false
const history=[[],[]]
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
  const split=engine.draw(view,angle,time,active)
  $('main').style.setProperty('--split',split*100+'%')
}
function animate(now){
  requestAnimationFrame(animate)
  if(contextLost||document.hidden||(!running&&!engine.actors[active]?.reaction)||dragging||busy||now-last<(pet&&!engine.actors[active].reaction?66:host?50:40))return
  time+=Math.min(60,now-last)/1000
  last=now
  draw()
}
function controls(){
  const pair=active<0
  document.body.classList.toggle('pet',pet)
  document.body.classList.toggle('pair',pair)
  document.body.classList.toggle('photo',view!=='full')
  document.body.classList.toggle('shoe-view',view==='feet')
  document.body.classList.toggle('half-view',view==='half')
  document.body.classList.toggle('plain',!room)
  $('aside').hidden=pair
  $('#camera').innerHTML=cameraViews().map(id=>btn('view:'+id,icon(cameras[id][0])+cameras[id][1],'',chosen(view===id))).join('')
  $('#tools').innerHTML=btn('room',icon(room?Image:Sun),room?'切换纯色背景':'切换到试衣间')+btn('motion',icon(running?Pause:Play),running?'暂停动作':'继续动作')+btn('photo',icon(Camera),'保存角色照片')
  $('#turn').innerHTML=btn('left',icon(RotateCcw),'向左转')+btn('resetView',icon(MoveHorizontal)+'拖动旋转','回到正面')+btn('right',icon(RotateCw),'向右转')
  $('#actions').innerHTML=pair?names.map((n,i)=>btn('select:'+i,'<span class="gender">'+(i?'♂':'♀')+'</span><strong>'+n+'</strong><span>'+(i?'男':'女')+'角色</span>'+icon(ChevronRight),'选择'+n)).join(''):btn('pair',icon(UsersRound)+'双人对比')+btn('daily',dailyIcon+'日常商城','',chosen(tab===8))+(host?btn('pet',icon(PersonStanding)+'放到桌面'):btn('react',icon(Sparkles)+'互动'))
  if(!pair){
    $('#profile').innerHTML=btn('pair',icon(ArrowLeft),'返回选角')+'<h1>'+names[active]+'<small>'+(active?'男':'女')+'角色</small></h1>'+btn('switch','切换角色'+icon(ChevronRight))
    $('nav').innerHTML=categories.map(([name,i],j)=>btn('tab:'+j,icon(i)+name,'',chosen(tab===j))).join('')
    $('#savebar').innerHTML=btn('undo',icon(Undo2),'撤销上一步')+btn('reset','还原初始')+btn('save',icon(Save)+'保存造型')
    changedButtons()
  }
  draw()
}
function changedButtons(){
  if(active<0)return
  $('[data-do=undo]').disabled=history[active].length===0
  $('[data-do=save]').classList.toggle('unsaved',JSON.stringify(looks[active])!==JSON.stringify(saved[active]))
}
function colors(field,list,value){
  return '<div class="colors">'+list.map((q,i)=>{
    const [key,col]=Array.isArray(q)?q:[q,q]
    return btn('set:'+field+':'+key, key===value?icon(Check):'','色号 '+(i+1),chosen(key===value)+' style="--color:'+col+'"')
  }).join('')+(field.endsWith('Color')?'<label class="picker" title="自定颜色">'+icon(Pipette)+'<input type="color" data-field="'+field+'" value="'+value+'" aria-label="自定颜色"></label>':'')+'</div>'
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
    html=title('肌肤色调')+colors('skinTint',tones,c.skinTint)+irisOptions(c.eyes)+title('五官调整')
    html+=sub(sliders.map(r=>r[0]),part,'part')
    html+='<div class="sliders">'+sliders[part][1].map(([key,name])=>{
      const val=Math.round(c.detail[key]*100)
      return '<label><span>'+name+'</span><input data-detail="'+key+'" type="range" min="-80" max="80" value="'+val+'" aria-label="'+name+'"><output>'+val+'</output></label>'
    }).join('')+'</div>'
  }else if(tab<=4){
    const list=[null,hair[active],tops[active],bottoms[active],shoes][tab]
    const ref=tab===1?c.hair:c.clothes[tab-2]
    html=title(['','发型选择','上衣款式','下装款式','鞋履选择'][tab])
    html+='<div class="items">'+list.map(([key,label],i)=>{
      const src=file('thumbs/'+(tab===1?'hair-'+active+'-':'')+key+'.webp')
      const art='<img alt="" src="'+src+'">'
      return btn('item:'+i,art+'<span>'+label+'</span>'+(key===ref?tick:''),'',chosen(key===ref))
    }).join('')+'</div>'
    if(tab!==4){
      const field=['','hairColor','topColor','bottomColor'][tab]
      html+=title(tab===1?'发色':'自定配色')+colors(field,tab===1?shades:paints,c[field])
    }
    if(tab===1){
      const level=Math.round(c.volume*100)
      html+='<div class="sliders"><label><span>蓬松度</span><input type="range" data-build="volume" aria-label="蓬松度" min="0" max="100" value="'+level+'"><output>'+level+'</output></label></div>'
    }
    if(tab===2){
      html+=title('面料图案')+'<div class="sub">'+patterns().map(({name,i})=>btn('pattern:'+i,name,'',chosen((c.pattern||0)===i))).join('')+'</div>'+atelier(btn,active)
    }
  }else if(tab===6){
    const idx=shapes.findIndex(s=>s.build===c.build&&s.waist===c.waistFit)
    html=title('体型预设')+sub(shapes.filter(available).map(s=>s.name),idx,'shape')+title('体态微调')
    html+='<div class="sliders">'+[['build','胖瘦',c.build],['waistFit','腰围',c.waistFit],...(active?[['taper','倒三角',c.taper??.76]]:[]),['earSize','耳朵大小',c.detail.earSize]].map(([key,name,val])=>
      '<label><span>'+name+'</span><input aria-label="'+name+'" type="range" '+(key==='earSize'?'data-detail="earSize"':'data-build="'+key+'"')+' min="'+(key==='taper'?0:-100)+'" max="100" value="'+Math.round(val*100)+'"><output>'+Math.round(val*100)+'</output></label>').join('')+'</div>'
    html+=btn('inspect',icon(ScanFace)+'查看耳饰与面部')
  }else if(tab===7){
    html=title('定格姿势')+'<div class="posegrid">'+poses.filter(available).map(q=>btn('pose:'+q.id,q.name,'',chosen(q.id===c.pose))).join('')+'</div>'
    html+=title('互动动作')+'<div class="posegrid">'+gestures.map(q=>btn('gesture:'+q.id,icon(Play)+q.name)).join('')+'</div>'
  }else{
    if(tab===8)html=daily(btn)
    else html=title('佩戴配饰')+'<div class="jewels">'+[
      ['earrings','earStyle',['signature','stud','drop'],active?['银色环坠','黑曜耳钉','单边长坠']:['金色耳环','珍珠耳钉','石榴石长坠']],
      ['necklace','chainStyle',['signature','plain','coin'],active?['双层银链','极简银链','黑曜星币']:['石榴石吊坠','极简金链','贝母星币']]
    ].map(([key,field,ids,labels],i)=>{
      const on=c[key]!==false,pick=Math.max(0,ids.indexOf(c[field]))
      return btn('jewel:'+key,'<b>'+icon(i?Gem:Sparkles)+'</b>'+(i?'项链':'耳饰')+'<span>'+(on?'已佩戴':'未佩戴')+'</span><i></i>','',chosen(on))+
        '<div class="sub">'+ids.map((id,j)=>btn('ornament:'+field+':'+id,labels[j],'',chosen(on&&j===pick))).join('')+'</div>'
    }).join('')+'</div>'
  }
  box.innerHTML=html
  if(tab===8)updateClock()
  box.scrollTop=oldScroll
  changedButtons()
}
function checkpoint(){
  const list=history[active]
  list.push(structuredClone(looks[active]))
  if(list.length>40)list.shift()
}
async function update(index){
  busy++
  try{
    await engine.actors[index].dress(looks[index])
    draw()
  }catch(err){
    console.error(err)
    notice('载入造型失败，请尝试还原初始造型')
  }finally{busy--}
  changedButtons()
}
function edit(field,value){
  checkpoint()
  looks[active][field]=value
  update(active)
  options()
}
function selectView(id){
  if(id==='eyes'&&view!=='eyes'){
    angle=0
    part=1
    options()
  }
  if(id==='feet'&&view!=='feet')angle=.67
  if(view==='feet'&&id!=='feet')angle=0
  view=id
}
function focus(i){
  active=i
  angle=0
  view=i<0?'full':tab<2?'face':tab===4?'feet':'full'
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

document.addEventListener('click',e=>{
  const button=e.target.closest('button[data-do]')
  if(!button||!engine)return
  const [action,s,v]=button.dataset.do.split(':')
  const i=Number(s),c=looks[active]
  if(action==='select'){
    focus(i)
    if(host)desktop()
    return
  }
  if(action==='pet')return desktop()
  if(action==='daily'){
    tab=tab===8?2:8
    view='full'
    angle=0
    $('#options').scrollTop=0
    controls()
    return options()
  }
  if(['job','claim','checkin','collect','forget','buy'].includes(action)){
    if(commit(action,action==='collect'?c:s,active,notice)&&action==='buy'){
      wear(s)
      return
    }
    return options()
  }
  if(action==='wear')return wear(s)
  if(action==='apply'){
    const d=game.designs[active][i]
    if(!d)return
    checkpoint()
    c.clothes[0]=d.top
    c.topColor=d.topColor
    c.pattern=d.pattern
    update(active)
    return options()
  }
  if(action==='inspect'){view=view==='face'?'full':'face';return controls()}
  if(action==='gesture'||action==='react')return react(s)
  if(action==='pose'){
    checkpoint()
    view='full'
    angle=0
    c.pose=s
    engine.actors[active].reaction=null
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
  if(action==='switch')return focus(1-active)
  if(action==='photo')return snapshot()
  if(action==='view')selectView(s)
  if(action==='left')angle-=Math.PI/6
  if(action==='right')angle+=Math.PI/6
  if(action==='resetView')angle=0
  if(action==='room')room=!room
  if(action==='motion')running=!running
  if(action==='tab'){
    tab=i
    selectView(tab<2?'face':tab===4?'feet':tab===5?'half':'full')
    $('#options').scrollTop=0
    options()
  }
  if(action==='part'){
    part=i
    if(i!==1&&view==='eyes'){selectView('face');controls()}
    return options()
  }
  if(action==='set')return edit(s,v)
  if(action==='pattern')return edit('pattern',i)
  if(action==='jewel')return edit(s,c[s]===false)
  if(action==='ornament'){
    checkpoint()
    c[s]=v
    c[s==='earStyle'?'earrings':'necklace']=true
    update(active)
    return options()
  }
  if(action==='item'){
    if(tab===1)return edit('hair',hair[active][i][0])
    const [key,,color]=[null,null,tops[active],bottoms[active],shoes][tab][i]
    checkpoint()
    c.clothes[tab-2]=key
    if(tab<4)c[tab===2?'topColor':'bottomColor']=color
    update(active)
    return options()
  }
  if(action==='undo'||action==='reset'){
    if(action==='reset')checkpoint()
    looks[active]=action==='reset'?fresh()[active]:history[active].pop()
    update(active)
    return options()
  }
  if(action==='save'){
    try{
      const next=structuredClone(saved)
      next[active]=structuredClone(c)
      localStorage.setItem(storage,JSON.stringify(next))
      saved=next
      changedButtons()
      notice('已保存'+names[active]+'的造型')
    }catch{notice('本地存储不可用，造型仅在本次预览中保留')}
    return
  }
  controls()
})
document.addEventListener('input',e=>{
  const el=e.target
  if(!el.matches('input')||active<0)return
  if(!changed)checkpoint()
  changed=true
  if(el.dataset.detail){
    looks[active].detail[el.dataset.detail]=Number(el.value)/100
    el.nextElementSibling.value=el.value
  }else if(el.dataset.build){
    looks[active][el.dataset.build]=Number(el.value)/100
    el.nextElementSibling.value=el.value
    for(const b of document.querySelectorAll('[data-do^="shape:"]'))b.setAttribute('aria-pressed','false')
  }else looks[active][el.dataset.field]=el.value
  cancelAnimationFrame(clock)
  const i=active
  clock=requestAnimationFrame(()=>update(i))
})
document.addEventListener('change',e=>{
  changed=false
  if(e.target.type==='color')options()
})
function wear(id){
  const item=products.find(q=>q.id===id)
  if(!item||!game.owned.includes(id))return
  const c=looks[active]
  checkpoint()
  if(item.pose)c.pose=item.pose
  if(item.shape){
    const q=shapes.find(s=>s.id===item.shape)
    c.build=q.build
    c.waistFit=q.waist
  }
  if(item.outfits){
    c.clothes=[...item.outfits[active]]
    c.topColor=item.top
    c.bottomColor=item.bottom
    c.pattern=item.pattern
  }
  engine.actors[active].reaction=null
  angle=0
  view='full'
  update(active)
  controls()
  options()
}
function react(id){
  if(active<0)return
  const gesture=gestures.find(x=>x.id===id)||gestures[nextReaction++%gestures.length]
  engine.actors[active].reaction={...gesture,at:time}
  if(view!=='full'){view='full';controls()}
}
function desktop(){
  if(active<0||!host)return
  try{
    saved[active]=structuredClone(looks[active])
    localStorage.setItem(storage,JSON.stringify(saved))
    localStorage.setItem('velvet-companion',String(active))
  }catch{notice('无法写入本机存档')}
  pet=true
  running=true
  angle=0
  view='full'
  engine.setPet(true)
  controls()
  send('pet')
}
function nativeMessage({data}){
  if(data==='edit'||data==='daily'){
    pet=false
    engine.setPet(false)
    view='full'
    tab=data==='daily'?8:2
    controls()
    options()
    send('studio')
  }else if(data==='react')react()
  else if(data==='swap'){focus(1-active);desktop()}
  else if(data.startsWith('pose:')){
    engine.actors[active].reaction=null
    const choice=poses.find(p=>p.id===data.slice(5))
    if(choice){looks[active].pose=choice.id;desktop()}
  }else if(data==='cycle'){
    const owned=poses.filter(available)
    const current=owned.findIndex(p=>p.id===looks[active].pose)
    looks[active].pose=owned[(current+1)%owned.length].id
    desktop()
  }
}
canvas.onpointerdown=e=>{
  if(pet)return
  canvas.setPointerCapture(e.pointerId)
  dragging={x:e.clientX,start:angle}
}
canvas.onpointermove=e=>{
  if(!dragging)return
  angle=dragging.start+(e.clientX-dragging.x)*.011
  draw()
}
canvas.onpointerup=e=>{if(dragging&&Math.abs(e.clientX-dragging.x)<3)react();dragging=null}
canvas.onpointercancel=()=>{dragging=null}
canvas.onwheel=e=>{
  if(pet)return
  e.preventDefault()
  const views=cameraViews()
  const n=views.indexOf(view)-Math.sign(e.deltaY)
  if(views[n]){selectView(views[n]);controls()}
}
canvas.onkeydown=e=>{
  if(e.key==='ArrowLeft')angle-=Math.PI/10
  if(e.key==='ArrowRight')angle+=Math.PI/10
  if(e.key==='Home')angle=0
  draw()
}
window.addEventListener('keydown',e=>{if(!pet&&e.key==='Escape'&&active>=0)focus(-1)})
setInterval(()=>{if(!pet&&tab===8)updateClock()},500)
new ResizeObserver(draw).observe(canvas)
async function boot(){
  try{
    const recovery=JSON.parse(session?.getItem('velvet-backup')||'null')
    if(recovery){
      looks.splice(0,2,...recovery.looks)
      ;({active,tab,angle,view,part=0,room=true,running=true}=recovery)
    }
    engine=await studio(canvas,looks,!!session?.getItem('velvet-retry'))
    controls()
    if(recovery)options()
    session?.removeItem('velvet-backup')
    setTimeout(()=>session?.removeItem('velvet-retry'),60000)
    $('#loading')?.remove()
    document.body.classList.add('ready')
    if(host){
      host.addEventListener('message',nativeMessage)
      const last=localStorage.getItem('velvet-companion')
      if(recovery){if(recovery.pet)desktop();else send('studio')}
      else if(last==='0'||last==='1'){focus(+last);desktop()}
      else send('studio')
    }
    requestAnimationFrame(animate)
  }catch(err){
    console.error(err)
    send('error')
    retryScreen('模型未能载入，请确认已开启 WebGL 2 和硬件加速。')
  }
}
boot()
