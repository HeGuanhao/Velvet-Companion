// One row per wearable. The cut controls layer order, contact, leg motion
// and ease; the yarn controls shading. Only use a repair for a known
// source topology (e.g. duplicated vertices at the vent of an imported coat).
//
// ease = millimetres added to torso and sleeve/leg. cover is the trim height
// relative to the hip joint (mm). Creases and contact points use model space.
export const blocks={
  knit:    {layer:'outer',ease:[24,16],fold:1.04,cover:-39,trim:[.032,.021],rib:true,edge:'rib'},
  crew:    {layer:'outer',ease:[19,12],fold:1.04,cover:-13,trim:[.026,.022],shortSleeve:true,edge:'jersey'},
  shirt:   {layer:'outer',ease:[14,9],fold:1.04,cover:-18,trim:[.012,.010],openChest:.143},
  jacket:  {layer:'outer',ease:[13,12],fold:1,cover:-19,trim:[.102,.072]},
  suit:    {layer:'outer',ease:[11,9],fold:1.06,cover:-18,trim:[.067,.041],lapel:'notch'},
  tux:     {layer:'outer',ease:[10,8],fold:.94,cover:-6,trim:[.049,.035],lapel:'peak',satin:true},
  blazer:  {layer:'outer',ease:[12,9],fold:.98,cover:46,trim:[.044,.031],lapel:'notch'},
  longcoat:{layer:'outer',ease:[13,11],fold:.98,cover:64,trim:[.045,.030],lapel:'peak'},
  crop:    {layer:'short',ease:[9,6],fold:.98,shortSleeve:true,edge:'rib'},
  tee:     {layer:'tucked',ease:[17,11],fold:1.1,shortSleeve:true,edge:'jersey'},
  blouse:  {layer:'tucked',ease:[15,10],fold:1},
  tank:    {layer:'short',ease:[8,0],fold:.81,sleeveless:true,relax:6},
  jeans:   {layer:'lower',ease:[0,11],fold:1.08},
  trousers:{layer:'lower',ease:[0,9],fold:.93},
  wide:    {layer:'lower',ease:[0,12],fold:.88},
  stretch: {layer:'lower',ease:[0,3],fold:.49},
  shorts:  {layer:'lower',ease:[0,9],fold:.98,paired:true,hem:.727},
  skirt:   {layer:'lower',ease:[0,7],fold:.81,paired:true,hem:.633,closed:true},
}

