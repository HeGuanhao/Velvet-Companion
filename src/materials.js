import {eyeTone} from './catalog.js'
import {fabric} from './textiles.js'
import * as T from 'three'

// Makeup and micro detail in the same UV space as the head. The falloffs
// follow shape edits, lips, eyebrows and moving eyelids.
function makeup(material, {male,config,eyeY,eyes}) {
  // A fine root layer follows the surface during facial edits. It sits
  // beneath the individual fibres, well inside the outer hairline.
  const scalp=material.userData.scalp??=new T.Vector3()
  scalp.set(0,eyeY,eyes.geometry.boundingBox.max.z)
  const roots=material.userData.roots??=new T.Vector4()
  const tint=new T.Color(config.hairColor)
  roots.set(tint.r,tint.g,tint.b,config.hair?.startsWith('flow_')?1:0)
  material.roughness=.63
  material.customProgramCacheKey=()=> 'velvet-skin-'+male
  material.onBeforeCompile=s=>{
    s.uniforms.scalp={value:scalp}
    s.uniforms.roots={value:roots}
    s.vertexShader='uniform vec3 scalp; varying vec3 scalpPoint;\n'+s.vertexShader
      .replace('#include <begin_vertex>','#include <begin_vertex>\n scalpPoint=(position-scalp)*1000.;')
    const common=`
      varying vec3 scalpPoint;
      uniform vec4 roots;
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
      vec3 lips=mix(vec3(.78,.199,.256),vec3(.99,.35,.39),hilip);
      float line=patchAt(p,vec2(0.,1853.),vec2(41.,4.1));
      vec3 col=diffuseColor.rgb;
      col*=mix(vec3(1.),lips,${male?'.28':'.85'}*lipstick);
      col*=1.-.46*line;
      float sparkle=patchAt(p,vec2(9.,1874.5),vec2(10.,2.3));
      col+=vec3(.078,.044,.035)*sparkle*lipstick;
      // Powdered cheeks, a narrow contour under each cheekbone and the
      // broad, warm transition at the temples.
      float flush=patchAt(p,vec2(95.,1779.),vec2(47.,28.));
      float cheek=patchAt(p,vec2(119.,1822.),vec2(46.,34.));
      float under=patchAt(p,vec2(69.,1747.),vec2(36.,16.));
      float plane=patchAt(p,vec2(106.,1755.),vec2(35.,12.));
      col*=mix(vec3(1.),vec3(1.035,.49,.61),flush*${male?'.23':'.44'});
      col*=1.-cheek*${male?'.19':'.145'};
      col+=plane*vec3(.049,.034,.031)+under*vec3(.023,.016,.015);
      float nose=patchAt(p,vec2(0.,1756.),vec2(6.4,30.))+.83*patchAt(p,vec2(0.,1784.),vec2(8.1,5.6));
      float nostril=patchAt(p,vec2(13.,1798.),vec2(5.,4.5));
      float hollow=patchAt(p,vec2(19.,1756.),vec2(8.,29.));
      col*=1.-.23*nostril-.128*hollow;
      col+=vec3(.082,.061,.045)*nose;
      float lid=patchAt(p,vec2(74.,1709.),vec2(41.,12.5));
      float crease=patchAt(p,vec2(73.,1701.+.008*(x-70.)*(x-70.)),vec2(32.,3.4));
      float wing=patchAt(p,vec2(93.,1710.),vec2(15.,7.8));
      float tear=patchAt(p,vec2(46.,1719.),vec2(4.,3.1));
      float brow=patchAt(p,vec2(84.,1687.),vec2(30.,7.));
      col*=mix(vec3(1.),vec3(.58,.31,.31),lid*${male?'.48':'.81'});
      col*=1.-(crease*.22+wing*.42)*${male?'.52':'.97'};
      col+=vec3(.105,.065,.038)*tear+vec3(.041,.032,.025)*brow;
      float detail=1.-smoothstep(.62,2.8,length(fwidth(px)));
      float grain=pigment(px*1.98)+.42*pigment(px*.65);
      float pore=grain*detail;
      float striae=sin(x*2.3+sin(y*.36)+sin(x*.65))*lipstick*.042;
      col*=1.+pore*.106+striae*detail;
      if(roots.w>.5&&scalpPoint.y>-68.){
        float depth=-scalpPoint.z;
        float side=abs(scalpPoint.x);
        float temple=smoothstep(19.,66.,depth);
        float back=smoothstep(111.,167.,depth);
        float limit=56.+3.8*sin(side*.067)-39.*temple-63.*back;
        float ear=smoothstep(66.,74.,side)*(1.-smoothstep(10.,23.,scalpPoint.y));
        vec2 rootMap=vec2(scalpPoint.x+.66*depth,scalpPoint.y-.25*depth);
        float noise=pigment(rootMap*vec2(2.5,.57));
        float growth=smoothstep(limit-6.,limit+4.,scalpPoint.y+4.*noise)*(1.-ear);
        col=mix(col,roots.rgb*(.46+.26*noise),growth);
      }
      diffuseColor.rgb=max(vec3(0.),col);
    `
    s.fragmentShader=common+s.fragmentShader
      .replace('#include <map_fragment>','#include <map_fragment>\n'+skin)
      .replace('#include <roughnessmap_fragment>',`
        #include <roughnessmap_fragment>
        roughnessFactor=clamp(roughnessFactor-.128*nose-.051*plane-.15*lipstick+.135*pore,.39,.78);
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
  mat.userData.iris.set(eyeTone(colour))
  mat.customProgramCacheKey=()=> 'velvet-iris-'+male
  mat.onBeforeCompile=s=>{
    s.uniforms.irisTint={value:mat.userData.iris}
    s.fragmentShader='uniform vec3 irisTint;\n'+s.fragmentShader.replace('#include <map_fragment>',`
      if(vMapUv.x>.851&&vMapUv.y>.848)discard;
      vec2 center=vMapUv.x>.5?vec2(.706,.297):vec2(.294,.703);
      vec4 src=texture2D(map,vMapUv);
      if(src.a<.47)discard;
      vec2 q=(vMapUv-center-vec2(.0,.004))/${male?'.115':'.124'};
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
      iris=mix(vec3(.003,.002,.005),iris,smoothstep(.374+inner*.7,.485+inner,r));
      float rim=1.-smoothstep(.952,1.015,r);
      vec3 white=mix(src.rgb,vec3(.78,.734,.683),.55);
      vec3 eye=mix(white,iris,rim);
      eye*=.65+.34*smoothstep(-.805,.21,q.y);
      float cornea=1.-smoothstep(.72,1.26,r);
      eye+=cornea*vec3(.031,.037,.046)*smoothstep(-.32,-.6+1.,-q.y);
      diffuseColor.rgb=eye;
    `).replace('#include <opaque_fragment>',`
      vec2 movement=vec2(normalize(vViewPosition).x*.07,.01);
      vec2 a=(q+vec2(.318,.37)+movement)/vec2(.14,.112);
      vec2 b=(q-vec2(.48,.33)+movement)/vec2(.061,.062);
      float light=1.-smoothstep(.39,1.34,length(a));
      float glint=1.-smoothstep(.42,1.32,length(b));
      float rimlight=exp(-192.*(r-.775)*(r-.775))*smoothstep(.51,.85,q.y);
      float windowLight=exp(-84.*pow(abs(q.y+.44+.19*q.x*q.x),2.))*smoothstep(.06,.8,-q.x);
      outgoingLight*=1.-rim*(.41*(1.-smoothstep(-.89,.14,q.y))+.44*(1.-smoothstep(.34,.57,r)));
      outgoingLight+=rim*(vec3(1.75,1.66,1.58)*light+vec3(.52,.62,.75)*glint+vec3(.095,.073,.043)*rimlight
         +vec3(.052,.064,.08)*windowLight);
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
      fabric(mat,name.slice(8),config.topColor,config.pattern||0)
    }
    if(name.startsWith('clothes-bottom_'))fabric(mat,name.slice(8),config.bottomColor)
    if(name.startsWith('eyelashes')){
      mat.color.set(male?'#422c25':'#291720')
      mat.opacity=male?.59:.865
      mat.depthWrite=false
      mat.roughness=.97
    }
    if(name.startsWith('eyebrows'))mat.color.set(male?'#120e12':'#3f241e')
    if(name.startsWith('teeth-'))mat.color.set('#4c3036')
  }
}
