import {bell,mirror,mix,sideburn} from '../grooms.js'

const turn=2*Math.PI
const smooth=t=>t<=0?0:t>=1?1:t*t*(3-2*t)

// The roots and the two lifted panels meet on the same arc. Keep the
// shorter wisps tucked between the temples and the moving ear sections.
function hairline(x){
  const u=Math.abs(x/64)
  return 54+4.4*bell((u-.39)/.24)-3*bell((x+2)/9)-19*u**4
}

function sweepBack(c,s){
  const {jitter:j,rand:r,bunch,lock,stray}=c
  sideburn(c,s,false,26)
  for(let layer=0;layer<3;layer++){
    const count=[85,74,52][layer]
    for(let i=0;i<count;i++){
      const f=(i+r())/count,a=f*1.59
      const u=Math.sin(a),v=Math.cos(a)
      const x=62*u,h=hairline(x*s),z=3-32*u**2
      const phase=f*35+layer*2.1+s
      const rail=1.32*Math.sin(phase)+j(.48)
      const crest=layer*2.44+rail
      const d=3.7*Math.cos(phase*.61)
      const path=mirror([
        [x-2,h-2,z-9],[x,h+2,z+1],
        [x+3*u,h+10+1.3*layer-7*u**3,z+4],
        [(70+crest*.37)*u,34+(53+crest)*v,6-44*u*u],
        [(75+crest*.54)*u,24+(81+crest)*v,-20-33*u*u],
        [(77+crest*.7)*u,19+(96+crest)*v,-54-19*u*u],
        [(78+crest*.75)*u,17+(102+crest)*v,-90+d],
        [(74+crest*.88)*u,18+(98+crest)*v,-123+d],
        [(64+crest*.7)*u,29+(74+crest)*v,-145-9*v],
        [(47+crest*.51)*u,42+(47+crest*.7)*v,-165-7*v],
        [27*u,55+26*v,-176-4*v],[15*u,64+11*v,-193],[9*u,61+8*v,-211]
      ],s)
      if(layer===0){
        lock(path,4.12+j(.44),-.19,'lining')
        lock(path.slice(0,6).map(([x,y,z])=>[x+j(1),y+j(1.7)-3,z+j(1.27)]),
          .7+j(.26),-.07,'baby')
      }else{
        bunch(path,layer===1?3.44:2.06,layer===1?3:2,.016+.037*rail,.69,'ribbon')
        if(i%3===0)stray(path,3.37+j(1.24))
      }
    }
  }
  for(let i=0;i<54;i++){
    const f=(i+r())/54
    const x=62+8*Math.sin(f*1.56),z=-29-35*f
    const p=mirror([
      [x-5,31-35*f,z-4],[x,26-41*f,z],[x+3,32-36*f,z-8],
      [x+6,32-28*f,z-24],[x+9,25-13*f,z-45],
      [77,26-8*f,-109-12*f],[66,40-5*f,-144],
      [39,59,-169],[10,66,-196]
    ],s)
    lock(p,2.32+j(.44),-.1,'lining')
    if(i%3)bunch(p,1.1,2,.01,.7,'temple')
  }
  for(let i=0;i<49;i++){
    const f=(i+r())/49,q=1.7*Math.sin(22*f+s)
    const depth=-20-25*f
    const p=mirror([
      [51,48-20*f,depth-9],[60+6*f,38-27*f,depth+1],
      [64+7*f,39-23*f,depth-5],[69+8*f,39-19*f,-41-20*f],
      [77+2*f,34-16*f+q,-67-15*f],[81,30-11*f+q,-98],
      [73,37-13*f,-136],[54,53-12*f,-156],[21,62,-182]
    ],s)
    lock(p,2.73+j(.4),-.19,'lining')
    bunch(p,1.51+j(.3),2,.018,.64,'silk')
    if(i%5===1)stray(p,2.7)
  }
}

function liftedNape(c,s){
  const {jitter:j,rand:r,bunch,lock,stray}=c
  for(let layer=0;layer<2;layer++)for(let i=0;i<77;i++){
    const t=(i+r())/77,a=t*1.54,u=Math.sin(a),v=Math.cos(a)
    const angle=32*t+s
    const w=layer*3+1.72*Math.sin(angle)+j(.97)
    const h=-81+34*u**3+j(3)
    const path=mirror([
      [43*u,h,-102-29*v],[52*u,h+8,-105-39*v],
      [(61+w)*u,-52+20*u**3,-113-(45+w)*v],
      [(68+w)*u,-31+25*u**3,-115-(61+w)*v],
      [(72+w)*u,-8+20*u**3,-117-(69+w)*v],
      [(66+w)*u,16+12*u**3,-134-(54+w)*v],
      [(51+w)*u,35+7*u**3,-153-(35+w)*v],
      [33*u,48+3*u,-166-19*v],[16*u,58,-179-7*v],[8*u,64,-190],[7*u,57,-214]
    ],s)
    if(!layer)lock(path,4.61+j(.59),-.12,'lining')
    else bunch(path,2.96+j(.66),3,.04*Math.cos(angle),.83,'ribbon')
    if(i%5===3)stray(path,3.8+j(1.3))
  }
}

