import * as T from 'three'
import {fitKnit} from './hosiery.js'
import {lowerCut,bareCalf} from './garments.js'

// A left last, in millimetres, with positive X towards the outside of the foot.
// The heel, arch, ball and toe are different sections, not a scaled capsule.
// Z, half-width, medial shift, instep height and feather height above the floor.
const shapes={
  oxford:[
    [-66,0,0,70,70],[-63,18,0,88,68],[-50,34,0,96,65],[-25,42,0,102,64],
    [5,42,0,106,61],[34,40,-1,108,57],[57,40,-2,103,51],[81,43,-3,89,46],
    [108,50,-3,73,40],[132,55,-2,62,37],[156,54,-2,54,35],[179,48,-4,49,34],
    [200,37,-7,43,32],[215,25,-9,39,32],[222,12,-10,35,32],[225,0,-10,31,31]],
  derby:[
    [-65,0,0,71,71],[-62,19,0,90,69],[-49,36,0,99,66],[-25,42,0,107,65],
    [5,43,0,111,62],[34,42,-1,111,58],[57,40,-3,106,54],[81,45,-3,93,48],
    [108,52,-3,76,43],[132,55,-2,64,39],[156,55,-2,59,37],[178,51,-4,55,36],
    [197,42,-6,52,36],[209,32,-8,47,36],[216,18,-9,43,38],[218,0,-9,39,39]],
  boot:[
    [-67,0,0,91,91],[-64,24,0,116,87],[-48,40,0,129,82],[-25,45,0,131,78],
    [5,46,0,132,73],[30,44,-1,131,68],[51,43,-2,119,61],[77,47,-3,101,57],
    [104,53,-4,85,50],[131,56,-3,75,46],[155,57,-3,72,44],[176,55,-4,69,44],
    [194,48,-5,66,44],[209,36,-6,61,44],[217,19,-7,57,47],[221,0,-7,51,51]],
  trainer:[
    [-70,0,0,83,83],[-66,22,0,105,79],[-51,39,0,113,75],[-25,45,0,119,72],
    [5,45,0,120,69],[34,44,-1,123,65],[57,45,-3,114,60],[81,49,-4,101,56],
    [109,54,-3,87,51],[130,57,-2,76,47],[153,57,-2,70,45],[175,55,-3,66,44],
    [194,48,-5,63,45],[207,36,-6,59,46],[215,21,-7,56,48],[218,0,-7,51,51]]
}

const specs={
  shoes03:{cut:'boot',leather:'#292629',trim:'#1d1a1c',edging:'#504339',welt:'#654d3b',sole:'#19171a',laces:'#282323',thread:'#ac9072',metal:'#a08d73',rough:.39},
  shoes04:{cut:'oxford',leather:'#211f24',trim:'#17151b',edging:'#3b3538',welt:'#3d3030',sole:'#17151a',laces:'#171419',thread:'#8e7968',metal:'#827463',rough:.314},
  shoes01:{cut:'derby',leather:'#994e29',trim:'#753518',edging:'#542a1b',welt:'#5c3023',sole:'#301e1b',laces:'#472118',thread:'#e3b37e',metal:'#bf9464',rough:.35},
  shoes05:{cut:'trainer',leather:'#bcb7b0',trim:'#e5ddcf',edging:'#9e8870',welt:'#e6e1d7',sole:'#89654a',laces:'#fffaf0',thread:'#f8ebdf',metal:'#a78e74',rough:.59},
  shoes06:{cut:'trainer',leather:'#51637b',trim:'#243247',edging:'#9caebe',welt:'#d9dfdf',sole:'#222734',laces:'#ecf0eb',thread:'#a4bfce',metal:'#dde1e2',rough:.56},
}
const v=(x=0,y=0,z=0)=>new T.Vector3(x,y,z)
const {lerp,smoothstep,clamp}=T.MathUtils
const sideSigns=[-1,1]
const TAU=Math.PI*2

function builder(){
  const vertices=[],styles=[],indices=[],colors=[]
  function vertex(p,m,s=0,light=1){
    vertices.push(p.x,p.y,p.z)
    colors.push(m.tint.r*light,m.tint.g*light,m.tint.b*light)
    styles.push(m.finish,m.rough,m.metal,s)
  }
  function grid(u,v,sample,material){
    for(let j=0;j<=v;j++)for(let i=0;i<=u;i++){
      const a=vertices.length/3,b=a-u-1
      vertex(sample(i/u,j/v),material)
      if(i&&j)indices.push(a,b,b-1,a,b-1,a-1)
    }
  }
  function include(g,m,span=0){
    const first=vertices.length/3
    const {position,uv}=g.attributes,p=v()
    for(let j=0;j<position.count;j++)vertex(p.fromBufferAttribute(position,j),m,span*uv.getX(j))
    for(const idx of g.index.array)indices.push(first+idx)
    g.dispose()
  }
  function pipe(points,r,m,quality=6){
    const c=new T.CatmullRomCurve3(points)
    const length=c.getLength()
    include(new T.TubeGeometry(c,Math.max(points.length-1,Math.ceil(length/(r<1?6:4))),r,quality,false),m,length)
  }
  function disk(p,normal,r,h,m){
    const g=new T.SphereGeometry(r,12,6)
    g.scale(1,1,h/r)
    g.applyQuaternion(new T.Quaternion().setFromUnitVectors(v(0,0,1),normal))
    include(g.translate(p.x,p.y,p.z),m)
  }
  function ring(p,normal,r,d,m){
    const g=new T.TorusGeometry(r,d,6,16)
    g.applyQuaternion(new T.Quaternion().setFromUnitVectors(v(0,0,1),normal))
    include(g.translate(p.x,p.y,p.z),m)
  }
  return {vertices,styles,indices,colors,grid,pipe,disk,ring}
}

