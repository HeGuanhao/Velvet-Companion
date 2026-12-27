import {CatmullRomCurve3,MathUtils,Vector3} from 'three'

const {lerp,smoothstep}=MathUtils
const V=(...p)=>new Vector3(...p)
const mm=.001

// Find the seam sewn to the inside of the stand, even across the two UV
// islands. Fit on the dressed mesh, after chest and shoulder grading.
function standSeam(g,cut,neck){
  const {position:p,uv}=g.attributes
  const key=i=>[p.getX(i),p.getY(i),p.getZ(i)].map(q=>Math.round(q*10000)).join()
  const fall=new Set()
  for(let i=0;i<p.count;i++){
    if(p.getY(i)<neck-.14)continue
    const u=uv.getX(i),v=uv.getY(i)
    if(cut.retired.some(([l,r,b,t])=>u>=l&&u<=r&&v>=b&&v<=t))fall.add(key(i))
  }
  const seam=[...new Set(g.index.array)].filter(i=>fall.has(key(i)))
  const arc=i=>Math.atan2(p.getX(i),.024-p.getZ(i))
  seam.sort((a,b)=>arc(a)-arc(b))
  if(seam.length<5)throw Error('Open shirt stand has no matching fold')
  return new CatmullRomCurve3(seam.map(i=>V().fromBufferAttribute(p,i)))
}

// Cross-sections from the spine, around the shoulder and down to the
// front. Measurements are relative to the neck joint in millimetres.
// The inner roll sits on the shirt. The outer rail rests on the yoke.
const shirt=[
  [0,-13,-46],[32,-13,-45],[60,-13,-39],[81,-13,-28],[94,-14,-10],
  [100,-19,15],[101,-30,38],[98,-45,66],[94,-65,92],[86,-85,110],[76,-106,128]
]
// The open knit has a single real V opening. Continue the two leaves
// around the back, using the bound opening as the exact inside rail.
function knitSeam(g){
  const p=g.attributes.position
  const rim=g.userData.openings.find(loop=>loop.neck)
  const arc=i=>Math.atan2(p.getX(i),.024-p.getZ(i))
  const path=rim.row.slice().sort((a,b)=>arc(a)-arc(b)).map(i=>V().fromBufferAttribute(p,i))
  // UV cuts place the last left and right vertices at different heights.
  // Intersect both slopes at the same fraction of the neck width.
  const tip=(Math.max(...path.map(q=>q.x))-Math.min(...path.map(q=>q.x)))*.213
  function trim(i,delta){
    while(Math.abs(path[i].x)<tip)i+=delta
    const a=path[i],b=path[i-delta]
    const t=(tip-Math.abs(a.x))/(Math.abs(b.x)-Math.abs(a.x))
    return [i,a.clone().lerp(b,t)]
  }
  const [l,start]=trim(0,1),[r,end]=trim(path.length-1,-1)
  const curve=new CatmullRomCurve3([start,...path.slice(l,r+1),end])
  return {getPoint:t=>curve.getPointAt(t)}
}
const knit=[
  [0,-16,-56],[34,-15,-52],[65,-15,-45],[88,-15,-30],
  [100,-17,-7],[104,-20,19],[107,-31,43],[106,-48,67],
  [103,-65,89],[96,-84,108],[85,-99,124],[74,-116,131]
]
const notch=[
  [0,24,-42, 0,-16,-58],[31,24,-37, 37,-15,-53],[54,23,-23, 69,-14,-41],
  [67,21,-7, 91,-12,-26],[72,17,14, 105,-10,-8],[73,10,34, 115,-16,18],
  [70,-3,53, 124,-33,54],[64,-29,76, 132,-78,99]
]
const peak=[
  [0,29,-34, 0,-16,-42],[26,27,-30, 33,-16,-41],[50,24,-21, 60,-16,-36],
  [63,20,-6, 82,-16,-26],[69,15,12, 95,-16,-10],[71,6,30, 102,-18,9],
  [69,-7,46, 110,-29,31],[62,-30,67, 117,-53,58]
]

