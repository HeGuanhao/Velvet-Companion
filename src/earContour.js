import {Vector2,Vector3,Vector4} from 'three'
import {makeComb,mirror,mix} from './grooms.js'

// Follow the outer rim from the tragus, over the helix and down behind
// the ear. Each entry is a MakeHuman vertex id and a nominal y/z in mm
// relative to eye level. The second ear has the same topology.
const arch=[
  [12011,-26,-82],[12032,-19,-81],[12023,-13,-81],[12026,-5,-84],
  [12024,0,-89],[12014,3,-92],[12012,7,-98],[12015,5,-104],
  [12021,1,-108],[12016,-2,-111],[12022,-7,-113],[12018,-13,-114],
  [12017,-19,-112],[12029,-26,-110]
]
const ring=[...arch.map(([id])=>id),12030,12031,12028,12027,12019,12013,12020]
const outline=[...ring,...Array.from({length:22},(_,i)=>12034+i)]
const rows=13
const temples=[859,7564,935,7636]
const slots=temples.length+2*arch.length
const depthBias=male=>male?0:12
const templeWidth=male=>male?76:74

// Classify an entire lock at the height of the upper ear. A long piece
// crossing the lobe must not switch sides as it bends or as the ear turns.
// Positive anchors follow the rim, zero falls freely. Negative anchors
// route a lock behind the ear or down in front of the cheek.
function routeLock({points,anchor},cover){
  if(anchor||points.at(-1).y>-29)return 0
  for(let k=1;k<points.length;k++){
    const a=points[k-1],b=points[k]
    if(a.y<=-10||b.y>-10)continue
    const t=(-10-a.y)/(b.y-a.y),x=mix(a.x,b.x,t),z=mix(a.z,b.z,t)
    if(cover[+(x>0)]||Math.abs(x)<54||z>-43||z<-144)return 0
    return z<-68?-1:-2
  }
  return 0
}

function buildRim(c,s,male,offset,sweep){
  const {rand,jitter:j,lock}=c
  const x0=templeWidth(male)
  // The dense underneath and the staggered tips both sit under the
  // existing top layer. A swept style follows the direction of its part.
  for(let layer=0;layer<2;layer++){
    const count=layer?58:82
    for(let i=0;i<count;i++){
      const f=(i+rand())/count,t=f*(arch.length-1)
      const k=Math.floor(t),a=arch[k],b=arch[k+1]
      const bend=Math.sin(f*3.142),side=Math.cos(f*3.142)
      const y=mix(a[1],b[1],t-k)
      const z=mix(a[2],b[2],t-k)+depthBias(male)
      const wave=Math.sin(33*f+1.61*s+layer)*1.54
      const x=x0+.9+4.67*bend-1.8*f+layer*1.53+j(1.04)
      const d=sweep+wave+j(1.6)
      const point=z+side*(layer?3.9:2.45)+j(1.09)
      const last=y+(layer?-4.12:-12.45)+wave+j(layer?3.2:1.62)
      const line=mirror([
        [x-11,49+j(6),z+d*1.7+16*side],
        [x+.4,41+j(4),z+d+12*side],
        [x+2.8,28+3*bend+j(2),z+d*.71+10*side],
        [x+1.1,17+.23*y,point+d*.43+7.1*side],
        [x+.4,y+6.9,point+d*.19+4.7*side],
        [x-.36,last,point+.28*side]
      ],s)
      lock(line,layer?1.31+j(.61):2.4+j(.48),layer?-.042:-.146,'temple')
      c.guides.at(-1).anchor=offset+t
    }
  }
}

function blendTemple(c,s,male,offset,sweep){
  const {rand,jitter:j,lock}=c
  const x0=templeWidth(male)
  // The first bend of the helix swings farther forward than the
  // sideburn as the ear turns. Short, overlapping strands bridge it.
  for(let i=0;i<28;i++){
    const f=(i+rand())/28,drift=1.25*Math.sin(f*17+s)+j(.64)
    const x=x0+1.3+2.4*f+drift*.46
    const z=depthBias(male)-79.7-18.2*f
    const lift=15*f+j(1.42)
    const path=mirror([
      [x-7,34+j(3),z+sweep*.7+6],[x+1.6,26+j(3),z+sweep*.32+3],
      [x+1.1,10+lift*.44,z+drift],[x+1,-4+lift*.73,z+drift*.75],
      [x-1,-17.5+lift,z+2.3+j(.9)]
    ],s)
    lock(path,.95+rand()*.92,-.17,'temple')
    c.guides.at(-1).anchor=offset+2.2+3.86*f
  }
  // Smaller, crossing sweeps soften the upper edge. Attach the front
  // and rear to different parts of the rim so they can rotate together.
  for(let i=0;i<21;i++){
    const f=(i+rand())/21
    const r=f*7-1.1+j(.9),x=x0-1.75+j(1.01),z=depthBias(male)
    const path=[
      [x-9,26+r,z-58],[x,23+r,z-70],
      [x+1.5,13+r*.88,z-84],[x+2,8+r,z-93],
      [x+1,6+r,z-100],[x,2+r,z-107],
      [x-2,-4+r,z-112],[x-5+j(1.1),-13+r+j(3),z-116+j(2)]
    ]
    lock(mirror(path,s),1.05+rand()*.88,-.29,'temple')
    const guide=c.guides.at(-1)
    guide.anchor=offset+2
    guide.end=offset+11
  }
}

