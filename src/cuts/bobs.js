import {mix,mirror,bell,sideburn,hairline} from '../grooms.js'

// Millimetres from eye level. Follow the part from the hairline to the
// crown, then continue over the occiput in an ellipse. The two sets of
// paths coincide at the widest section, directly behind the helix.
const ease=x=>x<=0?0:x>=1?1:x*x*(3-2*x)

function roots(cut,s,back,t,h,wave){
  const a=back?1:t
  const u=Math.sin(a*1.53),v=back?Math.cos(t*1.565):1
  const d=back?Math.sin(t*1.565):0
  const root=s*cut.part*(1-.73*a)*v
  const z=-12-93*a
  const full=wave*.61+h*4
  return [
    [root-4,78+19*u,z-19],
    [root+3*v,90+24*u+.45*full,z-1-8*d],
    [root*.8+24*v,103+18*u+full,z+7-28*d],
    [root*.52+(47+6*u+full*.33)*v,89+21*u+full-8*d,z+9-54*d],
    [root*.18+(68+7*u+full*.57)*v,62+15*u+full-5*d,z+6-78*d],
    [(77+7*u+full)*v,29+13*u+wave,z-2-(81+h*5)*d]
  ]
}

// Keep the sections in front of the ear narrow. A few fine ends frame
// the cheek, with air between them and the roll over the shoulder.
function butterfly(path,s,t,h,wave,tip){
  // Split before the lobe. A second, shorter group turns behind the ear
  // and releases at the nape, leaving the cheek locks independent.
  if(t>.45+.035*s){
    const n=(t-.45)*1.8
    const z=-100-23*n
    const end=-142-14*n+tip
    path.push(
      [82+3*h,16,-79-34*n],
      [81+wave,-1,z+4],[79+wave,-27,z-2],
      [75+wave,-52,z-4],[69+wave,-75,z-7],
      [59+wave,-98,z-12],[56+wave,-121,z-22],
      [61+wave,end+4,z-31],[78+wave,end,z-43],
      [85+wave,end+13,z-51]
    )
    return
  }
  const u=t+.026*Math.sin(35*t+s)
  const cheek=71+8*Math.sin(3.08*u)+4*h+wave*.76
  const curl=18*h+6*t+tip*.58
  const at=56+18*t+5*h+wave*.81
  const z=-19-77*t
  const sweep=ease((u-.07)/.24)
  const peak=at+34+tip*.34
  path.push(
    [cheek,6,z+wave],
    [cheek+4+wave,-17,-25-61*u-6*sweep+wave],
    [cheek+3+wave,-41,-28-48*u-6*sweep+wave],
    [cheek-4+wave,-66,-31-42*u-9*sweep+wave],
    [mix(cheek,at,.7),-92,-33-44*u-11*sweep+wave],
    [at+3,-117+curl*.14,-34-38*u-9*sweep+wave],
    [at,-148+curl*.56,-28-34*u+wave],
    [at+5,-172+curl*.82,-22-28*u+wave],
    [at+18,-187+curl,-18-30*u+wave],
    [peak,-190+curl,-16-32*u+wave],
    [peak+15,-179+curl,-20-35*u+wave],
    [peak+22,-162+curl,-29-40*u+wave],
    [peak+19,-144+curl,-43-37*u+wave],
    [peak+7,-135+curl,-57-38*u+wave]
  )
}

function lobBack(path,s,t,h,wave,tip){
  const a=1.63*t,v=Math.cos(a),d=Math.sin(a)
  const x=(77+8*h)*v
  const z=-105-(79+11*h)*d
  const lift=28*h+21*v*v+tip*1.33
  path.push(
    [x+wave,3,z+wave],
    [x+4*v+1.19*wave,-32,z-3*d+wave],
    [x-2*v+wave,-65,z-2*d],
    [x-13*v,-94,z-8*d-11+wave],
    [x-15*v-wave,-121,z-21*d-13+wave*1.41],
    [x-13*v-wave,-158+lift*.48,z-20*d-25+wave],
    [x-4*v+wave*.8,-191+lift*.84,z-11*d-31],
    [x+7*v+wave*2.36,-204+lift,z-5*d-34-wave],
    [x+11*v+wave*2.1,-212+lift,z-6*d-42-wave*2],
    [x+18*v+wave*2.3,-191+lift,z-10*d-50-wave]
  )
}

