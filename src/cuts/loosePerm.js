import {bell,makeComb,mirror} from '../grooms.js'

// Two loose lengths at the forehead turn away from the eyes. Each
// bundle follows an arc of its own, with fine, offset filaments that
// detach at the last bend and reconnect to the hair at the root.
function ribbon(c,s,line,{n=12,radius=2,tone=0,width=6,loft=1,fly=1}={}){
  const {rand:r,jitter:j,lock,stray}=c
  const last=line.length-1
  const phase=r()*6.28
  for(let i=0;i<n;i++){
    const t=(i+r())/n-.5
    const f=t*width,edge=i===0||i===n-1
    const twist=phase+j(.33),bounce=j(1.18)
    const p=mirror(line.map(([x,y,z],k)=>{
      const u=k/last
      const turn=3.1*u+twist
      const wobble=Math.sin(turn)*f
      return [x+f*(.42+.65*u)+j(.61),y+wobble+bounce*u*3+j(.52),
        z+f*.67*Math.cos(turn)+j(.78)]
    }),s)
    const wispy=edge||i%4===2
    lock(p,radius*(wispy?.39:.89)+j(.21),tone+.038*Math.sin(phase+3*t)+j(.05),wispy?'fringe':'ribbon')
    c.guides.at(-1).lift=loft
    if(i%5===0&&fly){
      stray(p,fly*(2.4+r()*3.7),tone+.09)
      c.guides.at(-1).lift=loft+.034
    }
  }
}

function brow(c,s,root){
  const {jitter:j}=c
  const large=s>0
  const inside=large?[
    [root,86,-40],[root+3,103,-11],[root+10,98,20],
    [11,78,31],[8,60,35],[2,42,32],[5,24,28],
    [12,14,27],[22,10,25],[34,11,17],[39,14,12]
  ]:[
    [root-4,96,-41],[root+6,108,-18],[23,95,18],
    [26,73,32],[19,53,32],[12,36,29],[10,25,25],
    [12,14,22],[15,9,17],[19,7,15]
  ]
  ribbon(c,s,inside,{n:8,width:6.4,radius:.54,tone:.15,loft:1.08})
  for(let k=0;k<7;k++){
    const f=k/6
    const w=Math.sin(k*2.34+s*.66)
    const over=Math.cos(k*1.7-1.32*s)
    const foot=large?14+37*f:20+29*f
    const y=(large?26:19)+5.2*w+9*f*f+4.4*over
    const z=23-29*f*f
    const reach=(large?35:28)+9*over+7.4*w
    const swing=large?11+6*over:8-11*w
    const high=(large?121:118)+w*3+over*3
    const p=[
      [root+1,79,-41-44*f],[root+1,102,-29-44*f],
      [root+10+6*f,high-5,-10-49*f],
      [foot*.84+12+f*8,high,14-46*f],
      [foot+14*f+7*over+7,98+13*f+w*5,z+6],
      [foot+2*over+7*f,71+19*f,z+13+2*w],
      [foot-3+over*5,47+14*f,z+11+w*2],
      [foot+4+over*5,y+10,z+5],[foot+reach*.47,y+2,z+1],
      [foot+reach*.86,y+3+swing*.36,z-6],
      [foot+reach,y+swing,z-22]
    ]
    ribbon(c,s,p,{n:k<2?8:9,width:10,radius:1.98+j(.33),tone:.045+.067*over,loft:1.06})
    const lining=mirror(p.slice(0,10).map(([x,y,z])=>[x*.93,y-3.8,z-7]),s)
    if(k>0)c.lock(lining,6.55,-.091,'lining')
  }
}