// Off-centre transparent curtain, followed by the S-shaped lock that
// crosses the cheek and curls back underneath the point of the jaw.
function highFringe(c,s){
  const {jitter:j,rand:r,lock,stray}=c
  for(let k=0;k<6;k++){
    const wave=Math.cos(k*2.38+s)
    const n=k<2?4:k===5?10:6
    for(let i=0;i<n;i++){
      const v=(i+r())/n-.5,f=(k+.5+v*.58+.27*wave+.18*s)/6
      const arc=8.4*wave+j(1.7),lift=arc*.44+4*f+2.3*s
      const d=3.1*v+1.4*s
      const path=mirror([
        [-2*s,86,-32],[2-2*s+10*f,90+lift,-10-9*f],
        [8+28*f,83+lift,14-11*f],[13+37*f+wave,64+lift,21-13*f],
        [21+37*f+2*wave,43+lift,21-19*f],[35+28*f+3*wave,21+lift,17-26*f],
        [48+20*f+4*wave,4+lift,7-29*f],[60+11*f+3*wave,-10+arc,-9-29*f],
        [69+7*f,-19+arc,-28-24*f],[74+3*f,-25+arc,-50-21*f],
        [76,-24+arc+j(3),-76-12*f]
      ].map(([x,y,z])=>[x+j(.58)+d,y+j(.66),z+j(.79)]),s)
      lock(path,(.23+.4*f)+j(.13),.048+.067*wave,'fringe')
      if(i===1)stray(path,3.4)
    }
  }
  for(let i=0;i<15;i++){
    const f=(i+r())/15-.5,wave=2.8*Math.sin(8*f+s),d=5.8*f
    const p=mirror([[43,67,-26],[58,54,-28],[65,33,-31+d],
      [68+d,6,-35+d],[70+d,-16,-40+d],[70+d,-33,-47+d],
      [66+d,-49,-42+d],[61+d,-61,-33+d],[60+d,-74,-33-wave],
      [65+d,-85,-42+d],[70+d,-90+j(2),-55+d],[74+d,-85+j(4),-76+d]
    ],s)
    lock(p,i%3?.74+j(.18):.45,.055,'fringe')
    if(i%6===2)stray(p,3+j(1.4))
  }
}

// Ruffled textile loops surround the tie. Their own exposure stays low
// so the wrap remains noticeably darker than the surrounding hair.
function scrunchie(c){
  const {jitter:j,lock}=c
  for(let i=0;i<127;i++){
    const a=turn*i/127
    const path=[]
    for(let k=0;k<=17;k++){
      const f=k*turn/14+turn*(i%5)/5
      const q=a+.065*Math.sin(f)+.037*Math.sin(8*a)
      const wave=3.7*Math.sin(q*7)+3.3*Math.cos(q*4-.5)
      const rad=26+wave+10*Math.cos(f)
      path.push([rad*Math.sin(q),66+rad*Math.cos(q),
        -188+12*Math.sin(f)+5*Math.sin(7*a+f*.26)+j(.42)])
    }
    lock(path,2.68,0,'silk')
    c.guides.at(-1).tie=true
    c.guides.at(-1).tone=.13+j(.044)
  }
  // A tightly wound core sits behind the deeper ruffles.
  for(let i=0;i<54;i++){
    const f=turn*i/54,path=[]
    for(let k=0;k<=33;k++){
      const a=k*turn/27+f
      const radius=26+8*Math.cos(f)+3.2*Math.sin(7*a)+2.8*Math.cos(4*a-.5)
      path.push([radius*Math.sin(a),66+radius*Math.cos(a),-189+8*Math.sin(f)])
    }
    lock(path,4.22,0,'silk')
    c.guides.at(-1).tie=true
    c.guides.at(-1).tone=.071
  }
}

function sidePony(c){
  const {rand:r,jitter:j,bunch,lock,stray}=c
  for(let row=0;row<3;row++){
    const n=[54,87,65][row]
    for(let i=0;i<n;i++){
      const f=(i+r())/n,a=f*turn
      const u=Math.sin(a),v=Math.cos(a)
      const section=f*13
      const phase=2.7*Math.floor(section)+.49*(section%1)+.63*row
      const rad=[.52,.93,1.12][row]+j(.075)
      const x=rad*u,d=rad*v
      const h=65+7*d
      const end=302-34*row+22*Math.cos(phase)+j(13)
      const path=[
        [8*x,64+9*d,-167],[13*x,h,-184],
        [17*x,h+2,-199-4*d],[22*x-1,62+12*d,-211-12*d],
        [28*x-3,39+8*d,-219-20*d],[33*x-5,7,-221-24*d]
      ]
      for(let k=1;k<=17;k++){
        const t=k/17,bend=smooth(t*1.9)
        const fall=7-(7+end)*t
        const roll=t*t*4.37-.84*t
        const arc=phase+roll*2
        const sweep=16*Math.sin(arc)+8*Math.sin(5*t+phase*.49)
        const sway=8*Math.cos(arc)+13*Math.sin(7*t+phase)
        const width=30+5*bend+3*row
        const lean=-59*smooth((t-.12)/.51)+33*smooth((t-.67)/.33)
        const offset=9*Math.sin(4.54*t)+12*Math.sin(12*t)*t+48*smooth((t-.72)/.28)
        path.push([lean+width*rad*Math.sin(a+roll*.46)+sweep*bend+j(.81),
          fall+9*smooth((t-.74)/.26),-221+offset-(24+9*t)*rad*Math.cos(a+roll*.46)+sway*bend+j(.89)])
      }
      if(!row)lock(path,5.8+j(.72),-.16,'lining')
      else bunch(path,4.32+j(.79),4,.052+.084*Math.cos(phase),.88,'ribbon')
      if(i%4===1)stray(path,5.43+j(1.63))
    }
  }
}

