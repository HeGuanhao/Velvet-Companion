import {eyeTone} from './catalog.js'
import {densityShader} from './rootDensity.js'
import {fabric,dyeMaterial} from './textiles.js'
import * as T from 'three'
import {currentColors} from './dyes.js'
import {garments} from './garments.js'
import {tintEdges} from './edging.js'
import {paintFace,paintBrow} from './vanity.js'

// Makeup and micro detail in the same UV space as the head. The falloffs
// follow shape edits, lips, eyebrows and moving eyelids.
function makeup(material, {male,config,eyeY,eyes}) {
  // A fine root layer follows the surface during facial edits. It sits
  // beneath the individual fibres, well inside the outer hairline.
  const scalp=material.userData.scalp??=new T.Vector3()
  scalp.set(0,eyeY,eyes.geometry.boundingBox.max.z)
  const roots=material.userData.roots??=new T.Vector4()
  const density=material.userData.hairDensity??={value:null}
  const size=material.userData.hairSize??={value:new T.Vector4(1,1,0,0)}
  paintFace(material,config)
  material.roughness=.63
  material.customProgramCacheKey=()=> 'velvet-skin-'+male
  material.onBeforeCompile=s=>{
    s.uniforms.scalp={value:scalp}
    s.uniforms.roots={value:roots}
    s.uniforms.hairDensity=density
    s.uniforms.hairSize=size
    s.uniforms.lipTint={value:material.userData.lip}
    s.uniforms.blushTint={value:material.userData.blush}
    s.uniforms.shadowTint={value:material.userData.shadow}
    s.uniforms.lowerShadowTint={value:material.userData.lowerShadow}
    s.vertexShader='uniform vec3 scalp; varying vec3 scalpPoint;\n'+s.vertexShader
      .replace('#include <begin_vertex>','#include <begin_vertex>\n scalpPoint=(position-scalp)*1000.;')
    const common=densityShader+`
      varying vec3 scalpPoint;
      uniform vec4 roots,lipTint,blushTint,shadowTint,lowerShadowTint;
      float patchAt(vec2 p,vec2 c,vec2 width){
        vec2 v=(p-c)/width;
        return exp(-dot(v,v));
      }
      float noiseAt(vec2 p) {
        vec3 p3=fract(vec3(p.xyx)*vec3(.1031,.103,.0973));
        p3+=dot(p3,p3.yzx+33.33);
        return fract((p3.x+p3.y)*p3.z);
      }
      float pigment(vec2 p){
        vec2 i=floor(p), t=fract(p);
        t=t*t*(3.-2.*t);
        return mix(mix(noiseAt(i),noiseAt(i+vec2(1.,0.)),t.x),
          mix(noiseAt(i+vec2(0.,1.)),noiseAt(i+vec2(1.)),t.x),t.y)-.5;
      }
    `
    const skin=`
      vec2 px=vMapUv*2048.;
      float x=abs(px.y-1058.4), y=px.x;
      vec2 p=vec2(x,y);
      float h=clamp(x/42.,0.,1.);
      float upper=1832.+4.05*exp(-h*h*36.)+17.75*h*h*h;
      float lower=1885.-28.*pow(h,2.05);
      float ink=smoothstep(.022,.156,diffuseColor.r-diffuseColor.g);
      float lipstick=(1.-smoothstep(.84,1.,h))*smoothstep(upper-4.,upper+4.,y)
                    *(1.-smoothstep(lower-4.,lower+4.,y))*(.14+.86*ink);
      float hilip=smoothstep(1854.,1878.,y);
      float line=patchAt(p,vec2(0.,1853.),vec2(41.,3.6));
      vec3 col=diffuseColor.rgb;
      // Blend the selected pigment over the original light and lip relief.
      float natural=dot(col,vec3(.3,.58,.12));
      float heart=patchAt(p,vec2(9.,1847.),vec2(23.,12.));
      float colourFalloff=clamp(.46+.82*natural+.43*hilip+.12*heart,.49,1.47);
      vec3 colorLip=lipTint.rgb*colourFalloff;
      col=mix(col,colorLip,lipstick*lipTint.a);
      col*=1.-.28*line;
      float sparkle=patchAt(p,vec2(8.,1876.5),vec2(10.5,2.3));
      float wet=patchAt(p,vec2(4.,1879.),vec2(15.,4.7));
      float peaks=patchAt(p,vec2(7.,1833.),vec2(5.,2.6));
      col+=(vec3(.127,.091,.089)*sparkle+vec3(.072,.042,.048)*wet)*lipstick*(.32+lipTint.a);
      col+=vec3(.074,.043,.041)*peaks*lipTint.a;
      // Powdered cheeks, a narrow contour under each cheekbone and the
      // broad, warm transition at the temples.
      float flush=patchAt(p,vec2(97.,1773.+.094*(88.-x)),vec2(48.,29.));
      float cheek=patchAt(p,vec2(119.,1822.),vec2(46.,34.));
      float under=patchAt(p,vec2(69.,1747.),vec2(36.,16.));
      float plane=patchAt(p,vec2(106.,1755.),vec2(35.,12.));
      vec3 rouge=blushTint.rgb*(.64+1.23*natural);
      col=mix(col,rouge,flush*blushTint.a*.91);
      col*=1.-cheek*${male?'.157':'.11'};
      col+=plane*vec3(.046,.035,.037)+under*vec3(.038,.034,.031);
      float jaw=patchAt(p,vec2(142.,1860.),vec2(51.,61.));
      col*=1.-jaw*${male?'.198':'.126'};
      float nose=patchAt(p,vec2(0.,1756.),vec2(6.4,30.))+.83*patchAt(p,vec2(0.,1784.),vec2(8.1,5.6));
      float nostril=patchAt(p,vec2(13.,1798.),vec2(5.,4.5));
      float hollow=patchAt(p,vec2(19.,1756.),vec2(8.,29.));
      col*=1.-.192*nostril-.081*hollow;
      col+=vec3(.056,.044,.042)*nose;
      float lid=patchAt(p,vec2(74.,1706.),vec2(39.,13.5));
      float crease=patchAt(p,vec2(73.,1701.+.008*(x-70.)*(x-70.)),vec2(32.,3.4));
      float wing=patchAt(p,vec2(93.,1710.),vec2(15.,7.8));
      float tear=patchAt(p,vec2(46.,1719.),vec2(4.,3.1));
      float brow=patchAt(p,vec2(84.,1687.),vec2(30.,7.));
      // Soften the baked eyelid tint but keep the lash edge dark.
      float socket=patchAt(p,vec2(75.,1712.),vec2(46.,23.));
      vec3 baseSkin=texture2D(map,vec2(1752.,1058.4+sign(px.y-1058.4)*83.)/2048.).rgb*diffuse;
      col=mix(col,baseSkin*(.78+.38*natural),socket*${male?'.206':'.493'});
      // Clip the upper veil at the lash margin. The lower colour follows
      // the UV arc independently, strongest at the outer third, with an
      // unpainted tear duct and a much softer edge towards the cheek.
      float eyeU=clamp((x-73.)/30.,-1.,1.);
      float margin=1718.4-3.15*eyeU;
      float above=1.-smoothstep(margin-3.8,margin+.18,y);
      float eyePowder=clamp(.74*lid+.36*wing+.46*crease,0.,1.)*above;
      vec3 powder=shadowTint.rgb*(.58+1.08*natural);
      col=mix(col,powder,eyePowder*shadowTint.a);
      float lowerArc=1727.7-8.9*eyeU*eyeU-2.35*eyeU;
      float below=smoothstep(margin+.18,margin+3.6,y)*smoothstep(43.,59.,x)
                 *(1.-smoothstep(98.,113.,x));
      float tail=patchAt(p,vec2(94.,lowerArc),vec2(16.,6.1));
      float wash=patchAt(p,vec2(78.,lowerArc+2.),vec2(28.,6.2));
      float rim=patchAt(p,vec2(75.,lowerArc-.65),vec2(27.,2.25));
      float kohl=clamp(.49*tail+.48*wash+.28*rim,0.,.92)*below;
      vec3 lowerPowder=lowerShadowTint.rgb*(.67+1.24*natural);
      col=mix(col,lowerPowder,kohl*lowerShadowTint.a);
      // The inset line ends at the canthus. Only pigment continues onto
      // the movable outer eyelid. Follow UVs during squints and blinks.
      float corner=patchAt(p,vec2(99.,1712.-.28*(x-93.)),vec2(12.,2.9));
      float waterline=patchAt(p,vec2(78.,1709.+.004*(x-76.)*(x-76.)),vec2(29.,2.45));
      float softEdge=patchAt(p,vec2(71.,1729.),vec2(24.,3.1));
      float inner=patchAt(p,vec2(51.,1722.),vec2(7.,3.7));
      col*=1.-(crease*.127+wing*.23)*(.32+above*shadowTint.a);
      col*=1.-(.18*waterline+.32*corner)*(.45+above*shadowTint.a);
      col+=vec3(.083,.059,.047)*tear+vec3(.036,.031,.028)*brow;
      col+=(softEdge*.055+inner*.073)*vec3(1.,.76,.64)*(.59+.36*lowerShadowTint.a);
      float detail=1.-smoothstep(.62,2.8,length(fwidth(px)));
      float grain=pigment(px*1.98)+.42*pigment(px*.65);
      float pore=grain*detail;
      float striae=sin(x*2.3+sin(y*.36)+sin(x*.65))*lipstick*.042;
      col*=1.+pore*.067+striae*detail;
      // Preserve the selected complexion. Reduce the strong orange cast
      // of the room lights, leaving lips and cheeks warm.
      float warm=clamp(1.-.7*lipstick-.4*flush,0.,1.);
      col*=mix(vec3(1.),vec3(1.036,1.126,1.148),warm);
      if(roots.w>.5&&scalpPoint.y>-92.){
        float depth=-scalpPoint.z;
        float side=abs(scalpPoint.x);
        float temple=smoothstep(19.,66.,depth);
        float back=smoothstep(111.,167.,depth);
        float limit=82.+2.2*sin(side*.067)-44.*temple-117.*back;
        float ear=smoothstep(65.,74.,side)*(1.-smoothstep(10.,23.,scalpPoint.y))*(1.-smoothstep(116.,139.,depth));
        vec2 rootMap=vec2(scalpPoint.x+.66*depth,scalpPoint.y-.25*depth);
        float noise=pigment(rootMap*vec2(2.5,.57));
        vec3 outer=normalize(vec3(scalpPoint.x,.63*(scalpPoint.y+8.),scalpPoint.z+91.));
        float nearHair=shadowAt(scalpPoint+outer*3.5);
        float highHair=shadowAt(scalpPoint+outer*11.+vec3(-1.2,8.,1.6));
        float shade=(1.-.28*nearHair)*(1.-.285*highHair);
        col*=mix(vec3(1.),vec3(shade,shade*.96+.04*shade*shade,shade*.9+.1*shade*shade),smoothstep(-91.,-48.,scalpPoint.y));
        float growth=smoothstep(limit-7.,limit+4.,scalpPoint.y+4.*noise)*(1.-ear);
        // Darken only where roots meet skin. Keep a soft transition and
        // never paint across the visible forehead or the earlobe.
        float rootsAt=nearHair*nearHair*smoothstep(44.-34.*temple,64.-36.*temple,scalpPoint.y);
        growth=max(growth,(1.-ear)*rootsAt*.5);
        col=mix(col,roots.rgb*(.46+.26*noise),growth);
      }
      diffuseColor.rgb=max(vec3(0.),col);
    `
    s.fragmentShader=common+s.fragmentShader
      .replace('#include <map_fragment>','#include <map_fragment>\n'+skin)
      .replace('#include <roughnessmap_fragment>',`
        #include <roughnessmap_fragment>
        roughnessFactor=clamp(roughnessFactor-.128*nose-.051*plane-(.08+.133*lipTint.a)*lipstick+.135*pore,.39,.78);
      `)
      .replace('#include <normal_fragment_maps>',`
        #include <normal_fragment_maps>
        normal=normalize(normal+vec3(dFdx(pore),dFdy(pore),0.)*.079);
      `)
      .replace('#include <opaque_fragment>',`
        // Soften the terminator and retain warm colour in the shadows.
        float falloff=1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.);
        vec3 subsurface=diffuseColor.rgb*vec3(.15,.058,.044);
        outgoingLight=outgoingLight*.926+subsurface*(.63+.67*falloff*falloff);
        outgoingLight=outgoingLight/(1.+max(vec3(0.),outgoingLight-.69)*.44);
        #include <opaque_fragment>
      `)
  }
}

