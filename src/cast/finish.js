import * as T from 'three'
import {presets} from '../looks.js'
import {eyeTone} from '../catalog.js'
import {paintFace,hairTint} from '../vanity.js'

// Blender's undertone field already carries each character's complexion.
// Account for the two different picker neutrals in linear RGB. These gains
// are local to skin, including exposed arms and legs in the same outfit.
const whiteBalance=presets.map(({skinTint,gender})=>{
  const base=new T.Color(skinTint)
  const [r,g,b]=gender?[1.047,.991,1.044]:[1.00030,0.98855,0.94474]
  return new T.Color(r/base.r,g/base.g,b/base.b)
})

// Rest-space fields stay attached to the GNM points as the avatar moves.
// No screen-space projections or legacy 2048² MakeHuman UV addresses here.
export function paint(cast,look){
  const u=cast.u,data=cast.palette
  data.roots??=new T.Vector4()
  paintFace({userData:data,color:u.tint.value},look)
  for(const name of ['lip','shadow','lowerShadow','blush','placement','whiskerInk','ink'])u[name].value=data[name]
  u.stubble.value=data.stubble.value
  u.tint.value.set(look.skinTint||presets[look.gender].skinTint).multiply(whiteBalance[look.gender])
  u.complexion.value.set(look.complexion==='weathered'?1:look.complexion==='satin'?-1:0,
    look.skinTexture??.55,look.gender,look.eyebrows==='eyebrow013'?1:0)
  u.iris.value.set(eyeTone(look.eyes))
  const {a,b,weight,mode}=hairTint(look)
  u.root.value.copy(a)
  u.tip.value.copy(b)
  u.mixHair.value.set(weight,mode,(look.volume??.4)-presets[look.gender].volume)
}
// Trilinear filtering and mipmaps matter at this scale. Evaluating a hash
// per pixel turned skin into a moving diagonal mesh on the forehead.
let grainVolume
function skinGrain(){
  if(grainVolume)return grainVolume
  const n=64,values=new Uint8Array(n*n*n)
  let x=879589
  for(let i=0;i<values.length;i++){
    x^=x<<13;x^=x>>>17;x^=x<<5
    values[i]=x>>>24
  }
  const t=grainVolume=new T.Data3DTexture(values,n,n,n)
  t.format=T.RedFormat
  t.wrapS=t.wrapT=t.wrapR=T.RepeatWrapping
  t.magFilter=T.LinearFilter
  t.minFilter=T.LinearMipmapLinearFilter
  t.generateMipmaps=t.needsUpdate=true
  return t
}

export function uniforms(){
  const values={lip:null,shadow:null,lowerShadow:null,blush:null,placement:null,whiskerInk:null,ink:null,
    stubble:0,tint:new T.Color(),complexion:new T.Vector4(),gaze:new T.Vector2(),iris:new T.Color(),
    vellum:skinGrain(),hairDensity:null,root:new T.Color(),tip:new T.Color(),mixHair:new T.Vector3(),near:0,cut:new T.Vector4(1,1,0,0)}
  return Object.fromEntries(Object.entries(values).map(([k,value])=>[k,{value}]))
}
export function patch(material,key,u,attributes,vary,vertex,fragment,body,rough='',normal='',finish=''){
  material.customProgramCacheKey=()=> 'VelvetCast-1-'+key
  material.onBeforeCompile=s=>{
    Object.assign(s.uniforms,u)
    s.vertexShader=attributes+'\n'+vary+'\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n'+vertex)
    s.fragmentShader=vary+'\n'+fragment+'\n'+s.fragmentShader
      .replace('#include <map_fragment>','#include <map_fragment>\n'+body)
      .replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\n'+rough)
      .replace('#include <normal_fragment_maps>','#include <normal_fragment_maps>\n'+normal)
      .replace('#include <opaque_fragment>',finish+'\n#include <opaque_fragment>')
  }
  return material
}

