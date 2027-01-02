import {MathUtils,Quaternion,Vector3} from 'three'
import {cuePhase,shapeCue} from './phrasing.js'
import {performanceCue} from './choreography.js'
import {poseHand,reach,touch} from './contacts.js'

const v=(...p)=>new Vector3(...p)
const point=(a,key)=>a.root.worldToLocal(a.bones[key].getWorldPosition(v()))
const {smoothstep,clamp}=MathUtils
const PI=Math.PI,rad=PI/180
const rise=(x,l,r)=>smoothstep(x,l,r)
const pulse=(x,a,b,c,d)=>rise(x,a,b)*(1-rise(x,c,d))

export const gestures=[
  {id:'wave',name:'挥手问好',seconds:2.48},
  {id:'nod',name:'点头微笑',seconds:1.93},
  {id:'peace',name:'镜头比耶',seconds:2.65},
  {id:'heart',name:'指尖比心',seconds:2.78},
  {id:'thanks',name:'抚胸致意',seconds:2.53},
  {id:'wink',name:'俏皮眨眼',seconds:1.68},
  {id:'look',name:'回头看你',seconds:3.6},
  {id:'spin',name:'展示穿搭',seconds:2.7},
  {id:'offer',name:'掌心展示',seconds:3.02},
  {id:'tip',name:'抬手致意',seconds:2.24},
  {id:'exhale',name:'松肩舒气',seconds:3.86}
]

// Unhurried, independent beats. Use the same clock as the pose so pausing
// and resuming never jumps to a new phase. No arm IK runs on ordinary idles.
function interlude(a,now){
  if(!a.ambient||a.config?.workRole||now<(a.restUntil||0))return null
  const work=!!a.onDuty,cycle=work?37:54
  const t=(now+(a.male?3.9:0))%cycle
  const beats=work?[[7,'focus',3.8],[19,'listen',3.1],[31,'rest',3.35]]:
    [[10,'listen',3.65],[18,'distant',4.22],[26,'rest',4.35],[36,'exhale',3.86],[46,'focus',3.45]]
  for(const [start,id,seconds] of beats)if(t>=start&&t<start+seconds)
    return {id,seconds,at:now-(t-start),ambient:true}
  return null
}
export function gestureAt(a,now){
  let g=a.reaction
  if(g&&now>=g.at+g.seconds){
    const next=a.queued
    a.queued=null
    a.reaction=g=next?{...next,at:now}:null
    a.restUntil=now+3
  }
  if(!g)g=interlude(a,now)
  if(!g)return null
  const t=clamp((now-g.at)/g.seconds,0,1)
  const blend=pulse(t,0,.286,.7,1)
  const cue=performanceCue(a,g.id,cuePhase(g.id,t))
  return {...g,t,blend,cue:shapeCue(cue,g.id,t,a.male)}
}

export function idleAt(a,now){
  const t=now+(a.male?2.6:0)
  const breath=.77*Math.sin(t*1.69+.16*Math.sin(t*.35))+.23*Math.sin(t*1.14)
  const shift=.68*Math.sin(.61*t+.28)+.32*Math.sin(.98*t-.43)
  const look=.68*Math.sin(t*.72)+.32*Math.sin(t*1.47)
  return {breath,shift,look}
}

