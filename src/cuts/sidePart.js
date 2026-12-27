import {bell,mirror,mix} from '../grooms.js'

// Both banks start on the same low, receding part. The long side is
// lifted at the root then falls across the brow. The smaller bank rolls
// over the temple with a single separated wisp inside the open corner.
function banks(c,cut,s){
  const {rand:r,jitter:j,lock,stray}=c
  const wide=s<0
  const n=wide?76:61
  for(let i=0;i<n;i++){
    const f=(i+r())/n,turn=f*f
    const z=-26-113*f
    const part=s*cut.part*(1-.79*f)
    const crest=(wide?128:123)+(wide?6:3)*Math.sin(3*f)-(wide?14:10)*turn
    const swell=(wide?1:.52)*(1.7*Math.sin(23*f+1.2*s)+1.2*Math.sin(48*f))+j(.75)
    const v=crest+swell
    const d=8-25*turn
    const path=mirror([
      [part+s*2,85+12*f,z-7],[part+1,100+5*f,z-4],
      [part+(wide?12:8),v-6,z+3],
      [part*.55+(wide?22:36),v+1,z+d],
      [(wide?44:62)-3*turn,v-12,z+d+1],
      [(wide?69:75)-5*turn,85-7*turn+swell,z+d-2],
      [83+4*Math.sin(f*3)-11*turn,55+swell,z-8],
      [84-15*turn,31+swell-6*f,z-16],
      [78-16*turn,9+j(4)-6*f,z-13]
    ],s)
    // Recess the supporting hair so the reflected light follows individual bundles.
    lock(path.map(([x,y,z])=>[x*.958,y-5,z-3]),4.63+j(.5),-.154,'lining')
    lock(path,2.97+j(.67),swell*.027,'silk')
    if(i%4===1)stray(path,3.4+j(1.7))
  }
}

// Both fans leave the part tangentially. The long bank moves across
// the forehead before turning down and in at the eyebrow. The shorter
// bank opens over the temple and rolls back just above the sideburn.
function fall(c,cut,s){
  const {rand:r,jitter:j,lock,stray}=c
  const wide=s<0
  // The lowest exposed roots rise from a shared point on the face.
  // Only the upper layers follow the off-centre part.
  const first=[
    [-1,41,4],[.6,47,10],[5,52,13],[12,56,17],
    [20,57,20],[29,53,21],[35,45,21],[39,35,20],
    [40,24,18],[39,16,16],[36,10,13]
  ].map(([x,y,z])=>[s*x-1.19,y+(s>0?1.38:0),z])
  const arc=wide?[
    [18,77,-11],[15,84,5],[5,84,18],[-11,82,29],
    [-27,75,32],[-38,65,33],[-43,52,30],[-43,36,28],
    [-39,22,25],[-32,9,18],[-21,1,13]
  ]:[
    [20,77,-11],[21,85,3],[29,84,13],[38,80,19],
    [48,71,20],[56,60,17],[61,47,12],[62,34,7],
    [60,20,4],[56,9,2],[51,1,0]
  ]
  const last=wide?[
    [24,95,-57],[18,108,-46],[2,119,-34],[-21,121,-29],
    [-47,112,-26],[-68,95,-25],[-83,73,-24],[-89,52,-26],
    [-88,30,-32],[-81,12,-42],[-73,-4,-54]
  ]:[
    [23,89,-48],[22,102,-40],[28,115,-32],[43,118,-32],
    [62,107,-31],[78,87,-29],[86,67,-33],[90,42,-35],
    [89,27,-40],[82,11,-48],[74,-8,-58]
  ]
  const n=wide?16:12
  for(let k=0;k<n;k++){
    const wave=Math.sin(k*2.42+s),phase=Math.cos(k*1.92+s)
    const size=k===0?6:10
    for(let i=0;i<size;i++){
      const t=(i+r())/size-.5
      const g=(k+.52+t*.91)/n
      const low=g<.36
      const f=low?g/.36:(g-.36)/.64
      const bow=Math.sin(Math.PI*g)
      const drift=1.15*wave+t
      const lift=phase*1.67+j(.65)
      const end=(wide?15:15.4)*bow+wave*3.8+j(2.6)+(!wide?4.6*bell((g-.74)/.21):0)
      const p=(low?first:arc).map(([a,b,d],m)=>{
        const u=m/10
        const [x,y,z]=(low?arc:last)[m]
        const curve=Math.sin(u*Math.PI)
        const tip=Math.max(0,(u-.45)/.55)**2
        const offset=wide?-24*bell((g-.196)/.182):5*bell(g/.19)
        // Sweep the temple section back over the ear. Keep the short
        // turns at the centre of the forehead outside the S bend.
        const sweep=bell((g-.746)/.204)*(wide?1:.41)
        const curveZ=[0,0,1,0,-3,-6,-8,-2,-4,-15,-28][m]
        const wrap=[0,0,0,0,0,0,1,2,5,8,10][m]
        return [mix(a,x,f)+s*(drift*curve+2*bow*curve+offset*tip+sweep*wrap)+wave*tip*1.42+j(.36),
          mix(b,y,f)+lift*curve+bow*curve*2-end*tip+sweep*4*tip+j(.54),
          mix(d,z,f)+bow*6*curve+2*wave*curve+lift*.51+sweep*curveZ+j(.54)]
      })
      const fine=i%4===1||k===0&&i<4
      if(!fine&&k>0){
        lock(p.map(([x,y,z])=>[x*.965,y-3.5,z-7]).slice(0,-1),3.71+j(.44),-.122,'lining')
      }
      const loft=1.016+(wide?.082:.052)*Math.min(1,g/.26)+.009*wave
      lock(p,fine?.81+j(.17):2.28+j(.39),.072*phase+j(.04),'fringe')
      c.guides.at(-1).lift=loft
      if(!fine){
        const q=p.map(([x,y,z],m)=>[x+s*(1.17+j(.82)),y+j(.89)+2.6*(m/10)**2,z-1.1+j(.95)])
        lock(q,1.93+j(.23),-.054,'ribbon')
        c.guides.at(-1).lift=loft-.01
      }
      if(i===2||i===6){
        stray(p,2.08+j(1.01))
        c.guides.at(-1).lift=loft+.009
      }
    }
  }
}