// Fine diagonal sweeps soften the corners and carry the lower hair up
// towards the band. The shorter locks turn behind the long curtain.
function highDetails(c,s){
  const {rand:r,jitter:j,bunch,lock,stray}=c
  for(let i=0;i<68;i++){
    const f=(i+r())/68,a=f*1.51,u=Math.sin(a),v=Math.cos(a)
    const x=61*u,n=1.1*Math.sin(25*f+s)
    const h=hairline(x*s)
    const path=mirror([
      [x,h+3,-14-31*u*u],[x+3*u,h+15,2-34*u*u],
      [73*u+n,36+58*v,4-42*u*u],
      [77*u+n,29+81*v,-22-26*u*u],
      [80*u+v+n,21+99*v,-56-12*u*u],
      [82*u+v+n,19+106*v,-92],
      [78*u+n,22+97*v,-125],[65*u+n,35+75*v,-152],
      [48*u,46+42*v,-168],[18*u,64+10*v,-191],[8*u,62,-209]
    ],s)
    bunch(path,1.21+j(.22),3,.027,.67,'ribbon')
    if(i%4===0)stray(path,2.83)
  }
  for(let i=0;i<45;i++){
    const f=(i+r())/45,l=4*Math.sin(f*14+s)
    const x=54+14*f,z=-17-37*f,y=42-48*f
    const path=mirror([[x-4,y,z-6],[x,y,z],[x+5,y+7,z-6],
      [x+10,y+10,z-21],[77,39-31*f+l,z-41],[82,33-18*f+l,-94],
      [76,40-20*f+l,-128],[56,47-10*f,-155],[34,60,-173],[10,62,-193]],s)
    lock(path,2.12+j(.48),-.1,'lining')
    const baby=path.slice(0,6).map(([x,y,z])=>[x+j(.62),y-2+j(1.4),z+1+j(1.3)])
    bunch(baby,.61,3,.06,.83,'baby')
    if(i%4===1)stray(path,3.43)
  }
  for(let i=0;i<15;i++){
    const f=(i+r())/15
    const d=2.9*Math.sin(f*13+s)+j(.9)
    const p=mirror([
      [3+32*f,76,-27],[5+38*f,87,-6-7*f],[15+33*f,78,18-9*f],
      [23+31*f,56+d,20-16*f],[34+29*f,33+d,15-22*f],
      [45+18*f,11+d,6-28*f],[59+12*f,-3+d,-10-26*f],
      [69+6*f,-20+d,-32-28*f],[74+4*f,-22+d,-56-21*f]
    ],s)
    lock(p,.19+.13*r(),.09,'fringe')
    if(i%3===0)stray(p,2.9)
  }
}