const finish=(color,rough=.67,id=0,metal=0)=>({tint:new T.Color(color),rough,finish:id,metal})
const range=(n,map)=>Array.from({length:n+1},(_,i)=>map(i/n))

export function lastPattern(id,long){
  const kit=builder()
  const {grid,pipe,ring,disk}=kit
  const spec=specs[id],cut=spec.cut,profile=shapes[cut]
  const boot=cut==='boot',sport=cut==='trainer',brogue=cut==='derby',formal=!boot&&!sport
  const blue=id==='shoes06'
  const hide=finish(spec.leather,spec.rough,sport?4:boot?2:1)
  const cap=finish(spec.trim,sport?.55:spec.rough-.055,sport?3:1)
  const trim=finish(spec.edging,sport?.68:.49,sport?3:2)
  const rubber=finish(spec.sole,.79,5),welt=finish(spec.welt,sport?.68:.49,5)
  const weltEdge=finish(sport?'#f2eddf':boot?'#382e29':brogue?'#975938':'#31252a',.54,5)
  const thread=finish(spec.thread,.68,6),cord=finish(spec.laces,.73,7)
  const metallic=finish(spec.metal,.265,0,.85),shadow=finish('#110f13',.93)
  const dark=finish(brogue?'#3e1f16':sport?(blue?'#152437':'#7f7367'):'#100e10',.81)
  const pad=finish(blue?'#a9c4d1':sport?'#dad2c5':'#211d20',.65,4)
  function section(t){
    t=clamp(t,0,15)
    const i=Math.min(14,Math.floor(t)),u=t-i
    const a=profile[Math.max(i-1,0)],b=profile[i],c=profile[i+1],d=profile[Math.min(i+2,15)]
    return b.map((q,j)=>q+.5*u*(c[j]-a[j]+u*(2*a[j]-5*q+4*c[j]-d[j]+u*(-a[j]+3*q-3*c[j]+d[j]))))
  }
  const arch=t=>Math.exp(-Math.pow((t-6.1)/1.66,2))
  const toe=t=>smoothstep(t,10,15)
  const rise=t=>(boot?7:sport?12:8)*toe(t)
  function footbed(t){
    const heel=1-smoothstep(t,3.5,9.3)
    return (formal?13:boot?26:25)+(formal?19:boot?9:blue?17:14)*heel+rise(t)
  }
  function sole(t){
    return (formal?1+20*(1-smoothstep(t,4.2,8.5)):boot?7+2*arch(t):6+5*arch(t))+rise(t)
  }
  function last(t,u,extra=0){
    const [z,w,offset,top,edge]=section(t)
    const sign=Math.sign(u),f=Math.abs(u),theta=Math.min(1,f)*Math.PI*.5
    const round=Math.max(0,Math.cos(theta))
    const low=smoothstep(f,.95,1.4)
    const x=offset+sign*(w-(sign<0?3:0)*arch(t)) * Math.sin(theta)
    const y=f<=1?edge+(top-edge)*Math.pow(round,.85):lerp(edge,footbed(t),Math.min(1,(f-1)/.4))
    const fold=Math.exp(-Math.pow((t-8.31)/.82,2))
    const wave=z*.315+x*.062-.00128*x*x
    const wrinkle=(sport?.41:.85)*(Math.sin(wave)+.51*Math.cos(1.81*wave))*fold
    const lip=smoothstep(w,0,15)
    const width=x+sign*((low*.42+extra)*Math.sin(theta))*lip
    // Brogued leather bends behind the cap. A small asymmetric roll on
    // the outer vamp follows the break at the little toe.
    const breakIn=brogue?.43*Math.exp(-Math.pow((t-8.67+.19*x/40)/.31,2)):0
    const height=y+(wrinkle-breakIn)*round+extra*round*lip
    const scar=(t<4?-1:1)*(1-lip)
    return v(width,height,z+extra*(toe(t)-1+smoothstep(t,0,2))+scar*.76*Math.sin(low*3.14159))
  }
  function across(t,u,extra=0){
    const p=last(t,u,extra)
    if(Math.abs(u)>.99)return v(Math.sign(u),.06,0).normalize()
    return new T.Vector3().crossVectors(last(t+.019,u).sub(p),last(t,u+.01).sub(p)).normalize()
  }
  function rim(t,sign,width,height){
    const [z,w,c]=section(t)
    const angle=1.571*((1-smoothstep(t,0,3))+smoothstep(t,11,15))
    const end=t<3?-1:1
    return v(c+sign*(w+Math.cos(angle)*width-(sign<0?3:0)*arch(t)),height,z+end*Math.sin(angle)*width)
  }
  function loop(t,width,height){
    return rim(t<.5?t*30:30-t*30,t<.5?1:-1,width,height)
  }
  // Rolled layers of leather, foam and rubber around the sole.
  function band(lo,hi,w0,w1,m){
    grid(144,3,(u,a)=>{
      const t=15-30*Math.abs(u-.5)
      return loop(u,lerp(w0,w1,a)+.31*Math.sin(Math.PI*a),lerp(lo(t),hi(t),a))
    },m)
  }
  function basePlane(start,end,y,width,m){
    grid(12,Math.max(6,Math.ceil((end-start)*5)),(a,b)=>{
      const t=lerp(start,end,b)
      return rim(t,-1,width,y(t)).lerp(rim(t,1,width,y(t)),a)
    },m)
  }
  const out=boot?6.9:sport?6.1:5.1
  const level=offset=>t=>footbed(t)+offset
  band(sole,level(-5.6),out-1,out,rubber)
  if(sport){
    band(t=>sole(t)+2,level(-4),out+.3,out,welt)
    band(t=>sole(t)+4.4,t=>sole(t)+5.6,out+.67,out+.67,trim)
  }
  band(level(-6),level(-2),out+.3,out+.5,weltEdge)
  band(level(-2),level(.9),out+.5,out-.4,welt)
  basePlane(0,15,level(.87),out-.35,welt)
  basePlane(0,15,sole,out-1,rubber)
  pipe(range(150,u=>loop(u,out-1.76,footbed(15-30*Math.abs(u-.5))+1.24)),sport?.54:.71,thread)
  if(formal||boot){
    // Distinct block heel with a recessed waist and stacked leather edge.
    const end=boot?4.65:4.31
    grid(80,6,(u,a)=>{
      const t=u<.5?u*2*end:(1-u)*2*end
      return rim(t,u<.5?1:-1,out-3+a*1.6,lerp(0,sole(t)+.1,a))
    },welt)
    grid(2,4,(u,a)=>rim(end,-1,out-3+a*1.6,a*sole(end)).lerp(rim(end,1,out-3+a*1.6,a*sole(end)),u),rubber)
    basePlane(0,end,()=>.1,out-3,rubber)
    for(let i=0;i<(boot?1:5);i++){
      const height=3+3.4*i
      pipe(range(66,u=>rim(end*(1-Math.abs(2*u-1)),u<.5?1:-1,out-2.6+height*.084,height)),i?.41:1.24,i?weltEdge:rubber)
    }
  }
  if(boot||sport){
    // Sculpt the lugs along the actual outline. Two interlocking rows leave
    // visible drainage channels, with an inset at the arch and rolled edges.
    const insert=finish(boot?'#423732':blue?'#65819c':'#bf8e60',.86,5)
    const grip=finish(boot?'#221f20':blue?'#343846':'#966e4c',.84,5)
    function lug(t,sign,u0,u1,length,lean,m,depth){
      const point=(x,z,bevel)=>{
        const r=lerp(u0,u1,.5+(x-.5)*(1-.13*bevel))
        const step=t+lean*(x-.5)+(z-.5)*length*(1-.14*bevel)
        const b=rim(step,sign,out-1.5,sole(step)-depth+.83)
        b.x=lerp(section(step)[2],b.x,r)
        b.y-=bevel*.83
        return b
      }
      grid(2,2,(x,z)=>point(x,z,1),m)
      grid(8,2,(u,f)=>{
        const edge=Math.floor(u*4)%4,d=u*4%1
        const x=[d,1,1-d,0][edge],z=[0,d,1,1-d][edge]
        const p=point(x,z,Math.max(0,2*f-1))
        if(f===0)p.y+=depth
        return p
      },m)
    }
    for(const s of sideSigns)for(let i=0;i<16;i++){
      const t=1.01+i*.844
      const heel=i<5,mid=i>=5&&i<8
      const bend=(heel?1:-1)*(boot?.24:.39)*(mid?.57:1)
      const contrast=sport&&(i===1||i===7||i===13)
      if(!mid||sport)lug(t,s,.045,.54,.62,bend,contrast?insert:grip,boot?6.9:5.9)
      lug(t+.023,s,.604,.993,boot?.58:.67,-bend*.51,mid&&sport?insert:rubber,boot?7:6)
    }
    if(sport){
      // A curved heel stabiliser cut into the midsole.
      const capline=t=>footbed(t)-5-7*smoothstep(t,2.1,5.1)
      grid(76,5,(u,y)=>{
        const t=5.2*Math.abs(2*u-1)
        const h=capline(t)-y*(1-smoothstep(t,3.,5.2))*11.3
        return rim(t,u<.5?-1:1,out+.9+1.28*Math.sin(y*Math.PI),h)
      },blue?trim:hide)
      pipe(range(84,u=>{
        const t=5.18*Math.abs(2*u-1)
        return rim(t,u<.5?-1:1,out+1.24,capline(t)+.45)
      }),.72,cap)
    }
  }
  // Upper, quarter panels and the padded throat.
  grid(62,79,(u,t)=>last(t*15,(2*u-1)*1.403),hide)
  const overlay=(edge1,edge2,span,margin,m,n=40)=>{
    grid(n,22,(u,b)=>{
      const f=(2*u-1)*span
      return last(lerp(edge1(f),edge2(f),b),f,margin)
    },m)
  }
  const toeLine=u=>brogue?9.17+1.08*Math.sin(Math.abs(u)*3.16)-.34*Math.abs(u):
    sport?10.62+1.93*Math.cos(u*1.94):boot?10.15-.95*Math.pow(u,2):10.14-.18*u*u
  overlay(toeLine,()=>15,1.405,1.12,cap)
  const acrossToe=(bias,r,m)=>pipe(range(75,n=>{
    const u=(2*n-1)*1.38
    return last(toeLine(u)+bias,u,1.38)
  }),r,m)
  acrossToe(0,.87,dark)
  acrossToe(.06,.53,trim)
  acrossToe(.23,.47,thread)
  if(boot||brogue)acrossToe(.37,.41,thread)
  if(brogue||sport){
    const holes=brogue?47:9
    for(let i=0;i<holes;i++){
      const u=(i/(holes-1)-.5)*(brogue?1.96:1)
      const t=toeLine(u)+.144
      disk(last(t,u,1.23),across(t,u),brogue?1.15:1.45,.32,dark)
    }
    if(brogue)for(const s of sideSigns)for(let k=0;k<15;k++){
      const q=k/14,u=s*(.042+.25*q)
      const t=11.47+.51*Math.sin(q*6.28)+.18*q
      const punch=k%3===0?1.66:.94
      // A bevel around the larger perforations catches a narrow highlight.
      if(k%3===0)ring(last(t,u,1.31),across(t,u),punch+.136,.253,weltEdge)
      disk(last(t,u,1.27),across(t,u),punch,.48,dark)
    }
    if(brogue){
      ring(last(12.19,0,1.31),across(12.19,0),1.82,.31,weltEdge)
      disk(last(12.19,0,1.39),across(12.19,0),1.71,.48,dark)
    }
    if(brogue)for(let k=0;k<20;k++){
      const a=k*TAU/20,u=.126*Math.sin(a),t=12.19+.509*Math.cos(a)
      if(k%5===0)ring(last(t,u,1.31),across(t,u),1.671,.24,weltEdge)
      disk(last(t,u,1.26),across(t,u),k%5===0?1.53:.77,.51,dark)
    }
  }
  for(const sign of sideSigns){
    const flank=(q,n,off)=>last(n,sign*q,off)
    const backPanel=q=>2.1+(sport?2.8:1.76)*Math.sin((q-.2)*1.53)+.13*q
    grid(27,17,(t,u)=>flank(.2+u*1.2,lerp(0,backPanel(.2+u*1.2),t),1.08),sport?trim:cap)
    for(const margin of [0,-.15]){
      pipe(range(33,t=>{
        const q=.2+t*1.185
        return flank(q,backPanel(q)+margin,1.32)
      }),margin?.52:.77,margin?thread:dark)
    }
    if(brogue){
      // Graduated perforations on the quarter follow the rear seam.
      for(let j=0;j<21;j++){
        const q=.36+j*.047,t=backPanel(q)-.285
        disk(flank(q,t,1.22),across(t,sign*q),j%3===1?1.28:.68,.45,dark)
      }
    }
    const sideEnd=q=>sport?9.86-.94*Math.cos((q-.55)*5):8.03-.89*smoothstep(q,.38,.91)+.27*q
    grid(40,21,(t,u)=>{
      const q=.248+u*1.15
      return flank(q,lerp(1.69,sideEnd(q),t),.9)
    },sport?hide:cap)
    for(const off of [0,-.16]){
      pipe(range(40,u=>{
        const q=.248+u*1.15
        return flank(q,sideEnd(q)+off,1.25)
      }),off?.48:.83,off?thread:trim)
    }
    if(sport){
      // Sloping suede overlays wrap all the way to the foam midsole.
      const panel=(u,a)=>5.28+2.86*u+1.12*a+.38*Math.sin(u*5.6)
      grid(24,25,(a,u)=>flank(.36+1.04*u,panel(u,a),1.96),cap)
      for(const a of [.078,.924]){
        pipe(range(38,u=>flank(.36+1.04*u,panel(u,a),2.08)),.56,thread)
      }
      const bridge=(a,u,h)=>flank(.44+.958*u,3.32+1.23*a+.69*Math.sin(u*Math.PI),h)
      grid(27,16,(a,u)=>bridge(a,u,2.1),trim)
      for(const a of [.098,.916])pipe(range(31,u=>bridge(a,u,2.28)),blue?.392:.48,thread)
      for(let y=0;y<3;y++)for(let x=0;x<4;x++){
        const t=4.26+.28*x+.19*y,q=sign*(.67+.11*y)
        // A stamped rim fits inside the existing reinforcement. Keep the
        // liner recessed so even the dark upper catches a fabric edge.
        const lip=blue?1.63:1.54
        disk(last(t,q,2.15),across(t,q),lip-.21,.27,dark)
        ring(last(t,q,2.24),across(t,q),lip,.29,blue?trim:cap)
      }
    }else{
      pipe(range(49,u=>flank(.56+.66*u,3+4.06*Math.sin(u*1.57),1.18)),.46,thread)
    }
  }
  // The tongue, heel loop and padded ankle are partly tucked into long
  // trousers. Stitch them separately so the low cut is still visible.
  overlay(()=>3.97,()=>sport?9.26:8.49,.283,2.04,sport?pad:hide)
  const throat=t=>.219+.12*smoothstep(t,4.84,8.91)
  const collar=(a,y,extend=0)=>{
    const x=Math.sin(a),z=Math.cos(a)
    const f=boot?(1-smoothstep(y,0,.88)):1
    return v(x*(42+extend-.057*y*30),lerp(71+14*smoothstep(z,-.3,.42),boot?135:sport?109:97,y)+z*y*7,
      -10+(48+extend+6*f)*z)
  }
  grid(68,12,(a,y)=>collar(a*TAU,y),sport?trim:hide)
  grid(68,7,(a,y)=>collar(a*TAU,1-y*.21,-6*Math.sin(y*1.57)),pad)
  pipe(range(72,a=>collar(a*TAU,1)),sport?3.66:1.74,sport?pad:trim)
  pipe(range(72,a=>collar(a*TAU,.87,.62)),.56,thread)
  if(boot){
    // Rolled top of the shaft with a recessed stitched reinforcement.
    pipe(range(72,a=>collar(a*TAU,.81,.45)),.51,thread)
    pipe(range(72,a=>collar(a*TAU,.758,.31)),.84,dark)
  }
  if(boot&&!long){
    // The pull loop is folded back into the heel, including the inner
    // face and the ridge at the top. Keep it tucked under full trousers.
    const loop=(u,t,r)=>v((u-.5)*19,108+t*34,-67-5.22*Math.sin(t*Math.PI)+r)
    grid(16,16,(u,t)=>loop(u,t,0),trim)
    grid(8,16,(u,t)=>loop(1-u,t,1.64),hide)
    grid(8,5,(u,t)=>loop(u,1,1.64*t).add(v(0,.76*Math.sin(t*Math.PI),0)),trim)
    for(const edge of [0,1])grid(2,16,(r,t)=>loop(edge,t,r*1.64),trim)
    for(const s of sideSigns)pipe([v(7*s,108,-67),v(7*s,124,-72),v(7*s,141,-67)],.56,thread)
  }
  // A stitched backstay runs into the rolled collar. It follows the curve of
  // the counter and remains visible under long trouser hems.
  const stay=(u,y)=>{
    const k=u*2-1
    const width=sport?1.44:.67
    const t=Math.abs(k)*width*(1+.27*Math.cos(5.5*y))
    const top=boot?123:sport?99:87
    return rim(t,k<0?-1:1,2.46,lerp(footbed(t),top-1.8*k*k,y))
  }
  grid(24,17,stay,sport?cap:trim)
  for(const u of [.086,.914]){
    pipe(range(20,y=>stay(u,y)),.61,thread)
    pipe(range(20,y=>stay(u<.5?0:1,y)),.48,dark)
  }
  if(sport){
    // Two contrasting inset bands echo the layers at the heel.
    for(const off of [.36,.48])grid(21,2,(u,y)=>stay(u,off+y*.058).add(v(0,0,-.64)),trim)
    if(!blue)for(const y of [.328,.568])pipe(range(25,u=>stay(.085+u*.83,y).add(v(0,0,-.51))),.47,thread)
  }
  // Eyelets, crossed laces with lifted crossings, a small tie and lace tips.
  const rows=boot?7:sport?6:5
  const start=boot?4.42:4.98,end=sport?9.27:boot?8.47:8.31
  const eye=(k,s,up=0)=>{
    const t=lerp(start,end,k/(rows-1)),u=throat(t)*s
    return last(t,u,2.9+up)
  }
  for(const s of sideSigns){
    grid(26,7,(a,b)=>{
      const t=lerp(start-.27,end+.25,a)
      return last(t,s*(throat(t)-.065+.204*b),2.66)
    },sport?cap:hide)
    for(const k of [-.05,.125])pipe(range(33,a=>{
      const t=lerp(start-.21,end+.21,a)
      return last(t,s*(throat(t)+k),2.93)
    }),.46,k>0?thread:trim)
    for(let i=0;i<rows;i++){
      const t=lerp(start,end,i/(rows-1))
      const n=across(t,s*throat(t))
      const c=eye(i,s,.12)
      const r=boot?3.4:sport?3.1:2.34
      disk(c,n,r,.52,dark)
      ring(c,n,r-.24,boot?.95:sport?.7:.6,metallic)
      if(i===rows-1)break
      const z=lerp(start,end,(i+1)/(rows-1))
      // Let the upper lace clear the other by two cord radii at
      // the crossing. Flatten only where a long hem hides the knot.
      const tucked=long&&i<2
      const size=sport?2.35:boot?1.76:1.26
      const radius=tucked?size*.704:size
      const lift=(tucked?1.75:3.13)+(s>0?2.13*radius:0)
      pipe(range(14,a=>{
        const q=lerp(t,z,a),u=s*(1-2*a)*throat(q)
        return last(q,u,3.38+Math.sin(a*Math.PI)*lift)
      }),radius,cord,8)
    }
  }
  pipe(range(12,u=>last(end,(2*u-1)*throat(end),3.5+3.4*Math.sin(u*Math.PI))),sport?2.35:1.53,cord)
  // Tuck the bow below a full-length hem. A loose aglet here can protrude
  // through a moving trouser leg even though the eyelets remain covered.
  if(long)return kit
  const knot=last(start+.46,0,sport?11.78:10.2)
  for(const s of sideSigns){
    const rel=(x,y,z)=>knot.clone().add(v(s*x,y,z))
    const arc=sport?2.4*s:0
    pipe([eye(0,s,1),rel(6,0,4),knot,rel(14,6+arc,-5),rel(24-arc,4,3+arc),rel(13,4,9+arc*.5),rel(-2,3,2),rel(11,3,14),rel(18,-1,19)],sport?2:1.46,cord,8)
    pipe([rel(18,-1,19),rel(22,-3,23)],1.44,metallic)
  }
  return kit
}

