import {floorContact} from './floorContact.js'
import {readDisplay,roomReflection} from './studioLook.js'
import * as T from 'three'
import {detailedSkin} from './anatomy.js'
import {FullScreenQuad} from 'three/examples/jsm/postprocessing/Pass.js'

// The studio stays transparent. No room bitmap in the colour buffer, no
// second colour transform on the background and no post pass on the pet.
const quadVertex=`
varying vec2 at;
void main(){
  at=uv;
  gl_Position=vec4(position.xy,0.,1.);
}`

const occlusion=`
varying vec2 at;
uniform sampler2D zMap;
uniform vec2 invSize, projection;
uniform vec2 clipRange;

float distanceAt(vec2 uv){
  float z=textureLod(zMap,uv,0.).x;
  return clipRange.x/(1.-z*clipRange.y);
}
vec3 positionAt(vec2 uv){
  float d=distanceAt(uv);
  return vec3((2.*uv-1.)*projection,-1.)*d;
}
vec3 nearDiff(vec3 here,vec2 uv,vec2 stepUV){
  // Depth is constant to a 24-bit step, particularly in fine portraits.
  // Choose the smooth side at occlusion borders, a symmetric derivative on
  // one surface. The second neighbourhood spans several small skin edges.
  vec3 a=here-positionAt(uv-stepUV), b=positionAt(uv+stepUV)-here;
  float pitch=2.*(-here.z)*dot(stepUV,projection);
  float change=abs(a.z-b.z)/max(pitch,.00001);
  vec3 shortD=mix((a+b)*.5,abs(a.z)<abs(b.z)?a:b,smoothstep(1.1,2.7,change));
  vec3 left=(here-positionAt(uv-stepUV*4.))*.25;
  vec3 right=(positionAt(uv+stepUV*4.)-here)*.25;
  float confidence=1.-smoothstep(1.05,2.74,abs(left.z-right.z)/max(.00001,pitch));
  return mix(shortD,(left+right)*.5,.85*confidence);
}
void main(){
  // Match the depth texel centre when evaluating the half-resolution grid.
  vec2 center=(floor(at/invSize)+.5)*invSize;
  vec3 p=positionAt(center);
  if(p.z< -19.){
    gl_FragColor=vec4(0.,0.,0.,1.);
    return;
  }
  vec3 du=nearDiff(p,center,vec2(invSize.x,0.));
  vec3 dv=nearDiff(p,center,vec2(0.,invSize.y));
  vec3 slope=cross(du,dv);
  float area=dot(slope,slope);
  if(area<1.e-24){gl_FragColor=vec4(0.,0.,0.,1.);return;}
  vec3 n=slope*inversesqrt(area);
  // Metric sample offsets. Folds are millimetres wide, not a fixed number
  // of pixels. The wider lobe picks up neck-to-collar contact.
  const float radius=.061;
  vec2 diameter=1./(2.*projection*(-p.z));
  float mmPerPixel=invSize.y/diameter.y;
  float reach=min(radius,mmPerPixel*90.);
  float bias=max(.00034,mmPerPixel*.32);
  vec2 ray=vec2(.97094,.23932);
  const mat2 rotateRay=mat2(-.73737,.67549,-.67549,-.73737);
  float sum=0.;
  for(int i=0;i<20;i++){
    float a=(float(i)+.5)*.05;
    float len=mix(max(.0011,mmPerPixel*1.3),reach,a*a);
    vec2 offset=round(ray*diameter*len/invSize)*invSize;
    vec2 uv=center+offset;
    vec3 v=positionAt(uv)-p;
    float d2=max(dot(v,v),.0000001);
    float horizon=max(0.,(dot(v,n)-bias)*inversesqrt(d2)-.087);
    if(any(lessThan(uv,vec2(0.)))||any(greaterThan(uv,vec2(1.))))horizon=0.;
    float visible=1.-smoothstep(.00015,.0049,d2);
    sum+=horizon*visible;
    ray=rotateRay*ray;
  }
  gl_FragColor=vec4(min(sum*.118,.76),0.,0.,1.);
}`
const develop=`
varying vec2 at;
uniform sampler2D beauty,zMap,shade;
uniform vec2 invSize,clipRange,shadeSize;
uniform float strength;
uniform vec4 curve;
uniform highp sampler3D roomCurve;
uniform vec3 factors;
uniform float matchRoom;

float distanceAt(vec2 uv){
  float z=textureLod(zMap,uv,0.).x;
  return clipRange.x/(1.-z*clipRange.y);
}
float occlusionAt(vec2 uv){
  float d=distanceAt(uv);
  if(d>19.)return 0.;
  vec2 grid=uv*shadeSize-.5, base=floor(grid)+.5;
  vec2 part=fract(grid);
  float total=0.,amount=0.;
  for(int j=-1;j<=1;j++){
    for(int i=-1;i<=1;i++){
      vec2 v=vec2(float(i),float(j));
      vec2 q=(base+v)/shadeSize;
      float delta=(distanceAt(q)-d)*220.;
      vec2 shift=v-part;
      float w=exp(-.84*dot(shift,shift))/(1.+delta*delta);
      total+=w;
      amount+=w*textureLod(shade,q,0.).r;
    }
  }
  return amount/max(.09,total);
}
float luma(vec3 c){return dot(c,vec3(.2126,.7152,.0722));}
void main(){
  vec4 sampleColor=texture2D(beauty,at);
  float a=sampleColor.a;
  if(a<.00002){gl_FragColor=vec4(0.);return;}
  vec3 c=max(sampleColor.rgb/a,vec3(0.));
  // Limit local contrast to coherent surface interiors.
  vec4 leftS=texture2D(beauty,at-vec2(invSize.x,0.));
  vec4 rightS=texture2D(beauty,at+vec2(invSize.x,0.));
  vec4 upS=texture2D(beauty,at+vec2(0.,invSize.y));
  vec4 downS=texture2D(beauty,at-vec2(0.,invSize.y));
  vec4 mean=.25*(leftS+rightS+upS+downS);
  float detail=(luma(c)-luma(mean.rgb))/(.021+luma(c));
  c*=1.+clamp(curve.w*detail,-.062,.062)*smoothstep(.98,.999,a*mean.a);
  float shadeLevel=0.;
  if(strength>0.) shadeLevel=occlusionAt(at)*smoothstep(.45,.97,a);
  // Don't treat contact as a black decal. Keep direct highlights, retain
  // a little warm reflected light in the shadow and protect the silhouette.
  float shadow=clamp(shadeLevel*strength,0.,.32)*(.35+.65*smoothstep(.009,.08,luma(c)))*(1.-.40*smoothstep(.5,1.3,luma(c)));
  c*=1.-vec3(.985,1.,1.015)*shadow;
  vec3 raw=c*toneMappingExposure;
  vec3 display=ACESFilmicToneMapping(c);
  float value=luma(raw);
  float toe=1.-smoothstep(.012,.155,value);
  display=mix(display,raw,toe*curve.x);
  display=mix(display,min(c,vec3(.985)),curve.y*(1.-smoothstep(.64,1.52,value)));
  display=mix(vec3(luma(display)),display,curve.z);
  display*=vec3(.995,.995,1.012);
  if(matchRoom>0.){
    vec3 code=clamp(log2(1.+c*factors.x*toneMappingExposure)*factors.y,0.,1.);
    vec3 coords=(code*(factors.z-1.)+.5)/factors.z;
    vec3 plate=sRGBTransferEOTF(texture(roomCurve,coords)).rgb;
    display=mix(display,plate,matchRoom);
  }
  gl_FragColor=vec4(clamp(display,0.,1.),a);
  #include <colorspace_fragment>
  gl_FragColor.rgb*=a;
}`