const noise=`
float cell(vec3 point){
  vec3 q=fract(point*vec3(.1227,.1391,.1134));
  q+=dot(q,q.yxz+33.19);
  return fract((q.x+q.y)*q.z);
}
float oval(vec2 u,vec2 center,vec2 sigma){
  vec2 d=(u-center)/sigma;
  return exp(-dot(d,d));
}
`
export function flesh(u){
  const mat=new T.MeshStandardMaterial({roughness:.68,side:T.DoubleSide})
  return patch(mat,'skin',u,`
    attribute vec4 cast_tone,cast_rose,cast_info,cast_shadow;
    attribute vec3 local;attribute float occ;`,
    `varying vec4 bed,rose,info,smoke; varying vec3 restMM;varying float cavity;`,
    `cavity=occ;bed=cast_tone;rose=cast_rose;info=cast_info;smoke=cast_shadow;restMM=local;`,noise+`
    uniform vec4 lip,shadow,lowerShadow,blush,placement,whiskerInk,complexion;
    uniform vec3 tint,root,tip,mixHair;
    uniform highp sampler3D hairDensity,vellum;
    uniform vec4 cut;
    float coverage(vec3 p){
      return texture(hairDensity,(p+vec3(128.,144.,232.))/vec3(256.,288.,288.)).r;
    }
    uniform float stubble;`,
    `
    float grainScale=1.-smoothstep(.32,1.35,max(length(dFdx(restMM)),length(dFdy(restMM))));
    vec3 poreAxis=mat3(.8,-.6,0., .48,.64,-.6, .36,.48,.8)*restMM;
    float pore=texture(vellum,poreAxis*.048).r;
    float speck=texture(vellum,restMM.zxy*.024).r;
    float warmth=texture(vellum,poreAxis.yzx*.0048).r-.5;
    float veilTexture=complexion.y*(1.+.15*complexion.x);
    float relief=(pore-.5)*.040+(speck-.5)*.026;
    float weather=complexion.x;
    vec3 color=bed.rgb;
    float pigment=rose.a;
    if(restMM.y > -134. && restMM.z > -54.){
      vec2 p=vec2(abs(restMM.x),restMM.y);
      float wing=p.y-.25*(p.x-32.);
      float upper=oval(vec2(p.x,wing),vec2(34.,2.),vec2(21.,6.));
      float tail=oval(vec2(p.x,wing),vec2(49.,-.8),vec2(12.,4.));
      float lower=oval(vec2(p.x,wing),vec2(34.,-8.3),vec2(18.,2.6+5.*placement.w));
      float blushArea=oval(p,vec2(41.,-31.),vec2(22.,12.));
      if(placement.x==1.)blushArea=max(blushArea,.76*oval(p,vec2(0.,-28.),vec2(48.,8.)));
      if(placement.x==2.||placement.x==7.)blushArea=oval(p,vec2(0.,-39.),vec2(12.,8.));
      if(placement.x==3.)blushArea=oval(p,vec2(34.,-18.),vec2(22.,7.));
      if(placement.x==4.)blushArea=oval(vec2(p.x,p.y-.55*(p.x-51.)),vec2(51.,-23.),vec2(24.,10.));
      if(placement.x==5.)blushArea=oval(p,vec2(32.,-30.),vec2(15.,13.));
      if(placement.x==6.)blushArea=max(blushArea,.82*oval(p,vec2(50.,-27.),vec2(21.,17.)));
      color=mix(color,blush.rgb*.9+color*.22,blushArea*blush.a*.75);
      upper=max(upper,smoke.r);
      lower=max(lower,smoke.g);
      if(placement.y==1.)upper=max(upper,oval(p,vec2(34.,3.),vec2(23.,10.)));
      if(placement.y==2.)upper+=.73*tail;
      if(placement.y==3.)color+=shadow.a*vec3(.086,.059,.033)*oval(p,vec2(31.,3.),vec2(9.,5.));
      if(placement.y==4.)upper=1.27*upper+.55*tail;
      if(placement.z==1.)lower=max(lower,oval(vec2(p.x,wing),vec2(35.,-10.),vec2(21.,8.)));
      if(placement.z==2.||placement.z==4.||placement.z==6.){
        float pillow=oval(vec2(p.x,wing),vec2(31.,-9.),vec2(14.,2.6));
        color+=pillow*lowerShadow.a*(placement.z==2.?.145:.074);
        lower*=1.-.67*pillow;
        if(placement.z==6.)lower+=.46*oval(p,vec2(34.,-13.),vec2(17.,2.));
      }
      if(placement.z==3.)lower*=smoothstep(26.,46.,p.x);
      if(placement.z==5.)lower=oval(vec2(p.x,wing-.007*(p.x-32.)*(p.x-32.)),vec2(32.,-9.),vec2(15.,3.));
      if(placement.z==7.)lower=.43*lower+.86*oval(vec2(p.x,wing),vec2(41.,-7.5),vec2(13.,3.6));
      color=mix(color,shadow.rgb*.8+color*.15,clamp((.84*upper+.43*smoke.b)*shadow.a,0.,.88));
      color=mix(color,lowerShadow.rgb*.72+color*.19,clamp(lower*lowerShadow.a*.82,0.,.78));
      color*=1.-.57*info.x;
      color*=1.-.18*info.y;
      color*=1.-.45*smoke.a*shadow.a;
      vec3 natural=mix(color,rose.rgb,.77);
      vec3 red=mix(natural,lip.rgb*(.55+natural.r*2.2),lip.a*.82);
      float line=sin(p.x*5.7+.64*sin(p.y*1.1)+.13*p.y+.85*warmth);
      relief+=.009*line*pigment;
      color=mix(color,red*(1.+.032*line*grainScale*veilTexture),pigment);
      float mask=info.b;
      if(whiskerInk.w==3.)mask*=1.-smoothstep(19.,33.,p.x);
      if(whiskerInk.w==4.)mask*=smoothstep(-69.,-57.,p.y)*(1.-smoothstep(20.,29.,p.x));
      if(whiskerInk.w>0.){
        float veil=(whiskerInk.w==1.?.116:.59)+grainScale*(.31*smoothstep(.625,.833,speck)-.029);
        color=mix(color,whiskerInk.rgb,clamp(mask*veil*stubble,0.,.96));
      }
    }
    float grain=(.216*(pore-.5)+.128*(speck-.5))*grainScale*veilTexture*(1.+.33*complexion.z);
    color*=1.+grain*(1.+.29*weather)+warmth*veilTexture*vec3(.096,.046,.036);
    color*=tint*(1.-.085*weather);
    color*=mix(vec3(.33,.254,.218),vec3(1.),cavity);
    // Reintroduce a little of the warm diffuse bounce at grazing angles.
    // Do not tint the white shirt, metal jewellery or the sclera.
    totalEmissiveRadiance+=color*vec3(.044,.023,.016);
    // The 4 mm density field is made by the active groom. Sample on
    // both sides of the scalp so dark roots follow the cut and never
    // remain on the skin after changing or hiding the hair.
    if(cut.w>.5&&restMM.y>-150.){
      vec3 p=restMM;
      float x=abs(p.x),d=-p.z;
      vec3 outwards=normalize(vec3(p.x,.54*(p.y+17.),p.z+92.));
      float contact=coverage(p+outwards*2.3);
      float under=coverage(p-outwards*2.6);
      float above=coverage(p+outwards*8.4+vec3(0.,3.,0.));
      float tuft=cell(floor(p*vec3(2.2,.41,1.7)));
      float ear=(1.-smoothstep(3.,12.,p.y))*smoothstep(65.,74.,x)*(1.-smoothstep(107.,120.,d));
      float hairline=max(smoothstep(48.,73.,p.y),max(smoothstep(15.,39.,d)*smoothstep(42.,64.,x)*smoothstep(-56.,-29.,p.y),smoothstep(93.,129.,d)));
      float growth=smoothstep(.19,.69,.64*contact+.33*under+.062*tuft)*hairline*(1.-ear);
      if(cut.w>1.5&&complexion.z>.5){
        float occipital=smoothstep(93.,121.,d)*(1.-smoothstep(53.,79.,x));
        float fall=-123.+.012*x*x+6.*tuft;
        float nape=occipital*smoothstep(fall-6.,fall+8.,p.y);
        growth=max(growth,nape*(.87+.13*smoothstep(.01,.23,contact+under)));
      }
      color*=1.-(.239*above+.157*contact)*(1.-.48*ear);
      vec3 base=mix(root,tip,mixHair.x*(1.-.84*step(1.5,mixHair.y)));
      color=mix(color,base*(.54+.43*tuft),growth);
    }
    diffuseColor.rgb=color;
    `,`
    roughnessFactor=clamp(.525+.29*bed.a+.035*weather-.145*pigment+grain*.9,.39,.88);
    `,`
    // Height in millimetres. Its derivatives must fade with the physical
    // screen footprint, not with distance alone. This also works on hands.
    float h=relief*veilTexture*grainScale;
    vec3 dx=dFdx(-vViewPosition*1000.),dy=dFdy(-vViewPosition*1000.);
    vec3 b1=cross(dy,normal),b2=cross(normal,dx);
    float area=dot(dx,b1);
    vec3 slope=(dFdx(h)*b1+dFdy(h)*b2)*sign(area)/max(.0006,abs(area));
    normal=normalize(normal-slope/(1.+4.*length(slope)));
    `,`
    // A bounded diffuse fill for Qichuan's darker material. Measure the
    // incident light rather than final brightness, so choosing a deeper
    // skin colour does not cause the shader to brighten it back up.
    if(complexion.z>.5){
      vec3 luma=vec3(.24,.66,.10);
      vec3 incoming=reflectedLight.directDiffuse+reflectedLight.indirectDiffuse;
      float light=dot(incoming,luma)/max(.003,dot(diffuseColor.rgb,luma));
      float penumbra=(1.-smoothstep(.48,.972,light))*smoothstep(.11,.48,light);
      float head=smoothstep(-180.,-78.,restMM.y);
      vec3 fill=vec3(.244,.262,.218)*penumbra*mix(.25,1.,head);
      // Undo excess absorption under short hair. The correction follows
      // the skin rather than the lens, fades before the roots and uses
      // diffuse light only so specular highlights do not grow.
      float browPlane=oval(restMM.xy,vec2(0.,34.),vec2(51.,24.));
      browPlane*=smoothstep(9.,26.,restMM.y)*smoothstep(-35.,-4.,restMM.z);
      vec3 scatter=vec3(.209,.467,.543)*browPlane;
      // Soften strong key light on the exposed cheek without lifting
      // the opposite cheek a second time, or burning highlights to white.
      scatter-=vec3(.078,.082,.115)*smoothstep(.78,1.12,light)*(1.-browPlane);
      outgoingLight+=diffuseColor.rgb*fill+incoming*scatter;
    }
    `)
}

