import {Vector3,MathUtils} from 'three'
import {jointAt,turnJoint,guideHand,guideContact} from './fitting.js'
import {reach,poseHand} from './contacts.js'
import {followTread} from './standing.js'

const {sin,cos,PI}=Math
const {smoothstep:s}=MathUtils
const v=(...p)=>new Vector3(...p)
const pulse=(t,a,b,c,d)=>s(t,a,b)*(1-s(t,c,d))
const phase=(a,time)=>Math.max(0,time-(a.workStart||0))
function showBeat(tm){
  const t=tm%10.4
  // Slightly lengthen the last step before presenting. The look
  // precedes the hips, and the hand leaves the waist before unwinding.
  const stride=PI*(1.6*t-.26*s(t,3.95,5.36))
  return {t,stride,walk:pulse(t,0,.68,4.29,5.39),
    turn:pulse(t,4.84,6.47,7.49,9.54),hold:pulse(t,5.36,6.42,7.45,8.59)}
}
// Rotations belong on the avatar root so a player can still turn the
// desktop companion while the model is presenting either side.
export function workTurn(a,time){
  const tm=phase(a,time)
  if(a.config.workRole==='show'){
    const {walk,turn,stride}=showBeat(tm)
    return walk*.081*sin(stride-.137)+turn*1.026
  }
  if(a.config.workRole==='photo'){
    const t=tm%12.4
    return -.53*pulse(t,.72,2.49,4.56,6.21)+.57*pulse(t,6.28,8.12,10.21,12.21)
  }
  if(a.config.workRole==='coffee'){
    const t=tm%8.2
    return -.203*cos(PI*t/4.1)+.067*pulse(t,1.41,2.73,3.97,5.33)
  }
  return 0
}
function service(a,tm){
  const t=tm%8.2
  const offer=pulse(t,1.54,3.31,4.43,6.52),support=pulse(t,.17,1.48,2.43,3.93)
  const load=pulse(t,.16,1.03,1.41,2.57),liftOff=pulse(t,.85,1.72,2.15,3.18)
  const catchBack=pulse(t,4.49,5.64,6.22,7.92)
  turnJoint(a,'Spine',.042*offer+.013*load,-.062*offer,.029*load-.017*catchBack)
  turnJoint(a,'Spine2',.024*offer,.071*load-.027*catchBack,-.016*load)
  turnJoint(a,'LeftShoulder',0,-.046*offer,.037*liftOff)
  turnJoint(a,'RightForeArm',-.039*catchBack,0,-.018*catchBack)
  const hip=jointAt(a,'Hips')
  const lift=hip.y+.195+.041*offer+.006*sin(PI*t*4/8.2)-.014*load+.026*liftOff+.011*catchBack
  turnJoint(a,'Head',.16*(1-offer)+.08*pulse(t,3.26,3.62,3.68,4.01),.12-.17*offer,0)
  const tray=v(.14+.017*offer-.018*load+.019*catchBack,lift,.269+.177*offer+.019*liftOff)
  reach(a,'Left',tray,v(1,-1,.05))
  poseHand(a,'Left',v(-.53,.01,.87),v(.04,1,0),'offer',.12)
  if(support>0){
    // The supporting hand reaches the sleeve from the side. Locate the
    // cup from the supporting palm, not from the desired wrist position:
    // a shorter arm can stop just shy of the extended tray.
    const target=jointAt(a,'LeftHandMiddle1')
    const hand=a.rest.RightHand.point.distanceTo(a.rest.RightHandIndex3.point)
    target.add(v(-.0725-.483*hand-.045*(1-support),.04,-.074))
    guideHand(a,'Right',support,target,v(.59,.127,.80),v(.87,.07,-.56),'tip',.109)
  }
}
function editorial(a,tm){
  const t=tm%12.4,first=pulse(t,.39,2.13,4.49,6.15),second=pulse(t,6.58,7.96,10.21,12.3)
  const ready=pulse(t,.16,1.73,4.17,5.74),returnToLens=pulse(t,6.14,7.38,9.98,11.66)
  const accent=pulse(t,2.41,2.83,3.22,4.31)-pulse(t,8.07,8.65,9.17,10.12)
  turnJoint(a,'Neck',-.028*ready,.137*ready-.126*returnToLens,.028*second)
  turnJoint(a,'Head',-.058*first+.037*second-.035*accent,.295*ready-.273*returnToLens,-.081*first+.069*second)
  turnJoint(a,'LeftForeArm',.098*first,0,.055*first)
  turnJoint(a,'RightArm',-.068*second,.038*second,-.058*second)
  turnJoint(a,'RightForeArm',.072*second,0,.019*second)
  guideContact(a,'Right',first,'chest/idle')
  guideContact(a,'Left',second,'waist')
}
function runway(a,tm){
  const {t,stride,walk,turn,hold}=showBeat(tm)
  const glance=pulse(t,4.39,5.94,7.25,9.16)
  const sway=walk*sin(stride)
  const weight=walk*cos(stride)
  turnJoint(a,'Spine',.018*walk,-.056*sway,.031*weight)
  turnJoint(a,'Spine2',-.015*walk,-.028*sway,-.019*weight)
  turnJoint(a,'Neck',-.014*walk,-.195*glance,-.019*hold)
  turnJoint(a,'Head',-.043-.021*hold,-.369*turn-.071*glance+.063*sway,-.059*hold-.019*weight)
  for(const [name,k] of [['Left',1],['Right',-1]]){
    const swing=k*sway
    const knee=walk*Math.pow(Math.max(0,k*cos(stride+.128)),2)*.623
    const passing=walk*k*sin(stride-.206)
    const toe=walk*Math.pow(Math.max(0,k*cos(stride-.41)),2)
    turnJoint(a,name+'UpLeg',-.248*swing-.549*knee,.036*passing,-.032*sway-.025*k*walk)
    turnJoint(a,name+'Leg',knee,0,0)
    turnJoint(a,name+'Foot',.214*swing-.239*knee-.054*toe,.038*k*walk,.014*sway)
    turnJoint(a,name+'Shoulder',0,.043*sway,.016*k*weight)
    turnJoint(a,name+'Arm',.241*passing-.032*walk,.032*weight,.049*k*walk)
    turnJoint(a,name+'ForeArm',-.079*walk+.054*passing,.018*sway,0)
    turnJoint(a,name+'Hand',.036*k*walk*sin(stride-.57),.019*weight,0)
  }
  if(walk>0)followTread(a)
  guideContact(a,'Left',hold,'waist')
}
export function workPose(a,time){
  const role=a.config.workRole
  if(!role)return
  const tm=phase(a,time)
  if(role==='coffee')service(a,tm)
  if(role==='photo')editorial(a,tm)
  if(role==='show')runway(a,tm)
}