function stage(fragmentShader,uniforms,film=false){
  return new FullScreenQuad(new T.ShaderMaterial({
    uniforms,vertexShader:quadVertex,fragmentShader,depthTest:false,depthWrite:false,
    toneMapped:film,blending:T.NoBlending
  }))
}
function film(renderer,bank){
  const gl=renderer.getContext()
  const ms=gl.getParameter(gl.SAMPLES)
  if(!renderer.extensions.has('EXT_color_buffer_float')||ms<2)return null
  const samples=Math.min(4,ms)
  for(const format of [gl.RGBA16F,gl.DEPTH_COMPONENT24]){
    if(!gl.getInternalformatParameter(gl.RENDERBUFFER,format,gl.SAMPLES)?.includes(samples))return null
  }
  const target=new T.WebGLRenderTarget(2,2,{
    type:T.HalfFloatType,samples,depthTexture:new T.DepthTexture(2,2,T.UnsignedIntType),
    minFilter:T.NearestFilter,magFilter:T.NearestFilter
  })
  const half=new T.WebGLRenderTarget(1,1,{format:T.RedFormat,depthBuffer:false,magFilter:T.NearestFilter,minFilter:T.NearestFilter})
  const lut=readDisplay(bank?.get('studio_display'))
  const uniforms={
    roomCurve:{value:lut?.table||null},factors:{value:lut?.params||new T.Vector3()},
    matchRoom:{value:lut?.544:0},
    zMap:{value:target.depthTexture}, beauty:{value:target.texture},shade:{value:half.texture},
    clipRange:{value:new T.Vector2()},projection:{value:new T.Vector2()},
    invSize:{value:new T.Vector2()},shadeSize:{value:new T.Vector2()},
    strength:{value:0},curve:{value:new T.Vector4(.85,.326,1.022,.29)}
  }
  const ao=stage(occlusion,uniforms)
  const out=stage(develop,uniforms,true)
  const size=new T.Vector2()
  function draw(scene,camera,strength){
    renderer.getDrawingBufferSize(size)
    const w=size.x,h=size.y
    const changed=w!==target.width||h!==target.height
    if(changed){
      target.setSize(w,h)
      half.setSize(Math.ceil(w*.5),Math.ceil(h*.5))
      uniforms.shadeSize.value.set(half.width,half.height)
      uniforms.invSize.value.set(1/w,1/h)
    }
    const projection=camera.projectionMatrix.elements
    uniforms.projection.value.set(1/projection[0],1/projection[5])
    uniforms.clipRange.value.set(camera.near,1-camera.near/camera.far)
    uniforms.strength.value=strength
    try{
      renderer.setRenderTarget(target)
      if(changed&&gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)return false
      renderer.render(scene,camera)
      if(strength>0){
        renderer.setRenderTarget(half)
        if(changed&&gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)return false
        ao.render(renderer)
      }
    }finally{
      renderer.setRenderTarget(null)
    }
    out.render(renderer)
    return true
  }
  function dispose(){
    for(const q of [ao,out]){q.material.dispose();q.dispose()}
    lut?.table.dispose()
    target.dispose()
    half.dispose()
  }
  return {draw,dispose}
}

