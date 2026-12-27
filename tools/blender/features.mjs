// Authoring proportions for two original adults. Only the displacement in the
// head and upper neck is baked. Player morphs remain relative to their own save.
export function portraitBlock(look){
  const m=!!look.gender, block=structuredClone(look)
  Object.assign(block,m?{
    asian:.141, african:.089, caucasian:.77,age:.173,weight:.439,muscle:.661,
  }:{
    asian:.201, african:.127, caucasian:.672,age:.137,weight:.46,muscle:.365,
  })
  Object.assign(block.detail,m?{
    headHeart:.025,headOval:.175,headSquare:.057,headWidth:-.18,headHeight:-.225,
    faceFat:-.193,jaw:-.239,chinWidth:.228,chinHeight:-.15,chinProminence:.42,
    chinCleft:.22,cheekBones:.32,cheekVolume:-.037,
    eyeSize:.231,eyeTilt:.148,eyeOpening:.051,eyeSpacing:.018,eyeBags:-.25,eyeFold:.16,
    browAngle:.069,browHeight:-.246,browDepth:.241,
    noseWidth:-.407,noseBridge:.127,noseLength:-.138,noseDepth:.137,
    noseHump:.023,noseTip:-.067,noseTipWidth:-.168,nostrils:-.031,noseFlare:.16,
    mouthWidth:.049,upperLip:-.064,lowerLip:.124,mouthHeight:.112,mouthCorners:.163,
    cupidsBow:.22,mouthDepth:-.147,dimples:.13,neckWidth:.075
  }:{
    headHeart:.113,headOval:.33,headSquare:.063,headWidth:-.238,headHeight:-.136,
    faceFat:-.158,jaw:-.243,chinWidth:-.248,chinHeight:-.147,chinProminence:.254,
    cheekBones:.238,cheekVolume:.156,
    eyeSize:.283,eyeOpening:-.023,eyeSpacing:.131,eyeTilt:.157,eyeBags:-.464,eyeFold:.095,
    browAngle:.207,browHeight:.152,browDepth:.028,
    noseWidth:-.57,noseLength:-.174,noseBridge:-.107,noseDepth:-.107,
    noseTip:.067,noseTipWidth:-.232,nostrils:.103,noseFlare:.136,
    mouthWidth:.172,upperLip:.186,lowerLip:.24,mouthHeight:.027,
    mouthCorners:.154,cupidsBow:.025,mouthDepth:-.432,neckWidth:-.083
  })
  return block
}