function fall(c,cut,s,finish,front=[61,48,33]){
  const {rand,jitter:j,lock,bunch,stray}=c
  for(const back of [false,true])for(let layer=0;layer<3;layer++){
    const n=(back?[77,58,41]:front)[layer]
    const h=layer*.5
    for(let i=0;i<n;i++){
      const t=(i+rand())/n
      const phase=t*(back?29:22)+s*.87+3*h
      const wave=2.44*Math.sin(phase)+1.42*Math.sin(phase*1.73)+j(.65)
      const tip=6.45*Math.sin(phase*.66+s)+j(3.33)
      const path=roots(cut,s,back,t,h,wave)
      finish(path,s,back,t,h,wave,tip)
      const p=mirror(path,s)
      if(!layer){
        lock(p,5.27+j(.58),-.133,'lining')
        lock(p.map(([x,y,z])=>[x+j(1.4),y+j(1.3),z+j(1.4)]),4.33+j(.69),-.075,'nap')
      }else{
        bunch(p,(layer===1?4.82:3.92)+j(.55),4,.024+wave*.024,.77,'ribbon')
        if(i%4===1)stray(p,3.7+j(1.49))
      }
    }
  }
}

// A translucent opening at the centre of the brows becomes denser as
// the curtain travels over the temple. The outside ends curl backwards.
function curtains(c,cut,s){
  const {rand,jitter:j,lock,stray}=c
  const root=cut.part*s
  // Small, uneven groups keep the part transparent at eye level.
  const tips=[8,18,25,39,47,55,62,69]
  for(const [k,x] of tips.entries()){
    const n=[2,4,5,7,9,11,12,15][k]
    const drift=1.8*Math.sin(k*2.39+s)
    const over=k>4
    const u=x/69
    for(let i=0;i<n;i++){
      const f=(i+rand())/n-.5
      const d=f*(k<3?3.5:7.7)
      const z=1-17*u*u
      const end=-2.8+15.4*Math.sin(2.9*u)+drift+j(2.7)+4*f
      const path=[
        [root,79,-51],[root+3*u,103+8*u,-29],
        [root+3*u+d*.2,101+3*u,-12],
        [root+x*.085+d*.5,89,z+7],
        [root+x*.18+d*.81+drift,68,z+14],
        [root+x*.32+d+drift,43,z+18],
        [root+x*.52+d+drift,26+3*u,z+16],
        [root+x*.76+d,end+8,z+10],
        [root+x+d,end-3*u,z+8-7*u*u]
      ]
      if(over)path.push([x+7+d,end-7-4*u,-15-7*u*u],
        [x+11+d,end-21-8*u,-24-11*u*u],
        [x+8+d,end-49,-34-14*u*u])
      const p=mirror(path.map(([x,y,z])=>[x+j(.41),y+j(.68),z+j(.74)]),s)
      lock(p,k<3?.47+j(.12):k<5?.91+j(.22):1.49+j(.34),.037+drift*.04,'fringe')
      if(i%6===0&&k>1)stray(p,2.54)
    }
  }
}