function blendNape(c,s,male,offset,swept){
  const {rand,jitter:j,lock}=c
  const x0=templeWidth(male),arc=swept?9:0
  // Graduate the locks into the back instead of leaving a thin, isolated
  // point when a small ear moves away from the hair at the nape.
  for(let i=0;i<51;i++){
    const f=(i+rand())/51
    const x=x0-2.23-5*f+j(.9)
    const z=-113-33*f+depthBias(male)
    const y=-18-29*f**.78+j(4)
    const path=mirror([
      [x-7,42+j(3),z+8+arc],[x+3,29+j(4),z+4+arc],
      [x+4,13,z+j(1.6)+.6*arc],[x+2,-2.5,z-j(1.6)],
      [x+.2,y*.62,z-2.7],[x-4,y,z-3-j(2)]
    ],s)
    lock(path,1.21+rand()*.95,-.113,'temple')
    c.guides.at(-1).anchor=offset+11
  }
}

// The outer temple follows a single C from the crown, around the
// head and forward at the tip. Seats along the helix move with the ear.
function archCurtain(c,s,offset,inset=0){
  const {rand:r,jitter:j,lock}=c
  for(let k=0;k<8;k++){
    const phase=Math.sin(2.5*k+s)
    for(let i=0;i<9;i++){
      const h=(i+r())/9-.5
      const f=(k+.5+h)/8
      const slot=11-8.5*f
      const n=Math.floor(slot),a=arch[n],b=arch[n+1]
      const crest=mix(a[1],b[1],slot-n)
      const d=-135+56*f+phase*.88+j(.84)
      const w=87.5+3.55*Math.sin(1.95*f)+phase*.68+j(.57)-inset
      const tip=crest-13+j(2.4)
      const points=[[32,112,d+37],[51,111,d+30],[65,99,d+23],
        [78,81,d+12],[w-4.4,64,d+5],[w,43,d],[w-1,28,d+.4],
        [w-4,17,d+5],[82-inset*.8,8,d+12],[78-inset*.3,tip*.43,d+20],[75,tip,d+26]]
      const fine=i%3===0
      const line=mirror(points.map(([x,y,z])=>[x+j(.69),y+j(1.26),z+j(.71)]),s)
      lock(line,fine?.79:2.31+j(.43),phase*.04,'fringe')
      c.guides.at(-1).anchor=offset+slot
    }
  }
}

// The short rows in front of the ear used to descend as far as the
// sideburn, leaving two separate points in a front view. Graduate the
// rim into the one longer point, keeping the moving ear anchors intact.
function taperSideburns(main,rim){
  for(const {anchor,points} of main){
    if(anchor!==1&&anchor!==2)continue
    for(const p of points){
      const t=Math.max(0,Math.min(1,(6-p.y)/32))
      const taper=t*t*(3-2*t)
      const bridge=Math.max(0,Math.min(1,(-p.z-73)/7))
      p.x+=Math.sign(p.x)*(2.52*taper+2.28*bridge*Math.sin(Math.PI*t))
      p.z=mix(p.z,-76.6,.46*taper)
    }
  }
  for(const {anchor,end,points} of rim){
    const slot=(anchor-temples.length-1)%arch.length
    if(end||slot<0||slot>3.1)continue
    for(const p of points){
      const f=Math.max(0,Math.min(1,(9-p.y)/26))*(1-(slot/3.1)**2)
      p.x=mix(p.x,Math.sign(p.x)*72.42,f)
      p.y+=Math.max(0,-p.y-12)*.42*f
    }
  }
}

