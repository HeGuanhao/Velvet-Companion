import {mix,mirror,bell} from '../grooms.js'

// A low part opens over the right brow. Curves travel diagonally from
// the part towards the left temple, with the last third almost level.
const centre=[[24,78,-23],[28,85,0],[28,74,14],[25,58,19],[21,39,20],
  [14,25,19],[8,9,16],[-3,-3,14],[-12,-14,11]]
const brow=[[26,80,-34],[27,96,-12],[17,93,11],[8,75,24],[-3,54,29],
  [-17,33,26],[-32,18,20],[-47,7,7],[-67,-6,-21]]
const temple=[[22,83,-55],[16,105,-32],[-4,111,-12],[-25,100,1],[-42,77,10],
  [-57,48,5],[-67,26,-9],[-75,8,-33],[-76,-14,-61]]
const wing=[[18,84,-67],[12,108,-49],[-19,121,-36],[-49,112,-33],[-74,95,-44],
  [-86,76,-63],[-90,54,-84],[-87,35,-108],[-76,18,-125]]
const small=[[24,83,-26],[29,90,-4],[35,83,10],[41,67,14],[49,52,10],
  [57,39,2],[62,22,-9],[67,8,-20],[70,-8,-35]]
const tuck=[[21,88,-71],[32,108,-50],[53,104,-37],[71,85,-30],[81,66,-30],
  [84,50,-43],[81,33,-61],[78,21,-73],[74,3,-84]]

// Graded internal layers support the contour behind the thinner tips.
// The wisps over the brow get fewer short neighbours than the sides.
function sweep(c,a,b,groups,thick){
  const {lock,stray,rand:r,jitter:j}=c
  for(let k=0;k<groups;k++){
    const crest=j(4.8),curl=j(3.6),light=j(.148)
    const count=thick?9:6
    for(let i=0;i<count;i++){
      const h=(i+r())/count-.5
      const u=(k+.5+h*(thick?.84:.71))/groups
      const path=a.map(([x,y,z],l)=>{
        const t=l/8,arc=Math.sin(Math.PI*t),fan=Math.sin(t*4.35)
        const end=2*h*t*t,trace=Math.sin(t*4.8+crest)*1.4
        return [mix(x,b[l][0],u)+arc*curl+j(.51)+end+trace,
          mix(y,b[l][1],u)+fan*crest+end*(1+curl)+j(.89)+trace,
          mix(z,b[l][2],u)+arc*(.1+crest)+j(.81)]
      })
      const fine=i%4===0||!thick&&(i%2===1||k<3)
      const w=fine?(thick?.77:.57)+j(.19):(thick?2.57:1.52)+j(.39)
      lock(path,w,light+j(.034),'fringe')
      c.guides.at(-1).lift=1.037
      if(i%2===0&&thick){
        const lining=path.slice(0,-1).map(([x,y,z])=>[x*.96,y-3,z-4])
        lock(lining,4.38+j(.47),-.14,'lining')
      }
      if(!fine||thick){
        const echo=path.map(([x,y,z])=>[x+j(.82),y+1.72+j(.7),z+j(1.13)])
        lock(echo,thick?1.83:1.26,light*.5,'ribbon')
      }
      if(i===2||i===4)stray(path,2.6+j(1))
    }
  }
}

function diagonalCrown(c,cut,s){
  const {lock,rand:r,jitter:j,stray}=c
  const wide=s<0
  for(let i=0;i<82;i++){
    const t=(i+r())/82,root=s*cut.part*(1-t*.93)
    const z=-28-110*t
    const depth=1-t
    const wave=Math.sin(32*t+s)*2.7+Math.sin(14*t+s)*1.7+j(.8)
    const crest=(wide?124:113)+6*Math.sin(3*t)-10*t*t+wave*.73
    const bend=(wide?56:35)*depth
    const path=mirror([
      [root,84+11*t,z-5],[root+3,99+5*t,z+1],
      [root*.66+(wide?17:31),crest-3,z+4],
      [wide?34:54,crest-4,z+5-bend*.09],
      [(wide?61:70)-6*t*t,crest-20,z-bend*.26],
      [78+(wide?2:5)*depth-11*t*t,77-5*t+wave,z-bend*.55],
      [85+(wide?-3:2)*depth-15*t*t,52+wave,z-bend*.92-10],
      [83-(wide?3:0)*depth-14*t*t,31+j(2),z-bend-25],
      [74-13*t*t,12+j(4)-9*t,z-bend-40]
    ],s)
    lock(path.map(([x,y,z])=>[x*.943,y-4,z-2]),4.78,-.15,'lining')
    lock(path,2.91+j(.62),wave*.025,'silk')
    if(i%3===0)stray(path,3.8+j(1))
  }
}