// Progressively turn the brow-length sections into longer wings. Their
// roots reach the part and their ends lie across the ear, over the fall.
function wings(c,cut,s){
  const x=cut.part*s
  const inner=[[x,89,-45],[x+3,107,-21],[x+11,102,-2],[x+19,90,11],
    [x+30,63,17],[x+39,38,18],[x+53,22,11],[x+69,11,-6],
    [x+80,0,-22],[x+82,-19,-36],[x+76,-43,-49]]
  const outer=[[x,84,-55],[x+5,106,-37],[x+30,112,-22],[52,99,-13],
    [71,78,-10],[79,53,-17],[83,35,-36],[83,22,-55],
    [82,13,-76],[78,5,-93],[73,-21,-114]]
  const {lock,rand,jitter:j,stray}=c
  for(let n=0;n<11;n++){
    const bend=Math.sin(1.95*n+s)*2.57
    for(let i=0;i<8;i++){
      const t=(n+(i+rand())/8)/11
      const lift=4*Math.sin(Math.PI*t)
      const path=inner.map(([a,b,d],k)=>{
        const arc=Math.sin(k*.34)
        return [mix(a,outer[k][0],t)+arc*(lift+bend)+j(.66),
          mix(b,outer[k][1],t)+arc*(lift-bend)+j(.81)+13*t*(1-t)*ease((k-5)/3),
          mix(d,outer[k][2],t)+arc*(lift+bend)+j(.78)]
      })
      const p=mirror(path,s)
      lock(p,i%4===0?.84:2.17+j(.42),.04+.04*bend,'ribbon')
      if(i%4===0)lock(p.slice(0,-2).map(([x,y,z])=>[.95*x,y-2,z-4]),3.95,-.1,'lining')
      if(i===3)stray(p,3.6)
    }
  }
}

// A bevel between the sections sent forwards and backwards. Ending these
// above the clavicle keeps the two longer turns free to move with clothing.
function transition(c,cut,s){
  const {rand,jitter:j,bunch,stray}=c
  for(let i=0;i<27;i++){
    const t=(i+rand())/27
    const p=Math.sin(t*14+s*1.4)
    const z=-92-52*t
    const path=[
      [56,67,z-9],[81,42,z-2],[82,5,z+1],[79+3*p,-26,z+1],
      [80+3*p,-54,z+3],[72+3*p,-82,z+2*p],
      [68+p*4,-107,z+6*p],[67+p*3,-127-6*p,z-4+9*p],
      [75+p*3,-139-6*p,z-12+11*p],[92,-136+p*7,z-20]
    ]
    const q=mirror(path,s)
    bunch(q,2.59+j(.5),3,-.009+p*.08,.84,'ribbon')
    if(i%3===0)stray(q,4.9)
  }
}

function flicks(c,s){
  // Fine tendrils catch the light separately from the longer shoulder
  // locks. Two groups taper at the jaw, the last reaches the collar.
  const {rand,jitter:j,lock,stray}=c
  for(let k=0;k<3;k++)for(let i=0;i<9;i++){
    const t=(i+rand())/9-.5
    const wave=Math.sin(k*2.9+s*1.3)
    const x=67+3*k+6*t
    const z=-17-8*k-5*t
    const shift=4*wave+4*t
    const p=[
      [21,89,-27],[45,69,-11],[56,44,-6],[x-4,19,z+4],
      [x+3,0,z],[x+7+shift,-18,z-6],[x+6+shift,-40,z-9],
      [x+1+shift,-62,z-10],[x-5+shift,-78,z-15],
      [x-8+shift,-97,z-19]
    ]
    if(k>0)p.push([x-13+shift,-114,z-20],[x-15+shift,-130,z-14])
    if(k===2)p.push([x-11,-157,z-4],[x+1,-170,z+1],
      [x+17,-171,z],[x+34,-158,z-9],[x+40,-136,z-22])
    const q=mirror(p.map(([x,y,z])=>[x+j(.42),y+j(.71),z+j(.51)]),s)
    lock(q,k===2?1.51+j(.33):.83+j(.21),.07,'ribbon')
    if(i===3)stray(q,2.7)
  }
}

function featherBack(c,s){
  const {rand,jitter:j,bunch,stray}=c
  for(let i=0;i<38;i++){
    const a=1.59*(i+rand())/38
    const x=Math.cos(a),d=Math.sin(a)
    const band=Math.sin(a*13+s*.75)
    const drift=6*band,len=13*band+9*x
    const z=-113-83*d
    const p=mirror([
      [19*x,92,-98],[40*x,105,-107-35*d],
      [65*x,84,-110-62*d],[85*x,45,-110-81*d],
      [85*x+drift*.4,4,z-3],[87*x+drift,-35,z-4],
      [84*x+drift,-67,z-7],[73*x,-96,z-11],
      [76*x-drift,-122,z-20],[81*x-drift,-143+len*.25,z-31],
      [78*x,-159+len*.5,z-43],[85*x+drift,-166+len*.81,z-48],
      [92*x+drift,-148+len,z-52],[93*x+drift,-127+len,z-59]
    ],s)
    bunch(p,4.4+j(.81),4,.02+band*.12,.83,'ribbon')
    if(i%3===1)stray(p,4.25+j(1.42))
  }
}