// Parted crown shared by the two low ties. The curve furthest from
// the temples goes over the centre of the crown and down the back.
function lowSweep(c,s,cut){
  const {rand:r,jitter:j,bunch,lock,stray}=c
  const bun=cut.up==='bun'
  const part=cut.part*s
  const first=c.guides.length
  sideburn(c,s,false,28)
  if(bun)for(let i=first;i<c.guides.length;i++){
    const g=c.guides[i]
    g.radius*=.63
    for(const p of g.points){
      const k=smooth((p.y+18)/48)
      p.z+=k*17
      p.x-=s*k*3
    }
  }
  for(let layer=0;layer<2;layer++){
    const count=[67,49][layer]
    for(let i=0;i<count;i++){
      const f=(i+r())/count,a=f*1.575
      const u=Math.sin(a),v=Math.cos(a)
      const q=1.43*Math.sin(26*f+s+layer*.66)+j(.71),lift=layer*2.5+q
      const root=part*(1-.91*f)
      const z=2-98*f
      const h=59+55*u
      const path=mirror([
        [root-5,h-3,z-18],[root+1,h+3+.33*lift,z],
        [root*.78+29*v,h+10*v+.71*lift,z+7-26*u*u],
        [root*.43+49*v,55*v+107*u+lift-26*u*v,-1-152*f],
        [67*v,37*v+92*u+lift-24*u*v,-23-152*f],
        [(74+lift)*v,26*v+70*u+.9*lift,-54-127*u],
        [(76+lift)*v,15*v+37*u+.6*lift,-87-104*u],
        [(72+lift)*v,4*v+6*u+.38*lift,-116-73*u],
        [(62+lift*.9)*v,-18-3*u+.35*lift,-137-52*u],
        [(43+lift*.63)*v,-41+q,-151-29*u],
        [22*v,-56+q,-157-13*u],[9*v,-67+j(4),-174],
        [5*v,-74,-188],[5*v,-95,-194]
      ],s)
      if(layer===0){
        lock(path,4.57+j(.61),-.15,'lining')
        lock(path.map(([x,y,z])=>[x+j(1.84),y+j(2),z+j(1.3)]),3.85+j(.51),-.11,'silk')
      }else{
        bunch(path,3.38,3,.026+.037*q,.82,'ribbon')
        if(i%4===0)stray(path,4.18+j(1.47))
      }
    }
  }
  for(let i=0;i<72;i++){
    const f=(i+r())/72,u=Math.sin(1.56*f),v=Math.cos(1.56*f)
    const x=62*f,h=hairline(x*s),z=3-34*f*f
    const p=mirror([[x-1,h-3,z-8],[x,h+1,z+1],[x+6,h+11,z+2],
      [21+48*f,h+16-14*f,z-8],[49+23*f,64-35*f,-23-31*f],
      [65+8*f,43-20*f,-59-22*f],[76,26-12*f,-87-21*f],
      [71,6-9*f,-128],[53,-23,-145],[21,-56,-165]],s)
    lock(p,3+j(.46),-.17,'lining')
    if(i%2===1)stray(p,2.69)
    const nape=mirror([[46*u,-80+31*u,-143-15*v],[57*u,-62+26*u,-133-35*v],
      [66*u,-41+29*u,-121-55*v],[72*u,-15+17*u,-115-68*v],
      [73*u,12,-112-75*v],[57*u,55,-112-59*v],
      [31*u,81,-112-46*v],[6,91,-102]],s)
    lock(nape,4.7+j(.41),-.14,'lining')
    if(i%4===0)stray(nape,2.3)
  }
  // Roll the locks around the upper helix then twist down over the nape.
  for(let i=0;i<48;i++){
    const t=(i+r())/48,h=3.8*Math.sin(16*t+s)+j(1)
    const d=bun?5:0
    const p=mirror([
      [part*.86,66+29*t,-9-53*t],[32+part*.55,85+19*t+h,-5-48*t],
      [58,63+26*t+h,-13-51*t],[74+5*t,41+31*t+h,-33-57*t],
      [79+2*t,21+29*t+h,-64-48*t],[80-3*t,14+21*t+h-d,-90-49*t],
      [75-8*t,-4+18*t+h-d,-117-36*t],[68-12*t,-26+19*t+h,-139-30*t],
      [50-9*t,-42+6*t+h,-156-23*t],[27,-58+h,-166-11*t],
      [8,-65,-179],[2,-75,-187],[4,-93,-195]
    ],s)
    bunch(p,3.03+j(.53),3,.02+.021*h,.79,'ribbon')
    if(i%4===1)stray(p,3.83)
  }
  // Continue the part around the crown. At the front the short roots
  // stay in contact with the forehead even under the lifted section.
  for(let i=0;i<72;i++){
    const f=(i+r())/72,a=f*1.49,u=Math.sin(a),v=Math.cos(a)
    const x=60*f-2,h=hairline(x*s),z=5-34*f*f
    const p=mirror([
      [x,h-3,z-12],[x,h,z-1],[x+1,h+6,z+3],
      [x+6,70-23*f*f,z+2],[x+12,82-32*f*f,z-9],
      [x+21,86-45*f*f,z-38],[x+14,90-59*f*f,z-72]
    ],s)
    lock(p,2.3+j(.35),-.18,'lining')
    if(i%3===1)stray(p,2.44)
    const wave=2*Math.sin(f*28)+j(.64)
    const crown=mirror([
      [part*.56+19*u,78-6*u,-28-12*u],
      [part*.38+34*u,99-19*u*u,-38-19*u],
      [part*.21+56*u,112-27*u*u,-64-15*u],
      [part*.12+72*u,121-48*u*u,-94-12*u],
      [75*u,115-63*u*u,-112-22*v],
      [70*u,101-71*u*u,-129-30*v],
      [62*u,74-69*u*u,-140-42*v],
      [53*u,42-56*u*u,-150-46*v],
      [45*u,5-40*u*u,-153-41*v],
      [34*u,-34-12*u*u,-153-32*v],
      [18*u,-58,-166-13*v],[6*u,-76,-180],[4,-98,-197]
    ].map(([x,y,z])=>[x+j(.83),y+wave,z+j(1.28)]),s)
    lock(crown,3.12+j(.4),-.17,'lining')
    bunch(crown,2.29+j(.49),2,.04*wave,.82,'ribbon')
  }
}

