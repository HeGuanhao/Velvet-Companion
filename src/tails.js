import {BufferGeometry,Float32BufferAttribute,Mesh,MeshStandardMaterial,Vector3,Color,DoubleSide,MathUtils,DynamicDrawUsage} from 'three'
import {garments} from './garments.js'
import {currentColors} from './dyes.js'
import {coatRoom} from './coatRoom.js'
import {seatDepth,seatedFront} from './seatCoat.js'

const {sin,cos,PI,abs,max,min}=Math
const {lerp,smoothstep:s,clamp}=MathUtils
const v=()=>new Vector3()
const turn=PI*2
const hemReturn=t=>t>.978?.978+(1-t)*.63:t

// At the waist the grain leaves the belt on a slight tangent, then
// relaxes into a vertical fall. A smoothstep with a flat start gives a
// pinched waist and an abrupt shelf over the seat.
function coatEase(d){
  const t=clamp(d/.205,0,1)
  return 1-(1-t)**2*(.96+.61*t)
}

// Draft the long skirt as two fronts continuing into the two back panels.
// Share the centre row down to the vent pivot. Below it one return folds
// under its own panel and the opposite one continues across as an underlap.
function dusterPanels(rows,part,point,idx){
  const half=44,pivot=Math.round(rows*.55),spine=[]
  for(const side of [1,-1]){
    let previous
    for(let j=0;j<=rows;j++){
      const row=[],t=j/rows,open=s(j,pivot,rows)
      const d=hemReturn(t)
      const hem=t>.982
      const r=.002-(hem?.003:0)
      const add=(angle,radius,shade,warp=angle)=>{
        // Retain the unspread warp at each lip. Its two stitch rows must
        // follow the edge of the vent instead of crossing the underlap.
        row.push(point('main',[side>0?angle:turn-angle,d,radius,shade*(hem?.69:.98),
          0,side>0?warp:turn-warp]))
      }
      for(let k=0;k<=half;k++){
        if(k===half&&side<0&&j<=pivot){
          row.push(spine[j])
          continue
        }
        const phi=lerp(part,PI,k/half)
        const vent=open*s(phi,PI-.26,PI)
        // The 96 mm side-back seams reach the belt at +/-2.49 radians.
        const join=k===34
        const shade=k===0?.76:join?.91:k===half&&j>pivot?.89:1
        add(phi-.031*vent,r+side*.00085*vent-(join?.0012:0),shade,phi)
      }
      if(j<=pivot)spine[j]=row[half]
      else{
        const edge=PI-.031*open
        add(edge+.003,r-.0011,.83,PI+.006)
        add(edge+.003,r-.0029,.65,PI+.016)
        add(edge+(side>0?-.043:.087),r-(side>0?.0038:.0058),.76,PI+(side>0?.062:.105))
      }
      if(j)for(let k=1;k<row.length;k++){
        const a=previous[k-1]??previous[half],b=previous[k]
        const c=row[k-1],e=row[k]
        // A single triangular fan starts each turned edge at the pivot.
        if(b===undefined)side>0?idx.push(a,c,e):idx.push(a,e,c)
        else if(side>0)idx.push(a,c,b,b,c,e)
        else idx.push(a,b,c,b,e,c)
      }
      previous=row
    }
  }
}

// A belted coat cannot be skinned to both legs. Sample the real seam
// around the waist and let the skirt hang from it, with a separate fan
// on each hip. The two free edges can separate over a raised knee.
function beltLine(a){
  const {p,g,mesh}=a.fabric[0]
  const y=a.rest.Neck.point.y-.364
  const candidates=[]
  for(const i of new Set(g.index.array)){
    const z=p.getZ(i)-.046,x=p.getX(i),dy=p.getY(i)-y
    if(abs(dy)>.025||abs(x)>.226)continue
    candidates.push({i,angle:Math.atan2(x*.78,z),dy})
  }
  const ring=64
  const support=Array.from({length:ring},(_,j)=>{
    let near=Infinity,k
    for(const {i,angle,dy} of candidates){
      const cost=dy*dy+.036*(1-cos(angle-turn*j/ring))
      if(cost<near){near=cost;k=i}
    }
    if(k===undefined)throw Error('Missing trench waist')
    return {k,y:p.getY(k),offset:y-p.getY(k),pt:v(),smooth:v()}
  })
  return {
    sample(){
      for(const q of support){
        mesh.getVertexPosition(q.k,q.pt)
        q.pt.y+=q.offset
      }
      for(let j=0;j<ring;j++){
        const dest=support[j].smooth.set(0,0,0)
        for(let m=-3;m<=3;m++)dest.addScaledVector(support[(j+ring+m)%ring].pt,(4-abs(m))/16)
      }
    },
    at(phi,out){
      const u=(phi/turn+1)*ring,j=Math.floor(u)
      return out.lerpVectors(support[j%ring].smooth,support[(j+1)%ring].smooth,u-j)
    }
  }
}

