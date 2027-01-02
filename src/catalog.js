export const hair=[
  [['long01','轻柔长发'],['flow_glam','法式大波浪'],['flow_tail','飒爽高马尾'],['flow_lob','锁骨层次卷'],['ponytail01','低扎马尾'],['toigo_inverted_bob_with_bangs','法式短发'],['rehmanpolanski_hair_bun_brown','低发髻'],['culturalibre_hair_01','侧分长发'],['bob02','斜刘海'],['flow_half','缎带半扎卷']],
  [['short04','分缝微卷'],['flow_mid','弧线中分'],['flow_crop','微分碎盖'],['flow_37','三七侧分'],['flow_back','后梳背头'],['culturalibre_hair_02','复古背头'],['short01','自然短发'],['short02','层次碎发'],['short03','侧分刘海'],['ponytail01','束发'],['flow_dawn','松影卷烫']]
]
import {garmentList} from './garments.js'
export const tops=garmentList(false)
export const bottoms=garmentList(true)
export const shoes=[['shoes05','云朵运动鞋'],['shoes03','黑曜工装靴'],['shoes04','黑曜牛津鞋'],['shoes01','焦糖雕花鞋'],['shoes06','海蓝慢跑鞋']]
// Only the original five IDs have an eye texture in the base package.
// Extra colours use its neutral sclera and the same procedural iris.
export const eyes=[['brownlight','#99643a','蜜糖浅棕'],['brown','#66382b','浓咖深棕'],['green','#5a846f','森林绿'],['blue','#5576a2','海盐蓝'],['grey','#8891a1','烟灰']]
export const eyePalette=[...eyes,['honey','#c78936','琥珀金'],['violet','#8971ab','雾紫'],['ice','#6cacbd','冰川蓝']]
export function eyeTone(value){
  if(typeof value==='string'&&/^#[a-f0-9]{6}$/i.test(value))return value.toLowerCase()
  return (eyePalette.find(([id])=>id===value)||eyes[1])[1]
}
export const paints=['#211e26','#585462','#f9f1df','#c09670','#a94a62','#d49091','#4e6d8f','#688b7f']
export const shades=['#231c20','#4d3029','#76462d','#bc8c5b','#e2ccaa','#8a3831','#783f65','#b0adb7']
export const tones=['#fff7f5','#f7ede8','#f1d8bd','#e2bea1','#cc9f82','#986954']
// Body controls are stored independently of facial details. The same
// lower bounds are embedded in the desktop save validator.
export const bodySliders=[
  ['build','胖瘦'],['chestFit','胸围'],['waistFit','腰围'],['taper','倒三角',0],
  ['shoulderFit','肩宽'],['hipFit','胯宽'],['armFit','上臂粗细'],['forearmFit','前臂粗细'],['palmFit','手掌大小'],
  ['thighFit','大腿粗细'],['calfFit','小腿粗细'],['muscleTone','肌肉线条']
]
export const bodyMinimum=Object.fromEntries(bodySliders.map(([key,,min=-1])=>[key,min]))

export const sliders=[
  ['脸型',[['sculpt','立体塑形',100],['jaw','下颌宽度'],['jawLine','下颌线清晰度',100],['chinWidth','下巴宽度'],['chinHeight','下巴长度'],['chinProminence','下巴前后'],['cheekBones','颧骨轮廓'],['cheekVolume','脸颊饱满度'],['faceFat','面部丰盈度']]],
  ['眉眼',[['orbitDepth','眼窝深度',100],['eyeSize','眼睛大小'],['eyeSpacing','眼距'],['eyeOpening','眼睛高度'],['eyeTilt','眼尾上扬'],['eyeHeight','眼位高低'],['eyeFold','上眼睑'],['eyeBags','下眼睑'],['browAngle','眉峰弧度'],['browHeight','眉毛高度']]],
  ['鼻子',[['noseWidth','鼻翼宽度'],['noseLength','鼻子长度'],['noseDepth','鼻梁高度'],['noseTip','鼻尖角度'],['noseBridge','鼻梁宽度'],['noseTipWidth','鼻尖宽度'],['nostrils','鼻孔大小']]],
  ['嘴唇',[['mouthWidth','嘴唇宽度'],['upperLip','上唇厚度'],['lowerLip','下唇厚度'],['cupidsBow','唇峰'],['mouthCorners','嘴角弧度'],['mouthHeight','嘴唇高度'],['mouthDepth','嘴唇前后'],['dimples','酒窝']]],
  ['耳朵',[['earSize','耳朵大小',100],['earAngle','耳朵朝向',100],['earLobe','耳垂大小',65]]],
  ['眉形',[['browDepth','眉骨深度']]],
  ['妆容',[]],
  ['轮廓',[['headWidth','头部宽度',45],['headHeight','头部高度',42],['foreheadHeight','额头高度',45],['foreheadSlope','额头倾角',45],['chinCleft','下巴凹陷']]],
  ['肤质',[]],
  ['胡须',[]]
]
