import * as T from 'three'
import {fibreMap} from './fibres.js'

// The groom is a set of space curves. Each instance is a small group of
// fibres or a single flyaway, never the solid outer wall of a tube.
// Sample the curve and a parallel-transport frame in the vertex shader.
const vertexShader=`
uniform sampler2D paths;
uniform mat4 head;
uniform mat4 shoulders;
uniform vec3 origin;
uniform vec2 drape;
uniform float padding;
uniform float segments;
uniform float lod;
uniform float pixelMM;
uniform float volume;
attribute vec4 fibre;
attribute vec4 growth;
varying float softness;
varying vec3 axis;
varying vec3 viewVector;
varying vec4 hair;
varying vec4 sampleAt;
float hash(float n){ return fract(sin(n*13.113+1.23)*671.514); }
void main(){
  float seed=growth.w;
  float along=position.y/segments;
  float key=along*growth.y;
  float q=key*segments;
  // 512 guides per column keeps the texture below 1536 rows even on
  // devices with a 2048-pixel texture limit.
  int guide=int(fibre.x);
  ivec2 tex=ivec2((guide/512)*(int(segments)+2)+int(q),(guide%512)*3);
  float a=fract(q);
  vec4 core=mix(texelFetch(paths,tex,0),texelFetch(paths,tex+ivec2(1,0),0),a);
  vec4 normalAt=mix(texelFetch(paths,tex+ivec2(0,1),0),texelFetch(paths,tex+ivec2(1,1),0),a);
  vec4 dir=mix(texelFetch(paths,tex+ivec2(0,2),0),texelFetch(paths,tex+ivec2(1,2),0),a);
  vec3 t=normalize(dir.xyz), n=normalize(normalAt.xyz);
  vec3 b=cross(t,n);
  float bow=sin(along*3.14159265);
  float wave=sin(along*11.3+seed)*.163+sin(along*4.+seed*3.)*.24;
  float angle=fibre.y+wave;
  vec3 radial=n*cos(angle)+b*sin(angle);
  float thick=fibre.z*core.w*(1.+.47*volume);
  float loose=growth.x*(.89*bow+.18*sin(7.*along+seed))*(.2+.8*smoothstep(0.,.19,along));
  vec3 p=core.xyz+radial*(thick+loose)+b*wave*(.64+growth.x*.41);
  float side=smoothstep(41.,78.,abs(p.x));
  float crown=smoothstep(31.,103.,p.y);
  float behind=1.-smoothstep(-155.,-80.,p.z);
  p.x*=1.+volume*(.066*side+.148*drape.x*smoothstep(42.,249.,-p.y));
  p.y+=crown*volume*10.;
  p.z-=behind*volume*(9.+drape.x*11.*smoothstep(-204.,-52.,p.y));
  float w=drape.x*smoothstep(.062,.218,-p.y*.001);
  float tip=drape.x*smoothstep(.112,.42,-p.y*.001);
  p.x+=tip*(4.1*sin(drape.y*1.51+p.y*.013)+2.5*sin(drape.y*.77+p.z*.01));
  p.z+=tip*(1.9*cos(drape.y*1.17+p.x*.015));
  // Leave room for the collar and shoulder blades of structured coats.
  float shoulder=drape.x*smoothstep(.086,.198,-.001*p.y)*padding;
  p.z+=shoulder*mix(-21.,14.,smoothstep(-154.,-19.,p.z));
  p.x+=shoulder*side*sign(p.x)*5.5;
  mat4 joint=head*(1.-w)+shoulders*w;
  vec4 mv=viewMatrix*joint*vec4(origin+.001*p,1.);
  vec3 tangent=mat3(viewMatrix*joint)*t;
  axis=tangent;
  viewVector=-mv.xyz;
  vec3 across=normalize(cross(tangent,normalize(-mv.xyz))+vec3(.00001));
  float fade=smoothstep(-.073,.08,along)*(1.-smoothstep(growth.x>3.?.57:.68,1.,along));
  float halfwidth=fibre.w*(.043+.957*fade)*lod*(1.+.45*volume);
  float footprint=max(halfwidth,pixelMM*.56);
  softness=halfwidth/footprint;
  mv.xyz+=.001*across*position.x*footprint;
  gl_Position=projectionMatrix*mv;
  hair=vec4(dir.w*growth.z,along,position.x,seed);
  sampleAt=vec4(position.x*fibre.w,normalAt.w,key,fibre.w);
}`

