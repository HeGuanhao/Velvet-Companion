// Secondary performance pass. The wardrobe clip defines the pose and the
// collision targets. This layer changes intention, timing and follow-through
// before contact IK. All samples are functions of the game clock, so a pause,
// a seek or a lower refresh rate give the same result.
import {MathUtils} from 'three'
const {smoothstep:s}=MathUtils
const {sin,cos,PI}=Math
const bell=(t,a,b,c,d)=>s(t,a,b)*(1-s(t,c,d))
const tau=2*PI

// Anticipation and recovery are separate. The clamped cubic joins at rest
// with matching first derivatives and leaves the middle of a hold intact.
const timings={
  wave:[.033,.335,.635,.976],peace:[.026,.331,.652,.982],
  heart:[.052,.329,.663,.973],thanks:[.034,.324,.66,.974],
  nod:[.044,.341,.703,.967],wink:[.052,.37,.676,.976],
  look:[.053,.316,.716,.975],spin:[.03,.274,.723,.98],
  tip:[.054,.345,.639,.971],offer:[.04,.326,.66,.97],
  exhale:[.021,.356,.713,.978],listen:[.047,.365,.682,.967],
  distant:[.031,.326,.69,.982],rest:[.041,.319,.718,.978],focus:[.055,.354,.654,.98]
}
function beat(k,t){
  const q=timings[k]
  if(!q)return t
  const x=Math.min(1,Math.max(0,t))*5
  const i=Math.min(4,Math.floor(x)),u=x-i
  const y=j=>j<=0?0:j>4?1:q[j-1]
  const a=y(i),b=y(i+1),d=b-a
  const m=y(i)-y(i-1),n=y(i+2)-y(i+1)
  const l=2*m*d/(m+d),r=2*d*n/(d+n)
  return a+u*(1-u)*((1-u)*l-u*r)+u*u*(3-2*u)*d
}
export function cuePhase(id,t){
  // Leave enough time for a full reach. Most of the nonlinear phrasing
  // belongs to the face. A long wrist sweep uses a shallower time warp.
  const mix=id==='wave'||id==='tip'||id==='peace'||id==='thanks'||id==='heart'||id==='offer'?.19:.43
  return t+(beat(id,t)-t)*mix
}

export function shapeCue(c,id,t,male){
  if(!c)return c
  const k=male?1:-1
  const prepare=bell(t,0,.079,.084,.211)
  const take=bell(t,.14,.386,.541,.79)
  const settle=bell(t,.618,.792,.813,1)
  const follow=bell(t,.26,.469,.657,.932)
  const late=bell(t,.415,.54,.597,.72)
  const flash=bell(t,.21,.337,.365,.481)
  const gaze=bell(t,.015,.142,.226,.391)
  switch(id){
    case 'wave':
      c.up+=8.4*flash-3.1*late
      c.wrist+=4.2*follow-3*settle
      c.reach+=9.6*flash-4.5*late
      c.flick+=.061*sin((t-.235)*9.3*PI)*take
      c.roll+=k*(.86*follow-.57*prepare)
      c.yaw-=1.72*take
      c.curl+=.094*settle
      break
    case 'peace':
      c.wrist+=6.8*flash-4.2*late
      c.flick+=.044*(late-flash)
      c.roll+=1.89*follow-.45*settle
      c.pitch-=1.01*flash
      c.dimple+=.065*follow
      break
    case 'heart':
      c.reach+=16*late
      c.wrist-=4.8*late
      c.up+=6*late
      c.flick+=.065*late
      c.pitch+=1.6*late-.72*settle
      c.smile+=.092*follow
      break
    case 'thanks':
      c.pitch+=1.93*late-.83*prepare-.62*settle
      c.roll+=.9*k*(take-.47*settle)
      c.gazeY+=1.36*gaze
      c.dimple+=.039*follow
      break
    case 'offer':
      c.reach+=13*late
      c.up+=6*flash-3*settle
      c.flick+=.061*(late-flash)
      c.curl+=.06*flash-.037*late
      c.yaw+=2.28*(follow-.42*prepare)
      break
    case 'tip':
      c.flick+=.089*late
      c.up+=5.8*late
      c.reach+=12*late
      c.pitch+=2.35*flash-1.11*late
      c.brow+=.096*gaze
      break
    case 'nod':
      c.pitch+=-1.83*prepare+1.42*flash-.88*settle
      c.roll-=k*1.36*follow
      c.yaw+=1.72*k*late
      c.smile+=.07*follow
      break
    case 'wink':
      c.yaw+=k*(2.76*take-.83*settle)
      c.roll+=1.27*flash-.7*settle
      c.gazeX+=2.91*k*gaze
      c.dimple+=.079*late
      break
    case 'look':
      c.yaw+=k*(2.16*prepare-3.19*flash+2.3*settle)
      c.pitch+=.9*gaze-1.25*follow
      c.roll+=k*1.73*late
      c.gazeX+=1.88*k*follow
      break
    case 'spin':
      // The fitted body and the game share one turn clock. A second
      // time warp here used to compress both foot changes into ~0.35 s.
      // Keep the gaze lead, with a quiet approach to both endpoints.
      c.turn=s(t,.035,.965)
      c.yaw+=6.4*flash-4.81*follow
      c.pitch+=1.74*prepare-.85*settle
      c.blink=Math.max(c.blink,bell(t,.363,.398,.409,.452))
      break
    case 'exhale':
      c.shoulder+=1.03*flash-.67*follow
      c.pitch+=2.26*follow-1.31*gaze
      c.roll+=k*1.37*settle
      break
    case 'listen':
      c.roll+=2.65*k*(take-.31*settle)
      c.yaw+=k*(3.21*flash-1.76*settle)
      c.brow+=.064*late
      break
    case 'distant':
      c.yaw+=k*(3.77*take-1.3*settle)
      c.pitch-=2.3*follow
      c.gazeY-=1.55*gaze
      break
    case 'rest':
      c.pitch+=2.45*follow-.51*settle
      c.roll-=k*1.82*take
      c.blink=Math.max(c.blink,bell(t,.257,.311,.495,.581))
      break
    case 'focus':
      c.pitch+=1.84*flash-.76*settle
      c.gazeY+=1.82*gaze
      c.brow+=.102*follow
      c.roll+=k*1.35*(take-settle)
  }
  return c
}

