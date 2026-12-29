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
  return {t,stride:Math.PI*1.60*t,walk:pulse(t,0,.54,4.52,5.25),
    turn:pulse(t,4.7,6.33,7.38,9.46),hold:pulse(t,5.53,6.52,7.67,8.54)}
}
// Rotations belong on the avatar root so a player can still turn the
// desktop companion while the model is presenting either side.
export function workTurn(a,time){
  const tm=phase(a,time)
  if(a.config.workRole==='show'){
    const {walk,turn,stride}=showBeat(tm)
    return walk*.066*sin(stride)+turn*.98
  }
  if(a.config.workRole==='photo'){
    const t=tm%12.4
    return -.51*pulse(t,.9,2.6,4.44,6.11)+.51*pulse(t,6.28,7.83,10.22,12.2)
  }
  return a.config.workRole==='coffee'?-.25*cos(PI*tm/4.1):0
}
function service(a,tm){
  const t=tm%8.2,offer=pulse(t,1.48,3.16,4.39,6.41),support=pulse(t,.25,1.37,2.61,3.84)
  const hip=jointAt(a,'Hips')
  const lift=hip.y+.189+.034*offer+.010*sin(PI*t*4/8.2)
  turnJoint(a,'Head',.16*(1-offer)+.08*pulse(t,3.26,3.62,3.68,4.01),.12-.17*offer,0)
  const tray=v(.136+.023*offer,lift,.277+.17*offer)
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
  turnJoint(a,'Head',-.07*first+.041*second,.39*first-.36*second,-.067*first+.098*second)
  guideContact(a,'Right',first,'chest/idle')
  guideContact(a,'Left',second,'waist')
}
function runway(a,tm){
  const {stride,walk,turn,hold}=showBeat(tm)
  const sway=walk*sin(stride)
  const weight=walk*cos(stride)
  turnJoint(a,'Spine',.018*walk,-.056*sway,.031*weight)
  turnJoint(a,'Spine2',-.015*walk,-.028*sway,-.019*weight)
  turnJoint(a,'Head',-.048,-turn*.58+.052*sway,-.064*hold-.011*weight)
  for(const [name,k] of [['Left',1],['Right',-1]]){
    const swing=k*sway
    const knee=walk*Math.pow(Math.max(0,k*cos(stride)),2)*.557
    turnJoint(a,name+'UpLeg',-.233*swing-.53*knee,0,-.038*sway-.033*k*walk)
    turnJoint(a,name+'Leg',knee,0,0)
    turnJoint(a,name+'Foot',.204*swing-.33*knee,.046*k*walk,.016*sway)
    turnJoint(a,name+'Arm',.24*swing-.026*walk,0,.052*k*walk)
    turnJoint(a,name+'ForeArm',-.087*walk+.042*swing,0,0)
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
