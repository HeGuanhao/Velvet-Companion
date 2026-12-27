import {bell,hairline,makeComb,mirror,sideburn} from '../grooms.js'

// Broad S waves follow the parietal ridge. The underside is secured at
// the nape but the outer loops float above the ear before turning back.
function looseBanks(c,s){
  const {rand:r,jitter:j,lock,bunch,stray}=c
  const part=-8*s
  for(let band=0;band<9;band++){
    const crest=Math.sin(band*2.12+s*.4)
    const wobble=Math.cos(band*2.29-s)
    for(let i=0;i<8;i++){
      const f=(band+(i+r())/8)/9
      const angle=f*Math.PI/2
      const u=Math.sin(angle),v=Math.cos(angle)
      const z=-20-105*f
      const rise=crest*2.6+j(1.96)
      const inward=2+wobble*3.8
      const h=113+4*Math.sin(f*3.9)+rise
      const t=27+43*f-11*f*f
      const d=65+69*f
      const p=mirror([
        [part*v,91+2*f,z-17],[part*v+4,h-7,z+2],
        [27+part*.4,h+6,z+15],
        [51+crest*2.8,h-5.6+4*u,z+18],
        [72+rise*.49,h-25.6+3*u,z+13],
        [80+inward-11*u**3,48+33*u+rise,-31-88*f],
        [82-19*u**3+inward,t+rise,-d+5*crest],
        [81-23*u**3+inward,t-2+rise,-d-17],
        [76-24*u**3+inward,t+6+rise,-d-31],
        [71-29*u,14+32*u+rise,-139-43*u],
        [59-31*u,-11+19*u,-168-26*u],
        [24-9*u,-39,-188]
      ],s)
      lock(p.map(([x,y,z])=>[x*.967,y-4,z-3]),4.68+j(.65),-.097,'lining')
      bunch(p,3.13+j(.68),3,.032+crest*.1,.91,'silk')
      if(i%4===2)stray(p,5.5+j(2.4),.13)
    }
  }
}

// The long curtain at the brow fans into a loose comma. The tips run
// around the temple rather than ending in a straight vertical strip.
function temples(c,s){
  const {lock,rand:r,jitter:j,bunch,stray}=c
  const part=-11*s
  for(let row=0;row<7;row++){
    const lift=5.62*Math.sin(row*2.3+s)
    for(let i=0;i<9;i++){
      const f=(row+(i+r())/9)/7,w=f*f
      const q=Math.sin(f*1.48)
      const spread=34*q
      const x=part+14+spread+4.21*Math.sin(row*3.24+s)
      const z=20-42*w
      const root=-28-29*f
      const y=lift+9*f+5*s+j(2.4)
      const path=mirror([
        [part-3,83,root-17],[part,104,root+3],
        [part+10+7*f,117+lift,root+23],
        [x+7,106+lift,z-17],[x+14,87+lift,z+3],
        [x+9,64+lift,z+8],[x+5,46+y,z+9],
        [x+10,29+y,z+5],[x+25,21+y,z-5],
        [x+36,19+y,z-19],[62+14*q,13+y,-22-42*w],
        [75+6*q,18+y,-56-41*w]
      ],s)
      const fine=row===0||i%4===1
      if(!fine&&i%2===0)lock(path.map(([x,y,z])=>[x*.957,y-3,z-6]),3.81,-.072,'lining')
      bunch(path,fine?.72:2.03+j(.55),fine?2:3,.049+lift*.02,.79,'fringe')
      if(i===3||i===8)stray(path,3.89+j(1.2))
    }
  }
  const a=mirror([[part,77,-30],[part,91,4],[20+part,91,21],[28+part,64,26],[25+part,40,21],[33+part,26,16],[48+part,20,8],[58,16,-11],[65,17,-33]],s)
  const b=mirror([[part,90,-42],[29,107,-20],[48,91,-9],[60,73,-11],[67,55,-14],[74,32,-25],[74,16,-35],[76,4,-54],[72,-13,-65]],s)
  c.fan(52,a,b,4.2,{curve:2.5,spread:1.5,tone:-.074,finish:'silk'})
  // Keep the returning curls at the ear so both outer eye corners stay clear.
  for(let row=0;row<5;row++)for(let i=0;i<9;i++){
    const f=(row+(i+r())/9)/5
    const rise=4.45*Math.sin(row*2+s)+j(2.18)
    const y=-20-18*f+rise
    const p=mirror([
      [part+6,95,-51],[32,108,-36],[54,85,-23],[62+5*f,54,-21-24*f],
      [70+6*f,43,-28-28*f],[75+5*f,19,-37-28*f],
      [77+4*f,4,-46-31*f+rise],[79,y*.57,-46-30*f+rise],
      [79+3*f,y+2,-36-29*f+rise],[75,y,-25-29*f+rise],
      [70,y+8,-19-24*f+rise],[64,y+18,-22-24*f],[60,y+27,-26-20*f]
    ],s)
    const fine=row===0||i%4===2
    bunch(p,fine?.69+j(.18):1.45+j(.43),fine?1:2,.041,.8,'fringe')
    if(i===0)stray(p,3.3)
  }
  for(let i=0;i<18;i++){
    const f=(i+r())/18
    const l=f*9
    const p=mirror([[part+4,90,-28],[part+10,112,-12],[part+15+l,110,8],[part+19+l,79,26],
      [part+13+l,52,31],[part+13+l,33,31],[part+21+l,20,26],
      [part+38+l,13+5*s+j(3),20],[part+45+l,17+4*s+j(3),10]],s)
    lock(p,.37+j(.15),.057,'fringe')
  }
}