function innerLayers(c,cut,s){
  const root=cut.part*s
  const arc=[[root,90,-35],[root+1,102,-12],[root+5,90,5],[root+8,70,16],
    [root+15,46,20],[root+24,29,18],[root+39,18,13],[root+58,12,4],
    [root+73,5,-11],[root+82,-16,-29]]
  const next=[[root,87,-50],[root+8,105,-20],[root+20,99,1],[root+28,77,14],
    [root+38,54,16],[root+47,33,14],[root+59,19,6],[root+72,9,-9],
    [root+81,-11,-23],[root+84,-34,-46]]
  c.fan(34,mirror(arc,s),mirror(next,s),1.85,{spread:1.58,curve:1.6,finish:'fringe'})
  for(let n=0;n<4;n++){
    const x=8+6*n+s*2
    const w=2.64*Math.sin(n*2.24+s)
    for(let i=0;i<3;i++){
      const a=x+i*1.29+c.jitter(.51)
      const strand=mirror([[root,86,-27],[root+1,88,3],[root+1.72*n,67,16],
        [root+a*.27+w,46,19],[root+a*.48+w*.62,24,18],
        [root+a*.81,9+w,15],[root+a,2+w+c.jitter(3),12]],s)
      c.lock(strand,.53+c.jitter(.18),.06,'fringe')
    }
  }
}

function lob(c,cut,s){
  fall(c,cut,s,(path,s,back,...shape)=>(back?lobBack:butterfly)(path,s,...shape),[17,12,10])
  hairline(c,s,false,cut)
  curtains(c,cut,s)
  wings(c,cut,s)
  transition(c,cut,s)
  flicks(c,s)
  featherBack(c,s)
  innerLayers(c,cut,s)
}


// Underneath the French bob the perimeter curls in. Short groups on top
// pass across this roll and flick up again, mostly on the far side.
function frenchEnds(path,s,back,t,h,wave,tip){
  const a=t*1.624
  const v=back?Math.cos(a):1
  const d=back?Math.sin(a):0
  const u=back?1:t
  const x=(71+14*u+11*h)*v
  const z=-11-97*u-(75+h*6)*d
  const w=wave*(.87+.27*h)
  const high=-7*d+3*h+tip*.46
  const at=-133+high
  // Seat the upper front pieces underneath the straight fringe and
  // graduate the back from crown into the underturned ends.
  for(const [k,p] of path.entries()){
    const front=(1-u)**2
    p[0]+=front*(k>2?1:-1)
    p[1]-=front*9
    p[2]-=front*8
    if(back&&k===3)p[1]+=5*d
    if(back&&k===4)p[1]+=8*d
    if(back&&k===5)p[2]-=4*d
  }
  path.push(
    [x+w,2,z+w-7*d],
    [x+6*v+w,-27,z-2+1.4*w-6*d],
    [x+9*v+1.37*w,-58,z+1+2*w-3*d],
    [x+6*v+w,-88+high*.25,z+4+1.66*w+4*d],
    [x-3*v+1.4*w,-113+high*.61,z+6+1.18*w+13*d],
    [x-18*v+w,at+5,z+8+w+21*d],
    [x-32*v+w,at+2,z+6+w+33*d],
    [x-(32+10*u)*v+w,at+9,z+3+w+43*d],
    [x-(30+15*u)*v+w,at+23,z-10+w+47*d]
  )
}

