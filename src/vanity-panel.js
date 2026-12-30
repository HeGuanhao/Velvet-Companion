import {accents,wearsAccent} from './beautyEdit.js'
import {brows,browMax,browTints,beards,complexions,cosmetics,makeupPresets,makeupStyles,normalSpread,hairModes,hairTint} from './vanity.js'
import {sliders,shades,tones} from './catalog.js'
import {faces,faceChoice} from './faces.js'
import {file} from './assets.js'

function ratio(field,name,value,max=1){
  const pct=Math.round(100*(value||0))
  return '<div class="sliders pigment"><label><span>'+name+'</span>'+
    '<input type="range" data-tint="'+field+'" aria-label="'+name+'" min="0" max="'+Math.round(100*max)+'" value="'+pct+'">'+
    '<output>'+pct+'%</output></label></div>'
}

function kitButton(btn,[name,parts],i){
  const dots=['lip','blush','shadow'].map(key=>
    '<i style="background:'+(parts[key]?.[1]||'transparent')+'"></i>').join('')
  return btn('makeup:'+i,'<span aria-hidden="true">'+dots+'</span>'+name,'套用'+name)
}
function placement(c,key,label,btn,chosen){
  const field=key+'Style',choices=makeupStyles[field]
  if(!choices)return ''
  return '<div class="placement" role="group" aria-label="'+label+'位置">'+choices.map(([id,name])=>
    btn('placement:'+field+':'+id,name,label+' · '+name,chosen((c[field]||'classic')===id))).join('')+'</div>'
}

export function facePanel(c,part,{btn,chosen,colors,irisOptions,title,browView=false}){
  const active=sliders[part]||sliders[0]
  const tabs=sliders.slice(0,c.gender?10:9).map(([name],i)=>btn('part:'+i,name,'',chosen(part===i))).join('')
  let html='<h2 class="heading">面部细节<span class="mirror-tools">'+
    btn('browView',browView?'恢复原发型':'露眉预览','临时收起刘海，仅用于捏脸预览',chosen(browView))+
    btn('resetPart','还原本项','还原当前面部分类')+'</span></h2>'+
    '<div class="sub features'+(c.gender?' man':'')+'">'+tabs+'</div>'
  if(part===0){
    const selected=faceChoice(c)
    const tiles=faces[c.gender].map(({name,id},i)=>btn('face:'+i,
      '<img src="'+file('thumbs/'+id+'.webp')+'" alt=""><span>'+name+'</span>',
      '套用'+name+'五官，保留妆容和耳朵',chosen(i===selected))).join('')
    html+='<h2 class="heading">五官预设<small>保留妆容、耳朵与穿搭</small></h2>'+
      '<div class="items faces">'+tiles+'</div>'+
      btn('studioPortrait','<strong>试用'+(c.gender?'祁川':'伊芙')+'定妆</strong><span>五官、妆容、肤质'+(c.gender?'和胡须':'')+'</span>',
        '套用初始五官与配色，保留耳型、体型和穿搭，可撤销')
  }
  if(part===1)html+=irisOptions(c.eyes)
  if(part===4)html+='<div class="regions ear-views">'+btn('earView:0','正面')+btn('earView:-1','左侧')+
    btn('earView:1','右侧')+btn('tab:5:earrings','搭配耳饰')+'</div>'
  if(part===5){
    const tiles=brows.map(([key,name])=>btn('set:eyebrows:'+key,
      '<img src="'+file('thumbs/'+key+'.webp')+'" alt=""><span>'+name+'</span>','',chosen(c.eyebrows===key))).join('')
    html+=title('眉毛样式')+'<div class="items brows">'+tiles+'</div>'+title('眉色')+
      colors('eyebrowColor',browTints,c.eyebrowColor)+ratio('eyebrowDensity','浓度',c.eyebrowDensity,browMax)
  }
  if(part===6){
    const kits=makeupPresets.map((kit,i)=>kitButton(btn,kit,i)).join('')
    html+=title('妆容预设')+'<div class="palettes kits">'+kits+'</div>'
    const picks=accents.map(a=>btn('accent:'+a.code,'<i style="background:'+
      (a.set.blushColor||a.set.lowerShadowColor)+'"></i>'+a.label,
      a.code+' · '+a.note,chosen(wearsAccent(c,a)))).join('')
    html+=title('局部妆容')+'<div class="placement accents">'+picks+'</div>'
    for(const [key,label,palette] of cosmetics){
      const eye=key==='shadow'||key==='lowerShadow'
      const heading='<h2 class="heading">'+label+
        (eye?btn('view:eyes','眼部特写'):btn('view:face','面部全貌'))+'</h2>'
      html+=heading+placement(c,key,label,btn,chosen)+
        colors(key+'Color',palette,c[key+'Color'])+ratio(key+'Amount',label+'浓度',c[key+'Amount'])
      if(key==='lowerShadow')html+=ratio('lowerShadowSpread','晕染范围',c.lowerShadowSpread??normalSpread)
    }
  }
  if(part===8){
    const opts=complexions.map(([key,name])=>btn('set:complexion:'+key,name,'',chosen(key===c.complexion))).join('')
    html+=title('肌肤质感')+'<div class="sub">'+opts+'</div>'+
      ratio('skinTexture','纹理强度',c.skinTexture)+title('肌肤色调')+colors('skinTint',tones,c.skinTint)
  }
  if(part===9&&c.gender){
    const choices=beards.map(([key,name])=>btn('set:beard:'+key,
      '<img src="'+file('thumbs/beard-'+key+'.webp')+'" alt=""><span>'+name+'</span>',
      '切换'+name,chosen(c.beard===key))).join('')
    html+=title('胡须造型')+'<div class="items faces beards">'+choices+'</div>'
    if(c.beard!=='none')html+=title('胡须颜色')+colors('beardColor',browTints,c.beardColor)+
      ratio('stubble','胡须浓度',c.stubble)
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
  if(part===6)for(const key of Object.keys(makeupStyles))delete c[key]
  const fields={
    1:['eyes'],8:['skinTint','complexion','skinTexture'],9:['beard','beardColor','stubble'],
    5:['eyebrows','eyebrowColor','eyebrowDensity'],
    6:['lowerShadowSpread',...cosmetics.flatMap(([key])=>[key+'Amount',key+'Color'])]
  }
  for(const key of fields[part]||[])c[key]=base[key]
}
