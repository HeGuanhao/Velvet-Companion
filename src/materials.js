import {portraitFinish} from './portraitFinish.js'
import {powderMasks} from './powder.js'
import {eyelidShader} from './eyelids.js'
import {iris} from './iris.js'
import {bindSurface,skinShader,microSurface,dermalNormal,dermalRoughness} from './complexion.js'
import {densityShader} from './rootDensity.js'
import {fabric,dyeMaterial} from './textiles.js'
import * as T from 'three'
import {currentColors} from './dyes.js'
import {garments} from './garments.js'
import {dyeShirt} from './shirts.js'
import {tintEdges} from './edging.js'
import {paintFace,paintBrow} from './vanity.js'

// Makeup and micro detail in the same UV space as the head. The falloffs
// follow shape edits, lips, eyebrows and moving eyelids.
import {archTexture,archShader,archGLSL} from './brow.js'
import {whiskerTexture,whiskerShader} from './facialHair.js'
function makeup(material, {male,config,eyeY,eyes,atelier}) {
  const follicles=male?whiskerTexture(atelier?.get('whisker_bed')):null
  const arch=archTexture(atelier?.get('arch_'+config.eyebrows))
  material.userData.archMap??={value:null}
  material.userData.archMap.value=arch
  // A fine root layer follows the surface during facial edits. It sits
  // beneath the individual fibres, well inside the outer hairline.
  const scalp=material.userData.scalp??=new T.Vector3()
  scalp.set(0,eyeY,eyes.geometry.boundingBox.max.z)
  const roots=material.userData.roots??=new T.Vector4()
  const density=material.userData.hairDensity??={value:null}
  const size=material.userData.hairSize??={value:new T.Vector4(1,1,0,0)}
  paintFace(material,config)
  bindSurface(material,atelier?.get(male?'relief_M':'relief_F'))
  material.roughness=.63
  material.customProgramCacheKey=()=> 'velvet-skin-'+male+'-'+!!arch
  material.onBeforeCompile=s=>{
    archShader(s,material)
    if(follicles){s.uniforms.follicles={value:follicles};s.fragmentShader='uniform sampler2D follicles;\n'+s.fragmentShader}
    skinShader(s,material)
    eyelidShader(s,material)
    s.fragmentShader='uniform vec2 lidBlink;\n'+s.fragmentShader
    s.uniforms.scalp={value:scalp}
    s.uniforms.roots={value:roots}
    s.uniforms.hairDensity=density
    s.uniforms.hairSize=size
    s.uniforms.lipTint={value:material.userData.lip}
    s.uniforms.blushTint={value:material.userData.blush}
    s.uniforms.shadowTint={value:material.userData.shadow}
    s.uniforms.lowerShadowTint={value:material.userData.lowerShadow}
    s.uniforms.placement={value:material.userData.placement}
    s.vertexShader='uniform vec3 scalp; varying vec3 scalpPoint;\n'+s.vertexShader
      .replace('#include <begin_vertex>','#include <begin_vertex>\n scalpPoint=(position-scalp)*1000.;')
    const common=densityShader+`
      varying vec3 scalpPoint;
      uniform vec4 roots,lipTint,blushTint,shadowTint,lowerShadowTint;
      float patchAt(vec2 p,vec2 c,vec2 width){
        vec2 v=(p-c)/width;
        return exp(-dot(v,v));
      }
      ${powderMasks}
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
      float lower=1894.1-29.8*pow(h,2.27);
      float ink=smoothstep(.022,.156,diffuseColor.r-diffuseColor.g);
      float lipstick=(1.-smoothstep(.81,1.,h))*smoothstep(upper-4.6,upper+4.6,y)
                    *(1.-smoothstep(lower-4.6,lower+4.6,y))*(.37+.63*ink);
      float hilip=smoothstep(1851.,1878.,y);
      // These two margins have distinct UVs on either side of the mouth.
      // Occlude only the inward-facing edge. The centre retains a soft
      // highlight without a white stripe when seen in three-quarter view.
      float upperContact=patchAt(p,vec2(0.,1849.+9.5*h*h),vec2(38.,5.6));
      float lowerContact=patchAt(p,vec2(0.,1875.1-8.*h*h),vec2(38.,5.03));
      float line=max(upperContact,lowerContact);
      vec3 col=diffuseColor.rgb;
      // Blend the selected pigment over the original light and lip relief.
      float natural=dot(col,vec3(.3,.58,.12));
      float heart=patchAt(p,vec2(9.,1847.),vec2(23.,12.));
      float colourFalloff=clamp(.738+.56*natural-.106*hilip+.171*heart,.61,1.21);
      vec3 colorLip=lipTint.rgb*colourFalloff;
      // Taper pigment toward the moist centre and the thin edge of the
      // lower lip. Keep the underlying tone and fine grain at low opacity.
      float lipRim=patchAt(p,vec2(15.,1888.-14.*h*h),vec2(23.,4.9));
      float lipHeart=patchAt(p,vec2(2.,1878.),vec2(22.,5.15));
      float cupidEdge=patchAt(p,vec2(16.,upper+2.),vec2(26.,3.8));
      colorLip*=1.-.073*lipRim+.123*lipHeart-.10*h*h-.074*cupidEdge;
      col=mix(col,colorLip,lipstick*lipTint.a);
      // Shade the crease at the corners without outlining the whole mouth.
      float cornerLip=patchAt(p,vec2(31.,1861.),vec2(8.5,7.6));
      // The two lips meet here. Occlude the specular lobe on the
      // inward turn, especially when the cheek lifts in a smile.
      float tucked=lipstick*clamp(line*1.39+cornerLip*.73,0.,1.);
      col*=1.-.266*line-.115*cornerLip;
      float sparkle=patchAt(p,vec2(8.,1876.5),vec2(10.5,2.3));
      float wet=patchAt(p,vec2(4.,1879.),vec2(15.,4.7));
      float peaks=patchAt(p,vec2(7.,1833.),vec2(5.,2.6));
      col+=(vec3(.022,.013,.012)*sparkle+vec3(.026,.012,.010)*wet)*lipstick*(.22+lipTint.a);
      col+=vec3(.061,.041,.033)*peaks*lipTint.a;
      // Powdered cheeks, a narrow contour under each cheekbone and the
      // broad, warm transition at the temples.
      float flush=patchAt(p,vec2(99.,1770.+.253*(88.-x)),vec2(46.,25.));
      float cheek=patchAt(p,vec2(119.,1822.),vec2(46.,34.));
      float under=patchAt(p,vec2(69.,1747.),vec2(36.,16.));
      float plane=patchAt(p,vec2(106.,1755.),vec2(35.,12.));
      vec3 rouge=blushTint.rgb*(.64+1.23*natural);
      col=mix(col,rouge,min(1.,blushAt(p,flush))*blushTint.a*.91);
      col+=vec3(.18,.146,.126)*blushLight(p)*blushTint.a;
      float contour=patchAt(p,vec2(124.,1799.-.42*(x-115.)),vec2(46.,17.));
      col*=1.-cheek*${male?'.13':'.064'}-contour*${male?'.089':'(.052+.17*blushTint.a)'};
      col+=plane*vec3(.032,.025,.027)+under*vec3(.029,.024,.022);
      float jaw=patchAt(p,vec2(142.,1860.),vec2(51.,61.));
      float fall=patchAt(p,vec2(144.,1897.-.38*(x-117.)),vec2(68.,31.));
      col*=1.-jaw*${male?'.181':'.094'}-fall*${male?'.031':'.095'};
      float nose=.77*patchAt(p,vec2(0.,1753.),vec2(6.1,32.))+.36*patchAt(p,vec2(0.,1784.),vec2(6.4,4.3));
      float nostril=patchAt(p,vec2(13.,1798.-.27*(x-13.)),vec2(6.45,5.26));
      float hollow=patchAt(p,vec2(19.,1756.),vec2(9.8,28.));
      col*=1.-.318*nostril-.105*hollow;
      float rootLine=patchAt(p,vec2(19.,1725.),vec2(11.,25.));
      col*=1.-rootLine*.093;
      col+=vec3(.032,.024,.021)*nose;
      float lid=patchAt(p,vec2(74.,1706.),vec2(39.,13.5));
      float crease=patchAt(p,vec2(73.,1701.+.008*(x-70.)*(x-70.)),vec2(32.,3.4));
      float wing=patchAt(p,vec2(93.,1710.),vec2(15.,7.8));
      float tear=patchAt(p,vec2(46.,1719.),vec2(4.,3.1));
      float brow=patchAt(p,vec2(84.,1687.),vec2(30.,7.));
      // Soften the baked eyelid tint but keep the lash edge dark.
      float socket=patchAt(p,vec2(75.,1712.),vec2(46.,23.));
      vec3 baseSkin=texture2D(map,vec2(1752.,1058.4+sign(px.y-1058.4)*83.)/2048.).rgb*diffuse;
      col=mix(col,baseSkin*(.78+.38*natural),socket*${male?'.206':'.493'});
      ${male?`
      // Feather baked socket shading before applying the selected makeup.
      float underLid=patchAt(p,vec2(67.,1740.-.013*(x-69.)*(x-69.)),vec2(28.3,13.4));
      col=mix(col,baseSkin*(.89+.47*natural),.61*underLid);`:''}
      // Clip the upper veil at the lash margin. The lower colour follows
      // the UV arc independently, strongest at the outer third, with an
      // unpainted tear duct and a much softer edge towards the cheek.
      float eyeU=clamp((x-73.)/30.,-1.,1.);
      float margin=1718.4-3.15*eyeU;
      float above=1.-smoothstep(margin-3.8,margin+.18,y);
      float eyePowder=clamp(.74*lid+.36*wing+.46*crease,0.,1.)*above;
      vec3 powder=shadowTint.rgb*(.58+1.08*natural);
      vec2 upperVeil=upperAt(p,eyePowder,above,crease,wing);
      col=mix(col,powder,upperVeil.x*shadowTint.a);
      col+=vec3(.16,.128,.105)*upperVeil.y*shadowTint.a*above;
      float lowerArc=1727.7-8.9*eyeU*eyeU-2.35*eyeU;
      float below=smoothstep(margin+.18,margin+3.6,y)*smoothstep(43.,59.,x)
                 *(1.-smoothstep(98.,113.,x));
      vec2 lowerVeil=lowerAt(p,lowerArc,below,margin);
      vec3 lowerPowder=lowerShadowTint.rgb*(.67+1.24*natural);
      col=mix(col,lowerPowder,min(1.,lowerVeil.x)*lowerShadowTint.a);
      col+=vec3(.16,.123,.108)*lowerVeil.y*lowerShadowTint.a*below;
      // The inset line ends at the canthus. Only pigment continues onto
      // the movable outer eyelid. Follow UVs during squints and blinks.
      float corner=patchAt(p,vec2(99.,1712.-.28*(x-93.)),vec2(12.,2.9));
      float waterline=patchAt(p,vec2(78.,1709.+.004*(x-76.)*(x-76.)),vec2(29.,2.45));
      // Extend the coloured lash bed into a tapered outer flick. Tie
      // it to upper shadow so clearing makeup also clears the flick.
      float flick=patchAt(p,vec2(93.,1711.8-.48*(x-92.)),vec2(13.6,2.38));
      float liner=clamp(.83*flick+.52*waterline+.31*wing,0.,1.);
      col=mix(col,shadowTint.rgb*(.24+.29*natural),liner*shadowTint.a);
      float softEdge=patchAt(p,vec2(71.,1729.),vec2(24.,3.1));
      float inner=patchAt(p,vec2(51.,1722.),vec2(7.,3.7));
      col*=1.-(crease*.127+wing*.23)*(.32+above*shadowTint.a);
      col*=1.-(.28*waterline+.41*corner)*(.45+above*shadowTint.a);
      col+=vec3(.083,.059,.047)*tear+vec3(.036,.031,.028)*brow;
      col+=(softEdge*.024+inner*.051)*vec3(1.,.76,.64)*(.59+.36*lowerShadowTint.a);
      ${microSurface(male)}
      // Give the eyelid, cheek and upper lip distinct planes. Avoid an
      // unlit, nearly black upper lip under the studio's overhead light.
      float orbitShade=patchAt(p,vec2(77.,1697.),vec2(46.,12.));
      col*=1.-orbitShade*${male?'.22':'.10'}-${male?'.019':'.058'}*under;
      float sun=patchAt(p,vec2(89.,1754.),vec2(23.,6.3));
      col+=sun*${male?'.022':'.055'}*vec3(1.,.86,.73);
      // Preserve the selected complexion. Reduce the strong orange cast
      // of the room lights, leaving lips and cheeks warm.
      float warm=clamp(1.-.7*lipstick-.4*flush,0.,1.);
      col*=mix(vec3(1.),vec3(1.036,1.126,1.148),warm);
      ${arch?archGLSL:''}
      ${follicles?whiskerShader:''}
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
        ${dermalRoughness}
      `)
      .replace('#include <normal_fragment_maps>',`
        #include <normal_fragment_maps>
        ${dermalNormal}
      `)
      .replace('#include <opaque_fragment>',`
        // Soften the terminator and retain warm colour in the shadows.
        float falloff=1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.);
        vec3 subsurface=diffuseColor.rgb*vec3(.15,.058,.044);
        // A fine grazing lobe on the cheeks. Break it up only in a
        // close view so that it never draws a fixed outline at pet scale.
        float fleece=clamp(plane*.39+cheek+.68*jaw,0.,1.)*bare;
        float nap=fleece*falloff*falloff*(.75+.22*nearLevel*grain);
        outgoingLight+=vec3(.047,.032,.023)*nap*(.46+.54*skinPower);
        outgoingLight=outgoingLight*.926+subsurface*(.63+.67*falloff*falloff);
        // Avoid a chalk-white lower roll against a pitch-dark upper lip.
        vec3 velvet=diffuseColor.rgb*(.949+.148*heart-.173*line);
        float blend=lipstick*(.349+.134*lipTint.a);
        // Keep the reflected light on the lower pad broken into soft
        // flecks. The upper rim and corners stay powdery at full tint.
        float balm=lipHeart*lipstick*(1.-.87*line)*(.54+.46*shine);
        velvet+=vec3(.054,.037,.029)*balm;
        outgoingLight=mix(outgoingLight,velvet,mix(blend,.94,tucked));
        outgoingLight*=1.-.114*marginShade-${male?'.064':'.144'}*ledge;
        ${male?`
        // Scatter light across the roll, with the lash bed still in shadow.
        float malar=patchAt(p,vec2(68.,1745.-6.1*tx*tx),vec2(27.4,13.8));
        outgoingLight=mix(outgoingLight,diffuseColor.rgb*vec3(1.13,1.073,1.05),.43*malar);`:''}
        outgoingLight+=vec3(.139,.135,.148)*glint;
        float roll=.48+.52*max(0.,dot(normal,normalize(vec3(-.24,.49,.84))));
        outgoingLight+=gloss*shine*vec3(.096,.062,.055)*(.13+lipTint.a)*roll*(1.-tucked);
        outgoingLight+=topRidge*shine*vec3(.034,.027,.023);
        outgoingLight=outgoingLight/(1.+max(vec3(0.),outgoingLight-.69)*.44);
        #include <opaque_fragment>
      `)
    portraitFinish(s,atelier?.get(male?'portrait_M':'portrait_F'))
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
    if(name.startsWith('eyes-'))iris(mat,actor,config.eyes)
    if(name.startsWith('clothes-top_')){
      fabric(mat,name.slice(8),config.topColor,config.pattern||0,currentColors(config,name.slice(8)))
    }
    if(name.startsWith('clothes-bottom_'))fabric(mat,name.slice(8),config.bottomColor,0,currentColors(config,name.slice(8)))
    if(name.startsWith('eyelashes')){
      mat.color.set(male?'#422c25':'#291720')
      mat.opacity=male?.46:.46
      // In the two shipped UV layouts the lower lashes occupy opposite
      // ends of the map. Fade their tips without dulling the upper fringe.
      const lash=name.slice('eyelashes-'.length)
      mat.customProgramCacheKey=()=> 'velvet-lash-'+lash
      mat.onBeforeCompile=s=>{
        if(lash!=='eyelashes01'&&lash!=='eyelashes04')return
        s.fragmentShader=s.fragmentShader.replace('#include <map_fragment>',`
          #include <map_fragment>
          float lowerLash=${lash==='eyelashes01'?'smoothstep(.59,.9,vMapUv.y)':'1.-smoothstep(.034,.31,vMapUv.y)'};
          diffuseColor.a*=1.-lowerLash*${lash==='eyelashes01'?'.97':'.61'};
        `)
      }
      mat.depthWrite=false
      mat.roughness=.97
    }
    if(name.startsWith('eyebrows')){
      paintBrow(mat,config)
      mesh.visible=!archTexture(actor.atelier?.get('arch_'+config.eyebrows))
    }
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
    dyeShirt(actor,look,c)
    actor.tails?.tint(c)
    if(actor.edging)tintEdges(actor.edging.material,c)
  }else{
    if(actor.welts)tintEdges(actor.welts.material,c)
    if(actor.hemFacing)actor.hemFacing.material.color.set(c.main).multiplyScalar(.30)
    if(actor.pleats)dyeMaterial(actor.pleats.material,id,c.main,c)
    if(garments[id].closed&&actor.seatSkirt)dyeMaterial(actor.seatSkirt.material,id,c.main,c)
  }
  return true
}
