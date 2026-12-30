import {createElement,ShoppingBag,Coins,Check,Flower,Shirt,Sparkles,PersonStanding,BriefcaseBusiness,CalendarDays,Eye,X} from 'lucide'
import {tops} from './catalog.js'
import {names} from './looks.js'
import {uniforms} from './work.js'
import {jobs,products,remaining,dayKey,petReward,petProgress} from './game.js'
import {game} from './profile.js'

const icon=i=>createElement(i).outerHTML
export const dailyIcon=icon(ShoppingBag)
export const available=item=>!item.product||game.owned.includes(item.product)
const timeLabel=seconds=>seconds>=3600?'1 小时':seconds>59?seconds/60+' 分钟':seconds+' 秒'
function updatePetLine(){
  const row=document.getElementById('petProgress')
  if(!row)return
  const {count,wait,full,early}=petProgress(game)
  const state=early?'请核对本机日期和时间':full?'今日已领满':wait?'再等 '+wait+' 秒':'点桌宠 +1 金币'
  const total='桌宠互动　'+count+' / '+petReward.limit
  if(row.firstChild.textContent!==total)row.firstChild.textContent=total
  if(row.lastChild.textContent!==state)row.lastChild.textContent=state
}
export function updateClock(){
  updatePetLine()
  const target=document.querySelector('[data-do="claim"]')
  if(!game.shift||!target)return
  const seconds=remaining(game)
  target.disabled=seconds>0
  target.textContent=seconds?[Math.floor(seconds/3600),Math.floor(seconds%3600/60),seconds%60].map(n=>('0'+n).slice(-2)).join(':'):'领取报酬'
}
export function daily(btn,preview){
  const done=dayKey(Date.now())===game.day
  const item=(badge,label,copy,action,style='')=>'<div class="entry"><i class="'+style+'">'+icon(badge)+'</i><div><b>'+label+'</b><small>'+copy+'</small></div>'+action+'</div>'
  const progress=window.chrome?.webview?'<div id="petProgress" title="点击桌宠触发互动可获 1 枚金币，间隔 '+petReward.seconds+' 秒。两位搭档每天合计上限 '+petReward.limit+' 枚。"><b></b><small></small></div>':''
  const top='<div class="wallet"><span>'+icon(Coins)+'<strong>'+game.coins+'</strong> 金币</span>'+
    btn('checkin',icon(done?Check:CalendarDays)+(done?'今日已签':'签到 +80'),'',done?'disabled':'')+progress+'</div>'
  const work=game.shift?jobs.filter(j=>j.id===game.shift.id):jobs
  const outfit='<div class="sub workwear" role="group" aria-label="打工穿搭">'+
    btn('workwear:uniform',icon(BriefcaseBusiness)+'工作服','穿借用的工作服','aria-pressed="'+(game.workwear!=='own')+'"')+
    btn('workwear:own',icon(Shirt)+'我的穿搭','穿自己搭配的衣服打工','aria-pressed="'+(game.workwear==='own')+'"')+'</div>'
  const board='<h2>派去打工</h2>'+outfit+'<div class="listing shop work">'+work.map(job=>
    item(BriefcaseBusiness,job.name,(game.shift?names[game.shift.gender]+' · ':timeLabel(job.seconds)+' · ')+'报酬 '+job.pay+' 金币',
    btn('uniform:'+job.id,icon(Eye)+(preview?.id===job.id?'预览中':'预览'),'预览'+job.name+'穿搭与动作',
      'aria-pressed="'+(preview?.id===job.id)+'"')+
    (game.shift?btn('claim','领取报酬'):btn('job:'+job.id,'出发','派去'+job.name+'打工')))).join('')+'</div>'
  const shop='<h2 class="daily-shop">限定系列'+btn('store:shop','逛全部商品 ›')+'</h2><div class="listing shop">'+products.map((p,i)=>{
    const bought=game.owned.includes(p.id),selected=p===preview
    const tryOn=btn('preview:'+p.id,icon(Eye)+(selected?'预览中':'预览'),(selected?'退出预览':'预览')+p.name,'aria-pressed="'+selected+'"')
    return item([Shirt,Flower,Sparkles,PersonStanding][i],p.name,p.kind+(bought?' · 已拥有':' · 男女通用'),
      tryOn+(bought?btn('wear:'+p.id,'使用','使用'+p.name):btn('buy:'+p.id,icon(Coins)+p.price,'花 '+p.price+' 金币购买'+p.name)),p.id)
  }).join('')+'</div>'
  return top+board+shop+'<p class="note">预览免费，退出后恢复原造型。出发后可继续试衣，关闭游戏也会计时。'+(window.chrome?.webview?'点「放到桌面」可看搭档上班。':'')+'</p>'
}
export function previewBar(item,btn){
  if(item.work)return '<b><small>'+item.name+' · 预览</small>'+(game.workwear==='own'?'我的穿搭':uniforms[item.id].name)+'</b>'+
    btn(game.workwear==='own'?'workwear:uniform':'workwear:own',game.workwear==='own'?'换工作服':'穿自己的')+
    btn('stopPreview','退出预览')+
    (game.shift?'':btn('job:'+item.id,'出发'))
  const owned=game.owned.includes(item.id)
  return '<b><small>预览中</small>'+item.name+'</b>'+btn('stopPreview','退出预览')+
    (owned?btn('wear:'+item.id,'使用'):btn('buy:'+item.id,'购买 · '+item.price))
}
export const patterns=()=>['纯色','条纹','波点','格纹','星光','蔷薇'].map((name,i)=>({name,i})).filter(q=>q.i<4||game.owned.includes(products[q.i-4].id))
export function atelier(btn,gender){
  return '<h2>我的设计</h2>'+btn('collect','收藏当前上衣')+'<div class="listing">'+game.designs[gender].map((d,i)=>{
    const name=tops[gender].find(q=>q[0]===d.top)?.[1]||'上衣'
    const shade=/^#[0-9a-f]{6}$/i.test(d.topColor)?d.topColor:'#888888'
    return '<div class="entry"><i style="background:'+shade+';color:white">'+icon(Shirt)+'</i><div><b>'+name+'</b><small>'+patterns().find(p=>p.i===d.pattern)?.name+' · '+shade.toUpperCase()+'</small></div>'+btn('apply:'+i,'穿上')+btn('forget:'+i,icon(X),'移除这件收藏')+'</div>'
  }).join('')+'</div>'
}