function iris(mat, male, colour) {
  mat.roughness=.54
  mat.depthWrite=true
  mat.transparent=false
  mat.side=T.FrontSide
  mat.userData.iris??=new T.Color()
  mat.userData.gaze??=new T.Vector2()
  mat.userData.iris.set(eyeTone(colour))
  mat.customProgramCacheKey=()=> 'velvet-gaze-'+male
  mat.onBeforeCompile=s=>{
    s.uniforms.irisTint={value:mat.userData.iris}
    s.uniforms.irisGaze={value:mat.userData.gaze}
    s.fragmentShader='uniform vec3 irisTint; uniform vec2 irisGaze;\n'+s.fragmentShader.replace('#include <map_fragment>',`
      if(vMapUv.x>.851&&vMapUv.y>.848)discard;
      vec2 center=vMapUv.x>.5?vec2(.706,.297):vec2(.294,.703);
      vec4 src=texture2D(map,vMapUv);
      if(src.a<.47)discard;
      vec2 q=(vMapUv-center-irisGaze-vec2(.0,.001))/${male?'.126':'.132'};
      float r=length(q);
      float theta=atan(q.y,q.x);
      float fade=1.-smoothstep(.02,.18,fwidth(r));
      float fibres=sin(theta*67.+sin(theta*10.)*2.+1.5*r)+.68*sin(theta*123.-3.*r)+.45*sin(theta*81.+r);
      float flares=.09*sin(theta*22.+r*1.8)+.08*sin(theta*11.-r);
      float limbus=1.-smoothstep(.72,1.,r);
      float striae=cos(theta*39.+sin(theta*32.+r*5.1)*1.25-r*3.5);
      float inner=sin(theta*81.+r*4.)*.016+sin(theta*9.)*.024;
      float solar=exp(-28.*(r-.56)*(r-.56));
      vec3 iris=irisTint*(.63+.34*q.y+.46*solar+flares+(fibres*.213+.121*striae)*fade);
      iris+=vec3(.062,.026,.006)*solar*(.6+.4*striae);
      iris+=vec3(.026,.017,.014)*smoothstep(.32,.83,q.y);
      iris*=.12+.88*limbus;
      iris=mix(vec3(.003,.002,.005),iris,smoothstep(.396+inner*.7,.533+inner,r));
      float rim=1.-smoothstep(.913,1.034,r);
      float edge=smoothstep(1.02,2.4,abs(q.x));
      vec3 white=mix(src.rgb,vec3(.645,.61,.601),.67)*mix(vec3(1.),vec3(.91,.76,.73),edge);
      vec3 eye=mix(white,iris,rim);
      eye*=.46+.54*smoothstep(-.793,.374,q.y);
      float cornea=1.-smoothstep(.72,1.26,r);
      eye+=cornea*vec3(.031,.037,.046)*smoothstep(-.32,-.6+1.,-q.y);
      diffuseColor.rgb=eye;
    `).replace('#include <opaque_fragment>',`
      vec2 movement=vec2(normalize(vViewPosition).x*.07,.01);
      vec2 a=(q+vec2(.315,.291)+movement)/vec2(.155,.116);
      vec2 b=(q-vec2(.41,.337)+movement)/vec2(.072,.056);
      float light=1.-smoothstep(.39,1.34,length(a));
      float glint=1.-smoothstep(.42,1.32,length(b));
      float rimlight=exp(-192.*(r-.775)*(r-.775))*smoothstep(.51,.85,q.y);
      float windowLight=exp(-84.*pow(abs(q.y+.44+.19*q.x*q.x),2.))*smoothstep(.06,.8,-q.x);
      outgoingLight*=1.-rim*(.41*(1.-smoothstep(-.89,.14,q.y))+.44*(1.-smoothstep(.34,.57,r)));
      outgoingLight+=rim*(vec3(1.27,1.32,1.47)*light+vec3(.45,.54,.64)*glint+vec3(.089,.077,.065)*rimlight
         +vec3(.052,.058,.069)*windowLight);
      #include <opaque_fragment>
    `)
  }
}

