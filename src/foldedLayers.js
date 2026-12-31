import {finishLevel,hasSurface} from './surfaces.js'
import {Vector3,MathUtils} from 'three'
const {lerp,smoothstep}=MathUtils,pi=Math.PI,tau=2*pi
const turn=(a,b,p)=>(b.x-a.x)*(p.z-a.z)-(p.x-a.x)*(b.z-a.z)

// Intersect the fitted cloth with a (possibly slanted) plane. A broad fold
// bridges the hollow at either armpit. A belt instead bridges the centre
// dart of the jeans. Retain the two supporting vertices at every crossing.
function makeSlices(g,slope){
  const p=g.attributes.position,h=i=>p.getY(i)+p.getX(i)*slope
  const ix=g.index.array,pairs=[],used=new Set()
  for(let i=0;i<ix.length;i+=3)for(let k=0;k<3;k++){
    let a=ix[i+k],b=ix[i+(k+1)%3]
    if(h(a)>h(b))[a,b]=[b,a]
    const key=a*p.count+b
    if(used.has(key)||h(a)===h(b))continue
    used.add(key)
    pairs.push([a,b,h(a),h(b)])
  }
  function half(points){
    const hull=[]
    for(const point of points){
      while(hull.length>=2&&turn(hull.at(-2),hull.at(-1),point)<=1e-11)hull.pop()
      hull.push(point)
    }
    hull.pop()
    return hull
  }
  return y=>{
    const points=[]
    for(const [a,b,low,high] of pairs){
      if(y<low||y>=high)continue
      const t=(y-low)/(high-low)
      points.push({x:lerp(p.getX(a),p.getX(b),t),z:lerp(p.getZ(a),p.getZ(b),t),a,b,t})
    }
    if(points.length<4)return null
    points.sort((q,r)=>q.x-r.x||q.z-r.z)
    const hull=half(points).concat(half(points.reverse()))
    // Shoot rays from inside the section instead of relying on row order,
    // which changes with the pose, bust and waist controls.
    return (x,z)=>{
      const cross=p=>x*(p.z-.018)-z*p.x
      for(let i=0;i<hull.length;i++){
        const a=hull[i],b=hull[(i+1)%hull.length]
        const A=cross(a),B=cross(b)
        if(A>0||B<=0)continue
        const f=A/(A-B)
        const source=[[a.a,(1-a.t)*(1-f)],[a.b,a.t*(1-f)],[b.a,(1-b.t)*f],[b.b,b.t*f]]
        return {x:lerp(a.x,b.x,f),z:lerp(a.z,b.z,f),source}
      }
    }
  }
}

function stitch(grid,kind,vertex,ix){
  const width=grid[0].length
  for(let j=0;j<grid.length;j++){
    for(let i=0;i<width;i++){
      const {p,source,light,u,v}=grid[j][i]
      const k=vertex(p,source,light,kind,u,v)
      if(i&&j)ix.push(k-width-1,k-1,k,k-width-1,k,k-width)
    }
  }
}

export function shoulderFold(a,g,cut,vertex,ix){
  const slanted=cut.neckShape==='cocoa',slope=slanted?.078:0
  const section=makeSlices(g,slope)
  const neck=a.rest.Neck.point.y
  const fitted=finishLevel.value>1&&hasSurface('welt')
  const grid=[],n=fitted?224:112,rows=fitted?29:14
  for(let j=-2;j<=rows+2;j++){
    const t=Math.max(0,Math.min(1,j/rows))
    const rim=j<0?-j:j>rows?j-rows:0
    const depth=slanted?.078:.077
    const bottom=slanted?.111:.129
    const y=neck-depth-t*bottom
    const station=Math.min(neck-(slanted?.128:.111),y)
    const line=section(station)
    if(!line)return
    const row=[]
    for(let i=0;i<=n;i++){
      const u=i/n,angle=tau*u,s=Math.sin(angle),c=Math.cos(angle)
      const q=line((.226+.050*t)*s,.114*c)
      if(!q)return
      const side=smoothstep(Math.abs(s),.50,.943)
      const rise=.5+.5*Math.cos(2*pi*t+1.3*s)
      const roll=fitted?.0041*rise+.0045*(1-side)*t+.0035*Math.sin(pi*t):0
      const outward=.005+.0041*Math.sin(pi*t)+.0015*Math.sin(t*pi*4+s*2)-rim*.0063+roll
      const edge=side*(1-t)
      const x=q.x+s*outward-s*side*(.46*(y-station)+.011*edge+.018*t*t)
      const z=q.z+c*(outward-.009*(1-t)**4)
      const lift=.008*edge+.041*side*t+.0017*Math.sin(3*angle+.7)*t
      const p=new Vector3(x,y-x*slope+lift+(j<0?-1:1)*rim*.002,z)
      const light=rim?.84-.15*rim:.93+.062*Math.cos(pi*t*2+.21)
      row.push({p,source:q.source,light,u,v:t})
    }
    grid.push(row)
  }
  if(fitted){
    // A turn is a continuous piece of knit, not a row of chord ends.
    // Fair each ring while keeping both edges attached to the skinning.
    for(let pass=0;pass<6;pass++)for(const row of grid){
      const v=row.map(q=>q.p.clone())
      for(let i=0;i<=n;i++){
        const p=row[i].p
        const q=v[(i+n-1)%n].clone().lerp(v[(i+1)%n],.5)
        p.lerp(q,.65)
      }
    }
  }
  stitch(grid,48,vertex,ix)
}

