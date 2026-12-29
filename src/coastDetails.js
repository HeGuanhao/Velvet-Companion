import {MathUtils} from 'three'
const {lerp}=MathUtils
const roll=x=>Math.sin(Math.PI*x)

// Panel coordinates are in millimetres on the garment, measured from
// the same neckline as the sleeve block. Lift is measured off the shell.
export function coastDetails(cut,neck,fit,{panel,stud,band,hemAt}){
  if(cut.finish==='palm'){
    const top=neck-133,hem=hemAt(14,931)
    band(0,-14,14,top,hem,2.7)
    band(6,10,12,top-1,hem,4.1)
    for(let y=top-19;y>hem+10;y-=78)stud(0,y,5.75,5.9)
    // Two separately turned leaves. The lower facing narrows towards
    // the placket while the upper leaf rolls over the shoulder seam.
    for(const side of [-1,1]){
      panel(43,14,18,(u,t)=>[
        side*lerp(32+48*u,3+10*u,t),neck-lerp(78+29*u,132+19*u,t),
        3.4+3*roll(u)+3*roll(t),.85+.12*roll(t)
      ],5.3,3)
      panel(43,18,22,(u,t)=>[
        side*(lerp(48+u*25,30+u*65,t)+4*roll(t)),neck-lerp(20+20*u,87+9*u,t),
        7.8+3.4*roll(u)+4.7*roll(t)-3*t*u,.90+.14*roll(t)
      ],8.1,4)
    }
    // A curved pocket bag with twin turned corners and a raised mouth.
    const lip=neck-195
    panel(6,18,21,(u,t)=>[
      (52+94*u)*fit,lip-101*t+13*t**8*Math.abs(2*u-1)**4,
      2.5+2.7*roll(u)*roll(t),.91+.06*roll(u)
    ],4.4,3)
    panel(43,21,5,(u,t)=>[(52+94*u)*fit,lip+3-14*t,4.5+roll(t),.91],4,2)
    return
  }
  if(!cut.trench)return
  const open=cut.trench==='long',joins=[]
  for(const side of [-1,1]){
    const at=(x,y,r,light)=>[side*x*fit,neck-y,r,light]
    // Storm flap sits under the collar. Shaped shoulder, curved corner,
    // its own edge return and a fastening just inside the armscye.
    panel(6,18,19,(u,t)=>at(
      67+84*u+4*roll(t),29+27*u+t*(122-24*u-19*u**6),
      4.5+3*roll(u)+1.7*t,.97+.063*roll(u)-.11*t**9
    ),6.2,5)
    stud(side*132*fit,neck-128,6.2,9.8)
    // Broad notched lapel over a short pointed leaf. These folded
    // returns ride on the same deforming surface as the bodice.
    panel(9,16,22,(u,t)=>at(
      lerp(44+59*u,open?52+14*u:6+5*u,t)+roll(t)*u*19,
      lerp(70+17*u,open?270:224,t),7+7*roll(u)+2.4*roll(t),
      .86+.14*roll(u)-.075*t
    ),9.8,4)
    panel(9,16,14,(u,t)=>at(
      lerp(60+22*u,39+78*u,t)+5*roll(t),24+16*u+t*(78-42*u),
      11+5*roll(u)+3*roll(t),.87+.12*roll(t)
    ),10.5,5)
    if(open){
      // Stitch the hanging facing to this actual skinned row at the waist.
      const placket=panel(0,6,21,(u,t)=>at(51+u*12+6*(1-t),185+t*182,4+2*roll(u),.87+.13*u),4)
      if(placket)joins.push({side,index:placket.at(-1)[0].id})
    }
    for(const y of [215,296]){
      stud(side*fit*(open?89:58),neck-y,8.3,6.6)
    }
  }
  if(!open)band(0,36,41,neck-204,neck-372,2.5)
  return joins
}