// Press down the support layer before combing a continuous outer panel
// from the part, round the sides of the crown and into the low wrap.
function lowCrown(c,cut){
  const {rand:r,jitter:j,bunch,lock,stray}=c
  for(const g of c.guides)for(const p of g.points){
    const blend=smooth((p.y-16)/66)*smooth((-p.z+8)/44)
    const radius=Math.hypot(p.x/80,(p.y-5)/117,(p.z+84)/108)
    const k=1-Math.max(0,1-1/radius)*blend
    p.x*=k
    p.y=5+(p.y-5)*k
    p.z=-84+(p.z+84)*k
  }
  for(const s of [-1,1])for(let i=0;i<58;i++){
    const t=(i+r())/58
    const f=1.583*t,a=Math.sin(f),b=Math.cos(f)
    const root=s*cut.part*(1-.84*t)
    const d=1.77*Math.cos(33*t+s)+j(.8)
    const z=-4-97*t,h=66+52*a
    const path=mirror([
      [root-7,h-13,z-9],[root+.4,h+1,z],
      [root*.88+23*b,h+5+10*b+d,z+5-11*a*a],
      [root*.58+48*b,74*b+111*a-19*a*b+d,-2-149*t],
      [root*.17+65*b,56*b+94*a-11*a*b+d,-14-157*t],
      [(76+d)*b,35*b+70*a+d,-39-144*a],
      [(82+d)*b,24*b+43*a+d,-69-128*a],
      [(82+d)*b,12*b+14*a,-94-105*a],
      [(75+d)*b,-8*b-16*a,-117-76*a],
      [61*b,-30*b-37*a,-139-43*a],
      [38*b,-52+2*b,-157-20*a],[18*b,-63,-166-9*a],
      [6*b,-72,-183],[3,-88,-189]
    ],s)
    lock(path,2.93+j(.63),-.07,'silk')
    bunch(path,2.18+j(.51),2,.052+d*.023,.76,'ribbon')
    if(i%4===0)stray(path,3.86+j(1.35))
  }
  for(const {points} of c.guides)for(const p of points){
    const blend=smooth((p.y-38)/60)*smooth((-p.z+2)/36)
    const radius=Math.hypot(p.x/87,(p.y-3)/116,(p.z+88)/119)
    const k=1-Math.max(0,1-1/radius)*blend*.95
    p.x*=k
    p.y=3+(p.y-3)*k
    p.z=-88+(p.z+88)*k
  }
  for(const s of [-1,1]){
    const root=cut.part*s
    for(let i=0;i<44;i++){
      const f=(i+r())/44,lift=2.3*Math.sin(f*19+s)
      const path=mirror([
        [root-5,80,-24-57*f],[root+.8,83+31*f,-15-64*f],
        [root*.79+26,93+22*f+lift,-8-74*f],[48+root*.54,87+12*f+lift,-16-73*f],
        [69+root*.21,61+11*f+lift,-27-81*f],[78+3*f,39+2*f+lift,-59-65*f],
        [81-3*f,24-3*f,-87-58*f],[73-7*f,5-11*f,-121-40*f],
        [62-10*f,-22-3*f,-143-32*f],[40-9*f,-43-4*f,-163-14*f],
        [12,-65,-177],[4,-88,-192]
      ],s)
      bunch(path,1.84+j(.44),2,.025+.041*lift,.81,'ribbon')
      if(i%5===1)stray(path,3.21)
    }
    for(let i=0;i<53;i++){
      const f=(i+r())/53
      const z=-109-47*f,x=69-18*f
      const path=mirror([[x-12,23,z+16],[x+1,12,z+4],
        [x+3,-12,z-9],[x-8,-34,z-18],
        [x-17,-49,z-25],[x-28,-58,z-29],
        [17,-64,-166-6*f],[5,-71,-179],[6,-92,-196]],s)
      lock(path,3.12+j(.51),-.094,'lining')
      bunch(path,2.06+j(.54),2,.019,.72,'ribbon')
    }
  }
  // Tuck low roots against the neck above the tie. The mirrored panels
  // leave the lower part of the pinna uncovered.
  for(const {points,anchor} of c.guides){
    if(anchor)continue
    for(const p of points){
      const nape=smooth((-p.y-31)/42)*smooth((-p.z-110)/25)
      p.x*=1-.36*nape
      p.z-=nape*Math.max(0,p.z+159)
      const flatten=smooth((p.y-48)/48)
      p.y-=flatten*(6-2*bell(p.x/12))
    }
  }
  for(const s of [-1,1])partedSurface(c,s,cut.part)
}

// The inner end of every row meets the previous row at the part. Fan
// the tips towards the nape, allowing neighbours to cross at the tie.
function partedSurface(c,s,part){
  const {rand:r,jitter:j,lock,bunch,stray}=c
  for(let i=0;i<97;i++){
    const f=(i+r())/97,a=1.56*f,u=Math.sin(a),v=Math.cos(a)
    const root=part*s*(1-.72*f)
    const lift=2*Math.sin(24*f+1.8*s)+j(.61)
    const z=1-105*f,h=62+53*u
    const path=mirror([
      [root-5,h-9,z-14],[root+.45,h+1,z],
      [root*.86+16*v+3,h+12*v+7+lift,z+8-21*u*u],
      [root*.63+41*v+6,72+47*u-16*u*u+3*v+lift,9-144*f],
      [root*.29+61*v+8,50+59*u-19*u*u+lift,-10-147*f],
      [(76+lift)*v+5,28+47*u-15*u*u+lift,-44-142*f],
      [(82+lift)*v+2,18+26*u-14*u*u,-83-116*u],
      [(75+lift)*v,2-18*u*u,-118-74*u],
      [57*v,-26-15*u*u,-144-40*u],
      [34*v,-49-9*u,-159-18*u],
      [12*v,-63,-171-7*u],[5,-73,-180],[2,-92,-192]
    ],s)
    lock(path,2.19+j(.39),-.04,'silk')
    bunch(path,1.89+j(.42),2,.045+.027*lift,.73,'ribbon')
    if(i%4===2)stray(path,3.67)
  }
}