// repeat, roughness and normal strength of each high-frequency weave.
export const yarns={
  rib:[12,.77,1.02], cable:[8,.83,.72], cotton:[14,.82,.87], wool:[12,.75,.85],
  silk:[15,.51,.56], denim:[11,.84,.96], jersey:[16,.64,.69]
}
export function defineGarment(id,label,color,gender,cut,yarn,options={}){
  if(!blocks[cut]||!yarns[yarn])throw Error('Unknown cut or textile: '+id)
  const spec={...blocks[cut],id,label,color,gender,cut,yarn,...options}
  if(!id.startsWith(spec.layer==='lower'?'bottom_':'top_'))throw Error('Check layer for '+id)
  return Object.freeze(spec)
}
const garment=defineGarment
const collection=[
  garment('top_crop','短款针织衫','#e8d9cc',0,'crop','rib',{finish:'top_crop',repair:'neckline'}),
  garment('top_tee','圆领短袖','#af5162',0,'tee','cotton',{finish:'top_tee'}),
  garment('top_blouse','翻领衬衫','#41364b',0,'blouse','silk'),
  garment('top_blazer','修身西装','#382d3e',0,'blazer','wool',{finish:'top_blazer',repair:'vent'}),
  garment('top_cami','缎面吊带','#8b3246',0,'tank','silk',{finish:'top_cami',edge:'bias',zones:{trim:'#75273c'}}),
  garment('top_longcoat','长款西装','#ccb3a1',0,'longcoat','wool',{finish:'top_longcoat',repair:'coat'}),
  garment('top_boucle','蔷薇花呢','#d48e9e',0,'blouse','wool',{source:'top_blouse',finish:'boucle',
    ease:[17,11],fold:.86,edge:'jersey',zones:{trim:'#342b31',metal:'#d2a055'}}),
  garment('top_marina','海盐学院衫','#202c45',0,'crop','rib',{source:'top_crop',repair:'neckline',
    finish:'marina',ease:[12,8],sailor:true,zones:{trim:'#f8f1df',accent:'#902d41'},zoneNames:{accent:'领巾'}}),
  garment('top_circuit','流线运动衫','#43546e',0,'blouse','jersey',{source:'top_blouse',
    finish:'circuit',sleevePanel:true,ease:[12,9],edge:'jersey',zones:{trim:'#20283a',panel:'#f4eee4',accent:'#c66572'}}),
  garment('top_riviera','海岸罗纹背心','#e3d6c3',0,'tank','rib',{source:'top_cami',
    finish:'riviera',ease:[13,0],edge:'binding',zones:{trim:'#473d3a',metal:'#b38b55'},
    tags:['夏日','休闲','针织'],zoneNames:{metal:'排扣'}}),
  garment('top_polo','双线网球衫','#f3e8d7',0,'crop','cotton',{source:'top_crop',
    finish:'polo',repair:'neckline',ease:[13,9],edge:'jersey',price:80,extend:72,hemBand:.032,
    zones:{trim:'#203750',accent:'#ad3b4c',metal:'#b5966a'},
    tags:['运动','夏日','学院'],zoneNames:{trim:'翻领与袖口',accent:'双线',metal:'纽扣'}}),
  garment('top_sprint','疾风短外套','#263f36',0,'blouse','jersey',{source:'top_blouse',price:100,
    finish:'sprint',layer:'short',cropBelow:.303,hemBand:.036,zipHem:true,edge:'jersey',ease:[27,17],fold:1.04,
    zones:{trim:'#16332d',panel:'#f4eee0',accent:'#e6c991'},
    tags:['运动','外套','休闲'],zoneNames:{trim:'罗纹',panel:'拼袖',accent:'滚线'}}),
  garment('top_shirt','暗夜衬衫','#1e1d25',1,'shirt','silk',{finish:'top_shirt'}),
  garment('top_crew','圆领短袖','#f3eee8',1,'crew','cotton',{finish:'top_crew'}),
  garment('top_jacket','休闲夹克','#423a32',1,'jacket','cotton',{retain:true}),
  garment('top_suit','正装外套','#292c3e',1,'suit','wool',{finish:'top_suit',retain:true}),
  garment('top_cable','绞花毛衣','#dfcbb3',1,'knit','cable',{finish:'top_cable'}),
  garment('top_tux','丝绒礼服','#382332',1,'tux','silk',{finish:'top_tux',
    // Retire the old shawl and square, preserving the cut pocket mouth.
    retired:[[.171,.315,0,.369],[.494,.564,.601,.618]]}),
  garment('top_varsity','学院棒球服','#202d44',1,'knit','wool',{source:'top_cable',finish:'varsity',
    ease:[28,20],fold:.88,collar:.016,notch:[.017,.010],zones:{sleeves:'#e5decf',trim:'#16233b',accent:'#e6c891'}}),
  garment('top_apex','疾速短夹克','#20242c',1,'knit','jersey',{source:'top_cable',finish:'apex',sleevePanel:true,
    ease:[19,14],fold:.93,collar:.035,zones:{panel:'#e8e1d8',trim:'#13161d',accent:'#ad3533'}}),
  garment('top_cardigan','叠穿开衫','#423b35',1,'shirt','rib',{source:'top_shirt',finish:'cardigan',sleevePanel:'band',
    ease:[18,13],fold:.94,zones:{shirt:'#f6f2e9',trim:'#332e2c',metal:'#b79b6a'}}),
  garment('top_resort','海湾翻领衫','#eadfc9',1,'crew','cotton',{source:'top_crew',price:85,
    finish:'resort',repair:'neckline',neckDrop:61,ease:[26,18],edge:'jersey',fold:.83,
    zones:{trim:'#1f3548',accent:'#b59b6d',metal:'#7d573b'},tags:['夏日','休闲','衬衫'],
    zoneNames:{trim:'翻领与袖口',accent:'滚边',metal:'纽扣'}}),
  garment('bottom_jeans','水洗牛仔裤','#6583a3',0,'jeans','denim',{repair:'highrise'}),
  garment('bottom_shorts','牛仔短裤','#516079',0,'shorts','denim'),
  garment('bottom_pencil','铅笔裙','#362635',0,'skirt','wool'),
  garment('bottom_stretch','瑜伽长裤','#363442',0,'stretch','jersey',{finish:'bottom_stretch'}),
  garment('bottom_flare','微喇西裤','#614b46',0,'trousers','wool',{finish:'bottom_flare',leg:'flare'}),
  garment('bottom_pleat','风琴褶裙','#ede6da',0,'skirt','wool',{source:'bottom_pencil',pleat:true,
    finish:'pleated',zones:{band:'#ded5c9',trim:'#444464'}}),
  garment('bottom_runner','双线运动裤','#3a4761',0,'trousers','jersey',{source:'bottom_stretch',
    ease:[0,18],leg:'gathered',finish:'runner',zones:{band:'#232b3a',side:'#ede9dd'}}),
  garment('bottom_cigarette','修身烟管裤','#474152',0,'trousers','wool',{source:'bottom_flare',leg:'pressed'}),
  garment('bottom_palazzo','高腰阔腿裤','#b8a899',0,'wide','wool',{source:'bottom_flare',leg:'parallel'}),
  garment('bottom_wash','直筒牛仔裤','#414253',1,'jeans','denim'),
  garment('bottom_tailored','修身西裤','#2f3140',1,'trousers','wool',{retain:true}),
  garment('bottom_wide','垂感阔腿裤','#544942',1,'wide','wool',{finish:'bottom_wide'}),
  garment('bottom_dinner','缎边礼裤','#22202b',1,'trousers','silk',{finish:'bottom_dinner',leg:'dress'}),
  garment('bottom_cargo','机能工装裤','#454943',1,'wide','cotton',{source:'bottom_wide',
    finish:'cargo',leg:'utility',ease:[0,18],zones:{panel:'#383e39',accent:'#c5b68c'},zoneNames:{panel:'贴袋',accent:'拉袢'}}),
  garment('bottom_indigo','靛蓝原牛','#2e435e',1,'jeans','denim',{source:'bottom_wash',
    finish:'indigo',leg:'loose',ease:[0,15],zones:{stitch:'#cca878',side:'#596778'}}),
  garment('bottom_bermuda','双褶百慕大裤','#353846',1,'shorts','wool',{source:'bottom_tailored',
    aboveKnee:67,paired:false,leg:'bermuda',finish:'bermuda',fold:.91,zones:{stitch:'#777987'}}),
  garment('bottom_dash','弧线束脚裤','#212b40',1,'trousers','jersey',{source:'bottom_wide',
    leg:'track',finish:'dash',fold:.94,zones:{side:'#ecdec1',band:'#182133',accent:'#c15646'},
    zoneNames:{band:'束口',side:'滚边'},tags:['长裤','运动裤','束脚']})
]
export const garments=Object.fromEntries(collection.map(g=>[g.id,g]))
// Preserve the existing catalog shape for the editor, rewards and saves.
export const garmentList=lower=>[0,1].map(gender=>collection
  .filter(g=>g.gender===gender&&(g.layer==='lower')===lower)
  .map(g=>[g.id,g.label,g.color]))
export const lowerCut=c=>garments[c.clothes[1]]
export const bareCalf=cut=>!!(cut.paired||cut.aboveKnee)
export const legOpening=(a,cut,x,z)=>{
  const knee=a.rest[x<0?'RightLeg':'LeftLeg'].point
  return knee.y+cut.aboveKnee*.001+.046*(z-knee.z)
}
