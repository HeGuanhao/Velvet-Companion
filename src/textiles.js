import * as T from 'three'
import {garments,yarns} from './garments.js'
import {creaseShader,foldsNormal} from './creases.js'
import {resolveDyes} from './dyes.js'
import {panelFinish} from './collection.js'
import {trouserSeams} from './trousers.js'

// Small seamless height fields. The weave is evaluated once per fabric,
// independent of player dyes. Mipmaps let ribs resolve into a softer surface
// when the same garment is only a few dozen pixels tall on the desktop.
const swatches=new Map()
const TAU=2*Math.PI
const sin=x=>Math.sin(x*TAU),cos=x=>Math.cos(x*TAU)
const fract=x=>x-Math.floor(x)
const bell=(x,k)=>Math.exp(-k*x*x)
const ridge=(x,w)=>bell(fract(x+.5)-.5,w)
export function swatch(kind){
  if(swatches.has(kind))return swatches.get(kind)
  const n=384, data=new Uint8Array(n*n*4), h=new Float32Array(n*n)
  let seed=87
  const rand=()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296)-.5
  const rows=Array.from({length:n},rand)
  const cols=Array.from({length:n},rand)
  // Slightly uneven yarn density. Keep low and mid frequencies in their
  // own channel so small mip levels retain a material-specific grain.
  const yarn=Array.from({length:96*96},rand)
  const nap=Array.from({length:24*24},rand)
  for(let j=0;j<n;j++)for(let i=0;i<n;i++){
    const u=i/n,v=j/n,l=j*n+i
    const fluff=rand(),slub=cols[i]*.57+rows[j]*.43
    let height=0
    if(kind==='rib'){
      // Knit stitches. Two strands bend in opposite directions into a V.
      const col=u*16+.028*sin(3*v)+fluff*.017
      const x=fract(col)-.5
      const y=v*22+.11*cos(5*u)+.04*sin(v*4)
      const loop=ridge(y-1.32*Math.sqrt(x*x+.007),14)
      const band=cos(col/2)
      height=.45*loop+.28*band-.26*ridge(col/2,21)+.08*sin(2*y)-.34*bell(x,94)
    }else if(kind==='denim'){
      const x=u*53+slub*.07,y=v*50+fluff*.052
      height=.43*cos(x-y)+.25*sin(x*2)+.17*sin(y*2)+.17*cos(2*(x-y))
    }else if(kind==='wool'){
      const x=u*49,y=v*46
      height=.27*cos(x-y)+.17*cos(x+y)+.19*sin(x*2)+.13*cos(2*y)
    }else if(kind==='silk'){
      height=.19*cos(57*u)+.13*cos(61*v)+.22*sin(26*u-21*v)
    }else{
      height=.37*cos(36*u)*cos(36*v)+.32*sin(72*u)+.21*sin(72*v)
    }
    h[l]=height+fluff*.17+slub*.22
    data[l*4]=Math.round(T.MathUtils.clamp(.50+.44*h[l]+.09*fluff,0,1)*255)
    const fibres=yarn[(j>>2)*96+(i>>2)]*.51+nap[(j>>4)*24+(i>>4)]*.23+fluff*.26
    data[l*4+3]=Math.floor(128+fibres*250)
  }
  const get=(x,y)=>h[((y+n)%n)*n+(x+n)%n]
  for(let j=0;j<n;j++)for(let i=0;i<n;i++){
    const l=(j*n+i)*4
    data[l+1]=Math.round(T.MathUtils.clamp(.5+(get(i-1,j)-get(i+1,j))*.28,0,1)*255)
    data[l+2]=Math.round(T.MathUtils.clamp(.5+(get(i,j-1)-get(i,j+1))*.28,0,1)*255)
  }
  const tex=new T.DataTexture(data,n,n)
  tex.generateMipmaps=true
  tex.wrapS=tex.wrapT=T.RepeatWrapping
  tex.magFilter=T.LinearFilter
  tex.minFilter=T.LinearMipmapLinearFilter
  tex.anisotropy=6
  tex.needsUpdate=true
  swatches.set(kind,tex)
  return tex
}