// Long face pieces turn past the cheekbone, separate on the way to
// the jaw and trail towards the chin rather than crossing the earring.
function lowCurtain(c,s,part){
  const {rand:r,jitter:j,bunch,lock,stray}=c
  const root=part*s
  for(let row=0;row<2;row++)for(let i=0;i<32;i++){
    const f=(i+r())/32
    const q=Math.cos(f*22+row*2.02+s),h=2.3*q+j(.94)
    const x=22+36*f+root*.38
    const d=2.07*row+1.48*q
    const path=mirror([
      [root-4,76,-28-22*f],[root+1,78+h+21*f,-4-30*f],
      [18+root*.77+12*f,83+d+h+11*f,11-28*f],
      [x,72+d+h+8*f,17-30*f],
      [x+7+4*(1-f),49+h,21-39*f],
      [40+32*f+root*.16+d,24+h,20-58*f],
      [49+27*f+d,3+h,11-62*f],[57+17*f+d,-17+h,2-59*f],
      [63+12*f+d,-33+h,-11-46*f],[64+7*f+d,-45+h,-32-28*f],
      [62+7*f,-55+h,-56-7*f],[59+7*f,-66+h,-58-6*f],
      [55+8*f,-78+h,-52-8*f],[52+7*f+h,-88+8*f+j(4),-39-12*f],
      [50+7*f+h,-99+6*f+j(4),-29-14*f],[44+7*f+h,-110+9*f+j(5),-23-13*f]
    ],s)
    const width=(row?.76:1.12)+j(.31)
    if(!row)lock(path,width,-.02,'ribbon')
    bunch(path,width*.87,2,.057+.048*q,.91,'fringe')
    if(i%4===0)stray(path,2.84+j(1.25))
  }
  for(let i=0;i<35;i++){
    const f=(i+r())/35
    const q=3*Math.cos(15*f+s)
    const path=mirror([[root,64,-26],[root+11,82,-4],
      [26+root*.72+14*f,72,15-6*f],[37+16*f,46+q,20-16*f],
      [44+15*f+q,25,17-23*f],[50+17*f,5,13-28*f],
      [57+15*f,-19+q,-2-26*f],[62+12*f,-37+q,-23-20*f],
      [62+9*f,-57+q,-46-9*f],[57+8*f,-76+q,-44-7*f],
      [51+8*f,-94+j(4),-27-8*f],[47+9*f,-113+j(7),-18-10*f]],s)
    lock(path,.46+j(.19),.051,'fringe')
    if(i%4===1)stray(path,3.52)
  }
  // Fine oblique locks fill the triangle below the swept side panel.
  for(let i=0;i<31;i++){
    const f=(i+r())/31
    const p=mirror([[root,69,-29],[27+root*.63,87,-9-9*f],
      [52+root*.4,72,-4-11*f],[65+5*f,43,-15-16*f],
      [70+6*f,20,-31-23*f],[72+4*f,3,-44-15*f],
      [72+2*f,-15,-50-9*f],[69,-32,-55-6*f],
      [64,-50,-61],[60,-67,-57],[54+j(2),-90+j(9),-38]],s)
    lock(p,1.11+j(.43),-.031,'ribbon')
    if(i%4===0)stray(p,2.61)
  }
  for(let i=0;i<16;i++){
    const f=(i+r())/16
    const p=mirror([[root,59,-16],[root+12,82,-1],
      [22+root*.6+9*f,72,14],[31+9*f,47,21-6*f],
      [38+10*f,27,21-6*f],[46+10*f,4,13-7*f],[55+10*f,-15,4-9*f],
      [61+9*f,-32,-10-15*f],[62+6*f,-48,-28-16*f],
      [58+6*f,-62,-43-9*f],[56+7*f,-84,-33-11*f],[47+8*f,-108+j(9),-19-8*f]],s)
    lock(p,.47+j(.25),.08,'fine')
    if(i%4===0)stray(p,3.11)
  }
}

// A narrow wrap compresses the roots before the first wave. The cross
// section rotates gently along the length, then opens into a few tips.
function lowPony(c){
  const {rand:r,jitter:j,bunch,lock,stray}=c
  for(let i=0;i<45;i++){
    const f=(i+r())/45
    const p=[]
    for(let k=0;k<22;k++){
      const a=k*turn/16+.41*f+5*f*f
      p.push([17*Math.sin(a),-60-11*f+11*Math.cos(a),
        -168-11*f-13*Math.cos(a)])
    }
    lock(p,2.84+j(.29),-.11,'silk')
  }
  for(let row=0;row<3;row++)for(let i=0;i<58;i++){
    const f=(i+r())/58,a=f*turn
    const phase=2.51*Math.floor(f*10)+row*.72
    const w=[.51,.85,1.04][row]+j(.09)
    const u=w*Math.sin(a),v=w*Math.cos(a)
    const x=13*u
    const p=[[x,-54+7*v,-154],[x,-65+8*v,-171],
      [15*u,-82+8*v,-185-11*v],[22*u,-105,-200-17*v]]
    const len=365-21*row+13*Math.sin(phase)+j(12)
    for(let k=1;k<=18;k++){
      const t=k/18
      const roll=1.54*t+.46*Math.sin(7.2*t+phase)
      const x0=7*Math.sin(t*7)+8*t
      const z0=-200-18*Math.sin(t*2.94)-21*t+48*smooth((t-.8)*5)
      const fan=smooth(t*3)
      const dx=fan*(9+9*t*t)*Math.sin(phase+t*6.8)
      const dz=fan*(6+9*t*t)*Math.cos(phase+t*7.1)
      const width=22+14*fan-11*t*t
      p.push([x0+width*w*Math.sin(a+roll)+dx+j(.68),-mix(105,len,t),
        z0-(17+7*fan)*w*Math.cos(a+roll)+dz+j(.67)])
    }
    if(!row)lock(p,4.8+j(.82),-.15,'lining')
    else bunch(p,3.61+j(.67),4,.046+.072*Math.cos(phase),.91,'ribbon')
    if(i%4===1)stray(p,5.19+j(1.43))
  }
}

