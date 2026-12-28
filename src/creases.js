// The main silhouette is deformed on the CPU. A smaller, continuous
// displacement field supplies folds below the ~3 cm spacing of the proxies.
// Distances inside the profiles are millimetres, independent of texture UVs.
const profile=`
  float ridgeAt(float x,float width) {
    float t=x/width;
    float v=1./(1.+t*t);
    return v*v;
  }
  float pleat(float x,float width){
    return ridgeAt(x,width*1.48)-.69*ridgeAt(x-1.48*width,width*.86);
  }
`

// One pressure field for the fitted shell and the separate shirt panels.
// Transverse distance is signed outwards. The fan closes on the compressed
// side of the joint and fades over the back of the elbow and towards the cuff.
export const sleeveField=profile+`
  uniform vec4 bendAxes;
  float sleeveFold(float h,float lateral,float forward,float bend,bool leftArm) {
    vec2 axis=leftArm?bendAxes.xy:bendAxes.zw;
    float t=lateral*axis.y-forward*axis.x;
    float depth=lateral*axis.x+forward*axis.y;
    float a=pleat(h-17.+.36*t+.36*depth,10.8)*ridgeAt(depth-6.,65.);
    float b=pleat(h+11.+.10*t+.11*depth,8.8)*ridgeAt(t+25.,66.);
    float c=pleat(h+52.-.15*t-.42*depth,11.4)*ridgeAt(depth+4.,52.);
    float d=pleat(h-.23*t+.45*depth-70.,15.3)*ridgeAt(t+35.,52.);
    float support=smoothstep(-58.,-4.,depth)*(1.-smoothstep(56.,110.,depth));
    float press=(.063+1.135*bend)*(.035+.965*support);
    float e=pleat(h+30.+.47*t-.24*depth,7.8)*ridgeAt(t-39.,41.);
    return (1.65*a+1.30*b+1.06*c+.89*d+.90*bend*e)*press;
  }
`
const field=`
  uniform vec4 compression;
  varying vec4 frameCloth;
  float pressureFold(vec3 p,vec4 frame){
    float x=p.x, y=p.y, z=p.z;
    float bend=p.x>0.?compression.x:compression.y;
    float seat=compression.z;
    float outer=abs(x);
    float h=frame.x;
    float t=frame.y;
    float depth=frame.z;
    float amount=0.;
`
const bodice=`
    float hip=y-HIP;
    float front=smoothstep(-18.,108.,z);
    float side=smoothstep(54.,151.,outer);
    // Load travels into the armhole, pocket seam or a compressed waist.
    // Damp the front panels on a neutral chest, especially pressed wool.
    float load=hip-.138*x+.07*z+seat*(.19*x-25.);
    float loose=.04+.29*side+.58*seat+.11*compression.w;
    float waist=(1.98*pleat(load-69.,17.)+.87*pleat(load-119.-.24*x,11.)
      +1.18*pleat(load-24.+.31*x,17.))*loose;
    float seam=1.44*pleat(hip-245.+.38*outer+.18*x,14.)*ridgeAt(outer-156.,58.);
    float gathered=seat*(1.9*pleat(load-43.,11.)+1.4*pleat(load-137.,10.))*front;
    float pinch=(1.60*pleat(hip-.51*outer-204.+.07*z,12.)
                +1.11*pleat(hip-.28*outer-215.,9.))*ridgeAt(outer-178.,58.);
    amount=(waist+seam+gathered+pinch)*(1.-smoothstep(325.,407.,hip));
    float elbow=sleeveFold(h,sign(x)*t,depth,bend,x>0.);
    float under=1.41*pleat(h+121.-.43*t,14.)+1.08*pleat(h+sign(x)*t*.38-depth*.22+165.,11.);
    float wrist=1.-smoothstep(183.,253.,-h);
    amount=mix(amount,(elbow+(.17+.48*bend)*under+.48*pleat(h-156.+.36*depth,15.))*wrist,frame.w);
`
const trouser=`
    float hip=y-HIP;
    float back=1.-smoothstep(-63.,11.,depth);
    float face=smoothstep(9.,83.,depth);
    float dir=sign(x);
    // Bias the folds towards the fly and the gusset. Do not carry a
    // horizontal band all the way around the leg or down both shins.
    float crotch=(2.11*pleat(hip+117.+.44*t-.16*z,12.)
                 +1.49*pleat(hip+156.+.22*t+15.*dir,15.))*ridgeAt(t+49.,85.)*face;
    float pocket=1.92*pleat(hip+122.-.64*t,12.)*face*ridgeAt(t-57.,53.);
    float crease=h+.42*t+dir*14.;
    float pit=(2.86*pleat(crease-24.,13.)+2.03*pleat(h-.31*t+24.,11.)
        +1.27*pleat(h+t*.5-66.*dir,15.))*back;
    float knee=pleat(crease-35.*dir,19.)*face*ridgeAt(t-30.*dir,46.);
    float breakAtShoe=(1.57*pleat(h+336.+.44*t+6.*dir,14.)
        +.82*pleat(h+288.-.39*t,17.))*(face+.36*back);
    amount=(.46+.97*seat)*crotch+.57*pocket+(.22+1.47*bend)*pit
      +(.17+.38*bend)*knee+.77*breakAtShoe;
    amount*=1.-smoothstep(-52.,-14.,hip);
`
const skirt=`
    // The two thighs share one front. Pull the bias only at the side dart
    // and the hip, without a discontinuity or a trouser fly down the centre.
    float edge=smoothstep(73.,171.,outer);
    float hipDart=pleat(y-872.+.28*(z-21.)+.07*x,13.)*edge;
    float back=(1.-smoothstep(-71.,-18.,z))*ridgeAt(outer-93.,48.);
    float rise=pleat(y-807.-.27*x,14.)*back;
    float lap=pleat(y-884.+.19*x,16.)*smoothstep(49.,96.,z);
    amount=(.53+.43*seat)*hipDart+.71*rise+seat*.86*lap;
`

export function creaseShader(top,female,relief,closed=false){
  return (top?sleeveField:profile)+field+(top?bodice:closed?skirt:trouser).replace('HIP',female?'916.':'1009.')+
    'return amount*'+relief.toFixed(2)+'; }\n'
}
export const foldsNormal=`
  // Surface gradient in view space. Avoid unstable derivatives on tiny
  // silhouette triangles and tone down texture detail in desktop mode.
  vec3 da=cross(down,normal),db=cross(normal,across);
  float determinantCloth=dot(across,da);
  vec3 gradient=da*dFdx(clothHeight)+db*dFdy(clothHeight);
  float attenuation=1.-smoothstep(.003,.014,max(length(across),length(down)));
  vec3 tiltCloth=sign(determinantCloth)*gradient/max(abs(determinantCloth),1.e-13);
  normal=normalize(normal-attenuation*tiltCloth/max(1.,length(tiltCloth)*1.46));
`
