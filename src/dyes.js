import {garments} from './garments.js'

const validHex=/^#[\da-f]{6}$/i
export const paint=(value,fallback)=>typeof value==='string'&&validHex.test(value)?value.toLowerCase():fallback
const labels={main:'主体',shirt:'衬衫',tie:'领带',lapel:'驳领',bow:'领结',trim:'包边',lining:'内搭',sleeves:'袖身',panel:'拼接',metal:'金属',stitch:'车线',side:'侧条',band:'腰头',accent:'饰边'}
export const palettes=[
  ['原配',null],
  ['墨夜',{main:'#232632',shirt:'#eeeef3',tie:'#713349',bow:'#211e25',lapel:'#15171f',trim:'#383947',lining:'#e7e3dc',panel:'#494e59',sleeves:'#d9d6d0',accent:'#cfb892',metal:'#c69753',side:'#999caa',stitch:'#aca9a4',band:'#15151c'}],
  ['雾蓝',{main:'#526880',shirt:'#e5edf5',tie:'#293f61',bow:'#162e4c',lapel:'#253956',trim:'#374b62',lining:'#f0ebdc',panel:'#e5edf5',sleeves:'#c4ced7',accent:'#aebfd4',metal:'#bbc7d9',side:'#aabccc',stitch:'#c2c8cb',band:'#344b61'}],
  ['燕麦',{main:'#c2aa91',shirt:'#fff6ee',tie:'#604644',bow:'#473836',lapel:'#8c7463',trim:'#eee2d2',lining:'#544539',panel:'#665044',sleeves:'#f0e7d9',accent:'#583d34',metal:'#ae884f',side:'#6d544a',stitch:'#efded1',band:'#89705d'}],
  ['浆果',{main:'#763448',shirt:'#ffeee5',tie:'#351e29',bow:'#28191d',lapel:'#3b1d2d',trim:'#482131',lining:'#f8ebe0',panel:'#f4dfd6',sleeves:'#d7b5ab',accent:'#dfb58a',metal:'#b59055',side:'#3c1b26',stitch:'#d5b8a2',band:'#482131'}],
  ['松柏',{main:'#264c46',shirt:'#f4ede2',tie:'#b28652',bow:'#243837',lapel:'#183937',trim:'#182f2e',lining:'#fcf6e8',panel:'#e5e1cf',sleeves:'#ede6d9',accent:'#dcbd82',metal:'#c5a366',side:'#c3b795',stitch:'#efe4c9',band:'#183937'}],
  ['樱灰',{main:'#c18993',shirt:'#fff0e9',tie:'#592d3c',bow:'#693842',lapel:'#855365',trim:'#764555',lining:'#fff3e6',panel:'#f4e4dc',sleeves:'#e9d7ce',accent:'#714953',metal:'#ceac81',side:'#f5ded9',stitch:'#faeee1',band:'#765363'}]
]

// Only advertise regions with a matching mesh, UV island or shader mask.
export function regions(id){
  const g=garments[id]
  if(!g)return {}
  if(g.zones)return g.zones
  if(g.lapel)return {
    shirt:g.gender?'#ebedf1':'#e7dcd1',
    ...(g.satin?{bow:'#231f26',lapel:'#21212a'}:g.cut==='blazer'?{lapel:null,metal:'#b59059'}:
      {tie:g.gender?'#424059':'#54333e',lapel:null})
  }
  if(g.edge)return {trim:null}
  if(g.yarn==='denim')return {stitch:'#b38360'}
  if(g.cut==='stretch')return {band:null}
  if(g.finish==='bottom_dinner')return {side:null}
  return {}
}

export function resolveDyes(id,base,overrides={}){
  const spec=garments[id]
  const main=paint(base,spec?.color||'#414253')
  const result={main}
  for(const [k,fallback] of Object.entries(regions(id)))result[k]=paint(overrides?.[k],fallback||main)
  return result
}