// The widow's peak is on the facial midline, independent of the part.
// Paired follicles sweep away from that point, just under the free arcs.
function partRoots(c){
  const {jitter:j,rand:r,lock}=c
  for(let i=0;i<73;i++){
    const d=54*(i+r())/73
    const y=49.2+6*bell((d-23)/19)-9.2*bell(d/11)-8.5*(d/57)**3
    const z=8.1-.006*d*d
    for(const s of [-1,1]){
      const x=s*(d-2.3*bell(d/8))-1.25
      const h=y+j(1.19)+1.1*bell(d/13)
      const path=[[x,h-1.1,z-3],[x+1.4*s,h+1.7,z+.21],
        [x+4.6*s,h+5.8,z+3.6],[x+9*s,h+10,z+4.7],
        [x+16*s,h+15,z+3],[x+23*s,h+20,z-2]]
      lock(path,1.75+j(.28),-.061,'silk')
      lock(path.map(([x,y,z])=>[x+j(.5),y+3.6+j(.43),z-3.7]),2.78,-.12,'lining')
      if(i%4!==1){
        const fine=path.slice(0,5).map(([x,y,z],m)=>[x-s*1.83+j(.69),y-1.78+j(1.15),z+1])
        lock(fine.reverse(),.44+r()*.35,.094,'baby')
      }
    }
  }
  // A few finer roots break up the exposed outline, keeping the same arch.
  for(const s of [-1,1])for(let i=0;i<24;i++){
    const x=(i+r())/24*26
    const y=42+13*(1-bell(x/13))+j(1.64)
    const z=8-.007*x*x
    lock([[x+11,y+17,z],[x+7,y+14,z+2],[x+3,y+7,z+3],
      [x+.66,y+2.2,z+.5],[x-.13,y-1.6,z-1]].map(([a,b,d])=>[s*a-1.25,b,d]),
      .39+r()*.31,.094,'loose')
  }
}

