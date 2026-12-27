import {makeComb,bell} from './grooms.js'

const smooth=x=>x*x*(3-2*x)
const rise=(x,a,b)=>smooth(Math.min(1,Math.max(0,(x-a)/(b-a))))

// Start a few centimetres inside the thicker canopy and bring the split
// down with the main curl. The return ends inside the neighbouring lock.
function softenPart(c,fringe){
  const {fan,lock,jitter:j,rand}=c
  if(fringe==='wavy'||fringe==='high'||fringe==='centre'){
    const high=fringe==='high',centre=fringe==='centre'
    const part=high?-7:centre?2:5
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
        for(const [k,p] of a.entries())p[0]+=s*rise(k,2,6)*(s===1?7.8:6.65)
        for(const [k,p] of b.entries())p[0]+=s*rise(k,2,6)*2.3
      }
      fan(22,a,b,1.87,{curve:.52,spread:1.08,finish:'temple',tone:-.062})
      for(let n=0;n<5;n++){
        const t=rand()
        const q=a.map(([x,y,z],k)=>[x+j(.42)-s*t*4.2*bell((k-5)*.51),y-t*k*.84+j(.79),z+1.1+j(.64)])
        lock(q,.48+rand()*.46,-.034,'temple')
      }
    }
  }
  if(fringe==='comma'||fringe==='diagonal'){
    const comma=fringe==='comma'
    const a=comma?[
      [27,87,-32],[24,81,-11],[20,66,9],[13,58,16],
      [-4,56,19],[-19,49,24],[-22,39,25],[-16,31,24],[-7,28,21]
    ]:[
      [26,85,-21],[25,78,1],[27,63,13],[25,55,18],
      [18,47,19],[3,42,21],[-17,34,20],[-34,25,17],[-48,18,9]
    ]
    const b=comma?[
      [25,93,-24],[20,85,-4],[14,78,13],[0,73,17],[-19,64,21],
      [-30,53,20],[-30,43,19],[-23,34,21],[-13,27,23]
    ]:[
      [24,94,-22],[22,86,1],[14,74,18],[3,62,24],
      [-5,51,28],[-21,42,23],[-36,31,19],[-48,24,15],[-59,15,9]
    ]
    fan(24,a,b,1.82,{curve:1.4,spread:1.14,finish:'silk',tone:-.058})
    fan(31,[[23,84,-18],[22,73,0],[23,61,8],[29,56,9],[37,51,7],[48,39,0],[56,24,-7],[67,13,-22]],
      [[27,94,-29],[34,81,-6],[43,74,6],[51,68,8],[57,56,5],[63,49,1],[68,38,-11],[72,15,-24]],
      2.03,{curve:3,spread:1.1,finish:'silk',tone:-.09})
    if(comma){
      const hook=[[23,88,-9],[9,83,16],[-12,76,24],[-24,55,31],[-23,42,33],
        [-18,32,33],[-8,27.5,31],[2,27,28],[10,30,25]]
      for(let i=0;i<9;i++){
        const sway=j(1.48)
        const curl=hook.map(([x,y,z],k)=>[x+sway+j(.31),y+1.35*sway+j(.49),z+j(.63)])
        lock(curl,.46+rand()*.48,.047,'temple')
      }
    }
    for(let n=0;n<9;n++){
      const t=rand()
      const q=a.map(([x,y,z],k)=>[x+2*t+j(.93),y-3.6*t*bell((k-4)*.61)+j(.82),z+2+j(.56)])
      lock(q,.52+rand()*.55,-.036,'temple')
    }
  }
}

export function shapePart(style,male,cut,guides,edge){
  if(cut.bangs)return
  const {part,fringe}=cut
  const drop=male?({wavy:10,centre:3.7,comma:9.5,diagonal:7,tie:3,slick:2,retro:3})[fringe]
    :cut.up==='bun'?9.7:cut.up==='high'?8:cut.up==='half'?7.5:Math.abs(part)>25?8.7:6.5
  if(!drop)return
  const comb=makeComb('front-'+style,male)
  // Lower only roots looking out onto the forehead. Keep the same lift
  // over the crown and leave commas, cheeks and the ends of bangs alone.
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
  edge.push(...comb.guides)
}