// Short backing sections take the weight at the part. The curl ends
// return outwards above the ear, with a separate tapered layer beneath.
function backing(c,s,root){
  const inside=mirror([[root-3,84,-36],[root,91,-4],[root+11,99,4],
    [root+18,80,10],[root+14,62,9],[root+9,56,3],[root+4,55,-4]],s)
  const outer=mirror([[root,91,-52],[root+19,114,-37],[46,110,-20],
    [64,78,-16],[73,49,-26],[76,28,-49],[71,1,-73]],s)
  c.fan(57,inside,outer,4.4,{spread:1.48,curve:6.72,tone:-.132,finish:'lining'})
  c.fan(49,mirror([[root,84,-43],[root+8,97,-8],[root+15,93,11],
    [root+24,75,17],[root+21,48,17],[root+17,33,14],[root+28,23,7]],s),outer,
    3.13,{spread:2,curve:6.2,finish:'silk'})
  for(let i=0;i<52;i++){
    const f=(i+c.rand())/52,z=-38-f*119
    const d=6*Math.sin(i*.38+s)
    const path=mirror([[root,84,z-14],[root+7,113,z+1],[25,121+d*.67,z+12],
      [51,111+4*d/7,z+9],[75-f*4,88,z+3],[79+d*.4,56,z-9],[77,19+c.jitter(6),z-19]],s)
    c.lock(path,5.35+c.jitter(.73),-.095,'lining')
    c.lock(path.map(([x,y,z])=>[x+s*3,y+2,z+1]),4.26,-.03,'silk')
  }
}

function wave(c,s,root){
  const {jitter:j}=c
  for(let k=0;k<16;k++){
    const u=(k+.3)/16
    const z=-21-128*u
    const turn=Math.sin(2.11*k+.66*s),tilt=Math.cos(1.75*k+s)
    const w=87+turn*4-20*u**4
    const y=126+turn*5+tilt*3-19*u*u
    const d=14+9*turn
    const corner=17+16*tilt+16*u
    const p=[
      [root-3,94,z-34],[root+5,115,z-16],
      [root+16+9*tilt,y,z-3],[45+tilt*7,y-7,z+d],
      [w-19,y-21,z+d+5],[w-6,80+turn*8,z+13],
      [w,65+8*turn,z-7],[w+2,51+10*tilt,z-11],
      [w-3,corner+11,z-12],[w-8,corner+3,z-6],
      [w-4,corner,z+8]
    ]
    ribbon(c,s,p,{n:8,width:9,radius:2.63+j(.4),tone:turn*.087,loft:1.03,fly:1.6})
    const a=p.slice(0,7)
    a.push([w-3,55+9*turn,z+5],[w-2,53+11*turn,z+14],[w+4,59+11*turn,z+22])
    ribbon(c,s,a,{n:5,width:8,radius:1.57,tone:.108,loft:1.12,fly:1.7})
  }
}

// Guide the free ends back over each wave. Shorter accent arcs keep
// the glint through the return at the brow without lengthening the root.
function tips(c,s,root){
  const h=s<0?-2:1
  const start=[[root-3,85,-47],[root+2,108,-20],[root+12,114,4]]
  const thin=[
    [...start,[36,103,13],[38+h,88,27],[29+h,65,32],
      [21+h,42,34],[26+h,26,32],[47+h,18,22],[62,23,8],[72,36,-14]],
    [...start,[46,108,8],[49,99,18],[54,73,19],
      [64,58,8],[70,53,-5],[78,54,-21],[85,68,-29],[85,77,-33]]
  ]
  for(const [k,a] of thin.entries()){
    ribbon(c,s,a,{n:7,radius:1.21,width:8,loft:1.076,tone:.187})
    const tail=a.slice(-7)
    const p=tail.map(([x,y,z],i)=>[x-2,y-(k===0?2:4),z-4+i*.93])
    ribbon(c,s,p,{n:5,radius:.96,width:8,loft:1.07,tone:.133})
  }
}

