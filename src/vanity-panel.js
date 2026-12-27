import {brows,browTints,cosmetics,makeupPresets,hairModes,hairTint} from './vanity.js'
import {sliders,shades,tones} from './catalog.js'
import {faces,faceChoice} from './faces.js'
import {file} from './assets.js'

function ratio(field,name,value){
  const pct=Math.round(100*(value||0))
  return '<div class="sliders pigment"><label><span>'+name+'</span>'+
    '<input type="range" data-tint="'+field+'" aria-label="'+name+'" min="0" max="100" value="'+pct+'">'+
    '<output>'+pct+'%</output></label></div>'
}

export function facePanel(c,part,{btn,chosen,colors,irisOptions,title}){
  const active=sliders[part]||sliders[0]
  const tabs=sliders.map(([name],i)=>btn('part:'+i,name,'',chosen(part===i))).join('')
  let html='<h2 class="heading">面部细节'+btn('resetPart','还原本项','还原当前面部分类')+'</h2>'+
    '<div class="sub features">'+tabs+'</div>'
  if(part===0){
    const selected=faceChoice(c)
    const tiles=faces[c.gender].map(({name,id},i)=>btn('face:'+i,
      '<img src="'+file('thumbs/'+id+'.webp')+'" alt=""><span>'+name+'</span>',
      '套用'+name+'五官，保留妆容和耳朵',chosen(i===selected))).join('')
    html+='<h2 class="heading">五官预设<small>保留妆容、耳朵与穿搭</small></h2>'+
      '<div class="items faces">'+tiles+'</div>'+title('肌肤色调')+colors('skinTint',tones,c.skinTint)
  }
  if(part===1)html+=irisOptions(c.eyes)
  if(part===4)html+='<div class="regions ear-views">'+btn('earView:0','正面')+btn('earView:-1','左侧')+
    btn('earView:1','右侧')+btn('tab:5','搭配耳饰')+'</div>'
  if(part===5){
    const tiles=brows.map(([key,name])=>btn('set:eyebrows:'+key,
      '<img src="'+file('thumbs/'+key+'.webp')+'" alt=""><span>'+name+'</span>','',chosen(c.eyebrows===key))).join('')
    html+=title('眉毛样式')+'<div class="items brows">'+tiles+'</div>'+title('眉色')+
      colors('eyebrowColor',browTints,c.eyebrowColor)+ratio('eyebrowDensity','浓度',c.eyebrowDensity)
  }
  if(part===6){
    const kits=makeupPresets.map(([name],i)=>btn('makeup:'+i,name,'套用'+name)).join('')
    html+=title('妆容预设')+'<div class="palettes kits">'+kits+'</div>'
    for(const [key,label,palette] of cosmetics){
      const heading=key==='shadow'?'<h2 class="heading">'+label+
        btn('view:eyes','眼部特写')+'</h2>':title(label)
      html+=heading+colors(key+'Color',palette,c[key+'Color'])+
        ratio(key+'Amount',label+'浓度',c[key+'Amount'])
    }
  }
  if(active[1].length){
    html+='<div class="sliders">'+active[1].map(([key,name,limit=80])=>{
      const value=Math.round(100*(c.detail[key]||0))
      return '<label><span>'+name+'</span><input data-detail="'+key+'" type="range" min="-'+limit+
        '" max="'+limit+'" value="'+value+'" aria-label="'+name+'"><output>'+value+'</output></label>'
    }).join('')+'</div>'
  }
  return html
}

export function hairPanel(c,{btn,chosen,colors,title}){
  const {combined}=hairTint(c)
  const modes=hairModes.map((name,i)=>btn('hairMode:'+i,name,'',chosen((c.hairMode||0)===i))).join('')
  const level=Math.round(100*c.volume)
  return '<h2 class="heading">发色 <small>同款免费调色</small></h2><div class="sub">'+modes+'</div>'+
    title('主色')+colors('hairColor',shades,c.hairColor)+
    '<h2 class="heading">辅色'+btn('swapTint','交换颜色','交换主色和辅色')+'</h2>'+
    colors('accentColor',shades,c.accentColor)+
    '<div class="tone-result"><i style="background:'+c.hairColor+'"></i>'+
      '<i class="mix-chip" style="background:#'+combined.getHexString()+'"></i><i style="background:'+c.accentColor+'"></i></div>'+
    ratio('hairMix','辅色比例',c.hairMix)+
    '<div class="sliders pigment"><label><span>蓬松度</span><input type="range" data-build="volume" aria-label="蓬松度" min="0" max="100" value="'+level+'"><output>'+level+'</output></label></div>'
}

export function resetPanel(c,base,part){
  for(const [key] of sliders[part][1]){
    if(base.detail[key]===undefined)delete c.detail[key]
    else c.detail[key]=base.detail[key]
  }
  const fields={
    0:['skinTint'],1:['eyes'],
    5:['eyebrows','eyebrowColor','eyebrowDensity'],
    6:cosmetics.flatMap(([key])=>[key+'Amount',key+'Color'])
  }
  for(const key of fields[part]||[])c[key]=base[key]
}