// Wisps leave the same lifted root as the main curtain. Varying the
// bend and the distance to the brow keeps the opening asymmetric.
function tendrils(c,s){
  const {lock,rand:r,jitter:j,stray}=c
  const part=-7*s
  const a=mirror([[part,91,-35],[part+3,91,-8],[part+2,88,10],
    [part,72,11],[part+3,64,12],[part+9,57,12],[part+18,49,12]],s)
  const b=mirror([[part,91,-29],[part+9,113,-10],[part+24,98,11],
    [part+28,68,19],[part+24,51,21],[part+22,28,18],[part+35,20,11]],s)
  c.fan(36,a,b,2.68,{curve:4.6,spread:1.39,finish:'silk',tone:-.089})
  for(let k=0;k<4;k++)for(let i=0;i<5;i++){
    const f=(k+(i+r())/5)/4
    const x=13*f+1.6*Math.sin(2.6*k+s)+j(.87)
    const y=-12+f*9+j(4)
    const p=mirror([[part+2,98,-22],[part+11,116,-5],[part+15+x,101,13],
      [part+14+x,76,24],[part+6+x,56,34],[part+5+x,37,36],
      [part+9+x,24+y*.5,33],[part+20+x,14+y,23],[part+37+x,14+y,11]],s)
    lock(p,(k===2?.59:.36)+j(.15),.11,'fringe')
    if(i===2)stray(p,2.25)
  }
  for(let k=0;k<6;k++)for(let i=0;i<9;i++){
    const t=(k+(i+r())/9)/6
    const z=-21-82*t
    const x=1.94*Math.sin(k*3.8+2*s)+j(1)
    const h=j(2)+6.1*Math.sin(k*1.68+s)
    const p=mirror([
      [part,102,z-23],[14,122+h*.41,z+3],[42+x,111+h*.73,z+12],
      [62+x,84+h,z+13],[77+x,55+19*t+h,z+7],
      [87+x,37+19*t+h,z-16],[90+x,35+18*t+h,z-43],
      [79-19*t+x,49+8*t+h,z-68],[68-30*t,56+9*t+h,z-84],
      [64-26*t,35+7*t+h,z-94]
    ],s)
    if(i%4===1)stray(p,5.88+j(2))
    if(k<2&&i%2===1)lock(p.map(([x,y,z])=>[x*.967,y-10,z-2]),4.24,-.095,'lining')
    lock(p,1.25+j(.61),.15+j(.092),'fringe')
  }
}