// The natural roots sit behind the fringe. The two arches meet in a
// shallow point a little to the right of centre.
function browLine(x){
  const d=Math.abs(x-2)
  return 49+6.8*bell((d-26)/15)-6.4*bell(d/7)-14*(d/55)**3
}

function partEdge(c){
  const {lock,rand:r,jitter:j}=c
  for(let i=0;i<51;i++){
    const t=(i+r())/51,x=17+t*29
    const turn=7.1*Math.tanh((x-30)/5)
    const tip=browLine(x)-3.2-10.88*bell((x-29)/4.64)+j(.75)
    const z=17-10*t,fly=i%4===2
    const strand=[[27,80,-3],[x-turn,74,7],[x-turn*.79,65,z],
      [x-turn*.49,tip+10,z+1.8],[x-turn*.24,tip+4,z+1.1],
      [x+j(.44)-1.9,tip-(fly?3.2:0),z-.65]]
    lock(strand,fly?.41:1.32+j(.29),-.04,'fringe')
  }
}

function rootVeil(c){
  const {jitter:j,rand:r,lock}=c
  for(let i=0;i<76;i++){
    const x=-43+96*(i+r())/76,dx=x<29?-1:1
    const z=8-22*(x/59)**2
    const h=browLine(x)+j(.89)
    const line=[[x,h-1,z-4],[x,h,z+1],[x+dx*2,h+8,z+4],
      [x+dx*4,h+21,z+2],[x*.78,87,z-5],[x*.62,89,z-18]]
    lock(line,2.66+j(.58),-.13,'silk')
  }
  c.fan(47,[[28,85,-21],[29,80,0],[29,76,10],[30,63,12],
    [30,58,11],[31,55,9],[34,52,5]],
    [[31,88,-25],[40,86,-2],[51,76,0],[59,61,-8],
      [65,44,-15],[71,27,-25],[72,7,-43]],3.26,{spread:1.07,finish:'silk'})
  c.fan(63,centre.map(([x,y,z])=>[x-7,y+22,z-6]),temple,
    3.93,{curve:4,spread:1.53,finish:'lining',tone:-.17})
}

// Each upper section spans the ridge at a shallower angle. The ends
// gather in front of the ear without protruding into the sideburn.
function combOver(c,s){
  const {lock,rand:r,jitter:j,stray}=c
  const wide=s<0
  for(let i=0;i<82;i++){
    const t=(i+r())/82,depth=-37-93*t
    const f=bell((t-.36)/.65)
    const w=80+6.6*f-4*t*t
    const curl=1.2*Math.sin(t*29+s)
    const path=mirror([[38,97,depth-4],[59,85,depth+12],
      [73,72,depth+10],[w-2,56,depth+6],
      [w,37+curl,depth],[w-.6,23+curl,depth-5],
      [w-6,12+curl,depth-9],[w-12,-13+14*f+j(4),depth-15]],s)
    lock(path,2.18+j(.47),-.046,'temple')
  }

  if(!wide)return
  const n=11
  for(let k=0;k<n;k++){
    const shift=j(2.48),rise=j(3.5)
    const count=11
    for(let i=0;i<count;i++){
      const u=(i+r())/count-.5,t=(k+.5+.78*u)/n
      const lift=3.8*Math.sin(Math.PI*(u+.5))+shift
      const root=-24
      const path=mirror([
        [root,86+15*t,-25-82*t],[root+3,91+18*t,-5-81*t],
        [-11+5*t,88+30*t+lift,15-84*t],
        [6+21*t,73+49*t+lift,24-82*t],
        [27+25*t,54+58*t+lift,28-84*t],
        [44+23*t,36+53*t+lift,19-88*t],
        [60+21*t,21+55*t+lift,2-94*t],
        [71+14*t,12+51*t+rise,-16-99*t],
        [77+8*t,7+43*t+rise,-34-104*t],
        [77-2*t,2+32*t+rise,-49-106*t],
        [74-8*t,-5+21*t+rise,-69-101*t]
      ].map(([x,y,z],idx)=>[x+j(.46)+lift*idx/18,y+j(.8)+2*u,z+j(.81)+lift*.65]),s)
      lock(path,i%4===0?.85:1.91+j(.27),.088+shift*.072,'fringe')
      c.guides.at(-1).lift=1.065
      if(i%6===0)stray(path,3.71)
    }
  }
}

