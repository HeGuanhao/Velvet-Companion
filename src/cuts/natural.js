import {bell,hairline,mirror,makeComb} from '../grooms.js'

// A short graduated side, rising just ahead of the upper rim. The lower
// ends pass under the movable ear layer, where the taper begins.
function temples(c,s){
  const {rand,jitter:j,bunch,lock,stray}=c
  for(let i=0;i<16;i++){
    const z=-61-17*i/16
    lock(mirror([[68,44,z-7],[76,27,z-1],[76.1,14,z+1],[74,0,z-.4],[72,-16+j(5),z-5]],s),2.34,-.14,'lining')
  }
  for(let i=0;i<34;i++){
    const f=(i+rand())/34
    const x=59+16*Math.sin(f*1.64),y=32-33*f,z=-24-43*f
    const path=mirror([
      [x-11,y+39,z-11],[x-7,y+45,z+1],[x+1,y+33,z+5],
      [x+2,y+16,z+2],[x+1,y-2+j(3),z-5],[x-3,y-8+j(4),z-10]
    ],s)
    lock(path,3.16,-.09,'lining')
    bunch(path,1.79,2,-.06,.61,'temple')
    if(i%4===0)stray(path,2.4)
  }
  for(let row=0;row<2;row++)for(let i=0;i<44;i++){
    const f=(i+rand())/44,z=-33-110*f
    const x=73+6.4*Math.sin(Math.PI*f)
    const lift=12*bell((z+98)/22)+32*bell((z+28)/21)
    const length=lift-6+j(3)+11*row
    const lean=3*Math.sin(f*19+s)+7
    const path=mirror([
      [34,79,z-29],[55,91-6*f+j(3),z-27],
      [70+6*f,75+j(4),z-17],[x+1+2*row,49+j(3),z-lean],
      [x+4+row,29+lift*.4+j(2),z-lean*.3],
      [x+1,length+10,z-5],[x-3,length,z-12+j(2)]
    ],s)
    if(!row)lock(path,4.3+j(.45),-.09,'lining')
    bunch(path,1.92+j(.48),2,.015,.73,'temple')
    if(i%4===0)stray(path,2.16)
  }
}

// The centre drops into a small peak. The two arches fade smoothly
// into the temples, where the first few millimetres are feathered.
function line(x){
  const f=Math.abs(x)
  return 54+4.7*bell((f-29)/17)-3.6*bell((x-1.7)/8)-15*(f/63)**4
}

// A continuous row of roots sits just below the short ends. Keep the
// separation between outside sections without exposing patches of skin.
function baseLayer(c,s){
  const {rand:r,jitter:j,lock}=c
  for(let i=0;i<46;i++){
    const f=(i+r())/46,x=64*f-1.6,u=f*f
    const h=line(x*s),z=3-34*u
    const a=Math.sin(19*f+s)*1.6
    const strand=mirror([
      [x,h-3,z-11],[x,h+1,z-3],[x,h+7,z+3],
      [x+a+2*s,70-12*u,z+6],[x+a,81-17*u,z+7],[x+a*2,93-23*u,z+2],
      [x+a*2,105-24*u,-12-26*u],[x+a,113-28*u,-29-21*u],
      [x,117-29*u,-56],[x,119-31*u,-86],
      [x*.91,117-26*u,-116],[x*.84,104-25*u,-139],
      [x*.76,78-19*u,-161]
    ].map(([x,y,z])=>[x+j(.44),y+j(.72),z+j(.63)]),s)
    lock(strand,3.35+j(.32),-.19,'lining')
    c.guides.at(-1).lift=1.032
  }
}

function roots(c,s,cut){
  const {jitter:j}=c
  const start=c.guides.length
  hairline(c,s,true,cut)
  for(let i=start;i<c.guides.length;i++){
    const points=c.guides[i].points
    const depth=points[1].z
    const drop=points[1].y-line(points[1].x)+j(1.3)
    for(const p of points){
      const w=fade(depth,-44,-7)
      p.y-=drop*w
      p.z+=w*1.8
    }
  }
}

// Each outer lock shares a broad wave with its immediate neighbours.
// Keep the brighter strands just outside the dense sides, breaking up
// the long reflected band over the ear.
function surface(c,s){
  const {rand,jitter:j,bunch,stray}=c
  for(let row=0;row<2;row++)for(let i=0;i<26;i++){
    const f=(i+rand())/26
    const rear=f*96
    const z=-32-rear
    const turn=2.7*Math.sin(f*25+2*s+3*row)
    const height=4*Math.cos(f*24+s)+j(2)
    const x=73+4*Math.sin(3*f)+j(.76)
    const path=mirror([
      [32,80,z-28],[47,87+height,z-24],
      [60,90-8*f+height,z-18+turn],[70+2*row,80+height,z-7],
      [x+4+turn,70+height,z+3],[x+4,50+height+9*row,z+5],
      [x+2,24+height+15*row,z+9+j(5)]
    ],s)
    const first=c.guides.length
    bunch(path,1.26+j(.37),2,.012,.7,'ribbon')
    if(i%3===0)stray(path,2.04)
    for(let k=first;k<c.guides.length;k++)c.guides[k].lift=1.031+.01*row+.007*turn
  }
}

