import {bell,mix,mirror} from '../grooms.js'
import {shoulderWisps} from './shoulder.js'

function ease(x,a,b){
  const t=Math.max(0,Math.min(1,(x-a)/(b-a)))
  return t*t*(3-2*t)
}

// Preserve the scalp, ear anchors and the long fall down the back.
// The sections travelling over the shoulders get their own cutting lines.
function foundation(c,cut,base){
  base()
  let keep=0
  for(const guide of c.guides){
    const end=guide.points.at(-1)
    if(end.y< -70&&end.z> -93)continue
    c.guides[keep++]=guide
  }
  c.guides.length=keep
}

// A part running towards the crown. Distance along it controls how far
// back the lock passes over the ear. The layers start under one another.
function root(c,cut,s,u,v){
  const f=u*u
  const x=cut.part*s*(1-.64*u)
  const z=-6-101*f-12*u
  const y=79+32*Math.sin(1.62*u)+c.jitter(1.3)
  const high=v*5+cut.lift*.32
  const lift=high+2*Math.cos(19*u+s)
  return [
    [x-5,y-10,z-26],[x+1,y+1,z-9],
    [x*.86+18,y+8+lift*.72,z],
    [x*.54+39+11*u,y-5+lift-7*u,z+5],
    [x*.28+54+17*u,62+15*u+lift,z+5],
    [61+23*u+4*v,35+13*u+lift*.43,z+2],
    [64+27*u+5*v,6+7*u,z-3]
  ]
}

// Each row carries a darker inner mass, rounded surface and a few fine
// flyaways. Neighbouring tips separate gradually along the same arc.
function section(c,s,path,radius,tone,i,inner){
  const p=mirror(path,s)
  if(inner)c.lock(p,radius*1.18,tone-.14,'lining')
  c.bunch(p,radius+c.jitter(.43),inner?4:3,tone,.61,'ribbon')
  if(i%4===1)c.stray(p,2.4+c.rand()*3,.066)
  if(i%3===0&&p.length>13){
    const fringe=p.slice(7).map(([x,y,z])=>[x-s*2,y-3,z+1.8])
    c.bunch(fringe,radius*.71,2,tone+.052,.58,'ribbon')
  }
}

// Form the fringe from separate tapered wisps. The inner pieces drop
// to the brow, the outer ones drift along its arch into the temples.
function seeThrough(c,part){
  const {rand:r,jitter:j,lock,stray}=c
  const tips=[
    [-44,-60,-8,16,13],[-31,-47,-4,13,7],[-22,-38,5,9,4],
    [-13,-28,9,7,3],[-7,-18,13,4,3],[0,-14,8,5,3],
    [6,-10,3,9,4],[10,-2,11,4,2],[14,1,2,7,3],[20,10,10,5,2],
    [27,15,-1,12,4],[37,43,4,9,3],[48,63,-10,16,14]
  ]
  for(const [k,[bend,end,tip,width,n]] of tips.entries()){
    const phase=Math.sin(k*2.61)
    for(let i=0;i<n;i++){
      const a=(i+r())/n-.5,off=a*width
      const x=bend+off,side=Math.sign(x-part)
      const f=(x/55)**2
      const z=17-20*f+j(.84)+phase*1.35
      const target=end+off*.8
      const y=tip-27+6*Math.abs(a)+j(4.1)
      const path=[
        [part+off*.55,104,-68],[part+side*3,114-3*f,-42-15*f],
        [part+side*3+x*.1,108-4*f,-23-12*f],
        [part+side*3+x*.35,96-8*f,-3-11*f],
        [part*.6+.67*x+5,79,z-6],[.86*x+6+phase,57,z+2],
        [x+3+1.6*phase,32+3*phase,z+3],
        [mix(x,target,.45),8+4*phase,z-.8],[target-6,y,z-7-5*f]
      ]
      lock(path.map(([a,b,d])=>[a+j(.45),b+j(.74),d+j(.52)]),
        .68+r()*.52,.04*phase,'fringe')
      if(i%3===1)stray(path,1.8)
    }
  }
  for(const s of [-1,1])for(let i=0;i<35;i++){
    const f=(i+r())/35
    const p=mirror([
      [s*part,95,-74],[s*part+5,111,-40],
      [11+15*f,107-5*f,-20-5*f],[21+20*f,91-8*f,4-12*f],
      [28+22*f,63,16-12*f],[35+24*f,34,15-18*f],
      [44+20*f,12,9-18*f],[54+13*f,-12-7*f,1-15*f],
      [64+6*f,-39-11*f,-11-13*f],[68+5*f,-72-18*f,-17-12*f]
    ],s)
    const path=p.map(([x,y,z])=>[x+j(.64),y+j(1.5),z+j(1.07)])
    lock(path,1.6+f*1.2+j(.32),.055*Math.sin(f*15),'fringe')
    if(i%5===1)stray(path,2.4)
  }
  for(let i=0;i<13;i++){
    const x=-41+84*r()
    const turn=2.7*Math.sin(i*.72)+j(2.2)
    const z=19-15*(x/43)**2+j(1.7)
    const path=[[part,97,-41],[part+x*.3,106,-23],
      [x*.63+6,91,z-16],[x+7,63,z+1],[x+9+turn,38,z+4],
      [x+5+turn,22,z+1],[x+turn*.45-3,7,z-1.4],
      [x+turn-9,-12+turn+j(9),z-8]]
    lock(path,.62+j(.19),-.015,'fringe')
  }
  for(let i=0;i<82;i++){
    const u=(i+r())/41-1,x=51*u
    const f=u*u,h=34-f*14+8*Math.sin(u*5)+j(8)
    const lean=-3+u*10
    const p=[[part,104,-59],[part+x*.23,111-6*f,-31],
      [part*.8+x*.37,99-5*f,-5-f*12],[x*.72+6,82-f*5,10-f*14],
      [x+5,67-f*4,13-f*21],[x+2,50-f*5,14-21*f],
      [x+lean,h,8-23*f]]
    lock(p,.92+j(.37),-.015,'fringe')
  }
}

