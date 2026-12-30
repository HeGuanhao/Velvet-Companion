import {wardrobe,owns,totalPrice} from './wardrobe.js'
import {accessoryGroups,jewelryThumb} from './accessories.js'
import {garments} from './garments.js'
import {selectGarment} from './dyes.js'
import {accents,applyAccent,wearsAccent} from './beautyEdit.js'
import {products} from './game.js'

const accessoryKinds={eyewear:'眼镜',handbag:'包袋',watch:'腕表',necklace:'项链',earrings:'耳饰'}
const pieceKinds=['','发型','上衣','下装','鞋履']
const changes=['','hair','shirt','trousers','shoe']
const views=['','hair','half','full','feet']
export const shopKinds=['套装','上衣','下装','发型','鞋履',...Object.values(accessoryKinds),'眼影','腮红','动作','体型']
export const sales=['新品','全店','已拥有','待解锁']
const setLabels={M04:'格衫叠穿'}
function stock(gender){
  const items=wardrobe[gender].flat()
  const rack=items.map(piece=>{
    const {tab,key,label,tags}=piece,edition=garments[key]?.edition
    return {id:piece.code,kind:pieceKinds[tab],edition,label,items:[piece],view:views[tab],change:changes[tab],
      art:tab===1?'hair-'+gender+'-'+key:key,terms:tags}
  })
  // An ensemble is an editing shortcut, never a second ownership key.
  // Each of its paid components is the same object used by the wardrobe.
  const sets=wardrobe[gender][2].flatMap(upper=>{
    const {edition,match,shoe}=garments[upper.key]
    if(!edition)return []
    const bottom=wardrobe[gender][3].find(q=>q.key===match[0])
    const footwear=wardrobe[gender][4].find(q=>q.key===shoe)
    if(!bottom||!footwear||garments[bottom.key].edition!==edition)throw Error('Incomplete outfit '+edition)
    return [{id:edition,kind:'套装',label:setLabels[edition]||upper.label,edition,items:[upper,bottom,footwear],
      terms:[upper.label,bottom.label,footwear.label,...upper.tags,...bottom.tags],
      view:'full',change:'shirt',art:'look-'+edition}]
  })
  const props=accessoryGroups.flatMap(slot=>slot.items.map(([key,first,second,edition])=>({
    id:edition||slot.id+'-'+key,kind:accessoryKinds[slot.id],edition,
    label:slot.field&&gender?second:first,terms:slot.field?['配饰']:['配饰',second],
    view:({eyewear:'face',handbag:'full',earrings:'face'})[slot.id]||'half',change:slot.id,
    art:slot.field?jewelryThumb(gender,slot.id,key):key,slot,key
  })))
  const face=accents.map(accent=>({
    id:accent.code,kind:accent.part==='eyes'?'眼影':'腮红',edition:accent.code,accent,
    label:accent.label,terms:['妆容',accent.note,accent.part==='eyes'?'下眼影':'面颊'],
    view:accent.part==='eyes'?'eyes':'face',art:'color-'+gender+'-'+accent.code
  }))
  const limited=products.map(p=>({
    id:p.id,label:p.name,kind:p.outfits?'套装':p.pose?'动作':'体型',product:p,
    art:p.outfits?'set-'+gender+'-'+p.id:null,terms:[p.kind,'限定','男女通用']
  }))
  const cards=[...sets,...props,...face,...rack,...limited]
  // Keep the album order. All 15 selections for this character precede
  // their individual separates when opening the new arrivals rack.
  return cards.sort((a,b)=>Number(!!b.edition)-Number(!!a.edition))
}
export const boutique=[stock(0),stock(1)]
export const shopEntry=(gender,id)=>boutique[gender]?.find(q=>q.id===id)
export const duePieces=(game,item)=>(item.items||[]).filter(q=>!owns(game,q))
export function priceOf(game,item){
  if(item.product)return game.owned.includes(item.id)?0:item.product.price
  return totalPrice(duePieces(game,item))
}
export const isFree=item=>!item.product&&!item.items?.some(q=>q.price)
export function inUse(look,item){
  if(item.accent)return wearsAccent(look,item.accent)
  if(item.slot){
    const {field,id}=item.slot
    return field?look[id]!==false&&(look[field]||'signature')===item.key:look[id]===item.key
  }
  return !!item.items?.every(q=>q.tab===1?look.hair===q.key:look.clothes[q.tab-2]===q.key)
}
export function shopLook(look,item){
  if(!item||item.product||shopEntry(look.gender,item.id)!==item)return null
  const next=structuredClone(look)
  if(item.accent)return applyAccent(next,item.id)
  if(item.slot){
    const {id,field}=item.slot
    if(field)next[id]=true
    next[field||id]=item.key
  }
  for(const q of item.items||[]){
    if(q.tab===1)next.hair=q.key
    else if(q.tab===4)next.clothes[2]=q.key
    else{
      selectGarment(next,q.tab-2,q.key)
      // Do not overprint a previously previewed limited pattern on a new
      // jacket. Existing colours recorded by selectGarment are retained.
      if(q.tab===2&&item.edition)next.pattern=0
    }
  }
  return next
}

export const newShop=()=>({category:'',range:'新品',query:'',page:0})
const normalized=s=>s.normalize('NFKC').toLowerCase().replace(/[\s·_-]/g,'')
export function shopPage(game,gender,filter={}){
  const category=shopKinds.includes(filter.category)?filter.category:''
  const range=sales.includes(filter.range)?filter.range:'新品'
  const query=normalized(typeof filter.query==='string'?filter.query.slice(0,48):'')
  const eligible=(boutique[gender]||[]).filter(item=>{
    if(range==='新品'&&!item.edition)return false
    if(range==='已拥有'&&priceOf(game,item)>0)return false
    if(range==='待解锁'&&!priceOf(game,item))return false
    return !query||[item.edition,item.kind,item.label,...item.terms].some(t=>t&&normalized(t).includes(query))
  })
  const matches=eligible.filter(q=>!category||q.kind===category)
  const count=matches.length,size=6,pages=Math.max(1,Math.ceil(count/size))
  const page=Number.isInteger(filter.page)?Math.min(pages-1,Math.max(0,filter.page)):0
  return {category,range,count,page,pages,shown:matches.slice(page*size,page*size+size),
    kinds:shopKinds.filter(key=>key===category||eligible.some(q=>q.kind===key))}
}
