import * as T from 'three'

// Blender exports each piercing or charm in local millimetres relative to
// its attachment point. Materials are shared across both characters.
const finishes={
  jet:[0x151519,.198,.085,1.75],graphite:[0x15151b,.192,.28,1.27],
  cacao:[0x583533,.36,.04,1.72],boxcalf:[0x1e1c20,.28,.09,1.82],
  nappa:[0x25252b,.49,.037,1.46],binding:[0x494448,.51,.07,1.4],
  acetate:[0x201d24,.235,.11,1.85],amber:[0xa66b3e,.25,.3,2.35],
  clear:[0xd7e6f6,.1,.12,1.72],smoke:[0x262432,.15,.37,1.92],
  lensEdge:[0xc5d7ef,.2,.35,1.39],midnight:[0x293449,.48,.05,1.54],
  selvedge:[0x455268,.52,.07,1.41],chestnut:[0x693c32,.51,.07,1.65],
  edgepaint:[0x371b20,.44,.06,1.62],ink:[0x29202c,.4,.06,1.53],
  silkcord:[0x65525b,.47,.08,1.52],
  marine:[0x046e95,.11,.72,3.25],carbon:[0x17212b,.29,.26,2.05],
  porcelain:[0xfdfbf7,.28,.08,1.95],ivory:[0xebe3d5,.58,.02,1.45],
  strap:[0x3c271e,.52,.08,1.8],piping:[0xbda583,.55,.07,1.62],
  dial:[0xfff6dc,.32,.05,1.8],espresso:[0x7c412d,.28,.02,1.8],
  crema:[0xbf7747,.42,.09,1.4],cypress:[0x1d4843,.58,.04,1.8],
  gold:[0xefba75,.19,.9,3.5],platinum:[0xc8cfdd,.16,.84,3.6],
  garnet:[0x8e1031,.12,.26,2.1],onyx:[0x15131d,.13,.28,2.6],
  pearl:[0xfff4e4,.23,.15,2],crystal:[0xd2e2f3,.13,.55,3.2],
  burnish:[0x754121,.34,.54,2.4],ribbon:[0x2a2634,.59,.12,1.1],rim:[0x524b60,.53,.15,1.25]
}
export const polish=Object.fromEntries(Object.entries(finishes).map(([key,[color,roughness,metalness,envMapIntensity]])=>
  [key,new T.MeshStandardMaterial({name:key,color,roughness,metalness,envMapIntensity,
    side:T.DoubleSide,flatShading:['garnet','onyx','crystal'].includes(key)})]))