// Offset wisps carry the same direction as the longer fringe. Their
// tips separate at the brow, while their roots shade the part.
function details(c){
  const {lock,stray,rand:r,jitter:j}=c
  c.fan(32,[[25,85,-23],[24,86,0],[27,74,13],[29,63,17],[30,61,13],[31,57,7]],
    [[27,86,-24],[18,89,6],[5,74,18],[-12,55,18],[-22,37,16],[-34,22,15]],
    2.76,{curve:2,spread:.87,finish:'silk',tone:-.12})
  c.fan(34,[[28,82,-9],[26,82,3],[26,68,16],[23,51,20],[14,31,20],[4,17,20],[-9,8,20],[-23,-13,16]],
    [[20,89,-21],[7,87,5],[-3,74,15],[-19,52,22],[-32,38,22],[-45,24,14],[-53,15,4],[-66,2,-10]],
    1.14,{curve:1.6,spread:2.13,finish:'fringe',tone:.086})
  c.fan(47,[[-4,91,-13],[-31,76,7],[-42,55,11],[-50,29,7],
    [-57,16,-8],[-64,4,-19],[-72,-5,-32]],
    [[-43,91,-61],[-64,70,-37],[-72,51,-32],[-79,32,-52],
      [-78,13,-62],[-76,1,-66],[-73,-17,-73]],2.84,{curve:2,spread:1.34,finish:'temple'})
  const wisps=[
    [[24,82,-27],[24,96,3],[19,74,23],[7,53,30],[-4,29,28],[-14,12,22],[-24,-4,12]],
    [[21,87,-17],[17,91,5],[11,76,24],[-7,51,29],[-29,28,27],[-41,12,14],[-57,-3,-10]],
    [[23,96,-27],[12,95,-2],[-4,81,17],[-24,50,26],[-48,22,19],[-62,10,0],[-72,-3,-32]],
    [[18,88,-49],[3,104,-16],[-15,92,15],[-39,61,20],[-56,37,10],[-72,19,-18],[-79,-6,-40]]
  ]
  for(const p of wisps)for(let i=0;i<6;i++){
    const f=(i+r())/8-.5
    const path=p.map(([x,y,z],k)=>[x+j(.52)+f*6,y+j(.69)+f*k,z+j(.86)])
    lock(path,.75+j(.29),.063+j(.04),'fringe')
    c.guides.at(-1).lift=1.093
    if(i===2)stray(path,2.97)
  }
  // Close the front tip of the part without adding a flat black edge.
  c.fan(24,[[26,80,-20],[24,85,2],[25,76,14],[27,64,13],[26,62,10],[20,57,8]],
    [[26,84,-21],[28,87,-7],[31,79,3],[34,68,12],[39,60,8],[43,47,-2]],
    2.4,{curve:1.6,spread:.84,finish:'silk',tone:-.043})
  for(let i=0;i<17;i++){
    const t=(i+r())/26
    const path=centre.map(([x,y,z],k)=>{
      const h=k/8
      return [x+j(.76)-3*t+h*(4.4-8*t),y+j(1.1)+11*h*t,z+j(.62)]
    })
    lock(path,.48+j(.14),.027,'fringe')
  }
}