export function tiedCheck(a,g,vertex,ix){
  const hip=a.rest.Hips.point.y
  const section=makeSlices(g,0)
  const rows=[],n=104
  for(let j=0;j<=18;j++){
    const t=j/18
    const line=section(hip-.068-.061*t)
    if(!line)return
    const ring=[]
    for(let i=0;i<=n;i++){
      const u=i/n,angle=tau*u,s=Math.sin(angle),c=Math.cos(angle)
      const q=line(s*.208,c*.142)
      if(!q)return
      const wrap=.009+.012*Math.sin(t*pi)+.004*Math.cos(9*t+3*angle)
      const front=smoothstep(c,-.25,.94)
      // Let the shirt tails drop lower at the back than at the knot.
      const rise=.013*s*front+.02*(1-front)-.086*t*t*(1-front)*(.87+.13*Math.cos(4*angle))
      const billow=t*(1-front)*(.018+.005*Math.cos(angle*10+t*6))
      const p=new Vector3(q.x+s*(wrap+billow),hip-.05-.066*t+rise,q.z+c*(wrap+billow))
      ring.push({p,source:q.source,light:.86+.105*Math.sin(3*pi*t+s*2),u:18*u+.39*s,v:t*1.15+.41*s+1.26*t*t*(1-front)})
    }
    rows.push(ring)
  }
  stitch(rows,50,vertex,ix)
}

// Bind the hood to the actual neck opening. A horizontal slice through
// the shoulders would pick up the sleeves, lifting the rim when arms move.
export function hoodRoll(a,g,rim,vertex,ix){
  if(!rim?.length)return
  const pos=g.attributes.position,neck=a.rest.Neck.point.y,scale=1+.062*(a.config.build||0)
  const anchors=rim.map(i=>{
    const p=new Vector3().fromBufferAttribute(pos,i)
    const angle=Math.atan2(p.x,(p.z-.019)*1.14)
    return {i,angle:angle<0?angle+tau:angle}
  }).sort((a,b)=>a.angle-b.angle)
  anchors.unshift({...anchors.at(-1),angle:anchors.at(-1).angle-tau})
  anchors.push({...anchors[1],angle:anchors[1].angle+tau})
  const sourceAt=phi=>{
    const k=anchors.findIndex(p=>p.angle>=phi)
    const a=anchors[k-1],b=anchors[k],t=(phi-a.angle)/(b.angle-a.angle)
    return [[a.i,1-t],[b.i,t]]
  }
  // Spatial cross-section of two folds. The inner face is recessed and
  // the narrow outward turn catches the light at the drawcord channel.
  const course=[
    [-31,-44,.49],[-4,-39,.70],[13,-34,.74],[23,-24,.82],
    [26,-14,.90],[25,-9,.86],[20,-4,.78],[19,1,.74],
    [21,7,.82],[27,16,.84],[32,23,.88],[34,27,.91],
    [35,31,.96],[35,34,.93],[33,36,.94],[29,36,.88],
    [26,35,.73],[18,30,.63],[11,23,.56],[5,14,.51],
    [0,5,.49],[-4,-6,.48],[-9,-13,.5],[-23,-20,.57],[-31,-44,.49]
  ]
  const grid=[]
  for(let k=0;k<course.length;k++){
    const v=k/(course.length-1),[out,up,shade]=course[k]
    const row=[]
    for(let i=0;i<=92;i++){
      const u=i/92,phi=.288+u*(tau-.576)
      const s=Math.sin(phi),c=Math.cos(phi)
      const end=smoothstep(Math.min(u,1-u),0,.15)
      const front=smoothstep(c,-.38,.995)
      const shoulder=smoothstep(Math.abs(s),.3,.93)
      const flare=.31+.65*end
      const dent=(.0024*Math.cos(10*phi+v*tau)+.002*Math.sin(6*phi-3*v))*end
      const outside=.001*flare*out+dent
      const eased=.026*Math.cos(v*tau)*end
      const width=lerp(outside,eased,.27+.19*(1-shoulder))
      const x=s*scale*(.097+width+.009*shoulder)
      const z=.010+c*(.114+width+.02*shoulder)
      const y=neck+.009-.101*front**1.9+.0035*shoulder-.003*c*c
        +.001*(.39+.55*end)*lerp(up,39*Math.sin(v*tau),.24)-dent
      const p=new Vector3(x,y,z)
      const light=shade+dent*13
      row.push({p,source:sourceAt(phi),light,u,v})
    }
    grid.push(row)
  }
  stitch(grid,51,vertex,ix)
}
