// Local colour recipes. A cheek selection should never clear lipstick or
// eye colours. The two lid layers can be fine-tuned separately afterwards.
export const accents=[
  {code:'E01',label:'奶茶卧蚕',part:'eyes',note:'杏茶晕染 · 眼中微光',
    set:{shadowStyle:'halo',shadowAmount:.53,shadowColor:'#d16d51',
      lowerShadowStyle:'latte',lowerShadowAmount:.71,lowerShadowColor:'#c27353',lowerShadowSpread:.53}},
  {code:'E06',label:'浅棕弧线',part:'eyes',note:'细弧勾勒 · 眼尾加深',
    set:{shadowStyle:'haze',shadowAmount:.47,shadowColor:'#794334',
      lowerShadowStyle:'almond',lowerShadowAmount:.65,lowerShadowColor:'#884d40',lowerShadowSpread:.39}},
  {code:'B02',label:'日落暖橘',part:'cheeks',note:'颧骨横扫 · 鼻背暖橘',
    set:{blushStyle:'ember',blushAmount:.6,blushColor:'#e37149'}},
  {code:'B03',label:'水光鼻尖',part:'cheeks',note:'面中浅粉 · 鼻尖提亮',
    set:{blushStyle:'dew',blushAmount:.5,blushColor:'#ee8183'}}
]
export const accentFor=code=>accents.find(item=>item.code===code)
export const wearsAccent=(look,accent)=>!!accent&&Object.keys(accent.set).every(key=>look[key]===accent.set[key])
export function applyAccent(look,code){
  const accent=accentFor(code)
  if(accent)Object.assign(look,accent.set)
  return look
}
