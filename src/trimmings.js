import {campusFront} from './knitwear.js'
import {tailored} from './surfaces.js'
import {Vector3,MathUtils,CatmullRomCurve3} from 'three'
import {tailoring} from './tailoring.js'
import {coastDetails,stormYoke} from './coastDetails.js'
import {editDetails,hoodBack} from './editDetails.js'
import {seoulDetails} from './seoulDetails.js'
import {eveExtras} from './patterns/eveExtras.js'
import {mensExtras} from './patterns/mensExtras.js'

const {lerp,clamp,smoothstep}=MathUtils
const tau=Math.PI*2
const vec=(x,y,z)=>new Vector3(x,y,z)

// Facing channels share one draw call. 0 outer binding, 1 lapel, 2 return,
// 3 shirt, 4 contrast, 5 metal, 6 shell, 7 zipper teeth, 8 dyed snaps.
// The shell follows the exact cut edge, including irregular spacing at
// UV seams. Ease the outside fold over it, keeping the stitching anchored
// to the original vertices and the back of the stand outside the nape.
function stand(row,pts,cut,vertex,indices){
  const centre=pts.reduce((q,p)=>q.add(p),vec()).divideScalar(pts.length)
  const heel=pts.reduce((a,b)=>a.z<b.z?a:b)
  const rear=heel.z
  const shirt=tailored(cut)
  const curve=new CatmullRomCurve3(pts,true)
  const n=row.length*4,dist=curve.getLengths(n)
  const course=[[0,0,.58],[.06,.0026,.67],[.14,.0041,.86],[.28,.0044,.95],
    [.77,.0045,.94],[.91,.0044,.91],[.975,.0036,.99],[1,.0021,1.04],
    [1,.0003,.84],[.946,-.0012,.64],[.8,-.0016,.48],[.22,-.0023,.39]]
  const span=course.length
  for(let j=0;j<=n;j++){
    const t=j/n,k=Math.floor(j/4)%row.length,f=(j%4)/4
    const a=pts[k],b=pts[(k+1)%row.length]
    const source=[[row[k],1-f],[row[(k+1)%row.length],f]]
    const foot=a.clone().lerp(b,f)
    const pt=curve.getPoint(t)
    const dir=pt.clone().sub(centre).setY(0).normalize()
    const front=pt.z>centre.z
    // Span the dimple over the spine with one continuous, shallow arc.
    // Roll the inside fold and outside wall into the same notch.
    const back=(1-smoothstep(Math.abs(pt.x),.033,.063))*(1-smoothstep(pt.z,rear+.016,rear+.036))
    const nape=Math.min(0,rear-.001+5.6*pt.x*pt.x-pt.z)*back
    const notch=front&&cut.notch?cut.notch[1]*Math.max(0,1-Math.abs(pt.x)/cut.notch[0]):0
    // Ease the two shoulders up to a single rear rim, independent of
    // small height variations between the two halves of the opening.
    const crest=lerp(centre.y,heel.y,.81)
    const wrap=front&&cut.openStand?smoothstep(Math.abs(pt.x),cut.openStand,cut.openStand+.023):1
    const rise=(cut.collar-pt.y+lerp(crest,lerp(pt.y,centre.y,.46),
      smoothstep(pt.z,rear+.009,centre.z+.032)))*wrap-.0015*(1-wrap)
    for(let m=0;m<span;m++){
      const [u,r,light]=course[m]
      const q=foot.clone().lerp(pt,smoothstep(u,0,.34)).addScaledVector(dir,(r+.0017*u)*(.08+.92*wrap))
      q.z+=nape*smoothstep(u,0,.61)
      if(shirt){
        const centreFront=smoothstep(pt.z,centre.z+.014,centre.z+.057)
        q.y+=u*lerp(.0212,.0085,centreFront)
        q.addScaledVector(dir,-.0036*u*(1.-centreFront))
        q.addScaledVector(dir,(r+.0025*u)*.64*centreFront)
      }else q.y+=u*(cut.collar<.012?cut.collar:rise)-notch*u*u
      const i=vertex(q,source,light,shirt?67:17,dist[j]/dist[n],u)
      if(j&&m)indices.push(i-span-1,i-1,i-span,i-span,i-1,i)
    }
  }
}

