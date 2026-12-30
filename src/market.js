import {createElement,Coins,Search,ShoppingBag,CalendarDays,ChevronLeft,ChevronRight,Sparkles,PersonStanding,X,Check} from 'lucide'
import {names} from './looks.js'
import {file} from './assets.js'
import {shopPage,sales,isFree,priceOf,inUse,duePieces} from './boutique.js'

const icon=s=>createElement(s).outerHTML
const pressed=b=>'aria-pressed="'+!!b+'"'

export function storeSwitch(open,btn){
  return '<div class="sub shop-switch" role="group" aria-label="日常与商城">'+
    btn('store:daily',icon(CalendarDays)+'日常任务','签到和打工',pressed(!open))+
    btn('store:shop',icon(ShoppingBag)+'绮遇商城<em>上新</em>','逛商城，试穿新品',pressed(open))+'</div>'
}
export function shopPanel(game,look,preview,state,btn){
  return '<section class="market" aria-label="绮遇商城">'+
    '<div class="market-line"><label>'+icon(Search)+
    '<input id="market-search" type="search" autocomplete="off" maxlength="48" placeholder="搜款名、编号或风格" aria-label="搜索商城"></label>'+
    btn('store:daily',icon(Coins)+'<b>'+game.coins+'</b>','返回日常赚金币')+'</div>'+
    '<div id="market-results">'+marketResults(game,look,preview,state,btn)+'</div></section>'
}
export function marketResults(game,look,preview,state,btn){
  const {shown,range,kinds,page,pages,count,category}=shopPage(game,look.gender,state)
  const byRange=sales.map(key=>btn('marketRange:'+key,key,'',pressed(range===key))).join('')
  const cats=['',...kinds].map(key=>btn('marketKind:'+key,key||'全部','',pressed(category===key))).join('')
  const cards=shown.map(q=>{
    const price=priceOf(game,q),selected=preview?.id===q.id
    const cost=price?icon(Coins)+price:isFree(q)?'免费':'已拥有'
    const pic=q.art?'<img src="'+file('thumbs/'+q.art+'.webp')+'" alt="">':
      '<span class="show-symbol">'+icon(q.product.pose?Sparkles:PersonStanding)+'</span>'
    const state=selected?'预览中':inUse(look,q)?'使用中':''
    const stamp=q.edition||q.kind
    const act=(q.product?'preview:':'tryShop:')+q.id
    const label=(q.edition?q.edition+' · ':'')+q.label+' · '+q.kind
    return btn(act,'<span class="market-art">'+pic+'<b>'+stamp+'</b>'+
      (state?'<em>'+state+'</em>':'')+'</span><strong>'+q.label+'</strong>'+
      '<small><span>'+q.kind+'</span><span>'+cost+'</span></small>',
      (selected?'退出预览':'预览')+label+(price?'，解锁 '+price+' 金币':isFree(q)?'，免费':'，已拥有'),
      pressed(selected)+' data-art="'+(q.art||'')+'"')
  }).join('')
  const other=1-look.gender
  const suggestion=!count&&state.query.trim()&&shopPage(game,other,{...state,range:'全店',category:''}).count>0
  const pager=btn('marketPage:'+(page-1),icon(ChevronLeft),'上一页',page===0?'disabled':'')+
    '<span>'+(page+1)+' / '+pages+'</span>'+
    btn('marketPage:'+(page+1),icon(ChevronRight),'下一页',page===pages-1?'disabled':'')
  return '<div class="market-ranges" role="group" aria-label="商品范围">'+byRange+'</div>'+
    '<div class="filters market-kinds" role="group" aria-label="商品分类">'+cats+'</div>'+
    '<div class="market-count" aria-live="polite"><strong>'+count+' 款</strong>'+
    btn('marketClear',icon(X)+'清空筛选','清除关键词和筛选，查看全店')+
    (pages>1?pager:'')+'</div>'+
    (cards?'<div class="market-grid">'+cards+'</div>':
      '<div class="empty">没有符合条件的商品'+
      (suggestion?btn('marketOther','去'+names[other]+'的商城看匹配款'):'')+btn('marketClear','查看全店')+'</div>')+
    '<p class="note">点卡片预览。首尔套装可拆买，已购单品自动抵扣，衣服换色免费。</p>'
}
export function shopBar(game,item,btn){
  const due=duePieces(game,item),price=priceOf(game,item)
  const details=item.items?.length>1?item.items.slice(0,2).map(q=>q.label).join(' ＋ '):item.label
  return '<b><small>'+(item.edition||item.kind)+' · 预览</small>'+details+'</b>'+
    btn('stopPreview','退出预览')+
    btn('takeShop:'+item.id,price?'试穿':icon(Check)+'使用',price?'保留试穿，稍后一起解锁':'使用这项搭配')+
    (price?btn('unlockShop:'+item.id,'解锁 · '+price,'仅结算当前预览的 '+due.length+' 款'):'')
}