// The part slips under the rearward sweep at the crown. Guide each
// layer around the corner of the head and into the tie in one arc.
function crownBridge(c,s){
  const {lock,rand:r,jitter:j,stray,bunch}=c
  for(let i=0;i<63;i++){
    const t=(i+r())/63,q=t*Math.PI*.51
    const v=Math.cos(q),u=Math.sin(q)
    const h=j(1.21)+1.93*Math.sin(t*27+s)
    const x=8*t
    const p=mirror([
      [-3,94,-91-47*v],[x+10,115+h,-78-50*v],[28+5*u,116+h,-78-64*v],
      [42+17*u,101+h,-95-65*v],[41+32*u,80+h,-116-62*v],
      [32+46*u,62+h,-132-61*v],[22+52*u,41+h,-152-52*v],
      [15+45*u,13+h,-173-35*v],[12+28*u,-13+h,-188-18*v],[12,-44,-202]
    ],s)
    lock(p.map(([x,y,z])=>[x*.968,y-4,z+2]),5.74,-.12,'lining')
    lock(p,3.73+j(.65),.03*h,'silk')
    if(i%7===1)stray(p,4.54+j(2))
    if(i%4===2)bunch(p,2.11,3,.051,.94,'ribbon')
  }
  for(let i=0;i<23;i++){
    const f=(i+r())/23
    const y=10*Math.sin(f*9+s)
    const z=-18-75*f
    const path=mirror([[0,104,z-9],[7+j(5),118,z+6],[26,124+y*.63,z+9],[50,115+y*.58,z+16],
      [70,90+y*.58,z+10],[79,66+y,z-4],[86,53+y,z-23],[86,50+y,z-49]],s)
    stray(path,4.2+j(1.6),.15)
  }
}

function knot(c,s){
  const {lock,rand:r,jitter:j,bunch,stray}=c
  // The free loop is an elliptical fan. A small lean at its base makes
  // the outer layers turn over one another instead of a square end.
  for(let i=0;i<51;i++){
    const f=(i+r())/51,a=f*Math.PI,u=Math.sin(a),v=Math.cos(a)
    const curl=4.1*Math.sin(21*f+s)
    const z=-200-10*v
    const x=s*u
    const y=-47+6*v+6*x
    const end=-88+9*v+3.3*curl+j(7.5)
    const path=[
      [32*x,-15,-168-14*v],[23*x,-25,-184-5*v],
      [19*x,-36+11*v,z],[21*x+5,y+14+9*v,z-11],
      [29*x+curl+11,y+15+13*v,z-22],
      [35*x+curl+5,y+11+17*v,z-36],
      [39*x+curl-6,y+1+21*v,z-43],
      [31*x+curl-11,y-12+19*v,z-39],
      [23*x+curl-12,end+11,z-25],[32*x+curl-4,end,z-10]
    ]
    bunch(path,3.53+j(.79),2,.028+curl*.013,.9,'fringe')
    if(i%2===0)stray(path,7.75+j(1.42))
  }
  for(let k=0;k<6;k++)for(let i=0;i<7;i++){
    const u=(k+(i+r())/7)/6
    const x=29*Math.sin(u*2.7)
    const h=7.29*Math.sin(k*2+s)
    const p=mirror([[x*.64,-24,-164],[x*.72,-36,-194],
      [x,-46+h,-209],[x+9,-58+h,-218],[x+13,-66+h,-226],
      [x+11,-77+h,-232],[x+4,-85+h,-243],[x-3,-85+h,-251]],s)
    lock(p,1.98+j(.55),.024,'fringe')
    if(i%3===1)stray(p,4.8)
  }
  // Shorter strands of the knot lift over the band and tuck under.
  for(let i=0;i<34;i++){
    const f=(i+r())/34
    const x=34*Math.sin(3.17*f)
    const y=6*Math.cos(3.17*f)+j(3)
    const z=8*Math.cos(3.17*f)+j(1.53)
    const p=mirror([[3,-39,-174],[10,-43,-193],[10,-39,-205],
      [x*.7,-33+y,-219+z],[x,-41+y,-233+z],[x+2,-58+y,-237+z],
      [x,-69+y,-231+z],[x*.83,-75+y,-213+z],[x*.6,-68+y,-209]],s)
    lock(p,4+j(.81),-.057,'silk')
    if(i%6===1)stray(p,4.81)
  }
  for(let i=0;i<21;i++){
    const f=i/21
    lock(mirror([[0,-44-12*f,-222],[12,-42-12*f,-222],[19,-43-12*f,-210],
      [19,-47-12*f,-196],[9,-52-12*f,-188],[0,-53-12*f,-186]],s),2.24,-.16,'silk')
  }
}