export function style(actor){
  const {root,male,config}=actor
  for(const mesh of root.children){
    if(!mesh.isMesh||mesh.name==='waves')continue
    const mat=mesh.material, name=mesh.name
    mesh.castShadow=mesh.receiveShadow=!mat.transparent
    if(name.startsWith('clothes-'))mat.side=T.DoubleSide
    if(name.startsWith('clothes-shoes')){
      mat.color.set(name.endsWith('05')?'#ddd6cd':'#28252d')
      mat.roughness=.89
      const axis=mat.userData.sockAxis??={value:new T.Vector4()}
      const a=actor.rest.LeftFoot.point,k=actor.rest.LeftLeg.point
      const d=new T.Vector3().subVectors(k,a).divideScalar(k.y-a.y)
      axis.value.set(a.x-a.y*d.x,a.z-a.y*d.z,d.x,d.z)
      mat.customProgramCacheKey=()=> 'velvet-ankle-socks'
      mat.onBeforeCompile=s=>{
        s.uniforms.legAxis=axis
        s.vertexShader='varying vec3 ankle;\n'+s.vertexShader
          .replace('#include <begin_vertex>','#include <begin_vertex>\n ankle=position;')
        s.fragmentShader='uniform vec4 legAxis; varying vec3 ankle;\n'+s.fragmentShader.replace('#include <map_fragment>',`
          vec2 p=vec2(abs(ankle.x),ankle.z)-legAxis.xy-legAxis.zw*ankle.y;
          float u=atan(p.x,p.y)*58.;
          float rib=cos(u)*(1.-smoothstep(.76,3.,fwidth(u)));
          float cuff=smoothstep(.205,.208,ankle.y);
          float hem=1.-smoothstep(.0004,.0015,abs(ankle.y-.209));
          float v=ankle.y*4400.;
          float weft=cos(v)*(1.-smoothstep(1.,3.,fwidth(v)));
          diffuseColor.rgb*=(.83+.127*rib+.04*weft)*(1.-.073*cuff-.16*hem);
        `)
      }
    }
    if(name.startsWith('hair-')){
      mat.roughness=.8
      mat.envMapIntensity=.36
      mesh.castShadow=false
    }
    if(name==='body')makeup(mat,actor)
    if(name.startsWith('eyes-'))iris(mat,male,config.eyes)
    if(name.startsWith('clothes-top_')){
      fabric(mat,name.slice(8),config.topColor,config.pattern||0,currentColors(config,name.slice(8)))
    }
    if(name.startsWith('clothes-bottom_'))fabric(mat,name.slice(8),config.bottomColor,0,currentColors(config,name.slice(8)))
    if(name.startsWith('eyelashes')){
      mat.color.set(male?'#422c25':'#291720')
      mat.opacity=male?.571:.656
      // In the two shipped UV layouts the lower lashes occupy opposite
      // ends of the map. Fade their tips without dulling the upper fringe.
      const lash=name.slice('eyelashes-'.length)
      mat.customProgramCacheKey=()=> 'velvet-lash-'+lash
      mat.onBeforeCompile=s=>{
        if(lash!=='eyelashes01'&&lash!=='eyelashes04')return
        s.fragmentShader=s.fragmentShader.replace('#include <map_fragment>',`
          #include <map_fragment>
          float lowerLash=${lash==='eyelashes01'?'smoothstep(.59,.9,vMapUv.y)':'1.-smoothstep(.034,.31,vMapUv.y)'};
          diffuseColor.a*=1.-lowerLash*${lash==='eyelashes01'?'.76':'.45'};
        `)
      }
      mat.depthWrite=false
      mat.roughness=.97
    }
    if(name.startsWith('eyebrows'))paintBrow(mat,config)
    if(name.startsWith('teeth-'))mat.color.set('#4c3036')
  }
}

// Colour changes only touch uniforms. Keep the fitted vertices, contacts
// and cached animations intact while scrubbing the colour picker.
export function recolor(actor,look,index){
  const layer=actor.fabric?.[index]?.mesh,id=look.clothes[index]
  if(!layer||layer.name!=='clothes-'+id)return false
  const c=currentColors(look,id)
  dyeMaterial(layer.material,id,c.main,c)
  if(!index){
    layer.material.userData.pattern.value=look.pattern||0
    if(actor.edging)tintEdges(actor.edging.material,c)
  }else{
    if(actor.welts)tintEdges(actor.welts.material,c)
    if(actor.hemFacing)actor.hemFacing.material.color.set(c.main).multiplyScalar(.30)
    if(actor.pleats)dyeMaterial(actor.pleats.material,id,c.main,c)
    if(garments[id].closed&&actor.seatSkirt)dyeMaterial(actor.seatSkirt.material,id,c.main,c)
  }
  return true
}