function frenchFlicks(c,s){
  const {rand,jitter:j,bunch,stray}=c
  for(let i=0;i<31;i++){
    const t=(i+rand())/31
    const depth=-16-83*t
    const w=Math.sin(17*t+s)
    const shift=5.2*w+6*t-3*s-4
    const z=depth+3.1*w
    const outer=(s>0?31:7)+8*w-6*t
    const x=71+20*Math.sin(1.48*t)+w
    const p=mirror([
      [34,85,z-11],[62,71,z+7],[x-11,49,z+6],[x-2,22,z+5],
      [x+2,-5,z+4],[x+5,-34,z+4*w],
      [x+2,-55,z+5*w],[x-1,-78+shift*.17,z+8*w],
      [x-3,-98+shift*.46,z+7*w],[x,-111+shift*.84,z+2*w],
      [x+.54*outer,-113+shift,z-4+3*w],[x+outer,-104+shift,z-6+6*w],
      [x+outer+4,-91+shift,z-15+6*w],
      [x+outer-6,-76+shift,z-36+6*w]
    ],s)
    bunch(p,3.79+j(.46),4,.06+.06*w,.78,'ribbon')
    if(i%4===1)stray(p,3.7)
  }
}

// The fringe comes from a shallow point on the crown. Keep an unbroken
// underlayer above the brows, then separate it into short, tapered groups.
function frenchFringe(c,cut){
  const {lock,rand,jitter:j,stray}=c
  for(let k=0;k<22;k++){
    const q=Math.sin(2.57*k)
    const bend=3.35*Math.cos(1.71*k)
    for(let i=0;i<10;i++){
      const f=(i+rand())/10-.5
      const u=(k+.5+.91*f)/11-1
      const x=65*u,d=u*u
      const drift=12.6+4.8*q
      const drop=-22-8*d+3.8*q+3*Math.abs(f)+j(3.54)
      const z=17-21*d
      const path=[
        [cut.part,84,-101],[cut.part+x*.18,116-2*d,-76],
        [cut.part+x*.43,125-8*d,-48-4*d],
        [x*.68-7,117-9*d,-23-8*d],
        [x*.84-6+bend*.47,99-9*d,1-14*d],
        [x*.94-5+bend,77-6*d,z-6],
        [x-6+bend*.8,52-6*d,z+1],
        [x-2+bend*.62,30-7*d,z+1],
        [x+drift*.59,-2-8*d,z-2],
        [x+drift+4*u,drop,z-9]
      ]
      const p=path.map(([x,y,z])=>[x+j(.62),y+j(1.28)+q,z+j(.93)+q*.98])
      lock(p,i%4===0?.97+j(.19):2.13+j(.49),.06*q+.029,'fringe')
      if(i%2===1){
        const shade=p.slice(0,-1).map(([x,y,z])=>[x,y-3,z-5])
        lock(shade,4.13+j(.46),-.08,'lining')
      }
      if(i%4===2)stray(p,2.82)
    }
  }
  // Split strands over the two brows. A longer outer row turns back
  // from the forehead at the very tip to keep the fringe close to the eye.
  for(let k=0;k<16;k++){
    const wave=2.95*Math.sin(k*1.63)
    const sweep=6*Math.cos(k*2.47)+8.65
    for(let i=0;i<9;i++){
      const u=(k+.5+((i+rand())/9-.5)*.77)/8-1
      const x=u*58,z=20-19*u*u,tip=-23-6*u*u+wave+j(2.33)
      const p=[[cut.part,105,-75],[x*.42-7,127-9*u*u,-42],
        [x*.66-6,116-9*u*u,-14-11*u*u],
        [x*.91-6+wave,94-7*u*u,z-12],[x-6+wave,66,z-1],
        [x-6+wave,39,z+1],[x+1+wave,15,z],
        [x+sweep*.46,2,z-3],[x+sweep,tip+9,z-7],
        [x+sweep+11,tip,z-12]]
      const path=p.map(([x,y,z])=>[x+j(.54),y+j(.74),z+j(.88)])
      lock(path,i%4===2?.85:1.62+j(.32),.044+wave*.03,'fringe')
      if(i===3)stray(path,2.51)
    }
  }
  for(const s of [-1,1]){
    const x=cut.part*s
    const near=[[x,93,-71],[x+19,118,-55],[36,110,-29],[48,89,-9],
      [54,67,1],[57,42,5],[58,19,1],[62,-3,-6],
      [68,-29,-11],[67,-55,-10],[63,-79,-13],[56,-96,-18],[47,-107,-19]]
    const far=[[x,81,-48],[x+23,109,-34],[47,103,-19],[67,86,-20],
      [78,61,-22],[85,35,-21],[87,14,-22],[90,-7,-18],
      [93,-37,-15],[94,-69,-14],[89,-92,-9],[75,-113,-4],[55,-121,-9]]
    c.fan(63,mirror(near,s),mirror(far,s),3.33,{curve:2.54,spread:1.77,finish:'ribbon'})
  }
}


