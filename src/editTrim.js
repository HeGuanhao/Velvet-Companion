// The ribbed facing (46), lace return (47), shoulder wrap (48) and
// check knot (49) use independent construction coordinates.
export const editTrim=`
  if(abs(edge.y-44.)<.5){
    float phase=patternXY.y*33.-patternXY.x*15.;
    float gap=abs(fract(phase+.5)-.5);
    float small=abs(gap-.121);
    float stripe=1.-smoothstep(.021,.053+.46*fwidth(phase),gap);
    float dash=1.-smoothstep(.014,.031+.27*fwidth(phase),small);
    diffuseColor.rgb=mix(tieTint,poplinTint,(.72*stripe+.31*dash)*(1.-smoothstep(.145,.58,fwidth(phase))));
  }
  if(abs(edge.y-45.)<.5){
    float edgeDist=min(edge.z,1.-edge.z);
    float rail=1.-smoothstep(.024,.045+fwidth(edgeDist),abs(edgeDist-.047));
    diffuseColor.rgb=mix(diffuseColor.rgb,panelTint,.84*rail);
  }
  if(abs(edge.y-46.)<.5||abs(edge.y-48.)<.5){
    bool wrap=edge.y>47.;
    float axis=wrap?edge.z*143.:edge.z*9.;
    float fade=1.-smoothstep(.16,.58,fwidth(axis));
    float rib=cos(axis*6.283)*fade;
    float roll=1.-smoothstep(.008,.049,abs(edge.w-.92));
    float bind=wrap?roll:1.-smoothstep(.005,.056,abs(edge.z-.88));
    diffuseColor.rgb*=.97+.136*rib+.143*(facingWeave.r-.46)-.149*bind;
  }
  if(abs(edge.y-51.)<.5){
    float seam=1.-smoothstep(.003,.021,abs(edge.w-.454));
    float needle=.073*seam*step(.45,fract(edge.z*147.));
    diffuseColor.rgb*=.93+.17*(facingWeave.r-.31)-.17*seam+needle;
  }
  if(abs(edge.y-47.)<.5){
    float tail=1.-smoothstep(.014,.042,abs(edge.w-.874));
    diffuseColor.rgb*=1.-.11*tail+.19*(facingWeave.r-.45);
    diffuseColor.rgb=mix(diffuseColor.rgb,studTint,.38*tail*step(.55,fract(edge.z*41.)));
  }
  if(abs(edge.y-49.5)<.9){
    vec2 phase=edge.zw;
    if(edge.y<49.5)phase=vec2(patternXY.x+patternXY.y,patternXY.y-patternXY.x)*12.;
    vec2 pos=abs(fract(phase+.5)-.5);
    vec2 width=.43*fwidth(phase);
    vec2 mainLine=1.-smoothstep(max(vec2(.0),.115-width),.135+width,pos);
    vec2 pin=1.-smoothstep(max(vec2(.0),.019-width),.031+width,abs(pos-.241));
    vec2 windowFade=1.-smoothstep(vec2(.12),vec2(.37),width);
    vec2 pattern=(.35*mainLine+.71*pin)*windowFade;
    diffuseColor.rgb=mix(panelTint,contrastTint,clamp(pattern.x+pattern.y,0.,1.));
    diffuseColor.rgb*=.92+.15*(facingWeave.r-.43);
  }
`