// Return the cuff around the true sleeve opening at grazing angles.
export function turnback(row,pts,neck,cut,vertex,indices){
  if(neck){
    if(cut.collar)stand(row,pts,cut,vertex,indices)
    return
  }
  const centre=pts.reduce((q,v)=>q.add(v),vec()).divideScalar(pts.length)
  const curve=new CatmullRomCurve3(pts,true)
  const n=pts.length*3
  const axis=vec()
  for(let j=0;j<pts.length;j++){
    const a=pts[j].clone().sub(centre),b=pts[(j+1)%pts.length].clone().sub(centre)
    axis.add(a.cross(b))
  }
  axis.normalize()
  if(axis.x*centre.x<0)axis.negate()
  const radius=cut.edge?.0036:.0027
  let first
  const course=[[-.75,0,.54],[-.72,.85,.77],[-.42,1,.86],[.16,1,.95],[.29,.69,.94],[.32,.0,.79],[.24,-.87,.58],[-.45,-.77,.42]]
  for(let j=0;j<n;j++){
    const t=j/n,a=Math.floor(j/3),f=(j%3)/3
    const pt=curve.getPoint(t)
    const dir=pt.clone().sub(centre)
    dir.addScaledVector(axis,-dir.dot(axis))
    dir.normalize()
    const source=[[row[a],1-f],[row[(a+1)%row.length],f]]
    for(const [k,[u,v,shade]] of course.entries()){
      const q=pt.clone().addScaledVector(dir,radius*v)
      q.addScaledVector(axis,u*(cut.edge?.011:.009))
      const kind=cut.lapel||cut.finish==='cardigan'?3:0
      const id=vertex(q,source,shade,kind,t,u)
      if(!j&&!k)first=id
      if(k){
        const b=first+((j+1)%n)*course.length+k
        indices.push(id-1,b-1,id,id,b-1,b)
      }
    }
  }
}
// Follow the complete pattern opening, even where the back is longer.
// Top lip, rib band and inner turn use the same anchors as the hem.
export function ribHem(ids,pts,height,vertex,indices,zipped=false,waist=false){
  const arc=new CatmullRomCurve3(pts,true)
  const centre=pts.reduce((a,b)=>a.add(b),vec()).multiplyScalar(1/pts.length)
  const section=waist?[[-.16,-.007,.55],[-.2,-.003,.77],[-.18,.001,.86],[-.08,.002,.97],
    [.06,.002,.81],[.23,.0026,1.02],[.76,.003,.99],[.87,.003,.87],[.94,.0026,.93],
    [1,.0015,.72],[1.02,-.003,.64]]:[[-.11,-.002,.61],[-.07,.001,.84],[.01,.0025,.91],[.1,.001,.76],
    [.2,.0005,.92],[.84,-.002,.86],[.95,-.002,.76],[1,-.003,.74],[1,-.006,.58],
    [.94,-.008,.52],[.65,-.008,.46],[-.04,-.007,.45]]
  const n=ids.length*3
  for(let j=0;j<=n;j++){
    const t=j/n,k=Math.floor(j/3),f=(j%3)/3
    const bind=[[ids[k%ids.length],1-f],[ids[(k+1)%ids.length],f]]
    const mid=arc.getPoint(t),outward=mid.clone().sub(centre).setY(0).normalize()
    for(const [i,[u,r,light]] of section.entries()){
      const q=mid.clone().addScaledVector(outward,r)
      q.y-=u*height
      const id=vertex(q,bind,light,waist?16:15,t,u)
      if(i&&j){
        const a=id-section.length
        indices.push(a-1,id-1,a,a,id-1,id)
      }
    }
  }
  if(!zipped)return
  // Extend the tape, alternating teeth and stop over the elastic band.
  const near=ids.map((id,k)=>({id,p:pts[k]})).filter(e=>e.p.z>centre.z)
  const l=near.filter(e=>e.p.x<=0).sort((a,b)=>b.p.x-a.p.x)[0]
  const r=near.filter(e=>e.p.x>=0).sort((a,b)=>a.p.x-b.p.x)[0]
  if(!l||!r)return
  const f=clamp(-l.p.x/((r.p.x-l.p.x)||1),0,1)
  const bind=[[l.id,1-f],[r.id,f]],mid=l.p.clone().lerp(r.p,f)
  const rows=2*Math.ceil(height/.005)
  for(let j=0;j<=rows;j++)for(let i=0;i<4;i++){
    const u=j/rows,stop=j>=rows-2
    const wave=(j%2)*(i===1?1:-1)
    const point=mid.clone()
    point.x=(i-1.5)*(stop?.0031:.0022)
    point.y-=(u-.09)*height
    // Follow the inward roll of the ribbing. Bury both outer rails
    // so the fastening stays attached when viewed from the side.
    point.z+=lerp(.0035,-.0009,u)+(!i||i===3?-.0031:.00056*wave)
    const id=vertex(point,bind,stop?.7:.85+.13*wave,7,i/3,u)
    if(j&&i)indices.push(id-5,id-1,id-4,id-4,id-1,id)
  }
}

