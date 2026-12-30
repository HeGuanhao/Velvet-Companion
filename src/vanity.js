import {Color,MathUtils,Vector4} from 'three'

// Keep asset IDs stable. The ordinal is also the thumbnail's stable ID.
const labels=['柔平眉','挑月眉','高挑眉','细长眉','轻弧眉','柳叶眉',
  '纤细眉','雾感眉','原生眉','细弯眉','短挑眉','英气眉','斜切断眉']
export const brows=labels.map((title,i)=>['eyebrow'+String(i+1).padStart(3,'0'),title])
export const browMax=1.5
export function browDensity(look){
  return Number.isFinite(look.eyebrowDensity)?MathUtils.clamp(look.eyebrowDensity,0,browMax):.82
}
export const browTints=['#1c1719','#382723','#53372c','#68493e','#795b46','#a1775f','#9a8b83','#8e635e']

export const complexions=[['satin','白嫩'],['natural','自然'],['weathered','沧桑']]
export const beards=[['none','无胡须'],['shadow','淡胡茬'],['short','短络腮胡'],['goatee','山羊胡'],['moustache','小胡子']]
export const cosmetics=[
  ['lip','唇色',['#a83f4f','#c25857','#ab5c57','#ae3c41','#90354b','#bc5a75','#8d3c37','#c7786d']],
  ['blush','腮红',['#e18686','#ed997a','#dc7f87','#e59a9b','#bf6572','#edabb2','#b77567','#c98392']],
  ['shadow','上眼影',['#865047','#a46d61','#884b64','#a76d72','#6e4647','#714d62','#a37d5a','#545165']],
  ['lowerShadow','下眼影',['#996854','#af7374','#cf8d7c','#995370','#86596a','#88514c','#b28b68','#756478']]
]
// Persist names, not shader indices. An absent field reproduces the
// original 0.4.5 placement and never adds pigment to an old bare face.
export const makeupStyles={
  blushStyle:[['classic','自然'],['sun','鼻梁晒红'],['tip','鼻尖'],['high','眼下'],['lift','斜提'],['apple','苹果肌'],['ember','日落暖橘'],['dew','水光鼻尖']],
  shadowStyle:[['classic','自然'],['haze','柔雾'],['cat','上挑'],['halo','珠光'],['smoke','烟熏']],
  lowerShadowStyle:[['classic','自然'],['wide','大范围'],['pearl','微光'],['tail','眼尾'],['puff','卧蚕'],['arc','弧线'],['latte','奶茶卧蚕'],['almond','浅棕弧线']]
}
export const styleFields=Object.keys(makeupStyles)
export const validStyle=(field,id)=>Object.hasOwn(makeupStyles,field)&&makeupStyles[field].some(([item])=>item===id)
const styleIndex=(look,field)=>Math.max(0,makeupStyles[field].findIndex(([key])=>key===look[field]))
export const normalSpread=.35
export const hairModes=['混色','挑染','渐变']
// One strength and tint per zone. A colourless preset clears the
// strengths but keeps the current swatches for the next manual edit.
export const makeupPresets=[
  ['裸妆',{}],
  ['玫瑰茶',{lip:[.68,'#ac4958'],blush:[.37,'#dc7f87'],shadow:[.49,'#865047'],lowerShadow:[.26,'#af7374']}],
  ['杏桃',{lip:[.51,'#c7786d'],blush:[.34,'#ed997a'],shadow:[.36,'#a37d5a'],lowerShadow:[.21,'#cf8d7c']}],
  ['冷莓',{lip:[.69,'#90354b'],blush:[.32,'#c98392'],shadow:[.57,'#714d62'],lowerShadow:[.32,'#995370']}],
  ['暖棕',{lip:[.36,'#ab5c57'],blush:[.19,'#b77567'],shadow:[.34,'#6e4647'],lowerShadow:[.18,'#996854']}],
  ['日晒橘',{lip:[.65,'#b94c3b'],blush:[.59,'#e96f58','sun'],shadow:[.47,'#a95f41','haze'],lowerShadow:[.42,'#c87454','wide'],spread:.61}],
  ['樱桃雪',{lip:[.73,'#b13452'],blush:[.55,'#ec6481','tip'],shadow:[.39,'#a45370','halo'],lowerShadow:[.54,'#bd6380','pearl'],spread:.56}],
  ['蜜桃泪',{lip:[.57,'#c96b60'],blush:[.52,'#e77a7f','high'],shadow:[.42,'#c27766','haze'],lowerShadow:[.56,'#da796b','wide'],spread:.76}],
  ['蔷薇夜',{lip:[.76,'#8e354c'],blush:[.46,'#b75873','lift'],shadow:[.67,'#73394e','cat'],lowerShadow:[.69,'#8f3e5b','tail'],spread:.63}],
  ['榛糖棕',{lip:[.52,'#995247'],blush:[.46,'#d77a69','apple'],shadow:[.56,'#714336','smoke'],lowerShadow:[.48,'#8a5646','puff'],spread:.46}]
]
export const clampRatio=value=>Number.isFinite(value)?MathUtils.clamp(value,0,1):0
export function applyMakeup(look,index){
  const kit=makeupPresets[index]
  if(!kit)return
  for(const [key] of cosmetics){
    const [amount=0,color,style]=kit[1][key]||[]
    if(key!=='lip'){
      if(style)look[key+'Style']=style
      else delete look[key+'Style']
    }
    look[key+'Amount']=amount
    if(color)look[key+'Color']=color
  }
  look.lowerShadowSpread=kit[1].spread??normalSpread
}
export function hairTint(look){
  const weight=clampRatio(look.hairMix)
  const a=new Color(look.hairColor),b=new Color(look.accentColor||look.hairColor)
  const mode=hairModes[look.hairMode]?look.hairMode:0
  const combined=a.clone().lerp(b,weight)
  // In an ombré the last part to pick up pigment is the root.
  const base=mode===2?a.clone().lerp(b,MathUtils.smoothstep(weight,.91,1)):combined
  return {a,b,base,combined,weight,mode}
}

