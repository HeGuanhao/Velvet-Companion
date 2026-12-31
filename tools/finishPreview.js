// Offline proofing tool. Two independent fittings, one rig definition,
// one WebGL context, one clock and one camera. No game bridge or storage.
import {studio} from '../src/studio.js'
import {poses} from '../src/poses.js'
import {presets,names} from '../src/looks.js'
import {tops,bottoms,hair} from '../src/catalog.js'
import {garments} from '../src/garments.js'
import {selectGarment,matchGarment,dye,colorSlots} from '../src/dyes.js'
import {recolor} from '../src/materials.js'
import {newTrack,resetTrack,setTrack} from '../src/cameraTrack.js'
import {finishLevel} from '../src/surfaces.js'
import {file} from '../src/assets.js'

const $=s=>document.querySelector(s)
const canvas=$('canvas'),waiting=$('#waiting'),track=newTrack()
const versions=['原版','窗光','加烘焙','完整样衣']
const chosen=['top_campus','top_cloud','top_cocoa','top_petal','top_champagne']
const options=['保留 0.4.7 的灯光、材质和衣片。','换用窗光、室内反射、色调映射与接触阴影。','保持原衣片，加入织线、皮肤的法线、粗糙度和遮蔽。']
const cameraNames=['全身','半身','衣领','袖口','面部','眉眼','下装','鞋履']
const pause=()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))
const view=$('#stage'),rack=$('#rack'),style=$('#hair'),pose=$('#pose')
const lower=$('#lower'),mass=$('#size')
const help='浏览器需要启用 WebGL 2 硬件加速。'
let engine,mode=3,held=false,selected,look,shot=1,zoom=1,yaw=-.115,time=2.25,spin=false,playing=false
let busy=true,lost=false,paint=true,last=0
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x))
function list(id,labels,click){
  return labels.map((label,i)=>{
    const b=document.createElement('button')
    b.type='button'
    b.textContent=label
    if(id==='versions'){
      const order=document.createElement('em')
      order.textContent='0'+(i+1)
      b.prepend(order)
    }
    b.addEventListener('click',()=>{if(!busy)click(i)})
    $('#'+id).append(b)
    return b
  })
}
function press(button,state){button.setAttribute('aria-pressed',String(!!state))}
function lock(active){
  busy=active
  for(const el of document.querySelectorAll('button,select,input'))el.disabled=active
  view.setAttribute('aria-busy',String(active))
}
function stop(error){
  console.error(error)
  lock(true)
  waiting.hidden=false
  waiting.className='bad'
  waiting.textContent=help+' '+(error.message||error)
}
const versionsBar=list('versions',versions,setVersion)
const cameras=list('camera',cameraNames,changeCamera)
const garmentsBar=list('samples',chosen.map(id=>garments[id].edition||'香槟裙'),i=>{
  const id=chosen[i]
  if(id==='top_champagne')shot=6
  else if(shot===6)shot=1
  dress(id,undefined,true).catch(stop)
})
for(const [i,b] of garmentsBar.entries()){
  b.title=garments[chosen[i]].label
  b.setAttribute('aria-label',b.textContent+' '+b.title)
}
for(const g of [1,0]){
  const group=document.createElement('optgroup')
  group.label=names[g]
  for(const [id,label] of tops[g]){
    const code=garments[id].edition
    group.append(new Option((code?code+'　':'')+label,id))
  }
  rack.append(group)
}
for(const p of poses)pose.add(new Option(p.name,p.id))
function buildLook(id){
  const {gender}=garments[id]
  const c=structuredClone(presets[gender])
  selectGarment(c,0,id)
  matchGarment(c)
  c.necklace=false
  c.hair=gender?'flow_37':id==='top_cocoa'?'flow_glam':id==='top_cloud'?'long01':'rehmanpolanski_hair_bun_brown'
  return c
}
function swatches(index){
  const parent=$(index?'#dyes':'#swatches')
  const id=look.clothes[index]
  parent.replaceChildren()
  const title=document.createElement('span')
  title.textContent=index?'下装':'上衣'
  parent.append(title)
  for(const {key,name,color} of colorSlots(look,id)){
    const row=document.createElement('label')
    const picker=document.createElement('input')
    picker.type='color'
    picker.value=color
    row.append(picker,document.createTextNode(name||key))
    picker.oninput=()=>{
      if(busy)return
      dye(look,id,key,picker.value)
      for(const actor of engine.actors){
        const c=actor.config
        dye(c,id,key,picker.value)
        recolor(actor,c,index)
      }
      paint=true
    }
    parent.append(row)
  }
}
async function dress(id,hairId,force=false,keep=false){
  if(!id||(!force&&!hairId&&id===selected))return
  lock(true)
  held=false
  waiting.hidden=false
  const init=!engine
  if(!hairId&&!keep){
    selected=id
    look=buildLook(id)
    if(init&&initialLower){
      selectGarment(look,1,initialLower)
      if(look.clothes[1]===initialLower)shot=6
    }
    style.replaceChildren(...hair[look.gender].map(([id,name])=>new Option(name,id)))
    style.value=look.hair
    lower.replaceChildren(...bottoms[look.gender].map(([id,name])=>new Option(name,id)))
    lower.value=look.clothes[1]
    mass.value='0'
    $('#mass').value='0'
    rack.value=id
    pose.value=look.pose=init&&poses.some(p=>p.id===initialPose)?initialPose:'idle'
    time=2.25
    changeCamera(init&&/^[0-7]$/.test(initialShot)?Number(initialShot):shot)
    if(init&&initialYaw&&Math.abs(Number(initialYaw))<=2*Math.PI)yaw=Number(initialYaw)
  }else if(hairId)look.hair=hairId
  waiting.textContent='准备两版样衣…'
  await pause()
  finishLevel.value=0
  if(init){
    engine=await studio(canvas,[structuredClone(look),structuredClone(look)])
  }else await engine.actors[0].dress(structuredClone(look))
  finishLevel.value=2
  await engine.actors[1].dress(structuredClone(look))
  swatches(0)
  swatches(1)
  for(const [i,b] of garmentsBar.entries()){
    const active=id===chosen[i]&&(id!=='top_champagne'||look.clothes[1]==='bottom_satin')
    press(b,active)
  }
  cameras.forEach((b,i)=>press(b,i===shot))
  versionsBar.forEach((b,i)=>press(b,i===mode))
  lock(false)
  waiting.hidden=true
  sync()
}
function sync(){
  if(!engine)return
  const k=held?0:mode
  const {edition,label,gender}=garments[selected]
  const bottom=garments[look.clothes[1]]
  const note=options[k]||(shot===7?'鞋底的阴影随离地高度变化，转到侧面或切到坐姿比较。':
    shot>=4&&shot<6?'近看可检查皮肤、眉眼和耳廓，换姿势可看光影变化。':
    bottom.id==='bottom_satin'?'香槟裙采用十片缝合的缎面外裙。转动看侧缝，切换坐姿看下摆。':
    shot===6&&!bottom.closed&&bottom.yarn!=='jersey'?'试试转到侧面，看侧缝和口袋如何跟随膝盖弯曲。':
    selected==='top_campus'?'独立领片、领带结、门襟和嵌线口袋，叠加布料解算。':
    chosen.includes(selected)&&selected!=='top_champagne'?'针织成衣加入布料解算，保留姿势和体型调整。':'本款已加入布料预解算、织物烘焙和动态遮蔽。')
  $('#note').textContent=note+(k>0&&!engine.light.supported?' 当前使用轻量窗光。':'')
  $('#state').textContent=[edition||names[gender],versions[k]].join('　·　')
  canvas.setAttribute('aria-label',label+'，'+versions[k]+'。左右旋转，上下移动。')
  versionsBar.forEach((b,i)=>press(b,i===k))
  paint=true
}
function setVersion(k){
  if(!busy&&k>=0&&k<versions.length){
    held=false
    mode=k
    sync()
  }
}
function changeCamera(i){
  shot=i
  view.dataset.focus=String(i)
  zoom=1
  resetTrack(track)
  yaw=0
  if(i===1)yaw=look.gender?-.115:.186
  if(i===2){
    setTrack(track,look.pose==='sit'?.77:.856)
    yaw=-.255
    zoom=1.31
  }
  if(i===3){
    setTrack(track,look.gender?.534:.547,look.gender?-.263:-.225)
    yaw=-.165
    zoom=1.24
  }
  if(i===4)yaw=look.gender?-.26:.226
  if(i===7)yaw=look.pose==='sit'?.183:look.gender?1.18:.27
  if(i===6){
    setTrack(track,look.pose==='sit'?.48:.354)
    yaw=look.gender?.91:.48
    zoom=look.pose==='sit'?.83:1.01
  }
  cameras.forEach((b,n)=>press(b,n===i))
  if(engine&&!busy)sync()
  paint=true
}
function render(){
  const k=held?0:mode
  finishLevel.value=k<2?0:k-1
  engine.light.setMode(k===0?0:engine.light.supported?2:1)
  let camera=['full','half','face','face','face','eyes','half','feet'][shot]
  if(shot===3){
    if(look.pose!=='idle')camera='half'
  }
  if(shot===0&&zoom>1.06){
    camera='half'
    if(track.at===null)setTrack(track,.548)
  }
  engine.camera.zoom=shot===0&&camera==='half'?zoom*.494:zoom
  engine.draw(camera,yaw+(look.gender?.19:-.205),time,k===3?1:0,track)
  if(k>0&&!engine.light.supported&&!$('#note').textContent.includes('轻量窗光'))sync()
  paint=false
  canvas.dataset.version=String(k)
  canvas.dataset.sample=selected
  canvas.dataset.lower=look.clothes[1]
  canvas.dataset.mass=String(look.build)
}
function frame(ms){
  if(!document.hidden&&!busy&&!lost){
    const delta=last?Math.min((ms-last)*.001,.08):0
    if(playing)time+=delta
    if(spin)yaw+=delta*.5
    if(playing||spin||paint){
      try{render()}catch(e){stop(e)}
    }
  }
  last=ms
  requestAnimationFrame(frame)
}
function toggle(id){
  const active=id==='spin'?(spin=!spin):id==='play'?(playing=!playing):view.classList.toggle('flat')
  press($('#'+id),active)
  paint=true
}
for(const id of ['play','spin','plain'])$('#'+id).onclick=()=>toggle(id)
$('#reset').onclick=()=>{
  if(spin)toggle('spin')
  if(playing)toggle('play')
  changeCamera(1)
  time=2.25
  pose.value='idle'
  look=buildLook(selected)
  const id=selected
  selected=null
  dress(id).catch(stop)
}
pose.onchange=()=>{
  for(const a of engine.actors)a.config.pose=pose.value
  look.pose=pose.value
  time=2.25
  if(shot===2||shot===6||shot===7)changeCamera(shot)
  if(shot===3)changeCamera(1)
  paint=true
}
rack.onchange=()=>dress(rack.value).catch(stop)
function refit(){
  dress(selected,undefined,true,true).catch(stop)
}
lower.onchange=()=>{
  selectGarment(look,1,lower.value)
  changeCamera(6)
  refit()
}
mass.oninput=()=>{$('#mass').value=mass.value}
mass.onchange=()=>{
  look.build=Number(mass.value)*.01
  refit()
}
style.onchange=()=>dress(selected,style.value).catch(stop)
let drag
canvas.addEventListener('pointerdown',event=>{
  if(busy||drag)return
  canvas.setPointerCapture(event.pointerId)
  drag={id:event.pointerId,x:event.clientX,y:event.clientY,pan:event.shiftKey||event.button===2}
  if(spin)toggle('spin')
})
function move(x,y,pan){
  if(!pan)yaw+=x*.009
  const fixed=shot===0&&zoom<=1.06
  if(!fixed&&(y||pan))setTrack(track,track.level+y*track.yScale/zoom,track.slide-(pan?x:0)*track.xScale/zoom)
  paint=true
}
canvas.onpointermove=e=>{
  if(drag?.id!==e.pointerId)return
  move(e.clientX-drag.x,e.clientY-drag.y,drag.pan)
  drag.x=e.clientX
  drag.y=e.clientY
}
canvas.onlostpointercapture=()=>{drag=null}
canvas.oncontextmenu=e=>e.preventDefault()
canvas.addEventListener('wheel',e=>{
  e.preventDefault()
  e.stopPropagation()
  if(busy)return
  zoom=clamp(zoom*Math.exp(-clamp(e.deltaY*(e.deltaMode===1?16:1),-220,220)*.0017),shot===0?1:.68,shot===5?1.54:shot===0?6:3.6)
  paint=true
},{passive:false})
function release(){if(held){held=false;sync()}}
window.addEventListener('blur',release)
window.addEventListener('keyup',e=>{if(e.code==='Space')release()})
window.addEventListener('keydown',e=>{
  if(e.altKey||e.metaKey||e.ctrlKey||busy||e.target.closest('input,select,textarea,[contenteditable]'))return
  if(e.code==='Space'){
    if(e.target.matches('button:focus-visible'))return
    e.preventDefault()
    if(!held){held=true;sync()}
  }else if(/^[1-4]$/.test(e.key))setVersion(Number(e.key)-1)
  else if(e.code==='ArrowRight'||e.code==='ArrowLeft')move(e.code==='ArrowRight'?9:-9,0,e.shiftKey)
  else if(e.code==='ArrowUp'||e.code==='ArrowDown')move(0,e.code==='ArrowUp'?15:-15,false)
})
new ResizeObserver(()=>{paint=true}).observe(canvas)
canvas.addEventListener('webglcontextlost',e=>{
  e.preventDefault()
  lost=true
  waiting.textContent='显卡上下文正在恢复…'
  waiting.hidden=false
})
canvas.addEventListener('webglcontextrestored',()=>{
  lost=false
  waiting.hidden=true
  sync()
})
lock(true)
$('#room').src=file('atelier.png')
// A catalogue entry may request only known IDs. Invalid or mixed-gender
// combinations use the selected top's original styling.
const [wanted,initialLower,initialPose,initialShot,initialYaw]=location.hash.slice(1).split('/')
const entry=Array.from(rack.options).find(s=>s.value===wanted)
const start=wanted==='satin'?'top_champagne':entry?.value||chosen.find(id=>garments[id].edition===wanted)||chosen[0]
if(wanted==='satin')shot=6
dress(start).then(()=>requestAnimationFrame(frame)).catch(stop)
