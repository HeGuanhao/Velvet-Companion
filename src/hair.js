import * as T from 'three'
import {groom} from './grooms.js'
import {makeFibres} from './filaments.js'
import {barber,isBarber} from './barber.js'
import {layered,pony} from './layers.js'

// Local coordinates, in mm, measured from the centre of the eyes.
// Let ribbons from adjacent regions cross the parting and overlap. The
// bottom lengths are separate from the temple and ear-tuck curves.
function longWaves(s,lock,random){
  const part=-6, tuck=s>0
  const lay=(p,w,d=0)=>lock(p,w,w,s,d)
  const jitter=(scale=1)=>(random()-.5)*scale
  // Smooth continuous flow over the crown, fanning out to the nape.
  for(let i=0;i<65;i++){
    const f=(i+random())/65,a=1.48*f,x=Math.sin(a),back=Math.cos(a)
    const len=520-95*f*f+jitter(97)+(i%7<2?-74:0)
    const rise=jitter(7), swing=8*Math.sin(9*f+1.1)+jitter(7)
    const root=part*s+3*Math.sin(f*4)+jitter(6)
    const r=78*x,offset=(-2+jitter(16)),p=i%6<2?1:0
    const w=6*Math.cos(13*f+2)+jitter(9)
    lay([[root,87+rise,-81],
      [root*.77+x*17,112+rise,-97-back*12],
      [root*.34+x*49,100+rise,-103-40*back],
      [x*72,70+rise,-103-70*back],
      [x*83,29+rise,-99-87*back],
      [r*1.05+offset,-18,-102-76*back-p*7],
      [r+offset,-69,-120-51*back-p*10],
      [r*.87+swing+2*s-4,-121,-158-16*back-w],
      [r*.94+swing+6*s-5,-174,-179-18*back-w],
      [r*1.03+w+2*s-4,-228,-202-17*back-swing],
      [r+7*Math.cos(f*8)-4*s-6,-288,-201-22*back+w],
      [r*.96+w-10*s-6,-349,-179-27*back+w],
      [r*.88+swing+3*s-5,-.8*len-35,-168-37*back-swing],
      [r*.86+swing+9*s-5,-len,-169-23*back+w]],3.8+random()*3.8,-.075+jitter(.24))
  }
  // Near the ear, one side is swept back. The part falls at a different
  // depth on the other side, keeping the profile from reading as a sheet.
  for(let j=0;j<69;j++){
    const f=(j+random())/69,rise=jitter(5),root=f*92-3
    const z=-5-root,front=1-f,wave=5*Math.sin(f*14)
    const x0=part*s+jitter(5),h=68+48*Math.pow(Math.sin(f*1.55),.65)+rise
    const yT=tuck?17:17-3*front
    const zT=tuck?-56-78*f:-38-103*f
    const w=jitter(9),len=302+134*f+jitter(116)
    lay([[x0-12,h-3,z-3],[x0+3,h+3,z+3],
      [x0*.8+28,h+rise+2,z+5],[51+x0*.6,57+36*f+rise,z+2],
      [70+5*f,34+28*f+rise,z-12],
      [77+6*f+w*.43,22+18*f,z-24],
      [80+w*.52,yT+14*f,zT],
      [71+wave+w*.45,yT-16-10*f,zT-64*front-12],
      [68+wave,-64-w,-134-23*f],
      [66+wave+w,-124,-152-16*f],
      [69+wave*1.33+w,-185,-186-13*f],
      [76+wave+w,-241,-207-12*f+w],
      [65+wave-w,-len+18,-192-18*f+w],
      [63+wave*2-w,-len,-183-9*f+w]],
      3.4+random()*3.8,jitter(.26))
  }
  // Shorter hairs take a rounder path to fill the part, above the long
  // locks, without adding bulk between the ears and shoulders.
  for(let j=0;j<47;j++){
    const f=(j+random())/47,a=jitter(6),z=4-104*f
    const h=62+55*Math.pow(Math.sin(f*1.49),.64)
    lay([[part*s-12,h-4,z],[part*s-3,h+a+2,z+3],[17,h+4,z+6],
      [42,57+48*Math.sin(f*1.49)+a,z+4],[64,43+36*f+a,z-5],
      [75+5*f,30+14*f+a,z-15],[78+4*f,13+a,z-53],
      [74,7-25*f,z-95+39*f],[61,-39-34*f,-151-6*f]],4+random()*3,-.19)
  }
  for(let j=0;j<34;j++){
    const f=(j+random())/34,h=jitter(5),x=part*s
    lay([[x-5,53,-3],[x-1,61+h,9-8*f],[9+x,63+h+5*f,13-4*f],
       [28+x*.73,61+8*f+h,13-6*f],[51,46+7*f,6-13*f],
       [68,23,-6-12*f],[76,11,-40-15*f],[73,12,-85-18*f]],
       1.8+random()*1.9,-.125)
  }
  for(let j=0;j<38;j++){
    const f=(j+random())/38,h=jitter(5),x=part*s
    lay([[x-3,109,-59-49*f],[x+12,117+h,-73-43*f],[41,109+h,-79-51*f],
      [67,83+h,-85-63*f],[79,49+h,-94-70*f],
      [83-19*f,-3,-118-52*f],[66-20*f,-63,-137-39*f],
      [62-26*f,-122,-155-22*f]],3.5+random()*3.4,-.01)
  }
  // Wispy layers over the shoulder, with independent length, ends and arc.
  for(let i=0;i<(tuck?4:26);i++){
    const f=random(),a=jitter(7),p=part*s
    const x=66+13*f, drift=jitter(11)+9*Math.sin(9*f)
    const len=tuck?172+jitter(66):419+jitter(114)-55*f
    const pts=[[p-8,61,-9-a],[p+5,72+a,10-9*f],[35+p*.61,65+a,14-8*f],
      [56,44+11*f,4-15*f],[x,7+a,-6-17*f],
      [x+2+drift*.24,-39,-12-16*f],[x+drift*.45+2,-89,-21-15*f],
      [x+drift*.84+14,-135,-26-14*f],[x+drift+27,-176,-27-11*f]]
    if(tuck)pts.splice(-1,1,[x+drift+12,-len,-23])
    else pts.push([x+drift+14,-231,-15-12*f],[x+drift+8,-281,8+5*f],
      [x+drift+21,-332,41+5*f],[x+drift+9,-len+24,45+a],
      [x+drift-3,-len,41+a])
    lay(pts,tuck?.46+random():1.73+random()*2.93,.08+jitter(.31))
  }
  for(let i=0;i<(tuck?10:17);i++){
    const f=random(),a=jitter(6),x=56+9*f
    lay([[part*s-3,49,-4],[9+part*s,60+a,11],[33,54+a,11-4*f],
      [x,28+a,3-9*f],[x+5,0,-6-11*f],
      [x+9,-44+a,-7-6*f],[x+9,-84-f*44,-14+a],[x+15,-107-f*55,-18+f*10]],.52+random()*1.36,.12)
  }
}

