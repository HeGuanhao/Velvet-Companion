import {accessorySlots,validAccessory,ornaments,validOrnament} from './accessories.js'
import {presets} from './looks.js'
import {eyePalette,sliders,bodyMinimum} from './catalog.js'
import {poses} from './poses.js'
import {createGame,transact,restoreGame,canPattern} from './game.js'
import {findPiece,pending} from './wardrobe.js'
import {paint,cleanDyes} from './dyes.js'
import {brows,browMax,beards,complexions,styleFields,validStyle} from './vanity.js'

const range=(n,lo,hi)=>Math.min(hi,Math.max(lo,n))
const bounds=new Map(sliders.flatMap(([,entries])=>entries.map(([key,,percent=80])=>[key,percent/100])))
export const rotationLimit=1.35
const turn=a=>Number.isFinite(a)?range(a,-rotationLimit,rotationLimit):0
export function normalizeLook(data,i){
  const c=structuredClone(presets[i])
  if(!data||data.gender!==i)return c
  // Pre-mix versions used one uniform colour. Keep the user's original shade.
  if(!Number.isFinite(data.hairMix))c.hairMix=0
  // Legacy eye makeup had a single (upper) pigment. Do not add another
  // layer on upgrade, especially to a saved bare-face look.
  if(data.lowerShadowAmount==null)c.lowerShadowAmount=0
  if(data.detail?.jawLine==null)c.detail.jawLine=0
  for(const [key,value] of Object.entries(c)){
    if(typeof value==='number'&&Number.isFinite(data[key])&&key!=='gender')
      c[key]=key==='hairMode'?range(Math.round(data[key]),0,2):range(data[key],bodyMinimum[key]??0,key==='eyebrowDensity'?browMax:1)
    if(typeof value==='string'&&value.startsWith('#')&&typeof data[key]==='string')
      c[key]=paint(data[key],value)
  }
  if(eyePalette.some(([k])=>k===data.eyes))c.eyes=data.eyes
  if(complexions.some(([k])=>k===data.complexion))c.complexion=data.complexion
  // A clean-shaven player from a release without beards stays clean-shaven.
  if(i===1)c.beard=beards.some(([k])=>k===data.beard)?data.beard:'none'
  if(brows.some(([k])=>k===data.eyebrows))c.eyebrows=data.eyebrows
  for(const {id} of accessorySlots)if(validAccessory(id,data[id]))c[id]=data[id]
  for(const {id,field} of ornaments){
    if(typeof data[id]==='boolean')c[id]=data[id]
    if(validOrnament(field,data[field]))c[field]=data[field]
  }
  for(const field of styleFields)
    if(validStyle(field,data[field])&&data[field]!=='classic')c[field]=data[field]
  if(poses.some(p=>p.id===data.pose))c.pose=data.pose
  if(Number.isInteger(data.pattern)&&data.pattern>=0&&data.pattern<6)c.pattern=data.pattern
  for(const k of new Set([...Object.keys(c.detail),...bounds.keys()])){
    const v=data.detail?.[k],cap=bounds.get(k)??1
    if(Number.isFinite(v))c.detail[k]=range(v,-cap,cap)
  }
  if(findPiece(i,1,data.hair))c.hair=data.hair
  c.clothes=c.clothes.map((k,n)=>findPiece(i,n+2,data.clothes?.[n])?.key||k)
  if(data.dyes)c.dyes=cleanDyes(data.dyes,i)
  return c
}
export function restoreProfile(data){
  const looks=presets.map((_,i)=>normalizeLook(data?.looks?.[i],i))
  const game=restoreGame(data?.game,looks)
  for(const c of looks){
    const defaults=presets[c.gender]
    for(const q of pending(game,c)){
      if(q.tab===1)c.hair=defaults.hair
      else c.clothes[q.tab-2]=defaults.clothes[q.tab-2]
    }
    if(!canPattern(game,c.pattern??0))c.pattern=0
    const pose=poses.find(p=>p.id===c.pose)
    if(pose?.product&&!game.owned.includes(pose.product))c.pose=defaults.pose
  }
  return {looks,game,companion:[0,1].includes(data?.companion)?data.companion:-1,
    turns:[turn(data?.turns?.[0]),turn(data?.turns?.[1])]}
}
export const game=createGame()
export const profile={game,looks:structuredClone(presets),companion:-1,turns:[0,0]}
const storage={looks:'velvet-looks-v1',game:'velvet-day-v1',companion:'velvet-companion',turns:'velvet-view-v1'}
function localData(){
  const data={}
  for(const [key,field] of Object.entries(storage)){
    try{data[key]=JSON.parse(localStorage.getItem(field))}catch{}
  }
  return data
}
// The native app imports legacy WebView data once. After first launch the
// host is the authority for time, costs, ownership and the protected file.
const host=globalThis.window?.chrome?.webview
let serial=0,revision=0,locked=false
export let readOnly=false
function request(action,id,gender){
  return new Promise((resolve,reject)=>{
    const request=++serial
    const clear=()=>{clearTimeout(timer);host.removeEventListener('message',onMessage)}
    const onMessage=({data})=>{
      if(data?.request!==request)return
      clear()
      revision=data.revision
      resolve(data)
    }
    const timer=setTimeout(()=>{clear();reject(Error('未收到本机存档服务的响应'))},12000)
    host.addEventListener('message',onMessage)
    try{host.postMessage('profile:'+JSON.stringify({request,revision,action,id,gender}))}
    catch(e){clear();reject(e)}
  })
}
function adopt(data){
  const restored=restoreProfile(data)
  Object.assign(game,restored.game)
  Object.assign(profile,restored,{game})
}
export async function openProfile(){
  const legacy=localData()
  if(host){
    try{
      const result=await request('open',restoreProfile(legacy),0)
      if(!result.ok)throw Error(result.message)
      adopt(result.profile)
      return result.message||''
    }catch(e){
      readOnly=true
      return e.message+'。已进入只读预览，原存档未覆盖。'
    }
  }
  adopt(legacy)
  try{localStorage.setItem(storage.game,JSON.stringify(game))}
  catch{return '本机存储不可用，改动仅在预览期间保留'}
  return ''
}
function browserAction(action,id,gender){
  const write=(field,val)=>localStorage.setItem(storage[field],JSON.stringify(val))
  if(action==='save'){
    const c=normalizeLook(id.look,gender)
    if(pending(game,c).length||!canPattern(game,c.pattern??0))return {ok:false,message:'请先解锁试穿的款式'}
    const looks=structuredClone(profile.looks)
    looks[gender]=c
    write('looks',looks)
    profile.looks=looks
    return {ok:true}
  }
  if(action==='turn'){
    const turns=[...profile.turns]
    turns[gender]=turn(id)
    write('turns',turns)
    profile.turns=turns
    return {ok:true}
  }
  const result=transact(game,action,id,gender)
  if(result.ok){
    write('game',result.state)
    Object.assign(game,result.state)
  }
  return result
}
export async function commit(action,id,gender,notice){
  if(readOnly){notice('当前为只读预览，原存档未覆盖');return false}
  if(locked){notice('正在保存，请稍候');return false}
  locked=true
  try{
    const r=host?await request(action,id,gender):browserAction(action,id,gender)
    if(r.profile)adopt(r.profile)
    if(r.message)notice(r.message)
    return !!r.ok
  }catch{
    notice('无法写入本机存档，请检查磁盘空间和权限')
    return false
  }finally{locked=false}
}