function rootBridge(c,s,root){
  const inner=mirror([[root,79,-56],[root,104,-36],[root+7,106,-6],[root+7,84,4],
    [root+2,70,8],[root,61,3],[root-3,57,0]],s)
  const side=mirror([[root,104,-55],[root+9,119,-40],[30,111,-14],[41,87,6],
    [46,66,11],[49,38,8],[50,26,3]],s)
  c.fan(38,inner,side,3.78,{curve:4,tone:-.058,spread:1.76,finish:'silk'})
  for(let i=0;i<15;i++){
    const z=-14-8*i
    const shape=mirror([[root-5,88,z-24],[root-7,106,z-12],[root-3,119,z-4],
      [root+6,120,z],[root+24,116,z+4],[root+34,109,z+11]],s)
    c.lock(shape,4.4+c.jitter(.7),-.094,'lining')
    c.stray(shape,7,.109)
  }
}

// Looser waves break up the reflected band on each side. A second
// shorter set follows the upper curl, ending just before the first bend.
function surface(c,s,root){
  const {jitter:j,lock}=c
  for(let i=0;i<10;i++){
    const f=i/9
    const d=16*Math.sin(f*6+s)
    const a=6*Math.cos(i*2.2+s)-9*f**3
    const z=3-142*f
    const w=86-17*f*f
    const l=110+7.3*Math.sin(10*f+s)
    const wave=mirror([
      [root,110,z-35],[root+6,121,z-27],[26,129+a,z-19],
      [46,119+a,z+7],[48,99+a,z+19],
      [64,81+a,z+21],[w,78+a,z+12],
      [w+4,77+a,z-3],[w+2,84+a,z-d-11]
    ],s)
    for(let n=0;n<8;n++){
      const t=(n-3.5)*1.45
      const p=wave.map(([x,y,z],k)=>[x+j(.77)+s*t*.43,y+j(.76)+t*Math.sin(k*.53),z+t*.73+j(.69)])
      lock(p,n%2?1.21+j(.22):1.81+j(.31),.114+j(.08),'fringe')
      c.guides.at(-1).lift=1.111
      if(n===1||n===6){
        c.stray(p,7.3+j(2),.21)
        c.guides.at(-1).lift=1.16
      }
    }
    const peak=mirror([[root,96,z-33],[root+j(5),l,z-26],[root+12,130+a,z-12],
      [40,131+a,z-2],[69,107+a,z+12],[72,96+a,z+26],[68,94+a,z+34]],s)
    for(let n=0;n<3;n++){
      c.stray(peak,4.7+j(3),.19)
      c.guides.at(-1).lift=1.18
    }
  }
}

// Support each roll with short, recessed locks swept into the temple.
// The curl at the brow has a lower edge and a distinct upper return.
function innerWaves(c,s,root){
  const near=[[root,84,-42],[root+4,105,-10],[root+16,90,14],
    [19,70,23],[16,43,22],[20,30,20],[31,20,17],[48,17,12],[58,21,3]]
  const far=[[root,101,-64],[32,123,-52],[63,95,-35],
    [74,72,-24],[77,54,-24],[80,28,-32],[78,14,-39],[76,6,-43],[70,-8,-54]]
  c.fan(50,mirror(near,s),mirror(far,s),3.78,{spread:2.1,curve:1.3,tone:-.117,finish:'lining'})
  for(let i=0;i<5;i++){
    const k=i/4,turn=Math.sin(i*1.97+s)
    const y=16+14*k+3.1*turn
    const z=14-27*k
    const reach=46+22*k+3*turn
    const line=[[root,88,-59],[root+15,113,-15-23*k],[24+20*k,95,z+5],
      [reach-14,65,z+11],[reach-11,y+21,z+12],
      [reach-2,y+5,z+8],[reach+13,y,z],[74+8*k,y+7,z-15],[78,y+24,z-33]]
    ribbon(c,s,line,{n:10,width:11,radius:1.83,tone:turn*.064,loft:1.012})
  }
  for(let i=0;i<11;i++){
    const z=-47-10*i,low=13*(i/10)**2
    const h=129+3*Math.cos(i*.73+s)-low
    const a=[[root-4,91,z-16],[root,107,z-11],[root+17,h,z-8],
      [41,h-3,z+2],[54,h-13,z+10],[72,h-31,z+6],[76,h-44,z-1]]
    c.bunch(mirror(a,s),5.55,4,-.022,.93,'silk')
  }
}