// A turned-under perimeter hides the ear and the shorter nape hairs.
// The two ends at the jaw stay close to the neck beneath the flicks.
function frenchRoll(c,s){
  const {rand,jitter:j,bunch,stray}=c
  for(let n=0;n<55;n++){
    const a=1.61*(n+rand())/55
    const x=Math.cos(a),d=Math.sin(a),w=Math.sin(15*a+s)
    const z=-87-106*d
    const y=-134+4.1*w+2*x
    const p=mirror([
      [26*x,92,-87-23*d],[53*x,96,-91-56*d],
      [74*x,73,-88-81*d],[88*x,42,z+4*d],
      [91*x+2*w,9,z],[91*x+3*w,-31,z-2],
      [91*x+4*w,-64,z+1],[88*x+3*w,-89,z+6],
      [81*x+3*w,y+17,z+14*d],[68*x+3*w,y+5,z+23*d],
      [53*x+2*w,y+4,z+33*d],[46*x,y+17,z+41*d],
      [47*x,y+35,z+49*d]
    ],s)
    bunch(p,4.66+j(.62),4,-.043+w*.041,.84,'ribbon')
    if(n%5===0)stray(p,4.1)
  }
  for(let n=0;n<31;n++){
    const t=(n+rand())/31
    const y=6*Math.sin(14*t+s)
    const z=-10-58*t
    const x=64+24*t+3*Math.sin(9*t+s*.71)
    const p=mirror([
      [8,84,z-41],[22,115,z-21],[45,106,z-9],
      [56+12*t,85,z+5],[x-3,53,z+7],[x+2,21,z+3],
      [x+3,-7,z],[x+5,-41,z+1],[x+6,-71,z+3],
      [x+2,-92+y*.52,z+5],[x-10,-111+y,z+8],
      [x-25,-121+y,z+10],[x-32,-115+y,z+8],
      [x-36,-102+y,z+2],[x-31,-87+y,z-7]
    ],s)
    bunch(p,3.69+j(.46),4,.03+y*.01,.79,'ribbon')
    if(n%4===1)stray(p,4.6)
  }
}

function french(c,cut){
  cut.part=-5.7
  for(const s of [-1,1]){
    sideburn(c,s,false,36)
    fall(c,cut,s,frenchEnds)
    frenchFlicks(c,s)
    frenchRoll(c,s)
  }
  frenchFringe(c,cut)
  for(const {points,anchor} of c.guides){
    if(anchor)continue
    for(const p of points){
      const arch=bell((p.z+119)/41)*ease((p.y-43)/63)
      p.y+=7*arch
      p.x*=1-.047*bell((p.y-53)/30)
      p.z-=9*ease((-p.y-18)/93)*ease((p.z+97)/48)
    }
  }
}