// Approximate the atelier's window and reflectors for glossy highlights.
// The perspective photo is a display background, not an HDR light probe.
function windowMap(renderer){
  const pmrem=new T.PMREMGenerator(renderer)
  const set=new T.Scene()
  set.background=new T.Color(0xd1c7bf).multiplyScalar(.34)
  const geo=new T.PlaneGeometry()
  function softbox(x,y,z,w,h,tint,radiance){
    const material=new T.MeshBasicMaterial({color:tint,side:T.DoubleSide,toneMapped:false})
    material.color.multiplyScalar(radiance)
    const panel=new T.Mesh(geo,material)
    panel.position.set(x,y,z)
    panel.lookAt(0,0,0)
    panel.scale.set(w,h,1)
    set.add(panel)
  }
  softbox(-2.36,1.55,1.54,2.1,3.52,0xeaf1ff,3.3)
  softbox(2.98,1.27,1.,2.54,3.26,0xffdfbb,1.72)
  softbox(-.24,1.74,-3.95,4.1,2.85,0xfff7ed,1.25)
  softbox(.0,3.,.25,4.6,3.9,0xe3efff,.73)
  softbox(0,-2.2,0,6.5,5.5,0xd6b6a0,.23)
  try{return pmrem.fromScene(set,.035,.1,15,{size:128})}
  finally{pmrem.dispose();geo.dispose();for(const box of set.children)box.material.dispose()}
}