// A curved rain shield folds over the back yoke. Its centre tab hangs
// a little lower than the wings, above the drop from the belt.
export function stormYoke(neck,fit,panel,stud){
  const line=(u,t)=>{
    const x=2*u-1,outer=x*x
    const bottom=198-52*outer-23*outer**7+13*Math.exp(-44*outer)
    const offset=lerp(48+16*outer,bottom,t)
    const width=151+13*roll(t)+7*(1-t)
    return [-width*x*fit,neck-offset,2.5+4*t+1.6*roll(u)*t,1.02-.045*t-.09*t**14]
  }
  panel(6,56,17,line,8,4)
  panel(6,56,3,(u,t)=>{
    const [x,y,z]=line(u,1)
    return [x,y+3+t*2.1,z+.65+.6*roll(t),.8+.25*roll(t)]
  },2.3)
  stud(0,neck-189,7.3,11.2)
}

// Trench sleeve keepers are separate surfaces. The axis and axial
// position follow the graded cuff, including when pushed up for a watch.
export function cuffStrap(a,g,row,points,vertex,indices){
  const left=points[0].x>0,name=left?'Left':'Right'
  const wrist=a.rest[name+'Hand'].point
  const dir=a.rest[name+'ForeArm'].point.clone().sub(wrist).normalize()
  const p=g.attributes.position
  const centre=points[0].clone().set(0,0,0)
  for(const pt of points)centre.add(pt)
  centre.divideScalar(points.length)
  const start=centre.clone().sub(wrist).dot(dir)
  if(start>.13||start<-.065)return
  const mid=start+.044
  const out=dir.clone().set(left?1:-1,0,.43).projectOnPlane(dir).normalize()
  const across=dir.clone().crossVectors(dir,out).normalize()
  const samples=[],pt=dir.clone()
  for(const i of new Set(g.index.array)){
    pt.fromBufferAttribute(p,i).sub(wrist)
    const y=pt.dot(dir)-mid
    if(Math.abs(y)>.066)continue
    const x=pt.dot(out),z=pt.dot(across),r=Math.hypot(x,z)
    if(r>.093||r<.014)continue
    samples.push({x:x/r,z:z/r,y,r,i})
  }
  if(samples.length<12)return
  function at(angle,h,offset){
    const x=Math.cos(angle),z=Math.sin(angle)
    let nearest,dist=Infinity,r=0,sum=0
    for(const q of samples){
      const d=.0041*(1-x*q.x-z*q.z)+(h-q.y)**2
      if(d<dist){nearest=q.i;dist=d}
      if(d>.0009)continue
      const w=(1-d/.0009)**3
      r+=w*q.r
      sum+=w
    }
    const radius=(sum?r/sum:.041)+offset
    return [wrist.clone().addScaledVector(dir,mid+h)
      .addScaledVector(out,radius*x).addScaledVector(across,radius*z),[[nearest,1]]]
  }
  function panel(w,h,channel,shape){
    const ids=[]
    for(let j=0;j<=h;j++)for(let i=0;i<=w;i++){
      const u=i/w,t=j/h
      const [angle,y,r,shade]=shape(u,t)
      const [q,weights]=at(angle,y,r)
      const k=ids.length
      ids.push(vertex(q,weights,shade,channel,u,t))
      if(i&&j)indices.push(ids[k-w-2],ids[k-1],ids[k-w-1],ids[k-w-1],ids[k-1],ids[k])
    }
  }
  const tau=Math.PI*2
  // Turn the edges back toward the sleeve, with two stitched margins.
  panel(56,12,42,(u,t)=>[tau*u,(t-.5)*.032,.0046-.0053*(2*t-1)**10,.86+.14*roll(t)])
  for(const side of [-1,1]){
    panel(4,10,0,(u,t)=>[side*.84+.197*(u-.5),(t-.5)*.042,.0074+.0018*roll(u)-.0058*(2*t-1)**8,.93])
    panel(12,5,5,(u,t)=>[(u-.5)*.55,side*(.016+.005*t),.0071+.0025*roll(t),.76+.43*roll(t)])
    panel(5,10,5,(u,t)=>[side*(.228+.082*u),.042*(t-.5),.0071+.0025*roll(u),.76+.43*roll(u)])
  }
  panel(6,3,5,(u,t)=>[-.256+.353*u,.0036*(t-.5),.009,.94+.19*roll(t)])
}
