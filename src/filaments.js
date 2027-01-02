import {finishLevel} from './surfaces.js'
import * as T from 'three'
import {fringeRoots,growsUp} from './forehead.js'
import {fibreMap} from './fibres.js'
import {hairTint} from './vanity.js'
import {rootField} from './rootDensity.js'
import {combSampler} from './strandPath.js'
import {earUniforms,earShader,fitEars} from './earContour.js'

// The groom is a set of space curves. Each instance is a small group of
// fibres or a single flyaway, never the solid outer wall of a tube.
// Sample the curve and a parallel-transport frame in the vertex shader.
const vertexShader=`
uniform sampler2D paths;
uniform mat4 head;
uniform mat4 shoulders;
uniform vec3 origin;
uniform vec2 drape;
uniform float gathered;
uniform float brushEnd;
uniform float groom;
uniform vec3 headFit;
uniform vec2 garment[24];
uniform vec2 outerEdge[24];
uniform float shoulderRidge[9];
uniform float segments;
uniform float lod;
uniform float pixelMM;
uniform float volume;
attribute vec4 fibre;
attribute vec4 growth;
${earShader}
varying float softness;
varying float emerging;
varying vec3 mantle;
varying vec3 axis;
varying vec3 viewVector;
varying vec4 hair;
varying vec4 sampleAt;
varying float terminal;
float hash(float n){ return fract(sin(n*13.113+1.23)*671.514); }
void main(){
  // Negative seeds identify a fabric hair tie. Leave the ordinary
  // colour and highlight randomness on the other fibres untouched.
  // A tied section physically continues under the band. It should remain
  // opaque until the return, even when that point sits high on the head.
  float bound=step(120.,growth.w);
  float seed=abs(growth.w)-bound*128.;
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
  float wave=sin(along*11.3+seed)*.132+sin(along*4.+seed*3.)*.198;
  float angle=fibre.y+wave;
  vec3 radial=n*cos(angle)+b*sin(angle);
  float thick=fibre.z*core.w*(1.+.47*volume);
  float loose=growth.x*(.89*bow+.18*sin(7.*along+seed))*(.2+.8*smoothstep(0.,.19,along));
  vec3 p=core.xyz+radial*(thick+loose)+b*wave*(.64+growth.x*.41);
  float side=smoothstep(41.,78.,abs(p.x));
  float crown=smoothstep(31.,103.,p.y);
  float behind=1.-smoothstep(-155.,-80.,p.z);
  p.z+=headFit.z*smoothstep(23.,76.,p.y)*smoothstep(-63.,-12.,p.z);
  p.x*=mix(1.,headFit.x,smoothstep(-146.,-19.,p.y));
  p.y*=mix(1.,headFit.y,smoothstep(8.,95.,p.y));
  // Short sections meet the ear near their ends, even with more volume.
  float pin=anchor.x>4.?smoothstep(.12,.74,along):anchor.x>0.?1.-smoothstep(-22.,17.,p.y):0.;
  p.x*=1.+(1.-pin)*volume*(.066*side+.148*drape.x*smoothstep(42.,249.,-p.y));
  p.y+=crown*volume*10.;
  p.z-=behind*(1.-pin)*volume*(9.+drape.x*11.*smoothstep(-204.,-52.,p.y));
  fitEar(p,pin,key);
  float w=drape.x*smoothstep(.062,.218,-p.y*.001);
  float tip=drape.x*smoothstep(.112,.42,-p.y*.001);
  p.x+=tip*(1.+.73*gathered)*(4.1*sin(drape.y*1.51+p.y*.013)+2.5*sin(drape.y*.77+p.z*.01));
  p.z+=tip*(1.9*cos(drape.y*1.17+p.x*.015));
  // A third route ends on the shoulder seam. Sliding these short tips
  // forward or back would reopen a triangular gap below the ear.
  if(normalAt.w==0.){
    float row=clamp((abs(p.x)-64.)/12.,0.,7.9999);
    int k=int(row);
    float ridge=mix(shoulderRidge[k],shoulderRidge[k+1],fract(row));
    float gap=ridge+5.-p.y;
    p.y+=.5*(gap+sqrt(gap*gap+32.))*smoothstep(74.,136.,-p.y);
  }else if(drape.x>.5&&p.y < -99.){
    // Route the whole lock to the same side of the collar. Choosing the
    // nearer side independently per vertex can stretch one segment across
    // the neck when the model turns.
    float fall=-p.y;
    float row=clamp((fall-100.)*.05,0.,22.9999);
    int k=int(row);
    // The neck narrows above the clavicle. Blend from an inner support
    // below the earlobe to a broader chest section further down.
    float edge=mix(smoothstep(48.,99.,abs(p.x)),smoothstep(82.,154.,abs(p.x)),smoothstep(180.,291.,fall));
    vec2 upper=mix(garment[k],outerEdge[k],edge);
    vec2 lower=mix(garment[k+1],outerEdge[k+1],edge);
    vec2 limits=mix(upper,lower,fract(row));
    float front=sign(normalAt.w);
    float room=smoothstep(100.,173.,fall);
    float alongZ=front>0.?limits.y:limits.x;
    float slope=(front>0.?upper.y-lower.y:upper.x-lower.x)*.05;
    float gap=(p.z-alongZ)*front;
    float lift=sqrt(gap*gap+126.);
    float contact=.5*(1.-gap/lift);
    float offset=.5*(gap+lift);
    // A freely hanging ponytail keeps its depth, while loose front pieces
    // settle on the shoulders. Both use the same minimum clearance.
    float loft=mix(offset,8.+(offset-8.)*.61,(1.-gathered)*smoothstep(8.,30.,offset));
    float stacks=(1.-gathered)*smoothstep(135.,229.,fall)*max(0.,front);
    float surface=mix(-61.,45.,smoothstep(137.,342.,fall));
    float relative=p.z-surface;
    float layerLift=1.1+15.8*(1.-exp(-.023*(relative+sqrt(relative*relative+84.))));
    loft=mix(loft,layerLift,stacks);
    p.z=mix(p.z,alongZ+front*loft,room);
    t.z=mix(t.z,slope*t.y,room*contact*(.8-.39*stacks));
  }
  mat4 joint=head*(1.-w)+shoulders*w;
  vec4 mv=viewMatrix*joint*vec4(origin+.001*p,1.);
  vec3 tangent=mat3(viewMatrix*joint)*t;
  axis=tangent;
  viewVector=-mv.xyz;
  vec3 across=normalize(cross(tangent,isOrthographic?vec3(0.,0.,1.):normalize(-mv.xyz))+vec3(.00001));
  // Taper the wide core earlier than its outer fibres. At a grazing
  // angle even a subpixel strand keeps a narrow antialiased footprint.
  float strand=abs(fibre.w);
  float wide=smoothstep(.21,1.69,strand);
  float tipStart=mix(.62-.23*wide,.72-.055*wide,smoothstep(100.,198.,-p.y));
  // Long curled ends need a gradual taper over a fixed distance. An early
  // fade shared with short bangs cut off the return at the collarbone.
  terminal=max(bound,brushEnd*smoothstep(49.,99.,-p.y));
  tipStart=mix(tipStart,.805-.028*wide+.059*sin(seed*3.3),terminal);
  tipStart=mix(tipStart,.946,bound);
  if(groom>.5)tipStart=mix(.621-.076*wide,.822,terminal);
  float fade=smoothstep(-.045,.108,along)*(1.-smoothstep(tipStart,1.,along));
  if(groom>.5){
    // A spray of narrower strands softens the roots. The flow near a
    // crossing part must survive dilution, especially at portrait zoom.
    fade*=mix(1.,.96-.21*along,1.-smoothstep(.2,.46,strand));
    float rim=smoothstep(-72.,-24.,p.z)*smoothstep(-25.,25.,p.y);
    float growthPad=mix(1.,groom>1.5?2.6:1.65,rim);
    float rooted=min(1.,along*55./growthPad);
    fade*=smoothstep(-.34,1.,rooted);
  }
  // Negative widths mark upward-growing hairline locks. Stagger their
  // emergence so that the thicker cores do not outline a hard cut edge.
  if(fibre.w<0.)fade*=smoothstep(-.019,.072+.046*wide+.096*hash(seed),along);
  float halfwidth=strand*(.013+.987*fade)*lod*(1.+.45*volume);
  float footprint=max(halfwidth,pixelMM*.72);
  // Coarser levels stand in for many subpixel hairs. Keep the
  // coverage of a wisp as it shrinks, without inflating its silhouette.
  float weight=1.+min(3.10,max(0.,pixelMM-.69)*.78);
  softness=min(1.,halfwidth*weight/footprint);
  // Resolve the emerging shaft in millimetres. The first several mm of
  // a major lock should be lighter than its core even under alpha-to-coverage.
  emerging=0.;
  if(fibre.w<0.){
    vec3 start=texelFetch(paths,tex-ivec2(int(q),0),0).xyz;
    float dist=length(core.xyz-start);
    float span=mix(4.8,10.6,wide)+4.*hash(seed*13.+17.);
    emerging=(1.-smoothstep(.15,span,dist))*(1.-smoothstep(.36,1.08,pixelMM));
    softness*=1.-.595*emerging;
  }
  mv.xyz+=.001*across*position.x*footprint;
  // A broad envelope supplies the large-scale light falloff. The fibre
  // tangent below controls two narrower, direction-dependent glints.
  vec3 shape=normalize(vec3(p.x,clamp(p.y-3.,-42.,120.),p.z+93.));
  vec3 outward=mat3(viewMatrix*joint)*shape;
  mantle=outward;
  float envelope=.72+.39*smoothstep(-.72,.91,dot(outward,vec3(-.44,.68,.58)));
  float skylight=normalAt.w==0.?.74:abs(normalAt.w);
  // Occlusion depends on where a fibre sits in the lock. The outside
  // catches light and the inside stays shaded when the camera turns.
  float coat=dot(radial,shape)*smoothstep(.38,1.04,fibre.z)*bow;
  hair=vec4(dir.w*growth.z*envelope*(.31+.73*skylight)*(1.+coat*.29),along,position.x,seed);
  gl_Position=projectionMatrix*mv;
  sampleAt=vec4(position.x*strand,hash(fibre.x*.173)*.81+hash(seed)*.19,min(0.,growth.w),strand);
}`

