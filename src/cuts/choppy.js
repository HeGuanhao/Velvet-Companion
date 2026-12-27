import {bell,mirror} from '../grooms.js'

// Offset the strands along the width of a section, then gather their
// last few millimetres. A loose hair can leave the tip on its own arc.
function tuft(c,points,width,n,tone,side=0){
  const {jitter:j,rand:r,lock,stray}=c
  for(let i=0;i<n;i++){
    const f=2*(i+r())/n-1,flank=Math.abs(f)
    const high=j(2.1),skew=j(1.9),splay=j(.93)
    const fine=i%3===1||points.length<=6
    const tip=(fine?-1:0)+j(4.1)+3*flank
    const arc=points.map(([x,y,z],k)=>{
      const t=k/(points.length-1),w=Math.sin(t*2.7)
      const size=width*(.3+.73*w-.38*t**5)*f
      const depth=skew+width*.32*(1-flank)
      return [x+(side?side*depth:size)+splay*w+j(.45),
        y+high*w+tip*t**4+j(.83),z+(side?size:depth)+j(.58)]
    })
    lock(arc,(fine?.96:1.85)+j(.28),tone+j(.068),'fringe')
    if(i%6===1)stray(arc,4.6+j(2.23))
  }
}

// Positions are measured from eye level. Keep a gap just above each
// pupil. The tapered ends interleave at the bridge and brow tails.
const ends=[
  [-75,-11,-6],[-65,-10,-8],[-59,-9,-10],[-50,-2,-10],
  [-39,3,-8],[-25,4,12],[-11,-8,1],[-2,-4,14],
  [11,0,11],[21,3,-6],[36,4,8],[48,-7,12],
  [54,-4,7],[57,-12,-7],[66,-13,12],[75,-15,8]
]

function fringe(c){
  const {jitter:j}=c
  for(let row=0;row<3;row++){
    const n=ends.length
    for(let k=0;k<n;k++){
      const [tip,end,turn]=ends[k]
      const x=tip+(row?j(6):0)
      const bend=row?j(10):turn*1.05
      const edge=Math.abs(x/77)
      const crest=123+j(5)-22*edge*edge
      const h=end-9+row*(14+j(5)),depth=22-46*edge**2.22+row*3
      const mid=x-bend*.85
      const twist=10*Math.sin(k*1.84+row)+j(3)
      const path=[
        [.21*x+j(6),95,-123-j(14)],
        [.47*x+twist,crest-4,-97-row*9],
        [.72*x+twist,crest+3,-60-row*11-23*edge],
        [.85*x+twist,crest-15,-15-row*8-29*edge*edge],
        [x+twist*.45,89+row*5-14*edge,depth-10],
        [x+bend*.36,58+row*9,depth+2],
        [mid+twist*.48,34+row*15,depth+5],
        [mid+twist*.19,h+21,depth+3],[x-.42*bend,h+9,depth+.61],[x,h,depth-3]]
      tuft(c,path,row?6.5:4.45,row?9:8,.03+.07*Math.cos(k+row))
      if(row<2)tuft(c,path.slice(4),row?6.35:4.2,row?5:6,.013)
    }
  }
}

function sideLayers(c,s){
  const {jitter:j,rand:r}=c
  for(let k=0;k<18;k++){
    const t=(k+.48)/18,d=-24-128*t
    const phase=k*2.36+s*.89
    const roll=Math.sin(phase),curl=10*Math.cos(phase)
    const w=88+6*Math.sin(3.4*t)-5*t-13*bell(t/.24)
    const end=-21+6*bell((d+96)/24)+j(8)
    const p=mirror([[10,102,-103],[30+curl,121-12*t*t,d-8],
      [52+curl*.6,110-11*t*t,d-6],[w-9,90,d+8*roll],
      [w+3*roll,59,d+curl],[w+1.6*roll,38,d-5],
      [w-4,18,d-7*roll],[w-9,end+10,d+5*roll],
      [w-8+roll*4,end,d+curl]],s)
    tuft(c,p,6.2,8,.014+.085*roll,s)
    tuft(c,p.slice(3),5,6,.035,s)
    const wisp=mirror([[6,103,d-16],[34,121-12*t*t,d-7],[60,111-11*t*t,d-9],
      [78,93,d+4*curl/10],[w+2,68,d-9*roll],[w+5,44,d-4],
      [w+2,24+curl,d+13*roll],[w+4*roll,16+curl,d+19*roll]],s)
    tuft(c,wisp,6.3,8,.055+.075*roll,s)
    if(r()<.65)c.stray(wisp,6)
  }
}

