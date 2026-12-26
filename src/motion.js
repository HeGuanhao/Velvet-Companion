import {MathUtils,Quaternion,Vector3} from 'three'
import {poseHand,reach,touch} from './contacts.js'

const v=(...p)=>new Vector3(...p)
const point=(a,key)=>a.root.worldToLocal(a.bones[key].getWorldPosition(v()))
const {smoothstep,clamp}=MathUtils
const PI=Math.PI,rad=PI/180
const rise=(x,l,r)=>smoothstep(x,l,r)
const pulse=(x,a,b,c,d)=>rise(x,a,b)*(1-rise(x,c,d))

export const gestures=[
  {id:'wave',name:'挥手问好',seconds:2.45},
  {id:'nod',name:'点头微笑',seconds:1.93},
  {id:'peace',name:'镜头比耶',seconds:2.65},
  {id:'heart',name:'指尖比心',seconds:2.78},
  {id:'thanks',name:'抚胸致意',seconds:2.53},
  {id:'wink',name:'俏皮眨眼',seconds:1.68},
  {id:'look',name:'回头看你',seconds:3.6},
  {id:'spin',name:'展示穿搭',seconds:2.7}
]

// Unhurried, independent beats. Use the same clock as the pose so pausing
// and resuming never jumps to a new phase. No arm IK runs on ordinary idles.
function interlude(a,now){
  if(!a.ambient||now<(a.restUntil||0))return null
  const work=!!a.onDuty,cycle=work?37:54
  const t=(now+(a.male?3.9:0))%cycle
  const beats=work?[[7,'focus',3.8],[19,'listen',3.1],[31,'rest',3.35]]:
    [[10,'listen',3.65],[26,'rest',4.35],[44,'focus',3.45]]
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
  return {...g,t,blend}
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
  const {t,id}=g,s=side==='Left'?1:-1
  const head=point(a,'Head'),male=a.male
  const eye=head.y+a.eyeY-a.rest.Head.point.y
  const beat=hold?0:pulse(t,.18,.34,.65,.83)
  const wave=(t-.265)*PI*6.9
  const waveX=beat*Math.sin(wave),flick=beat*Math.sin(wave-.64)
  const depth=pose.seated?.203:.184
  const wrist=v(head.x+s*(male?.209:.202),eye-(male?.135:.118),head.z+depth)
  if(pose.seated)wrist.x+=s*(male?.049:.091)
  const axis=v(-s*.12,1,-.04)
  const palm=v(-s*.19,-.04,1)
  const pole=v(s*.64,-1,-.18)
  if(id==='wave'){
    wrist.x+=s*(.016*waveX+.007*beat)
    wrist.y+=.009*beat*Math.sin(2*wave)+.008*waveX
    wrist.z+=.014*beat*Math.cos(wave)
    axis.x+=s*(.294*flick-.038*beat)
    axis.z+=.09*waveX
    palm.x+=s*.078*flick
  }else if(id==='peace'){
    wrist.x-=s*.039
    wrist.y-=.009
    wrist.z+=.014*beat
    axis.x=-s*.21
    palm.x=-s*.07
    pole.x=s*.43
  }else{
    // Roll the thumb side up. This is pose-relative and stays fixed when
    // the player rotates the camera or turns the desktop companion.
    const twist=clamp((pose.seated?.079:male?.535:.14)-.48*pose.turn,0,.94)
    wrist.x-=s*(male?.047:.008)
    wrist.y-=.036-.008*beat
    wrist.z+=.032*beat
    axis.set(-s*.69,1,.373)
    palm.set(s*Math.sin(twist),0,-Math.cos(twist))
    pole.x=s*.35
  }
  return {wrist,axis,palm,pole,flex:.047*flick}
}
export function presentHand(a,pose,id){
  const side=pose.seated?'Left':'Right'
  const {wrist,axis,palm,pole}=raised(a,{t:.45,id},pose,side,true)
  reach(a,side,wrist,pole)
  poseHand(a,side,axis,palm,id)
}
export function moveArm(a,pose,g){
  if(!g||!['wave','peace','heart','thanks'].includes(g.id)||g.blend<=0)return
  const side=pose.seated?'Left':'Right',s=pose.seated?1:-1
  const {id,t,blend}=g,chest=id==='thanks'
  const key=side+'Hand',wrist=a.bones[key]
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
    pole=data.pole
  }else{
    const target=raised(a,g,pose,side,false)
    end=target.wrist
    pole=target.pole
    poseHand(a,side,target.axis,target.palm,id,target.flex)
  }
  const q1=wrist.getWorldQuaternion(new Quaternion())
  const handBlend=pulse(t,.04,.328,.655,.97)
  const bend=point(a,side+'Arm')
  const original=start.clone().sub(shoulder).normalize()
  const guide=elbow.sub(shoulder)
  guide.addScaledVector(original,-guide.dot(original)).normalize()
  const travel=start.lerp(end,blend),arc=Math.sin(blend*PI)
  travel.x+=s*arc*(chest?.075:.061)
  travel.z+=arc*(pose.seated?.094:chest?.141:.112)
  travel.y+=arc*(t<.5?.005:-.018)
  const direction=travel.clone().sub(bend).normalize()
  guide.lerp(pole,rise(blend,0,.85)).addScaledVector(v(s,0,-.14),arc*.32)
  if(Math.abs(guide.clone().normalize().dot(direction))>.99)guide.x+=s*.21
  reach(a,side,travel,guide)
  wrist.quaternion.copy(wrist.parent.getWorldQuaternion(new Quaternion()).invert().multiply(q0.slerp(q1,handBlend)))
  for(const [b,q] of fingers)b.quaternion.slerp(q,1-handBlend)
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
  const t=g?.t||0,b=g?.blend||0,id=g?.id
  const squint=m?.104:.078,rest=m?.035:.103
  const standing=a.config.pose==='idle'
  let pitch=standing?.28*idle.breath:.55*idle.look,yaw=0,roll=.4*idle.shift
  let smile=(m?.15:.236)+.022*idle.breath,brow=0,cheek=0,wink=0
  const read=phase%12.9
  let x=.0022*idle.look+.007*pulse(read,4.4,4.56,5.7,5.91)-.005*pulse(read,8.95,9.08,9.73,9.86)
  let y=.0011*idle.breath+.0028*pulse(read,4.4,4.6,5.7,5.91)
  const cue=pulse(t,0,.16,.76,.97)
  let blink=blinkAt(phase)
  if(g){
    switch(id){
    case 'nod':
      pitch+=b*(8+6.6*Math.sin(3.35*PI*t-1.6))
      roll-=b*4.5
      smile+=b*.38
      cheek+=b*.095
      break
    case 'wave':
      yaw+=b*(m?4:-3)
      roll+=b*(m?2.5:3.8)+Math.sin(PI*5*t)*b*.89
      pitch+=b*(1.6+2.1*Math.sin(PI*4*t))
      brow+=.14*pulse(t,.05,.21,.32,.52)
      smile+=b*.36
      cheek+=b*.12
      break
    case 'peace':
      roll+=b*6.8
      pitch+=b*1.7
      smile+=b*.41
      brow+=b*.067
      break
    case 'heart':
      roll-=b*(m?2.5:3.7)
      pitch+=b*(3.3+1.5*Math.sin(t*PI*4))
      cheek+=b*.102
      smile+=b*.38
      break
    case 'thanks':
      pitch+=12.8*pulse(t,.18,.426,.54,.89)
      roll+=b*1.86
      blink=Math.max(blink,.91*pulse(t,.27,.364,.449,.56))
      smile+=b*.226
      break
    case 'wink':
      wink=pulse(t,.213,.338,.482,.623)
      blink*=1-b
      roll+=b*7.5
      cheek+=b*.118
      smile+=b*.42
      brow+=b*.109
      break
    case 'focus':
      yaw-=b*(m?10:7)
      pitch+=b*(a.onDuty?8:5)
      x-=cue*.008
      y+=cue*.009
      brow+=b*.064
      break
    case 'listen':
      yaw+=b*(m?13:-13)
      roll+=b*(m?5:-5)
      pitch-=b*2.5
      x+=cue*(m?.010:-.010)
      brow+=b*.081
      smile+=b*.165
      break
    case 'rest':
      pitch-=b*4.2
      roll+=b*3
      blink=Math.max(blink,.88*pulse(t,.19,.239,.31,.38))
      smile+=b*.092
      break
    case 'look':
      yaw+=b*(m?-21:20)
      roll-=b*6.8
      pitch-=b*2.4
      x+=pulse(t,.02,.13,.552,.727)*(m?-.016:.016)
      smile+=.32*pulse(t,.51,.73,.89,1)
      break
    case 'spin':
      yaw+=13*Math.sin(PI*t*2)*b
      smile+=.26*b
      break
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
  for(const side of ['Left','Right']){
    const left=side==='Left'
    channel('browInnerUp'+side,rest+.23*brow)
    channel('browOuterUp'+side,brow*(left?.85:1))
    channel('eyeSquint'+side,squint+cheek*.73+(left?.08*wink:0))
    channel('eyeBlink'+side,left?Math.max(wink,blink):blink)
  }
  a.eyes.material.userData.gaze?.set(x,y)
}
