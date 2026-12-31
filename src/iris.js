import {finishLevel} from './surfaces.js'
import * as T from 'three'
import {eyeTone} from './catalog.js'

// Corneal reflection, limbal ring, iris and sclera have separate response
// curves. The lid occlusion and the tear line stay still when the gaze moves.
// The eyes share a mirrored cage. Read the pre-skin aperture directly so
// apparent iris size and lid shadows stay aligned after a face edit.
export function opening(actor,mat){
  const data=mat.userData
  const p=actor.root.getObjectByName('body').geometry.attributes.position
  const index=id=>actor.vertexIds.indexOf(id)
  const X=id=>p.getX(index(id))*1000,Y=id=>(p.getY(index(id))-actor.eyeY)*1000
  const center=.5*(X(6785)+X(6784)),left=X(6850),right=X(6805)
  const radius=T.MathUtils.clamp((right-left)*.239,5.29,6.86)*(actor.male?1.:1.054)
  const y=.25*(Y(6785)+Y(6784)+Y(6828)+Y(6825))+(actor.male?.48:.28)
  data.aperture??=new T.Vector4()
  data.aperture.set(center-(actor.male?.69:.91),y,radius,actor.eyeY)
  data.corners??=new T.Vector2()
  data.corners.set(left,right)
  // Sample the rim at fixed horizontal intervals. This includes the small
  // pink inner corner before the iris and the offset between the lid edges.
  const upper=[6850,6884,6844,6841,6838,6785,6784,6790,6793,6796,6805]
  const lower=[6850,6853,6856,6837,6834,6831,6828,6825,6820,6817,6814,6805]
  function at(x,ids){
    let k=0
    while(k<ids.length-2&&x>X(ids[k+1]))k++
    const a=ids[k],b=ids[k+1]
    const t=T.MathUtils.clamp((x-X(a))/Math.max(.1,X(b)-X(a)),0,1)
    return T.MathUtils.lerp(Y(a),Y(b),t)
  }
  data.margins??=new Float32Array(34)
  for(let j=0;j<=16;j++){
    const x=left+(right-left)*j/16
    data.margins[j*2]=at(x,upper)
    data.margins[j*2+1]=at(x,lower)
  }
}