// Fine displaced companions along the outside bends break up the
// silhouette around the temples and the rolls behind the crown.
function outerBends(c,s){
  for(let i=0;i<14;i++){
    const f=(i+c.rand())/14,z=-18-f*124
    const d=Math.cos(9*f+1.31*s),u=Math.sin(15*f+s)
    const x=91+2.5*d-12*f**3
    const y=57+8*u-20*f*f
    const p=[[29,91,z-11],[40,106,z+3],[61,100+7*d,z+18],
      [x-15,y+21,z+20],[x-9,y+9,z+9],[x-3,y+6,z-4],
      [x+1.2,y+10,z-9],[x+2,y+17+5*d,z-3]]
    ribbon(c,s,p,{n:5,radius:.71,width:5.7,loft:1.118,fly:1.89,tone:.137})
  }
  for(let i=0;i<8;i++){
    const t=i/7,turn=6.3*Math.sin(9*t+s),u=.12+t*1.33
    const z=-107-86*Math.cos(u),x=74*Math.sin(u)+turn*.78
    const path=[[3,94,-108],[x*.41,112,z+18],
      [x*.94-12,96+turn,z+3],[x+4,77,z-11],
      [x+10,61+turn,z-14],[x+12,43+turn,z-8],[x+8,27+turn,z-3],
      [x+3,23+turn,z-7]]
    ribbon(c,s,path,{n:6,width:7,radius:1.21,loft:1.046,fly:1.32,tone:.105})
  }
}

export function loosePerm(c,cut,s,base){
  const root=cut.part*s
  base.sides(c,cut,s)
  base.undercut(c,cut,s)
  backing(c,s,root)
  base.transition(c,cut,s)
  rootBridge(c,s,root)
  wave(c,s,root)
  brow(c,s,root)
  tips(c,s,root)
  surface(c,s,root)
  innerWaves(c,s,root)
  const inner=s>0?[
    [root,83,-42],[root+7,111,-16],[14,100,10],[21,81,23],
    [14,58,28],[9,42,32],[10,31,31],[20,21,26],[33,18,24],[41,20,19]
  ]:[
    [root,81,-51],[root+2,105,-24],[25,98,7],[30,76,26],
    [23,55,31],[16,37,31],[13,18,25],[14,10,20],[19,4,18],[24,1,14]
  ]
  ribbon(c,s,inner,{n:6,radius:.86,tone:.13,width:7,loft:1.09})
  // Continue the curl across the temple instead of letting both
  // longer ends lift off the brow at the same height.
  for(let k=0;k<5;k++){
    const g=k/4
    const w=6*Math.sin(k*2.16+s),h=15+g*17+w
    const z=20-25*g
    ribbon(c,s,[
      [root,94,-49-11*g],[root+18,114,-13-22*g],
      [31+11*g,104+w,14-31*g],[35+16*g,81+w,29-23*g],
      [30+17*g,57+w,z+14],[32+17*g,36+w,z+12],
      [44+16*g,h+6,z+6],[61+12*g,h+4,z-5],
      [75+9*g,h+7+w,z-23],[78+5*g,h+18+w,z-43]
    ],{n:9,radius:1.97,width:10,loft:1.066,tone:.073,fly:1.13})
  }
  if(s>0)for(const side of [-1,1]){
    outerBends(c,side)
    for(let i=0;i<58;i++){
      const t=(i+c.rand())/58,x=67+7.5*Math.sin(t*1.86),z=-32-42*t
      const y=5.5-28*t+c.jitter(2.61)+1.8*Math.sin(t*6)
      const path=mirror([[68,69,z+8],[78,43,z+1],[x+4,25,z-1],
        [x+2,y+12,z-2],[x,y+6,z-4],[x-3,y,z-8]],side)
      c.lock(path,i%4===1?.72:1.74+c.jitter(.37),-.06,'fringe')
      if(t>.65)c.guides.at(-1).anchor=side>0?2:1
    }
  }
}