// Keep the knot and its two folded wings bound to the same shirt stud so
// looking sideways can't stretch the bow or split it at the centre seam.
function dressBow(neck,project,vertex,indices){
  const h=neck-.047
  const pin=project(0,h,true)
  if(!pin)return
  let depth=pin.z
  for(const x of [-.027,-.015,.015,.027])
    depth=Math.max(depth,project(x,h,true)?.z??depth)
  const add=(x,y,z,shade,s,t)=>vertex(vec(x*.001,h+y*.001,depth+z*.001),pin.source,shade,38,s,t)
  const rounded=v=>Math.sign(v)*Math.abs(v)**.54
  // Close the leaf around a horizontal loop. An inset at the base of
  // each wing gives the pinched silk a fold that fades toward the tip.
  for(const side of [-1,1]){
    const rows=22,n=40
    for(let j=0;j<=rows;j++){
      const t=j/rows,r=2*t-1
      for(let i=0;i<=n;i++){
        const a=i*tau/n,u=(1-rounded(Math.cos(a)))*.5
        const x=side*(6+u*(48-1.8*r*r)+.68*r)
        const height=6.3+12.2*(1-(1-u)**1.74)+.86*side*(u-.26)
        const y=height*r+0.84*u*side+.65*Math.sin(4*u)
        const dip=Math.exp(-((r-.09*side)**2)/.063)
        const bend=3.4+3.6*Math.sin(Math.PI*u)-3*u*u
        const shade=.78+.135*u+.08*Math.sin(a)-.28*dip*(1-u)
        const z=3.85+bend+3.45*rounded(Math.sin(a))-4.7*(1-u)*dip-.65*r*r
        const id=add(x,y,z,shade,u,t)
        if(j&&i){
          const b=id-n-1
          if(side>0)indices.push(b-1,b,id,b-1,id,id-1)
          else indices.push(b-1,id,b,b-1,id-1,id)
        }
      }
    }
  }
  // The centre band wraps front to back around both wing roots.
  const n=32
  for(let k=0;k<=14;k++)for(let i=0;i<=n;i++){
    const a=i*tau/n,r=k/7-1
    const x=10.1*rounded(Math.cos(a))*(1+.107*r*r)
    const y=r*(8.85-.82*Math.cos(a)**2)+.079*x
    const z=4.5+10.2*rounded(Math.sin(a))-.62*r*r
    const id=add(x,y,z,.93-.092*r*r,i/n,k/14)
    if(i&&k){
      const b=id-n-1
      indices.push(b-1,id,b,b-1,id-1,id)
    }
  }
}