// Local measurements of the lower garment include the bulk of pockets,
// pleats and the flare of a skirt. Bound and smooth individual samples so
// no single belt loop or stud can distort an entire ring of cloth.
function sweep(a){
  const {p,g}=a.fabric[1],hip=a.rest.Hips.point
  // Measure the seat only. Feet are farther apart in bind pose.
  const reach=.125
  let width=0,depth=0
  for(const i of new Set(g.index.array)){
    const dy=hip.y-p.getY(i)
    if(dy<-.057||dy>reach)continue
    width=max(width,abs(p.getX(i)-hip.x))
    depth=max(depth,abs(p.getZ(i)-.023))
  }
  return {width,depth}
}

// The open apron hangs in front of both the tee and the waistband. A
// single radius around the pelvis misses the flared side of a loose tee.
// Sample the outermost point in each vertical strip once when dressing.
// Interpolate this envelope into the fold so the pocket stays on top.
function apronFall(a){
  const hip=a.rest.Hips.point
  const base=a.rest.Neck.point.y-.364
  const pitch=.012,n=22,columns=new Float32Array(2*n+1)
  for(const {p,g} of a.fabric.slice(0,2)){
    for(const i of new Set(g.index.array)){
      const h=p.getY(i)
      if(h>base+.014||h<hip.y-.138)continue
      const x=(p.getX(i)-hip.x)/pitch+n,z=p.getZ(i)-hip.z
      if(z<.03)continue
      for(let j=max(0,Math.floor(x)-2);j<=min(2*n,Math.ceil(x)+2);j++){
        columns[j]=max(columns[j],z-.0017*(x-j)**2)
      }
    }
  }
  const soft=columns.map((c,j)=>(c*2+(columns[j-1]??c)+(columns[j+1]??c))*.25)
  return x=>{
    const k=clamp(n+x/pitch,0,2*n-.001),j=Math.floor(k)
    return lerp(soft[j],soft[j+1],k-j)
  }
}

// A closed skirt already has a seated, lined surface. Reuse its exact
// sample grid so both hems travel over the same lap, even with pleats.
function skirtSurface(a,vertices){
  const low=v(),high=v(),pt=v()
  let last,grid
  return (i,p,anchor,floor)=>{
    const g=a.seatSkirt.geometry
    if(last!==g){
      last=g
      const {rings,rows}=g.userData.sealed
      const src=g.attributes.position
      grid=vertices.map(({angle,d,r,dy,fold})=>{
        const f=clamp(d/.300,0,1),u=(angle/turn+1)*rings
        const row=f*(rows-2)*.544
        const lo=Math.floor(row)
        const j=(Math.floor(u)%rings)*rows+lo,k=((Math.floor(u)+1)%rings)*rows+lo
        low.fromBufferAttribute(src,j).lerp(pt.fromBufferAttribute(src,j+1),row-lo)
        high.fromBufferAttribute(src,k).lerp(pt.fromBufferAttribute(src,k+1),row-lo)
        const pos=low.clone().lerp(high,u%1)
        const bend=s(f,.03,.68)
        const distance=.014+r+fold*.53
        pos.x+=sin(angle)*distance
        pos.y+=cos(angle)*bend*distance+dy
        pos.z+=cos(angle)*(1-.85*bend)*distance
        return pos
      })
    }
    const {d,r,dy,angle}=vertices[i]
    pt.set(anchor.x+r*sin(angle),anchor.y-d+dy,anchor.z+r*cos(angle))
    pt.lerp(grid[i],s(d,0,.084))
    p.setXYZ(i,pt.x,max(pt.y,floor+.0014),pt.z)
  }
}

