import * as T from 'three'

// A raw library entry has four independent linear channels. No colour
// transform or alpha premultiplication, even when the wearer changes dye.
let bank
const tiles=new Map()
export const finishLevel={value:2}
export function installSurfaces(next){
  if(bank===next)return
  for(const {texture} of tiles.values())texture.dispose()
  tiles.clear()
  bank=next
}
export function hasSurface(name){
  return !!bank?.has('surface_'+name)
}
export function tailored(cut){
  return finishLevel.value>1 && cut.finish==='campus' && hasSurface('merino') &&
    hasSurface('welt') && hasSurface('silk') && hasSurface('cotton') && bank.has('layers_campus')
}
export function tile(name){
  if(tiles.has(name))return tiles.get(name)
  const asset=bank?.get('surface_'+name)
  if(!asset)return
  const {size:n}=asset.header
  const bytes=asset.array(Uint8Array,0,n*n*4)
  const texture=new T.DataTexture(bytes,n,n)
  texture.name='Cycles • '+name
  texture.colorSpace=T.NoColorSpace
  texture.wrapS=texture.wrapT=T.RepeatWrapping
  texture.magFilter=T.LinearFilter
  texture.minFilter=T.LinearMipmapLinearFilter
  texture.generateMipmaps=true
  texture.anisotropy=6
  texture.needsUpdate=true
  const value={...asset.header,texture}
  tiles.set(name,value)
  return value
}

