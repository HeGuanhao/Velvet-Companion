import {finishLevel,threadGLSL} from './surfaces.js'
import {reliefMap} from './relief.js'

// Keep Three's direct visibility, BRDF, probes and shadow sampling. Diffuse
// reflection gets a broader cosine response for long wavelengths in the
// skin. This is an analytic approximation, not a full volumetric scatter.
const diffusion=`
float velvetLobe,velvetOil,velvetThin;
void velvetDirect(const in IncidentLight light,const in vec3 pos,const in vec3 n,
   const in vec3 eye,const in vec3 coat,const in PhysicalMaterial mat,inout ReflectedLight lit){
  RE_Direct_Physical(light,pos,n,eye,coat,mat,lit);
  if(velvetLobe<.001)return;
  float nl=dot(n,light.direction);
  vec3 w=vec3(.338,.181,.098);
  vec3 soft=clamp((nl+w)/(1.+w),0.,1.);
  vec3 spread=(soft-max(nl,0.))*vec3(.754,.673,.614);
  vec3 scatter=mat.diffuseContribution*light.color*RECIPROCAL_PI;
  float through=pow(saturate(dot(eye,-light.direction)),3.)*velvetThin;
  lit.directDiffuse+=scatter*(spread+vec3(.147,.039,.024)*through)*velvetLobe;
  // A small oily lobe rides over the broad skin reflection. It is
  // light-dependent and disappears automatically in full shadow.
  vec3 h=light.direction+eye;
  float nh=saturate(dot(n,h)*inversesqrt(max(dot(h,h),1.e-7)));
  float glint=pow(nh,87.)*saturate(nl);
  lit.directSpecular+=light.color*glint*velvetLobe*velvetOil*.052;
}
#undef RE_Direct
#define RE_Direct velvetDirect
`

export function portraitFinish(shader,asset){
  if(!asset){
    shader.fragmentShader='const float finishLevel=0.;\n'+shader.fragmentShader
    return
  }
  shader.uniforms.skinCycles={value:reliefMap(asset)}
  shader.uniforms.finishLevel=finishLevel
  shader.fragmentShader='uniform sampler2D skinCycles; uniform float finishLevel;\n'+shader.fragmentShader
    .replace('#include <lights_physical_pars_fragment>', '#include <lights_physical_pars_fragment>\n'+diffusion)
    .replace('void main() {',threadGLSL+'\nvoid main() {')
    .replace('diffuseColor.rgb=max(vec3(0.),col);',`
      float usePortrait=step(.5,finishLevel)*area;
      float movingLid=max(unfold,blink*patchAt(p,vec2(70.,1717.),vec2(37.,20.)));
      float coverage=usePortrait*(1.-.94*movingLid);
      vec4 skinSample=texture2D(skinCycles,clamp(localUv,vec2(.001),vec2(.999)));
      float cavity=clamp(1.-skinSample.b,0.,.77)*coverage;
      // Lower the influence of baked occlusion around mobile margins.
      // A hand-painted lip crease and a ray-traced crevice must not add up
      // to a black horizontal stroke after the actor starts to smile.
      cavity*=1.-.64*max(lipstick,max(socket,water));
      col*=1.-cavity*vec3(.275,.348,.394);
      float windowSkin=step(1.5,finishLevel);
      float smoothSkin=clamp(.94*bare+.29*cheek,.0,1.);
      vec3 warmDermis=vec3(1.013,.992,.987);
      col*=mix(vec3(1.),warmDermis,windowSkin*usePortrait*smoothSkin);
      diffuseColor.rgb=max(vec3(0.),col);
    `)
    .replace('#include <metalnessmap_fragment>',`
      float matte=skinSample.a+.054*worn-.042*satinSkin;
      matte-=.068*lipstick*lipTint.a+.036*tZone;
      roughnessFactor=mix(roughnessFactor,clamp(matte,.316,.785),.69*coverage);
      velvetLobe=windowSkin*mix(.46,1.,usePortrait)*(1.-.47*socket);
      velvetOil=clamp(.085+.52*tZone+.207*apical+.24*nose+.146*cheek+.29*lipstick,.05,.83);
      velvetOil*=1.-.91*max(movingLid,waterline);
      velvetThin=smoothstep(.052,.078,abs(scalpPoint.x)*.001)*(1.-smoothstep(.062,.109,abs(scalpPoint.y)*.001));
      #include <metalnessmap_fragment>
    `)
    .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
      float fineRelief=clamp(.79*micro,.36,1.34)*coverage*skinFilter;
      normal=threadNormal(normal,localUv,2.*skinSample.rg-1.,fineRelief);
      reliefMM*=1.-.64*coverage;
    `)
    .replace('#include <aomap_fragment>',`#include <aomap_fragment>
      reflectedLight.indirectDiffuse*=1.-.57*cavity;
      reflectedLight.indirectSpecular*=1.-.47*cavity;
    `)
    .replace('#include <opaque_fragment>',`
      // Wet rim of the eyelid and a broken, restrained reflection on
      // the lower lip. Respect the real directional/specular irradiance.
      float dew=windowSkin*coverage*(1.-tucked);
      float damp=dew*(1.14*water+.38*lipstick*hilip*(1.-line)*shine);
      outgoingLight+=totalSpecular*damp;
      #include <opaque_fragment>
    `)
}