const fragmentShader=`
uniform float finishLevel;
uniform vec3 baseTint;
uniform vec3 accentTint;
uniform float blend;
uniform float mixMode;
uniform float coverageCompensation;
uniform float groom;
uniform sampler2D grain;
varying float softness;
varying float emerging;
varying vec3 mantle;
varying vec3 axis;
varying vec3 viewVector;
varying vec4 hair;
varying vec4 sampleAt;
varying float terminal;
void main(){
  vec2 uv=vec2(hair.w+sampleAt.x*.011+.0008*sin(hair.y*9.+hair.w),hair.y);
  vec3 noise=texture2D(grain,uv).rgb;
  float ratio=blend;
  if(mixMode>1.5)ratio=smoothstep(.8,1.16,hair.y*.8+blend*1.16);
  else if(mixMode>.5)ratio=smoothstep(-.064,.064,blend*1.13-.065-sampleAt.y);
  vec3 colour=sampleAt.z<0.?vec3(.059,.049,.057):mix(baseTint,accentTint,ratio);
  if(groom>.5)colour*=mix(vec3(1.07,.89,.78),vec3(.52,.62,.65),step(1.5,groom))+.32*smoothstep(.09,.45,max(max(colour.r,colour.g),colour.b));
  float single=1.-smoothstep(.15,.68,sampleAt.w);
  float edge=abs(hair.z);
  float cover=1.-smoothstep(.26+.37*noise.b,1.04,edge);
  float taper=groom>.5?.737+.211*noise.b:mix(.538+.28*noise.b+.091*single,.79+.15*noise.b,terminal);
  float tips=1.-smoothstep(taper,1.,hair.y);
  float root=smoothstep(-.091,.101,hair.y);
  float opacity=cover*mix(.38+.81*noise.b,1.,single)*tips*root;
  float alpha=min(1.,opacity*1.31)*min(1.,softness*1.19);
  // MSAA converts alpha to a sample mask and blending applies it a
  // second time. Compensate only when fibres fall below a screen pixel.
  alpha=mix(alpha,sqrt(alpha),groom>.5?max(.42,coverageCompensation):coverageCompensation);
  if(alpha<.048)discard;
  if(sampleAt.w>.32&&softness>.71){
    alpha=groom>.5?smoothstep(.065,.965,alpha):smoothstep(.085,.685,alpha);
    if(alpha<.049)discard;
  }
  vec3 v=normalize(viewVector), t=normalize(axis);
  float tilt=(noise.g-.5)*.119+.043*sin(hair.w*7.)+.022*cos(hair.y*8.+hair.w);
  // The window and warm rear panel live in the room. Transform them to
  // the strand frame even when a close-up is pitched or an actor turns.
  bool silk=finishLevel>1.5;
  vec3 key=silk?mat3(viewMatrix)*normalize(vec3(-4.48,4.17,3.63)):normalize(vec3(-.48,.84,.53));
  vec3 back=silk?mat3(viewMatrix)*normalize(vec3(-2.98,3.39,-7.15)):normalize(vec3(.71,.8,-.55));
  vec3 h=normalize(v+key);
  float primary=dot(t,h)+.094+tilt;
  float secondary=dot(t,h)-.176+tilt;
  float rim=dot(t,normalize(v+back))-.093+tilt;
  float a=pow(max(0.,1.-primary*primary),silk?66.:91.);
  float b=pow(max(0.,1.-secondary*secondary),silk?14.:19.);
  float c=pow(max(0.,1.-rim*rim),silk?32.:49.);
  float diff=.7+.3*sqrt(max(0.,1.-pow(abs(dot(t,key)),2.)));
  float streak=mix(.42+noise.x*1.21,1.,single*.48);
  float value=hair.x*streak*(.55+.49*smoothstep(-.06,.283,hair.y));
  vec3 pigment=colour*(.67+.33*diff);
  vec3 light=(vec3(.053,.048,.046)+colour*.15)*a;
  light+=(vec3(.016,.010,.008)+colour*.24)*b;
  light+=(vec3(.031,.027,.029)+colour*.24)*c;
  vec3 result=pigment*value+(light+vec3(.002,.0015,.001))*value*(.49+.99*noise.r);
  if(silk){
    // Large lobe for dyed fibre, finer lobe for the cuticle. Suppress
    // rear scattering inside the lock, and expose it along grazing edges.
    vec3 n=normalize(mantle);
    float window=smoothstep(-.45,.84,dot(n,key));
    float front=clamp(dot(n,v),0.,1.);
    float edgeLight=(1.-front)*(1.-front);
    float behind=smoothstep(-.64,.71,dot(n,back));
    float flank=dot(t,normalize(v+mat3(viewMatrix)*normalize(vec3(3.21,4.02,-3.71))))+.112+tilt;
    float side=pow(max(0.,1.-flank*flank),28.);
    float fibre=mix(streak,1.,.19);
    float through=(.21+.79*behind)*(.24+edgeLight);
    float warmth=smoothstep(.27,.99,hair.y);
    vec3 shaft=hair.x*fibre*colour*mix(vec3(.89,.89,.94),vec3(1.20,1.12,1.06),warmth);
    vec3 dye=sqrt(max(vec3(.002),colour));
    vec3 reflection=a*(.23+.77*window)*vec3(.123,.118,.119);
    reflection+=b*(.34+.66*window)*(dye*vec3(.212,.167,.137)+vec3(.017,.011,.009));
    reflection+=through*(c+.246)*(dye*vec3(.36,.24,.148)+vec3(.102,.063,.044));
    reflection+=side*(.117+.65*edgeLight)*vec3(.061,.063,.077);
    reflection+=vec3(.0029,.0027,.0038);
    result=shaft*(.82+.267*diff)+reflection*value*(.64+.81*noise.r)*(groom>.5?.48:1.);
  }
  // Small hairs let the colour of the skin below show through.
  vec3 warm=vec3(.114,.073,.060)+.64*colour;
  result=mix(result,warm,pow(max(0.,emerging),1.44)*(.54+.23*noise.g));
  if(groom>.5){
    float satin=smoothstep(-.43,.83,dot(normalize(mantle),key));
    result*=vec3(1.13,1.055,1.002)*(.78+.24*noise.b);
    result+=vec3(.018,.013,.010)*satin*value*(.49+.51*noise.g);
    // Suppress opaque, needle-like roots without changing the crown.
    alpha*=mix(.38,1.,smoothstep(-.01,.139,hair.y));
  }
  gl_FragColor=vec4(result,alpha);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`

