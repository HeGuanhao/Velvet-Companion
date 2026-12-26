import {colorSlots,palettes,paletteColors,outfitSamples} from './dyes.js'

function preview(id,i){
  const tones=Array.from(new Set(Object.values(paletteColors(id,i)))).slice(0,4)
  if(tones.length===1)return tones[0]
  const step=100/tones.length
  const stops=tones.map((c,j)=>c+' '+(j*step)+'% '+((j+1)*step)+'%')
  return 'linear-gradient(112deg,'+stops.join(',')+')'
}

export function dyePanel(look,index,zone,{btn,chosen,colors,paints,restore}){
  const id=look.clothes[index],slots=colorSlots(look,id)
  const selected=slots.find(slot=>slot.key===zone)||slots[0]
  const tabs=slots.map(slot=>btn('zone:'+slot.key,'<i style="background:'+slot.color+'"></i>'+slot.name,
    '调整'+slot.name+'颜色',chosen(zone===slot.key))).join('')
  const swatches=palettes.map(([name,p],i)=>{
    const target=paletteColors(id,i)
    const on=slots.every(({key,color})=>color===target[key])
    const chip=p?'<i style="background:'+preview(id,i)+'"></i>':restore
    return btn('palette:'+i,chip+name,'套用'+name+'配色',chosen(on))
  }).join('')
  const echoes=outfitSamples(look,index,zone).slice(0,5).map(({name,color})=>
    btn('set:dyeColor:'+color,'','取用'+name+' '+color.toUpperCase(),'style="--color:'+color+'"')).join('')
  return '<h2 class="heading">自由配色<small>解锁款式后免费换色</small></h2>'+
    (slots.length>1?'<div class="regions">'+tabs+'</div>':'')+
    colors('dyeColor',paints,selected.color)+
    '<div class="dye-tools"><label class="hex"><i style="background:'+selected.color+'"></i>'+
      '<input data-hex type="text" autocomplete="off" spellcheck="false" maxlength="9" '+
      'aria-label="'+selected.name+'色号" title="输入 6 位十六进制色号" value="'+selected.color.toUpperCase()+'"></label>'+
    btn('resetDye',restore,'恢复'+selected.name+'原色')+
    (echoes?'<div class="echoes"><span>取自穿搭</span>'+echoes+'</div>':'')+'</div>'+
    '<div class="palettes">'+swatches+'</div>'
}

// Keep focus and selection while entering a color. Replacing the whole
// panel on blur can swallow a subsequent click on another region.
export function syncDyePanel(look,index,zone,helpers){
  const target=document.querySelector('.dye-panel')
  if(!target)return
  const next=document.createElement('div')
  next.innerHTML=dyePanel(look,index,zone,helpers)
  for(const selector of ['.regions','.colors','.palettes']){
    const container=target.querySelector(selector)
    if(container)container.innerHTML=next.querySelector(selector).innerHTML
  }
  const tools=target.querySelector('.dye-tools'),row=next.querySelector('.dye-tools')
  tools.querySelector('i').style.background=row.querySelector('i').style.background
  const tones=tools.querySelector('.echoes'),replacements=row.querySelector('.echoes')
  if(tones&&replacements)tones.replaceWith(replacements)
  else if(replacements)tools.append(replacements)
  else tones?.remove()
}