export function natural(c,cut,s,base){
  base.sides(c,cut,s)
  const start=c.guides.length
  base.undercut(c,cut,s)
  for(let i=start;i<c.guides.length;i++){
    const g=c.guides[i]
    for(const p of g.points)p.y-=11*fade(p.y,72,110)
    g.radius*=.68
  }
  temples(c,s)
  roots(c,s,cut)
  surface(c,s)
  baseLayer(c,s)
}

const fade=(x,a,b)=>{
  const t=Math.max(0,Math.min(1,(x-a)/(b-a)))
  return t*t*(3-2*t)
}

// Clip the rear shoulders, then graduate thickness into the short sides.
// Keep the moving ear attachments on their own tracks.
natural.rim=(guides,main)=>{
  for(const g of guides)for(const p of g.points){
    const ease=fade(p.y,4,28)*bell((p.z+95)/28)
    p.x-=Math.sign(p.x)*2.4*ease
    p.z+=7*ease
  }
  for(const {points} of [...main,...guides])for(const p of points){
    const side=fade(Math.abs(p.x),48,74)
    const rear=fade(-p.z,94,156)
    const blend=side*(1-rear)
    const taper=blend*fade(p.y,-13,26)*(1-fade(p.y,47,107))
    const crown=rear*fade(p.y,42,109)
    p.x*=1-.021*taper-.051*crown-.032*side*fade(p.y,24,59)
    p.y-=7*crown+2*fade(p.y,80,122)
    p.y+=2.5*fade(p.y,84,107)*bell(p.x/24)*bell((p.z+105)/37)
    p.z+=10*crown+2*fade(p.y,72,109)*fade(p.z,-65,-8)
  }
  const c=makeComb('short01-crown',true)
  // Fill beneath the short side layer even for a small, forward ear.
  for(const s of [-1,1])for(let i=0;i<36;i++){
    const z=-57-i*1.95
    const x=72.8+3.2*bell((z+96)/25)
    c.lock(mirror([[x-7,53,z-9],[x-1,45,z-6],[x,32,z],
      [x+.4,22,z+2],[x-.9,11,z],[x-3,3+c.jitter(3),z-5]],s),
      2.15+c.jitter(.31),-.09,'lining')
  }
  main.push(...c.guides)
  for(const g of main){
    if(g.anchor)continue
    const end=g.points.at(-1)
    const underneath=g.finish==='nap'||g.finish==='fine'||
      (g.finish==='loose'||g.finish==='lining')&&g.points[0].z< -86
    if(end.z< -102&&g.finish!=='lining')g.radius*=.63
    if(g.finish==='ribbon')g.radius*=.83
    for(const p of g.points){
      const rear=fade(-p.z,106,194)
      p.z+=9.7*rear*bell((p.y-51)/43)
      const cap=fade(p.y,36,90)*fade(-p.z,78,109)
      p.y-=2.7*cap*fade(Math.abs(p.x),12,44)
      // Bury the compact back layer beneath the crest to keep the
      // upper outline continuous from the whorl to the short sides.
      if(underneath){
        const fold=fade(p.y,77,111)*bell((p.z+117)/32)
        p.y-=fold*10.8
        p.x*=1-.16*fold
      }
      p.x*=1-.031*bell((p.y-84)/19)*fade(Math.abs(p.x),53,76)
      p.x*=1+.022*bell((p.y-46)/19)*fade(Math.abs(p.x),54,77)
      p.x*=1-.021*bell((p.y-29)/19)*fade(Math.abs(p.x),50,72)
      p.z-=9.4*fade(p.y,57,89)*fade(p.z,-8,19)
      p.x+=5.6*bell((p.y-79)/19)*fade(p.z,-27,0)*bell(p.x/41)
      p.x*=1-.043*fade(Math.abs(p.x),44,78)*fade(p.y,15,46)*fade(-p.z,52,115)
    }
  }
  const brush=makeComb('short01-whorl',true)
  for(const s of [-1,1]){
    blendWhorl(brush,s)
    blendTaper(brush,s)
  }
  finishTips(brush)
  main.push(...brush.guides)
}