// The crown already provides the brush-back sweep. Keep the undercoat
// below it so no straight locks cut through the side waves.
function foundation(c,cut,s){
  const {fan}=c
  hairline(c,s,true,cut)
  sideburn(c,s,true,cut.temple,-.55)
  const a=mirror([[0,61,-7],[0,76,-3],[0,92,-18],[0,109,-52],
    [0,114,-96],[0,108,-132],[0,80,-180],[0,45,-196],[0,3,-208]],s)
  const b=mirror([[62,28,-42],[70,35,-34],[75,42,-51],[79,42,-78],
    [79,41,-112],[72,33,-141],[63,14,-160],[46,-2,-178],[33,-21,-188]],s)
  fan(119,a,b,6.55,{curve:21.5,spread:2.11,tone:-.091,finish:'lining'})
  const near=mirror([[56,71,-38],[71,48,-24],[76,29,-37],[78,12,-45],[76,3,-55],[72,-12,-68],[64,-18,-72]],s)
  const far=mirror([[31,103,-69],[72,75,-80],[80,52,-97],[83,36,-124],[80,17,-128],[74,-3,-150],[61,-16,-170]],s)
  fan(84,near,far,4.96,{curve:5.5,spread:1.6,tone:-.088,finish:'silk'})
  const fringe=mirror([[33,93,-28],[53,74,-6],[59,55,-2],[62,30,-6],[69,19,-12],[75,17,-32],[76,13,-54]],s)
  fan(26,fringe,near,3.36,{curve:6.35,spread:2,tone:-.086,finish:'lining'})
}

export function lowTie(c,cut,s){
  foundation(c,cut,s)
  crownBridge(c,s)
  looseBanks(c,s)
  temples(c,s)
  tendrils(c,s)
  knot(c,s)

  // Bridge the back of the raised wave. The top-down view can see
  // between it and the undercoat where they turn in opposite planes.
  const fill=makeComb('tieRidge'+s,true)
  const a=mirror([[38,79,-54],[64,75,-72],[78,68,-91],[82,57,-107],
    [83,49,-126],[78,37,-143],[68,21,-155],[55,3,-170],[37,-18,-186]],s)
  const b=mirror([[53,49,-49],[72,39,-65],[78,27,-88],[82,23,-110],
    [81,18,-128],[74,5,-148],[59,-9,-166],[44,-25,-177],[21,-40,-193]],s)
  fill.fan(37,a,b,5.32,{curve:4.5,spread:1.1,tone:-.083,finish:'lining'})
  c.guides.push(...fill.guides)
}