// A separate random stream keeps the existing part, curls and flyaways
// unchanged when the number of small ear sections changes.
export function earLayers(style,male,cut,main){
  const c=makeComb('rim-'+style,male)
  const swept=male?['slick','retro','tie'].includes(cut.fringe):!!cut.up
  const forward=['natural','choppy'].includes(cut.fringe)
  const sweep=swept||!male?18:forward?-12:5
  const cover=[]
  for(const s of [-1,1]){
    cover.push(!male&&!cut.up&&cut.tuck!==s)
    const offset=temples.length+1+(s>0?arch.length:0)
    buildRim(c,s,male,offset,sweep)
    blendTemple(c,s,male,offset,sweep)
    blendNape(c,s,male,offset,swept)
  }
  // Keep the upper part of the short layer inside the existing side
  // sections. Otherwise a vertical tip can poke through a swept top.
  const seat=male?73.1:71.9
  for(const {points} of c.guides){
    for(const p of points){
      const t=Math.max(0,Math.min(1,(p.y-(swept?5:10))/(swept?24:27)))
      const over=Math.max(0,Math.abs(p.x)-seat)
      p.x-=Math.sign(p.x)*t*t*(3-2*t)*over
    }
  }
  if(male)taperSideburns(main,c.guides)
  else for(const guide of main){
    const route=routeLock(guide,cover)
    if(route)guide.anchor=route
  }
  if(male&&['centre','wavy','sidePart','perm'].includes(cut.fringe))for(const s of [-1,1])
    archCurtain(c,s,temples.length+1+(s>0?arch.length:0),cut.fringe==='centre'?0:3.1)
  if(male)cut.shape?.rim?.(c.guides,main,cut)
  return {guides:c.guides,rand:c.rand,cover}
}

export function earUniforms(){
  return {
    earFit:{value:Array.from({length:slots},()=>new Vector3())},
    earSpan:{value:[new Vector2(),new Vector2()]},
    earBox:{value:[new Vector4(),new Vector4()]},
    earDepth:{value:Array.from({length:rows*2},()=>new Vector2())}
  }
}

// The legacy styles are measured from the eyes. Find their equivalent
// helix, tragus and temple landmarks on the neutral sculpt once. Store
// vertex IDs so the fitted contour follows each edit to the ear, too.
function portraitLandmarks(c){
  if(c.asset.earLandmarks)return c.asset.earLandmarks
  const p=c.face.geo.attributes.local
  function closest(x,y,z){
    let best=-1,cost=Infinity
    for(let i=0;i<p.count;i++){
      const sq=(p.getX(i)-x)**2+(p.getY(i)-y)**2+(p.getZ(i)-z)**2
      if(sq<cost){best=i;cost=sq}
    }
    return best
  }
  const rim=[
    [74,-33,-79],[74,-25,-79],[75,-18,-79],[77,-12,-81],
    [81,-6,-84],[84,-3,-89],[86,0,-95],[87,-2,-102],
    [89,-5,-108],[90,-10,-112],[90,-16,-114],[89,-23,-114],
    [88,-29,-111],[86,-35,-106],[84,-42,-104],[82,-47,-100],
    [81,-51,-94],[78,-54,-89],[76,-52,-83],[74,-46,-79],[73,-40,-79]
  ]
  const adjust=c.asset.meta.character==='M'?0:1
  const sides=[-1,1]
  const indices=sides.map(side=>rim.map(([x,y,z])=>closest(side*(x-adjust*3),y,z-adjust)))
  const temple=[[-1,0],[1,0],[-1,1],[1,1]].map(([s,k])=>
    closest(s*((k?67:71)-adjust*2),k?-31:-24,k?-115:-71))
  return c.asset.earLandmarks={indices,temple}
}

function landmarks(actor){
  const index=id=>actor.vertexIds.indexOf(id)
  actor.templeVertices=temples.map(index)
  return [6599,0].map(offset=>outline.map(id=>index(id-offset)))
}

// Intersect the projected ear with horizontal lines once per fitted head.
// The ear, hair and earrings share head space, including while posing.
function silhouette(points,box,depth,span,offset,cover){
  span.set(Infinity,-Infinity)
  let top=-Infinity,bottom=Infinity,outer=0
  for(const p of points){
    span.x=Math.min(span.x,p.z)
    span.y=Math.max(span.y,p.z)
    top=Math.max(top,p.y)
    bottom=Math.min(bottom,p.y)
    outer=Math.max(outer,Math.abs(p.x))
  }
  box.set(top,bottom,Math.abs(points[2].x),cover?outer:-outer)
  for(let row=0;row<rows;row++){
    const y=mix(top-.1,bottom+.1,row/(rows-1))
    let back=Infinity,front=-Infinity
    for(let a=ring.length-1,b=0;b<ring.length;a=b++){
      const l=points[a],r=points[b]
      if((l.y>y)===(r.y>y))continue
      const z=mix(l.z,r.z,(y-l.y)/(r.y-l.y))
      back=Math.min(back,z)
      front=Math.max(front,z)
    }
    if(back>front){
      const edge=row<rows/2?points[6]:points[17]
      back=front=edge.z
    }
    depth[offset+row].set(back,front)
  }
}