// The women's blocks have a higher shirt stand and a narrower shoulder.
// Shape both halves from a single rail at the back seam. The final row
// attaches directly to the first row of the lapel in buildLapels.
const tailored=[
  [0,28,-28,0,-8,-43],[22,27,-25,27,-8,-40],[41,26,-19,52,-6,-36],
  [53,23,-8,73,-3,-23],[59,20,10,89,-4,-4],[61,12,30,98,-10,17],
  [59,-5,50,104,-25,38],[54,-24,71,108,-48,72]
]

function rail(rows,offset,neck,sx){
  const path=rows.map(r=>V(mm*sx*r[offset],neck+mm*r[offset+1],mm*r[offset+2]))
  const left=path.slice(1).reverse().map(p=>V(-p.x,p.y,p.z))
  return new CatmullRomCurve3(left.concat(path))
}

// A complete collar has a single back, two points and a turned under-edge.
// Use a top-down support on the shoulder. Near the chest it becomes a
// frontal projection so a steeply hanging point cannot turn inside out.
export function foldedCollar(a,cut,project,shoulder,join,vertex,indices){
  const neck=a.rest.Neck.point.y,g=a.fabric[0].g
  const formal=!!join,satin=cut.lapel==='peak',cardi=cut.finish==='cardigan'
  const sx=1+.063*(a.config.build||0)
  const polo=cut.poloCollar
  const profile=polo?knit:formal?!a.male?tailored:satin?peak:notch:shirt
  const inner=formal?rail(profile,0,neck,sx):polo?knitSeam(g):standSeam(g,cut,neck)
  const outer=rail(profile,formal?3:0,neck,sx)
  const paths=[],span=formal?9:14,steps=formal?47:52
  const shoulderRows=formal?steps-8:steps
  const {position:cloth}=g.attributes
  // Blend weights locally across the stand rather than rigidly attaching
  // the collar to the head. Both wings follow their respective shoulders.
  const support=[...new Set(g.index.array)].filter(i=>cloth.getY(i)>neck-.14&&Math.abs(cloth.getX(i))<.16)
  function anchors(q){
    const weights=[]
    let sum=0,nearest,distance=Infinity
    for(const i of support){
      const dx=q.x-cloth.getX(i)
      if(Math.abs(dx)>.055)continue
      const d=dx*dx+(q.y-cloth.getY(i))**2+(q.z-cloth.getZ(i))**2
      if(d<distance){distance=d;nearest=i}
      if(d>.0016)continue
      const w=(1-d/.0016)**3
      weights.push([i,w])
      sum+=w
    }
    if(!sum)return [[nearest,1]]
    for(const q of weights)q[1]/=sum
    return weights
  }
  for(let j=-steps;j<=steps;j++){
    const sign=j<0?-1:1,u=Math.min(1,Math.abs(j)/shoulderRows)
    const t=(1+u*sign)*.5
    const start=inner.getPoint(t),end=outer.getPoint(t)
    const row=[]
    const front=smoothstep(u,formal?.7:.53,formal?1:.83)
    const dir=V(start.x,0,start.z-.024).normalize().lerp(V(0,0,1),front).normalize()
    if(!formal){
      start.y+=polo?.013*(1-smoothstep(u,.55,.975))+.002:.00145
      start.addScaledVector(dir,.0006)
      if(cardi)end.x*=.95
      if(polo)start.addScaledVector(dir,.0016)
      // Turn the two tips down from the inner stand without a square tab.
      const corner=smoothstep(u,.87,1)
      start.x-=sign*.0025*corner
      start.y-=.0032*corner
      start.z+=.0015*corner
    }
    for(let k=0;k<=span;k++){
      const v=k/span,roll=Math.sin(Math.PI*v)
      const pt=start.clone().lerp(end,v)
      pt.addScaledVector(dir,(formal?.0028:.0025)*roll)
      pt.y+=.0018*roll*(1-front)
      let source
      if(formal&&Math.abs(j)>shoulderRows){
        const target=join[sign][k]
        const fraction=(Math.abs(j)-shoulderRows)/(steps-shoulderRows)
        pt.lerp(target.p,fraction)
        if(fraction===1){pt.copy(target.p);source=target.source}
      }
      if(!source){
        const yoke=shoulder(pt.x,pt.z)
        const bib=front>0&&project(pt.x,pt.y,true,true)
        if(yoke&&v>.04){
          const height=yoke.z+.0023+.0018*roll
          const fit=smoothstep(v,.16,.94)*(1-front)
          const press=lerp(1,.33,smoothstep(u,.22,.56))
          pt.y=lerp(pt.y,Math.max(pt.y-.006*press,Math.min(pt.y+.006,height)),fit)
          // A hairline overlap round the yoke closes the join at grazing angles.
          pt.y+=.0012*fit*smoothstep(u,.4,.61)
        }
        if(formal&&!a.male){
          // On a high shirt stand, a nearly vertical inner edge needs
          // clearance at the shoulder even at the first row of the curve.
          const support=1.-smoothstep(u,.805,.995)
          const atNeck=1.-smoothstep(v,.21,.90)
          pt.addScaledVector(dir,.0038*support*(.35+.65*atNeck))
          const top=shoulder(pt.x,pt.z)
          if(top){
            const allowance=.0049+.0029*roll
            pt.y+=MathUtils.clamp(top.z+allowance-pt.y,0,.017)*support
          }
        }
        if(bib){
          const fit=front*smoothstep(v,formal?-.08:.06,formal?.38:.5)
          const clearance=(formal?.0047:cardi?.0064:polo?.007:.0041)+.0025*roll
          pt.z=lerp(pt.z,Math.max(pt.z-.008,bib.z+clearance),fit)
          if(satin)pt.z+=.0036*front*roll
        }
      }
      const light=(formal?.693:cardi?.64:polo?.82:.96)+.091*roll
      row.push({pt,source,v,light,dir})
    }
    paths.push(row)
  }
  // Press over small changes in the support triangle without shifting
  // either end of the gorge away from the adjoining lapel.
  for(let pass=0;pass<11;pass++){
    const at=paths.map(row=>row.map(q=>q.pt.clone()))
    for(let r=1;r<paths.length-1;r++)for(let k=0;k<=span;k++){
      const p=paths[r][k].pt
      const avg=at[r-1][k].clone().lerp(at[r+1][k],.5)
      if(k>0&&k<span)avg.lerp(at[r][k-1].clone().lerp(at[r][k+1],.5),.17)
      const corner=formal&&Math.abs(r-steps)===shoulderRows
      p.lerp(avg,corner?.56*(1-smoothstep(k/span,.5,1)):k===0&&!formal?.26:.61)
    }
  }
  const kind=formal||polo?21:cut.finish==='friday'?30:20
  for(const [i,row] of paths.entries())for(const [k,q] of row.entries()){
    q.source??=anchors(q.pt)
    q.id=vertex(q.pt,q.source,q.light,kind,i/(steps*2),q.v)
    if(!k||!i)continue
    const a=paths[i-1][k-1].id,b=paths[i-1][k].id,c=row[k-1].id
    indices.push(a,c,b,b,c,q.id)
  }
  const perimeter=[...paths.map(row=>row[span]),...paths.at(-1).slice(0,span).reverse(),
    ...paths.slice(0,-1).map(row=>row[0]).reverse(),...paths[0].slice(1,span)]
  for(const q of perimeter){
    const underside=q.pt.clone().addScaledVector(q.dir,formal?-.0033:-.0021)
    underside.y-=(1-q.dir.z)*.0019
    q.rim=vertex(q.pt,q.source,.58,formal||polo?2:3,0,0)
    q.wall=vertex(underside,q.source,.35,formal||polo?2:3,0,0)
  }
  for(let i=0;i<perimeter.length;i++){
    const p=perimeter[i],q=perimeter[(i+1)%perimeter.length]
    indices.push(p.rim,p.wall,q.rim,p.wall,q.wall,q.rim)
  }
}