// Shallow diagonals skim the crown and overlap the panels below.
function ridges(c){
  const {lock,rand:r,jitter:j,stray}=c
  for(let k=0;k<7;k++){
    const v=.8*Math.sin(k*2.3)
    const count=13
    for(let i=0;i<count;i++){
      const f=(i+r())/count-.5,t=(k+.5+.83*f)/7
      const rise=4.4*Math.cos(Math.PI*f)+v
      const line=[
        [24-18*t,88+13*t,-18-82*t],[23-18*t,101+13*t,-9-71*t],
        [11-19*t,105+15*t+rise,6-71*t],
        [-13-19*t,98+26*t+rise,14-74*t],
        [-36-17*t,80+30*t+rise,11-77*t],
        [-53-16*t,65+25*t+rise,0-82*t],
        [-69-12*t,54+20*t+rise,-16-90*t],
        [-80-6*t,41+15*t+rise,-38-86*t],
        [-88+6*t,29+12*t,-54-85*t],
        [-86+10*t,17+8*t,-68-82*t],
        [-78+13*t,7+4*t,-79-82*t]]
      const path=line.map(([x,y,z])=>[x+j(.59)-.51*rise,y+j(.8),z+rise*.53+j(.88)])
      lock(path,i%4===2?.88:1.77+j(.26),.052+v*.16,'fringe')
      c.guides.at(-1).lift=1.069
      if(i%6===1)stray(path,4.3)
    }
  }
}


// The last layer sweeps into the back above the ear.
function templeRoll(c,s){
  const {lock,rand:r,jitter:j}=c
  for(let i=0;i<81;i++){
    const t=(i+r())/81,depth=-43-86*t
    const gate=1-(t-.5)**2*2.8
    const wing=81+10.8*gate+.59*Math.sin(19*t+s)
    const arc=14*gate
    const strand=mirror([
      [49,97,depth+30],[67,86,depth+23],[wing-8,69,depth+arc],
      [wing-1,49,depth+arc*.3],[wing,32,depth-1],
      [wing-3.1,19,depth-4],[wing-5.9,9,depth-4],
      [wing-9.8,-2,depth-1],[wing-15,-10+j(2.6),depth+2]
    ].map(([x,y,z])=>[x+j(.54),y+j(.86),z+j(.76)]),s)
    lock(strand,i%4===0?.8:1.93+j(.22),-.07+.045*Math.sin(t*31),'fringe')
    c.guides.at(-1).lift=1.042
  }
}

function blendEar(c,s){
  const {lock,rand:r,jitter:j}=c
  for(let k=0;k<6;k++){
    const shift=j(2.2)
    for(let i=0;i<9;i++){
      const u=(i+r())/9-.5,t=(k+.5+u)/6
      const wave=shift+j(.63)+2.5*Math.cos(3.14*u)
      const a=46+59*t
      const path=mirror([
        [25,92,-48-39*t],[51,98,-37-46*t],[66,85,-30-64*t],
        [76+wave*.47,68,-31-68*t],[82+wave,50,-a+3],
        [85+wave,36+9*t,-a-3],[82+wave,24+11*t,-a-11],
        [79+wave,14+10*t,-a-20],[75-10*t,5+5*t,-a-30],
        [74-20*t,-4+4*t,-a-46]
      ].map(([x,y,z])=>[x+j(.48),y+j(.92)+wave,z+j(.87)]),s)
      lock(path,i%3===0?.96:2.23+j(.32),.014+wave*.025,'fringe')
      c.guides.at(-1).lift=1.028
    }
  }
}