export function iris(mat,actor,colour){
  const {male}=actor
  opening(actor,mat)
  const lids=actor.root.getObjectByName('body').material.userData.lids??=new T.Vector2()
  mat.roughness=.41
  mat.envMapIntensity=.13
  mat.depthWrite=true
  mat.transparent=false
  mat.side=T.FrontSide
  mat.userData.iris??=new T.Color()
  mat.userData.gaze??=new T.Vector2()
  mat.userData.iris.set(eyeTone(colour))
  mat.customProgramCacheKey=()=> 'velvet-gaze-6-'+male
  mat.onBeforeCompile=s=>{
    s.uniforms.finishLevel=finishLevel
    s.uniforms.irisTint={value:mat.userData.iris}
    s.uniforms.irisGaze={value:mat.userData.gaze}
    s.uniforms.closedLids={value:lids}
    s.uniforms.corners={value:mat.userData.corners}
    s.uniforms.aperture={value:mat.userData.aperture}
    s.uniforms.margins={value:mat.userData.margins}
    s.vertexShader='varying vec3 opticPoint;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nopticPoint=position;')
    s.fragmentShader='uniform float finishLevel; uniform vec3 irisTint; uniform vec2 irisGaze,closedLids; uniform vec2 corners;uniform vec2 margins[17];uniform vec4 aperture; varying vec3 opticPoint;\n'+s.fragmentShader.replace('#include <map_fragment>',`
      if(vMapUv.x>.851&&vMapUv.y>.848)discard;
      float lateral=abs(opticPoint.x)*1000.;
      float high=(opticPoint.y-aperture.w)*1000.;
      vec2 q=vec2(sign(opticPoint.x)*(lateral-aperture.x),aperture.y-high)/aperture.z-irisGaze*7.95;
      float r=length(q);
      float theta=atan(q.y,q.x+1e-7);
      float aa=min(.13,max(.016,.55*fwidth(r)));
      float fine=1.-smoothstep(.041,.202,fwidth(r));
      float location=clamp((lateral-corners.x)/max(3.,corners.y-corners.x),.0001,.9999);
      float horizontal=2.*location-1.;
      float atRim=16.*location;
      int j=int(floor(atRim));
      vec2 v=mix(margins[j],margins[j+1],fract(atRim));
      // The upper lid casts its shadow lower as it descends. Share
      // the skin's blink weights so each eye can wink independently.
      float closure=clamp(opticPoint.x>0.?closedLids.x:closedLids.y,0.,1.);
      float nearLid=mix(v.x,v.y+.63,closure)-high;
      float nearWater=high-v.y;
      vec2 fixedLid=vec2(horizontal,(aperture.y-high)/aperture.z);
      float upperShade=1.-smoothstep(-.8,4.6,nearLid);
      float lowerShade=1.-smoothstep(.01,2.76,nearWater);
      float darkLid=min(.83,.784*upperShade+.41*lowerShade);
      float edge=smoothstep(.226,.897,abs(horizontal));
      float duct=smoothstep(.498,.827,-horizontal);
      float capillaries=exp(-35.*pow(abs(sin(fixedLid.y*27.+sin(horizontal*27.)+.48*cos(14.*fixedLid.y))),2.));
      vec3 white=mix(vec3(.548,.512,.515),vec3(.332,.209,.177),edge);
      white*=1.-vec3(.019,.086,.092)*capillaries*edge*fine;
      white=mix(white,vec3(.392,.157,.133),duct*.94);
      white*=.98-.2*edge;
      // Taper the radial frequencies before they collapse into one pixel.
      // The collarette, limbus and pupil still read at desktop-pet scale.
      // A single cutoff erases every fibre at once. Keep broad bundles
      // behind the fine striations as the eyes shrink in the wardrobe.
      float angular=fwidth(r)/max(.33,r);
      float bundles=fine*(1.-smoothstep(.051,.136,angular));
      float detail=fine*(1.-smoothstep(.018,.065,angular));
      float phase=theta+sin(7.*theta+.79*r)*.018;
      float flecks=.48*sin(40.*phase+.85*sin(7.*r-21.*phase))+
          .28*sin(83.*phase-2.*r+sin(theta*14.))+.27*cos(theta*113.+5.*r);
      float radial=sin(12.*theta+sin(phase*21.)+.99*r);
      float veins=abs(sin(33.*theta+radial+2.2*sin(6.5*r+theta*19.)));
      float grains=sin(71.*phase-6.*r)*cos(7.*theta+17.*r);
      float spokes=sin(phase*27.+.82*radial+2.37*r);
      float ring=.536+bundles*(.039*radial+.031*spokes)+.019*grains*detail;
      float gold=exp(-pow(abs(r-ring)/.126,2.));
      float outer=1.-smoothstep(.786,.966,r+.021*radial*fine+.014*spokes*bundles);
      float holes=detail*pow(1.-veins,2.)*exp(-pow(abs(r-ring-.05)/.138,2.));
      vec3 ir=irisTint*((.73+1.16*smoothstep(-.42,.725,q.y))+.115*radial*fine+.187*spokes*bundles+(.501*flecks+.201*grains)*detail);
      // A warmer, broken collarette encircles a darker pupillary zone.
      ir=mix(ir,ir*vec3(1.07,.79,.62),.66*gold);
      ir+=gold*vec3(.118,.063,.017)*(.75+.21*radial*fine+.28*spokes*bundles);
      ir*=.68+.32*smoothstep(.39,.57,r);
      ir+=vec3(.035,.027,.019)*smoothstep(-.22,.85,q.y);
      // Offset the inner collarette and the darker outer crypts.
      float ray=sin(phase*138.+2.3*r+1.26*sin(42.*phase+r*6.));
      float crypt=smoothstep(.24,.75,cos(phase*31.+r*4.7))*smoothstep(.51,.87,-ray);
      ir*=1.-.422*holes-.27*detail*crypt*exp(-pow(abs(r-.733)/.205,2.));
      ir=mix(vec3(.009,.008,.011)+irisTint*.128,ir,outer);
      float opening=${male?'.365':'.392'}+.005*fine*(sin(22.*phase)+cos(31.*theta));
      ir=mix(vec3(.0017,.0013,.0026),ir,smoothstep(opening-aa,opening+.032+aa,r));
      float rim=1.-smoothstep(.907-aa,1.005+aa,r);
      // More light reaches the lower stroma after refraction. Keep
      // the limbus narrow, and let it fade in a full-body camera.
      float studioEyes=step(1.5,finishLevel);
      float vaultLight=smoothstep(-.25,.8,q.y+.19*q.x)*smoothstep(.32,.73,r);
      float limbus=smoothstep(.835,.961,r)*(1.-smoothstep(.95,1.053,r));
      ir*=1.+studioEyes*(.065+.216*vaultLight-.19*limbus*fine);
      ir+=studioEyes*vec3(.017,.013,.012)*vaultLight*(1.-limbus);
      white=mix(white,white*vec3(.956,.973,.985),studioEyes);
      vec3 eye=mix(white,ir,rim)*(1.-darkLid);
      // Retain a soft iris centre and a darker top margin when the
      // pupil and catchlight would otherwise merge into a single pixel.
      eye*=1.-.105*(1.-fine)*rim*upperShade;
      diffuseColor.rgb=eye;
    `).replace('#include <opaque_fragment>',`
      // Soft rectangular window, lower bounce and a very small pin light.
      // Perspective moves the reflection relative to the iris during a turn.
      vec2 refl=q+vec2(-normal.x*.213,normal.y*.17)+irisGaze*3.19;
      // The upper pane follows the cornea. Taper it under the mobile lid
      // and bend its far corner, leaving the pupil mostly unlit.
      vec2 glass=refl+vec2(.322,.286);
      glass.y-=.22*glass.x-.392*glass.x*glass.x;
      float visiblePane=smoothstep(-.16,1.94,nearLid)*(1.-smoothstep(.53,.97,closure));
      vec2 a=abs(glass/vec2(.118,.099));
      float dist=pow(pow(a.x,3.24)+pow(a.y,3.24),1./3.24);
      float pane=(1.-smoothstep(.61-2.*aa,1.32+2.*aa,dist))*(.7+.29*smoothstep(.07,.57,a.x))*visiblePane;
      float pin=exp(-pow(length((refl-vec2(.449,.341))/vec2(.053+aa,.034+aa)),2.))*(.26+.74*fine);
      vec2 seam=glass-vec2(.165,.018);
      float accent=exp(-pow(length(seam/vec2(.028+aa,.055+aa)),2.));
      float skylight=exp(-pow(length((refl+vec2(.04,.352))/vec2(.61,.189)),2.));
      float bounce=exp(-pow(abs(r-.806)/.091,2.))*smoothstep(.28,.76,q.y);
      float flare=exp(-pow(length((refl+vec2(.36,.218))/vec2(.525,.305)),2.));
      float vault=exp(-pow(abs(length((refl+vec2(.064,.076))*vec2(.953,1.08))-.726)/.069,2.))
          *smoothstep(.15,.65,-refl.y)*smoothstep(.32,.81,-refl.x);
      float halo=exp(-pow(length(glass/vec2(.277,.19)),2.))*visiblePane;
      float water=exp(-pow(abs(nearWater-.992)/(.114+1.61*aa),2.));
      float innerWet=exp(-pow((abs(horizontal+.647)+.003)/.129,2.))*exp(-pow(abs(nearWater-1.3)/.43,2.));
      outgoingLight=mix(outgoingLight,eye*(.861+.12*normal.z),.73);
      outgoingLight+=rim*(1.-.86*closure)*(vec3(.998,1.11,1.29)*pane+vec3(.192,.176,.181)*pin
          +vec3(.043,.033,.021)*bounce+vec3(.021,.032,.039)*flare
          +vec3(.204,.238,.268)*accent*visiblePane+vec3(.011,.016,.02)*skylight
          +vec3(.036,.049,.061)*vault+vec3(.036,.046,.06)*halo);
      // One narrow crossbar and a warm bounce, both attached to
      // the same corneal coordinates as the original window.
      float frameGap=1.-smoothstep(.003,.014+aa*.24,abs(glass.x+.016));
      float softRim=exp(-pow(abs(r-.79)/.093,2.))*smoothstep(.17,.57,q.y+.15*q.x);
      float veil=visiblePane*(1.-closure)*rim*studioEyes;
      outgoingLight+=veil*(vec3(1.11,1.17,1.19)*pane*(.78-.68*frameGap*fine)
        +vec3(.24,.196,.168)*pin+vec3(.025,.025,.029)*softRim+.055*vec3(.89,.95,1.)*halo);
      outgoingLight+=vec3(.207,.18,.166)*water*(.372+.628*abs(horizontal))+vec3(.216,.144,.126)*innerWet;
      #include <opaque_fragment>
    `)
  }
}