// A separate transparent front surface keeps the pupil deep inside the
// cornea. The same occluding lids and blink correctives cover both shells.
export function eyes(u){
  const mat=new T.MeshStandardMaterial({roughness:.76,side:T.DoubleSide})
  return patch(mat,'eyes',u,'attribute vec2 disk;','varying vec2 circle;','circle=disk;',
    'uniform vec2 gaze; uniform vec3 iris; uniform vec4 complexion;',`
    vec2 uv=circle-gaze;
    float a=atan(uv.y,uv.x),r=length(uv),m=complexion.z;
    float wavering=sin(a*9.+r*.85)+.35*sin(a*23.-r*1.17);
    float rays=.14*sin(53.*a+2.1*wavering)+.07*sin(128.*a+1.68*r+wavering);
    rays+=.09*sin(26.*a+.62*r+wavering)+.05*sin(157.*a-r*1.22);
    float stroma=smoothstep(1.77,3.53,r)*(1.-smoothstep(4.45,5.5,r));
    float pupilSize=mix(2.07,1.97,m);
    float ridge=smoothstep(pupilSize-.31,pupilSize+.41,r+.077*wavering);
    vec3 pupil=vec3(.006,.003,.003);
    vec3 bloom=iris*vec3(1.,.74,.69);
    // Shade the upper iris under the eyelid and carry a softer ring
    // around the pupil. Follow the eyeball when looking sideways.
    vec3 pigment=mix(bloom,iris*1.22,smoothstep(2.4,4.2,r));
    pigment*=mix(1.03,.785,m)*(.82+.25*smoothstep(-.69,3.5,-uv.y));
    vec3 layer=mix(pupil,pigment*(.84+.28*stroma+rays*stroma),ridge);
    float outer=smoothstep(4.25,5.47,r);
    layer*=1.-.64*outer;
    float side=smoothstep(5.85,13.97,length(circle));
    vec3 sclera=mix(vec3(.322,.261,.231),vec3(.182,.091,.075),side);
    layer=mix(layer,sclera,smoothstep(5.1,6.13,r));
    float shade=1.-mix(.66,.74,m)*smoothstep(-1.88,3.92,circle.y);
    float wet=smoothstep(-4.4,-2.1,circle.y);
    layer*=shade*(.62+.30*wet);
    diffuseColor.rgb=layer;
    totalEmissiveRadiance+=layer*(.053+.068*stroma);
    `)
}