// Cover the seam between the short forehead roots and the longer panels.
// Blend the raised edges of the part into the parietal curve.
function combPart(c,part){
  const {lock,jitter:j}=c
  for(const s of [-1,1])for(let i=0;i<21;i++){
    const x=i*1.4,root=part*s*.83
    lock(mirror([[root-8,68,-9],[root-2,74+x*.29,10-x*.48],
      [root*.85+12,77+x*.28,12-x*.51],[30,70,8-x*.48],[43,55,1-x*.47]],s),2.25,-.1,'silk')
  }
  for(const s of [-1,1])for(let i=0;i<32;i++){
    const f=i/31,u=Math.sin(1.54*f),x=part*s*(1-.76*f)
    const z=-9-91*f,h=88+27*u
    const path=mirror([[x-8,h-13,z-18],[x-3,h-2,z-4],[x+9,h,z+1],
      [x+27,h-5,z-5],[x+42,h-23,z-9],[x+53,h-42,z-31]],s)
    lock(path,3.74+j(.43),-.16,'lining')
  }
  for(const {points} of c.guides)for(const p of points){
    if(p.y<71)continue
    const roof=115-.0065*(p.z+80)**2-.008*p.x*p.x
    const h=Math.max(0,p.y-roof+1)
    p.y-=.84*h*smooth((p.y-72)/33)
    // Leave clearance over the fixed scalp even at zero volume.
    p.y+=5.5*bell((p.z+58)/46)*smooth((p.y-73)/27)
  }
}

// Front wisps for the pinned style start as a narrow section of the
// part. Sweep most of that hair over the ear and release only a little
// to curl back from the cheek at jaw height.
function bunWisps(c,s,part){
  const {jitter:j,rand:r,lock,bunch,stray}=c
  const root=part*s
  for(let i=0;i<54;i++){
    const f=(i+r())/54,h=1.8*Math.sin(22*f+s)+j(.94)
    const sweep=mirror([
      [root-8,62,-31-33*f],[root+1,72+26*f,-3-43*f],
      [23+root*.84,77+h+19*f,7-39*f],[46+root*.51,64+h+17*f,2-44*f],
      [60+root*.28,39+h+25*f,-9-47*f],[72+3*f,18+h+24*f,-29-46*f],
      [78+2*f,3+h+17*f,-55-47*f],[81-4*f,-3+h+12*f,-84-41*f],
      [79-10*f,-4+h+9*f,-105-39*f],[72-16*f,-12+h+9*f,-132-34*f],
      [55-14*f,-26+3*f,-153-21*f],[32,-35,-167],[14,-43,-181]
    ],s)
    lock(sweep,2.41+j(.42),-.06,'silk')
    bunch(sweep,1.93+j(.37),2,.027+.035*h,.82,'ribbon')
    if(i%4===3)stray(sweep,2.91)
  }
  for(let i=0;i<78;i++){
    const f=(i+r())/78,q=Math.sin(19*f+s)
    const h=1.72*q+j(1.23),w=1.97*Math.sin(24*f+s)+j(2.54)
    const path=mirror([
      [root-3,66,-23-27*f],[root+3,76+h+10*f,-4-22*f],
      [18+root*.8+9*f,80+h,12-14*f],[29+root*.5+15*f,65+h,18-22*f],
      [40+21*f,41+h,9-25*f+w],[48+19*f,18+h,1-26*f+w],
      [55+16*f+h,0,-6-27*f+w],[59+13*f+h,-17,-13-26*f+w],
      [64+9*f+h,-34,-22-22*f+w],[65+6*f+h,-47,-35-16*f+w],
      [62+6*f+h,-59,-47-11*f+w*.71],[58+5*f+h,-72,-50-8*f+w*.68],
      [54+6*f+h,-85,-41-7*f],[47+6*f,-97+j(4),-25-9*f],
      [35+10*f+j(2),-106+j(7),-9-10*f]
    ],s)
    lock(path,.29+j(.11),.026+.067*q,i%2?'loose':'fringe')
    if(i%6===1)bunch(path,.31,2,.06,.94,'fringe')
    if(i%5===2)stray(path,3.33)
  }
  // Follow the rounded edge above the ear with the front section,
  // feathering the short underlayer away from the lobe.
  for(let i=0;i<57;i++){
    const f=(i+r())/57,q=Math.cos(22*f+s)
    const p=mirror([[root,74,-31],[19+root*.71,82,-3],
      [39+root*.33+15*f,68,7-24*f],[51+15*f,41,-1-22*f],
      [62+12*f,16+8*f,-13-25*f],[70+9*f,-4+25*f,-28-28*f],
      [73+7*f,-14+33*f+q,-48-25*f],[77+3*f,-10+26*f+q,-68-27*f],
      [78-3*f,-1+13*f+q,-98-22*f],[73-8*f,-7+6*f,-118-19*f],
      [60-6*f,-15,-146],[38,-26,-164]],s)
    lock(p,.25+1.35*f+j(.15),.013+.05*q,f<.22?'loose':'silk')
    if(i%5===1)stray(p,2.74)
  }
  for(let i=0;i<19;i++){
    const f=(i+r())/19
    const p=mirror([[root,57,-16],[root+8,68,-3],
      [17+root*.68,75,10-13*f],[32+root*.39,59,15-16*f],
      [43+9*f,36,9-12*f],[49+13*f,16,3-15*f],
      [56+13*f,-9,-7-17*f],[62+8*f,-24,-16-17*f],
      [64+5*f,-41,-19-21*f],[61+5*f,-55,-38-14*f],
      [55+5*f,-72,-45-7*f],[48+6*f,-89+j(4),-31-6*f],
      [38+11*f,-102+j(6),-15-10*f]],s)
    lock(p,.41+j(.17),.058,'loose')
    if(i%3===2)stray(p,2.91)
  }
}