function feathered(c,cut,s){
  const {rand:r,jitter:j,bunch,lock}=c
  // Carry the same ordering of fibres from the shoulder to the tip.
  // The inner edge turns first and the outer edge finishes a little
  // higher, with no secondary hooks through the neighbouring section.
  for(let row=0;row<3;row++){
    const n=[38,36,25][row],v=row*.5
    for(let i=0;i<n;i++){
      const f=(i+r())/n
      const u=.075+.875*f
      const wave=Math.sin(11*f+.84*row+s*.46)
      const turn=Math.cos(14*f+.86*row-s*.36)
      const p=root(c,cut,s,u,v)
      const x=63+27*u+v*8+wave*1.7
      const z=p.at(-1)[2]
      const len=335-23*f*f-21*v+3*wave+2*turn+3*s+j(2.4)
      const width=51+57*f+5*v+turn*1.8
      const depth=24*v-10*f+4*wave+2*turn-5
      const sweep=44+8*f+1.7*turn+3*v
      p.push([x+3,-27,z-2],[x+3+3*wave,-67,z*.85-7],
        [x+3*wave,-103,z*.56-14+5*wave],
        [mix(x,width,.53),-135,-38+depth*.61],
        [width+1,-mix(135,len,.22),-37+depth],
        [width+6,-mix(135,len,.42),-21+depth],
        [width+7,-mix(135,len,.6),-5+depth],
        [width+5,-mix(135,len,.74),8+depth],
        [width-5,-len+29,21+depth],
        [width-20,-len+12,28+depth],
        [width-34,-len+4,32+depth],
        [width-sweep,-len+1,33+depth],
        [width-sweep-12,-len+2,13+depth],
        [width-sweep-15,-len+8,-3+depth])
      const q=mirror(p,s)
      const radius=(row===0?4.99:4.18)+j(.3)
      if(!row)lock(q,radius*1.18,-.14,'lining')
      bunch(q,radius,row===0?4:3,row*.052-.041+.045*wave,.48,'ribbon')
      if(i%3===1)bunch(q.slice(7),radius*.7,2,.033+.036*wave,.44,'ribbon')
      if(i%6===2)c.stray(q.slice(0,11),2.8)
    }
  }
  // A single feather along the cheek melts into the inner edge.
  for(let i=0;i<32;i++){
    const f=(i+r())/32,w=Math.sin(7*f+s*.56)
    const p=root(c,cut,s,.21*f,.68)
    const x=52+20*f+1.6*w
    const z=6-15*f+1.5*w
    const len=154+76*f+5*w+3*s+j(3)
    p[4]=[48+13*f,64+6*f,6-10*f]
    p[5]=[x-2,35,z+4]
    p[6]=[x,10,z]
    p.push([x+8,-24,z-7],[x+7,-len*.39,z-11],
      [x+7,-len*.62,z-9],[x+4,-len*.78,z-7],
      [x-1,-len*.91,z-4],[x-8,-len*.975,z-3],
      [x-14,-len,z-4])
    bunch(mirror(p,s),2.28+j(.3),3,.038+w*.047,.49,'ribbon')
  }
}

