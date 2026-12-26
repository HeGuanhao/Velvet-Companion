import {createElement,ShoppingBag,Coins,Check,Flower,Shirt,Sparkles,PersonStanding,BriefcaseBusiness,CalendarDays,X} from 'lucide'
import {tops} from './catalog.js'
import {names} from './looks.js'
import {createGame,jobs,products,remaining,dayKey,transact} from './game.js'

const key='velvet-day-v1'
const icon=i=>createElement(i).outerHTML
export const dailyIcon=icon(ShoppingBag)
export const game=load()
function load(){
  try{
    const g=JSON.parse(localStorage.getItem(key))
    if(Number.isInteger(g?.coins)&&Array.isArray(g.owned)&&g.designs?.length===2)return g
  }catch{}
  return createGame()
}
export const available=item=>!item.product||game.owned.includes(item.product)
export function commit(action,id,gender,notice){
  const r=transact(game,action,id,gender)
  if(r.ok){
    try{localStorage.setItem(key,JSON.stringify(r.state))}
    catch{notice('无法写入本机存档，请检查存储权限');return false}
    Object.assign(game,r.state)
  }
  notice(r.message)
  return r.ok
}
const timeLabel=seconds=>seconds>=3600?'1 小时':seconds>59?seconds/60+' 分钟':seconds+' 秒'
export function updateClock(){
  const target=document.querySelector('[data-do="claim"]')
  if(!game.shift||!target)return
  const seconds=remaining(game)
  target.disabled=seconds>0
  target.textContent=seconds?[Math.floor(seconds/3600),Math.floor(seconds%3600/60),seconds%60].map(n=>('0'+n).slice(-2)).join(':'):'领取报酬'
}
export function daily(btn){
  const done=dayKey(Date.now())===game.day
  const item=(badge,label,copy,action,style='')=>'<div class="entry"><i class="'+style+'">'+icon(badge)+'</i><div><b>'+label+'</b><small>'+copy+'</small></div>'+action+'</div>'
  const top='<div class="wallet"><span>'+icon(Coins)+'<strong>'+game.coins+'</strong> 金币</span>'+
    btn('checkin',icon(done?Check:CalendarDays)+(done?'今日已签':'签到 +80'),'',done?'disabled':'')+'</div>'
  const work=game.shift?jobs.filter(j=>j.id===game.shift.id):jobs
  const board='<h2>派去打工</h2><div class="listing">'+work.map(job=>
    item(BriefcaseBusiness,job.name,(game.shift?names[game.shift.gender]+' · ':timeLabel(job.seconds)+' · ')+'报酬 '+job.pay+' 金币',
    game.shift?btn('claim','领取报酬'):btn('job:'+job.id,'出发'))).join('')+'</div>'
  const shop='<h2>绮遇商城</h2><div class="listing">'+products.map((p,i)=>{
    const bought=game.owned.includes(p.id)
    return item([Shirt,Flower,Sparkles,PersonStanding][i],p.name,p.kind+(bought?' · 已拥有':' · 男女通用'),
      bought?btn('wear:'+p.id,'使用'):btn('buy:'+p.id,icon(Coins)+p.price,'花 '+p.price+' 金币购买'+p.name),p.id)
  }).join('')+'</div>'
  return top+board+shop+'<p class="note">打工期间可以继续换装。进度保存在本机，关闭游戏也会计时。</p>'
}
export const patterns=()=>['纯色','条纹','波点','格纹','星光','蔷薇'].map((name,i)=>({name,i})).filter(q=>q.i<4||game.owned.includes(products[q.i-4].id))
export function atelier(btn,gender){
  return '<h2>我的设计</h2>'+btn('collect','收藏当前上衣')+'<div class="listing">'+game.designs[gender].map((d,i)=>{
    const name=tops[gender].find(q=>q[0]===d.top)?.[1]||'上衣'
    const shade=/^#[0-9a-f]{6}$/i.test(d.topColor)?d.topColor:'#888888'
    return '<div class="entry"><i style="background:'+shade+';color:white">'+icon(Shirt)+'</i><div><b>'+name+'</b><small>'+patterns().find(p=>p.i===d.pattern)?.name+' · '+shade.toUpperCase()+'</small></div>'+btn('apply:'+i,'穿上')+btn('forget:'+i,icon(X),'移除这件收藏')+'</div>'
  }).join('')+'</div>'
}
