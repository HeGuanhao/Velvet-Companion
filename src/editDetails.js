import {MathUtils} from 'three'
import {zipper,slider} from './seoulDetails.js'

const {lerp,smoothstep}=MathUtils
const arch=t=>Math.sin(Math.PI*t)
const sides=[-1,1]

// All coordinates in this file are millimetres from the neck seam.
// Project on the already fitted cloth, then carry the seam with its bones.
function leaf(panel,neck,scale,side,{kind=0,width=109,length=92,lift=10,start=40,tip=72}={}){
  panel(kind,17,21,(u,t)=>{
    const turn=arch(u)
    const upper=lerp(start,width,u)
    const x=lerp(upper,tip+(u-.5)*2.5,t)-16*arch(t)*(1-u)
    const drop=lerp(12+u*21,length-4*u,t)+4*t*u
    return [side*x*scale,neck-drop,lift+4.7*turn+8.4*arch(t)*(1-.45*u)+6*t*t,.79+.16*turn+.06*t]
  },10,6)
}
function poplin(neck,sx,{panel},striped){
  // Separate placket, collar points, knot and a pressed centre fold.
  const length=striped?381:203
  const kind=striped?44:24
  for(const s of sides){
    panel(3,15,19,(u,t)=>{
      const root=lerp(41,62,u),foot=lerp(33,38,u)
      const down=lerp(26+u*6,99,t)
      const x=lerp(root,foot,t)-25*arch(t)*(1-u)
      return [sx*s*x,neck-down-5*u,9+arch(t)*8+5*arch(u)+t*5,.89+.12*arch(u)]
    },7,5)
    panel(kind,6,11,(u,t)=>[s*lerp(44+9*u,6+5*u,t),neck-28-37*t-9*u,6+3*arch(u),.94],4,3)
  }
  panel(kind,13,46,(u,t)=>{
    const size=striped?(12+18*t)*(1-.992*smoothstep(t,.912,1)):(13+11*t)*(1-.74*smoothstep(t,.662,1))
    const flute=Math.exp(-((u-.44)**2/.014+t*t/.011))
    const x=arch(t)*(striped?-4:1)+(2*u-1)*size
    return [x,neck-72-t*length,10.2+6*arch(u)+arch(t)*5-4*flute,.8+.17*arch(u)-.23*flute]
  },6.5,6)
  panel(kind,15,14,(u,t)=>[(2*u-1)*(19.4-7.3*t+arch(t)*1.6),neck-53-32*t+arch(u)*3,
    15+arch(u)*6.6+arch(t)*2,.8+.18*arch(u)],9,5)
}
function pocket(s,neck,sx,{panel},down=313,kind=0){
  const line=(u,t)=>s*(115+34*t+(u-.5)*16)*sx
  panel(kind,9,20,(u,t)=>[line(u,t),neck-down-111*t+(u-.5)*4,4.6+arch(u)*2.8,.74+.14*arch(u)],6,5)
  panel(11,4,17,(u,t)=>[line(u*.16+.79,t*.89+.05),neck-down-6-99*t,7,.59],3,4)
}
function split(neck,sx,{panel},sign,line,length,kind=22,from=43){
  const point=(t,bias)=>[sign*(line(t)+bias)*sx,neck-lerp(from,length,t)]
  panel(kind,9,47,(u,t)=>[...point(t,u*19-3),4.3+2.8*arch(u),.73+.21*arch(u)],5,4)
  zipper(panel,(t,b)=>point(t,b),length-from,6.8,.71)
  return point
}
function chestnut(neck,sx,tools){
  const {panel,stud}=tools
  poplin(neck,sx,tools,true)
  for(const s of sides){
    const line=t=>37+22*smoothstep(t,.01,.9)
    const point=split(neck,sx,tools,s,line,475)
    leaf(panel,neck,sx,s,{length:112,width:124,start:58,lift:13,tip:98,kind:22})
    pocket(s,neck,sx,tools,305)
    panel(22,22,8,(u,t)=>[
      s*sx*(57+u*98),neck-448-t*27-u*15,4.4+2*arch(t)+arch(u)*1.6,.84
    ],6,6)
    if(s===1)slider(panel,...point(.92,0),10)
  }
  for(const y of [493,538])stud(2,neck-y,5,4.1,5)
}
function relay(neck,sx,tools){
  const {panel}=tools
  for(const s of sides){
    leaf(panel,neck,sx,s,{kind:45,start:28,tip:97,width:128,length:103})
    pocket(s,neck,sx,tools,309)
  }
  const path=(t,bias)=>[bias,neck-43-t*483]
  panel(0,11,51,(u,t)=>[...path(t,(u-.5)*31),3+arch(u)*1.3,.88],4.8,4)
  zipper(panel,path,479,6.3,.91)
  slider(panel,0,neck-46,10.3)
}
function shadow(neck,sx,tools){
  const {panel,stud}=tools
  for(const s of sides){
    const line=t=>38+59*smoothstep(t,.14,.99)
    const edge=split(neck,sx,tools,s,line,501)
    const bind=t=>12+58*smoothstep(t,.16,.98)
    panel(0,12,53,(u,t)=>[s*(bind(t)+u*23)*sx,neck-39-524*t,4+arch(u)*2,.91],4.2,5)
    panel(26,5,33,(u,t)=>[s*(bind(t)+u*2.4)*sx,neck-48-t*498,5.5,.83],3)
    leaf(panel,neck,sx,s,{start:83,length:136,width:147,tip:109,kind:6,lift:8})
    pocket(s,neck,sx,tools,324,6)
    if(s===1)slider(panel,...edge(.862,0),10)
    // Rolled front of the hood and hanging cords, with crimped tips.
    panel(0,19,29,(u,t)=>[
      s*sx*(22+21*(1-t)+u*(47-29*t)+arch(t)*14),neck-9*(1-t)-31*u-t*98,
      .5+arch(u)*15+arch(t)*4,.73+.26*arch(u)
    ],12,7)
    stud(s*38*sx,neck-92,4.4,22,23,true)
    const length=s<0?145:164
    const along=t=>s*(38+arch(t)*6-2*t)*sx
    panel(0,6,34,(u,t)=>[along(t)+(u-.5)*4.4,neck-92-length*t,
      lerp(21,9,smoothstep(t,0,.61))+arch(u)*2.6,.69+.28*arch(u)],4,5)
    panel(23,6,4,(u,t)=>[along(1)+(u-.5)*5.3,neck-91-length-17*t,9.7+3.1*arch(u),.8+.2*arch(u)],5)
  }
}
export function hoodBack(neck,sx,panel){
  // Arched crown, hollow central valley and a rounded, closed lower seam.
  function bag(u,t){
    const a=u*2-1
    const reach=119+34*arch(t)-73*t*t
    const x=a*reach*sx
    const y=neck+12-274*t-42*a*a*(1-t)+31*a*a*t
    const drape=arch(t)*arch(u)
    const hollow=Math.exp(-((a*3.5)**2))*arch(t)
    const ridge=arch(t)*Math.cos((a+1)*12+2*t)*7
    return [x,y,11+arch(u)*18+52*drape-33*hollow+ridge,.72+.23*arch(u)+.10*arch(t)-.16*hollow+.011*ridge]
  }
  panel(0,32,34,bag,13,8)
  panel(0,4,35,(u,t)=>{const [x,y,z]=bag(.49+.02*u,t);return [x,y,z+2+arch(u),.79]},3,7)
}
function campus(neck,sx,tools){
  const {panel,stud}=tools
  poplin(neck,sx,tools,false)
  for(const s of sides){
    // Ribbed V facing runs all the way to the button band.
    panel(46,13,38,(u,t)=>{
      const gap=66-61*smoothstep(t,.01,1)
      return [s*(gap+32*u-6)*sx,neck-24-258*t-7*u,7+arch(u)*2+arch(t)*2+12*smoothstep(t,.61,.87),.86+.11*arch(u)]
    },7,5)
  }
  panel(46,12,29,(u,t)=>[(u-.5)*38,neck-278-265*t,6+arch(u)*2+11*(1-smoothstep(t,0,.19)),.88+arch(u)*.09],7,5)
  for(const y of [296,366,436,506])stud(0,neck-y,7.95,y===296?20:10,5)
  for(const s of sides)panel(46,10,19,(u,t)=>[s*(109+13*t+22*u)*sx,neck-323-111*t,4+arch(u)*2,.95],4.7,4)
}
function marine(neck,sx,{panel,stud}){
  for(const s of sides){
    const edge=t=>33+46*smoothstep(t,0,1)
    panel(6,11,42,(u,t)=>[s*(edge(t)+22*u-4)*sx,neck-35-t*330,5+arch(u)*2,.81+.18*arch(u)],6,4)
    leaf(panel,neck,sx,s,{kind:0,start:34,width:101,length:93,tip:85})
    // Stepped miniature lapels and boxed chest patch pockets.
    panel(0,16,24,(u,t)=>[s*sx*(lerp(35+u*78,61,t)+9*arch(t)),neck-74-27*u-t*(150-27*u),
      9+arch(u)*4+arch(t)*3,.77+.19*arch(u)],7,5)
    panel(6,17,13,(u,t)=>[s*sx*(70+79*u),neck-144-t*83+9*t*(1-arch(u)),5+arch(u)*2.3+arch(t)*1.5,.91],5.7,5)
    panel(0,16,9,(u,t)=>[s*sx*(68+83*u),neck-140-29*t-9*arch(u)*t,9+arch(t)*2.5+arch(u)*2.6,.92],7,5)
    stud(s*109*sx,neck-164,4.8,15.2,23,true)
    if(s>0)for(const d of [212,276,344])stud(s*(edge((d-35)/330)+7)*sx,neck-d,6.2,9.1,23,true)
  }
}
function petal(neck,sx,{panel,stud}){
  for(const s of sides){
    panel(6,8,37,(u,t)=>[s*(11+u*16)*sx,neck-41-t*404,4+arch(u)*2,.92],6,6)
    // Rounded collar with a scalloped, pearl-edged return.
    panel(47,32,13,(u,t)=>{
      const inner=7+47*u
      const edge=6+110*u
      const lap=arch(u)*34+4*Math.sin(6*u*Math.PI)**2
      return [s*sx*lerp(inner,edge,t),neck-lerp(41-26*u,82-41*u+lap,t),8+5*arch(t)+6*arch(u),.94+.05*arch(u)]
    },6,6)
    if(s>0)for(const d of [131,199,267,335,403])stud(19*sx,neck-d,7,10.8,28,true)
  }
}
// Two asymmetric sleeves of the checked shirt tied at the hip. Keep the
// long tail entirely on one articulated leg when the wearer sits down.
function checktie(neck,sx,{panel}){
  for(const s of [-1,1]){
    const len=s<0?346:123
    panel(49,20,36,(u,t)=>{
      const fold=arch(u*5+.74*t)
      const edge=1-.94*smoothstep(t,.77,1)*Math.abs(2*u-1)
      const w=(s<0?69+35*t:39+28*t)*edge
      const x=s*(61+43*smoothstep(t,0,.94)+w*(2*u-1))
      return [x*sx,895-t*len+29*t*(1-edge),23+12*(1-t)+10*arch(u)+7*fold,
        .84+.095*fold+.095*arch(u)]
    },6,5)
  }
  panel(49,21,15,(u,t)=>[(u-.5)*(126+12*arch(t)),926-76*t-19*(u-.5),29+17*arch(t)+6*arch(u*3+t),.76+.16*arch(t)],14,5)
}
const recipes={checktie,chestnut,relay,shadow,campus,marine,petal}
export function editDetails(cut,neck,sx,tools){
  recipes[cut.finish]?.(neck,sx,tools)
}