// Roll the head and scapula in counterphase. Don't perturb the pelvis, feet
// or seated support shoulder. The seconds passed here belong to the 12 s
// authored stance, including its existing per-character offset.
export function settleStance(a,id,phase){
  const p=phase*tau
  const w=sin(p-.71),slow=cos(p+.47),air=sin(3*p-.29+.21*w),lag=sin(3*p-.87+.21*w)
  const hold=sin(2*p+.83)
  const k=a.male?1:-1
  const neck=a.bones.Neck,head=a.bones.Head
  const nod=(x,y,z)=>{
    neck.rotateY(y*.38)
    neck.rotateX(x*.31)
    head.rotateY(y*.62)
    head.rotateX(x*.69)
    head.rotateZ(z)
  }
  const release=(side,x,y,z)=>{
    const elbow=a.bones[side+'ForeArm'],hand=a.bones[side+'Hand']
    elbow.rotateX(x)
    hand.rotateY(y)
    hand.rotateZ(z)
  }
  switch(id){
    case 'idle':
      nod(.018*air,.048*k*w,.017*hold)
      release('Left',.017*slow,-.049*lag,.037*hold)
      release('Right',-.022*slow,.045*air,-.021*lag)
      break
    case 'salute':
      nod(-.019*air,.024*slow,.035*w)
      release('Left',.026*w,.046*hold,.033*air)
      break
    case 'cover':
      nod(-.021*air,.072*slow-.021,.023*hold)
      release('Left',-.027*slow,.036*lag,.03*w)
      break
    case 'hip':
      nod(.027*air,-.083*w,.042*slow)
      release('Right',.033*w,.071*hold,.035*lag)
      break
    case 'sit':
      nod(.026*air+.015,.075*slow,.033*hold)
      break
    case 'skirt':
      nod(.024*air-.016,-.066*w,-.039*slow)
      break
    case 'peace':
      nod(.018*slow,.035*w,.022*hold+.034)
      release('Left',.023*w,.049*lag,-.028*slow)
      break
    case 'relaxed':
      nod(.016*hold,.056*slow,.043*w)
      release('Left',-.035*slow,.056*lag,.031*air)
      release('Right',.029*slow,-.036*hold,.042*w)
      break
    case 'runway':
      nod(-.018*w,.071*hold,-.029*air)
      release('Left',.028*hold,.043*lag,.032*slow)
  }
}

// Glance, approach, touch, release and settle. The tiny stroke across
// a fitting is separate from wrist weight. The finger can stay planted
// while the eye and elbow are already starting the next motion.
const fits={
  shirt:[.03,.397,.583,.996,.103,.302,.694],
  trousers:[.06,.442,.566,.992,.157,.374,.732],
  shoe:[.092,.392,.56,.955,.179,.289,.757],
  eyewear:[.018,.435,.572,.997,.065,.401,.625],
  handbag:[.036,.437,.589,.999,.218,.317,.752],
  watch:[.029,.407,.617,.985,.164,.354,.716],
  earrings:[.012,.454,.559,.999,.064,.412,.633],
  necklace:[.05,.411,.564,.993,.106,.309,.684],
  hair:[.014,.414,.574,.998,.117,.273,.764]
}
export function fittingBeats(kind,t){
  const [a,b,c,d,lead,u,v]=fits[kind]
  const w=bell(t,a,b,c,d)
  const look=bell(t,0,b-lead,c+.104,1)
  return {w,look,sweep:s(t,u,v),relax:bell(t,c,c+.123,c+.141,1),intent:bell(t,0,lead,lead+.021,b)}
}