// Build a trajectory in avatar coordinates. Leading the wrist with the
// elbow and delaying the fingertips avoids the hinged, flat-palm wave.
function raised(a,g,pose,side,hold){
  const {id}=g,s=side==='Left'?1:-1
  const head=point(a,'Head'),m=a.male
  const eye=head.y+a.eyeY-a.rest.Head.point.y
  const cue=hold?{}:g.cue
  const depth=pose.seated?.203:.184
  const wrist=v(head.x+s*(m?.209:.202),eye-(m?.135:.118),head.z+depth)
  if(pose.seated)wrist.x+=s*(m?.049:.091)
  const axis=v(-s*.12,1,-.04)
  const palm=v(-s*.19,-.04,1)
  const pole=v(s*.64,-1,-.18)
  const flick=cue.flick||0
  if(id==='wave'){
    axis.x+=s*flick
    axis.z+=.24*flick
    // A small roll follows the main wrist motion, with less excursion
    // at the elbow when starting from an already raised arm.
    const held=pose.id==='peace'||pose.id==='salute'
    wrist.z+=.018*flick
    palm.x+=s*.38*flick
    palm.y+=.105*flick
    pole.x+=s*(held?.044:.086)*flick
  }else if(id==='peace'){
    wrist.x-=s*.039
    wrist.y-=.009
    axis.x=-s*(.19+flick)
    axis.z+=.051*flick
    palm.x=-s*.07
    pole.x=s*.43
  }else if(id==='offer'){
    // Open the palm upward, with a small rolling motion toward the viewer.
    wrist.x+=s*(m?-.021:.038)
    wrist.y-=m?.236:.219
    wrist.z+=pose.seated?.139:.114
    axis.set(s*(.27+flick),.23,1)
    palm.set(-s*.22,1,-.05)
    pole.set(s*.52,-1,-.44)
  }else if(id==='tip'){
    // Stop outside the temple, leaving room for the hairline and earrings.
    wrist.x+=s*.024
    wrist.y+=.075
    wrist.z-=.046
    axis.set(-s*(.96-flick),.58+.17*flick,.19)
    palm.set(-s*.24,-.89,.64)
    pole.set(s*.83,-1.33,-.14)
  }else{
    const twist=clamp((pose.seated?.079:m?.535:.14)-.48*pose.turn,0,.94)
    wrist.x-=s*(m?.047:.008)
    wrist.y-=.036
    axis.set(-s*(.69+flick),1,.373)
    palm.set(s*Math.sin(twist),0,-Math.cos(twist))
    pole.x=s*.35
  }
  wrist.x+=s*(cue.wrist||0)*.001
  wrist.y+=(cue.up||0)*.001
  wrist.z+=(cue.reach||0)*.001
  return {wrist,axis,palm,pole,flex:cue.curl||0}
}
export function presentHand(a,pose,id,time){
  const p=2*PI*time/12
  const live=id==='wave'
  const breathe=Math.sin(3*p-.39)
  const follow=Math.cos(2*p+.14)
  const tilt=live?.087*Math.sin(4*p+.62)+.054*follow:.058*follow
  const loose=live?.051+.032*Math.sin(4*p-.11):.009+.008*breathe
  const side=pose.seated?'Left':'Right'
  const {wrist,axis,palm,pole}=raised(a,{t:.45,id},pose,side,true)
  wrist.y+=.0065*breathe
  wrist.x+=follow*(live?.012:.006)
  wrist.z+=.0075*Math.sin(2*p+.14)
  axis.x+=tilt
  palm.x+=.45*tilt
  reach(a,side,wrist,pole)
  poseHand(a,side,axis,palm,id,loose)
}
export function moveArm(a,pose,g){
  if(!g?.cue||g.cue.arm<=0)return
  const side=pose.seated?'Left':'Right',s=pose.seated?1:-1
  const {id,t,cue}=g,blend=cue.arm,chest=id==='thanks'
  const key=side+'Hand',wrist=a.bones[key]
  if(cue.shoulder)a.bones[side+'Shoulder'].rotateZ(s*cue.shoulder*rad)
  const start=point(a,key),elbow=point(a,side+'ForeArm'),shoulder=point(a,side+'Arm')
  const q0=wrist.getWorldQuaternion(new Quaternion())
  const fingers=Object.entries(a.bones).filter(([k])=>k.startsWith(key)&&k!==key)
    .map(([,b])=>[b,b.quaternion.clone()])
  let end,pole
  if(chest){
    const tag='chest/'+pose.id
    touch(a,tag)
    const data=a.contactCache.get(tag)
    end=data.goal
    pole=data.pole.clone()
  }else{
    const target=raised(a,g,pose,side,false)
    end=target.wrist
    pole=target.pole
    poseHand(a,side,target.axis,target.palm,id,target.flex)
  }
  const q1=wrist.getWorldQuaternion(new Quaternion())
  const handBlend=cue.hand
  // The outbound sweep clears the ribs and the sleeve. On the return
  // the elbow drops first and the wrist takes a narrower, lower path.
  const back=rise(t,.51,.73)
  const bend=point(a,side+'Arm')
  const original=start.clone().sub(shoulder).normalize()
  const guide=elbow.sub(shoulder)
  guide.addScaledVector(original,-guide.dot(original)).normalize()
  const travel=start.lerp(end,blend),arc=cue.arc
  travel.x+=s*arc*((chest?.076:.067)-.012*back)
  travel.z+=arc*(pose.seated?.094:chest?.141:id==='tip'?.151:.112)
  travel.y+=arc*((id==='tip'?.028:.012)-.034*back)
  travel.z+=arc*((id==='offer'?.013:.005)-.016*back)
  const direction=travel.clone().sub(bend).normalize()
  guide.lerp(pole,rise(blend,0,.85)).addScaledVector(v(s,0,-.14),arc*.32)
  // Deflect the elbow gradually before the pole approaches the arm axis.
  const parallel=Math.abs(guide.clone().normalize().dot(direction))
  guide.x+=s*.21*rise(parallel,.955,.997)
  reach(a,side,travel,guide)
  wrist.quaternion.copy(wrist.parent.getWorldQuaternion(new Quaternion()).invert().multiply(q0.slerp(q1,handBlend)))
  // Guide the palm with the forearm through the middle of a reach. The
  // articulated fingertip pose and the final contact stay unconstrained.
  if(arc>0){
    const fore=wrist.position.clone().normalize()
    const hand=a.bones[key+'Middle1'].position.clone().normalize().applyQuaternion(wrist.quaternion)
    const angle=fore.angleTo(hand)
    const limit=id==='tip'?.37:.51
    if(angle>limit){
      const bend=new Quaternion().setFromUnitVectors(hand,fore)
      wrist.quaternion.premultiply(new Quaternion().slerp(bend,(1-limit/angle)*arc*(1.57-.57*arc)))
    }
  }
  for(const [b,q] of fingers){
    // Index and thumb lead the fan on opening. Fold the little finger
    // first, without changing the authored pinch or the contact pose.
    const order=b===a.bones[key+'Pinky1']?.19:b===a.bones[key+'Ring1']?.12:
      b===a.bones[key+'Index1']||b===a.bones[key+'Thumb1']?-.09:0
    const delay=chest?0:order*handBlend*(1-handBlend)
    b.quaternion.slerp(q,1-handBlend+delay)
  }
}