// The short side sweeps over the helix and finishes behind it. The
// other side descends from the high part into a full, tucked-under C.
function diagonalEnds(path,s,back,t,h,wave,tip){
  const tuck=s<0,w=wave*.85
  if(tuck&&!back){
    const x=73+5*h-5*t
    const z=-106-29*t
    const low=-85+4*t+tip
    const offset=7*h+2*w
    path.splice(2,4,[42-5*t,102+15*t+3*h,-17-82*t],
      [57,86+16*t+4*h,-15-86*t],[71,58+20*t,-25-84*t],
      [79+3*h,37+9*t,-46-64*t])
    path.push([x+4+w,21+4*t,-72-46*t],[x+2+w,10,-93-29*t],
      [x+w,-15,z],[x+offset,-39,z-5],[x+offset,-64,z-8],
      [x-3+w,low+13,z-5],[x-16+w,low,z+3],
      [x-29+w,low+5,z+13],[x-33,low+14,z+22])
    return
  }
  const a=1.625*t,v=back?Math.cos(a):1,d=back?Math.sin(a):0
  const u=back?1:t
  const x=(71+11*u+9*h-(tuck?6:0))*v
  const z=-12-98*u-(79+5*h)*d
  const low=(tuck?-112:-122+11*u)+3*d+tip*.69+5*h
  const front=(1-u)**2
  for(const [i,p] of path.entries()){
    if(!back){
      p[2]-=front*7
      p[1]+=4*front
    }
    if(i===3)p[1]+=d*7
    if(i===4)p[1]+=d*7
  }
  path.push(
    [x+w,4,z-4*d+w],[x+3*v+w,-26,z-3*d+w],
    [x+8*v+w*1.43,-53,z+3+1.62*w],
    [x+6*v+w,low*.68,z+2+2*w+5*d],
    [x-v+w,low*.85,z+8+1.73*w+9*d],
    [x-12*v+w,low*.96,z+10+w+18*d],
    [x-27*v+w,low,z+12+w+27*d],
    [x-39*v+w,low+9,z+10+w+36*d],
    [x-42*v,low+25,z+5+40*d]
  )
}

// Vary curvature by group instead of sampling an even sheet between two
// rails. The short underlayer travels the same route until the last turn.
function sweep(c,a,b,count,thin=false){
  const {lock,jitter:j,rand,stray}=c
  for(let k=0;k<count;k++){
    const crest=j(1.97),bend=j(2.74),shade=j(.09)
    const n=thin?7:10
    for(let i=0;i<n;i++){
      const t=(k+.5+((i+rand())/n-.5)*(thin?.72:1.08))/count
      const p=a.map(([x,y,z],idx)=>{
        const u=idx/(a.length-1),arc=Math.sin(Math.PI*u)
        return [mix(x,b[idx][0],t)+bend*arc+j(.59),
          mix(y,b[idx][1],t)+crest*arc+j(.86),
          mix(z,b[idx][2],t)+.62*bend*arc+j(.72)]
      })
      lock(p,i%4===0?.89+j(.22):(thin?1.48:2.87)+j(.37),shade+.031,'fringe')
      if(!thin&&i%2===0){
        const under=p.slice(0,-1).map(([x,y,z])=>[x*.961,y-2.82,z-3.14])
        lock(under,3.87+j(.55),-.101,'lining')
      }
      if(i===2)stray(p,3.08)
    }
  }
}

// Comb the high part diagonally across the eyebrow. Layers terminate
// progressively farther over the cheekbone before the longest C curl.
function diagonalFringe(c){
  const inner=[[-27,78,-35],[-28,90,-10],[-28,78,9],[-22,60,16],
    [-19,42,18],[-12,29,17],[0,16,16],[16,9,14],
    [34,4,11],[47,4,6],[53,8,1]]
  const brow=[[-27,84,-42],[-26,99,-16],[-21,92,6],[-16,80,16],
    [-9,60,24],[5,39,25],[23,23,22],[40,12,14],
    [56,9,9],[67,8,-2],[72,0,-15]]
  const arch=[[-24,86,-54],[-19,111,-25],[-8,112,-2],[12,100,13],
    [29,78,20],[45,53,18],[60,32,11],[70,14,2],
    [75,-5,-7],[75,-29,-19],[68,-55,-33]]
  const edge=[[-22,91,-69],[-11,116,-43],[16,122,-20],[43,108,-9],
    [61,84,-7],[76,54,-9],[86,26,-14],[91,2,-19],
    [91,-28,-25],[82,-62,-29],[69,-91,-26]]
  sweep(c,inner,brow,6,true)
  sweep(c,brow,arch,14)
  sweep(c,arch,edge,20)
  const wisps=[[-29,82,-36],[-29,83,-6],[-33,72,8],[-41,55,11],
    [-50,40,7],[-61,21,-5],[-66,4,-21],[-68,-18,-30],
    [-64,-43,-30],[-55,-63,-25]]
  const short=[[-28,84,-44],[-32,95,-16],[-41,86,-1],[-48,70,2],
    [-59,49,-6],[-70,29,-21],[-72,12,-38],[-73,3,-59],
    [-71,-10,-77],[-66,-32,-93]]
  const tuck=[[-26,95,-66],[-38,109,-47],[-56,101,-37],[-70,83,-36],
    [-79,61,-47],[-82,41,-63],[-81,24,-82],[-80,9,-101],
    [-74,-14,-116],[-66,-48,-130]]
  sweep(c,wisps,short,6,true)
  sweep(c,short,tuck,13)
}


