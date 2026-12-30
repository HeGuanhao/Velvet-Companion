import {carriedByHand} from './accessories.js'

// A shift only borrows its uniform. Never grant the underlying SKUs,
// write it to the player's wardrobe, or charge the player for wearing it.
export const uniforms={
  coffee:{name:'松绿咖啡馆',movement:'接杯、递出、收回',looks:[
    ['top_tee','bottom_cigarette','shoes03','#f6f0e5','#303537',{trim:'#eee0cf'}],
    ['top_crew','bottom_tailored','shoes04','#f6f0e5','#303537',{trim:'#eee0cf'}]
  ]},
  photo:{name:'象牙白画报',movement:'侧身、定格、回眸',looks:[
    ['top_blazer','bottom_palazzo','shoes04','#e2d4bd','#e0cfb6',{lapel:'#f8efe1',shirt:'#2e2425',metal:'#c29859'}],
    ['top_suit','bottom_tailored','shoes04','#d9c9ac','#d4c1a3',{lapel:'#dbd0ba',shirt:'#f7f3e9',tie:'#493a33'}]
  ]},
  show:{name:'绯红秀场',movement:'交替迈步、转身、定点亮相',looks:[
    ['top_eclipse','bottom_nuit','shoes03','#92223a','#8c1d32',{trim:'#561126',metal:'#eecca2'}],
    ['top_rider','bottom_dinner','shoes03','#852034','#171821',{lining:'#19171d',trim:'#490f1b',metal:'#d7b06c',stitch:'#db8495'}]
  ]}
}
export function jobFor(shift,gender,now=Date.now()){
  return shift?.gender===gender&&shift.until>now&&Object.hasOwn(uniforms,shift.id)?shift.id:null
}
export function uniform(original,role,workwear='uniform'){
  const spec=Object.hasOwn(uniforms,role)&&uniforms[role]
  if(!spec)return original
  const c=structuredClone(original)
  // Keep work animation and props separate from the borrowed outfit.
  // A carried bag needs the same hand as the work poses. Stow it on the
  // transient copy only. Never write work-only fields into a saved look.
  if(workwear==='own'){
    if(carriedByHand(c.handbag))delete c.handbag
    return Object.assign(c,{workRole:role,workwear:'own',pose:'idle'})
  }
  const [top,bottom,shoe,topColor,bottomColor,dyes]=spec.looks[c.gender]
  c.clothes=[top,bottom,shoe]
  c.dyes={[top]:{main:topColor,...dyes},[bottom]:{main:bottomColor}}
  Object.assign(c,{workRole:role,topColor,bottomColor,pose:'idle',pattern:0,necklace:false,
    earrings:role!=='coffee',earStyle:role==='photo'?'stud':'drop'})
  for(const key of ['handbag','eyewear','watch'])delete c[key]
  if(role==='coffee'&&!c.gender)c.hair='rehmanpolanski_hair_bun_brown'
  if(role==='photo')c.watch='classic'
  if(role==='show')c.eyewear='surf'
  return c
}