const swatchGLSL=`
  varying vec3 original;
  uniform sampler2D textile;
  uniform vec3 fabricTint;
  uniform float design;
  uniform vec3 dye_shirt,dye_tie,dye_trim,dye_bow,dye_lapel,dye_metal;
  uniform vec3 dye_stitch,dye_side,dye_band,dye_sleeves,dye_lining,dye_panel,dye_accent;
  float threadLine(float z,float width) {
    float d=abs(fract(z+.5)-.5);
    float a=max(.0002,fwidth(z)*.55);
    return 1.-smoothstep(max(0.,width-a),width+a,d);
  }
  float rowOfStitching(float x,float y,float size){
    float w=max(fwidth(x)*.65,.0002);
    return (1.-smoothstep(max(0.,size-w),size+w,abs(x)))*threadLine(y,.31);
  }
`
// Wrap the two sleeve panels and the bodice separately. Whole, even
// repeats keep the alternating stars in phase at the inner and back seams.
// Convert the fractional position inside a cell back to local cloth units
// so a star keeps its width as the sleeve narrows towards the wrist.
const printGLSL=`
  float printMask(vec2 radial,float height,float repeats,vec2 offset){
    float pitch=design==4.?19.:design==5.?13.:39.;
    float phase=atan(radial.y,radial.x+1e-7)/6.2831853;
    vec2 cell=vec2(phase*repeats,height*pitch)+offset;
    float aspect=clamp(length(radial)*6.2831853*pitch/repeats,.66,1.55);
    if(design==1.)return smoothstep(.58,.69,sin(cell.y*3.14159));
    if(design==3.)return .52*(step(.5,fract(cell.y))+step(.5,fract(cell.x)));
    if(design==4.)cell.x+=mod(floor(cell.y),2.)*.5;
    vec2 p=fract(cell)-.5;
    p.x*=aspect;
    if(design==2.)return 1.-smoothstep(.13,.185,length(p));
    if(design==4.){
      float size=mix(.365,.526,mod(floor(cell.x)+floor(cell.y),2.));
      float edge=sqrt(abs(p.x))+sqrt(abs(p.y));
      float aa=clamp(fwidth(edge)*.59,.024,.175);
      return 1.-smoothstep(size-aa,size+aa,edge);
    }
    // A scalloped five-petal bloom with a darker centre stays legible
    // on the small companion. Filter the rim at the local pixel size.
    float r=length(p);
    float floret=cos(5.*atan(p.y,p.x+1e-7)+1.35);
    float edge=r-(.202+.046*floret);
    float aa=clamp(fwidth(edge)*.51,.008,.070);
    float rose=1.-smoothstep(-aa,aa,edge);
    float heart=smoothstep(.025,.109,r+.015*floret);
    return rose*(.51+.37*heart+.12*floret);
  }
`
const jacquard=(sleeves,female)=>`
  if(design>0.){
    float centerZ=${female?'.042':'.023'};
    vec2 radial=vec2(original.z-centerZ,original.x);
    float columns=${female?'design==4.?16.:design==5.?10.:30.':'design==4.?18.:design==5.?12.:34.'};
    vec2 offset=design==4.?vec2(0.,7.6):design==5.?vec2(0.,-.2):vec2(0.);
    float printAmount=printMask(radial,original.y,columns,offset);
    // Leave a matching plain yoke above the last complete row. At the
    // neck a cylindrical layout would pinch the petals into the collar.
    if(design>=4.){
      float yoke=${female?'1.331':'1.388'};
      printAmount*=1.-smoothstep(yoke-.007,yoke+.007,original.y);
    }
    ${sleeves?`
    // Cross-fade coverage at the armhole, not the angular coordinates.
    float sleeveColumns=design==4.?8.:design==5.?6.:14.;
    float sleevePrint=printMask(sleeveCoord.yz,frameCloth.x,sleeveColumns,vec2(.5,0.));
    printAmount=mix(printAmount,sleevePrint,smoothstep(.32,.49,sleeveCoord.w));`:''}
    vec3 ink=dot(fabricTint,vec3(.3,.55,.15))>.42?vec3(.23,.08,.11):vec3(.87,.73,.67);
    if(design==4.)ink=vec3(.67,.43,.21);
    if(design==5.)ink=vec3(.97,.72,.64);
    diffuseColor.rgb=mix(diffuseColor.rgb,ink,printAmount*(design==4.?.73:design==5.?.85:.68));
  }
`
const placket=`
  // Keep the shirt's UV-registered narrow stripes. The centre panel has a
  // bound edge, two rows of contrasting stitches and dark pearl buttons.
  float panel=abs(original.x);
  float frontPanel=smoothstep(.079,.126,original.z)*(1.-smoothstep(1.398,1.444,original.y));
  float grain=threadLine(uvCloth.x*82.,.029);
  if(design<.5)diffuseColor.rgb+=vec3(.085,.079,.084)*grain*.17*(1.-smoothstep(.32,.72,fwidth(uvCloth.x*82.)));
  float y=original.y;
  float edging=1.-smoothstep(.0125,.0148,panel);
  float seam=rowOfStitching(panel-.011,y*164.,.00065);
  float piping=1.-smoothstep(.0006,.002,abs(panel-.014));
  vec3 band=fabricTint*.78*(.71+woven.r*.55);
  diffuseColor.rgb=mix(diffuseColor.rgb,band,edging*frontPanel);
  diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.34,.283,.255),frontPanel*seam*.43);
  diffuseColor.rgb*=1.-.54*piping*frontPanel;
  vec2 pin=vec2(original.x,mod(y-.943,.089)-.0445)/.006;
  float button=(1.-smoothstep(.81,1.,length(pin)))*frontPanel;
  vec3 polish=vec3(.14,.125,.118)+vec3(.54,.47,.38)*max(0.,dot(pin,vec2(-.5,.76)));
  polish+=.26*smoothstep(.53,.71,length(pin));
  polish*=.26+.74*smoothstep(.07,.18,length(abs(pin)-vec2(.21,.0)));
  diffuseColor.rgb=mix(diffuseColor.rgb,polish,button);
`
// Use the UV islands to keep the shirt, collar, metalwork and trim
// independent from the main dye. Keep fine piping antialiased in pet mode.
const finishing={
  ...panelFinish,
  top_crew:`
    float edge=1.-smoothstep(.946,.961,original.y);
    float stitch=rowOfStitching(original.y-.958,original.x*154.,.00057);
    diffuseColor.rgb=fabricTint*(.835-.16*edge-.17*stitch);
  `,
  top_tee:`
    diffuseColor.rgb=fabricTint*.89;
  `,
  top_tux:`
    float satin=1.-smoothstep(.046,.18,luma);
    // Keep the silk bow, inner bib and brass button on separate islands.
    // The shoulder seam and the underarm use the same velvet as the body.
    float bow=step(.632,uvCloth.x)*step(uvCloth.x,.83)*step(.894,uvCloth.y);
    float ax=abs(original.x),y=original.y;
    satin*=1.-smoothstep(1.10,1.15,y);
    float frontPanel=1.-smoothstep(.085,.132,ax);
    float shirt=step(.393,uvCloth.y)*step(.38,uvCloth.x)*step(uvCloth.x,.68)*smoothstep(.24,.58,luma)*frontPanel;
    float inner=clamp((y-1.181)*.41,0.,.052);
    shirt=max(shirt,(1.-smoothstep(inner,inner+.002,ax))*smoothstep(.066,.089,original.z)*smoothstep(1.196,1.211,y));
    float brass=smoothstep(.08,.45,source.r-source.b)*smoothstep(.12,.49,source.g)*(1.-smoothstep(1.109,1.16,y));
    vec3 velvet=fabricTint*(.69+.46*luma);
    diffuseColor.rgb=mix(velvet,vec3(.009,.007,.014)+source*.19,satin);
    diffuseColor.rgb=mix(diffuseColor.rgb,dye_shirt*(.72+.14*luma),shirt);
    diffuseColor.rgb=mix(diffuseColor.rgb,dye_bow*(.79+min(.79,luma*3.7)),bow);
    // The roll is sewn in 3D around the neck. Only shade the welt that
    // sits underneath it, leaving the entire shirt stand the same colour.
    float underCollar=smoothstep(1.466,1.482,y)*(1.-smoothstep(1.484,1.49,y))*(1.-smoothstep(-.02,.0,original.z))*(1.-smoothstep(.063,.1,ax));
    diffuseColor.rgb=mix(diffuseColor.rgb,dye_lapel*.72,underCollar);
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.68,.412,.112),brass);
    float stripe=threadLine(uvCloth.x*103.,.035)*satin;
    diffuseColor.rgb+=vec3(.022,.019,.024)*stripe;
    glossy=.18*satin+.08*brass;
    protectedArea=max(satin,max(shirt,bow));
  `,
  top_blazer:`
    // Ivory bib and a pinstriped wool shell with dark bound lapels.
    float y=original.y;
    float d=abs(original.x);
    float front=smoothstep(.012,.041,original.z);
    float collar=smoothstep(1.385,1.394,y)*(1.-smoothstep(.057,.065,d));
    float inside=clamp(.002+.213*(y-1.088),.002,.063);
    float edge=d-inside;
    float bib=(1.-smoothstep(-.0018,.0018,edge))*smoothstep(1.088,1.098,y)*front;
    float lapel=(1.-smoothstep(.017,.019,abs(edge)))*smoothstep(1.095,1.153,y)*front;
    float backPanel=(1.-smoothstep(-.018,.01,original.z))*(1.-smoothstep(.088,.165,d));
    float stripe=mix(threadLine(uvCloth.x*72.,.033),threadLine(original.x*61.,.028),backPanel);
    float pipe=rowOfStitching(edge-.009,y*167.,.00061);
    diffuseColor.rgb=fabricTint*(.93+.31*stripe);
    diffuseColor.rgb*=1.-.38*lapel;
    diffuseColor.rgb*=1.-.33*(1.-smoothstep(.001,.002,d))*backPanel;
    diffuseColor.rgb+=vec3(.16,.117,.063)*lapel*pipe;
    float shirt=max(bib,collar);
    diffuseColor.rgb=mix(diffuseColor.rgb,dye_shirt*(.95+.018*threadLine(uvCloth.x*182.,.3)),shirt);
    float placket=(1.-smoothstep(.0074,.009,d))*bib;
    diffuseColor.rgb*=1.-.077*placket;
    protectedArea=max(shirt,lapel);
    glossy=.073*lapel;
  `,
  top_longcoat:`
    float shirt=smoothstep(.39,.69,source.g)*smoothstep(.69,.91,source.r);
    float bib=step(.577,uvCloth.x)*step(uvCloth.x,.769)*step(.198,uvCloth.y)*step(uvCloth.y,.397);
    float collar=step(.684,uvCloth.x)*step(uvCloth.x,.897)*step(.479,uvCloth.y)*step(uvCloth.y,.501);
    shirt=max(shirt,max(bib,collar)*smoothstep(1.114,1.135,original.y)*(1.-smoothstep(.07,.079,abs(original.x))));
    float trim=step(.838,uvCloth.x)*step(uvCloth.y,.47);
    float button=1.-smoothstep(.089,.174,source.r);
    float stripe=threadLine(uvCloth.x*75.,.034);
    diffuseColor.rgb=fabricTint*(.84+.31*source.r+.086*stripe);
    diffuseColor.rgb=mix(diffuseColor.rgb,dye_shirt*(.81+.14*luma),shirt);
    float motif=threadLine((uvCloth.x-uvCloth.y*.72)*74.,.05);
    diffuseColor.rgb=mix(diffuseColor.rgb,dye_tie*(.81+.43*motif)+vec3(.089,.062,.024)*motif,trim);
    button*=1.-shirt;
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.059,.031,.018),button*(1.-trim));
    protectedArea=max(shirt,max(trim,button));
    glossy=.16*trim+.23*button;
  `,
  top_suit:`
    // Remove the photographed tie stripe. The knot and the blade are
    // bound meshes. A matching underlay closes the seam under the knot.
    float island=step(.345,uvCloth.x)*step(uvCloth.x,.491)*step(uvCloth.y,.19)
      *step(abs(original.x),.074)*step(.044,original.z)*step(1.225,original.y);
    float inset=abs(original.x);
    float t=clamp((1.441-original.y)/.241,0.,1.);
    float width=mix(.012,.03,t)*min(1.,(1.-t)*3.23);
    float tieMask=island*(1.-smoothstep(width-.001,width+.002,inset))
      *(1.-smoothstep(1.448,1.456,original.y));
    float lining=max(island,smoothstep(.21,.42,luma));
    vec3 poplin=dye_shirt*(.84+.17*luma);
    diffuseColor.rgb=mix(diffuseColor.rgb,mix(poplin,dye_tie*.8,tieMask),lining);
    protectedArea=lining;
    glossy=.087*tieMask;
  `,
  riviera:`
    float coil=atan(abs(original.x)*.807,original.z-.034)*(102./6.283185);
    float rib=threadLine(coil,.149);
    float border=1.-smoothstep(1.019,1.022,original.y);
    float join=ridgeAt(original.y-1.022,.0016);
    diffuseColor.rgb=fabricTint*(.88-.142*rib-.157*border-.166*join);
    clothHeight+=.00127*border-.00116*join-.00065*ridgeAt(original.y-1.006,.0013);
    clothHeight+=.00038*cos(coil*6.283185)*(1.-smoothstep(.16,.48,fwidth(coil)));
  `,
  top_cami:`
    float hem=1.-smoothstep(1.018,1.021,original.y);
    float stitch=rowOfStitching(original.y-1.015,original.x*204.,.00057);
    float jacquard=clamp(luma*.45,0.,.20);
    diffuseColor.rgb=fabricTint*(.89+jacquard-.18*hem);
    diffuseColor.rgb+=vec3(.22,.15,.086)*stitch;
    glossy=.057*hem;
  `,
  top_cable:`
    // Plaited loops on the body, rib binding at neckline, cuffs and hem.
    float x=abs(original.x),y=original.y;
    float sleeve=smoothstep(.197,.244,x);
    float cuff=1.-smoothstep(.045,.049,rimGap.y);
    float collar=1.-smoothstep(.018,.021,rimGap.x);
    float hem=(1.-smoothstep(.972,.978,y))*(1.-sleeve);
    float bound=max(collar,max(cuff,hem));
    float rib=threadLine(uvCloth.x*157.,.235);
    // Aran diamonds and crossing two-ply cables, measured on the cloth
    // rather than on UV islands. Alternate over/under at each crossing.
    vec2 panel=vec2(original.x,y-.16*original.z-.13*abs(original.x));
    vec2 armPanel=vec2(frameCloth.y+.48*frameCloth.z,frameCloth.x);
    vec2 knitCoord=mix(panel,armPanel,step(.5,sleeve))*1000.;
    float pos=knitCoord.x;
    float q=mod(pos+82.,164.)-82.;
    float p=knitCoord.y;
    float edge=abs(q);
    float slope=sin(p*.036);
    float wave=22.*slope*(1.21-.21*slope*slope);
    float cordA=abs(q-wave);
    float cordB=abs(q+wave);
    float over=.82+.18*cos(p*.036);
    float diamond=max(ridgeAt(cordA,7.3)*over,ridgeAt(cordB,7.3)*(1.64-over));
    float t=edge-55.;
    float twist=8.25*sin(p*.058);
    float first=ridgeAt(t+twist,8.3)*(.85+.15*cos(p*.058));
    float last=ridgeAt(t-twist,8.3)*(.85-.15*cos(p*.058));
    float rope=max(first,last)+.15*min(first,last);
    float groove=ridgeAt(edge-31.,3.9)+ridgeAt(edge-73.,3.7);
    float rail=ridgeAt(edge-37.,5.4)+ridgeAt(edge-79.,4.5);
    float stitch=cos((p-.6*min(cordA,cordB))*.92)*.078;
    float reliefKnit=diamond+rope+.53*rail-.24*groove;
    float resolved=1.-smoothstep(2.5,11.,fwidth(pos));
    float knit=.70+.37*(diamond+rope)+.16*rail-.19*groove+stitch*diamond;
    float seam=1.-smoothstep(.22,.5,abs(sleeve-.5));
    float show=resolved*(1.-seam);
    diffuseColor.rgb=mix(fabricTint*mix(.81,knit,show),dye_trim*(.86-.24*rib),bound);
    clothHeight+=mix(.0048*(reliefKnit+stitch*diamond)*show,.0011*(1.-rib),bound);
    float thread=rowOfStitching(y-.978,original.x*156.,.0011);
    diffuseColor.rgb*=1.-.18*thread*(1.-sleeve);
    protectedArea=bound;
  `,
  bottom_wide:`
    float pin=threadLine(uvCloth.x*91.,.03);
    float pair=threadLine(uvCloth.x*91.+.168,.013);
    diffuseColor.rgb*=.86+.38*pin+.13*pair;
  `,
  bottom_dinner:`
    float side=smoothstep(.166,.212,abs(original.x));
    float stripe=(1.-smoothstep(.006,.011,abs(original.z-.023)))*side;
    diffuseColor.rgb=mix(diffuseColor.rgb*.93,dye_side*.53,stripe);
    glossy=.18*stripe;
  `,
  bottom_flare:`
    float yarn=threadLine(uvCloth.x*122.,.085);
    diffuseColor.rgb*=.82+.25*yarn+.31*luma;
  `,
  bottom_stretch:`
    float waistband=smoothstep(.914,.919,original.y);
    float seam=rowOfStitching(original.y-.922,original.x*213.,.00064);
    diffuseColor.rgb=mix(fabricTint*.957,dye_band*.66,waistband)+vec3(.19,.16,.16)*seam;
  `
}
export function dyeMaterial(mat,id,color,colors){
  const dye=mat.userData.dye??={}
  for(const [key,tint] of Object.entries(resolveDyes(id,color,colors))){
    const uniform=dye['dye_'+key]??={value:new T.Color()}
    uniform.value.set(tint)
  }
  mat.userData.tint=dye.dye_main.value
}