function natural(c,cut,base){
  Object.assign(cut,{part:3,length:365,lift:6,curl:4,drop:17,tuck:0})
  foundation(c,cut,base)
  for(const {points} of c.guides){
    const tip=points.at(-1)
    if(tip.y> -145)continue
    const phase=2.6*Math.sin(tip.x*.16)+tip.z*.021
    for(const p of points){
      const t=ease(-p.y,-6,228),k=ease(p.y/tip.y,.7,1)
      p.x*=1+t*.035-k*(.18+.09*Math.cos(phase))
      p.z+=k*(9+6*Math.sin(phase))
    }
  }
  for(const s of [-1,1])feathered(c,cut,s)
  for(const {points} of c.guides)for(const p of points){
    // Open the short front of the part into a shallow V. The longer
    // layers then sweep past the sparse brow hairs on the same arc.
    const side=p.x-cut.part
    const t=bell(side/27)*ease(p.z,-35,6)*ease(p.y,30,64)*(1-ease(p.y,77,109))
    p.x+=15*t*Math.tanh(side/5)
    p.z-=3*t
    p.y+=11*t
  }
  seeThrough(c,cut.part)
  // The longer outside bank shares its root with the lighter fringe,
  // masking the cut edge of the denser crown below it.
  for(let i=0;i<46;i++){
    const f=(i+c.rand())/46
    const x=-38+41*f,z=12+9*f
    const p=[[cut.part+2,95,-62],[cut.part-2,118,-39-11*f],
      [cut.part-2+x*.22,111+2*f,-18-4*f],[x*.51,97-3*f,3],
      [x*.78,79,z-3],[x,56+6*f,z],
      [x-6,34+13*f,z-1],[x-16,11+20*f+c.jitter(4),z-6],
      [x-23,-7+22*f+c.jitter(4),z-12]]
    c.lock(p,1.85-1.12*f+c.jitter(.26),.014,'fringe')
  }
  for(const s of [-1,1])shoulderWisps(c,s,.46)
}

// Broad waves share two crests at the cheek and at the shoulder.
// The outermost row rolls away from the chest while the longer rows
// make an inward turn. Stagger both crests across the depth of the hair.
function waveFront(c,cut,s){
  const {rand:r,jitter:j}=c
  for(let row=0;row<3;row++){
    const n=[42,38,27][row],v=.5*row
    for(let i=0;i<n;i++){
      const f=(i+r())/n
      const u=.05+.89*f
      const p=root(c,cut,s,u,v)
      const sin=Math.sin(14*f+1.6*v+.35*s)
      const roll=Math.cos(18*f+3*v+.52*s)
      const phase=11*sin+2*s-17*v+8*f+5*roll
      const edge=61+27*u+7*v
      const z=p[6][2]
      const dx=6*sin+5*roll
      const dz=12*sin-19*f+31*v
      const chest=41+56*f+7*v
      const crest=chest+11*f+7*roll+5
      const tip=11+45*f+2*sin+1.5*roll+2*s
      const len=317+3*sin-16*f-16*v+3*s+j(2.8)
      p[6]=[edge,5,z+4*sin]
      p.push([edge+7+3*sin,-22+phase*.51,z-5],
        [edge+8+4*sin,-41+phase,z-9+6*roll],
        [edge+1+3*roll,-71+phase,z*.82-13+8*roll],
        [edge-11+dx*.57,-100+phase,z*.63-18+7*sin],
        [mix(edge-9,crest,.49),-126+phase,-47+dz*.7],
        [crest-3,-157+phase,-30+dz*.82],
        [crest+dx*.31,-180+phase,-14+dz],
        [chest+8-5*sin,-207+phase*.82,3+dz],
        [chest+2+4*roll,-232+phase*.67,14+dz])
      const flick=(row===2&&f>(s>0?.65:.75))||(row===1&&f>.95)
      if(flick){
        p.push([chest+4,-249+phase*.55,24+dz],
          [chest+17,-264+phase*.54,37+dz],
          [chest+29+3*roll,-267+phase*.35,41+dz],
          [chest+40+3*roll,-257+phase*.32,28+dz],
          [chest+45,-238+phase*.3,-1+dz])
      }else{
        p.push([chest+7+dx*.4,-mix(232,len,.35),25+dz],
          [chest+4,-mix(232,len,.61),31+dz*.76],
          [mix(chest,tip,.23),-len+10,34+dz*.63],
          [mix(chest,tip,.69),-len+2,36+dz*.5],
          [tip,-len,35+dz*.46],
          [tip-8,-len+3,24+dz*.4],
          [tip-11,-len+9,12+dz*.4])
      }
      section(c,s,p,row===0?5.38:4.31,.1*v+.062*roll-.04,i,row===0)
    }
  }
  for(let i=0;i<36;i++){
    const f=(i+r())/36
    const p=root(c,cut,s,.36*f,.62)
    p[2]=[7+13*f,87+12*f,8-20*f]
    const x=47+21*f
    const wave=Math.sin(f*12+s*.65)
    const d=4*wave-24*f
    p[3]=[12+20*f,74+10*f,17-21*f]
    p[4]=[23+24*f,54+7*f,20-24*f]
    p[5]=[x-12,29+9*f,16+d]
    p[6]=[x,8,7+d]
    p.push([x+12,-14,-4+d],[x+17+4*wave,-39,-12+d],
      [x+17,-60,-21+d],[x+9,-84,-21+d],
      [x+3+6*wave,-106,-22+d],[x+10+6*wave,-134,-17+d],
      [x+16+8*wave,-159,-6+d],[x+10+6*wave,-183,5+d],
      [x+5,-203+8*wave,18+d],[x-4,-223+14*wave,24+d],
      [x+1,-251+14*wave,28+d],[x+6,-275+9*wave,30+d])
    section(c,s,p,2.01+1.34*f,.05+.054*wave,i,false)
  }
}

