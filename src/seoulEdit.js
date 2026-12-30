// Original outfit patterns for the second Seoul selection. Codes identify
// the full look in the shop, while each garment owns its dyes and receipt.
export function seoulEdit(garment){
  const pieces=[]
  function look(gender,code,shoe,upper,lower){
    const id='bottom_'+lower[0],color=lower[2]
    const common={edition:code}
    const item=(prefix,[key,label,color,cut,yarn,source,price,tags,spec],options)=>{
      const data={...common,source,price,finish:key,tags:['新品','首尔',...tags],...spec,...options}
      pieces.push(garment(prefix+key,label,color,gender,cut,yarn,data))
    }
    item('top_',upper,{match:[id,color],shoe})
    item('bottom_',lower)
  }
  const jacket={collar:.015,openStand:.036,edge:null,rib:false,grain:.2,fold:.84}
  const knit={edge:null,shortSleeve:false,sleeve:'fitted',fold:.8,layer:'short',grain:.4}
  look(1,'M01','shoes05',
    ['chestnut','山栗短夹克','#60443a','knit','silk','top_cable',115,['外套','学院','街头'],{
      ...jacket,ease:[24,10],cropBelow:.564,cover:-52,sheen:.57,
      zones:{trim:'#49332e',shirt:'#f9f6ef',tie:'#67313b',metal:'#c6b49c',stitch:'#a28169'},
      zoneNames:{trim:'领片与袋口',metal:'拉链',stitch:'明线'}
    }],
    ['inkfold','墨灰双褶裤','#2b2d34','wide','wool','bottom_wide',80,['长裤','阔腿','学院','正装'],{
      leg:'deepPleat',ease:[0,17],fold:.95,zones:{band:'#22232b',metal:'#635b50'}
    }])
  look(1,'M04','shoes05',
    ['relay','银线拼肩夹克','#24232a','knit','silk','top_cable',105,['街头','外套','运动'],{
      ...jacket,openStand:.014,ease:[24,13],cropBelow:.565,cover:-52,sheen:.59,fold:.94,
      zones:{trim:'#26252a',panel:'#eeeee9',lining:'#f5f1ed',metal:'#bcbcb9'},
      zoneNames:{trim:'翻领与螺纹',panel:'拼肩与条纹',metal:'拉链'}
    }],
    ['checktie','格衫叠穿牛仔裤','#4d6078','jeans','denim','bottom_wash',95,['长裤','街头','牛仔','阔腿'],{
      leg:'skater',ease:[0,15],sash:true,zones:{stitch:'#958374',panel:'#2b272c',accent:'#837577'},
      zoneNames:{panel:'腰间格衫',accent:'格线'}
    }])
  look(1,'M05','shoes01',
    ['shadow','连帽皮夹克','#222426','knit','silk','top_cable',115,['外套','街头','休闲'],{
      ...jacket,collar:.008,openStand:.034,ease:[28,14],cropBelow:.574,cover:-48,fold:.93,sheen:.53,hood:true,
      zones:{lining:'#f8f7ef',trim:'#cecbc5',metal:'#b6b5af',stitch:'#5a5a57'},
      zoneNames:{lining:'内衫',trim:'卫衣与帽兜',metal:'五金'}
    }],
    ['ranger','苔绿立袋工装裤','#42463b','wide','cotton','bottom_wide',90,['长裤','工装','街头','阔腿'],{
      leg:'ranger',ease:[0,17],fold:1.03,zones:{panel:'#383e36',accent:'#887863',stitch:'#686750'},
      zoneNames:{panel:'工装口袋',accent:'拉袢'}
    }])
  look(1,'M07','shoes04',
    ['campus','深蓝学院开衫','#20283b','knit','wool','top_cable',95,['针织','学院','休闲'],{
      collar:.011,openStand:.043,ease:[22,10],cropBelow:.562,cover:-53,rib:false,edge:null,fold:.79,grain:.53,
      zones:{trim:'#182030',shirt:'#e6edf2',tie:'#444957',metal:'#5f5750'},
      zoneNames:{trim:'前襟与罗纹',metal:'纽扣'}
    }],
    ['prefect','炭蓝锥形西裤','#252836','trousers','wool','bottom_tailored',75,['长裤','学院','修身','正装'],{
      leg:'pencil',fold:.89,ease:[0,10],zones:{band:'#232633',metal:'#6f6a5d'}
    }])
  look(0,'F01','shoes03',
    ['marine','深蓝短外套','#293348','tee','cotton','top_tee',105,['外套','学院','休闲'],{
      ...knit,structured:true,collar:.008,openStand:.034,ease:[17,10],sleeve:'straight',cropBelow:.372,grain:.32,
      zones:{lining:'#fff9f3',trim:'#222c41',stitch:'#52647c',metal:'#96999d'},
      zoneNames:{trim:'翻领',metal:'银扣'}
    }],
    ['midnight','夜蓝百褶裙','#1f2941','skirt','wool','bottom_pencil',70,['裙装','学院','夏日'],{
      hem:.68,pleat:'box',zones:{band:'#192135',stitch:'#464959'}
    }])
  look(0,'F04','shoes05',
    ['cloud','云朵一字肩','#eee7da','tee','rib','top_tee',95,['针织','露肩','休闲'],{
      ...knit,neckShape:'cloud',ease:[10,5],cropBelow:.445,fold:.72,
      zones:{trim:'#f5efe3'},zoneNames:{trim:'宽翻领与袖口'}
    }],
    ['highblue','雾蓝高腰直筒裤','#687e91','jeans','denim','bottom_jeans',80,['长裤','牛仔','直筒'],{
      leg:'highblue',repair:'highrise',zones:{stitch:'#c1a481',band:'#536a80',metal:'#c9ac78'}
    }])
  look(0,'F05','shoes01',
    ['cocoa','可可斜领','#563832','tee','rib','top_tee',95,['针织','露肩','休闲'],{
      ...knit,neckShape:'cocoa',ease:[9,4],cropBelow:.467,grain:.36,
      zones:{trim:'#4b302b'},zoneNames:{trim:'斜领与袖口'}
    }],
    ['deepwash','靛夜落地阔腿裤','#2d4055','wide','denim','bottom_jeans',85,['长裤','牛仔','阔腿'],{
      leg:'puddle',repair:'highrise',ease:[0,16],zones:{stitch:'#ad9069',band:'#23364a',metal:'#977a52'}
    }])
  look(0,'F12','shoes05',
    ['petal','桃粉娃娃领','#dfa6b5','tee','wool','top_tee',100,['针织','学院','休闲'],{
      ...knit,collar:.008,ease:[14,7],cropBelow:.45,sleeve:'straight',grain:.64,
      zones:{trim:'#fff9f1',lining:'#fffaf1',metal:'#ddc194',stitch:'#f3ced2'},
      zoneNames:{trim:'花瓣领',metal:'珍珠扣',stitch:'菱形织纹'}
    }],
    ['iceblue','浅冰直筒牛仔裤','#97afc2','jeans','denim','bottom_jeans',75,['长裤','牛仔','直筒'],{
      leg:'iceblue',repair:'highrise',ease:[0,12],zones:{stitch:'#d5c8aa',band:'#859fb5',metal:'#ada18b'}
    }])
  return pieces
}