export function diagonal(c,cut,s,base){
  base.sides(c,cut,s)
  base.undercut(c,cut,s)
  diagonalCrown(c,cut,s)
  if(s<0){
    rootVeil(c)
    sweep(c,centre,brow,9,false)
    sweep(c,brow,temple,9,true)
    sweep(c,temple,wing,8,true)
  }else sweep(c,small,tuck,9,true)
  combOver(c,s)
  if(s>0){
    details(c)
    ridges(c)
    blendEar(c,-1)
    blendEar(c,1)
    templeRoll(c,-1)
    templeRoll(c,1)
    partEdge(c)
    // Cover the recessed temple under the short bank. The tapered ends
    // finish before the sideburn so it still comes to a single point.
    c.fan(43,[[36,71,-3],[47,61,7],[55,42,4],[61,26,-3],[64,13,-11],[66,1,-20]],
      [[57,72,-22],[69,60,-21],[77,42,-31],[80,23,-42],[79,8,-50],[74,-8,-55]],
      1.64,{curve:2.4,spread:1.46,finish:'temple',tone:-.088})
    // Baby hairs leave the part in the same directions as the long sections.
    c.fan(13,[[26,82,0],[25,73,13],[26,60,15],[25,52,13],[22,46,12],[18,41,11]],
      [[25,83,-2],[22,76,13],[19,60,14],[16,47,14],[9,36,15],[4,28,13]],
      .47,{curve:1.38,spread:1.65,finish:'fringe',tone:.017})
    c.fan(9,[[28,82,0],[27,73,13],[28,59,15],[29,55,13],[32,48,11],[35,40,9]],
      [[29,86,-6],[32,77,8],[36,66,13],[39,54,11],[45,43,9],[51,29,7]],
      .47,{curve:1.38,spread:1.77,finish:'fringe',tone:.017})
  }
}

// Seat the front against the hairline, and let the upper side panels
// overlap the top of the short sides. Leave the moving ear anchors alone.
diagonal.rim=(rim,guides)=>{
  for(const lock of rim){
    const blend=bell((lock.points.at(-1).z+94)/31)
    for(const p of lock.points){
      const root=blend*Math.min(1,Math.max(0,(p.y-5)/27))
      p.x-=Math.sign(p.x)*3.5*root
      p.z+=11*root
    }
  }
  for(const {points,anchor,finish} of guides){
    if(anchor)continue
    const nape=finish==='nap'||finish==='fine'||finish==='loose'&&points[0].z < -92
    for(const p of points){
      const x=Math.abs(p.x)
      const front=bell((p.y-46)/57)*Math.max(0,Math.min(1,(p.z+34)/47))
      p.z-=front*(2.3+1.9*Math.tanh(-p.x/22))
      const arch=bell((p.y-44)/19)*Math.max(0,Math.min(1,(p.z-7)/9))
      p.x+=arch*(4.3*bell((p.x-44)/9)-4.2*bell((p.x-20)/9))
      const edge=bell((p.z+81)/49)*bell((p.y-24)/29)
      const over=Math.max(0,x-78)
      p.x-=Math.sign(p.x)*over*.28*edge
      // Maintain a continuous silhouette where the sweep meets the short sides.
      p.x*=1+.027*bell((p.z+93)/55)*bell((p.y-8)/19)
      const back=bell((p.z+136)/49)*bell((p.y-108)/31)
      p.y-=back*Math.max(0,x-26)*.142
      const sweep=bell((p.z+132)/46)*bell((p.y-41)/54)
      p.x*=1-.047*sweep
      if(p.y < -50&&p.z < -90){
        const neck=Math.min(1,(-p.y-50)/63)
        p.z+=4.6*neck*neck*bell((p.z+166)/37)
      }
      if(p.x < -56&&p.z < -70&&finish==='fringe'){
        const fan=bell((p.z+119)/23)*bell((p.y-57)/24)
        p.x+=3.8*fan
        p.y-=4.7*fan
      }
      if(nape){
        // Keep the vertical undercoat behind the diagonal crown.
        const ridge=bell((p.z+112)/25)*bell((p.y-75)/54)
        p.x*=1-.096*ridge
        p.y-=ridge*7
        p.z+=ridge*Math.min(9,(p.y-86)*.31)
      }
    }
  }
}