// Comb over the centre and both sides with a continuous fan. The
// highest bend of each lock follows a sloping arc down to the knot.
function gatherCrown(main){
  const c=makeComb('tieSweep',true)
  const {lock,rand:r,jitter:j,stray}=c
  for(let i=0;i<195;i++){
    const f=(i+r())/195,t=2*f-1
    const theta=t*1.48
    const u=Math.sin(theta),v=Math.cos(theta)
    const a=1-v
    const crest=2.9*Math.sin(t*21+1)+j(.75)
    const arc=-14*t+4.45*Math.cos(9*t-.8)+3.1*Math.sin(17*t)+j(.93)
    const depth=2.3*Math.cos(t*19)+1.16*Math.sin(t*39)+j(.52)
    const curl=.325-.052*t+.038*Math.cos(t*15)
    const bend=theta+curl*v
    const reunion=theta-curl*v*.1
    const p=[
      [12*u-8,87,-84-27*v],
      [24*u-10,107+crest,-92-38*v],
      [42*u-9*v,111-6*a+crest,-104-49*v],
      [59*u+3*v,98+arc*.38-6*a,-108-68*v],
      [73*Math.sin(theta+.15*v),76+arc*.85+2*a,-110-84*Math.cos(theta+.15*v)-depth],
      [81*Math.sin(bend),53+arc,-114-96*Math.cos(bend)-depth],
      [(80-5*a*a)*Math.sin(bend),31+arc*.72,-119-97*Math.cos(bend)-depth],
      [(73-11*a*a)*Math.sin(theta+.16*v),10+arc*.55-4*a,-139-76*Math.cos(theta+.16*v)-depth],
      [58*Math.sin(reunion),-9+arc*.35-6*a,-155-52*Math.cos(reunion)-depth*.71],
      [36*u-8*v,-27+arc*.29,-179-24*v],
      [15*u-4*v,-41,-201],[5*u,-54,-209]
    ]
    lock(p.map(([x,y,z])=>[x*.957,y-4,z+6]),5.2+j(.48),-.105,'lining')
    lock(p,3.02+j(.45),.035+crest*.04,'silk')
    if(i%3===1){
      // Lift the middle of each lock independently, keeping both ends
      // seated in the undercoat even at maximum hair volume.
      const h=5.7*Math.sin(14*t+.3)+2.4*Math.sin(31*t)
      const top=p.map(([x,y,z],k)=>{
        const w=bell((k-5.9)/2.03)
        return [x+3*u*w,y+h*w,z-5*v*w]
      })
      c.bunch(top,2.31,2,.072,.97,'ribbon')
    }
    if(i%4===1)stray(p,4.1+j(1.5))
  }
  // The ear-to-nape section folds over the bottom edge of this fan.
  for(const s of [-1,1])for(let i=0;i<73;i++){
    const t=(i+r())/73,h=t*65-18+4*Math.sin(t*24+s)+j(1.25)
    const w=2.4*Math.cos(17*t+1.4*s)
    const wave=Math.sin(12*t+s)*3.25+j(.84)
    const curl=bell((h-23)/20)
    const p=mirror([[55,49+h*.62,-64],[72,34+h*.72,-83],[77+4*curl,22+h*.83,-100],
      [79+5*curl,6+h*1.12,-120+wave],[77+w+4*curl,-7+h*1.17+wave,-144],
      [70+w,-20+h*1.1+wave,-168-wave],[56+w,-31+h*1.03,-189-wave],
      [39+w,-38+h*.81-wave*.41,-203],[20+w,-41+h*.46,-207],
      [8,-45+h*.26,-203],[3,-49,-202]],s)
    lock(p,2.8+j(.62),.024,'silk')
    if(i%4===2)stray(p,5.1)
    if(i%5===3){
      const wisp=p.map(([x,y,z],k)=>{
        const w=bell((k-5.7)/1.82)
        return [x+4*s*w,y+2*wave*w,z-3*w]
      })
      c.bunch(wisp,1.96,2,.067,1.12,'ribbon')
    }
  }
  main.push(...c.guides)
}

lowTie.rim=(edge,main)=>{
  const c=makeComb('looseNeck',true)
  for(const {points} of main){
    for(const p of points){
      if(p.z<-130&&p.y>-55){
        p.z+=13*bell((p.z+195)/51)*bell((p.y-38)/54)*bell(p.x/67)
        p.x*=1-.09*bell((p.z+155)/23)*bell((p.y+13)/30)
      }
      if(p.z>-134||p.z<-218||p.y>-21)continue
      const seated=bell((p.z+189)/24)*bell((p.y+70)/39)
      p.y+=19*seated
      p.z-=3*seated
    }
  }
  gatherCrown(main)
  // Leave the lowest sections out of the band. Add them to the free
  // layer so the same collar support acts on each loose tip.
  for(const s of [-1,1])for(let i=0;i<69;i++){
    const f=(i+c.rand())/69,bend=Math.sin(f*19+s)
    const x=12+45*f
    const y=-114+27*f+7*bend+c.jitter(6.3)
    const z=-190+66*f
    const p=mirror([
      [29,48,-113-33*f],[56,31,-124-50*(1-f)],
      [x+4+3*bend,-6,z-5],[x+3+2*bend,-35,z-4],
      [x+4,-57,z+2],[x+2+bend*4,y*.8,z+9],
      [x-4+bend*6,y,z-4],[x-8+bend*9,y-9,z-21]
    ],s)
    c.bunch(p,1.99+c.jitter(.58),2,.017,.95,'fringe')
    if(i%5===2)c.stray(p,4.4)
  }
  edge.push(...c.guides)
}