// Overlap the ends of the top sections with graduated, forward-leaning
// points above the ear. Keep them fine enough to read as short hair.
function blendTaper(c,s){
  const {rand:r,lock,jitter:j}=c
  for(let i=0;i<71;i++){
    const t=(i+r())/71,z=-39-t*109
    const angle=2.7*Math.sin(23*t)+j(.71)
    const h=2*Math.cos(16*t+s)+j(1.3)
    const d=8.6*bell((t-.45)/.42)
    const w=72+d
    const arc=mirror([
      [29,76,z-3],[38,84+h,z-4],[50,83+h,z-5],
      [w-18,79+h,z-6+angle],[w-9,67+h,z-5+angle],
      [w-1,56+h,z-3+angle],[w+2,42+h,z-1],
      [w+.3,29+h,z+1],[w-3,16+h,z+1]
    ],s)
    lock(arc,i%6===0?1.6:.88+j(.34),-.07+.02*h,'fringe')
  }
}

// One path per bundle. Vary the span of the fibres along the curve so
// each tip pulls together, with short lighter edges around a solid centre.
function tuft(c,path,width,tone){
  const {jitter:j,rand:r,lock,stray}=c
  const n=path.length-1
  for(let i=0;i<9;i++){
    const u=(i+r())/4.5-1,roll=j(1.42)
    const b=width*u,d=width*(1-u*u)
    const shortening=Math.abs(u)*.82+j(.28)
    const pts=path.map(([x,y,z],k)=>{
      const t=k/n,a=Math.sin(Math.PI*t)
      const [px,py,pz]=path[k?k-1:0]
      const trim=shortening*t*t
      return [x+b*(.44+.6*a-.32*t)+roll*a+(px-x)*trim+j(.39),
        y+d*.42*a+roll*t+(py-y)*trim+j(.48),
        z+d*.39*a+roll*a+(pz-z)*trim+j(.56)]
    })
    const fine=Math.abs(u)>.49
    lock(pts,fine?.54+r()*.43:1+width*.069+j(.21),tone-.1*u*u,'fringe')
    if(i===1||i===6)stray(pts,3.13+j(1.21))
  }
}

