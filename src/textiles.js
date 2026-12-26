import * as T from 'three'

// Small seamless height fields. The weave is evaluated once per fabric,
// independent of player dyes. Mipmaps let ribs resolve into a softer surface
// when the same garment is only a few dozen pixels tall on the desktop.
const swatches=new Map()
const TAU=2*Math.PI
const sin=x=>Math.sin(x*TAU),cos=x=>Math.cos(x*TAU)
const fract=x=>x-Math.floor(x)
const bell=(x,k)=>Math.exp(-k*x*x)
const ridge=(x,w)=>bell(fract(x+.5)-.5,w)
function swatch(kind){
  if(swatches.has(kind))return swatches.get(kind)
  const n=384, data=new Uint8Array(n*n*4), h=new Float32Array(n*n)
  let seed=87
  const rand=()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296)-.5
  const rows=Array.from({length:n},rand)
  const cols=Array.from({length:n},rand)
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
      const x=u*10,y=v*22
      height=.42*cos(2*y+Math.abs(fract(x)-.5)*6)+.15*sin(x*8)+.14*cos(x-y*2)
    }else if(kind==='silk'){
      height=.19*cos(57*u)+.13*cos(61*v)+.22*sin(26*u-21*v)
    }else{
      height=.37*cos(36*u)*cos(36*v)+.32*sin(72*u)+.21*sin(72*v)
    }
    h[l]=height+fluff*.17+slub*.22
    data[l*4]=Math.round(T.MathUtils.clamp(.50+.44*h[l]+.09*fluff,0,1)*255)
    data[l*4+3]=Math.floor(127+fluff*239)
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

const cloth={
  top_crop:        ['rib',   12.0,.76,1.07],
  top_tee:         ['cotton',16.0,.82,.81],
  top_blouse:      ['silk',  14.0,.45,.48],
  top_shirt:       ['silk',  16.0,.56,.70],
  top_crew:        ['cotton',14.0,.82,.83],
  top_suit:        ['wool',  12.0,.78,.78],
  top_jacket:      ['cotton',12.0,.83,.93],
  top_cami:        ['silk',  15.0,.448,.39],
  top_blazer:      ['wool',  14.0,.73,.79],
  top_longcoat:    ['wool',  11.0,.75,.91],
  top_cable:       ['rib',    8.0,.83,1.02],
  top_tux:         ['silk',  14.0,.53,.58],
  bottom_stretch:  ['rib',   16.0,.61,.72],
  bottom_flare:    ['wool',  12.0,.73,.77],
  bottom_wide:     ['wool',  12.0,.71,.74],
  bottom_dinner:   ['silk',  17.0,.53,.65],
  bottom_jeans:    ['denim', 11.0,.84,.88],
  bottom_shorts:   ['denim', 12.0,.82,.91],
  bottom_wash:     ['denim', 11.0,.84,.93],
  bottom_tailored: ['wool',  13.0,.78,.65],
  bottom_pencil:   ['wool',  10.0,.69,.67],
}
const swatchGLSL=`
  varying vec3 original;
  uniform sampler2D textile;
  uniform vec3 fabricTint;
  uniform float design;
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
const jacquard=`
  vec2 tile=original.xy*39.;
  float a=0.;
  if(design==1.)a=smoothstep(.58,.69,sin(tile.y*3.14159));
  if(design==2.)a=1.-smoothstep(.13,.185,length(fract(tile)-vec2(.5)));
  if(design==3.)a=.52*(step(.5,fract(tile.y)) + step(.5,fract(tile.x)));
  diffuseColor.rgb=mix(diffuseColor.rgb,dot(fabricTint,vec3(.3,.55,.15))>.42?vec3(.23,.08,.11):vec3(.87,.73,.67),.68*a);
  if(design==4.){
    vec2 cell=(original.xy+vec2(.3,.4))*19.;
    cell.x+=mod(floor(cell.y),2.)*.5;
    vec2 p=fract(cell)-.5;
    float size=mix(.365,.526,mod(floor(cell.x)+floor(cell.y),2.));
    float edge=sqrt(abs(p.x))+sqrt(abs(p.y));
    float aa=clamp(fwidth(edge)*.59,.024,.175);
    float star=1.-smoothstep(size-aa,size+aa,edge);
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.67,.43,.21),star*.73);
  }
  if(design==5.){
    float petals=0.;
    for(int k=0;k<5;k++){
      float t=float(k)*1.256637;
      vec2 p=fract(original.xy*13.+vec2(.13,-.2))-.5;
      petals=max(petals,1.-smoothstep(.118,.134,length(p-vec2(cos(t),sin(t))*.124)));
    }
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.97,.72,.64),petals*.85);
  }