export function currentColors(look,id){
  const main=id===look.clothes[0]?look.topColor:id===look.clothes[1]?look.bottomColor:look.dyes?.[id]?.main
  return resolveDyes(id,main,look.dyes?.[id])
}
export function colorSlots(look,id){
  const spec=garments[id]
  return Object.entries(currentColors(look,id)).map(([key,color])=>({
    key,name:spec.zoneNames?.[key]||(key==='main'&&spec.lapel?'外套':labels[key]),color
  }))
}
// Hex input is deliberately stricter than CSS color syntax. Swatches,
// the renderer and both save formats always exchange six hex digits.
export function hexDye(text){
  if(typeof text!=='string')return null
  return paint(text.trim().replace(/^#?/,'#'),null)
}
export function paletteColors(id,index){
  const preset=palettes[index]?.[1]
  return resolveDyes(id,preset?.main,preset)
}
export function outfitSamples(look,index,zone){
  const seen=new Set([currentColors(look,look.clothes[index])[zone]])
  const rows=[]
  for(const i of [1-index,index]){
    for(const {name,color} of colorSlots(look,look.clothes[i])){
      if(seen.has(color))continue
      seen.add(color)
      rows.push({name:(i?'下装':'上衣')+' · '+name,color})
    }
  }
  return rows
}
export function resetDye(look,id,zone){
  const spec=garments[id]
  if(!spec||!look.clothes.includes(id))return
  const slots=look.dyes?.[id]
  if(zone==='main'){
    look[id===look.clothes[0]?'topColor':'bottomColor']=spec.color
    if(slots)slots.main=spec.color
  }else if(slots&&Object.hasOwn(regions(id),zone))delete slots[zone]
}
export function dye(look,id,zone,value){
  if(!garments[id]||!look.clothes.includes(id))return
  const key=id===look.clothes[0]?'topColor':'bottomColor'
  look.dyes??={}
  if(zone==='palette'){
    if(!Number.isInteger(value)||!palettes[value])return
    const colors=palettes[value][1]
    if(colors){
      look.dyes[id]=resolveDyes(id,colors.main,colors)
      look[key]=colors.main
    }else{
      delete look.dyes[id]
      look[key]=garments[id].color
    }
  }else if(paint(value,null)&&(zone==='main'||Object.hasOwn(regions(id),zone))){
    const slots=look.dyes[id]??={}
    slots.main=look[key]
    slots[zone]=value.toLowerCase()
    if(zone==='main')look[key]=slots.main
  }
}
export function selectGarment(look,index,id){
  const spec=garments[id]
  if(!spec||spec.gender!==look.gender||(spec.layer==='lower')!==(index===1))return
  const slot=index===0?'topColor':'bottomColor'
  const prior=look.clothes[index]
  look.dyes??={}
  if(garments[prior])look.dyes[prior]={...look.dyes[prior],main:look[slot]}
  look.clothes[index]=id
  look[slot]=paint(look.dyes[id]?.main,spec.color)
}
// A look is a reversible editor edit. It has no SKU of its own. Keep the
// player's separate trim overrides and suggest only the lower base colour.
export function matchGarment(look){
  const upper=garments[look.clothes[0]]
  if(!upper?.match||upper.gender!==look.gender)return false
  const [id,color]=upper.match,lower=garments[id]
  if(lower?.layer!=='lower'||lower.gender!==look.gender)return false
  if(look.clothes[1]===id&&look.bottomColor===color)return false
  selectGarment(look,1,id)
  dye(look,id,'main',color)
  return true
}
export function restoreDyes(look,id,base,overrides){
  const result=resolveDyes(id,base,overrides)
  look.dyes??={}
  look.dyes[id]=result
  look[id===look.clothes[0]?'topColor':'bottomColor']=result.main
}
export function cleanDyes(data,gender){
  const result={}
  for(const spec of Object.values(garments))if(spec.gender===gender){
    const d=data?.[spec.id]
    if(!paint(d?.main,null))continue
    result[spec.id]={main:d.main.toLowerCase()}
    for(const k of Object.keys(regions(spec.id)))if(paint(d[k],null))result[spec.id][k]=d[k].toLowerCase()
  }
  return result
}
