import {wardrobe,filterItems,owns} from './wardrobe.js'
import {uniforms} from './work.js'
import {products} from './game.js'

export const allTab=9
export const sectionTitles=['','发型','上衣','下装','鞋履','配饰','体型','动作','日常','全部穿搭']
export function stockPage(game,gender,tab,state={}){
  const all=tab===allTab
  let items,matches,tags,selected
  if(all){
    const outfits=products.filter(item=>item.outfits).map(item=>({
      tab:8,key:item.id,label:item.name,price:item.price,code:item.id,product:item.id,category:'套装'
    }))
    const pieces=wardrobe[gender].slice(2,5).flat().map(q=>({...q,category:sectionTitles[q.tab]}))
    const work=Object.entries(uniforms).map(([role,spec])=>({
      tab:8,key:role,work:role,label:spec.name,category:'工作服'
    }))
    items=[...pieces,...outfits,...work]
    tags=['上衣','下装','鞋履','套装','工作服']
    selected=tags.includes(state.tag)?state.tag:''
    matches=items.filter(q=>(!selected||selected===q.category)&&(!state.owned||!q.work&&owns(game,q)))
  }else{
    ;({items,matches,tags,selected}=filterItems(game,gender,tab,state.tag,state.owned))
  }
  const size=tab===1?8:9,total=matches.length,pages=Math.max(1,Math.ceil(total/size))
  const page=Math.min(pages-1,Number.isSafeInteger(state.page)?Math.max(0,state.page):0)
  return {count:items.length,total,tags,selected,page,pages,
    shown:matches.slice(page*size,(page+1)*size)}
}
export function changeFilter(previous,key){
  if(key==='owned')return {...previous,page:0,owned:!previous.owned}
  return {page:0,tag:key,owned:!!key&&!!previous.owned}
}