// Fit long ends to the dressed torso once per outfit, in the same space as
// the guides. Each 20 mm row encloses a strip around both shoulder blades.
// The shader interpolates the rows smoothly; no per-garment depth offsets.
function shoulderProfile(actor,origin,profile,outer,ridge){
  if(ridge)ridge.fill(-198)
  for(const slot of [profile,outer])for(const p of slot)p.set(-136,-84)
  const point=new T.Vector3()
  // Raised collars sit under the garment mesh, not at the scene root.
  // Include the live fitted trim just once when routing the long guides.
  const layers=actor.root.children.slice()
  if(finishLevel.value>1&&actor.edging?.parent?.visible&&!layers.includes(actor.edging))layers.push(actor.edging)
  for(const mesh of layers){
    if(!mesh.visible||!mesh.isSkinnedMesh||!mesh.geometry)continue
    const a=mesh.geometry.attributes.position
    for(let i=0;i<a.count;i++){
      point.fromBufferAttribute(a,i).sub(origin).multiplyScalar(1000)
      const x=Math.abs(point.x)
      if(x<24||x>183)continue
      // Use the broad surface below a lock. A pocket, button or the end
      // of a necktie should never prop up all the hair over the upper chest.
      if(mesh===actor.edging&&point.y< -398)continue
      // Sample the highest seam at each distance from the neck. Share the
      // rest-pose profile between the two sides to prevent a one-sided step.
      if(ridge&&point.y< -88&&point.y> -198&&point.z< -38&&point.z> -198){
        const k=Math.round((x-64)/12)
        if(k>=0&&k<ridge.length)ridge[k]=Math.max(ridge[k],point.y)
      }
      const k=Math.round((-point.y-100)/20)
      if(k<0||k>=profile.length)continue
      // Overlap the two rails across the clavicle. One shared bounding
      // box would make strands near the arm hover over a fitted shirt.
      if(x<127){
        profile[k].x=Math.min(profile[k].x,point.z-4)
        // Exclude the chin at the top of the strip. Extending it down the
        // neck was forcing the whole curtain away from the shoulder.
        if(k>0)profile[k].y=Math.max(profile[k].y,point.z+4)
      }
      if(x>(k<7?68:98)){
        outer[k].x=Math.min(outer[k].x,point.z-5)
        outer[k].y=Math.max(outer[k].y,point.z+5)
      }
    }
  }
  if(ridge){
    const seam=ridge.slice()
    for(let k=1;k<ridge.length-1;k++)ridge[k]=Math.max(ridge[k],.5*(seam[k-1]+seam[k+1]))
  }
  profile[0].y=profile[1].y
  for(let k=0;k<outer.length;k++){
    outer[k].x=Math.min(outer[k].x,profile[k].x+24)
    outer[k].y=Math.max(outer[k].y,profile[k].y-(k<7?18:28))
  }
  // Leave space for lapels and seams but round a change in slope across
  // several samples. A straight lock can bridge a small indentation.
  for(const rows of [profile,outer]){
    for(const range of [2,1]){
      const base=rows.map(v=>v.clone())
      for(let k=0;k<rows.length;k++){
        const left=base[Math.max(0,k-range)],right=base[Math.min(rows.length-1,k+range)]
        rows[k].x=Math.min(rows[k].x,(left.x+right.x)*.5-.9)
        rows[k].y=Math.max(rows[k].y,(left.y+right.y)*.5+.9)
      }
    }
    // After leaving a convex panel the hair hangs down. Do not
    // pull the tips tightly back in under the last support point.
    for(let k=10;k<rows.length;k++){
      rows[k].y=Math.max(rows[k].y,rows[k-1].y-1.6)
      rows[k].x=Math.min(rows[k].x,rows[k-1].x+2.4)
    }
  }
}