// Eye darts lead head turns. An asymmetric closing/opening curve gives short
// blinks even at the desktop frame rate. Only the iris moves, never the lashes.
function blinkAt(t){
  const p=t%19.75
  let value=0
  for(const at of [3.05,7.72,10.99,11.38,16.36]){
    const d=p-at
    if(d>=0&&d<.251)value=Math.max(value,pulse(d,0,.083,.109,.251))
  }
  return value
}
export function expression(a,seconds,idle,g){
  const m=a.male,phase=seconds+(m?1.91:0)
  const b=g?.blend||0,id=g?.id
  const squint=m?.115:.162,rest=m?.027:.011
  const standing=a.config.pose==='idle'
  let pitch=standing?.28*idle.breath:.55*idle.look,yaw=0,roll=.4*idle.shift
  let smile=(m?.101:.144)+.018*idle.breath,brow=0,cheek=0,wink=0
  const read=phase%12.9
  let x=.0022*idle.look+.007*pulse(read,4.4,4.56,5.7,5.91)-.005*pulse(read,8.95,9.08,9.73,9.86)
  let y=.0011*idle.breath+.0028*pulse(read,4.4,4.6,5.7,5.91)
  let blink=blinkAt(phase)
  if(g?.cue){
    const c=g.cue
    pitch+=c.pitch+(id==='focus'&&a.onDuty?2.3*b:0)
    yaw+=c.yaw
    roll+=c.roll
    smile+=c.smile
    brow+=c.brow
    cheek+=c.dimple+.16*c.smile
    wink=c.wink
    blink=id==='wink'?blink*(1-b):Math.max(blink,c.blink)
    x+=c.gazeX*.001
    y+=c.gazeY*.001
  }
  // Let the pupils arrive before the head. This layer stays independent
  // of the duration and the fitting anchor calculations.
  if(!g&&a.fitting){
    const f=a.fitting, u=clamp((seconds-f.at)/f.seconds,0,1)
    const forward=pulse(u,.004,.122,.592,.85)
    const side=a.config.pose==='sit'?1:-1
    const glance=f.kind==='shoe'?[-5.7,8.4]:f.kind==='handbag'?[6.8,6.8]:
      f.kind==='watch'?[-3.1,7.1]:f.kind==='trousers'?[side*2.2,7.8]:
      f.kind==='hair'?[side*4.2,-4.6]:f.kind==='eyewear'?[side*3.6,-1.2]:
      f.kind==='earrings'?[side*4.4,1.3]:[side*1.7,5.8]
    x+=forward*glance[0]*.001
    y+=forward*glance[1]*.001
    blink=Math.max(blink,.74*pulse(u,.762,.807,.816,.89))
    smile+=.104*pulse(u,.31,.611,.694,.97)
  }else if(!g&&a.config.workRole){
    const work=Math.max(0,seconds-(a.workStart||0))
    const role=a.config.workRole
    if(role==='coffee'){
      const t=work%8.2
      const greet=pulse(t,1.72,2.69,4.63,5.52)
      x+=.0047*(1-greet)
      y+=.0059*(1-greet)
      smile+=.205*greet
    }else if(role==='photo'){
      const t=work%12.4
      x+=.0065*(pulse(t,.38,1.63,4.47,5.4)-pulse(t,6.38,7.5,10.21,11.4))
      smile+=.126*pulse(t,1.41,2.46,4.51,5.67)
      brow+=.127*pulse(t,7.01,7.91,9.72,10.79)
    }else if(role==='show'){
      const t=work%10.4
      x-=.0074*pulse(t,4.8,5.94,7.65,8.44)
      smile+=.147*pulse(t,5.2,6.64,7.4,8.75)
    }
  }
  // Additive movement after the authored stance. Neck and head share
  // the larger turns; grounded hands and the floor solve remain unchanged.
  a.bones.Neck.rotateY(yaw*rad*.33)
  a.bones.Neck.rotateX(pitch*rad*.23)
  a.bones.Head.rotateY(yaw*rad*.67)
  a.bones.Head.rotateX(pitch*rad*.77)
  a.bones.Head.rotateZ(roll*rad)
  const channel=(key,value)=>a.avatar.setExpression(key,clamp(value,0,1))
  channel('mouthSmile',smile)
  channel('mouthDimple',cheek)
  const lift=.118*smoothstep(smile,.16,.73)+.084*Math.max(0,smile-.14)
  for(const side of ['Left','Right']){
    const left=side==='Left'
    channel('browInnerUp'+side,rest+.23*brow)
    channel('browOuterUp'+side,brow*(left?.85:1))
    channel('eyeSquint'+side,(squint+cheek*.72+lift+(left?.08*wink:0))*(1-(left?Math.max(wink,blink):blink)))
    channel('eyeBlink'+side,left?Math.max(wink,blink):blink)
  }
  a.detailMesh?.mesh.material.userData.lids?.set(Math.max(wink,blink),blink)
  a.eyes.material.userData.gaze?.set(x,y)
}