function waves(c,cut,base){
  Object.assign(cut,{part:-3,length:369,lift:9,curl:6,drop:23,tuck:0})
  foundation(c,cut,base)
  for(const {points} of c.guides){
    const tip=points.at(-1)
    if(tip.y> -145)continue
    const strand=tip.x*.051+tip.z*.043
    const skew=.94*Math.sin(strand)+.43*Math.cos(tip.x*.135)
    for(const p of points){
      const fall=-p.y
      const edge=Math.min(1,Math.abs(p.x)/75)
      const a=(fall-43)*.046+skew
      const roll=ease(fall,0,97)
      const drape=roll*(1-ease(fall,265,367))
      const taper=ease(p.y/tip.y,.69,1)
      p.x+=(11*Math.sin(a)*drape+6*roll*Math.sin(2.3*strand))*(1-edge*.51)
      p.x*=1+edge*.117*Math.cos(a)*drape-taper*.15
      p.z+=roll*(10*Math.sin(a+.52)-4)+10*taper
    }
  }
  for(const s of [-1,1])waveFront(c,cut,s)
  // Narrow, surface locks change direction a little earlier than the
  // underlayer so that a single reflection does not span the shoulder.
  for(const s of [-1,1])for(let i=0;i<25;i++){
    const f=(i+c.rand())/25,a=Math.sin(14*f+s*.8)
    const d=6*a-36*f,x=65+26*f
    const p=mirror([
      [-3*s,90,-45-56*f],[12+10*f,99+12*f,-12-54*f],
      [35+7*f,87+14*f,2-44*f],[52+18*f,56+21*f,5-42*f],
      [x-4,16,-3+d],[x+7,-13,-7+d],[x+11+3*a,-36+7*a,-15+d],
      [x+8+3*a,-62,-16+d],[x-4+6*a,-96,-24+d],
      [x+3+10*a,-123,-21+d],[x+11+8*a,-144,-7+d],
      [x+13+8*a,-166,11+d],[x+5+3*a,-189,19+d],
      [x-7,-216+9*a,22+d],[x+1,-248+11*a,25+d],
      [x+13,-269+12*a,37+d],[x+16,-278+11*a,37+d]
    ],s)
    c.bunch(p,1.84+c.jitter(.64),2,.081+.11*a,.87,'ribbon')
    if(i%3===1)c.stray(p,4)
  }
  // Two wisps lift from one small section of the part. The shorter
  // wisp turns at the brow, the longer tail curls toward the temple.
  const a=[[-4,95,-43],[-9,94,-16],[-12,84,5],[-13,65,17],
    [-15,44,21],[-20,28,22],[-29,16,18],[-40,12,10],[-52,17,-6]]
  const b=[[-3,94,-37],[-7,95,-11],[-6,84,8],[-4,64,19],
    [-3,43,22],[-6,25,23],[-13,14,22],[-23,6,19],[-35,5,14],[-46,10,4]]
  c.lock(a,.46,.021,'fringe')
  c.stray(a,1.54,.09)
  c.lock(b,.64,.033,'fringe')
  c.stray(b,1.03,.07)
}