function brokenCrown(c,s){
  const {jitter:j,rand:r,lock}=c
  for(let k=0;k<29;k++){
    const f=(k+r())/29,x=73*f
    const turn=j(8),twist=Math.sin(k*1.96+s)
    const y=128-36*f*f+j(3)
    const path=mirror([[8,95,-119],[x*.46,119-21*f*f,-96],
      [x*.73+turn,y+5,-77-26*f],[x+turn,y+3*twist,-57-11*f],
      [x+6*twist,y-14,-21-22*f],[x+2*twist,y-32,8-38*f],
      [x+6*twist,49-13*f,22-39*f]],s)
    const start=c.guides.length
    tuft(c,path,4.7,7,.034+twist*.08)
    for(let q=start;q<c.guides.length;q++)c.guides[q].lift=1.089+.013*twist
    if(k%2){
      lock(path.map(([x,y,z],i)=>[x+j(2.7),y+9*Math.sin(i*.86),z+j(1)]),.58,.099,'loose')
      c.guides.at(-1).lift=1.09
    }
  }
}

function occiput(c,s){
  const {jitter:j,rand:r}=c
  for(let i=0;i<25;i++){
    const a=(i+r())*.056
    const turn=.12*Math.cos(2.89*i+s),curl=.08*Math.sin(i*2.05)
    const t=Math.sin(a)
    const h=-27+j(13)
    const crest=4*Math.sin(i*2.18+s)
    const ray=(y,w,d,b)=>[w*Math.sin(a+b),y,-113-d*Math.cos(a+b)]
    const arc=mirror([ray(94,10,19,.4),ray(121,46,38,turn),
      ray(113+crest,63,68,-turn*.36),ray(94+crest,82,91,-turn*.53),
      ray(64+crest,95,111,curl),ray(40,95,116,turn*.48),
      ray(15,91,112,turn),ray(h*.75,82,98,turn*.76),ray(h,82,94,turn*.37)],s)
    const start=c.guides.length
    tuft(c,arc,4.9,6,.048+crest*.026,t>.71?s:0)
    for(let q=start;q<c.guides.length;q++)c.guides[q].lift=1.041+.003*crest
  }
}

// The visible crown opens in a loose spiral. Vary the height and
// sweep of adjacent sections, leaving only thin fibres above the crest.
function whorl(c,s){
  const {rand:r,jitter:j,lock}=c
  for(let i=0;i<43;i++){
    const a=(i+r())*Math.PI/43
    const turn=.31+j(.12),f=Math.sin(2.51*i+s)
    const reach=.97+j(.11)
    const curl=.035*Math.cos(1.757*i)
    const path=[]
    for(let k=0;k<9;k++){
      const u=k/8,ang=s*a-turn*(1-u)+curl*Math.sin(8*u)
      const radius=u*reach
      const x=7*(1-u)+98*radius*Math.sin(ang)
      const z=-107+12*u+115*radius*Math.cos(ang)
      const y=139-65*radius*radius+4*f-25*(1-u)**5+4*Math.sin(7*u+a)
      path.push([x,y,z])
    }
    const start=c.guides.length
    tuft(c,path,4.8,6,.068*f)
    for(let q=start;q<c.guides.length;q++)c.guides[q].lift=1.03+.02*f
    if(i%2===0){
      const lift=5+r()*7
      lock(path.map(([x,y,z],k)=>[x+j(1.7),y+lift*Math.sin(k*.39),z+j(1.6)]),.57,.091,'loose')
      c.guides.at(-1).lift=1.12
    }
  }
}