export function paintBrow(mat,look){
  mat.color.set(look.eyebrowColor)
  mat.opacity=Math.min(1,browDensity(look))
  mat.transparent=true
  mat.depthWrite=false
  mat.roughness=.93
}

export function paintFace(material,look){
  const {userData:data}=material
  for(const [key] of cosmetics){
    const tint=new Color(look[key+'Color']||'#9c655c')
    const u=data[key]??=new Vector4()
    u.set(tint.r,tint.g,tint.b,clampRatio(look[key+'Amount']))
  }
  data.placement??=new Vector4()
  data.placement.set(styleIndex(look,'blushStyle'),styleIndex(look,'shadowStyle'),
    styleIndex(look,'lowerShadowStyle'),clampRatio(look.lowerShadowSpread??normalSpread))
  const brow=new Color(look.eyebrowColor||'#382723')
  data.ink??=new Vector4()
  data.ink.set(brow.r,brow.g,brow.b,browDensity(look))
  data.stubble??={value:0}
  const kind=look.gender?Math.max(0,beards.findIndex(([id])=>id===look.beard)):0
  data.stubble.value=kind?clampRatio(look.stubble??.58):0
  data.whiskerInk??=new Vector4()
  const ink=new Color(look.beardColor||'#302320')
  data.whiskerInk.set(ink.r,ink.g,ink.b,kind)
  data.finish??=new Vector4()
  const satin=look.complexion==='satin',worn=look.complexion==='weathered'
  data.finish.set(+satin,+worn,clampRatio(look.skinTexture??.54),0)
  if(look.skinTint)material.color.set(look.skinTint)
  const tint=hairTint(look).base
  data.roots.set(tint.r,tint.g,tint.b,look.hair?1:0)
}

// Uniform-only edits keep the character, clothing and skeleton intact while
// scrubbing. Material setup uses the very same setters after a mesh change.
export const tintFields=new Set(['eyebrowColor','eyebrowDensity','skinTint','complexion','skinTexture','beard','beardColor','stubble','hairColor','accentColor','hairMix','hairMode',
  ...styleFields,'lowerShadowSpread',...cosmetics.flatMap(([key])=>[key+'Color',key+'Amount'])])
export function retouch(actor,look){
  paintFace(actor.root.getObjectByName('body').material,look)
  for(const child of actor.root.children)if(child.name.startsWith('eyebrows-'))paintBrow(child.material,look)
  actor.touchWhiskers?.(look)
  actor.hair.setTint(look)
}