const lasts=new WeakMap()
function fittedLast(atelier,id,long){
  const file=atelier?.get(id+'_'+Number(long))
  if(!file)return lastPattern(id,long)
  if(lasts.has(file))return lasts.get(file)
  const get=(k,t=Uint16Array)=>file.array(t,...file.header[k])
  const vertices=Float32Array.from(get('position',Int16Array),x=>x/64)
  const indices=get('faces'),colors=Float32Array.from(get('color'),x=>x/65535)
  const grain=get('material',Uint8Array),seam=get('seam')
  const styles=new Float32Array(seam.length*4)
  for(let k=0;k<seam.length;k++){
    styles[4*k]=grain[3*k]
    styles[4*k+1]=grain[3*k+1]/255
    styles[4*k+2]=grain[3*k+2]/255
    styles[4*k+3]=seam[k]/64
  }
  const data={vertices,indices,colors,styles}
  lasts.set(file,data)
  return data
}

function footwearMaterial(){
  const mat=new T.MeshStandardMaterial({color:0xffffff,roughness:.49,vertexColors:true,side:T.DoubleSide})
  mat.customProgramCacheKey=()=>'velvet-footwear-v3'
  mat.onBeforeCompile=s=>{
    const share='varying vec3 shoeP; varying vec4 surface;\n'
    s.vertexShader=share+'attribute vec3 shoeCoord; attribute vec4 finish;\n'+s.vertexShader
      .replace('#include <begin_vertex>','#include <begin_vertex>\n shoeP=shoeCoord; surface=finish;')
    s.fragmentShader=share+`
      float noise(vec3 p){
        p=fract(p*.1031);
        p+=dot(p,p.yzx+33.33);
        return fract((p.x+p.y)*p.z);
      }
      float grainAt(vec3 p){
        vec3 i=floor(p),u=fract(p);
        u=u*u*(3.-2.*u);
        vec3 a=vec3(1,0,0),b=a.yxz,c=a.yzx;
        return mix(mix(mix(noise(i),noise(i+a),u.x),mix(noise(i+b),noise(i+a+b),u.x),u.y),
                   mix(mix(noise(i+c),noise(i+c+a),u.x),mix(noise(i+c+b),noise(i+1.),u.x),u.y),u.z)-.5;
      }
    `+s.fragmentShader.replace('#include <color_fragment>',`
        #include <color_fragment>
        float kind=floor(surface.x+.5);
        float scale=1.-smoothstep(.66,2.68,length(fwidth(shoeP)));
        float big=grainAt(shoeP*.116);
        float pebble=grainAt(shoeP*1.43);
        float fine=grainAt(shoeP*3.1);
        float relief=0.,finishShift=0.;
        if(kind==0.&&surface.z>.5){
          // Brushed eyelet metal, held separate from soft lace shading.
          float turn=cos((shoeP.y+.19*shoeP.x)*5.3);
          float hairline=.46*turn*(1.-smoothstep(.27,.84,length(fwidth(shoeP))));
          finishShift=.084+.052*hairline;
          diffuseColor.rgb*=1.+.13*hairline;
        }
        // Keep pores on the hide, with a tighter reflection on a buffed
        // cap and a softer break over the vamp. Units are last-space mm.
        if(kind==1.||kind==2.) {
          float leather=kind==2.?1.:.61;
          // Tumbled side panels have flatter, wider plateaus than the
          // smooth cap. Resolve the shallow valleys before the fine pores.
          if(kind==2.){
            float valley=abs(grainAt(shoeP*.68)+.23*big);
            float cell=1.-smoothstep(.02,.155,valley);
            float weight=1.-smoothstep(.95,2.91,length(fwidth(shoeP)));
            diffuseColor.rgb*=1.-.34*cell*weight+.071*weight;
            relief+=(.069-.31*cell)*weight;
            float grainGloss=.066*cell*weight;
            float contact=1.-smoothstep(3.,10.,abs(shoeP.y-31.));
            diffuseColor.rgb*=1.-.074*contact+.078*weight*big;
            finishShift+=.022+grainGloss+.032*contact;
          }
          float mottled=grainAt(shoeP*.42);
          float saddle=smoothstep(133.,214.,shoeP.z);
          float cognac=smoothstep(.055,.134,diffuseColor.r-diffuseColor.b);
          // The sole seam casts a soft contact shadow across the welt;
          // stop it above the counters even when the heel is stacked.
          float weltSeat=15.7+19.*(1.-smoothstep(-37.,21.,shoeP.z))+8.*smoothstep(132.,217.,shoeP.z);
          float lipShade=1.-smoothstep(0.,7.4,shoeP.y-weltSeat);
          diffuseColor.rgb*=1.-.224*lipShade*cognac;
          float weltShadow=1.-smoothstep(1.,5.,shoeP.y-weltSeat);
          diffuseColor.rgb*=1.-.17*weltShadow*(1.-cognac);
          float burnish=cognac*(smoothstep(119.,204.,shoeP.z)+.57*(1.-smoothstep(-61.,-28.,shoeP.z)));
          diffuseColor.rgb*=mix(vec3(1.),vec3(.585,.436,.372),burnish);
          diffuseColor.rgb*=1.+cognac*(.095*mottled+.067*big);
          float polish=1.-.31*saddle-.125*(1.-smoothstep(-65.,-36.,shoeP.z));
          diffuseColor.rgb*=polish*(1.+.139*big+leather*(.146*mottled+.34*pebble*scale));
          float wax=1.-smoothstep(.305,.465,surface.y);
          // A smooth polished toe reflects a tighter highlight than
          // the flexible vamp. Avoid over-darkening black calfskin.
          float mirror=wax*(1.-cognac)*saddle;
          finishShift-=.048*mirror;
          diffuseColor.rgb*=1.+mirror*(.084-.084*big);
          // Restrict flex marks to the part of the vamp between toe cap and
          // lacing. A short pair of asymmetric creases softens the last.
          float roll=shoeP.z-109.+shoeP.x*.19-.0048*shoeP.x*shoeP.x;
          float gather=exp(-pow(abs(roll)/2.46,2.))+.54*exp(-pow(abs(roll+8.82-.16*shoeP.x)/2.17,2.));
          gather*=wax*smoothstep(25.,54.,shoeP.y)*(1.-smoothstep(28.,57.,abs(shoeP.x)));
          diffuseColor.rgb*=1.-.129*gather;
          relief-=.64*gather;
          float flex=1.-smoothstep(8.,46.,abs(shoeP.z-102.));
          finishShift+=-.031*burnish+wax*(.093*flex+.048-.085*saddle+.038*mottled);
          diffuseColor.rgb*=1.+wax*(.052*flex-.043*saddle);
          relief+=leather*(.28*pebble+.19*fine+.106*mottled)*(1.-.37*wax*saddle);
        }else if(kind==3.){
          // Short suede pile, combed along the last. Keep it matte
          // alongside the broader, brighter mesh and smooth midsole.
          float nap=grainAt(shoeP*vec3(1.26,.843,.51));
          diffuseColor.rgb*=.94+.123*big+(.37*pebble+.16*nap)*scale;
          relief=.41*fine+.25*nap;
          // Warmth at the rolled suede edge beside the rubber foxing.
          float turn=1.-smoothstep(24.,41.,shoeP.y);
          diffuseColor.rgb*=mix(vec3(1.),vec3(.931,.897,.864),turn);
          finishShift=.142+.038*nap;
        }else if(kind==4.){
          float x=shoeP.x+shoeP.y*.74,z=shoeP.z+shoeP.y*.4;
          // Stagger the eyelets in the ventilated mesh. Use the same
          // last coordinates on the instep and quarter when flexing.
          vec2 tile=vec2(x/3.85,z/3.24);
          float row=floor(tile.y);
          vec2 d=fract(tile+vec2(.5*mod(row,2.),0.))-.5;
          float aperture=length(d*vec2(1.12,.79));
          float hole=1.-smoothstep(.105,.269,aperture);
          float lip=1.-smoothstep(.022,.101,abs(aperture-.283));
          float meshScale=1.-smoothstep(1.55,4.1,length(fwidth(shoeP)));
          float weave=sin(x*2.93+.39*sin(z*3.7))*sin(z*3.7);
          diffuseColor.rgb*=.963+(.148*weave+.14*fine)*scale+.079*big+meshScale*(.143*lip-.49*hole);
          relief=.203*weave+.213*fine+.164*lip-.31*hole;
          finishShift=.073*hole;
        }else if(kind==5.){
          float rib=sin(shoeP.y*6.5)*(1.-smoothstep(.26,.64,fwidth(shoeP.y)));
          float foam=smoothstep(.194,.52,diffuseColor.b);
          float tread=1.-smoothstep(6.,13.,shoeP.y);
          float mould=grainAt(shoeP*vec3(.53,1.67,.54));
          diffuseColor.rgb*=1.+tread*(.174*mould*scale-.081);
          relief+=.13*mould*tread;
          float cell=smoothstep(.134,.31,pebble)*foam*scale;
          // Fine sanding on the dressed block heel. Narrow layers
          // share the sole's edge but stop above the rubber lift.
          float stack=(1.-smoothstep(-13.,3.,shoeP.z))*(1.-foam)*
            smoothstep(2.5,4.1,shoeP.y)*(1.-smoothstep(16.,19.,shoeP.y));
          float marks=cos(3.695*shoeP.y+1.57*big)*(1.-smoothstep(.48,1.55,fwidth(shoeP.y)));
          diffuseColor.rgb*=1.+stack*(.197*marks+.163*mould);
          relief+=.164*stack*marks;
          diffuseColor.rgb*=1.+(.093*rib+.177*pebble)*scale-.082*cell;
          relief+=.111*rib+.104*pebble-.176*cell;
          finishShift=.067*foam;
        }else if(kind==6.){
          // Preserve the mean coverage of 4.33 mm stitches as the heel
          // recedes. Close up, genuine openings still reveal the leather.
          float phase=surface.w/4.33;
          float span=max(.015,.5*fwidth(phase));
          float fill=1.-smoothstep(.335-span,.335+span,abs(fract(phase+.165)-.5));
          fill=mix(fill,.67,smoothstep(.18,.44,span));
          if(fill<.04)discard;
          diffuseColor.rgb*=mix(.19,1.,fill);
        }else if(kind==7.){
          float seam=surface.w+.19*shoeP.x;
          float braid=sin(seam*5.88)*sin((seam-.38*shoeP.y)*3.62);
          float resolved=1.-smoothstep(.24,.72,fwidth(seam));
          diffuseColor.rgb*=1.+resolved*(.28*braid+.065*fine);
          relief=.194*braid*resolved;
          finishShift=.033*braid*resolved;
        }
        diffuseColor.rgb*=.77+.23*smoothstep(9.,54.,shoeP.y);
      `).replace('#include <roughnessmap_fragment>',`
        #include <roughnessmap_fragment>
        roughnessFactor=clamp(surface.y+.05+finishShift+.082*big+.082*pebble*scale,.295,.96);
      `).replace('#include <metalnessmap_fragment>',`
        #include <metalnessmap_fragment>
        metalnessFactor=surface.z;
      `).replace('#include <normal_fragment_maps>',`
        #include <normal_fragment_maps>
        vec3 U=dFdx(-vViewPosition),V=dFdy(-vViewPosition);
        vec3 rx=cross(V,normal),ry=cross(normal,U);
        float det=dot(U,rx);
        vec3 slope=sign(det)*(rx*dFdx(relief)+ry*dFdy(relief))/max(abs(det),1.e-13);
        slope*=.00036*scale;
        normal=normalize(normal-slope/max(1.,length(slope)*3.));
      `).replace('#include <opaque_fragment>',`
        if(kind==3.){
          float glint=1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.);
          outgoingLight+=sqrt(diffuseColor.rgb)*glint*glint*.112;
        }
        outgoingLight/=1.+.52*outgoingLight;
        #include <opaque_fragment>
      `)
  }
  return mat
}