// A short, recessed root band behind the rolls. Strands come out of
// the forehead and travel up and to the side, tapering under the part.
function growIn(c,s){
  const {jitter:j,rand:r,lock}=c
  for(let i=0;i<89;i++){
    const f=(i+r())/89,x=62*f
    const y=61-29*f**2.18-2.75*bell((x-1)/6)+j(1.31)
    const z=5-21*f*f-7*f**4
    const turn=(7+4*f+2.6*Math.sin(11*f+s))*(1-bell(x/7))+j(2.03)
    const root=mirror([
      [x-.6,y-5,z-10],[x-.3,y+2.7,z-6.5],[x-.5+turn*.13,y+7,z-.63],
      [x-1+turn*.42,y+13,z+2],[x-2+turn*.62,y+21,z+.8],
      [x-3+turn*.86,y+31,z-3],[x+turn,y+43,z-21]
    ],s)
    if(i%2===0)lock(root,1.76+j(.32),-.14,'lining')
    const fade=j(3.55)
    lock(root.map(([x,y,z],k)=>[x+j(.61),y-4.1+fade+k*.17,z+1.45+j(.5)]),.72+j(.22),.065,'baby')
  }
}

// A few baby hairs fall from the front of the part and follow the wave.
function down(c,s){
  for(let i=0;i<41;i++){
    const x=24*(i+c.rand())/41
    const drift=3.5*Math.sin(x*.14+s*.28)
    const y=58-3*bell(x/6)+c.jitter(4)
    const z=5-x*x*.006
    const p=mirror([[x*.64,96,-8],[x*.84,86,7],
      [x+drift,75,z+4],[x+drift*.57,67,z+3],[x,y+4,z+1],
      [x-drift*.6,y,z]],s)
    c.lock(p,.66+c.jitter(.2),.02,'baby')
  }
}

// Narrow inner arcs thicken the return above each eyebrow. Several
// lengths share each bend so the ends remain light against the skin.
function lowRoll(c,s){
  for(let k=0;k<4;k++){
    const u=k/3,x=17+14*u+(s>0?1.8:0)
    const z=27-9*u
    const h=14+5.2*Math.cos(5*u+s)+7*u
    const p=[[s*5,81,-22],[x-4,96,5],[x+7,81,z+3],
      [x+3,61,z+5],[x-3,43,z+3],[x-1,h+10,z+1],
      [x+8,h+2,z-1],[x+20,h,z-6],[x+34,h+6,z-13],[x+41,h+13,z-28]]
    ribbon(c,s,p,{n:8,radius:1.33,width:9,tone:.052,loft:1.03,fly:.75})
  }
}

// Ease the ridge into the nape before adding soft waves along the back.
loosePerm.rim=(edge,main)=>{
  const roots=makeComb('permRoots',true)
  for(const s of [-1,1]){
    growIn(roots,s)
    lowRoll(roots,s)
  }
  for(const s of [-1,1])down(roots,s)
  edge.push(...roots.guides)
  for(const g of main)for(const p of g.points){
    const rear=bell((p.z+205)/52)*bell((p.y-66)/41)
    p.z+=13.6*rear+bell((p.z+204)/34)*bell((p.y-47)/48)*3.4*Math.cos(p.y*.085+p.x*.073)
    p.x*=1-.039*rear
    const w=bell((p.y-39)/51)*bell((p.z+134)/44)
    const a=Math.sign(p.x)
    p.x+=a*3*w*Math.cos(p.y*.079+sweep(p.z))
    p.y+=bell(p.x/14)*bell((p.y-119)/21)*6.2
  }
}
function sweep(z){return z*.098+Math.sin(z*.032)}