// The side part has a short, close-fitting bank on the left. On the
// right the hair lifts first, then sweeps over the outer brow and back.
function highSweep(c,cut){
  const {rand:r,jitter:j,lock,bunch,stray}=c
  for(let row=0;row<3;row++){
    const n=[35,29,20][row],v=row*.5
    for(let i=0;i<n;i++){
      const f=(i+r())/n
      const root=cut.part+5*f
      const rise=31*f+7*v
      const sway=Math.sin(15*f+v)*3
      const z=2-38*f+4*v
      const x=66+13*f+4*v
      const arc=-39+30*f+7*v+1.8*sway
      const turn=Math.sin(21*f+v*2.36)
      const wind=7*turn+3*sway
      const p=[
        [root+3,63+rise,-29-54*f],[root-3,86+rise*.69,-14-41*f],
        [root+5,104+rise*.56,-3-33*f],[root+20,107+rise*.54,z+6],
        [root+37,91+rise*.75,z+14],[20+22*f,65+rise*.9,z+18+sway],
        [34+25*f,35+rise*.96,z+19+sway],[47+26*f,9+rise,z+15],
        [x-2,-14+rise,z+7+sway],[x+10,arc+8,z-4+turn*5],
        [x+18+turn*3,arc+1,z-20+wind*.35],[x+21+turn*4,arc-2+sway,z-38+wind*.76],
        [x+20+turn*5,arc-1+wind*.42,z-57+wind],
        [x+16+turn*4,arc+wind*.88,z-73+wind],
        [x+14+turn*4,arc-5+wind*1.45,z-89+wind]
      ]
      const path=p.map(([a,b,d])=>[a+j(.48),b+j(.73),d+j(.58)])
      if(row===0)lock(path,3.48+j(.31),-.104,'lining')
      bunch(path,2.43+j(.62),3,.08*Math.cos(14*f)+.067*v,1,'ribbon')
      if(i%4===1)stray(path,2.2+r()*2.5)
    }
  }
  // Fine hairs lower the edge over the temple. Keep the opening at
  // the high root round, with a narrow, transparent layer below it.
  for(let i=0;i<54;i++){
    const f=(i+r())/54,turn=Math.sin(14*f)
    const r0=cut.part+2+3*f
    const path=[
      [r0,73,-34-12*f],[r0+4,86+8*f,-5-5*f],
      [r0+12,87+17*f,9-4*f],[r0+26,80+19*f,16+2*turn],
      [r0+40,64+20*f,19+3*turn],[26+12*f,40+20*f,20+3*turn],
      [39+16*f,15+20*f,18+2*turn],[54+18*f,-7+15*f,9+2*turn],
      [68+16*f,-26+16*f,-2+2*turn],[81+15*f,-35+17*f,-16],
      [86+14*f,-44+24*f,-27-16*f],[87+10*f,-51+29*f,-47-23*f]
    ]
    lock(path.map(([x,y,z])=>[x+j(.57),y+j(1.1),z+j(.74)]),
      .98+1.1*f+j(.35),.041+.061*turn,'fringe')
    if(i%5===2)stray(path,2.35)
  }
  // Fine intermediate pieces descend into the cheek layer. Their tips
  // leave the large swept arc at different heights in front of the ear.
  for(let i=0;i<35;i++){
    const f=(i+r())/35,a=Math.sin(18*f),d=12*f+3*a
    const p=[
      [cut.part,83,-37],[cut.part+7,101,-11],[1,102+9*f,4-d],
      [21+14*f,79+13*f,17-d],[36+19*f,48+16*f,22-d],
      [45+24*f,17+18*f,23-d],[57+22*f,-9+15*f,14-d],
      [71+18*f,-30+12*f,1-d],[78+15*f+3*a,-47+9*f,-16-d],
      [77+16*f+5*a,-68+13*f,-24-d],[75+16*f+4*a,-85+11*f,-27-d],
      [67+18*f+5*a,-112+12*f,-31-d],[70+17*f,-137+9*f,-38-d]
    ]
    bunch(p,1.81+j(.53),3,.096*a,.91,'ribbon')
    if(i%3===1)stray(p,4)
  }
  for(let i=0;i<28;i++){
    const f=(i+r())/28,turn=Math.sin(17*f)
    const p=[
      [cut.part,76,-31],[cut.part-8,84,-15],
      [-47,79,5-19*f],[-52-10*f,63,8-25*f],
      [-57-15*f,39,3-27*f],[-60-16*f,9,-2-27*f],
      [-62-15*f,-18,-2-26*f],[-62-13*f,-44,-3-26*f],
      [-62-13*f,-72,-14-24*f],[-60-12*f,-93,-24-28*f],
      [-62-12*f,-117,-35-13*f],[-72-14*f,-137+5*turn,-32-14*f],
      [-86-14*f,-147+10*turn,-39-20*f]
    ]
    bunch(p,2.86+j(.58),3,.048*turn,.88,'ribbon')
    if(i%4===0)stray(p,3)
  }
}

