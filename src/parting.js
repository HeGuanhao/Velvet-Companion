import {makeComb,bell} from './grooms.js'
import {shapeHairline} from './cuts/temples.js'

const smooth=x=>x*x*(3-2*x)
const rise=(x,a,b)=>smooth(Math.min(1,Math.max(0,(x-a)/(b-a))))

// Start a few centimetres inside the thicker canopy and bring the split
// down with the main curl. The return ends inside the neighbouring lock.
function softenPart(c,fringe){
  const {fan,lock,jitter:j,rand}=c
  if(fringe==='wavy'||fringe==='high'){
    const high=fringe==='high'
    const part=high?-7:5
    for(const s of [-1,1]){
      const x=part-.37*s
      const a=[
        [x,92,-25],[x+s,84,-3],[x+s*1.5,72,12],
        [x+s*1.9,59,high?16:21],[x+s*4,51,high?18:23],
        [x+s*9,43,high?19:25],[x+s*15,33+3*s,high?15:23],
        [x+s*17,23+4*s,high?9:19]
      ]
      const b=[
        [x,95,-29],[x+s*7,95,-4],[x+s*14,84,15],
        [x+s*18,72,21],[x+s*23,54,24],[x+s*26,42,25],
        [x+s*23,26,21],[x+s*20,19,17]
      ]
      if(high)for(const p of b)p[2]*=.71
      if(fringe==='wavy'){
        for(const [k,p] of a.entries()){
          const turn=rise(k,2,6)
          p[0]-=s*turn*(s<0?6.4:3.2)
          p[1]-=turn*(s<0?8:2)
          p[2]-=turn*5.6
        }
        for(const [k,p] of b.entries()){
          p[0]-=s*rise(k,3,6)*2.7
          p[2]-=rise(k,3,6)*5.4
        }
      }
      fan(22,a,b,1.87,{curve:.52,spread:1.08,finish:'temple',tone:-.062})
      for(let n=0;n<5;n++){
        const t=rand()
        const q=a.map(([x,y,z],k)=>[x+j(.42)-s*t*4.2*bell((k-5)*.51),y-t*k*.84+j(.79),z+1.1+j(.64)])
        lock(q,.48+rand()*.46,-.034,'temple')
      }
    }
  }
}

// Follow the existing crown instead of drawing an independent cap.
// The flyaways start and end within each lock. Only their middle lifts
// above the surface and the neighbouring fibres separate at the bend.
function crownWisps(c,guides){
  const {lock,rand:r,jitter:j}=c
  for(const {points,finish} of guides){
    if(finish!=='silk'||points.length!==6||points[2].y<113||Math.abs(points[0].x)>15)continue
    const lift=2.6+7.1*r()**2,drift=j(16)
    const sign=Math.sign(points[2].x)
    const n=r()<.26?4:1
    for(let i=0;i<n;i++){
      const sway=j(1.32),reach=lift+j(1.57)
      const arc=points.map(({x,y,z},k)=>{
        const t=k/(points.length-1)
        const weight=Math.sin(Math.PI*t)
        return [x+weight*(sign*reach*.42+sway)+j(.4),
          y-2.4+weight*(reach+2.1)+j(.65),z+weight*(drift*t+sway)+j(.56)]
      })
      lock(arc,.51,.08,'loose')
    }
  }
}

// The long corner of the fringe turns behind a shorter, fitted layer
// over the temple. Its lower edge runs into the sideburn, with the
// last few fibres attached to the same moving ear landmark.
function templeSweep(c,s){
  const {rand:r,jitter:j,lock}=c
  for(let i=0;i<48;i++){
    const t=(i+r())/48
    const z=-14-59*t
    const x=55.4+18.3*(1-(1-t)**2)
    const hollow=rise(t,0,.31)*(1-rise(t,.53,.87))
    const y=16-16*t-24*t**4-10.7*hollow+1.22*Math.sin(t*14+s)+j(2.7)
    const wave=Math.sin(t*14+s)*1.8
    const path=[
      [42+17*t,80,-29-47*t],[56+15*t,65,z+1],
      [x+4,48,z+11+wave],[x+3.4,34,z+10+wave],
      [x+2.3,26-18*t-hollow*3,z+6],[x+1.4,y+8,z+3.5],[x-.54,y,z]
    ]
    for(let n=0;n<2;n++){
      const fine=n===1,depth=j(1.74)
      const strand=path.map(([a,b,d],k)=>{
        const f=k/6
        return [s*(a+j(.63)+f*.5),b+j(1.27)-(fine?7.8:0)*f*f,d+depth+j(.68)]
      })
      lock(strand,fine?.74:1.18+.73*t+j(.27),-.08,fine?'fringe':'temple')
      if(t>.67)c.guides.at(-1).anchor=s>0?2:1
    }
  }
}