// Taper the forward layer towards the moving point just ahead of the
// ear. The last few millimetres are finer than the hair above the brow.
function blendTemples(c){
  for(const s of [-1,1])for(let i=0;i<54;i++){
    const t=(i+c.rand())/54,j=c.jitter
    const z=-27-47*t
    const x=67+7.7*Math.sin(t*1.9)
    const y=1.3-22*t-13.4*t*t-6.4*bell(t/.43)-4.7*bell((t-.4)/.27)+1.4*Math.cos(15*t)+j(2.5)
    const path=mirror([[58,77,z-1],[73,62,z-5],[81,43,z-9],
      [82.4+j(.87),24,z-8],[x+6,17-10*t,z-5],
      [x+3.9,y+9,z-1.9],[x+j(.66),y,z-3.3+3.1*t]],s)
    c.lock(path,i%3===0?.88:1.73+j(.41),-.04,'fringe')
    if(t>.58)c.guides.at(-1).anchor=s>0?2:1
  }
  // Flyaways run diagonally from each temple into the sideburn.
  for(const s of [-1,1])for(let i=0;i<26;i++){
    const t=(i+c.rand())/26
    const x=65+10*t,z=-21-39*t
    const y=-3-16.8*t-6.7*bell((t-.21)/.44)+1.7*Math.cos(t*13)+c.jitter(3)
    c.lock(mirror([[55,83,z-26],[69,65,z-16],[x+8,42,z-3],
      [x+5,25,z+1],[x+3,11,z],[x,y+5,z-5],[x-2,y,z-10]],s),
      .86+c.jitter(.31),.069,'fringe')
  }
}

// The outermost layer follows an S from the front of the crest. The
// lower bend overlaps the temporal point without lengthening the sideburn.
function sweepTemple(c,s){
  const inner=[[13,88,2],[29,97,18],[49,81,22],[61,63,14],
    [68,44,11],[70,30,13],[71,16,6],[73,7,-7],[72,1,-24],[69,-7,-43]]
  const outer=[[56,101,-18],[76,95,-22],[85,79,-35],[89,63,-40],
    [91,49,-34],[93,32,-30],[92,20,-35],[87,12,-47],[81,6,-62],[76,1,-75]]
  for(let i=0;i<68;i++){
    const t=(i+c.rand())/68
    const root=c.jitter(1.11),bend=1.9*Math.sin(22*t+s)+c.jitter(.68)
    const drop=c.jitter(2.95)+2.6*Math.cos(19*t)
    const path=inner.map(([x,y,z],k)=>{
      const w=k/9,[a,b,d]=outer[k]
      return [s*(mix(x,a,t)+root+3.3*Math.sin(t*Math.PI)*Math.sin(w*Math.PI)),
        mix(y,b,t)+drop*w*w+c.jitter(.61),mix(z,d,t)+bend+c.jitter(.57)]
    })
    c.lock(path,i%4===0?.93:1.91+c.jitter(.3),.06*Math.sin(22*t+s),'silk')
    if(i%7===4)c.stray(path,1.59)
  }
}

export function sidePart(c,cut,s,base){
  base.sides(c,cut,s)
  base.undercut(c,cut,s)
  banks(c,cut,s)
  base.transition(c,cut,s)
  fall(c,cut,s)
  if(s>0){
    partRoots(c)
    blendTemples(c)
    sweepTemple(c,-1)
    c.fan(24,[[-21,77,13],[-27,66,25],[-41,41,27],[-42,16,25],
      [-34,5,19],[-25,-8,13]],[[-37,86,2],[-49,68,11],
      [-57,41,12],[-60,18,7],[-62,11,1],[-63,0,-14]],
      1.39,{finish:'fringe',spread:1.8,tone:-.073})
  }
}

// Lift the roots of the narrow bank along a single ridge. Use the
// curved part as the origin so the extra volume never fills the split.
sidePart.rim=(_,main,{part})=>{
  for(const {points,anchor} of main){
    if(anchor)continue
    for(const p of points){
      if(p.y<76)continue
      const crown=bell((p.y-134)/24)*bell((p.z+73)/83)
      if(p.x<2){
        p.y+=crown*(6.5*bell((p.x+39)/22)-1.7*bell((p.x+6)/13))
        continue
      }
      const f=Math.max(0,Math.min(1,(-p.z-26)/113))
      const x=p.x-part*(1-.79*f)
      const t=Math.max(0,Math.min(1,(p.y-76)/32))
      const lift=t*t*(3-2*t)*bell((x-23)/31)*bell((p.z+68)/87)
      p.y-=.61*Math.max(0,p.y-(125.6-.015*(x-18)**2-.002*(p.z+65)**2))*t*bell((x-16)/35)
      p.y+=lift*(4.86+4.2*bell((p.z+93)/34)+5.96*bell((x-15)/17)*bell((p.z+65)/41))
      p.y+=crown*(5.42*bell((p.x-37)/12)-9.24*bell((p.x-52)/13))
      p.x+=lift*1.72
    }
  }
}
