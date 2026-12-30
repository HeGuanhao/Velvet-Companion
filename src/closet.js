import {Coins,createElement,LockKeyhole,Check,ShoppingBag} from 'lucide'
import {file} from './assets.js'
import {stockPage,allTab,sectionTitles as titles,changeFilter} from './pages.js'
import {accessoryGroups,jewelryThumb} from './accessories.js'
import {owns,findPiece,pending,totalPrice} from './wardrobe.js'
import {selectGarment} from './dyes.js'
import {game} from './profile.js'
import {garments} from './garments.js'
import {inUse} from './boutique.js'

const icon=g=>createElement(g).outerHTML
const coins=icon(Coins)
const filters=[{},{}]
export function filterBy(gender,tab,tag){
  filters[gender][tab]=changeFilter(filters[gender][tab]||{},tag)
}
export function turnPage(gender,tab,page){
  const state=filters[gender][tab]??={}
  state.page=stockPage(game,gender,tab,{...state,page}).page
}
function pager(page,pages,btn,chosen){
  if(pages<2)return ''
  const middle=Array.from({length:pages},(_,i)=>btn('page:'+i,i+1,'第 '+(i+1)+' 页',
    chosen(i===page)+(i===page?' aria-current="page"':''))).join('')
  return '<div class="page-bar" role="group" aria-label="衣橱翻页">'+
    btn('page:'+(page-1),'上一页','上一页',!page?'disabled':'')+middle+
    btn('page:'+(page+1),'下一页','下一页',page+1===pages?'disabled':'')+'</div>'
}
export function wearPanel(c,group,{btn,chosen,tick}){
  const tabs=[{id:'all',name:'全部'},...accessoryGroups].map(({id,name})=>
    btn('adorn:'+id,name,'',chosen(group===id))).join('')
  const sections=accessoryGroups.filter(({id})=>group==='all'||group===id).map(({id,field,name,items})=>{
    const worn=field?c[id]!==false&&(c[field]||'signature'):c[id]
    const remove=field?'jewel:'+id:'accessory:'+id+':none'
    const cards=items.map(([key,first,second,edition])=>{
      const title=field&&c.gender?second:first
      const fileKey=field?jewelryThumb(c.gender,id,key):key
      const action=field?'ornament:'+field+':'+key:'accessory:'+id+':'+key
      return btn(action,'<img src="'+file('thumbs/'+fileKey+'.webp')+'" alt="">'+
        (edition?'<b class="card-tag">'+edition+'</b>':'')+'<span>'+title+'</span>'+
        (worn===key?tick:''),title+(field?'':' · '+second),chosen(worn===key))
    }).join('')
    return '<section class="adornments"><h2>'+name+'<small>'+items.length+' 款</small>'+
      (worn?btn(remove,'摘下','摘下'+name):'<small>未佩戴</small>')+'</h2>'+
      '<div class="items">'+cards+'</div></section>'
  })
  return '<div class="adorn-tabs"><div class="sub" role="group" aria-label="配饰分类">'+tabs+'</div></div>'+sections.join('')
}
function pairing(c,btn){
  const pair=garments[c.clothes[0]]?.match
  if(!pair)return ''
  const [id,color]=pair
  const lower=findPiece(c.gender,3,id)
  const selected=c.clothes[1]===id&&c.bottomColor===color
  const cost=owns(game,lower)?'已拥有':'试穿免费 · 解锁 '+lower.price+' 金币'
  return '<div class="pairing"><img src="'+file('thumbs/'+id+'.webp')+'" alt="">'+
    '<div><strong><i style="background:'+color+'"></i>'+lower.label+'</strong><small>'+cost+'</small></div>'+
    btn('match',selected?icon(Check)+'已搭配':'按图搭配',selected?'已搭配推荐下装':'试穿推荐下装及配色，可撤销',selected?'disabled':'')+'</div>'
}
export function closet(c,tab,{btn,chosen,tick}){
  const gender=c.gender
  const f=filters[gender][tab]||{}
  const {shown,tags,count,total,page,pages,selected}=stockPage(game,gender,tab,f)
  const filtersBar=tags.length?'<div class="filters" role="group" aria-label="'+titles[tab]+'筛选">'+
    ['',...tags].map(t=>btn('filter:'+t,t||'全部','',chosen(selected===t&&!!(t||!f.owned)))).join('')+'</div>':''
  const cards=shown.map(q=>{
    const {index,key,label,price,category,product,work,ensemble}=q,unlocked=owns(game,q)
    const thumb=ensemble?.art||(product||work?'set-'+gender+'-':tab===1?'hair-'+gender+'-':'')+key
    const src=file('thumbs/'+thumb+'.webp')
    const art='<img alt="" src="'+src+'">'
    const cost=work?'工作预览':unlocked?(price||ensemble?icon(Check)+'已拥有':'基础款'):coins+price
    const current=ensemble?inUse(c,ensemble):work||product?false:key===(tab===1?c.hair:c.clothes[q.tab-2])
    const action=ensemble?'tryShop:'+key:work?'uniform:'+work:product?'preview:'+product:tab===allTab?'piece:'+q.tab+':'+index:'item:'+index
    return btn(action,art+(category?'<b class="card-tag">'+(ensemble?key+' '+category:category)+'</b>':'')+'<span>'+label+'</span>'+
      (tags.length?'<small class="'+(unlocked?'mine':'cost')+'">'+cost+'</small>':'')+(current?tick:''),
      (ensemble?key+' · ':'')+label+(work?'，工作服预览':unlocked?'':'，试穿，解锁需 '+price+' 金币'),chosen(current)+' data-key="'+key+'"')
  }).join('')
  const compact=tab===2&&shown.length===4&&shown.every(q=>q.label.length<=6)
  return '<div class="stock"><h2>'+titles[tab]+' <small>'+total+'/'+count+'</small></h2>'+
    (tab===allTab?btn('store:shop',icon(ShoppingBag)+'商城','查看商城新品'):'')+
    (tags.length?btn('filter:owned','<i>'+icon(Check)+'</i>已拥有','仅显示已拥有的款式',chosen(f.owned))+
    btn('daily',coins+game.coins,'查看金币和任务'):'')+'</div>'+filtersBar+
    pager(page,pages,btn,chosen)+
    (cards?'<div class="items pieces'+(compact?' compact':'')+'">'+cards+'</div>':
      '<div class="empty">还没有符合条件的款式'+btn('filter:','查看全部款式')+'</div>')+(tab===2?pairing(c,btn):'')
}
export function trialBar(c,btn){
  const list=pending(game,c)
  const bar=document.getElementById('trialbar')
  bar.hidden=!list.length
  const state=list.map(q=>q.code).join('|')
  if(bar.dataset.items===state)return
  bar.dataset.items=state
  bar.innerHTML=list.length?'<b>试穿 '+list.length+' 款</b>'+btn('endTrial','取消试穿')+
    btn('checkout',icon(ShoppingBag)+'解锁 · '+totalPrice(list),'查看试穿清单'):''
}
// Only affected slots roll back. Changing a brow, shoe or a colour while
// trying a coat must never undo unrelated edits on cancel.
export function cancelTrial(look,previous,saved){
  for(const item of pending(game,look)){
    const key=c=>item.tab===1?c.hair:c.clothes[item.tab-2]
    const last=[...previous].reverse().concat(saved).find(c=>owns(game,findPiece(look.gender,item.tab,key(c))))
    if(!last)continue
    if(item.tab===1)look.hair=key(last)
    else selectGarment(look,item.tab-2,key(last))
  }
}
export function checkout(items,next=''){
  const el=document.getElementById('checkout')
  if(!items.length||el.open)return Promise.resolve(null)
  const single=items.length===1,product=items[0].kind
  const rows=items.map((q,i)=>'<label>'+
    (single?icon(LockKeyhole):'<input type="checkbox" value="'+i+'" checked>')+
    '<span>'+(q.kind||titles[q.tab])+'</span><strong>'+(q.label||q.name)+'</strong><em>'+coins+q.price+'</em></label>').join('')
  el.innerHTML='<form method="dialog"><h2 id="bill-title">'+(product?'确认购买':'试穿清单')+'</h2><p>'+
    (product?'解锁后，两位角色都能使用。':'勾选想保留的款式，解锁后可免费换色。')+
    '</p><div class="bill">'+rows+'</div><div class="subtotal" aria-live="polite"></div>'+
    '<div class="pay"><button value="cancel" autofocus>取消</button><button class="purchase" value="buy"></button></div></form>'
  const selected=()=>single?items:Array.from(el.querySelectorAll('input:checked'),node=>items[+node.value])
  const adjust=()=>{
    const list=selected(),sum=totalPrice(list),left=game.coins-sum
    el.querySelector('.subtotal').innerHTML='余额 '+game.coins+' 金币<span>'+(left<0?'还差 '+(-left)+' 金币':'支付后剩余 '+left+' 金币')+'</span>'
    const pay=el.querySelector('.purchase')
    pay.value=left<0?'earn':'buy'
    pay.textContent=left<0?'去赚金币':!list.length?'请选择款式':'支付 '+sum+' 金币'+(next&&list.length===items.length?'并'+next:'')
    pay.disabled=!list.length
  }
  adjust()
  el.onchange=adjust
  el.returnValue='cancel'
  return new Promise(resolve=>{
    el.onclose=()=>resolve(el.returnValue==='buy'?selected():el.returnValue==='earn'?'earn':null)
    el.showModal()
  })
}