export function removeTails(a){
  a.coatJoins=null
  if(!a.tails)return
  const {mesh}=a.tails
  mesh.removeFromParent()
  mesh.geometry.dispose()
  mesh.material.dispose()
  a.tails=null
}
export function cutTails(a){
  const id=a.config.clothes[0],cut=garments[id]
  const apron=a.config.workRole==='coffee'&&a.config.workwear!=='own'
  if(!cut.trench&&!apron)return
  const open=cut.trench==='long'
  const line=beltLine(a),sizes=sweep(a),hip=v(),legL=v(),legR=v(),anchor=v()
  const idx=[],points=[],cols=[],vertices=[],uv=[]
  const scale=1+(a.config.build||0)*.112
  const frontDrop=apron&&apronFall(a)
  const drop=apron?.458:open?.843:.307,part=open?.286:-.20
  // The centre facing is sewn to the upper placket. The sampled waist
  // alone can be centimetres away when the torso twists or narrows.
  const joins=open?Object.fromEntries((a.coatJoins||[]).map(({side,index})=>
    [side,{index,delta:v()}])):null
  const room=apron?null:coatRoom(a,drop)
  const n=open?76:32
  const point=(tone,[angle,y,r,shade=1,dy=0,warp=angle])=>{
    const i=vertices.length,d=drop*y
    // Hang the side seam from the widest part of the hip. Avoid
    // copying every small change of leg width down into the gabardine.
    const hang=s(d,.119,drop*.98)
    const span=apron?.187*scale:max((open?.205:.210)*scale,sizes.width+.009)-hang*(open?.004:.003)
    const depth=apron?.136*scale:max(.139*scale,sizes.depth+.018)-hang*.006
    const fold=(.0034+.0026*hang)*(sin(angle*10+.28*sin(d*6))+.54*sin(angle*17-1.27*d))
    vertices.push({angle,d,r,dy,span,depth,fold,shade,tone})
    points.push(0,0,0)
    cols.push(1,1,1)
    uv.push(warp*.18,d)
    return i
  }
  const grid=(rows,columns,tone,sample)=>{
    for(let j=0;j<=rows;j++)for(let k=0;k<=columns;k++){
      const i=point(tone,sample(k/columns,j/rows))
      if(j&&k){
        const b=i-columns-1
        idx.push(b-1,i-1,b,b,i-1,i)
      }
    }
  }
  if(apron){
    grid(32,48,'main',(u,t)=>[(u-.5)*2.104,.978*t,.013,.975-.13*t**16])
    grid(11,84,'trim',(u,t)=>[turn*u,0,.014+.002*sin(PI*t)-.013*(2*t-1)**10,.885,.022-t*.047])
    // Two belt keepers secure the crossed shoulder straps at the back.
    for(const side of [-1,1])grid(8,5,'trim',(u,t)=>[
      PI+side*(.753+.13*u),0,.019+.002*sin(PI*t)-.01*(2*t-1)**6,1.13,.024-t*.051
    ])
    // Double pocket with center bar tack, turned top and lower corners.
    for(const side of [-1,1]){
      grid(16,16,'main',(u,t)=>[side*(.015+.54*u),.278+.295*t-.019*t*u**6,.019+.005*sin(PI*u),.76+.16*sin(PI*t)])
      grid(4,16,'trim',(u,t)=>[side*(.015+.54*u),.278+.026*t,.025+.005*sin(PI*u),.91])
    }
  }else{
  if(open)dusterPanels(n,part,point,idx)
  else grid(n,88,'main',(u,t)=>{
    const edge=min(u,1-u),phi=lerp(part,turn-part,u)
    const shade=(edge<.005?.76:1)*(t>.982?.69:.98)
    return [phi,hemReturn(t),.002-(t>.982?.003:0),shade]
  })
  // Turned facings, a hem return, and slanted welt pockets.
  for(const side of [-1,1]){
    const angle=side===1?part:turn-part
    if(open||side===1)grid(n,5,open?'trim':'main',(u,t)=>[
      angle+side*u*(open?lerp(.089,.104,s(t,0,.19)):.048),t*.978,
      .005+.002*sin(PI*u),.79+.16*sin(PI*u)
    ])
    grid(18,5,'trim',(u,t)=>[
      (side===1?0:turn)+side*(.718+.421*t+.089*u),
      (.084+.109*t-.009*u)/drop,.006+.004*sin(PI*u),.90+.08*sin(PI*u)
    ])
  }
  if(open){
    // A narrow, tucked return under both open fronts conceals the gap
    // above the trouser waistband without widening the front opening.
    grid(8,16,'lining',(u,t)=>[
      (u<.5?turn:0)+(u-.5)*.692,.055*t/drop,.008-.019*t**3,.94+.05*sin(PI*t)
    ])
    // The unfastened belt runs behind the waist. Leave the inner blouse
    // and centre opening visible between two turned-in ends.
    grid(10,88,'trim',(u,t)=>[
      lerp(.528,turn-.528,u)+.083*(2*t-1)**6*(1-2*u)**7,
      0,.014+.0013*sin(PI*t)-.005*(2*t-1)**14,.79+.18*sin(PI*t),.02-.052*t
    ])
    // Turned belt edges with a topstitched margin, a stop at each
    // front and two low-profile snaps attached to the same belt line.
    for(const side of [-1,1]){
      grid(2,86,'trim',(u,t)=>[lerp(.58,turn-.58,u),0,.01475,.78+.32*t,-.006+side*(.020+.0015*t)])
      grid(5,20,'metal',(u,t)=>{
        const radius=.007*(1-t),arc=turn*u
        const shade=[.47,.91,1.29,.82,.68,.81][Math.round(t*5)]
        return [side*(.676+radius*6.3*sin(arc)),0,.0167+.003*sin(PI*t)+.001*t,shade,-.006+radius*cos(arc)]
      })
    }
    for(const phi of [-1.25,1.15,2.48,3.71]){
      grid(10,5,'main',(u,t)=>[phi+u*.099,0,.019+.002*sin(PI*u)-.009*(2*t-1)**8,.94,.029-t*.069])
    }
  }else{
    grid(7,84,'trim',(u,t)=>[turn*u,0,.012+.003*sin(PI*t),.78+.2*sin(t*PI),.023-t*.047])
    // Belt tail and folded keeper.
    grid(31,7,'trim',(u,t)=>[.096+u*.22+t*.22,.82*t,.024+.002*sin(u*PI),.94+.06*sin(u*PI)])
    for(const phi of [-1.12,-.58,.54,1.11,2.47,3.81]){
      grid(10,5,'main',(u,t)=>[phi+u*.093,0,.016+.003*sin(PI*t),.94,.032-t*.064])
    }
    for(const side of [-1,1]){
      grid(5,12,'metal',(u,t)=>[lerp(-.207,.207,u),0,.029+.002*sin(t*PI),.84+.36*sin(t*PI),side*(.020+.008*t)])
      grid(9,5,'metal',(u,t)=>[side*(.17+.043*u),0,.03+.002*sin(u*PI),.82+.39*sin(u*PI),.027-.054*t])
    }
    grid(3,8,'metal',(u,t)=>[lerp(-.19,.073,u),0,.031,.92,.002-.004*t])
  }
  }
  const g=new BufferGeometry()
  const p=new Float32BufferAttribute(points,3).setUsage(DynamicDrawUsage)
  const colors=new Float32BufferAttribute(cols,3)
  g.setAttribute('position',p)
  g.setAttribute('color',colors)
  g.setAttribute('uv',new Float32BufferAttribute(uv,2))
  g.setIndex(idx)
  const m=new MeshStandardMaterial({side:DoubleSide,vertexColors:true,roughness:.79})
  m.onBeforeCompile=shader=>{
    shader.vertexShader='varying vec2 clothUV;\n'+shader.vertexShader.replace('#include <uv_vertex>','#include <uv_vertex>\nclothUV=uv;')
    shader.fragmentShader='varying vec2 clothUV;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      float twill=dot(clothUV,vec2(2174.,1699.));
      diffuseColor.rgb*=1.+.056*cos(twill)*(1.-smoothstep(.63,3.1,fwidth(twill)));
      float vent=abs(clothUV.x-.565487);
      float edge=max(.00015,fwidth(clothUV.x));
      float seam=1.-smoothstep(.0004,.0014+edge,vent);
      float stitch=1.-smoothstep(.00034,.00085+edge,abs(vent-.004));
      float thread=cos(clothUV.y*1365.)*(1.-smoothstep(.84,3.4,fwidth(clothUV.y)*1365.));
      float backSeam=smoothstep(.0001,.004,clothUV.y)*(1.-smoothstep(.0018,.011,edge));
      diffuseColor.rgb*=1.+(-.16*seam+stitch*(.035+thread*.09))*backSeam;
    `)
  }
  const mesh=new Mesh(g,m)
  mesh.name='coat-tails'
  mesh.frustumCulled=false
  a.root.add(mesh)
  function tint(dyes){
    const tones=Object.fromEntries(Object.entries(dyes).map(([k,c])=>[k,new Color(c)]))
    for(const [i,q] of vertices.entries()){
      const c=tones[q.tone]||tones.main
      colors.setXYZ(i,c.r*q.shade,c.g*q.shade,c.b*q.shade)
    }
    colors.needsUpdate=true
  }
  tint(apron?{main:'#235048',trim:'#173e34'}:currentColors(a.config,id))
  const sampleLap=skirtSurface(a,vertices)
  const local=(name,v)=>a.root.worldToLocal(a.bones[name].getWorldPosition(v))
  function drape(seated){
    line.sample()
    if(open)for(const side of [-1,1]){
      const join=joins[side]
      if(!join)continue
      line.at(side*part,anchor)
      a.edging.getVertexPosition(join.index,join.delta).sub(anchor)
      join.delta.x-=side*.0018
      join.delta.y+=.0016
      join.delta.z-=.0031
    }
    local('Hips',hip)
    local('LeftLeg',legL)
    local('RightLeg',legR)
    const floor=hip.y-(a.seat?.height||.13)
    const hull=seated&&!apron&&(open||!a.seatSkirt?.visible)?seatDepth(a):null
    if(!seated)room?.sample(hip)
    const step=clamp((legL.z-legR.z)*.53,-.135,.135)
    // A long free hem follows the midpoint of both knees. In an oblique
    // stance, shifting only the nearer panel flares its side seam.
    const kneeShift=(legL.x+legR.x)*.5-hip.x
    const shift=open&&!apron?clamp(kneeShift*1.12,-.058,.058):kneeShift*.64
    for(let i=0;i<vertices.length;i++){
      const {angle,d,r,dy,span,depth,fold,tone}=vertices[i]
      const side=angle<PI?1:-1,front=cos(angle)
      line.at(angle,anchor)
      if(open&&d<.161&&front>.57&&tone!=='lining'){
        const join=joins[side]
        const near=min(angle,turn-angle)-part
        if(join)anchor.addScaledVector(join.delta,(1-s(near,.09,.33))*(1-s(d,.018,.161)))
        anchor.z+=.012*s(d,0,.022)*(1-s(d,.022,.079))*(1-s(near,.12,.31))
      }
      const dropMix=apron||seated?s(d,-.020,seated?.049:.154):coatEase(d)
      const settle=s(d,.106,.50)
      const tip=s(d,.048,drop)
      const arc=angle+side*(open?.037:0)*tip*max(0,front)
      const ripple=fold*dropMix
      const power=apron||seated?1:(open?.855:.815)
      let x=Math.sign(sin(arc))*abs(sin(arc))**power*(span+ripple)+hip.x+shift*settle
      let z=Math.sign(cos(arc))*abs(cos(arc))**power*(depth+ripple)+hip.z+.004+step*settle*sin(arc)
      let y=hip.y+(apron&&a.male?.147:.116)-d+.006*sin(angle*6)*tip
      if(!apron&&!seated){
        const seat=s(d,.006,.126)*(1-s(d,.142,.322))
        z+=max(0,front)*(open?.011*seat:.013*tip)
        x+=.002*sin(arc)*seat
      }
      if(apron)z+=(.017+.01*tip)*max(0,front)
      if(seated){
        if(!open&&!apron&&a.seatSkirt?.visible){
          sampleLap(i,p,anchor,floor)
          continue
        }
        if(hull){
          seatedFront(p,i,vertices[i],anchor,hip,side>0?legL:legR,scale,floor,hull,open)
          continue
        }
        const free=s(d,.031,.204),lap=s(front,-.34,.62)
        {
          const round=clamp(front*1.49,0,1)
          const across=sin(angle)
          const lift=.099+.055*s(d,.007,.19)+.023*tip
          x+=.028*free*lap
          z+=max(0,front)*.120*free
          y=lerp(y,hip.y+lift-.064*across*across+.003*sin(angle*12+d*24),round)
        }
        z-=(.042+.014*free)*s(-front,.02,.69)
        y=max(floor+.002+abs(ripple),y)
      }
      const xx=lerp(anchor.x,x,dropMix)
      let zz=lerp(anchor.z,z,dropMix)
      if(apron&&d>0){
        const protect=s(d,.006,.051)*(1-s(d,.227,.41))
        const outer=hip.z+frontDrop(xx+r*sin(arc)-hip.x)+.006
        zz+=protect*max(0,outer-zz)
      }
      const yy=lerp(anchor.y-d,y,dropMix)+dy
      // Resolve clearance on the base cloth, then lift the welts and
      // folded facings so their relief survives at the moving knee.
      const ease=!seated&&room?room.clearance(xx,yy,zz,hip,d):0
      p.setXYZ(i,xx+ease*(xx-hip.x)+r*sin(arc),yy,zz+ease*(zz-hip.z)+r*cos(arc))
    }
    p.needsUpdate=true
    g.computeVertexNormals()
  }
  a.tails={mesh,tint,drape}
}