// Slim outer ribbons trace the lower edge above the ear.
function feathers(c,s){
  const {rand:r}=c
  for(let i=0;i<23;i++){
    const f=(i+r())/23,z=-23-131*f
    const wave=Math.sin(i*2.7+s)
    const bend=11*Math.cos(i*2.57)
    const w=92-16*bell(f/.24)+wave*3-5*f
    const y=-16-9*wave
    const arc=mirror([[50,89,z-24],[w-9,83,z-11],[w+1,56,z+5],
      [w-1,37,z+bend],[w-6,13,z-bend*.46],
      [w-8,y+10,z+bend*.16],[w+.44*bend,y,z+bend*.84]],s)
    const start=c.guides.length
    tuft(c,arc,4.3,7,.04+wave*.078,s)
    c.stray(arc,7.2)
    for(let q=start;q<c.guides.length;q++)c.guides[q].lift=1.05
  }
}

// A few pairs break the silhouette. Most tips remain nested in the
// taper so they keep their direction when the player changes volume.
function accents(c,s){
  const {jitter:j,rand:r,lock}=c
  for(let k=0;k<31;k++){
    const d=-22-143*(k+r())/31
    const w=90-17*bell((d+22)/25)-11*bell((d+166)/25)
    const h=23+j(21)
    const sway=j(12)
    const span=5+5*r()
    const a=mirror([[51,99,d-14],[w-5,86,d+sway],[w+5,67,d+6],
      [w+6,h+15,d-4],[w+span*.7,h,d-12],[w+span+3,h-9,d-13+sway*.71]],s)
    for(let i=0;i<3;i++){
      lock(a.map(([x,y,z])=>[x+j(.8),y+j(1.4),z+j(1.4)]),.43+j(.13),.109,'loose')
      c.guides.at(-1).lift=1.11
    }
  }
  for(let i=0;i<7;i++){
    const f=i/6,x=52*f
    const sweep=j(21)
    const y=126+j(5)-f*f*19
    const path=mirror([[x*.66,111,-117],[x*.86-sweep*.47,y-12,-98],
      [x+sweep*.36,y+6,-76],[x+sweep+9,y+5,-55],
      [x+sweep+23,y-12,-37],[x+sweep+30,y-32,-31]],s)
    for(let q=0;q<3;q++){
      c.stray(path,5.6+j(2.4),.093)
      c.guides.at(-1).lift=1.13
    }
  }
}

export function choppy(c,cut,s,base){
  base.sides(c,cut,s)
  base.undercut(c,cut,s)
  base.roots(c,cut,s)
  // Keep the side-to-front support just below the loose outer hair.
  // Its broad roots otherwise cut across the direction of the whorl.
  const start=c.guides.length
  base.transition(c,cut,s)
  for(let k=start;k<c.guides.length;k++){
    for(const p of c.guides[k].points){
      const t=Math.min(1,Math.max(0,(p.y-42)/54))
      p.y-=18*t*t
      p.z-=7*t
    }
  }
  sideLayers(c,s)
  brokenCrown(c,s)
  occiput(c,s)
  for(let i=0;i<51;i++){
    const t=(i+c.rand())/51,x=t*73,drift=2.7*Math.sin(t*12+s)
    const z=19-39*t**2.4,tip=7-17*t*t+c.jitter(6)
    c.lock(mirror([[x*.78,101,-65],[x*.84,89,-21-22*t*t],
      [x,69,z-9],[x+drift,51,z+3],[x+drift*.51,31,z+2],
      [x-drift,tip+9,z],[x-drift*1.5,tip,z-4]],s),3.02+c.jitter(.41),-.051,'fringe')
  }
  if(s>0)fringe(c)
  feathers(c,s)
  whorl(c,s)
  accents(c,s)
}