function shortWaves(s,lock,random){
  const lay=(p,w,d=0)=>lock(p,w,w,s,d)
  const jitter=scale=>(random()-.5)*scale
  // Curved, offset, irregular layers converge into the undercut. Leave
  // exposed shorter hairs at the temples and a shallow V at the neckline.
  for(let i=0;i<95;i++){
    const f=(i+random())/95,a=f*1.67,x=Math.sin(a),back=Math.cos(a)
    const r=jitter(7),h=jitter(11),t=5*Math.sin(f*11),u=9*Math.sin(f*7+1)
    const len=-103+86*f*f+jitter(19)
    const q=1+random()*.06
    lay([[-s*13+jitter(7),94,-72+jitter(25)],
      [-s*12+11*x,119+r,-90-26*back],
      [43*x-s*6,115+h,-96-60*back],
      [71*x-s*5+t*.44,84+h,-100-89*back],
      [84*x*q+t,51+h,-102-105*back],
      [85*x*q+r,14+h+20*f*f,-104-106*back],
      [78*x*q+u,-25+h*.6+40*f*f,-117-82*back],
      [65*x+u*.66-3,-51+h*.6+47*f*f,-123-65*back],
      [49*x+t-4,len+17,-127-54*back+r],
      [40*x+t-4,len,-138-31*back+h*.4]],3.6+random()*4.6,jitter(.26))
  }
  for(let j=0;j<65;j++){
    const f=(j+random())/65,r=jitter(8),d=jitter(11),h=9*Math.sin(f*9)
    const base=-22-79*f,tip=-102-64*f
    lay([[-s*15,81,-24-69*f],[9,111+r,-13-86*f],
      [42,111+d,-11-103*f],
      [70+d*.52,90+h,base],
      [85+d*.68,66+r,base-10],
      [86+d*.5,47+r,base-25],
      [82+r,29+d,base-39],
      [77+d*.43,11-19*f+r,tip+21],
      [69+d,6-37*f+r,tip-5],
      [57+d,-17-49*f+r,tip-26+11*f]],3+random()*4.4,jitter(.21))
  }
  for(let j=0;j<42;j++){
    const f=(j+random())/42,d=jitter(7)
    lay([[33,92,-25-64*f],[63,88+d,-29-74*f],
      [78+d*.6,64+d,-35-86*f],
      [84+d,45+d,-39-91*f],[81+d,22+d,-47-99*f],
      [74+d,10+d-21*f,-72-82*f],[61+d,-9+d-38*f,-103-74*f]],2.4+random()*2,-.07)
  }
  // The visible lower break of the short undercut.
  for(let j=0;j<58;j++){
    const f=(j+random())/58,q=f*1.47,x=Math.sin(q),z=Math.cos(q),h=jitter(10)
    lay([[x*56,51,-104-91*z],[x*84,15,-111-100*z],
      [x*79+jitter(7),-27+31*f,-123-79*z],[x*70-3,-54+39*f,-126-65*z],
      [x*54-5,-80+49*f+h,-134-46*z],[x*42-3,-110+64*f+h,-130-40*z]],3.4+random()*2.2,-.13)
  }
  // Blend the short temple hairs from the swept side into the hairline.
  for(let j=0;j<38;j++){
    const f=(j+random())/38,d=jitter(9),z=-36-35*f
    lay([[65,45,z+11],[70+5*f,36,z+8],
      [71+6*f,22,z-2],[71+6*f,9,z-9],
      [70+6*f,-4+d,z-14],[63+9*f,-14+d+9*f,z-21]],
      .95+random()*1.5,-.09)
  }
  for(let j=0;j<45;j++){
    const f=(j+random())/45,d=jitter(9),z=-91-52*f
    lay([[74,43,z+15],[82-5*f,16,z-2],
      [81-9*f,-2,z-15],[77-14*f,-22+d,z-24],
      [64-18*f,-43+d,z-27],[53-21*f,-61+d-21*f,z-36]],
      1.94+random()*2.6,-.12)
  }
  // Split fringe. The two sides are intentionally not mirror images.
  for(let i=0;i<41;i++){
    const f=(i+random())/41,r=jitter(8),d=jitter(8),q=s>0?9:0
    const loose=8*Math.sin(f*17.5)
    lay([[-s*17,74,-31-41*f],[-s*17,101+r,-7-39*f],
      [5-s*11,106+r,14-34*f],[33+23*f+q,90+d,19-46*f],
      [44+32*f+q*.4,61+r+loose,17-54*f],
      [41+38*f,35+d,11-58*f],[26+56*f,12+15*f+d,14-58*f],
      [22+52*f,3+loose+d+10*f,8-52*f]],3+random()*5,.04+jitter(.24))
  }
  for(let i=0;i<27;i++){
    const f=(i+random())/27,a=jitter(16),q=s>0?4:-2
    lay([[-s*18,87,-32],[-s*19,97+f*7,-6],[7-s*16+f*20,88+a,23],
      [12+35*f+q,62+a,27-f*12],[11+42*f+q,34+a,26-f*24],
      [(s>0?-10:17)+47*f,-2+a+random()*16+f*3,14-f*21]],1+random()*3.65,.08)
  }
}

export function sculptHair(male,style){
  const guides=[]
  let seed=male?2541:347
  const rand=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
  function lock(points,radius,depth,side,accent=0){
    guides.push({points:points.map(([x,y,z])=>new T.Vector3(side*x,y,z)),
      radius:.5*(radius+depth),tone:.78+rand()*.4+accent})
  }
  const basic=style===(male?'short04':'long01')
  for(const side of [-1,1]){
    if(basic)(male?shortWaves:longWaves)(side,lock,rand)
    else if(isBarber(style))barber(style,side,lock,rand)
    else if(style==='flow_tail')pony(side,lock,rand)
    else if(style==='flow_glam'||style==='flow_lob')layered(style,side,lock,rand)
    else groom(style,male,side,lock,rand)
  }
  const mesh=makeFibres(guides,male?24:style==='flow_glam'?48:36,rand)
  mesh.userData.style=style
  return mesh
}
