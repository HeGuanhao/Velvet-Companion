export const hair=[
  [['long01','轻柔长发'],['flow_glam','法式大波浪'],['flow_tail','飒爽高马尾'],['flow_lob','锁骨层次卷'],['ponytail01','低扎马尾'],['toigo_inverted_bob_with_bangs','法式短发'],['rehmanpolanski_hair_bun_brown','低发髻'],['culturalibre_hair_01','侧分长发'],['bob02','斜刘海']],
  [['short04','分缝微卷'],['flow_mid','弧线中分'],['flow_crop','微分碎盖'],['flow_37','三七侧分'],['flow_back','后梳背头'],['culturalibre_hair_02','复古背头'],['short01','自然短发'],['short02','层次碎发'],['short03','侧分刘海'],['ponytail01','束发']]
]
export const tops=[
  [
    ['top_crop','短款针织衫','#e8d9cc'],['top_tee','圆领短袖','#af5162'],['top_blouse','翻领衬衫','#41364b'],
    ['top_blazer','修身西装','#382d3e'],['top_cami','缎面吊带','#8b3246'],['top_longcoat','长款西装','#ccb3a1']
  ],
  [
    ['top_shirt','暗夜衬衫','#1e1d25'],['top_crew','圆领短袖','#f3eee8'],['top_jacket','休闲夹克','#423a32'],
    ['top_suit','正装外套','#292c3e'],['top_cable','绞花毛衣','#dfcbb3'],['top_tux','丝绒礼服','#382332']
  ]
]
export const bottoms=[
  [
    ['bottom_jeans','水洗牛仔裤','#6583a3'],['bottom_shorts','牛仔短裤','#516079'],['bottom_pencil','铅笔裙','#362635'],
    ['bottom_stretch','瑜伽长裤','#363442'],['bottom_flare','微喇西裤','#614b46']
  ],
  [
    ['bottom_wash','直筒牛仔裤','#414253'],['bottom_tailored','修身西裤','#2f3140'],
    ['bottom_wide','垂感阔腿裤','#544942'],['bottom_dinner','缎边礼裤','#22202b']
  ]
]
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
export const sliders=[
  ['脸型',[['jaw','下颌宽度'],['chinWidth','下巴宽度'],['chinHeight','下巴长度'],['cheekBones','颧骨轮廓'],['cheekVolume','脸颊饱满度'],['faceFat','面部丰盈度']]],
  ['眉眼',[['eyeSize','眼睛大小'],['eyeSpacing','眼距'],['eyeOpening','眼睛高度'],['eyeTilt','眼尾上扬'],['browAngle','眉峰弧度'],['browHeight','眉毛高度']]],
  ['鼻子',[['noseWidth','鼻翼宽度'],['noseLength','鼻子长度'],['noseDepth','鼻梁高度'],['noseTip','鼻尖角度'],['noseBridge','鼻梁宽度']]],
  ['嘴唇',[['mouthWidth','嘴唇宽度'],['upperLip','上唇厚度'],['lowerLip','下唇厚度'],['cupidsBow','唇峰'],['mouthCorners','嘴角弧度']]]
]