const fragmentShader=`
uniform vec3 colour;
uniform sampler2D grain;
varying float softness;
varying vec3 axis;
varying vec3 viewVector;
varying vec4 hair;
varying vec4 sampleAt;
void main(){
  vec2 uv=vec2(hair.w+sampleAt.x*.011+.0008*sin(hair.y*9.+hair.w),hair.y);
  vec3 noise=texture2D(grain,uv).rgb;
  float single=1.-smoothstep(.15,.68,sampleAt.w);
  float edge=abs(hair.z);
  float cover=1.-smoothstep(.52+.31*noise.b,1.008,edge);
  float tips=1.-smoothstep(.691+.23*noise.b,1.,hair.y);
  float root=smoothstep(-.098,.094,hair.y);
  float opacity=cover*mix(.31+.92*noise.b,1.,single)*tips*root;
  float alpha=min(1.,opacity*1.63)*min(1.,softness*1.16);
  if(alpha<.035)discard;
  if(sampleAt.w>.32&&softness>.71){
    if(alpha<.4)discard;
    alpha=1.;
  }
  vec3 v=normalize(viewVector), t=normalize(axis);
  float tilt=(noise.g-.5)*.23+.063*sin(hair.w*7.);
  vec3 key=normalize(vec3(-.48,.84,.53));
  vec3 back=normalize(vec3(.71,.8,-.55));
  vec3 h=normalize(v+key);
  float primary=dot(t,h)+.112+tilt;
  float secondary=dot(t,h)-.237+tilt;
  float rim=dot(t,normalize(v+back))-.071+tilt;
  float a=pow(max(0.,1.-primary*primary),68.);
  float b=pow(max(0.,1.-secondary*secondary),21.);
  float c=pow(max(0.,1.-rim*rim),34.);
  float diff=.7+.3*sqrt(max(0.,1.-pow(abs(dot(t,key)),2.)));
  float streak=mix(.44+noise.x*1.22,1.,single*.54);
  float value=hair.x*streak*(.47+.53*smoothstep(-.03,.25,hair.y));
  vec3 pigment=colour*(.63+.37*diff);
  vec3 light=(vec3(.072,.063,.057)+colour*.29)*a*.87;
  light+=(vec3(.008,.007,.008)+colour*.44)*b;
  light+=(vec3(.039,.031,.029)+colour*.32)*c;
  vec3 result=pigment*value+(light+vec3(.003,.002,.002))*value*(.33+1.15*noise.r);
  gl_FragColor=vec4(result,alpha);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`

