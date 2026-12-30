import {hair,tops,bottoms,shoes} from './catalog.js'
import {garments} from './garments.js'
import {presets} from './looks.js'

// Stable SKU instead of its position in a filtered view. Legacy ponytail01
// has different geometry for the two characters. Shoes are shared.
const hairGroups=[
  {long01:['长发','直发'],flow_glam:['长发','卷发'],flow_tail:['长发','扎发'],
    flow_lob:['中短发','卷发'],ponytail01:['长发','扎发'],flow_half:['长发','卷发','扎发'],
    toigo_inverted_bob_with_bangs:['中短发','刘海'],rehmanpolanski_hair_bun_brown:['扎发'],
    culturalibre_hair_01:['长发','直发'],bob02:['中短发','刘海']},
  {short04:['短发','微卷'],flow_mid:['中分','微卷'],flow_crop:['短发','刘海'],flow_37:['侧分','刘海'],
    flow_back:['背头'],culturalibre_hair_02:['背头','侧分'],short01:['短发'],short02:['短发','刘海'],
    short03:['侧分','刘海'],ponytail01:['扎发'],flow_dawn:['短发','微卷']}
]
const topGroups={
  shirt:['休闲','正装','衬衫'],blouse:['正装','衬衫'],suit:['正装','西装'],tux:['正装','礼服'],
  blazer:['正装','西装'],longcoat:['正装','西装'],tank:['夏日','休闲'],crew:['休闲','夏日'],
  knit:['休闲','针织'],crop:['休闲','夏日','针织'],tee:['休闲','夏日'],jacket:['休闲','外套']
}
const collectionGroups={
  varsity:['休闲','运动','外套'],apex:['运动','外套'],cardigan:['休闲','针织'],
  circuit:['运动'],boucle:['正装','外套'],marina:['休闲','夏日','学院']
}
export function garmentTags(g){
  if(g.tags?.length)return [...new Set(g.tags)]
  if(g.layer!=='lower')return collectionGroups[g.finish]||topGroups[g.cut]||['休闲']
  const tags=[g.closed?'裙装':g.cut==='shorts'?'短裤':'长裤']
  if(g.yarn==='jersey')tags.push('运动裤')
  if(g.yarn==='denim')tags.push('牛仔')
  if(g.cut==='wide')tags.push(g.leg==='utility'?'工装':'阔腿')
  if(g.cut==='stretch'||g.cut==='trousers'&&!['flare','gathered','track'].includes(g.leg))tags.push('修身')
  if(g.leg==='flare')tags.push('微喇')
  if(g.cut==='shorts'||g.pleat)tags.push('夏日')
  if(g.yarn==='wool'&&!g.pleat||g.leg==='dress')tags.push('正装')
  return tags
}
const prices={suit:120,blazer:110,tux:140,longcoat:130,knit:100,shirt:85,crew:60,tee:60,
  jacket:100,tank:65,blouse:85,crop:75,wide:85,trousers:80,shorts:60,jeans:70,skirt:75,stretch:60}
function build(gender,tab,list){
  const free=presets[gender]
  return list.map(([key,label],index)=>{
    const g=garments[key],code=tab===1?'hair'+gender+'_'+key:key
    const basic=tab===4||free.clothes.includes(key)||key===free.hair
    const cost=tab===1?(key.startsWith('flow_')?90:70):g?.price??prices[g?.cut]??80
    const tags=g?garmentTags(g):tab===1?(hairGroups[gender][key]||['其他']):[]
    return {key,label,index,gender,tab,code,price:basic?0:cost,tags}
  })
}
export const wardrobe=[0,1].map(g=>[[],build(g,1,hair[g]),build(g,2,tops[g]),build(g,3,bottoms[g]),build(g,4,shoes)])
export const findPiece=(gender,tab,key)=>wardrobe[gender]?.[tab]?.find(q=>q.key===key)
export const owns=(game,item)=>!!item&&(!item.price||game.owned.includes(item.code))
export function worn(look){
  return [look.hair,...look.clothes].map((key,i)=>findPiece(look.gender,i+1,key))
}
export const pending=(game,look)=>worn(look).filter(q=>q&&!owns(game,q))
export const totalPrice=items=>items.reduce((n,q)=>n+q.price,0)
export function filterItems(game,gender,tab,tag='',onlyOwned=false){
  const items=wardrobe[gender]?.[tab]||[]
  const tags=[...new Set(items.flatMap(q=>q.tags))]
  if(tags.includes('首尔'))tags.unshift(...tags.splice(tags.indexOf('首尔'),1))
  if(tags.includes('新品'))tags.unshift(...tags.splice(tags.indexOf('新品'),1))
  const selected=tags.includes(tag)?tag:''
  const matches=items.filter(q=>(!selected||q.tags.includes(selected))&&(!onlyOwned||owns(game,q)))
  return {items,matches,tags,selected}
}
// All-or-nothing checkout. Never trust a price, discount or label from the UI.
export function basket(game,gender,codes){
  if(!Array.isArray(codes)||codes.length<1||codes.length>3||!wardrobe[gender])return null
  const items=codes.map(code=>wardrobe[gender].flat().find(q=>q.code===code))
  if(items.some(q=>!q||owns(game,q))||new Set(items.map(q=>q.tab)).size!==items.length)return null
  return items
}
