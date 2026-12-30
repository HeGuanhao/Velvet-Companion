// New attachments have one optional string per slot. Earrings and necklaces
// keep their separate on/off switch so old saves remember a removed style.
export const accessorySlots=[
  {id:'eyewear',name:'眼镜',items:[
    ['surf','深湾运动墨镜','蓝色镜面 · 象牙白镜腿'],
    ['obsidian','墨砚大黑框','宽方板材 · 琥珀铆钉'],
    ['vesper','暮色墨镜','烟灰镜片 · 上挑窄框'],
    ['browline','墨线半框','黑色眉框 · 细银下缘'],
    ['glint','冰银无框','切角镜片 · 银色钉桥'],
    ['noir','大黑框','宽幅方框 · 微翘上缘','G01'],
    ['feline','雾黑猫眼墨镜','深色镜片 · 双钉镜腿','G03'],
    ['alloy','银边半框','纤细下缘 · 银桥','G05'],
    ['sliver','窄方无框','薄切角 · 直线鼻桥','G08']
  ]},
  {id:'handbag',name:'包袋',items:[
    ['ivory','象牙白手提包','双提手 · 折边皮革'],
    ['courier','暮蓝斜挎包','长肩带 · 银扣翻盖'],
    ['baguette','可可法棍包','短提带 · 栗色皮革'],
    ['folio','夜幕手拿包','信封翻盖 · 黄铜扣'],
    ['crescent','可可月牙挎包','弧形包身 · 细肩带','P01'],
    ['onyxbag','黑色长法棍','双细提手 · 菱形皮片','P05'],
    ['lockbox','长款手拿包','横向翻盖 · 金色环扣','P08']
  ]},
  {id:'watch',name:'腕表',items:[['classic','时序腕表','皮革表带 · 银色表壳']]}
]
export const ornaments=[
  {id:'necklace',name:'项链',field:'chainStyle',items:[
    ['signature','石榴石吊坠','双层银链'],['plain','极简金链','极简银链'],['coin','贝母星币','黑曜星币']
  ]},
  {id:'earrings',name:'耳饰',field:'earStyle',items:[
    ['signature','金色耳环','银色环坠'],['stud','珍珠耳钉','黑曜耳钉'],['drop','石榴石长坠','单边长坠']
  ]}
]
export const accessoryGroups=[...accessorySlots,...ornaments]
export const jewelryThumb=(gender,id,key)=>'jewel-'+gender+'-'+id+'-'+key
export const validAccessory=(field,value)=>accessorySlots.some(slot=>
  slot.id===field&&slot.items.some(([id])=>id===value))
export const validOrnament=(field,value)=>ornaments.some(slot=>
  slot.field===field&&slot.items.some(([id])=>id===value))
export const crossbody=id=>id==='courier'||id==='crescent'
export const clutch=id=>id==='folio'||id==='lockbox'
export const carriedByHand=id=>validAccessory('handbag',id)&&!crossbody(id)