function shoulderTurn(c,cut,s){
  const {rand:r,jitter:j}=c
  for(let row=0;row<3;row++){
    const n=[39,31,22][row],v=.5*row
    for(let i=0;i<n;i++){
      const f=(i+r())/n
      const u=.09+.88*f,wide=s>0?1:0
      const p=root(c,cut,s,u,v)
      const w=Math.sin(f*15+1.8*row+s)
      const swirl=Math.cos(f*19+row*.86-s)
      const edge=61+28*u+5*v+4*wide
      const d=p[6][2]-5
      const phase=7*w+3*swirl
      const z=-7*f+6*v+4*w-5
      const len=241+6*wide-17*v+phase*.36+2*swirl+j(2)
      const chest=54+40*f+6*v+2*wide
      const kick=14+13*f+2*swirl+3*v
      p[6]=[edge,9,d]
      p.push([edge+3+2*w,-22,d-3],[edge+3,-54+phase,d-5],
        [edge+6+5*w,-82+phase,d*.91-7+4*swirl],
        [edge+5*swirl,-113+phase,d*.69-15+3*w],
        [mix(edge,chest,.5)+3*swirl,-141+phase,-38+z],
        [chest-4+2*w,-mix(145,len,.23)+phase*.47,-30+z],
        [chest-6+3*w,-mix(145,len,.53),-18+z],
        [chest,-len+17,-5+z],
        [chest+kick*.59,-len+4,6+z],
        [chest+kick,-len+swirl,11+z],
        [chest+kick+11,-len+2+2*w,6+z],
        [chest+kick+18,-len+7+2*w,-1+z],
        [chest+kick+23,-len+13,-9+z])
      section(c,s,p,row===0?4.76:3.92,.063*row-.043+.06*w,i,row===0)
    }
  }
}

function sidePart(c,cut,base){
  Object.assign(cut,{part:-27,length:284,lift:9,curl:6,drop:13,tuck:0})
  foundation(c,cut,base)
  for(const {points} of c.guides){
    const tip=points.at(-1)
    if(tip.y> -119)continue
    const depth=tip.x*.087+tip.z*.046
    for(const p of points){
      const t=ease(-p.y,33,198),k=ease(p.y/tip.y,.64,1)
      p.x*=1-.113*t+.142*k
      p.x+=t*(4*Math.sin(depth)+2.6*Math.sin(.075*p.y))
      p.z+=k*(-7+7*Math.sin(depth))
    }
  }
  for(const s of [-1,1])shoulderTurn(c,cut,s)
  highSweep(c,cut)
  for(const s of [-1,1])shoulderWisps(c,s)
}

export function flowing(c,cut,style,base){
  if(style==='long01')natural(c,cut,base)
  else if(style==='flow_glam')waves(c,cut,base)
  else if(style==='culturalibre_hair_01')sidePart(c,cut,base)
  else return base()
  // Maintain an even envelope around the neckline as the front layers
  // change from hanging freely to resting on the dressed shoulder.
  const drop=style==='long01'?21:style==='flow_glam'?7:13
  for(const {points,shoulder} of c.guides){
    const end=points.at(-1)
    if(shoulder||end.y> -124||end.z< -86)continue
    for(const p of points){
      const weight=ease(-p.y,94,182)*(1-ease(-p.y,250,342))
      p.z-=drop*weight
    }
  }
}