export function makeFibres(baseGuides,steps,baseRand,{guides:rimGuides,rand:rimRand,cover,portrait=false}){
  const guides=baseGuides.concat(rimGuides)
  const rows=guides.length, stride=steps+2
  const columns=Math.ceil(rows/512),width=stride*columns,height=Math.min(512,rows)*3
  const path=new Float32Array(width*height*4)
  const sample=combSampler(guides.reduce((n,g)=>Math.max(n,g.points.length),2),steps)
  const normal=new T.Vector3(),tangent=new T.Vector3()
  const acrossX=new T.Vector3(1,0,0),acrossZ=new T.Vector3(0,0,1)
  function rgba(j,x,y,z,w){
    path[j]=x;path[j+1]=y;path[j+2]=z;path[j+3]=w
  }
  for(const [id,{points,radius,tone}] of guides.entries()){
    const offset=(id%512)*3*width+Math.floor(id/512)*stride
    const centre=sample(points)
    const side=guides[id].shoulder?0:points.at(-1).z<-93?-1:1
    for(let i=0;i<=steps;i++){
      const p=centre[i]
      tangent.subVectors(centre[Math.min(i+1,steps)],centre[Math.max(i-1,0)]).normalize()
      if(!i)normal.crossVectors(tangent,Math.abs(tangent.x)<.91?acrossX:acrossZ).normalize()
      normal.addScaledVector(tangent,-normal.dot(tangent)).normalize()
      const j=(offset+i)*4
      const t=i/steps
      const r=radius*(.53+.47*T.MathUtils.smoothstep(t,0,.21))*(1-.78*Math.pow(t,3.4))
      rgba(j,p.x,p.y,p.z,r)
      rgba(j+width*4,normal.x,normal.y,normal.z,side)
      rgba(j+width*8,tangent.x,tangent.y,tangent.z,tone)
    }
    for(let row=0;row<3;row++){
      const last=(offset+row*width+steps)*4
      path.copyWithin(last+4,last,last+4)
    }
  }
  // The first layers provide coverage. Fine, sparse, independently curling
  // filaments fill the gaps and soften silhouettes in the close-up camera.
  // Include the four inner fibres even at full-body distance. These
  // carry the curved ends of locks and the denser edges of the part.
  const levels=portrait?[1,2,3,4,6]:[7,9,12,18,34], counts=[]
  const rooted=guides.map(growsUp)
  const densityLevels=guides.map(({finish,radius})=>
    finish==='loose'||finish==='baby'?2:radius<1.42?7:levels.at(-1))
  const n=densityLevels.reduce((a,b)=>a+b,0)
  const settings=new Float32Array(n*4),profile=new Float32Array(n*4)
  const anchors=new Float32Array(n*2)
  let cursor=0
  for(let layer=0;layer<levels.at(-1);layer++){
    for(let id=0;id<rows;id++){
      if(layer>=densityLevels[id])continue
      const {radius,finish}=guides[id]
      const rand=id<baseGuides.length?baseRand:rimRand
      const base=layer<3,inner=layer>=3&&layer<7
      const loose=finish==='loose',edge=finish==='temple'||finish==='ribbon'||finish==='neck'||finish==='fringe'
      const phi=rand()*2*Math.PI,reach=(base?.49:inner?.86:1.16)*Math.sqrt(rand())
      const width=loose?.062+rand()*.083:finish==='baby'?.046+rand()*.061:
        base?Math.min(2.71,radius*(.253+rand()*.264))*(edge?.86:1):
        inner?.214+rand()*.492:.046+rand()*.116
      const bow=base?.18*rand():inner?.91*rand():(rand()<.04?4.08:2.1)*rand()
      const length=loose?.985:edge||finish==='nap'?.892+rand()*.108:
        (base?.848:inner?.855:.795)+rand()*(base?.121:inner?.132:.205)
      const value=base?.63+rand()*.45:inner?.54+rand()*.81:.45+rand()*1.26
      anchors[cursor/2]=guides[id].anchor||0
      anchors[cursor/2+1]=guides[id].end||anchors[cursor/2]
      settings[cursor]=id
      settings[cursor+1]=phi
      settings[cursor+2]=portrait?reach*(loose?.52:.92):reach
      settings[cursor+3]=(rooted[id]?-1:1)*width*(portrait?(loose?.76:layer===0?.96:layer===1?.659:layer===2?.327:layer===3?.355:.227):1)*(finish==='fringe'?(base?.87:.57):1)
      profile[cursor]=portrait?(loose?.49:.76)*bow:bow
      // A proportional trim removes the entire bend from a long lock.
      // Keep its core close to the curved tip and stagger outer fibres.
      const long=guides[id].points.at(-1).y < -82
      const trim=finish==='gather'?.05:finish==='neck'?.17:finish==='fringe'?.25:id>=baseGuides.length?.55:long?(base?.28:inner?.42:.52):1
      profile[cursor+1]=1-(1-length)*(portrait?(long?.12:.46):trim)
      profile[cursor+2]=value
      const seed=rand()*95
      profile[cursor+3]=guides[id].tie?-(1+seed):finish==='gather'?seed+128:seed
      cursor+=4
    }
    if(levels.includes(layer+1))counts.push(cursor/4)
  }
  // A desktop-size actor still uses the complete set of guide curves.
  // Skip invisible intermediate samples by selecting one of three index
  // ranges, leaving the same path, grouping and finish on every level.
  const pos=[],idx=[],ranges=[]
  for(let i=0;i<=steps;i++)pos.push(-1,i,0,1,i,0)
  for(const stride of [4,2,1]){
    const start=idx.length
    for(let i=stride;i<=steps;i+=stride){
      const a=2*(i-stride),b=2*i
      idx.push(a,a+1,b,b,a+1,b+1)
    }
    ranges.push([start,idx.length-start])
  }
  const geo=new T.InstancedBufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  geo.setAttribute('fibre',new T.InstancedBufferAttribute(settings,4))
  geo.setAttribute('growth',new T.InstancedBufferAttribute(profile,4))
  geo.setAttribute('anchor',new T.InstancedBufferAttribute(anchors,2))
  geo.setIndex(idx)
  geo.instanceCount=counts.at(-1)
  geo.setDrawRange(...ranges[2])
  const paths=new T.DataTexture(path,width,height,T.RGBAFormat,T.FloatType)
  paths.needsUpdate=true
  const ridge=guides.some(g=>g.shoulder)?new Float32Array(9):null
  const uniforms={
    finishLevel,groom:{value:portrait?(steps>30?2:1):0},paths:{value:paths}, grain:{value:fibreMap()}, segments:{value:steps},
    brushEnd:{value:0},
    head:{value:new T.Matrix4()},shoulders:{value:new T.Matrix4()},origin:{value:new T.Vector3()},
    headFit:{value:new T.Vector3(1,1,0)},
    ...earUniforms(),
    drape:{value:new T.Vector2()},gathered:{value:0},garment:{value:Array.from({length:24},()=>new T.Vector2())},
    shoulderRidge:{value:ridge||new Float32Array(9)},
    outerEdge:{value:Array.from({length:24},()=>new T.Vector2())},
    baseTint:{value:new T.Color()},accentTint:{value:new T.Color()},blend:{value:0},mixMode:{value:0},
    lod:{value:1},pixelMM:{value:1},coverageCompensation:{value:0},volume:{value:0},
  }
  const mat=new T.ShaderMaterial({vertexShader,fragmentShader,uniforms,side:T.DoubleSide,
    depthWrite:true,transparent:true,forceSinglePass:true})
  const mesh=new T.Mesh(geo,mat)
  mesh.name='waves'
  // Only the central two fibres in each lock cast a silhouette. The
  // outer highlights and loose wisps stay under the pixel budget.
  const shadow=new T.ShaderMaterial({
    vertexShader,uniforms:{...uniforms,pixelMM:{value:.16},lod:{value:.97}},
    fragmentShader:`
      varying float softness;
      varying vec4 hair;
      varying vec4 sampleAt;
      void main(){
        if(sampleAt.w<.18||abs(hair.z)>.91||softness<.54)discard;
        gl_FragColor=vec4(1.);
      }
    `,
    side:T.DoubleSide,blending:T.NoBlending,colorWrite:false
  })
  mesh.customDepthMaterial=shadow
  geo.addEventListener('dispose',()=>shadow.dispose())
  mesh.renderOrder=3
  mesh.frustumCulled=false
  mesh.userData.counts=counts
  const density=rootField(path,width,steps,rows)
  const fitFringe=portrait?()=>{}:fringeRoots(guides,paths,steps)
  geo.addEventListener('dispose',()=>{paths.dispose();density.dispose()})
  mesh.setTime=time=>{uniforms.drape.value.y=time}
  mesh.setTint=look=>{
    const {a,b,weight,mode}=hairTint(look)
    uniforms.baseTint.value.copy(a)
    uniforms.accentTint.value.copy(b)
    uniforms.blend.value=weight
    uniforms.mixMode.value=mode
  }
  mesh.setVolume=actor=>{
    const base=actor.model?(actor.male?.49:.37):(actor.male?.45:.32)
    uniforms.volume.value=T.MathUtils.clamp(actor.config.volume??base,0,1)-base
    actor.root.getObjectByName('body').material.userData.hairSize.value.z=uniforms.volume.value
    fitFringe(actor,uniforms)
  }
  mesh.setActor=(actor,loose)=>{
    const head=actor.bones.Head,torso=actor.bones.Spine2
    const sk=actor.root.getObjectByName('body').skeleton
    const hBind=sk.boneInverses[sk.bones.indexOf(head)],tBind=sk.boneInverses[sk.bones.indexOf(torso)]
    uniforms.origin.value.set(0,actor.eyeY,actor.eyes.geometry.boundingBox.max.z)
    // Measure the edited temporal ridge and crown, excluding the ears.
    // End the scale before reaching shoulder-length layers.
    const positions=actor.root.getObjectByName('body').geometry.attributes.position
    let width=0,height=0
    for(let j=0;j<positions.count;j++){
      const y=positions.getY(j)-actor.eyeY
      if(y<=0)continue
      const x=Math.abs(positions.getX(j))
      if(x>.1)continue
      height=Math.max(height,y)
      const z=positions.getZ(j)-uniforms.origin.value.z
      if(y>.026&&y<.075&&z<-.05&&z>-.14)width=Math.max(width,x)
    }
    uniforms.headFit.value.set(T.MathUtils.clamp(width/.072,.91,1.19),
      T.MathUtils.clamp(1+.84*(height/.111-1),.80,1.27),13.45*(actor.config.detail?.foreheadSlope||0))
    if(actor.model){
      const size=actor.model.u.cut.value
      uniforms.origin.value.fromArray(actor.model.asset.meta.origin).multiplyScalar(.001)
      uniforms.headFit.value.set(size.x,size.y,size.z)
    }
    if(portrait){
      for(const box of uniforms.earBox.value)box.w=0
    }else fitEars(actor,positions,uniforms,cover)
    uniforms.brushEnd.value=actor.male?0:1
    uniforms.drape.value.set(loose?1:0,0)
    uniforms.gathered.value=['flow_tail','ponytail01'].includes(mesh.userData.style)?1:0
    if(loose)shoulderProfile(actor,uniforms.origin.value,uniforms.garment.value,uniforms.outerEdge.value,ridge)
    mesh.setTint(actor.config)
    mesh.setVolume(actor)
    const cp=new T.Vector3(),data=actor.root.getObjectByName('body').material.userData
    data.hairDensity.value=density
    data.hairSize.value.set(uniforms.headFit.value.x,uniforms.headFit.value.y,uniforms.volume.value,uniforms.headFit.value.z)
    function updateGroom(){
      uniforms.head.value.multiplyMatrices(head.matrixWorld,hBind)
      uniforms.shoulders.value.multiplyMatrices(torso.matrixWorld,tBind)
    }
    mesh.onBeforeShadow=()=>{
      updateGroom()
      geo.instanceCount=Math.min(rows*2,counts.at(-1))
      geo.setDrawRange(...ranges[1])
    }
    mesh.onBeforeRender=(renderer,scene,camera)=>{
      updateGroom()
      cp.setFromMatrixPosition(head.matrixWorld).applyMatrix4(camera.matrixWorldInverse)
      const scale=renderer.domElement.height*camera.projectionMatrix.elements[5]/(-cp.z*2)
      const detail=scale<410?0:scale<740?1:scale<1260?2:scale<2080?3:4
      geo.instanceCount=counts[detail]
      geo.setDrawRange(...ranges[detail===0?0:detail<3?1:2])
      uniforms.pixelMM.value=1000/scale
      uniforms.coverageCompensation.value=mat.alphaToCoverage?1-T.MathUtils.smoothstep(scale,520,1500):0
      uniforms.lod.value=1+.49*(1-T.MathUtils.smoothstep(scale,80,1900))
    }
  }
  return mesh
}
