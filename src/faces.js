import {sliders} from './catalog.js'
import {presets} from './looks.js'
import {cosmetics,styleFields} from './vanity.js'

// Morph values live in the same units as the individual controls. Keep
// only the resulting detail values in the profile, never a preset index.
const styles=[
  [
    ['明艳',{}],
    ['清冷',{
      headWidth:-.249,headHeight:.014,faceFat:-.341,jaw:-.416,chinWidth:-.344,chinHeight:-.023,
      cheekVolume:-.085,cheekBones:.337,browHeight:.14,browAngle:.43,eyeTilt:.372,eyeOpening:-.293,
      eyeSpacing:-.141,eyeSize:.186,eyeFold:.14,noseLength:.006,noseDepth:.203,noseBridge:.046,
      noseWidth:-.564,mouthWidth:.033,mouthCorners:.137,upperLip:.119,lowerLip:.187,cupidsBow:.302}],
    ['柔和',{
      headWidth:-.087,headHeight:-.168,faceFat:.071,jaw:-.398,chinWidth:-.296,chinHeight:-.187,
      cheekBones:-.033,cheekVolume:.366,eyeSpacing:.124,eyeSize:.401,eyeOpening:.021,eyeTilt:-.053,
      browAngle:-.16,browHeight:.156,eyeFold:-.215,noseDepth:-.113,noseLength:-.31,noseWidth:-.479,
      noseTip:.255,mouthWidth:-.228,mouthCorners:.43,upperLip:.31,lowerLip:.36,mouthHeight:.17,
      dimples:.29}]
  ],
  [
    ['清俊',{}],
    ['英挺',{
      headWidth:-.096,headHeight:-.031,jaw:.078,chinWidth:-.04,chinHeight:-.082,faceFat:-.247,
      chinProminence:.328,cheekBones:.292,cheekVolume:-.064,eyeSize:.166,eyeOpening:-.188,
      eyeTilt:.366,eyeSpacing:-.079,browDepth:.299,browHeight:-.276,browAngle:.3,noseLength:.008,
      noseDepth:.347,noseBridge:.147,noseWidth:-.406,noseTip:-.025,mouthWidth:.071,
      mouthHeight:-.084,mouthCorners:.138,upperLip:-.041,lowerLip:.088}],
    ['温润',{
      headWidth:-.197,headHeight:-.187,jaw:-.231,chinWidth:-.309,chinHeight:-.214,faceFat:.039,
      chinProminence:.091,cheekBones:.007,cheekVolume:.217,eyeSize:.393,eyeOpening:.022,
      eyeTilt:.017,eyeSpacing:.102,browHeight:.086,browAngle:-.098,browDepth:-.069,noseDepth:.068,
      noseLength:-.277,noseBridge:-.168,noseWidth:-.535,mouthWidth:-.134,mouthHeight:.088,
      mouthCorners:.34,lowerLip:.159,upperLip:.048,dimples:.188}]
  ]
]
const keys=sliders.flatMap(([,fields],part)=>part===4?[]:fields.map(([name])=>name))
export const faces=styles.map((set,i)=>set.map(([name,shape],n)=>{
  const values={...presets[i].detail,...shape}
  const detail=Object.fromEntries(keys.filter(k=>values[k]!==undefined).map(k=>[k,values[k]]))
  return {name,detail,id:'face-'+i+'-'+n}
}))

export function faceChoice(look){
  return faces[look.gender].findIndex(({detail})=>
    keys.every(k=>(look.detail[k]??0)===(detail[k]??0)))
}

export function sculptFace(look,n){
  const target=faces[look.gender][n]
  if(!target)return
  for(const key of keys){
    if(target.detail[key]===undefined)delete look.detail[key]
    else look.detail[key]=target.detail[key]
  }
}

// A face preset changes shape only. The studio look is a separate,
// deliberate action for players bringing an older profile into this build.
const portraitFields=[
  'eyes','eyebrows','eyebrowColor','eyebrowDensity',
  'skinTint','complexion','skinTexture','beard','beardColor','stubble',
  'lowerShadowSpread',...cosmetics.flatMap(([part])=>[part+'Color',part+'Amount'])
]
export function studioPortrait(look){
  const base=presets[look.gender]
  sculptFace(look,0)
  for(const key of styleFields)delete look[key]
  for(const field of portraitFields){
    if(Object.hasOwn(base,field))look[field]=base[field]
  }
}