export function fitEars(actor,positions,{headFit,origin,earFit,earBox,earDepth,earSpan},cover){
  const cast=actor.model&&portraitLandmarks(actor.model)
  const indices=cast?.indices??(actor.earIndices??=landmarks(actor))
  if(cast)positions=actor.model.face.geo.attributes.position
  const m=actor.male
  for(const [k,j] of (cast?.temple??actor.templeVertices).entries()){
    const p=earFit.value[k],s=k%2?1:-1
    if(j<0){p.set(0,0,0);continue}
    const front=k<2
    const width=front?(m?70.5:68.4):(m?66.9:64.4)
    const depth=front?(m?73.4:63.1):(m?118.7:104)
    p.fromBufferAttribute(positions,j).sub(origin.value).multiplyScalar(1000)
    p.x=(p.x-s*width*headFit.value.x)*(front?.94:.66)
    p.y=(p.y+(front?24:27))*(front?.22:.28)
    p.z=(p.z+depth)*(front?.81:.76)+(front?1.5:0)
  }
  for(let side=0;side<2;side++){
    const start=temples.length+side*arch.length,box=earBox.value[side]
    if(indices[side].some(j=>j<0)){
      box.set(0,0,0,0)
      earSpan.value[side].set(0,0)
      for(let k=0;k<rows;k++)earDepth.value[side*rows+k].set(0,0)
      for(let k=0;k<arch.length;k++)earFit.value[start+k].set(0,0,0)
      continue
    }
    const points=indices[side].map(j=>new Vector3().fromBufferAttribute(positions,j)
      .sub(origin.value).multiplyScalar(1000))
    silhouette(points,box,earDepth.value,earSpan.value[side],side*rows,cover[side])
    const skin=Math.max(0,box.z+5.2-templeWidth(m)*headFit.value.x)
    for(const [k,[,y,z]] of arch.entries()){
      const p=points[k],t=k/(arch.length-1)
      const dx=mix(earFit.value[side].x,earFit.value[2+side].x,t)
      earFit.value[start+k].set(dx*(1-.94*Math.sin(t*Math.PI))+(side?1:-1)*skin*(1-t),p.y-y,p.z-z-depthBias(m))
    }
  }
}

// Values are in millimetres. Fitted sections slide with neighbouring
// landmarks. A loose curtain goes over the ear, a tucked section under it.
export const earShader=`
uniform vec3 earFit[${slots}];
uniform vec4 earBox[2];
uniform vec2 earSpan[2];
uniform vec2 earDepth[${rows*2}];
attribute vec2 anchor;

void fitEar(inout vec3 p,float pin,float along){
  float slot=mix(anchor.x,anchor.y,smoothstep(.12,.98,along));
  if(slot>0.){
    float k=slot-1.;
    int id=int(k);
    vec3 move=earFit[id];
    if(slot>${temples.length}.)move=mix(move,earFit[min(id+1,${slots-1})],fract(k));
    p+=move*pin;
  }
  if(abs(p.x)<34.||p.y>72.||p.y < -134.||p.z > 2.||p.z < -180.)return;
  int side=p.x>0.?1:0;
  vec4 box=earBox[side];
  if(box.w==0.)return;
  float down=box.x-p.y;
  if(slot<0.){
    vec2 ext=earSpan[side];
    float start=smoothstep(-37.,-.7,down)*smoothstep(34.,61.,abs(p.x))*smoothstep(0.,57.,-p.z);
    float stop=smoothstep(-54.,-9.,p.y-box.y);
    if(slot> -1.5){
      // Draw a smooth tangent behind the outermost part of the helix.
      float gap=p.z-ext.x+5.2;
      p.z-=start*stop*.5*(gap+sqrt(gap*gap+58.))*smoothstep(-178.,-144.,p.z);
    }else{
      float gap=ext.y+4.3-p.z;
      p.z+=start*stop*.5*(gap+sqrt(gap*gap+27.));
      float lift=box.z+2.45-abs(p.x);
      p.x+=sign(p.x)*start*stop*.5*(lift+sqrt(lift*lift+9.));
    }
    return;
  }
  float row=clamp(down/max(1.,box.x-box.y)*${rows-1}.,0.,${rows-1}.-.001);
  int k=int(row)+side*${rows};
  vec2 limits=mix(earDepth[k],earDepth[k+1],fract(row));
  float edge=min(p.z-limits.x,limits.y-p.z);
  float end=min(down,p.y-box.y);
  if(box.w>0.&&slot==0.){
    float reach=smoothstep(-14.,-.8,edge)*smoothstep(-19.,-1.,end);
    float gap=box.w+3.3-abs(p.x);
    p.x+=sign(p.x)*reach*.5*(gap+sqrt(gap*gap+9.));
  }else{
    // Keep the short layer close to the scalp behind the pinna. Ease
    // in on both sides of the rim to avoid a sharp, cut-out boundary.
    float reach=smoothstep(-2.2,2.1,edge)*smoothstep(-1.6,2.45,end);
    p.x-=sign(p.x)*reach*max(0.,abs(p.x)-box.z+6.5);
  }
}
`