// Work from the hairline forward. A small number of longer tapered tips
// break the edge above the temples. The centre stays well above the brows.
function finishTips(c){
  const {jitter:j}=c
  // Tip x, length below the roots, forward projection, lateral sweep.
  const fringe=[
    [-67,4,12,-19],[-63,6,9,-16],[-56,6,12,-22],[-51,9,8,-10],
    [-49,12,6,-16],[-44,5,11,-18],[-41,14,8,-18],[-29,11,12,-18],
    [-24,18,7,-10],[-19,5,14,-10],[-5,-3,11,-12],[-2,-1,17,-7],
    [8,-4,16,15],[15,-6,17,19],[21,-4,12,19],[30,1,17,15],
    [37,2,11,22],[44,6,16,21],[49,4,13,21],[56,12,8,16],
    [61,10,11,19],[67,11,8,13]
  ]
  for(const [x,drop,reach,sweep] of fringe){
    const h=line(x)-3,u=(x/67)**2
    const root=x-sweep,z=reach+4-30*u
    const lift=j(8)
    const path=[
      [root*.9,83-23*u,-19-24*u],
      [root,89-21*u+lift,-4-29*u],
      [root+sweep*.14,88-21*u+lift,z-7],
      [x-.48*sweep,76-21*u+lift,z-3],
      [x-.28*sweep,h+7-.32*drop+lift*.5,z],
      [x,h-drop-6,z+(x<0?-1:4)]
    ]
    tuft(c,path,4.2+j(1.3),.04+j(.13))
  }
  // Stagger the layers. The shorter sections pass between adjacent
  // bundles. Progressively flatter angles lead into the rear whorl.
  for(let row=0;row<6;row++)for(let k=0;k<24;k++){
    const f=(k+.5+j(.43))/12-1
    const x=63*f,u=f*f
    const lean=8*Math.sin(1.72*k+row*4.5)+.4+7*f
    const arc=j(3.9)
    const z=-6-20*row-15*u+j(6.5)
    const lift=j(5)+7.6
    const y=99-27*u+11.8*row-1.84*row*row+lift
    const rise=j(6)-[20,8,3,2,2,3][row]
    const path=[
      [x*.8,y-24,z-40],
      [x-.34*lean,y-12,z-26],
      [x-.12*lean+arc*.46,y-4,z-16],
      [x+.3*lean+arc,y,z-2],
      [x+.64*lean+arc*.5,y+rise*.43,z+10],
      [x+lean,y+rise,z+18+j(4)]
    ]
    tuft(c,path,3.6+j(1.31),.09+j(.17))
  }
  for(const s of [-1,1])for(let i=0;i<31;i++){
    const f=(i+c.rand())/31,z=-44-f*92
    const h=65+j(10)+4*Math.sin(26*f)
    const d=8*Math.sin(2.7*i+s)+j(3)
    const path=mirror([
      [42,h,z-20],[52,h+10,z-13],[61,h+14,z-6],
      [70,h+12,z+4],[76,h+3+d*.4,z+14],
      [79+j(6),h-8+d,z+28+j(7)]
    ],s)
    tuft(c,path,3.23+j(.94),.018+j(.145))
  }
  // Small split points catch the light independently of the parent tuft.
  for(let i=0;i<92;i++){
    const f=c.rand()*2-1,u=f*f
    const x=61*f,z=-23-c.rand()*111
    const crown=bell((z+72)/72)
    const y=102+22*crown-25*u+j(4)
    const dx=j(11)+5*f,dz=18+j(9)
    const path=[
      [x-dx*.49,y-18,z-30],[x-dx*.31,y-6,z-13],
      [x,y+2,z],[x+dx*.52,y+4+j(2),z+dz*.49],
      [x+dx,y+4+j(5),z+dz]
    ]
    c.bunch(path,1.12+j(.23),4,.13,.97,'fringe')
    c.stray(path,2.6)
  }
  // Thread short forward details through the darker panel above each ear.
  for(const s of [-1,1])for(let i=0;i<88;i++){
    const f=(i+c.rand())/88,z=-58-94*f
    const y=43+j(20)+6*Math.cos(29*f+s)
    const x=74+5.7*bell((z+100)/39)
    const d=j(8)
    const path=mirror([
      [x-24,y+12,z-15],[x-15,y+16,z-11],[x-7,y+15,z-4],
      [x-1,y+8,z+6],[x+1,y,z+12+d*.37],[x-2,y-15+j(4),z+18+d]
    ],s)
    c.bunch(path,1.29+j(.19),3,.045,.82,'fringe')
  }
  // Bridge the crown and the front corners with bundles that spill
  // down and forward. The tips end within the tapered temple.
  for(const s of [-1,1])for(let i=0;i<17;i++){
    const f=(i+c.rand())/17,z=-20-44*f
    const x=56+17*f
    const h=j(5)
    const path=mirror([
      [x-25,82+h,z-26],[x-12,91+h,z-15],
      [x-3,87+h,z-6],[x+4,76+h,z+3],
      [x+5,60+h,z+11],[x+2,47+h+j(8),z+18+j(6)]
    ],s)
    tuft(c,path,2.84+j(.83),-.06+j(.112))
  }
  // Embed the roots behind the stepped front to keep fine separations
  // at low volume without introducing bare spots between the clumps.
  for(let i=0;i<45;i++){
    const t=(i+c.rand())/22.5-1,x=60*t,u=t*t
    const h=line(x),z=8-32*u
    c.lock([[x*.85,83-19*u,z-22],[x*.9,93-22*u,z-13],
      [x*.96,86-18*u,z-4],[x,73-13*u,z+1],
      [x+j(1),h+6,z],[x+j(2),h,z-5]],2.84+j(.28),-.15,'lining')
  }
}

function blendWhorl(c,s){
  const {lock,rand:r,jitter:j,stray}=c
  for(let k=0;k<13;k++){
    const wave=Math.sin(2.6*k+s)
    const arc=2.3*wave
    for(let i=0;i<7;i++){
      const v=(i+r())/7-.5,t=(k+.5+v)/13,x=68*t-2
      const u=t*t,tilt=(4+2*s+2.7*wave)*(1-.88*u)
      const loft=.71*arc+1.13*Math.cos(3*v)+j(.58)+2.4*bell((t-.57)/.29)
      const path=mirror([
        [x*.82,89-39*u,-12-37*t],
        [x*.93,108-42*u,-33-38*t],
        [x+tilt*.57,115-40*u+loft,-54-35*t],
        [x+.4*tilt,117-37*u+loft,-87-25*t],
        [x,116.5-36*u+loft,-119-17*t],
        [x,112-36*u+loft,-154+3*t],
        [x*.97,95-31*u,-181+18*t],
        [x*.9,72-22*u,-196+21*t],
        [x*.84,44-20*u,-202+30*t]
      ].map(([a,b,d])=>[a+j(.45),b+j(.53),d+j(.83)]),s)
      lock(path,i%3===0?.82:2.34+j(.39),.01+wave*.06,'ribbon')
      if(i%3===0)lock(path.map(([x,y,z])=>[x*.96,y-3,z+2]),3.31,-.14,'lining')
      if(i===3||i===5)stray(path,2.9)
    }
  }
}