// Separate surface turns hide the straight ends of the underlayer. The
// longer bank reaches under the jaw, the other curves behind the earlobe.
function chinTurn(c){
  const {rand,jitter:j,bunch,stray}=c
  for(let i=0;i<39;i++){
    const t=(i+rand())/39
    const bend=3*Math.sin(t*14+1)
    const x=68+28*Math.sin(t*1.56)+bend
    const z=-7-92*t
    const y=8*t+1.63*bend
    const p=[
      [10,93,z-36],[39,102,z-14],[x-19,74,z+4],
      [x-7,39,z+4],[x,7,z+2],[x+3,-23,z+3],
      [x+4,-51,z+5+bend],[x+1,-76+y*.32,z+6+bend],
      [x-9,-99+y*.65,z+5],[x-24,-110+y,z+3],
      [x-38,-108+y,z-2],[x-46,-101+y,z-11],
      [x-45,-89+y,z-18],[x-38,-82+y,z-27]
    ]
    bunch(p,3.94+j(.39),4,.072+.043*bend,.72,'ribbon')
    if(i%4===3)stray(p,3.95)
  }
  for(let i=0;i<24;i++){
    const t=(i+rand())/24
    const bend=3.92*Math.sin(t*17.3+1.63)
    const x=74-14*t+1.22*bend
    const y=7*t+1.45*bend
    const z=-107-53*t
    const p=mirror([
      [36,97,z+29],[58,80,z+27],[75,53,z+22],[79,31,z+17],
      [x+2,6,z+2],[x,-21,z],[x-2,-44,z],
      [x-4,-61+y*.63,z+3],[x-10,-76+y,z+8],[x-18,-83+y,z+14],
      [x-28,-80+y,z+20],[x-33,-72+y,z+21]
    ],-1)
    bunch(p,3.65+j(.43),4,.034+.025*bend,.84,'ribbon')
    if(i%4===1)stray(p,3.5)
  }
}

function diagonal(c,cut){
  cut.part=-28
  cut.tuck=-1
  for(const s of [-1,1]){
    sideburn(c,s,false,35)
    hairline(c,s,false,cut)
    fall(c,cut,s,diagonalEnds)
  }
  diagonalFringe(c)
  chinTurn(c)
  for(const {points,anchor} of c.guides){
    if(anchor)continue
    for(const p of points){
      p.y+=4.2*bell((p.z+91)/53)*ease((p.y-37)/68)
      p.z-=6*ease((p.z+41)/60)*ease((p.y-13)/52)
      p.x*=1-.034*bell((p.y-57)/28)
      p.x*=1-.057*ease((-p.y-27)/51)*ease((-p.z-26)/75)
      p.z-=12*ease((-p.y-21)/65)*ease((p.z+93)/55)
    }
  }
}

export function bobs(c,cut,style,base){
  if(style==='bob02')return diagonal(c,cut)
  if(style==='toigo_inverted_bob_with_bangs')return french(c,cut)
  if(style!=='flow_lob')return base()
  cut.part=-2.7
  for(const s of [-1,1]){
    sideburn(c,s,false,38)
    lob(c,cut,s)
  }
}