// Project narrow panels, gussets and fasteners on the fitted shell. Every
// point gets the bone weights at its supporting triangle. A separate return
// turns back into the shell and closes the edge, even on a bent torso.
export function notions(a,cut,project,vertex,indices,rear=false){
  const out=rear?-1:1
  const name=cut.finish||cut.cut,neck=a.rest.Neck.point.y*1000
  const xScale=1+.062*(a.config.build||0)
  const point=(x,y)=>project(x*.001,y*.001,true)
  const V=(x,y,z)=>vec(x*.001,y*.001,z)
  const wall=(a,b,kind,depth)=>{
    const c=vertex(a.q,a.src,.64,kind,0,0),d=vertex(b.q,b.src,.64,kind,0,0)
    vertex(a.q.clone().add(vec(0,0,-out*depth)),a.src,.32,kind,0,0)
    vertex(b.q.clone().add(vec(0,0,-out*depth)),b.src,.32,kind,0,0)
    indices.push(c,d,c+2,c+2,d,d+2)
  }
  function panel(kind,width,height,coords,depth=3.1,press=0){
    const grid=[]
    for(let j=0;j<=height;j++){
      const row=[]
      for(let k=0;k<=width;k++){
        const t=j/height,s=k/width
        const [x,y,r,shade=1]=coords(s,t)
        const q=point(x,y)
        if(!q)return
        row.push({q:V(x,y,q.z+out*r*.001),src:q.source,shade,s,t})
      }
      grid.push(row)
    }
    // Press a structured panel over discontinuities in the underlying cloth
    // (e.g. the old pocket, collar or knot). Keep its exact weight anchors.
    for(let i=0;i<press;i++){
      const z=grid.map(row=>row.map(p=>p.q.z))
      for(let j=0;j<=height;j++)for(let k=0;k<=width;k++){
        const p=grid[j][k],y=z[j]
        const along=((y[k-1]??y[k])+(y[k+1]??y[k]))*.5
        const across=((z[j-1]?.[k]??y[k])+(z[j+1]?.[k]??y[k]))*.5
        const smooth=.4*along+.4*across+.2*y[k]
        p.q.z=rear?Math.min(y[k]+.00078,smooth):Math.max(y[k]-.00078,smooth)
      }
    }
    for(let j=0;j<=height;j++)for(let k=0;k<=width;k++){
      const row=grid[j],p=row[k]
      p.id=vertex(p.q,p.src,p.shade,kind,p.s,p.t)
      if(j&&k){
        const x=grid[j-1][k-1].id,y=grid[j-1][k].id,z=row[k-1].id
        indices.push(x,z,y,z,p.id,y)
      }
    }
    for(let j=1;j<=height;j++)for(const k of [0,width])wall(grid[j-1][k],grid[j][k],kind,depth*.001)
    for(let k=1;k<=width;k++)for(const j of [0,height])wall(grid[j][k-1],grid[j][k],kind,depth*.001)
    return grid
  }
  function stud(x,y,r,lift=4,kind=5,snap=false){
    const anchor=point(x,y)
    if(!anchor)return
    const n=r>=6?20:14
    // Flat base, bevel, polished raised lip and a recess for the thread.
    const rings=[[.84,-lift,.43],[1,-.56,.68],[1,.81,.84],[.88,1.34,1.17],[.72,1.12,.86],
      [.67,.41,.65],[.36,snap?1.1:.59,.86],[.01,snap?1.42:.66,.97]]
    let first
    const support=anchor.source
    const slope=clamp(((point(x,y+4)?.z??anchor.z)-(point(x,y-4)?.z??anchor.z))/.008,-.6,.6)
    const slant=kind===28?clamp(((point(x+4,y)?.z??anchor.z)-(point(x-4,y)?.z??anchor.z))/.008,-.71,.71):0
    for(let j=0;j<n;j++){
      const angle=j*tau/n
      for(const [k,[scale,h,shade]] of rings.entries()){
        const dx=Math.cos(angle)*r*scale,dy=Math.sin(angle)*r*scale
        const p=V(x+dx,y+dy,anchor.z+(out*(lift+h)+dy*slope+dx*slant)*.001)
        const id=vertex(p,support,shade,kind,.5+dx/(2*r),.5+dy/(2*r))
        if(!j&&!k)first=id
        if(k){
          const next=first+((j+1)%n)*rings.length+k
          indices.push(id-1,next-1,id,id,next-1,next)
        }
      }
    }
  }
  if(!rear&&cut.id==='top_jacket')mensExtras(cut,neck,xScale,{panel,rear})
  if(!cut.gender&&cut.layer!=='lower'&&eveExtras(cut,neck,xScale,{panel,rear}))return
  if(rear&&cut.hood)return hoodBack(neck,xScale,panel)
  if(rear)return stormYoke(neck,xScale,panel,stud)
  const roll=(u,a=1)=>a*Math.sin(u*Math.PI)
  const band=(kind,x0,x1,top,base,lift=2)=>panel(kind,6,Math.ceil((top-base)/9),
    (u,t)=>[lerp(x0,x1,u),lerp(top,base,t),lift+roll(u),.76+roll(u,.17)],lift+1.1)
  // Continue an exposed tape to the actual lower edge. Sample the centre
  // and both corners, leaving the bottom just inside the turn of the hem.
  function hemAt(width,fallback){
    const {p,g}=a.fabric[0],ids=g.index.array
    const heights=[Infinity,Infinity,Infinity]
    for(let i=0;i<ids.length;i+=3){
      const start=ids[i]
      if(p.getY(start)>1.15||p.getZ(start)<.046||Math.abs(p.getX(start))>.145)continue
      for(let j=0;j<3;j++){
        const a=ids[i+j],b=ids[i+(j+1)%3]
        const xa=p.getX(a),dx=p.getX(b)-xa
        if(Math.abs(dx)<1e-7)continue
        for(let k=0;k<3;k++){
          const t=((k-1)*width*.001-xa)/dx
          if(t<0||t>1)continue
          heights[k]=Math.min(heights[k],lerp(p.getY(a),p.getY(b),t))
        }
      }
    }
    return Math.min(fallback,Math.max(...heights)*1000+1.7)
  }
  if(name==='top_tux')dressBow(a.rest.Neck.point.y,project,vertex,indices)
  tailoring(name,neck,xScale,{panel,stud})
  seoulDetails(cut,neck,xScale,{panel,stud,band,hemAt})
  if(cut.finish==='campus'&&campusFront(a,cut,project,vertex,indices,stud))return
  if(cut.edition)editDetails(cut,neck,xScale,{panel,stud,band,hemAt})
  const joins=coastDetails(cut,neck,xScale,{panel,stud,band,hemAt})
  if(cut.trench)a.coatJoins=joins
  if(a.config.workRole==='coffee'&&a.config.workwear!=='own'&&cut.layer!=='lower'){
    const top=neck-128,waist=neck-369,w=(a.male?122:107)*xScale
    panel(40,28,29,(u,t)=>{
      const x=(2*u-1)*(w+14*t*(1-t)+9*t)
      return [x,lerp(top,waist,t),7+3*roll(t)+2*roll(u),.99]
    },6,5)
    for(const side of [-1,1]){
      stud(side*(w-16),top-22,5.07,16.5,35,true)
    }
    panel(40,14,11,(u,t)=>[10+71*u,top-68-66*t+8*u**10*t,15+roll(u,2),.86],7,5)
    panel(41,9,4,(u,t)=>[31+52*u,top-48-13*t,14.2,.87],6)
  }
  if(name==='polo'||name==='resort'){
    const polo=name==='polo'
    const top=polo?1329:1394,hem=polo?1207:936
    band(polo?0:6,-14,14,top,hem)
    band(4,10.5,13,top,hem,3.15)
    for(let y=top-19;y>hem+9;y-=polo?42:74)stud(0,y,polo?5.2:6,4.8,5)
    if(!polo){
      for(const side of [-1,1]){
        panel(0,6,14,(u,t)=>[side*(lerp(7,45,t)+13*u),1394+46*t-6*u,2.9+roll(u),.88],4,3)
      }
      // Chest pocket with folded top edge and rounded lower corners.
      panel(6,18,21,(u,t)=>{
        const lip=13*Math.pow(Math.abs(2*u-1),6)
        const x=(68+u*86)*xScale,y=1322-99*t+lip*t
        return [x,y,3.1+roll(t,1.8)*roll(u),.835+roll(t,.09)]
      },3.6,3)
      panel(0,16,5,(u,t)=>[(68+86*u)*xScale,1322-13*t,5.1+roll(t),.86],3.1,3)
      panel(4,18,2,(u,t)=>[(68+86*u)*xScale,1319-2.1*t,6.9,.87],2.3,3)
    }
  }
  if(name==='jacket'){
    // The field coat already carries four turned flaps on the scan.
    // Seat each closure on its own surface, following the pocket pitch.
    for(const side of [-1,1])for(const chest of [true,false]){
      const x=side*(chest?106:117)*xScale,h=chest?1237:1010
      stud(x,h+6,5.85,2.8,5,true)
    }
  }
  if(name==='riviera'){
    band(0,-9,9,1261,1152)
    for(const y of [1243,1210,1177])stud(0,y,4.9,4.5,5)
  }
  if(name==='top_shirt'||name==='blouse'||name==='top_blazer'){
    const men=name==='top_shirt',suit=name==='top_blazer'
    const start=men?1400:suit?1355:1269
    const end=men?962:suit?1120:983
    const radius=men?6:suit?4.4:5
    band(suit?3:6,men?-14:-10,men?14:10,start,end)
    if(name==='blouse'){
      for(const side of [-1,1])band(6,side*7.3-.72,side*7.3+.72,start-1,end,3.46)
    }
    for(let y=men?987.5:suit?1127.5:1040;y<=start;y+=men?89:suit?41:58)
      stud(0,y,radius,4,suit?5:8)
  }
  if(name==='varsity'||name==='boucle'||name==='cardigan'){
    const sport=name==='varsity',knit=name==='cardigan'
    const start=sport?neck-36:knit?1242:1276,end=sport?958:knit?954:1000
    const width=sport?15:knit?18:12
    band(0,-width,width,start,sport||knit?hemAt(width,end):end,2.7)
    if(knit){
      // Inner poplin shirt has its own raised button stand. Taper the
      // hidden end into the knit V instead of painting lines across it.
      panel(3,8,20,(s,t)=>{
        const width=12.5-6.1*smoothstep(t,.736,1)
        return [(2*s-1)*width,1404-t*139,1.52+roll(s,.84),.82+roll(s,.082)]
      },2.7,3)
      for(const y of [1378,1316])stud(0,y,5,3.97,5)
    }
    for(let y=sport?start-13-6*76:knit?974:1048;y<start;y+=sport?76:knit?77:62)
      stud(0,y,knit?8.6:7.5,5.5,sport?4:5,!knit)
    for(const side of [-1,1]){
      if(sport){
        // Project a double welt, its recessed opening and two folded lips
        // from one centreline. The end stitches share these anchors.
        const pocket=(u,t,lift,shade)=>[
          side*(104+58*t+u*23)*xScale,1170-134*t+u*9,lift,shade]
        panel(18,8,22,(s,t)=>pocket(s-.5,t,1.95,.64),3.1)
        for(const half of [-1,1])panel(19,5,24,(s,t)=>{
          const slit=.045*smoothstep(t,0,.043)*(1-smoothstep(t,.957,1))
          return pocket(half*(slit+(.50-slit)*s),t,3.4+roll(s,1.1),.76+roll(s,.20))
        },4.8)
      }
      if(knit)panel(0,9,35,(s,t)=>{
        const join=smoothstep(t,0,.115)*(1-smoothstep(t,.914,1))
        const width=16+9*join-9*(1-smoothstep(t,0,.145))
        return [side*((1-t)*76+s*width)*xScale,1456-214*t,join*(2.35+roll(s,1.7))-.6,.76+roll(s,.18)]
      },3.4,4)
      if(name==='boucle'){
        panel(0,13,4,(s,t)=>[(54+s*81)*side*xScale,1180-t*20,2+roll(s,1.9)+3*t,.91-t*.18],6)
        stud(side*95*xScale,1171,6.5,7.5,5,true)
      }
    }
  }
  if(name==='apex'||name==='circuit'||name==='sprint'){
    const high=name==='apex',crop=!!cut.cropBelow
    const top=high?neck-34:neck-(crop?124:119)
    const bottom=high?hemAt(11,947):crop?neck-cut.cropBelow*1000+4:1024
    if(crop)for(const side of [-1,1]){
      const collar=(u,t,lift=0)=>[side*(3+60*t+u*(17+8*t))*xScale,top-4+116*t+5*t*u,
        3.6+roll(u,1.9)+t*.9+lift,.78+roll(u,.15)]
      panel(0,10,20,collar,4.3,3)
      panel(4,3,18,(u,t)=>collar(.74+u*.119,t,.98),1.4,3)
    }
    for(const side of [-1,1]){
      // Split tape, interleaving metal teeth and narrow piping along a
      // slant pocket. The small parts stay in one bound mesh.
      band(0,side*1.2,side*11,top,bottom)
      const teeth=Math.floor((top-bottom)/5)
      panel(7,4,teeth*2,(u,t)=>{
        const alt=(Math.round(t*teeth*2)+(side>0?1:0))%2
        return [side*(.24+u*3.6),lerp(top,bottom,t),3.4+.82*alt+roll(u,.35),.55+.39*alt]
      })
      const length=high?132:crop?69:101
      const x=t=>high?144-40*t:crop?124-34*t:100-30*t
      const y=t=>neck-(high?293:crop?198:264)-length*t
      panel(0,5,21,(s,t)=>[side*(x(t)+15*(s-.5))*xScale,y(t),2.3+roll(s,1.6),.87],4.2,4)
      panel(7,3,20,(s,t)=>[side*(x(t)+2*(s-.5))*xScale,y(t),4.28+roll(s,.5),.66],3.8,4)
      // Bind a turned pocket end to the host cloth at both corners. Its
      // tip and short pull use the slope of this particular zip opening.
      for(const end of [.025,.975])panel(0,5,3,(u,t)=>[
        side*(x(end)+16*(u-.5))*xScale,y(end)+3.4*(t-.5),4.77+roll(t,.6),1.23],2.81)
      panel(7,4,7,(u,t)=>{
        const along=.058+13/length*t
        return [side*(x(along)+5*(u-.5)-2.4*t)*xScale,y(along),5.36+roll(u,.7)+t*1.9,.73+roll(u,.21)]
      },2.6,2)
    }
    if(high)panel(7,5,4,(u,t)=>[(u-.5)*9,bottom+7.4-t*7,4.8+roll(u,.6),.67+.17*t],3)
    const y=top-8
    // Slider and a small open-ended metal handle tilted away from the tape.
    panel(7,6,6,(s,t)=>[15*(s-.5),y+7-15*t,7+roll(s,2.7),.81+roll(s,.17)],6)
    for(const side of [-1,1]){
      panel(7,3,8,(s,t)=>[2.3*t+side*(2.1+s*2.9),y-23*t,8+6*t+roll(s),.92],2)
    }
    panel(7,5,3,(s,t)=>[2.3+10*(s-.5),y-20-4*t,13.7+roll(t),.78],2.1)
  }
  if(cut.sailor){
    for(const side of [-1,1]){
      const cloth=(u,t,offset=0)=>{
        const w=(41+22*Math.sin(t*Math.PI))*(1-.78*t)
        const x=side*(60-59*t+w*u)*xScale
        const y=neck-28-109*t+15*u*(1-t)
        return [x,y,4+3*roll(u)+offset,.78+.13*roll(u)]
      }
      panel(0,10,25,cloth,4.5)
      for(const line of [.73,.87])panel(6,2,23,(s,t)=>cloth(line+s*.052,t,.87),1.4)
      // Pleated bow, free tips and knot rest against the facing.
      panel(4,7,10,(s,t)=>[side*(4+55*t),neck-137+(s-.5)*(17+25*t)+9*t,
        10+7*roll(t)+2*Math.sin(s*tau),.76+.14*Math.sin(s*tau)+.1*t],4)
      panel(4,7,14,(s,t)=>[side*(4+25*t+s*17),neck-141-79*t+10*t*Math.abs(2*s-1),
        6+3*roll(s)+3*t,.73+roll(s,.18)],3)
    }
    panel(4,8,8,(s,t)=>[(s-.5)*24,neck-125-t*26,12+9*roll(s)+roll(t,2),.91],7)
  }
}