export function fabric(mat,id,color,pattern=0,colors={}) {
  const cut=garments[id],name=cut.finish
  const [repeat,rough,relief]=yarns[cut.yarn]
  const kind=cut.yarn==='cable'||cut.yarn==='jersey'?'rib':cut.yarn
  const top=cut.layer!=='lower'
  const denim=kind==='denim'
  const keep=cut.retain
  mat.color.set('#ffffff')
  mat.roughness=cut.sheen??(kind==='silk'?cut.cut==='tux'?.63:.695:rough)
  if(mat.normalScale&&(cut.lapel||['shirt','blouse'].includes(cut.cut)))mat.normalScale.setScalar(.22)
  if(cut.grain!=null&&mat.normalScale)mat.normalScale.setScalar(cut.grain*.27)
  const female=!cut.gender
  mat.userData.compression??={value:new T.Vector4()}
  if(mat.userData.garment!==id){
    mat.userData.garment=id
    mat.needsUpdate=true
  }
  mat.customProgramCacheKey=()=>id+'-draped'
  dyeMaterial(mat,id,color,colors)
  mat.userData.pattern??={value:0}
  mat.userData.pattern.value=pattern
  mat.onBeforeCompile=s=>{
    Object.assign(s.uniforms,mat.userData.dye)
    s.uniforms.fabricTint={value:mat.userData.tint}
    s.uniforms.design=mat.userData.pattern
    s.uniforms.textile={value:swatch(kind)}
    s.uniforms.compression=mat.userData.compression
    s.vertexShader='attribute vec4 clothFrame; attribute vec3 clothOrigin; varying vec4 frameCloth; varying vec3 original;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n original=clothOrigin; frameCloth=clothFrame;')
    if(top&&!cut.sleeveless){
      s.vertexShader='attribute vec4 sleevePanel; varying vec4 sleeveCoord;\n'+
        s.vertexShader.replace('original=clothOrigin;', 'original=clothOrigin; sleeveCoord=sleevePanel;')
      s.fragmentShader='varying vec4 sleeveCoord;\n'+s.fragmentShader
    }
    if(top){
      s.vertexShader='attribute vec2 opening; varying vec2 rimGap;\n'+s.vertexShader.replace('original=clothOrigin;', 'original=clothOrigin; rimGap=opening;')
      s.fragmentShader='varying vec2 rimGap;\n'+s.fragmentShader
    }
    const basis=name==='top_crop'?'vMapUv.y<.45?vec2(vMapUv.y,-vMapUv.x):vMapUv':'vMapUv'
    s.fragmentShader=swatchGLSL+(top?printGLSL:'')+creaseShader(top,female,cut.fold)+s.fragmentShader.replace('#include <map_fragment>',`
      #include <map_fragment>
      float crease=pressureFold(original*1000.,vec4(frameCloth.xyz*1000.,frameCloth.w));
      float clothHeight=crease*.00172;
      vec3 source=diffuseColor.rgb;
      float luma=dot(source,vec3(.27,.58,.15));
      float grainLevel=dot(fabricTint,vec3(.26,.57,.17));
      vec2 uvCloth=${basis};
      vec4 woven=texture2D(textile,uvCloth*${repeat.toFixed(1)});
      vec4 spun=texture2D(textile,uvCloth*${(repeat*(kind==='rib'?.208:.32)).toFixed(2)});
      float lintLevel=spun.a-.5;
      diffuseColor.rgb=fabricTint*${keep?'(.48+min(2.3,luma*4.65))':denim?'(.105+luma*2.35)':name==='top_shirt'?'(.78+min(1.,luma*2.16))':'(.82+.33*luma)'};
      ${denim?`
        // Recover the original golden topstitch in the neutral-tinted denim.
        float stitch=smoothstep(.013,.082,source.r-source.b*1.13)*smoothstep(.018,.12,luma);
        diffuseColor.rgb=mix(diffuseColor.rgb,dye_stitch,.8*stitch);
        diffuseColor.rgb+=vec3(.046,.045,.04)*smoothstep(.225,.58,luma);
      `:''}
      ${name==='top_crop'?`
        float cuff=smoothstep(.003,.053,source.r-source.g);
        float rib=threadLine(uvCloth.x*86.,.085);
        float knitted=threadLine(uvCloth.x*43.,.085);
        diffuseColor.rgb*=1.-.215*rib-.098*knitted;
        diffuseColor.rgb*=1.-.31*cuff;
        if(vMapUv.y<.45) {
          float inset=length((vMapUv-vec2(.991,.236))*vec2(1.79,1.));
          diffuseColor.rgb*=.8+.2*smoothstep(.107,.118,inset);
        }
      `:''}
      float protectedArea=0.;
      float glossy=0.;
      ${finishing[name]||''}
      ${!top?trouserSeams(cut):''}
      vec3 beforePattern=diffuseColor.rgb;
      ${top?jacquard(!cut.sleeveless,female):''}
      diffuseColor.rgb=mix(diffuseColor.rgb,beforePattern,protectedArea);
      ${name==='top_shirt'?placket:''}
      // Wide yarns stay legible when the fine threads mip out. Break up
      // uniform colour without projecting screen-space noise on the avatar.
      ${top&&cut.edge?`
        // Rib binding follows the true neckline. Hem stitching is measured
        // back from the opening, including the underside of each sleeve.
        {
        bool isNeck=rimGap.x<rimGap.y;
        float dst=min(rimGap.x,rimGap.y)*1000.;
        float phase=isNeck?atan(original.x,original.z-.018)*16.55:atan(frameCloth.y,frameCloth.z)*12.10;
        float bandWidth=${cut.sleeveless?cut.edge==='bias'?'8.':'13.':cut.edge==='rib'?'isNeck?19.:28.':'isNeck?15.:18.'};
        float axis=dst-bandWidth;
        float trimArea=1.-smoothstep(-.9,.9,axis);
        float ribbed=threadLine(phase,.21);
        float stitchLine=ridgeAt(axis+3.3,1.)+ridgeAt(axis+6.5,.92);
        float stitch=threadLine(phase*1.43,.32);
        float boundary=ridgeAt(axis,.96);
        float join=1.-smoothstep(.55,2.25,abs(axis));
        float thread=stitch*stitchLine;
        float ribShade=isNeck?.136:.058;
        vec3 trim=dye_trim*(.709-ribShade*ribbed+.14*thread-.11*stitchLine);
        diffuseColor.rgb=mix(diffuseColor.rgb,trim,trimArea);
        diffuseColor.rgb*=1.-.28*join-.12*ridgeAt(dst-2.,1.8);
        clothHeight+=.00155*trimArea-.00123*boundary+.00067*thread-.00056*ribbed*trimArea;
        clothHeight+=.00071*ridgeAt(dst-bandWidth-3.7,2.7);
        protectedArea=max(protectedArea,.63*trimArea);
        }
      `:''}
      float outerLayer=1.-protectedArea;
      float relief=${relief.toFixed(2)}*outerLayer*${cut.grain?.toFixed(2)??(['polo','resort'].includes(name)?'.44':cut.sleeveless?'.39':cut.lapel?'.43':kind==='silk'?'.47':kind==='cotton'?'.70':'1.')};
      crease*=outerLayer;
      clothHeight*=outerLayer;
      float lint=1.+relief*((woven.r-.5)*.78+(spun.r-.5)*.36+lintLevel*.60);
      float shade=clamp(1.+.144*min(0.,crease)+.042*max(0.,crease),.49,1.19);
      diffuseColor.rgb*=lint*shade;
      diffuseColor.rgb+=.013*max(0.,spun.r-.45+lintLevel*.43)*(1.-grainLevel)*relief;
      clothHeight+=relief*(.00066*(spun.r-.5)+.00032*lintLevel);
      ${kind==='wool'? `
        float biasThread=(uvCloth.x-uvCloth.y)*290.;
        float twill=threadLine(biasThread,.22)*(1.-smoothstep(.38,.86,fwidth(biasThread)));
        diffuseColor.rgb*=1.+.052*twill*outerLayer;
        clothHeight+=.00013*twill*outerLayer;
      `:''}
      ${kind==='cotton'? `
        float jersey=threadLine(uvCloth.y*138.,.15);
        diffuseColor.rgb*=1.+(.052*jersey-.019)*outerLayer;
        clothHeight+=jersey*.00016*outerLayer;
      `:''}
    `).replace('#include <normal_fragment_maps>',`
      #include <normal_fragment_maps>
      vec3 across=dFdx(-vViewPosition);
      vec3 down=dFdy(-vViewPosition);
      vec2 du=dFdx(uvCloth),dv=dFdy(uvCloth);
      vec3 tu=across*dv.y-down*du.y;
      vec3 tv=-across*dv.x+down*du.x;
      float normLen=max(max(dot(tu,tu),dot(tv,tv)),1.e-18);
      vec3 nap=(tu*(woven.g-.5)+tv*(woven.b-.5))*inversesqrt(normLen);
      normal=normalize(normal+relief*nap*.93);
      ${foldsNormal}
      ${name==='top_blazer'?`
        // The inner and outer vent faces wind in opposite directions.
        if(backPanel>.01&&dot(normal,vViewPosition)<0.)normal=-normal;
      `:''}
    `).replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nroughnessFactor=clamp(roughnessFactor+.19*(spun.r-.5)+.15*lintLevel-glossy,.31,.96);')
  }
}