// Retain the skinned sock that bridges ankle to calf on the original proxy.
// The sock is a separate connected component, shared by all five designs.
function keepSock(proxy){
  const g=proxy.geometry
  if(g.userData.hasSock)return
  const p=g.attributes.position,tri=g.index.array
  const labels=Array.from({length:p.count},(_,i)=>i),weld=new Map()
  const root=i=>labels[i]===i?i:labels[i]=root(labels[i])
  for(let i=0;i<p.count;i++){
    const key=[p.getX(i),p.getY(i),p.getZ(i)].map(q=>Math.round(q*100000)).join(',')
    if(weld.has(key))labels[i]=weld.get(key)
    else weld.set(key,i)
  }
  for(let j=0;j<tri.length;j+=3){
    labels[root(tri[j+1])]=root(tri[j])
    labels[root(tri[j+2])]=root(tri[j])
  }
  const socks=new Set(Array.from(tri).filter(i=>p.getY(i)>.164).map(root)),list=[]
  for(let j=0;j<tri.length;j+=3)if(socks.has(root(tri[j])))list.push(tri[j],tri[j+1],tri[j+2])
  g.setIndex(list)
  g.userData.hasSock=true
}

export function fitFootwear(a){
  const id=a.config.clothes[2],body=a.root.getObjectByName('body')
  const proxy=a.root.getObjectByName('clothes-'+id)
  if(!specs[id]||!proxy)return
  keepSock(proxy)
  const long=!bareCalf(lowerCut(a.config))
  // Fit the sock inside the rolled collar. Let it widen again over the
  // exposed calf. The boot throat is higher than a low shoe's throat.
  const neck=specs[id].cut==='boot'?138:specs[id].cut==='trainer'?111:99
  if(!long&&!a.atelier){
    const p=proxy.geometry.attributes.position
    const scale=a.male?1:.864
    for(const i of new Set(proxy.geometry.index.array)){
      const ankle=a.rest[p.getX(i)>0?'LeftFoot':'RightFoot'].point
      const y=(p.getY(i)-ankle.y)*1000/scale+84
      const weight=1-smoothstep(y,neck,neck+37)
      if(!weight)continue
      const x=(p.getX(i)-ankle.x)/scale,z=(p.getZ(i)-ankle.z)/scale+.009
      const length=Math.hypot(x/.034,z/.040)
      const fit=lerp(1,Math.min(.935,1/Math.max(.001,length)),weight)
      p.setX(i,ankle.x+x*fit*scale)
      p.setZ(i,ankle.z+(z*fit-.009)*scale)
    }
    p.needsUpdate=true
  }
  const key=[id,a.male,long,...['Left','Right'].flatMap(s=>a.rest[s+'Foot'].point.toArray())].join(':')
  if(a.footwear?.userData.key!==key){
    const {vertices,styles,colors,indices}=fittedLast(a.atelier,id,long),n=vertices.length/3
    const pos=new Float32Array(n*2*3),skinIndex=new Uint16Array(n*2*4),weights=new Float32Array(n*2*4)
    const g=new T.BufferGeometry(),tri=[]
    for(const [k,s] of sideSigns.entries()){
      const name=s<0?'Right':'Left',ankle=a.rest[name+'Foot'].point
      const foot=a.avatar.bones.indexOf(a.bones[name+'Foot']),leg=a.avatar.bones.indexOf(a.bones[name+'Leg'])
      const scale=a.male?1:.864
      for(let i=0;i<n;i++){
        const j=i+k*n,x=vertices[i*3],y=vertices[i*3+1],z=vertices[i*3+2]
        const bend=smoothstep(y,77,162)*(1-smoothstep(z,28,116))
        const covered=long?smoothstep(y,56,114):0
        const narrow=covered*(1-smoothstep(z,32,108))
        pos[j*3]=ankle.x+s*scale*(x*(1-.105*narrow)+1-.052*y*bend)*.001
        pos[j*3+1]=ankle.y+(y-84)*scale*.001
        pos[j*3+2]=ankle.z+z*scale*.001*(1-.227*narrow)
        skinIndex[j*4]=foot
        skinIndex[j*4+1]=leg
        weights[j*4]=1-bend
        weights[j*4+1]=bend
      }
      for(let i=0;i<indices.length;i+=3)tri.push(k*n+indices[i],k*n+indices[i+(s<0?2:1)],k*n+indices[i+(s<0?1:2)])
    }
    g.setAttribute('position',new T.BufferAttribute(pos,3))
    g.setAttribute('skinIndex',new T.BufferAttribute(skinIndex,4))
    g.setAttribute('skinWeight',new T.BufferAttribute(weights,4))
    for(const [key,list,size] of [['shoeCoord',vertices,3],['color',colors,3],['finish',styles,4]]){
      const data=new Float32Array(list.length*2)
      data.set(list);data.set(list,list.length)
      g.setAttribute(key,new T.BufferAttribute(data,size))
    }
    g.setIndex(tri)
    g.computeVertexNormals()
    if(a.footwear){
      a.footwear.geometry.dispose()
      a.footwear.geometry=g
    }else{
      const shoes=a.footwear=new T.SkinnedMesh(g,footwearMaterial())
      shoes.name='footwear'
      shoes.castShadow=shoes.receiveShadow=true
      shoes.frustumCulled=false
      a.root.add(shoes)
    }
    a.footwear.userData.key=key
    a.footwear.userData.last=a.atelier?.get(id+'_'+Number(long))?id:null
  }
  a.footwear.bind(body.skeleton,body.bindMatrix)
  fitKnit(a,proxy,body,long,neck)
}