`
const placket=`
  // Keep the shirt's UV-registered narrow stripes. The centre panel has a
  // bound edge, two rows of contrasting stitches and dark pearl buttons.
  float panel=abs(original.x);
  float frontPanel=smoothstep(.079,.126,original.z)*(1.-smoothstep(1.398,1.444,original.y));
  float grain=threadLine(uvCloth.x*82.,.029);
  if(design<.5)diffuseColor.rgb+=vec3(.101,.09,.104)*grain*.39;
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
  top_crew:`
    // A fine contrasting collar, sleeve binding and plain cotton chest.
    float collar=1.-smoothstep(.087,.104,length(vec2(original.x,original.z-.025)));
    collar*=smoothstep(1.357,1.392,original.y);
    float cuff=smoothstep(.326,.339,abs(original.x))*(1.-smoothstep(1.277,1.36,original.y));
    float edge=1.-smoothstep(.946,.961,original.y);
    float stitch=rowOfStitching(original.y-.958,original.x*154.,.00057);
    diffuseColor.rgb=fabricTint*(.88-.39*collar-.16*edge-.17*stitch-.16*cuff);
  `,
  top_tee:`
    float bound=1.-smoothstep(.079,.088,length(vec2(original.x,original.z-.025)));
    diffuseColor.rgb=fabricTint*(.92-.22*bound*smoothstep(1.246,1.317,original.y));
  `,
  top_tux:`
    float satin=1.-smoothstep(.046,.18,luma);
    float frontPanel=1.-smoothstep(.085,.132,abs(original.x));
    float shirt=step(.393,uvCloth.y)*step(.38,uvCloth.x)*step(uvCloth.x,.68)*smoothstep(.24,.58,luma)*frontPanel;
    float brass=smoothstep(.08,.45,source.r-source.b)*smoothstep(.12,.49,source.g);
    vec3 velvet=fabricTint*(.69+.46*luma);
    diffuseColor.rgb=mix(velvet,vec3(.009,.007,.014)+source*.19,satin);
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.91,.866,.80),shirt);
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.68,.412,.112),brass);
    float stripe=threadLine(uvCloth.x*103.,.035)*satin;
    diffuseColor.rgb+=vec3(.022,.019,.024)*stripe;
    glossy=.18*satin+.08*brass;
    protectedArea=max(satin,shirt);
  `,
  top_blazer:`
    // Ivory bib and a pinstriped wool shell with dark bound lapels.
    float y=original.y;
    float d=abs(original.x);
    float front=smoothstep(.042,.085,original.z);
    float collar=smoothstep(1.406,1.415,y)*(1.-smoothstep(.057,.065,d));
    float inside=clamp(.002+.213*(y-1.088),.002,.063);
    float edge=d-inside;
    float bib=(1.-smoothstep(-.0018,.0018,edge))*smoothstep(1.088,1.098,y)*front;
    float lapel=(1.-smoothstep(.017,.019,abs(edge)))*smoothstep(1.095,1.153,y)*front;
    float backPanel=(1.-smoothstep(-.018,.01,original.z))*(1.-smoothstep(.088,.165,d));
    float stripe=mix(threadLine(uvCloth.x*79.,.036),threadLine(original.x*61.,.028),backPanel);
    float pipe=rowOfStitching(edge-.009,y*167.,.00061);
    diffuseColor.rgb=fabricTint*(.93+.31*stripe);
    diffuseColor.rgb*=1.-.38*lapel;
    diffuseColor.rgb*=1.-.33*(1.-smoothstep(.001,.002,d))*backPanel;
    diffuseColor.rgb+=vec3(.16,.117,.063)*lapel*pipe;
    float shirt=max(bib,collar);
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.88,.77,.65)*(.82+.18*threadLine(uvCloth.x*182.,.3)),shirt);
    float placket=(1.-smoothstep(.0074,.009,d))*bib;
    diffuseColor.rgb*=1.-.115*placket;
    vec2 pin=vec2(original.x,mod(y-1.107,.041)-.0205)/.0046;
    float button=(1.-smoothstep(.84,1.,length(pin)))*placket;
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.71,.492,.21)*(.73+pin.y*.39),button);
    protectedArea=max(shirt,lapel);
    glossy=.13*lapel+.27*button;
  `,
  top_longcoat:`
    float shirt=smoothstep(.39,.69,source.g)*smoothstep(.69,.91,source.r);
    float trim=step(.838,uvCloth.x)*step(uvCloth.y,.47);
    float button=1.-smoothstep(.089,.174,source.r);
    float stripe=threadLine(uvCloth.x*75.,.034);
    diffuseColor.rgb=fabricTint*(.74+.56*source.r+.147*stripe);
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.95,.89,.81),shirt);
    float motif=threadLine((uvCloth.x-uvCloth.y*.72)*74.,.093);
    diffuseColor.rgb=mix(diffuseColor.rgb,mix(vec3(.082,.032,.035),vec3(.43,.244,.11),motif),trim);
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.059,.031,.018),button*(1.-trim));
    protectedArea=max(shirt,max(trim,button));
    glossy=.16*trim+.23*button;
  `,
  top_suit:`
    float inner=smoothstep(.097,.28,luma);
    diffuseColor.rgb=mix(diffuseColor.rgb,source*.82,inner);
    protectedArea=inner;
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
    float cuff=smoothstep(.438,.467,x)*sleeve;
    float collar=(1.-smoothstep(.17,.265,source.b))*(1.-smoothstep(.086,.14,x))*smoothstep(1.317,1.393,y);
    float hem=(1.-smoothstep(.972,.978,y))*(1.-sleeve);
    float bound=max(collar,max(cuff,hem));
    float rib=threadLine(uvCloth.x*157.,.14);
    float body=uvCloth.x*16.;
    float h=uvCloth.y*47.;
    float warp=sin(h);
    float cableX=fract(body+.5)-.5;
    float over=abs(cableX)-.155*warp;
    float under=abs(cableX)+.155*warp;
    float braid=exp(-113.*over*over)+exp(-113.*under*under);
    float crossing=.5+.5*sin(h+1.57);
    float line=exp(-130.*pow(abs(abs(cableX)-.304),2.));
    float loop=.44+.34*cos((h+abs(cableX)*4.7)*15.);
    float knit=.866+.19*min(1.,braid)-.15*line+.08*loop+.062*crossing*(braid-1.);
    knit=mix(knit,.87+.10*loop-.097*line,sleeve);
    diffuseColor.rgb=fabricTint*mix(knit,.9-.218*rib,bound);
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
    diffuseColor.rgb*=.93-.46*stripe;
    glossy=.18*stripe;
  `,
  bottom_flare:`
    float yarn=threadLine(uvCloth.x*122.,.085);
    diffuseColor.rgb*=.82+.25*yarn+.31*luma;
  `,
  bottom_stretch:`
    float waistband=smoothstep(.914,.919,original.y);
    float seam=rowOfStitching(original.y-.922,original.x*213.,.00064);
    diffuseColor.rgb=fabricTint*(.957-.29*waistband)+vec3(.19,.16,.16)*seam;
  `
}
export function fabric(mat, name, color, pattern=0) {
  const [kind,repeat,rough,relief]=cloth[name]||cloth.top_tee
  const top=name.startsWith('top_')
  const denim=kind==='denim'
  const keep=/suit|jacket|tailored/.test(name)
  mat.color.set('#ffffff')
  mat.roughness=rough
  if(mat.normalScale&&/tux|longcoat/.test(name))mat.normalScale.setScalar(.47)
  mat.customProgramCacheKey=()=>name+'-couture'
  mat.userData.tint??=new T.Color()
  mat.userData.tint.set(color)
  mat.userData.pattern??={value:0}
  mat.userData.pattern.value=pattern
  mat.onBeforeCompile=s=>{
    s.uniforms.fabricTint={value:mat.userData.tint}
    s.uniforms.design=mat.userData.pattern
    s.uniforms.textile={value:swatch(kind)}
    s.vertexShader='varying vec3 original;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n original=position;')
    const basis=name==='top_crop'?'vMapUv.y<.45?vec2(vMapUv.y,-vMapUv.x):vMapUv':'vMapUv'
    s.fragmentShader=swatchGLSL+s.fragmentShader.replace('#include <map_fragment>',`
      #include <map_fragment>
      vec3 source=diffuseColor.rgb;
      float luma=dot(source,vec3(.27,.58,.15));
      float grainLevel=dot(fabricTint,vec3(.26,.57,.17));
      vec2 uvCloth=${basis};
      vec4 woven=texture2D(textile,uvCloth*${repeat.toFixed(1)});
      diffuseColor.rgb=fabricTint*${keep?'(.48+min(2.3,luma*4.65))':denim?'(.105+luma*2.35)':name==='top_shirt'?'(.78+min(1.,luma*2.16))':'(.82+.33*luma)'};
      ${denim?`
        // Recover the original golden topstitch in the neutral-tinted denim.
        float stitch=smoothstep(.016,.12,source.r-source.b*.72)*smoothstep(.018,.12,luma);
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.71,.394,.152),.80*stitch);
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
      vec3 beforePattern=diffuseColor.rgb;
      ${top?jacquard:''}
      diffuseColor.rgb=mix(diffuseColor.rgb,beforePattern,protectedArea);
      ${name==='top_shirt'?placket:''}
      float lint=1.+(woven.r-.5)*${relief.toFixed(2)}+(woven.a-.5)*.125;
      diffuseColor.rgb*=lint;
      diffuseColor.rgb+=.014*max(0.,woven.r-.49)*(1.-grainLevel);
    `).replace('#include <normal_fragment_maps>',`
      #include <normal_fragment_maps>
      vec3 across=dFdx(-vViewPosition);
      vec3 down=dFdy(-vViewPosition);
      vec2 du=dFdx(uvCloth),dv=dFdy(uvCloth);
      vec3 tu=across*dv.y-down*du.y;
      vec3 tv=-across*dv.x+down*du.x;
      float normLen=max(max(dot(tu,tu),dot(tv,tv)),1.e-18);
      vec3 nap=(tu*(woven.g-.5)+tv*(woven.b-.5))*inversesqrt(normLen);
      normal=normalize(normal+${relief.toFixed(2)}*nap*.74);
      ${name==='top_blazer'?`
        // The inner and outer vent faces wind in opposite directions.
        if(backPanel>.01&&dot(normal,vViewPosition)<0.)normal=-normal;
      `:''}
    `).replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nroughnessFactor=clamp(roughnessFactor+.13*(woven.r-.5)-glossy,.27,.94);')
  }
}