// The top fold stands up just below the occiput. The opposite fold
// rolls underneath, wider on the neck. Twist each section in a different
// direction and hide both ends of each path inside the pinned centre.
function chignon(c){
  const {rand:r,jitter:j,bunch,lock,stray}=c
  for(const {points} of c.guides)for(const p of points){
    if(p.y< -39&&p.z< -145)p.y=-39+.47*(p.y+39)
  }
  for(const dir of [1,-1]){
    const up=dir>0
    const y0=up?-5:-55,z0=up?-207:-185
    const rx=up?39:47,ry=up?29:33,rz=up?29:38
    for(let row=0;row<2;row++)for(let i=0;i<80;i++){
      const t=(i+r())/80,b=1.47*(2*t-1)
      const a=Math.sin(b),v=Math.cos(b)
      const p=[[15*a,-32,-165],[31*a,y0,-174]]
      const q=Math.sin(37*t+dir)
      const lift=(row?1:.84)+j(.041)+.027*q
      for(let k=0;k<=18;k++){
        const angle=turn*(k/18-.005)
        const u=dir*Math.sin(angle),w=Math.cos(angle)
        const localX=rx*a+v*(5*u+1.4*q)
        const localY=ry*u*v*lift
        const localZ=rz*w*v*lift
        const tilt=(up?.36:-.34)+.17*u+.06*w
        const skew=.43*dir-.21*w
        const h=localX*Math.cos(tilt)-localY*Math.sin(tilt)
        const x=h*Math.cos(skew)-localZ*Math.sin(skew)
        const y=y0+localY*Math.cos(tilt)+localX*Math.sin(tilt)
        const z=z0+localZ*Math.cos(skew)+h*Math.sin(skew)
        p.push([x+j(.47),y+j(.47),z+j(.47)])
      }
      p.push([28*a,y0,-170],[8*a,-33,-175])
      if(row){
        bunch(p,2.97+j(.63),3,.037+.086*q,.77,'ribbon')
        if(i%5===1)stray(p,3.46)
      }else lock(p,4.25+j(.58),-.19,'lining')
    }
  }
  // A return fold from under the ear encloses the bottom of the
  // chignon and tucks back between the two turns.
  for(let i=0;i<52;i++){
    const f=(i+r())/52,h=19*f+1.6*Math.sin(f*19)
    const p=[[-23,-21,-152],[-35,-38,-163-8*f],[-44,-49,-172-7*f],
      [-46,-66+h*.46,-170-14*f],[-36,-82+h*.62,-178-21*f],
      [-22,-87+h*.81,-183-24*f],[-5,-86+h,-192-22*f],
      [16,-86+h,-194-17*f],[35,-81+h,-193-13*f],
      [44,-50+h,-201-6*f],[40,-30,-190],[24,-28,-172]]
    lock(p,2.15+j(.55),-.021,'silk')
    if(i%3===1)bunch(p,1.89+j(.35),2,.047,.76,'ribbon')
    if(i%6===2)stray(p,2.71)
  }
  for(let i=0;i<33;i++){
    const f=(i+r())/33,q=14*(f-.5)+2*Math.sin(13*f)
    const p=[[-27,-14,-155],[-47,-17,-177],[-47,-28+q,-194],
      [-34,-37+q,-207],[-17,-41+q,-218],
      [4,-35+q,-220],[21,-28+q,-218],[37,-28+q,-207],
      [44,-32+q,-194],[44,-36+q,-185],[39,-48,-172],[16,-47,-154]]
    lock(p,2.26+j(.53),-.026,'silk')
    if(i%5===0)stray(p,2.91)
  }
}

export function updos(c,cut,style){
  cut.bangs=true
  if(style==='flow_tail'){
    for(const s of [-1,1]){
      sweepBack(c,s)
      liftedNape(c,s)
      highFringe(c,s)
    }
    scrunchie(c)
    sidePony(c)
    for(const s of [-1,1])highDetails(c,s)
    return
  }
  for(const s of [-1,1])lowSweep(c,s,cut)
  lowCrown(c,cut)
  if(cut.up==='bun'){
    for(const s of [-1,1])bunWisps(c,s,cut.part)
    chignon(c)
  }else{
    for(const s of [-1,1])lowCurtain(c,s,cut.part)
    lowPony(c)
  }
  combPart(c,cut.part)
}