// Bind the grain to the leather in local millimetres. Fade the
// texture before its cell is smaller than the screen footprint.
for(const key of ['ivory','strap','midnight','chestnut','ink','cacao','boxcalf','nappa']){
  const material=polish[key]
  material.customProgramCacheKey=()=>key==='ivory'?'ivory':'pebbled'
  material.onBeforeCompile=shader=>{
    shader.vertexShader='varying vec3 leather;\n'+shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\nleather=position;')
    shader.fragmentShader='varying vec3 leather;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      vec2 coord=(leather.xy+vec2(.34,-.53)*leather.z)*.98;
      vec2 cell=floor(coord),p=fract(coord);
      vec2 jitter=fract(sin(vec2(dot(cell,vec2(36.3,19.8)),dot(cell,vec2(14.9,49.8))))*237.5);
      float hide=1.-smoothstep(.36,1.8,length(fwidth(coord)));
      float pebble=smoothstep(.22,.58,length(p-.50+(jitter-.50)*.29));
      float grain=(jitter.x-.5)*.086+.085*(.48-pebble);
      diffuseColor.rgb*=.975+grain*hide;
      float line=abs(leather.y+119.);
      float run=fract((leather.x*.92+leather.z)*.246);
      float stitch=(1.-smoothstep(.22,.46+fwidth(line)*.72,line))*smoothstep(.15,.26,run)*(1.-smoothstep(.8,.92,run));
      ${key==='ivory'?'diffuseColor.rgb*=1.-stitch*.24;':''}
    `)
  }
}
// Clear lenses carry a faint highlight but never mask lashes or brows.
for(const [mat,opacity] of [[polish.clear,.061],[polish.lensEdge,.58]]){
  mat.transparent=true
  mat.opacity=opacity
  mat.depthWrite=false
  mat.forceSinglePass=true
}
polish.clear.onBeforeCompile=shader=>{
  shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
    vec3 view=normalize(vViewPosition);
    float rim=1.-abs(dot(view,normal));
    vec3 ray=reflect(-view,normal);
    float stripe=exp(-290.*pow(abs(ray.y+.31*ray.x-.19),2.));
    diffuseColor.a+=.153*stripe+.28*rim*rim;
    outgoingLight=mix(vec3(.26,.34,.44),vec3(1.),stripe);
    #include <opaque_fragment>
  `)
}
polish.graphite.onBeforeCompile=shader=>{
  shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
    vec3 ray=reflect(-normalize(vViewPosition),normal);
    float window=smoothstep(.06,.13,ray.y-.26*ray.x)*(1.-smoothstep(.36,.43,ray.y-.26*ray.x));
    outgoingLight=outgoingLight*.25+mix(vec3(.004),vec3(.046,.054,.06),
      smoothstep(-.17,.67,ray.y))+.024*window;
    #include <opaque_fragment>
  `)
}
polish.smoke.onBeforeCompile=shader=>{
  shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
    vec3 ray=reflect(-normalize(vViewPosition),normal);
    float stripe=exp(-190.*pow(abs(ray.y-.43*ray.x-.29),2.));
    outgoingLight=outgoingLight*.39+mix(vec3(.013,.009,.013),vec3(.086,.084,.104),
      smoothstep(-.4,.78,ray.y))+.051*stripe;
    #include <opaque_fragment>
  `)
}
// Coated glass changes colour between the horizon and the upper edge.
// Reflect in view space, independent of the backdrop of the fitting room.
polish.marine.onBeforeCompile=shader=>{
  shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
    vec3 sky=reflect(-normalize(vViewPosition),normal);
    float horizon=sky.y-.1*sky.x;
    float band=smoothstep(-.22,.32,horizon);
    vec3 sea=mix(vec3(.002,.024,.067),vec3(.031,.16,.54),band);
    float rim=pow(1.-abs(dot(normal,normalize(vViewPosition))),2.);
    float strip=smoothstep(.22,.34,sky.x+sky.y*.38)*(1.-smoothstep(.41,.54,sky.x+sky.y*.38));
    vec3 flash=vec3(.035,.25,.33)*exp(-10.*abs(horizon-.057));
    outgoingLight=outgoingLight*.29+sea+flash+vec3(.18,.22,.28)*(rim+strip*band*.48);
    #include <opaque_fragment>
  `)
}
function setting(block,key){
  const [at,n,ranges]=block.header[key]
  const pos=Float32Array.from(block.array(Int16Array,at,n*3),v=>v/128)
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.BufferAttribute(pos,3))
  let cursor=0
  for(const [i,[,count]] of ranges.entries()){
    g.addGroup(cursor,count,i)
    cursor+=count
  }
  g.setIndex(new T.BufferAttribute(block.array(Uint16Array,at+n*6,cursor),1))
  g.computeVertexNormals()
  return g
}

export function jewel(block,key){
  const mesh=new T.Mesh(setting(block,key),block.header[key][2].map(([name])=>polish[name]))
  mesh.name=key
  return mesh
}

export function cable(block,path,material,width){
  const n=Math.max(1,Math.round(path.getLength()/(2.102*width)))
  const mesh=new T.InstancedMesh(setting(block,'link'),material,n)
  mesh.name='cable-links'
  const p=new T.Vector3(),t=new T.Vector3(),z=new T.Vector3(),y=new T.Vector3()
  const frame=new T.Matrix4(),roll=new T.Matrix4(),size=new T.Vector3().setScalar(width)
  for(let i=0;i<n;i++){
    const u=(i+.5)/n
    path.getPointAt(u,p)
    path.getTangentAt(u,t)
    // Transport the normal through the shoulder turn. Interlock adjacent
    // links at right angles. The master link is aligned along local X.
    if(i===0)z.set(0,0,1)
    y.crossVectors(z,t).normalize()
    z.crossVectors(t,y)
    frame.makeBasis(t,y,z).multiply(roll.makeRotationX(i%2?.71:.71-Math.PI/2))
    mesh.setMatrixAt(i,frame.scale(size).setPosition(p))
  }
  return mesh
}