// The outer layer curves forward over the hollow at the temple.
function turnCurtain(c,s,inset=0){
  const {rand:r,jitter:j,lock}=c
  for(let k=0;k<6;k++){
    const z=-74+9.4*k
    const width=91-14*(k/5)**2-inset*(1-(k/5)**2)
    const height=-10+1.61*k+2*Math.sin(k*2+s)
    for(let i=0;i<11;i++){
      const f=(i+r())/11-.5
      const d=z+11*f
      const x=width+j(.82)-2*f
      const y=height+5*Math.abs(f)+j(2.2)
      const p=[[34,102,d-18],[63,82,d-7],
        [x-3,60,d-5],[x,41,d-5],[x-1.7,27,d-4],
        [x-6,14,d+1],[x-12,y+6,d+11],[x-17,y,d+22]]
      const fine=i%3===1
      const path=p.map(([a,b,w],l)=>[s*(a+j(.7)),b+j(1)-(fine?3.8:0)*(l/7)**3,w+j(.92)])
      lock(path,fine?.73:1.66+j(.34),.022,fine?'fringe':'temple')
    }
  }
}

// A short off-centre part opens at the roots. Sparse curved tips
// from both sides meet over the brow without a solid curtain beneath.
function airyFringe(c,part){
  const {lock,rand:r,jitter:j,stray}=c
  // The short underneath layer stops well above the brows. A slight
  // diagonal sweep breaks up the openings between the longer strands.
  for(let i=0;i<82;i++){
    const u=(i+r())/82
    const bend=-53+109*u
    const side=Math.sign(bend-part)
    const root=part+side*3+(bend-part)*.13
    const skew=2.36*Math.sin(u*21+1.2)
    const drop=5+7.2*Math.sin(u*28)+j(5.1)
    const z=18-bend*bend*.0044+j(1.45)
    const q=[[part,84,-22],[root,85,-3],[root*.45+bend*.55,65,z-5],
      [bend*.9+skew,50,z],[bend+skew*.42,37,z+1.4],
      [bend+.5*skew+(bend<part?3:-2),drop+14,z],[bend*.82+4,drop,z-4.1]]
    lock(q,1.26+j(.35),-.04,'fringe')
  }
  // Outermost point, tip, length, width and strand count by section.
  const locks=[[-55,-44,-9,13,12],[-44,-30,-5,14,10],[-32,-18,-14,13,9],
    [-21,-5,-7,12,8],[-12,1,-15,11,7],[-1,8,-9,9,7],[13,10,-10,5,4],
    [22,14,-11,10,7],[34,21,-5,12,7],[43,32,-13,13,10],[56,42,-6,14,11]]
  for(const [k,[bend,end,tip,width,n]] of locks.entries()){
    const s=Math.sign(bend-part),outer=(bend/55)**2
    const crest=2.8*Math.sin(k*2.28)
    for(let i=0;i<n;i++){
      const h=(i+r())/n-.5,dx=width*h+j(.86)
      const x=bend+dx
      const root=part+s*(1.4+6*outer)+dx*.34
      const z=24-16*outer+crest+j(1.12)
      // Extend the outer wisps over the brow. Keep their roots and the
      // shorter underlayer at the same height, with a little extra
      // length towards the gap between the eyebrows.
      const reach=6.4-2.3*outer+1.34*Math.cos(k*2.71)
      const y=tip-1.1+Math.abs(h)*11+j(4.5)-reach
      const path=[[part+s*1.2,86,-42-16*outer],[root,102+4*outer,-20],
        [root*.8+x*.2,101+crest,-1-9*outer],
        [root*.43+x*.57,79+crest,z-10],[.08*root+.92*x,57,z-.7],
        [x,40,z+2.4],[x*.69+end*.31,23-reach*.22,z+.6],
        [x*.34+end*.66+dx*.4,11-reach*.55,z-5.2],[end+dx*.66,y,z-10.4]]
      lock(path,i%4===1?1.17:.62+r()*.28,.046*Math.cos(k),'fringe')
      if(i%3===0)stray(path,2.22)
      if(i%3===1)lock(path.map(([a,b,d],l)=>[a+2.2*h+j(.92),b+j(1.3)-2*(l/8)**3,d+j(1.73)]),
        .57+j(.15),.042,'fringe')
    }
  }
  // Keep the natural hairline close to the forehead. These short,
  // recessed roots never reach the wispy layer over the eyebrows.
  for(let i=0;i<79;i++){
    const u=2*(i+r())/79-1
    const x=56*u
    const z=8-18*u*u
    const hairline=43.5+4.4*bell((Math.abs(u)-.5)/.23)-7*u**4+j(3.7)
    const d=(part-x)*.17
    lock([[x+d*2,84,-18],[x+d,75,z-4],[x,64,z+1.5],
      [x-d*.3,55,z+2.6],[x+j(1.6),hairline,z-1]],1.53+j(.39),-.13,'temple')
  }
}

