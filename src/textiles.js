import {installSurfaces,bindClothSurface} from './surfaces.js'
import * as T from 'three'
import {garments,yarns} from './garments.js'
import {creaseShader,foldsNormal} from './creases.js'
import {resolveDyes} from './dyes.js'
import {panelFinish} from './collection.js'
import {trouserSeams} from './trousers.js'

// Blender loom swatches carry colour variation, yarn slopes and fibre tint.
// A material keeps its physical scale when the shape or the dye changes.
let loom
const swatches=new Map()
export function installLoom(library){
  if(!library||library===loom)return
  for(const swatch of swatches.values())swatch.dispose()
  swatches.clear()
  loom=library
  installSurfaces(library)
}
export function swatch(kind){
  if(swatches.has(kind))return swatches.get(kind)
  const source=loom?.get('weave_'+kind)
  const n=source?.header.size||1
  // Untextured pattern scans run before a deployment library exists.
  const data=source?source.array(Uint8Array,0,4*n*n):new Uint8Array(4).fill(128)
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

// Keep the weave at the same thread pitch through UV splits. Warp runs
// up the body, around each arm and along the front crease of each leg.
function courses(cut,kind){
  const pitch=({cotton:23,wool:27,silk:26,tweed:47,denim:32,rib:39,cable:58,jersey:26,velvet:41})[kind]
  const scale=(1000/pitch).toFixed(4)
  const top=cut.layer!=='lower'
  const rings=Math.round((top?(cut.gender?1103:949):966)/pitch)
  const angle=n=>(n/(2*Math.PI)).toFixed(7)
  const upper=top&&!cut.sleeveless,leg=!top&&!cut.closed
  const cuff=Math.round((upper?(cut.gender?433:349):471)/pitch)
  const other=upper?'sleeveCoord.yz':'frameCloth.yz'
  return `
    vec2 warpLine=vec2(atan(original.x,original.z-.026)*${angle(rings)},original.y*${scale});
    vec4 woven=texture2D(textile,warpLine);
    ${upper||leg?`
    vec2 along=vec2(atan(${other}.x,${other}.y)*${angle(cuff)},${upper?'frameCloth.x':'original.y'}*${scale});
    float atLimb=${upper?'smoothstep(.18,.72,sleeveCoord.w)':'1.-smoothstep(.72,.94,original.y)'};
    woven=mix(woven,texture2D(textile,along),atLimb);
    warpLine=atLimb>.5?along:warpLine;
    `:''}
  `
}

const swatchGLSL=`
  varying vec3 original;
  uniform sampler2D textile;
  uniform vec3 fabricTint;
  uniform float design;
  uniform vec3 dye_shirt,dye_tie,dye_trim,dye_lapel,dye_metal;
  uniform vec3 dye_stitch,dye_side,dye_band,dye_sleeves,dye_lining,dye_panel,dye_accent;
  float threadLine(float z,float width) {
    float d=abs(fract(z+.5)-.5);
    float a=max(.0002,fwidth(z)*.55);
    return 1.-smoothstep(max(0.,width-a),width+a,d);
  }
  // Integrated narrow line with a stable mean at distances smaller than
  // one pattern repeat per pixel. Safe on pinstripes and bias binding.
  float fineLine(float phase,float halfWidth){
    float reach=max(.0002,.5*fwidth(phase));
    float d=abs(fract(phase+.5)-.5);
    float area=max(0.,min(halfWidth,d+reach)-max(-halfWidth,d-reach));
    return mix(area/(2.*reach),halfWidth*2.,smoothstep(.17,.49,reach));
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
export const printGLSL=`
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
// Bind the shoulder tape to the fitted pattern. Stop at the neck edge
// and armhole, leaving a soft raised seam, even on a rotated shoulder.
const shoulderTape=(height,width)=>`
    float span=abs(original.x)/${width};
    float slope=original.z-.025+.012*span;
    float tape=smoothstep(.21,.61,span)*(1.-smoothstep(1.,1.19,span))
      *smoothstep(${height}-.076,${height}-.032,original.y);
    float stay=tape*ridgeAt(slope,.002);
    float cotton=tape*rowOfStitching(abs(slope)-.0036,original.x*198.,.00077);
    diffuseColor.rgb*=1.-.114*stay+.057*cotton;
    clothHeight+=.00065*cotton-.00053*stay;
`
const finishing={
  ...panelFinish,
  top_crew:`
    float edge=1.-smoothstep(.946,.961,original.y);
    float stitch=rowOfStitching(original.y-.958,original.x*154.,.00057);
    diffuseColor.rgb=fabricTint*(.82-.119*edge-.146*stitch);
    ${shoulderTape('1.483','.211')}
    float turn=ridgeAt(original.y-.965,.00105)*(1.-atLimb);
    float upperEdge=rowOfStitching(original.y-.962,original.x*164.,.00071);
    diffuseColor.rgb*=1.-.17*turn-.092*upperEdge;
    clothHeight+=.00038*(stitch+upperEdge)-.00049*turn;
  `,
  top_tee:`
    // Short slubs run across the jersey, never into the neck binding.
    vec4 slub=texture2D(textile,warpLine*vec2(.16,1.35));
    float loop=(slub.a-.5)+.61*(slub.r-.5);
    diffuseColor.rgb=fabricTint*(.869+.314*loop);
    clothHeight+=.00022*loop;
    ${shoulderTape('1.359','.18')}
  `,
  top_tux:`
    float satin=1.-smoothstep(.046,.18,luma);
    // Keep the inner bib and brass button on separate islands.
    // The shoulder seam and the underarm use the same velvet as the body.
    float ax=abs(original.x),y=original.y;
    // A single velvet back panel crosses two islands in the source UVs.
    // Keep the roll collar and the front bib on their own finish.
    float backVelvet=(1.-smoothstep(-.026,.03,original.z))*(1.-smoothstep(.162,.214,ax));
    satin*=(1.-smoothstep(1.10,1.15,y))*(1.-backVelvet)*(1.-atLimb);
    float frontPanel=1.-smoothstep(.085,.132,ax);
    float shirt=step(.393,uvCloth.y)*step(.38,uvCloth.x)*step(uvCloth.x,.68)*smoothstep(.24,.58,luma)*frontPanel;
    float inner=clamp((y-1.181)*.41,0.,.052);
    shirt=max(shirt,(1.-smoothstep(inner,inner+.002,ax))*smoothstep(.066,.089,original.z)*smoothstep(1.196,1.211,y));
    float brass=smoothstep(.08,.45,source.r-source.b)*smoothstep(.12,.49,source.g)*(1.-smoothstep(1.109,1.16,y));
    float vent=backVelvet*ridgeAt(ax,.0016);
    // Carry the pile over the sleeve seam. Keep the bias of the two
    // foreparts, leaving the satin facing and white bib untouched.
    vec3 velvet=fabricTint*(.677+.26*mix(min(.36,luma),.155,backVelvet)-.138*vent);
    clothHeight-=.00022*vent;
    diffuseColor.rgb=mix(velvet,vec3(.009,.007,.014)+source*.19,satin);
    diffuseColor.rgb=mix(diffuseColor.rgb,dye_shirt*(.72+.14*luma),shirt);
    // The roll is sewn in 3D around the neck. Only shade the welt that
    // sits underneath it, leaving the entire shirt stand the same colour.
    float underCollar=smoothstep(1.466,1.482,y)*(1.-smoothstep(1.484,1.49,y))*(1.-smoothstep(-.02,.0,original.z))*(1.-smoothstep(.063,.1,ax));
    diffuseColor.rgb=mix(diffuseColor.rgb,dye_lapel*.72,underCollar);
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.68,.412,.112),brass);
    float stripe=threadLine(uvCloth.x*103.,.035)*satin;
    diffuseColor.rgb+=vec3(.022,.019,.024)*stripe;
    glossy=.31*satin+.38*brass+.14*shirt;
    protectedArea=max(max(satin,shirt),max(brass,underCollar));
    // The rim, covered disc and thread are individual mesh islands.
    // A garnet/onyx button needs its own response even on a light jacket.
    if(ax>.38&&uvCloth.x>.70&&uvCloth.y<.31){
      float metal=smoothstep(.848,.872,uvCloth.x)*smoothstep(.04,.079,uvCloth.y);
      float thread=1.-smoothstep(.024,.043,uvCloth.y);
      vec3 onyx=vec3(.012,.011,.016)+fabricTint*.117;
      diffuseColor.rgb=mix(onyx,vec3(.475,.277,.098),max(brass,metal));
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.123,.081,.041),thread);
      glossy=.58-.24*thread;
      protectedArea=1.;
    }
  `,
  top_blazer:`
    // Ivory bib and a pinstriped wool shell with dark bound lapels.
    float y=original.y;
    float d=abs(original.x);
    float front=smoothstep(.012,.041,original.z);
    float collar=smoothstep(1.402,1.404,y)*(1.-smoothstep(.051,.055,d));
    float inside=clamp(.002+.213*(y-1.088),.002,.063);
    float edge=d-inside;
    float bib=(1.-smoothstep(-.0018,.0018,edge))*smoothstep(1.088,1.098,y)*front;
    float lapel=(1.-smoothstep(.017,.019,abs(edge)))*smoothstep(1.095,1.153,y)*front;
    float backPanel=(1.-smoothstep(-.018,.01,original.z))*(1.-smoothstep(.088,.165,d));
    float stripe=mix(fineLine(uvCloth.x*72.,.026),fineLine(original.x*61.,.023),backPanel);
    float dartLine=abs(d-(.083+.046*(y-1.08)));
    float shaped=ridgeAt(dartLine,.00122)*front*smoothstep(.928,.973,y)
        *(1.-smoothstep(1.156,1.211,y))*(1.-atLimb);
    clothHeight-=.00059*shaped;
    float pipe=rowOfStitching(edge-.009,y*167.,.00061);
    diffuseColor.rgb=fabricTint*(.861+.667*stripe-.14*shaped);
    diffuseColor.rgb*=1.-.38*lapel;
    diffuseColor.rgb*=1.-.33*(1.-smoothstep(.001,.002,d))*backPanel;
    diffuseColor.rgb+=mix(fabricTint,vec3(.148,.121,.112),.47)*lapel*pipe;
    clothHeight+=.00039*lapel*pipe;
    float shirt=max(bib,collar);
    diffuseColor.rgb=mix(diffuseColor.rgb,dye_shirt*(.95+.018*threadLine(uvCloth.x*182.,.3)),shirt);
    float placket=(1.-smoothstep(.0074,.009,d))*bib;
    diffuseColor.rgb*=1.-.077*placket;
    protectedArea=max(shirt,lapel);
    glossy=.098*lapel-.037*(1.-protectedArea);
  `,
  top_longcoat:`
    float shirt=smoothstep(.39,.69,source.g)*smoothstep(.69,.91,source.r);
    float bib=step(.577,uvCloth.x)*step(uvCloth.x,.769)*step(.198,uvCloth.y)*step(uvCloth.y,.397);
    float collar=step(.684,uvCloth.x)*step(uvCloth.x,.897)*step(.479,uvCloth.y)*step(uvCloth.y,.501);
    shirt=max(shirt,max(bib,collar)*smoothstep(1.114,1.135,original.y)*(1.-smoothstep(.07,.079,abs(original.x))));
    float trim=step(.838,uvCloth.x)*step(uvCloth.y,.47);
    float button=1.-smoothstep(.089,.174,source.r);
    float stripe=fineLine(uvCloth.x*75.,.034);
    float line=abs(original.x)-.102-.12*(original.y-1.055);
    float princess=(1.-atLimb)*smoothstep(.045,.092,original.z)*smoothstep(.849,.927,original.y)
       *(1.-smoothstep(1.109,1.235,original.y));
    float join=princess*ridgeAt(line,.0014);
    clothHeight+=.00057*princess*ridgeAt(line+.005,.004)-.00052*join;
    diffuseColor.rgb=fabricTint*(.837+.25*source.r+.111*stripe-.167*join);
    diffuseColor.rgb=mix(diffuseColor.rgb,dye_shirt*(.81+.14*luma),shirt);
    float motif=threadLine((uvCloth.x-uvCloth.y*.72)*74.,.05);
    diffuseColor.rgb=mix(diffuseColor.rgb,dye_tie*(.81+.43*motif)+vec3(.089,.062,.024)*motif,trim);
    button*=1.-shirt;
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.059,.031,.018),button*(1.-trim));
    protectedArea=max(shirt,max(trim,button));
    glossy=.18*trim+.23*button+.047*(1.-shirt);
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
    // The source image includes hard light across the waist. Keep its
    // low values for seams without baking that highlight into every pose.
    // Pressed worsted stays matte on broad faces. Roll a narrow welt at
    // the waist and a shallow shaping dart into each front, below the bib.
    float dart=abs(inset-(.108+.076*(original.y-1.1)));
    float fore=smoothstep(.042,.086,original.z)*smoothstep(.982,1.046,original.y)
        *(1.-smoothstep(1.228,1.31,original.y))*(1.-atLimb);
    float indent=ridgeAt(dart,.00125)*fore;
    diffuseColor.rgb=fabricTint*(.665+.376*smoothstep(.025,.208,luma)-.112*indent);
    clothHeight+=fore*.00034*ridgeAt(dart-.0034,.0029)-.00058*indent;
    diffuseColor.rgb=mix(diffuseColor.rgb,mix(poplin,dye_tie*.8,tieMask),lining);
    protectedArea=lining;
    glossy=.144*tieMask-.055*(1.-lining);
    if(inset>.38&&uvCloth.x>.23&&uvCloth.x<.326&&uvCloth.y<.117){
      diffuseColor.rgb=vec3(.012,.012,.014)+fabricTint*.215;
      glossy=.288;
      protectedArea=1.;
    }
  `,
  jacket:`
    // Cotton duck has a coarse doubled warp with a softer cross thread.
    float rollUp=fineLine(warpLine.x*5.,.169);
    float pickUp=fineLine(warpLine.y*6.,.184);
    float home=1.-frameCloth.w;
    float back=(1.-smoothstep(-.039,.019,original.z))*home;
    float yoke=original.y-1.347+.092*abs(original.x);
    float join=back*ridgeAt(yoke,.0024);
    float row=back*rowOfStitching(yoke-.0056,original.x*166.,.00089);
    float fold=ridgeAt(rimGap.y-.051,.0024)*frameCloth.w;
    float web=(rollUp-.338)*.062+(pickUp-.368)*.071;
    vec4 slub=texture2D(textile,warpLine*vec2(.512,.073));
    diffuseColor.rgb*=1.026+web+.287*(slub.a-.5)-.182*join+.20*row-.198*fold;
    float upperFlap=step(1.125,original.y);
    float centre=mix(.117,.106,upperFlap);
    float seamGap=abs(original.x)-centre;
    float openEdge=original.y-mix(1.012,1.23,upperFlap)-mix(.086,-.046,upperFlap)*seamGap;
    float flap=home*smoothstep(.078,.105,original.z)*(1.-smoothstep(.047,.058,abs(seamGap)));
    float turn=rowOfStitching(openEdge,original.x*213.,.00087)*flap;
    diffuseColor.rgb*=1.+.42*turn-.146*flap*ridgeAt(openEdge+.004,.0025);
    clothHeight+=.00056*row-.00063*join-.00074*fold+.00026*web+.00032*turn;
    glossy=-.041+.04*(rollUp-.338);
  `,
  blouse:`
    // Satin catches the light along the warp. Folded button stand and
    // cuff seams stay on their respective pattern pieces when posed.
    float outside=1.-frameCloth.w;
    float rearYoke=ridgeAt(original.y-1.289+.10*abs(original.x),.0019)*
      (1.-smoothstep(-.011,.025,original.z))*outside;
    float stitch=rowOfStitching(original.y-1.283+.10*abs(original.x),original.x*171.,.00084)*
      (1.-smoothstep(-.011,.025,original.z))*outside;
    float band=1.-smoothstep(.045,.048,rimGap.y);
    float cuff=frameCloth.w*ridgeAt(rimGap.y-.046,.00188);
    float turn=frameCloth.w*rowOfStitching(rimGap.y-.043,warpLine.x*5.,.00075);
    float satinWarp=fineLine(warpLine.x*9.,.18)-.36;
    diffuseColor.rgb*=1.+.069*satinWarp+.021*band-.185*cuff-.143*rearYoke+.148*(stitch+turn);
    clothHeight+=.00074*band-.00072*(cuff+rearYoke)+.00035*(turn+stitch);
    glossy=.145-.038*band+.086*satinWarp;
  `,
  riviera:`
    float coil=atan(abs(original.x)*.807,original.z-.034)*(102./6.283185);
    float rib=fineLine(coil,.108);
    float ribTop=fineLine(coil+.43,.192);
    float border=1.-smoothstep(1.019,1.022,original.y);
    float join=ridgeAt(original.y-1.022,.0016);
    float twin=min(abs(original.y-1.007),abs(original.y-1.0115));
    float cover=rowOfStitching(twin,coil*3.,.00072);
    float cord=join+.55*border;
    diffuseColor.rgb=fabricTint*(.863-.161*rib+.064*ribTop-.185*cord+.119*cover);
    clothHeight+=.00024*cover;
    clothHeight+=.00127*border-.00116*join-.00065*ridgeAt(original.y-1.006,.0013);
    clothHeight+=-.00034*cos(coil*6.283185)*(1.-smoothstep(.16,.48,fwidth(coil)));
  `,
  top_cami:`
    float hem=1.-smoothstep(1.018,1.021,original.y);
    float stitch=rowOfStitching(original.y-1.015,original.x*204.,.00057);
    float jacquard=clamp(luma*.45,0.,.20);
    diffuseColor.rgb=fabricTint*(.89+jacquard-.18*hem);
    diffuseColor.rgb+=vec3(.22,.15,.086)*stitch;
    float line=ridgeAt(original.y-1.017,.00123);
    glossy=.147-.106*hem;
    clothHeight+=.00034*stitch-.00047*line+.00071*hem;
  `,
  top_cable:`
    // Plaited loops on the body, rib binding at neckline, cuffs and hem.
    float x=abs(original.x),y=original.y;
    float sleeve=atLimb;
    float cuff=1.-smoothstep(.045,.049,rimGap.y);
    float collar=1.-smoothstep(.018,.021,rimGap.x);
    float hem=(1.-smoothstep(.972,.978,y))*(1.-sleeve);
    float bound=max(collar,max(cuff,hem));
    float course=mix(original.x*164.,atan(sleeveCoord.y,sleeveCoord.z)*12.73,sleeve);
    float rib=fineLine(course,.245);
    // Aran diamonds and crossing two-ply cables, measured on the cloth
    // rather than on UV islands. Alternate over/under at each crossing.
    vec2 panel=vec2(original.x,y-.16*original.z-.13*abs(original.x));
    // Close three evenly-spaced cable repeats around the arm. The former
    // lateral projection stretched a braid flat across the outside elbow.
    float phi=atan(sleeveCoord.y,sleeveCoord.z);
    vec2 armPanel=vec2(phi*(3.*164./6.2831853),frameCloth.x*1000.);
    vec2 knitCoord=mix(panel*1000.,armPanel,step(.5,sleeve));
    knitCoord*=vec2(mix(1.24,1.,step(.5,sleeve)),1.31);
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
    float spin=(p-.6*min(cordA,cordB))*.92;
    float stitch=cos(spin)*.089*(1.-smoothstep(1.12,2.9,fwidth(spin)));
    float loop=(woven.r-.5)*.74+.28*(spun.r-.5);
    float reliefKnit=diamond+rope+.53*rail-.24*groove+.106*loop;
    float resolved=1.-smoothstep(2.5,11.,fwidth(pos));
    float knit=.709+.277*(diamond+rope)+.132*rail-.135*groove+stitch*diamond+.049*loop;
    float seam=1.-smoothstep(.22,.5,abs(sleeve-.5));
    float idleBody=1.-.28*compression.z*(1.-sleeve)*(1.-smoothstep(1.04,1.22,y));
    float show=resolved*(1.-seam)*idleBody;
    diffuseColor.rgb=mix(fabricTint*mix(.81,knit,show),dye_trim*(.86-.24*rib),bound);
    clothHeight+=mix(.00289*(reliefKnit+stitch*diamond)*show,.0011*(1.-rib),bound);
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
  const kind=name==='tweed'||name==='boucle'?'tweed':cut.yarn
  const top=cut.layer!=='lower'
  const denim=kind==='denim'
  const keep=cut.retain
  mat.color.set('#ffffff')
  mat.roughness=cut.sheen??(kind==='silk'?.695:rough)
  if(mat.normalScale)mat.normalScale.setScalar(denim?top?.46:.14:cut.sleeveless?.24:.36)
  if(mat.normalScale&&(cut.lapel||['shirt','blouse'].includes(cut.cut)))mat.normalScale.setScalar(.22)
  if(cut.grain!=null&&mat.normalScale)mat.normalScale.setScalar(kind==='velvet'?.052:cut.grain*.27)
  const female=!cut.gender
  mat.userData.compression??={value:new T.Vector4()}
  mat.userData.bendAxes??={value:new T.Vector4(0,1,0,1)}
  if(mat.userData.garment!==id){
    mat.userData.garment=id
    mat.needsUpdate=true
  }
  mat.defaultAttributeValues={...mat.defaultAttributeValues,seamDepth:[0],armhole:[48],satinSeam:[130]}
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
    if(top)s.uniforms.bendAxes=mat.userData.bendAxes
    s.vertexShader='attribute vec4 clothFrame; attribute vec3 clothOrigin; varying vec4 frameCloth; varying vec3 original;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n original=clothOrigin; frameCloth=clothFrame;')
    if(cut.sleeveIsland||cut.finish==='campus'){
      s.vertexShader='attribute float armhole; varying float toSeam;\n'+s.vertexShader.replace('original=clothOrigin;','original=clothOrigin; toSeam=armhole;')
      s.fragmentShader='varying float toSeam;\n'+s.fragmentShader
    }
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
    s.fragmentShader=swatchGLSL+(top?printGLSL:'')+creaseShader(top,female,cut.fold,cut.closed)+s.fragmentShader.replace('#include <map_fragment>',`
      #include <map_fragment>
      float crease=pressureFold(original*1000.,vec4(frameCloth.xyz*1000.,frameCloth.w));
      ${kind==='velvet'||name==='top_suit'?`
        // Suppress ranks of horizontal folds on the canvas. A smaller
        // diagonal pull starts at the fastening, following the raised hip.
        float dartX=original.x*1000.;
        float drag=original.y*1000.-1117.-.37*abs(dartX)-.21*dartX*compression.z;
        float pinch=pleat(drag,11.2)*ridgeAt(abs(dartX)-73.,81.);
        float fronts=smoothstep(.048,.113,original.z);
        crease*=mix(.264,.982,frameCloth.w);
        crease+=(.18+.34*compression.z)*fronts*pinch*(1.-frameCloth.w);
      `:''}
      ${name==='top_longcoat'?`
        // The long, canvassed forepart hangs from the shoulder.
        // In a seat, tension moves diagonally from the hip to the button.
        float tug=pleat(1000.*(original.y-.993-.42*abs(original.x)),14.);
        float turnBack=ridgeAt(abs(original.x)-.093,.066)*smoothstep(.047,.089,original.z);
        crease=mix(.48*crease+.61*compression.z*tug*turnBack,crease,frameCloth.w);
      `:''}
      float clothHeight=crease*.00172;
      vec3 source=diffuseColor.rgb;
      float luma=dot(source,vec3(.27,.58,.15));
      float grainLevel=dot(fabricTint,vec3(.26,.57,.17));
      vec2 uvCloth=${basis};
      ${courses(cut,kind)}
      vec4 spun=texture2D(textile,uvCloth*${(repeat*.43).toFixed(2)});
      float lintLevel=mix(woven.a,spun.a,.31)-.5;
      diffuseColor.rgb=fabricTint*${keep?'(.48+min(2.3,luma*4.65))':denim?'(.105+luma*2.35)':name==='top_shirt'?'(.78+min(1.,luma*2.16))':'(.867+.239*luma)'};
      ${denim?`
        // Recover the original golden topstitch in the neutral-tinted denim.
        float stitch=smoothstep(.013,.082,source.r-source.b*1.13)*smoothstep(.018,.12,luma);
        diffuseColor.rgb=mix(diffuseColor.rgb,dye_stitch,.8*stitch);
        diffuseColor.rgb+=vec3(.046,.045,.04)*smoothstep(.225,.58,luma);
        ${top?'':`
          // Actual pocket lips and hardware replace the flat print. Fade
          // the old islands into the wash before the fly and pocket turns.
          float waist=smoothstep(${female?'.644,.769':'.723,.879'},original.y);
          float fly=1.-smoothstep(.026,.074,abs(original.x));
          float hardware=max(waist*.91,waist*fly);
          vec3 selvedge=fabricTint*(.77+.37*lintLevel+.28*(woven.r-.5)+clamp(luma-.31,-.068,.09));
          diffuseColor.rgb=mix(diffuseColor.rgb,selvedge,hardware);
        `}
      `:''}
      ${name==='top_crop'?`
        float cuff=smoothstep(.003,.053,source.r-source.g);
        // A wider pair of ribs on the body, fewer columns on the sleeve.
        float column=warpLine.x*5.;
        float rib=fineLine(column,.136);
        float knitted=fineLine(column+.231,.145);
        float ruled=1.-smoothstep(.148,.432,fwidth(column));
        float ribBody=knitted-.85*rib;
        diffuseColor.rgb*=.96-.133*rib+.048*knitted;
        clothHeight+=.000247*ribBody*ruled;
        diffuseColor.rgb*=1.-.31*cuff;
        if(vMapUv.y<.45) {
          float inset=length((vMapUv-vec2(.991,.236))*vec2(1.79,1.));
          diffuseColor.rgb*=.8+.2*smoothstep(.107,.118,inset);
        }
      `:''}
      float protectedArea=0.;
      float glossy=0.;
      ${finishing[name||cut.cut]||''}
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
      ${cut.sleeveIsland?`
        float pxSeam=max(.1,fwidth(toSeam));
        float resolvable=1.-smoothstep(3.,18.,pxSeam);
        float cavity=ridgeAt(toSeam,1.68+.23*pxSeam);
        float foldBack=ridgeAt(toSeam-3.35,2.74);
        float easeHead=ridgeAt(toSeam-10.8,8.);
        float seatLine=outerLayer*resolvable;
        diffuseColor.rgb*=1.+seatLine*(-.314*cavity+.091*foldBack-.037*easeHead);
        clothHeight+=seatLine*(-.00064*cavity+.00037*foldBack+.00085*easeHead);
      `:''}
      float relief=${(relief*(kind==='cotton'?.60:kind==='tweed'?1.6:1.)).toFixed(2)}*outerLayer*${cut.grain?.toFixed(2)??(['polo','resort'].includes(name)?'.44':cut.sleeveless?'.39':cut.lapel?'.43':kind==='silk'?'.47':kind==='cotton'?'.70':'1.')};
      crease*=outerLayer;
      clothHeight*=outerLayer;
      float lint=1.+relief*((woven.r-.5)*${kind==='tweed'?'1.31':kind==='cable'||kind==='rib'?'.91':'.69'}+(spun.r-.5)*.119+lintLevel*.42);
      float shade=clamp(1.+.144*min(0.,crease)+.042*max(0.,crease),.49,1.19);
      diffuseColor.rgb*=lint*shade;
      ${cut.closed?`
        #ifdef USE_COLOR
          // The seated pleats and rolled waistband carry local occlusion.
          diffuseColor.rgb*=clamp(vColor.r/.86,.58,1.12);
        #endif
      `:''}
      ${kind==='wool'||kind==='velvet'?`
        // Sample the dyed fibres at two different lengths. Keep the same
        // number of repeats around the arm so the side seam stays closed.
        vec4 floss=texture2D(textile,warpLine*vec2(1.,.413)+vec2(.372,.271));
        float marl=(woven.a-.5)*.68+(floss.a-.5)*.53;
        diffuseColor.rgb*=1.+outerLayer*marl*${kind==='wool'?'.795':'.647'};
      `:''}
      diffuseColor.rgb+=.009*max(0.,woven.r-.475+lintLevel*.43)*(1.-grainLevel)*relief;
      clothHeight+=relief*(.00019*(spun.r-.5)+.000097*lintLevel);
      ${kind==='wool'? `
        // A stepped thread followed by screen derivatives produced moiré
        // as the diagonal crossed the elbow. Filter the smooth ridges
        // before differentiating, losing height before losing pigment.
        float biasThread=(warpLine.x-warpLine.y)*8.;
        float footprint=fwidth(biasThread);
        float twill=cos(6.283185*biasThread)*outerLayer;
        diffuseColor.rgb*=1.+.029*twill*(1.-smoothstep(.235,.49,footprint));
        clothHeight+=.000032*twill*(1.-smoothstep(.128,.298,footprint));
      `:''}
      ${kind==='cotton'? `
        float jersey=threadLine(warpLine.y*14.,.12)*(1.-smoothstep(.16,.38,fwidth(warpLine.y*14.)));
        diffuseColor.rgb*=1.+(.052*jersey-.019)*outerLayer;
        clothHeight+=jersey*.00016*outerLayer;
      `:''}
    `).replace('#include <normal_fragment_maps>',`
      #include <normal_fragment_maps>
      vec3 across=dFdx(-vViewPosition);
      vec3 down=dFdy(-vViewPosition);
      vec2 du=dFdx(warpLine),dv=dFdy(warpLine);
      vec3 tu=across*dv.y-down*du.y;
      vec3 tv=-across*dv.x+down*du.x;
      float normLen=max(max(dot(tu,tu),dot(tv,tv)),1.e-18);
      vec3 nap=(tu*(woven.g-.5)+tv*(woven.b-.5))*inversesqrt(normLen);
      normal=normalize(normal+relief*nap*${kind==='velvet'?'.285':'.69'});
      ${foldsNormal}
      ${name==='top_blazer'?`
        // The inner and outer vent faces wind in opposite directions.
        if(backPanel>.01&&dot(normal,vViewPosition)<0.)normal=-normal;
      `:''}
    `).replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nroughnessFactor=clamp(roughnessFactor+.16*(woven.r-.5)+.12*lintLevel-glossy,.31,.96);')
    if(name==='top_suit')s.fragmentShader=s.fragmentShader.replace('#include <opaque_fragment>',`
      float rim=1.-clamp(dot(normalize(vViewPosition),normal),0.,1.);
      vec3 woolFuzz=sqrt(max(diffuseColor.rgb,vec3(0.)))*rim*rim*(.072+.036*marl);
      outgoingLight+=(woolFuzz-totalSpecular*.63)*outerLayer;
      #include <opaque_fragment>
    `)
    if(name==='top_cami')s.fragmentShader=s.fragmentShader.replace('#include <opaque_fragment>',`
      // Warp-faced satin has a long glint across the threads. Use the
      // real warp tangent in view space so it follows a turning shoulder.
      vec3 along=tv*inversesqrt(max(1.e-18,dot(tv,tv)));
      vec3 satinView=normalize(vViewPosition);
      float grazing=1.-max(dot(normal,satinView),0.);
      float silkBase=1.-clamp(abs(dot(satinView,along)),0.,1.);
      float spread=pow(silkBase,3.3);
      vec3 colour=sqrt(max(diffuseColor.rgb,vec3(0.)));
      float tilt=clamp(.43+dot(normal,vec3(-.52,.64,.13)),0.,1.);
      vec3 gleam=(.09+.67*grazing+.18*spread)*tilt*(.744+.256*spread)*colour;
      vec3 satinLight=.86*totalDiffuse+totalSpecular*(.40+.32*spread)+gleam;
      outgoingLight=mix(outgoingLight,satinLight,outerLayer*(1.-hem*.67));
      #include <opaque_fragment>
    `)
    if(kind==='velvet')s.fragmentShader=s.fragmentShader.replace('#include <opaque_fragment>',`
      // A short pile absorbs most of the broad white specular lobe.
      // Its tinted grazing reflection follows the nap on each pattern
      // piece. Correct the sign if the weave winds the other way.
      vec3 eyePile=normalize(vViewPosition);
      float pileFacing=clamp(dot(eyePile,normal),0.,1.);
      vec3 pileAxis=tv*sign(du.x*dv.y-dv.x*du.y);
      pileAxis*=inversesqrt(max(1.e-18,dot(pileAxis,pileAxis)));
      float napTilt=dot(eyePile,pileAxis);
      float sheen=pow(1.-pileFacing,1.63);
      float fleck=clamp(1.+.78*(woven.r-.5)+.35*lintLevel,.52,1.54);
      // With standing pile, the dark face and the short, luminous edge
      // survive a zoom-out. The bias follows the warp on the curved arm.
      vec3 velvetDye=sqrt(max(diffuseColor.rgb,vec3(0.)));
      float direction=clamp(.85-.33*napTilt+.17*marl,.48,1.19);
      vec3 tips=(velvetDye*.362+.006)*sheen*fleck*direction;
      float brushed=.93+.07*max(0.,dot(normal,vec3(-.23,.59,.77)));
      float slope=clamp(.736-.31*napTilt+.113*marl,.44,1.08);
      vec3 pileLight=totalDiffuse*(slope*brushed)+totalSpecular*.081+tips;
      outgoingLight=mix(outgoingLight,pileLight,outerLayer);
      #include <opaque_fragment>
    `)
    bindClothSurface(s,cut,kind)
  }
}