export function cornea(u){
  const mat=new T.MeshStandardMaterial({roughness:.21,transparent:true,depthWrite:false,side:T.FrontSide})
  return patch(mat,'film',u,'attribute vec2 disk;','varying vec2 wet;','wet=disk;',
    'uniform vec2 gaze;',`
    // Two panes in the fitting-room softbox and their broad falloff.
    vec2 p=wet-.56*gaze-vec2(-1.32,1.04);
    vec2 d=abs(mat2(.978,-.208,.208,.978)*p);
    float rim=1.-smoothstep(.38,.77,length(max(vec2(0.),d*vec2(1.,1.55)-.08)));
    float panes=rim*(.72+.28*smoothstep(.01,.11,d.x));
    float bounce=exp(-.57*dot(p,p));
    float pin=1.-smoothstep(.07,.34,length(p-vec2(1.08,-.21)));
    float edge=smoothstep(5.67,13.34,length(wet));
    diffuseColor.a=min(.94,.035+.06*edge+.61*panes+.12*bounce+.41*pin);
    diffuseColor.rgb=vec3(.026,.019,.017);
    totalEmissiveRadiance+=vec3(.96,.98,1.)*(1.39*panes+.09*bounce+1.16*pin);
    `)
}

export function bristles(u,brow){
  // Fine ribbons are thinner than a pixel. A lit triangle normal made the
  // strands sparkle at random and sub-pixel edges look like black dots.
  const mat=new T.MeshBasicMaterial({side:T.DoubleSide,transparent:true,depthWrite:false,opacity:brow?.55:.79})
  mat.forceSinglePass=true
  return patch(mat,brow?'brow':'lash',u,'attribute float fiber;attribute vec3 local;',
    'varying float melanin; varying vec3 here;','melanin=fiber;here=local;',
    'uniform vec4 ink,complexion;',brow?`
    if(ink.w<=0.|| (complexion.w>.5 && here.x>0. && abs(here.x-.38*here.y-40.)<1.27))discard;
    diffuseColor.rgb=(ink.rgb*vec3(1.12,.87,.78)+vec3(.009,.005,.004))*(.59+.84*melanin)/max(ink.w,.29);
    diffuseColor.a*=.71+.29*melanin;
    `:'diffuseColor.rgb=vec3(.013,.006,.006)*(.66+melanin);')
}