// Comb the face-framing sections out of the same part as the crown.
// The inner few pass the brow tail, the outer ones tuck into the temple.
function cropCorners(c,part){
  const {lock,rand:r,jitter:j,stray}=c
  for(const s of [-1,1])for(let k=0;k<7;k++){
    const phase=Math.sin(2.27*k+s)
    for(let i=0;i<9;i++){
      const f=(k+(i+r())/9)/7
      const edge=51+34*f+1.21*phase
      const dx=edge-part*s
      const z=17-18*f-25*f*f+1.14*phase+j(.92)
      const high=99+9*f+1.35*phase+j(1.12)
      const tip=-4-8*f+3*phase+j(3.2)
      const root=part*s+1.45+f*2.4+j(.84)
      const p=[[root,88,-33-23*f],[root+dx*.13,high,-14-24*f],
        [root+dx*.31,high+1.4,5-29*f],[root+dx*.57,high-9,14-36*f],
        [root+dx*.805,high-24,18-43*f],[edge-2.4,56,z+1.2],
        [edge,37,z+1.5],[edge-2.4,22,z+3*f],
        [edge-6.8,10,z-4+12*f],[edge-11-1.7*f,tip,z-9+21*f]]
      const line=p.map(([x,y,d])=>[s*(x+j(.51)),y+j(.68),d+j(.72)])
      lock(line,i%3===1?.79:1.69+j(.37),phase*.044,'fringe')
      if(i%5===0)stray(line,2.48)
      if(i%2)lock(line.slice(0,8).map(([x,y,z],l)=>{
        const w=Math.sin(Math.PI*l/8)
        return [x-s*w*3.2,y-w*2.4,z-w*(3.5+4.3*f)]
      }),2.12,-.1,'ribbon')
    }
  }
  for(const s of [-1,1])for(let i=0;i<44;i++){
    const u=(i+r())/44
    const bend=(51-part*s)*u+9
    const w=part*s
    const x=w+bend
    const z=22-.0052*x*x+j(1.11)
    const arc=[[w+s*.77,89,-28],[w+bend*.11,102,-11],
      [w+bend*.28,100+j(1.36),5-4*u],[w+bend*.53,88+j(1.18),z-6],
      [w+bend*.8,72,z+1],[x,54,z+3],[x-1.4,35+j(4),z+.5],
      [x-6.3,20+j(5),z-3]]
    lock(arc.map(([a,y,d])=>[s*a,y,d]),1.87+j(.37),.014,'fringe')
  }
}