export function studioLight(renderer,scene,camera,lamps,sky,originalRoom,lowPower=false,cast=[]){
  const bank=cast[0]?.atelier
  const [key,fill,sun,edge]=lamps
  const base=[...lamps,sky].map(l=>[l,l.color.getHex(),l.intensity,...l.position.toArray()])
  sun.shadow.mapSize.setScalar(1024)
  Object.assign(sun.shadow,{radius:3.85,intensity:.91,normalBias:.0016,bias:-.00013})
  Object.assign(sun.shadow.camera,{left:-1.26,right:1.26,top:2.05,bottom:-.49,near:.2,far:13})
  // Balanced with the high-contrast AgX plate. Keep some of the
  // existing ACES toe so wool and black hair retain their colour.
  const values={strength:1.04,exposure:1.14,indirect:.514}
  let floor=null,optics=null,room=null,mode=lowPower?0:2,live=-1,cheap=lowPower
  function point(l,color,power,x,y,z){
    l.color.setHex(color);l.intensity=power;l.position.set(x,y,z)
  }
  function apply(next){
    if(next===live)return
    sun.castShadow=next!==0&&!cheap
    if(next===0){
      renderer.toneMapping=T.NoToneMapping
      renderer.toneMappingExposure=1
      scene.environment=originalRoom()
      scene.environmentIntensity=.28
      for(const args of base)point(...args)
      Object.assign(key.shadow,{radius:3.5,intensity:.55,normalBias:.002,bias:-.00015})
    }else{
      if(!optics&&!cheap){
        optics=film(renderer,bank)
        if(!optics){
          cheap=true
          sun.castShadow=false
          mode=next=1
        }
      }
      if(!cheap&&!room)room=roomReflection(renderer,bank?.get('studio_probe'))||windowMap(renderer)
      renderer.toneMapping=cheap?T.NeutralToneMapping:T.ACESFilmicToneMapping
      renderer.toneMappingExposure=values.exposure
      scene.environment=room?.texture||originalRoom()
      scene.environmentIntensity=cheap?.36:values.indirect
      // Blender looks along +Y, Three's camera along -Z. A warm sun at
      // (-2.98,7.15,3.39) hits the rear-left edge, not the front of the face.
      point(key,0xfff9f7,2.51,-4.48,5.32,3.63)
      point(fill,0xdfefff,.498,2.93,1.63,4.64)
      point(sun,0xffe4c6,1.82,-2.98,3.39,-7.15)
      point(edge,0xfff4f1,.728,3.21,4.02,-3.71)
      point(sky,0xeaf2ff,.418,0,1,0)
      Object.assign(key.shadow,{radius:3.32,intensity:.835,normalBias:.0011,bias:-.000065})
    }
    live=next
  }
  function reset(){
    live=-1
    floor?.dispose();floor=null
    room?.dispose();room=null
    optics?.dispose();optics=null
    mode=0;cheap=true
  }
  // The desktop companion and thumbnails use the lightweight fitted mesh.
  // Restore it even if a render target allocation fails during a zoom.
  const selected=[]
  function render(pet=false){
    const next=pet?0:mode
    try{
      if(!pet&&!cheap){
        for(const a of cast){
          const d=a.detailMesh
          if(!d?.mesh.visible||d.projectedWidth<106||!a.root.visible)continue
          const detail=detailedSkin(a)
          if(detail){
            selected.push(detail)
            detail.body.geometry=detail.geo
            detail.body.material=detail.material
            detail.body.customDepthMaterial=detail.depth
          }
        }
      }
      draw(next)
    }finally{
      for(const q of selected){
        q.body.geometry=q.g
        q.body.material=q.original
        q.body.customDepthMaterial=q.originalDepth
      }
      selected.length=0
    }
  }
  function draw(next){
    apply(next)
    for(const a of cast)if(a.hair)a.hair.castShadow=!!(next>0&&optics)
    if(next>0&&optics){
      try{
        if(next===2&&cast.some(a=>a.root.visible&&a.shadow?.[0].visible)){
          floor??=floorContact(renderer,scene,cast)
          floor.begin(camera)
        }
        if(optics.draw(scene,camera,next===2?values.strength:0))return
      }finally{
        floor?.end()
      }
      reset()
      for(const a of cast)if(a.hair)a.hair.castShadow=false
      apply(0)
    }
    renderer.render(scene,camera)
  }
  return {
    get mode(){return mode},
    get supported(){return !cheap},
    setMode(k){if(k===0||k===1||k===2&&!cheap)mode=k},
    render,reset
  }
}