// Tangent frame from the fitted, posed garment, not an axis fixed in the
// room. atan wraps by whole repeats. Work in continuous derivatives at
// the back seam and avoid normalizing a zero tangent at a panel corner.
export const threadGLSL=`
  vec3 threadNormal(vec3 unitNormal,vec2 st,vec2 xy,float strength){
    vec2 a=dFdx(st),b=dFdy(st);
    vec3 dx=dFdx(-vViewPosition),dy=dFdy(-vViewPosition);
    vec3 across=cross(dy,unitNormal),down=cross(unitNormal,dx);
    vec3 tangent=across*a.x+down*b.x;
    vec3 bitangent=across*a.y+down*b.y;
    float l=max(dot(tangent,tangent),dot(bitangent,bitangent));
    vec3 lift=(tangent*xy.x+bitangent*xy.y)*inversesqrt(max(1.e-18,l));
    float jump=max(abs(a.x),abs(b.x));
    return normalize(unitNormal+lift*strength*(1.-smoothstep(.42,.95,jump)));
  }
`
const mm=(value)=>value.toFixed(6)
const knits=new Set(['campus','petal','cloud','cocoa','cardigan','top_knit'])
export function bindClothSurface(s,cut,kind){
  const knit=knits.has(cut.finish)
  const fine=cut.finish==='cloud'||cut.finish==='cocoa'
  const campus=cut.finish==='campus'
  const petal=cut.finish==='petal'
  const bias=cut.finish==='satin'&&cut.pleat==='gore'
  if(bias){
    s.vertexShader='attribute float satinSeam; varying float dartMM;\n'+s.vertexShader
      .replace('#include <begin_vertex>','#include <begin_vertex>\n dartMM=satinSeam;')
    s.fragmentShader='varying float dartMM;\n'+s.fragmentShader
  }
  const cl=tile(fine?'welt':knit?'merino':kind)
  if(!cl||(campus&&!hasSurface('welt'))){
    s.fragmentShader='const float finishLevel=0.;\n'+s.fragmentShader
    return
  }
  if(campus)s.uniforms.ribSample={value:tile('welt').texture}
  const top=cut.layer!=='lower'
  const limb=top?!cut.sleeveless:!cut.closed
  const scale=cl.repeatMM*(fine?1.115:campus?.96:petal?1.03:1.)
  const rings=(mm0)=>mm(Math.round(mm0/scale)/(2*Math.PI))
  const interval=mm(1000/scale)
  const tube=top?'sleeveCoord.yz':'frameCloth.yz'
  const strength=knit?(fine?.42:petal?.294:.576):({silk:.19,denim:.48,velvet:.26,tweed:.62,rib:.57,cable:.54,jersey:.32})[kind]??.40
  const fuzzy=knit||['wool','cable','tweed','rib'].includes(kind)
  s.uniforms.finishLevel=finishLevel
  s.uniforms.cycleCloth={value:cl.texture}
  s.vertexShader='attribute float seamDepth; varying float knitDepth;\n'+s.vertexShader
    .replace('#include <begin_vertex>','#include <begin_vertex>\n knitDepth=seamDepth;')
  s.fragmentShader=(campus?'uniform sampler2D ribSample; ':'')+'uniform sampler2D cycleCloth; uniform float finishLevel; varying float knitDepth;\n'+s.fragmentShader
    .replace('void main() {',threadGLSL+'\nvoid main() {')
    .replace('float lint=1.+relief',`
      float useBake=step(.5,finishLevel);
      float finishMask=useBake*outerLayer;
      ${bias?`
        float edgePx=fwidth(dartMM);
        float sew=1.-smoothstep(.30,1.17+edgePx*.44,abs(dartMM));
        float allowance=1.-smoothstep(.47,3.9+edgePx*.51,abs(dartMM-3.7));
        float silkJoin=step(1.5,finishLevel)*outerLayer*(1.-smoothstep(1.4,8.7,edgePx));
        clothHeight+=silkJoin*(.00036*allowance-.00057*sew);
        diffuseColor.rgb*=1.+silkJoin*(.036*allowance-.18*sew);
      `:''}

      ${campus?`
        float stitchBand=step(1.5,finishLevel);
        float joinSpan=1.-smoothstep(.8,2.56,toSeam);
        float stitchLine=1.-smoothstep(.33,1.58,abs(toSeam-4.28));
        float grainStitch=.63+.37*cos((original.y*.69-original.z*.5)*929.);
        float drawStitch=1.-smoothstep(.0016,.0056,fwidth(original.y)+fwidth(original.z));
        clothHeight+=stitchBand*drawStitch*(.00048*stitchLine-.00082*joinSpan);
        diffuseColor.rgb*=1.+stitchBand*(.088*grainStitch*stitchLine-.248*joinSpan);
      `:''}
      vec2 materialUV=vec2(atan(original.x,original.z-.026)*${rings(top?(cut.gender?1100:930):965)},original.y*${interval});
      ${knit?`
        // Ease the shoulder over the roll. Angular coordinates alone send
        // the columns to a pole at the throat on an inclined shoulder.
        float roll=smoothstep(${cut.gender?'1.297,1.494':'1.168,1.406'},original.y);
        float onFront=1.-smoothstep(.123,.268,abs(original.x));
        float side=original.z-.023;
        float winding=atan(original.x,side+sign(side)*roll*.053*onFront);
        float neckFade=smoothstep(.002,.049,abs(side));
        materialUV.x=mix(materialUV.x,winding*${rings(cut.gender?1100:930)},neckFade*roll);
        materialUV.y+=roll*(.105-abs(side))*(.53*onFront+.26)*${interval};
      `:''}
      float raisedRib=0.;
      vec4 yarnData=texture2D(cycleCloth,materialUV);
      ${limb?`
        vec2 limbUV=vec2(atan(${tube}.x,${tube}.y+1.e-7)*${rings(top?(cut.gender?412:337):474)},
                          ${top?'frameCloth.x':'original.y'}*${interval});
        yarnData=mix(yarnData,texture2D(cycleCloth,limbUV),atLimb);
        materialUV=atLimb>.5?limbUV:materialUV;
      `:''}
      ${campus?`
        float knitCuff=(1.-smoothstep(.052,.058,rimGap.y))*smoothstep(.41,.82,sleeveCoord.w);
        float knitWaist=(1.-smoothstep(.995,1.001,original.y))*(1.-atLimb);
        float ribHere=clamp(knitCuff+knitWaist,0.,1.);
        // One-by-one ribs end on a wale-on wale at the hem and at each wrist.
        vec2 knitUV=vec2(atan(original.x,original.z-.027)*4.45634,original.y*29.5);
        vec2 turnUV=vec2(atan(sleeveCoord.y,sleeveCoord.z+1.e-7)*1.114085,frameCloth.x*29.5);
        vec4 elastic=mix(texture2D(ribSample,knitUV),texture2D(ribSample,turnUV),atLimb);
        vec2 cuffUV=mix(knitUV,turnUV,step(.5,atLimb));
        yarnData=mix(yarnData,elastic,ribHere);
        materialUV=mix(materialUV,cuffUV,step(.5,ribHere));
        float ridges=cuffUV.x*9.;
        float wale=cos(6.28318*ridges)*(1.-smoothstep(.146,.56,fwidth(ridges)));
        diffuseColor.rgb*=1.+finishMask*ribHere*(.21*wale+.063);
        float turnLine=max(ridgeAt(rimGap.y-.054,.00261)*atLimb,ridgeAt(original.y-.998,.00257)*(1.-atLimb));
        float rollOff=1.-smoothstep(.17,.475,fwidth(ridges));
        raisedRib=.235*sin(6.28318*ridges)*rollOff*ribHere;
        clothHeight-=.0016*turnLine*finishMask;
        diffuseColor.rgb*=1.-.208*turnLine*useBake;
      `:fine?`
        float columns=materialUV.x*9.;
        float stripe=cos(6.283185*columns)*(1.-smoothstep(.23,.66,fwidth(columns)));
        raisedRib=.20*sin(6.283185*columns)*(1.-smoothstep(.165,.43,fwidth(columns)));
        diffuseColor.rgb*=1.+useBake*.167*stripe;
      `:''}
      // Preserve the old dyed nap but replace the old slope, rather than
      // applying a second relief treatment to the same crossing.
      vec2 printSize=fwidth(materialUV)*${mm(cl.threads)};
      float resolvedKnit=1.-smoothstep(.17,.54,max(printSize.x,printSize.y));
      float visibleFibre=${knit?'mix(.18,1.,resolvedKnit)':'1.'};
      relief*=1.-${knit?'.977':'.89'}*useBake;
      float lint=1.+relief`)
    .replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
      float stitchAO=visibleFibre*clamp((yarnData.b-${mm(cl.avgAO)})*${fine?'.33':petal?'.287':knit?'.66':'.64'},-.56,.42);
      float selfShade=1.-useBake*clamp(knitDepth,0.,.64)*.54;
      diffuseColor.rgb*=selfShade*(1.+finishMask*stitchAO);
      // Hairline yarn highlights survive on deep dyes without whitening
      // shadows or boosting the light rig.
      ${fuzzy?`
        vec3 knitTint=sqrt(max(diffuseColor.rgb,vec3(0.)));
        diffuseColor.rgb+=finishMask*knitTint*${fine?'.009':knit?'.027':'.010'}*(.69+stitchAO);
      `:''}
    `)
    .replace('#include <metalnessmap_fragment>',`
      roughnessFactor=mix(roughnessFactor,clamp(yarnData.a-glossy,.31,.967),finishMask*${knit?'.82':'.51'});
      #include <metalnessmap_fragment>`)
    .replace('#include <normal_fragment_maps>',`
      vec3 rawKnitNormal=normal;
      #include <normal_fragment_maps>
      ${knit?'normal=normalize(mix(normal,rawKnitNormal,finishMask*.935));':''}
      vec2 slopes=(yarnData.rg*2.-1.)*visibleFibre;
      slopes.x+=raisedRib;
      normal=threadNormal(normal,materialUV,slopes,${mm(strength)}*finishMask);
    `)
    .replace('diffuseColor.rgb*=1.+outerLayer*marl*', 'diffuseColor.rgb*=1.+outerLayer*marl*(1.-.92*useBake)*')
    .replace('#include <aomap_fragment>',`#include <aomap_fragment>
      reflectedLight.indirectDiffuse*=selfShade*(1.+.42*finishMask*min(0.,stitchAO));
      reflectedLight.indirectSpecular*=selfShade;
    `)
  if(bias){
    s.fragmentShader=s.fragmentShader.replace('#include <opaque_fragment>',`
      // A long, soft satin reflection across the warp on free folds.
      vec3 silkN=normalize(vViewPosition);
      vec3 silkT=tv*inversesqrt(max(1.e-18,dot(tv,tv)));
      float bend=1.-clamp(abs(dot(silkT,silkN)),0.,1.);
      float falloff=pow(1.-max(dot(silkN,normal),0.),2.);
      float broad=clamp(dot(normal,vec3(-.51,.39,.81)),0.,1.);
      vec3 ribbon=sqrt(max(diffuseColor.rgb,vec3(0.)))*(.142*pow(bend,3.)+.224*falloff)*pow(broad,1.65);
      outgoingLight=mix(outgoingLight,.91*totalDiffuse+.78*totalSpecular+ribbon,finishMask);
      #include <opaque_fragment>
    `)
  }
  if(fuzzy&&!cut.satin&&cut.finish!=='top_suit'){
    s.fragmentShader=s.fragmentShader.replace('#include <opaque_fragment>',`
      float hairlight=pow(1.-clamp(dot(normalize(vViewPosition),normal),0.,1.),2.6);
      outgoingLight+=finishMask*(knitTint*hairlight*${knit?'.181':'.108'}*(.84+stitchAO)-totalSpecular*${knit?'.63':'.28'});
      #include <opaque_fragment>
    `)
  }
}