export function makeFibres(guides,steps,rand){
  const rows=guides.length, stride=steps+2
  const columns=Math.ceil(rows/512),width=stride*columns,height=Math.min(512,rows)*3
  const path=new Float32Array(width*height*4)
  const settings=[],profile=[]
  for(const [id,{points,radius,tone}] of guides.entries()){
    const offset=(id%512)*3*width+Math.floor(id/512)*stride
    const curve=new T.CatmullRomCurve3(points)
    const centre=curve.getSpacedPoints(steps)
    let normal
    const tangent=new T.Vector3()
    for(let i=0;i<=steps;i++){
      const p=centre[i]
      tangent.subVectors(centre[Math.min(i+1,steps)],centre[Math.max(i-1,0)]).normalize()
      if(!normal)normal=new T.Vector3().crossVectors(tangent,Math.abs(tangent.x)<.91?new T.Vector3(1,0,0):new T.Vector3(0,0,1)).normalize()
      normal.addScaledVector(tangent,-normal.dot(tangent)).normalize()
      const j=(offset+i)*4
      const t=i/steps
      const r=radius*(.53+.47*T.MathUtils.smoothstep(t,0,.21))*(1-.78*Math.pow(t,3.4))
      path.set([p.x,p.y,p.z,r],j)
      path.set([normal.x,normal.y,normal.z,0],j+width*4)
      path.set([tangent.x,tangent.y,tangent.z,tone],j+width*8)
    }
    for(let row=0;row<3;row++){
      const last=(offset+row*width+steps)*4
      path.set(path.subarray(last,last+4),last+4)
    }
  }
  // The first layers provide coverage. Fine, sparse, independently curling
  // filaments fill the gaps and soften silhouettes in the close-up camera.
  const levels=[4,8,14,22], counts=[]
  for(let layer=0;layer<levels.at(-1);layer++){
    for(const [id,{radius,tone}] of guides.entries()){
      const base=layer<3,inner=layer>=3&&layer<7
      if(radius<1.6&&layer>5)continue
      const phi=rand()*2*Math.PI,reach=(base?.49:inner?.86:1.16)*Math.sqrt(rand())
      const width=base?Math.min(3.5,radius*(.33+rand()*.27)):inner?.36+rand()*.59:.069+rand()*.157
      const bow=base?.3*rand():inner?1.12*rand():(rand()<.066?6.5:2.51)*rand()
      const length=(base?.835:inner?.81:.76)+rand()*(base?.114:inner?.174:.24)
      const value=base?.63+rand()*.45:inner?.54+rand()*.81:.45+rand()*1.26
      settings.push(id,phi,reach,width)
      profile.push(bow,length,value,rand()*95)
    }
    if(levels.includes(layer+1))counts.push(settings.length/4)
  }
  const pos=[],idx=[]
  for(let i=0;i<=steps;i++){
    pos.push(-1,i,0,1,i,0)
    const j=i*2
    if(i)idx.push(j-2,j-1,j,j,j-1,j+1)
  }
  const geo=new T.InstancedBufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  geo.setAttribute('fibre',new T.InstancedBufferAttribute(new Float32Array(settings),4))
  geo.setAttribute('growth',new T.InstancedBufferAttribute(new Float32Array(profile),4))
  geo.setIndex(idx)
  geo.instanceCount=counts.at(-1)
  const paths=new T.DataTexture(path,width,height,T.RGBAFormat,T.FloatType)
  paths.needsUpdate=true
  const uniforms={
    paths:{value:paths}, grain:{value:fibreMap()}, segments:{value:steps},
    head:{value:new T.Matrix4()},shoulders:{value:new T.Matrix4()},origin:{value:new T.Vector3()},
    drape:{value:new T.Vector2()},padding:{value:0},colour:{value:new T.Color()},lod:{value:1},pixelMM:{value:1},volume:{value:0},
  }
  const mat=new T.ShaderMaterial({vertexShader,fragmentShader,uniforms,side:T.DoubleSide,
    depthWrite:true,transparent:true,forceSinglePass:true})
  const mesh=new T.Mesh(geo,mat)
  mesh.name='waves'
  mesh.renderOrder=3
  mesh.frustumCulled=false
  mesh.userData.counts=counts
  geo.addEventListener('dispose',()=>paths.dispose())
  mesh.setTime=time=>{uniforms.drape.value.y=time}
  mesh.setActor=(actor,loose)=>{
    const head=actor.bones.Head,torso=actor.bones.Spine2
    const sk=actor.root.getObjectByName('body').skeleton
    const hBind=sk.boneInverses[sk.bones.indexOf(head)],tBind=sk.boneInverses[sk.bones.indexOf(torso)]
    uniforms.origin.value.set(0,actor.eyeY,actor.eyes.geometry.boundingBox.max.z)
    uniforms.drape.value.set(loose?1:0,0)
    uniforms.padding.value=/blazer|longcoat|jacket|suit|tux/.test(actor.config.clothes[0])?1:0
    uniforms.colour.value.set(actor.config.hairColor)
    const base=actor.male?.45:.32
    uniforms.volume.value=T.MathUtils.clamp(actor.config.volume??base,0,1)-base
    const cp=new T.Vector3()
    mesh.onBeforeRender=(renderer,scene,camera)=>{
      uniforms.head.value.multiplyMatrices(head.matrixWorld,hBind)
      uniforms.shoulders.value.multiplyMatrices(torso.matrixWorld,tBind)
      cp.setFromMatrixPosition(head.matrixWorld).applyMatrix4(camera.matrixWorldInverse)
      const scale=renderer.domElement.height*camera.projectionMatrix.elements[5]/(-cp.z*2)
      const detail=scale<370?0:scale<960?1:scale<1780?2:3
      geo.instanceCount=counts[detail]
      uniforms.pixelMM.value=1000/scale
      uniforms.lod.value=[1.44,1.22,1.08,1][detail]
    }
  }
  return mesh
}