export function shapePart(style,male,cut,guides,edge){
  if(cut.bangs)return
  const {part,fringe}=cut
  if(male&&cut.hairline)return shapeHairline(guides,edge,cut.hairline,fringe)
  const drop=male?({wavy:10,centre:6,sidePart:4,tie:3})[fringe]
    :cut.up==='bun'?9.7:cut.up==='high'?8:cut.up==='half'?7.5:Math.abs(part)>25?8.7:6.5
  if(!drop)return
  const comb=makeComb('front-'+style,male)
  // Lower only roots looking out onto the forehead. Keep the same lift
  // over the crown. Leave the cheeks and the ends of the bangs alone.
  for(const {points} of guides)for(const p of points){
    if(p.z< -54||p.y<20||p.y>116)continue
    const along=rise(p.z,-54,-1)*(1-rise(Math.abs(p.x),42,68))
    const crown=rise(p.y,20,61)*(1-rise(p.y,78,116))
    const focus=bell((p.x-part*.8)/32)
    const shift=along*crown*drop*(.46+.54*focus)
    p.y-=shift
    p.z+=shift*.29
  }
  softenPart(comb,fringe||cut.up)
  if(fringe==='wavy'){
    // Let the side fringe shade the hollow between the brow tail and
    // the sideburn. The part, eyes and ear anchors stay where they are.
    for(const {points} of guides){
      const tip=points.at(-1)
      if(Math.abs(tip.x)<60||tip.z< -59||tip.z> -9||tip.y>25)continue
      const influence=bell((tip.z+27)/19)
      for(const p of points){
        const t=(1-rise(p.y,6,49))*influence
        p.y-=t*7.6
        p.z-=t*2.7
      }
    }
    crownWisps(comb,guides)
    for(const s of [-1,1])templeSweep(comb,s)
    for(const s of [-1,1])turnCurtain(comb,s,3.1)
  }else if(fringe==='sidePart'){
    crownWisps(comb,guides)
    for(const s of [-1,1])turnCurtain(comb,s,4)
  }else if(fringe==='centre'){
    crownWisps(comb,guides)
    // Carry the same inward turn through all layers, including fine
    // outer hairs. Leave the fitted sideburn and the ear itself in place.
    for(const {points,anchor} of [...guides,...comb.guides]){
      if(anchor)continue
      for(const p of points){
        // Ease a shallow groove into the part where the fringe changes direction.
        if(cut.airy){
          const groove=rise(p.z,-144,-103)*(1-rise(p.z,-8,12))
            *bell((p.x-part*(1-.82*Math.max(0,(-p.z-28)/111)))/7)*rise(p.y,87,115)
          p.y-=groove*5
          const corner=rise(Math.abs(p.x-part),3,24)*(1-rise(Math.abs(p.x),53,74))
            *rise(p.z,-39,-4)*rise(p.y,61,86)*(1-rise(p.y,109,126))
          p.z-=corner*4.2
          p.y-=corner*2.1
        }
        // Seat the older, downward-facing guides just inside the curved layer.
        const overEar=rise(p.z,-151,-117)*(1-rise(p.z,-84,-52))
          *rise(p.y,-7,19)*(1-rise(p.y,70,104))*rise(Math.abs(p.x),70,84)
        p.x*=1-.067*overEar
        const x=Math.abs(p.x),side=rise(x,50,75)
        const temple=rise(p.z,-100,-66)*(1-rise(p.z,-21,9))
        if(!temple||!side)continue
        const bend=1-rise(p.y,-13,39)
        const fullness=bell((p.y-40)/35)*bell((p.z+62)/34)
        const swell=7.6*fullness*rise(x,68,85)
        const outer=74+20*(1-bend)
        const excess=x+swell-outer
        const tuck=.5*(excess+Math.sqrt(excess*excess+8))
        p.x+=Math.sign(p.x)*side*(swell-tuck*temple)
        p.z+=side*temple*(23*bend*bend-3.7*fullness)
        p.y-=side*temple*4*bend
      }
    }
    for(const s of [-1,1])turnCurtain(comb,s)
    if(cut.airy){
      airyFringe(comb,part)
      cropCorners(comb,part)
    }else {
      // A few loose fibres follow the C curves into the opening. Each
      // falls on its own side of the part and turns before the brow.
      for(const [s,x,y] of [[-1,8.7,-7],[-1,10.4,1],[1,6.5,-8],[1,10,-2]]){
        comb.lock([[0,93,-19],[0,81,4],[s,69,12],
          [s*x*.6,55,16],[s*x*.96,40,18],[s*x,25,18],
          [s*x*.84,11,17],[s*x*.51,y,14]],.29,.018,'loose')
      }
    }
  }
  edge.push(...comb.guides)
}
