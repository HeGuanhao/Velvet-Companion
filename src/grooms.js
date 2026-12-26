import {Vector3} from 'three'

// Cut diagrams use millimetres relative to the eye line. All layers are
// deterministic: changing a garment must not move a lock or a flyaway.
export function makeComb(style,male){
  let seed=male?24351:835123
  for(const ch of style)seed=Math.imul(31,seed)+ch.charCodeAt(0)
  const rand=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
  const jitter=n=>(rand()-.5)*2*n
  const guides=[]
  const lock=(points,radius,tone=0,finish='sheet')=>{
    guides.push({points:points.map(([x,y,z])=>new Vector3(x,y,z)),
      radius,tone:.94+jitter(.134)+tone,finish})
  }

  // Several nearby paths share a silhouette. Root overlap is greater than
  // the spacing at the tips. Each cluster also has a narrower outside edge.
  function bunch(path,radius,count,tone=0,scatter=1,finish='silk'){
    const n=path.length-1
    const drift=rand()*6.28,curve=jitter(1.14)
    for(let i=0;i<count;i++){
      const u=count===1?0:2*i/(count-1)-1
      const angle=drift+i*2.39996
      const off=radius*scatter*(.26+rand()*.78)
      const x=off*Math.cos(angle),y=off*Math.sin(angle),z=off*jitter(.86)
      const fly=i===count-1&&count>=4
      const points=path.map(([a,b,c],j)=>{
        const t=j/n,k=.26+.75*t
        const sine=Math.sin(Math.PI*t)
        const curl=curve*t*scatter
        const bend=.55*off*Math.sin(t*4.57+angle)*sine
        return [a+x*k+u*sine*off*.47+curl+jitter(.33),
          b+y*k+u*curl-bend*.54+jitter(.41),
          c+z*k+bend+curl*u+jitter(.34)]
      })
      const r=radius*(fly?.39:.63+rand()*.39)
      lock(points,r,tone+jitter(.10)+(fly?.12:0),fly?'fine':finish)
    }
  }
  function stray(path,amplitude=1,tone=.05){
    const phase=rand()*6.28
    const pts=path.map(([x,y,z],i)=>{
      const t=i/(path.length-1)
      const f=amplitude*Math.sin(t*2.6)
      return [x+f*Math.sin(t*3+phase),y+f*.86,z+f*Math.cos(t*5+phase)]
    })
    lock(pts,.36+rand()*.41,tone,'loose')
  }
  function fan(n,a,b,radius,options={}){
    const {tone=0,spread=.62,finish='silk',curve=0}=options
    for(let i=0;i<n;i++){
      const h=(i+rand())/n,soft=Math.sin(h*Math.PI)
      const skew=jitter(spread)
      const path=a.map(([x,y,z],k)=>{
        const [u,v,w]=b[k],t=k/(a.length-1)
        const arc=soft*Math.sin(t*Math.PI)
        return [x+(u-x)*h+skew*t+jitter(spread*.35),
          y+(v-y)*h+arc*curve+jitter(spread),
          z+(w-z)*h+arc*curve*.31+jitter(spread)]
      })
      lock(path,radius*(.68+rand()*.45),tone-.12+.19*soft,finish)
    }
  }
  return {rand,jitter,lock,bunch,stray,fan,guides}
}

export const mirror=(points,sign)=>points.map(([x,y,z])=>[x*sign,y,z])
export const mix=(a,b,t)=>a+t*(b-a)
export const bell=x=>Math.exp(-x*x)

// Anchor the slim temporal points to the front of the tragus. The
// thicker locks end before the lobe. A few finer ends extend below them.
export function sideburn(c,side,male,length,brush=0){
  const {jitter:j,rand,lock,stray}=c
  const x=male?73:69,z=male?-81:-68
  const first=c.guides.length
  for(let i=0;i<27;i++){
    const f=(i+rand())/27
    const d=(f-.5)*2
    const bend=male?2.44*Math.sin(3.36*d+side*.84):0
    const end=-length+Math.abs(d)*(male?11.8:9)+j(male?4.9:3.7)+bend
    const path=mirror([
      [x-8,43+j(6),z+12-12*d],
      [x+3,32+j(3),z+14-12*d],
      [x+3,14+j(3),z+8-(male?14:12)*d],
      [x+1,0,z+5-(male?10:8)*d],
      [x-2,end*.66,z+(male?2.8:4)-7*d+brush*1.5+bend*.35],
      [x-3.58+j(1),end,z+(male?4.11:3)-6*d+brush*1.5+bend*.55]
    ],side)
    lock(path,(1.14+rand()*1.18)*(male?.651:1),-.15,'temple')
    if(i%6===0)stray(path,1.34)
  }
  // Low-density secondary hairs at the sides soften the outline as it
  // tapers toward the tragus, especially when the ear is rotated out.
  for(let i=0;i<22;i++){
    const u=(i+rand())/22,k=2*u-1
    const y=-length*(1-.39*Math.abs(k))+j(5.1)
    const p=mirror([[x-6,21,z+10-14*k],[x+3,12,z+9-13*k],[x+2,3,z+7-12*k],
      [x,y*.57,z+7-11*k],[x-4,y,z+4-10*k]],side)
    lock(p,.58+rand()*.72,-.1,'baby')
  }
  for(let i=first;i<c.guides.length;i++)c.guides[i].anchor=side>0?2:1
}

// Short, tapered follicles dress the leading edge and temple corners.
// Each hair starts inside the brow plane and combs back into the longer
// layers. Their depth follows the edited forehead slope in filaments.js.
export function hairline(c,s,male,cut){
  const {jitter:j,lock,rand:r,stray}=c
  const high=male?57:67
  const sweep=male?cut.fringe==='retro'?-s*.82:-s*.57:cut.part*s>0?.62:1.25
  const n=male?89:67
  for(let i=0;i<n;i++){
    const f=(i+r())/n
    const u=f**2
    const x=65*f
    const crest=male?5*bell((f-.47)/.27):1.9*bell((f-.42)/.3)
    const y=high+crest-u*f*(male?23:30)+j(3.5)
    const z=(male?2.9:1.1)-u*(25+12*u)
    const k=f>.66?1:0
    const drift=8*sweep+u*8+j(3.2)
    const p=mirror([
      [x-1.2,y-3,z-5.5],[x,y+1,z+1+j(.9)],
      [x+drift*.48,y+6,z+2.5-1.5*k],
      [x+drift,y+14,z-3+1.3*k],
      [x+drift+2.1,y+19+j(3),z-11-j(2)]
    ],s)
    const rad=.31+r()*.67
    lock(p,rad,-.02,'baby')
    if(i%9===0)stray(p,2+j(.7),.015)
  }
  for(let i=0;i<26;i++){
    const q=(i+r())/26
    const z=-31-q*34+j(2)
    const y=36-37*q+j(4)
    const x=61+12*q
    const p=mirror([
      [x-4,y-3,z-3],[x,y,z+3],[x+2,y+3,z+4],
      [x+5,y+8,z-2],[x+6,y+12,z-13],[x+5,y+13,z-22]
    ],s)
    lock(p,.5+r()*.58,-.03,'baby')
  }
}
