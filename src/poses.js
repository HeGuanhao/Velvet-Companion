import {Vector3} from 'three'
import {workPose} from './workMotion.js'
import {fittingPose,turnJoint} from './fitting.js'
import {carryPose} from './wearables.js'
import {plantFeet,followTread} from './standing.js'
import {applyStance} from './choreography.js'
import {moveArm,presentHand} from './motion.js'
export {gestures,gestureAt} from './motion.js'
import {lowerCut} from './garments.js'
import {gradeShirt} from './shirts.js'
import {aim,reach,touch,clearHands} from './contacts.js'
import {foldCloth} from './drape.js'
import {releaseContact,fitContact as settle} from './clearance.js'

// A pose can be selected in the wardrobe, or played over the current pose
// for the specified number of seconds on click. Save ids, not bone matrices.
export const poses=[
  {id:'idle',name:'自在站立',turn:0},
  {id:'salute',name:'镜头招呼',turn:.02},
  {id:'cover',name:'封面侧影',turn:-.69},
  {id:'hip',name:'街拍定格',turn:.33},
  {id:'sit',name:'席地小憩',turn:-.18,seated:true},
  {id:'peace',name:'比耶合影',turn:.1},
  {id:'relaxed',name:'闲庭漫步',turn:-.36},
  {id:'runway',name:'回眸大片',turn:1.03,product:'pose-turn'}
]
export const poseFor=c=>poses.find(p=>p.id===c.pose)||poses[0]

// Measure once per outfit in model space. The support height varies with
// the trouser seat, skirt lining and actual heel. Keep each sole rigid and
// divide the lift between both leg segments instead of scaling a shoe.
function seatSupport(a){
  a.root.updateMatrixWorld(true)
  const skirt=lowerCut(a.config).closed
  const layer=skirt?a.seatSkirt:a.bottom
  const g=layer.geometry,p=g.attributes.position,q=new Vector3()
  let floor=Infinity
  for(const i of new Set(g.index.array)){
    if(p.getY(i)<.65)continue
    floor=Math.min(floor,layer.getVertexPosition(i,q).y)
  }
  const soles=[Infinity,Infinity],shoe=a.footwear
  const {position,shoeCoord}=shoe.geometry.attributes
  for(let i=0;i<position.count;i+=4){
    if(shoeCoord.getY(i)>45)continue
    const side=i<position.count/2?0:1
    soles[side]=Math.min(soles[side],shoe.getVertexPosition(i,q).y)
  }
  return {height:a.rest.Hips.point.y-floor,Left:floor-soles[1],Right:floor-soles[0]}
}
function moveLeg(dir,lift,length){
  if(!lift)return dir
  dir.normalize()
  const y=Math.max(-.989,Math.min(.989,dir.y+lift/length))
  const factor=Math.sqrt((1-y*y)/(1-dir.y*dir.y))
  return dir.set(dir.x*factor,y,dir.z*factor)
}
function fitContact(a,pose){
  settle(a,pose)
  gradeShirt(a)
}

// Place the response in the torso before reaching with the arm. Keep
// seated contacts, waist, work props and the hand on the shirt anchored.
function bodyAnswer(a,p,g){
  if(!g?.cue||p.seated||p.id==='hip'||a.config.workRole||a.fitting)return
  const {id,t,blend,cue}=g
  const d=Math.PI/180
  const gather=Math.sin(2*Math.PI*t)*blend
  const settle=blend*Math.sin(Math.PI*t)
  if(id==='spin'){
    // Look into the turn, lift the trailing foot and settle onto the
    // other forefoot. Never alter a seated pair or the stored shoe plant.
    turnJoint(a,'Spine',.014*settle,.141*gather,.029*gather)
    turnJoint(a,'Spine2',-.016*settle,.096*gather,-.021*gather)
    if(p.id==='idle'||p.id==='relaxed'){
      const beat=cue.turn*Math.PI*4
      for(const [side,k] of [['Left',1],['Right',-1]]){
        const lift=Math.max(0,k*Math.sin(beat))**2*blend
        const pivot=k*Math.cos(beat)*blend
        turnJoint(a,side+'UpLeg',-.094*lift,.081*pivot,.018*k*lift)
        turnJoint(a,side+'Leg',.217*lift,0,0)
        turnJoint(a,side+'Foot',-.096*lift,.097*pivot,.008*k*lift)
      }
      if(blend>0)followTread(a)
    }
    return
  }
  if(id==='thanks')return
  const turn=id==='look'||id==='distant'||id==='listen'||id==='focus'
  const bow=id==='exhale'||id==='nod'||id==='rest'
  const hand=cue.arm||0
  const yaw=cue.yaw*d*(turn?.24:.068)-.035*hand
  const pitch=cue.pitch*d*(bow?.29:.071)-.011*gather
  const roll=.12*cue.roll*d+.021*hand
  turnJoint(a,'Spine2',pitch,yaw,roll)
  if(hand&&!a.worn.handbag){
    turnJoint(a,'LeftArm',.046*hand,0,.026*hand)
    turnJoint(a,'LeftForeArm',-.036*gather,.031*hand,0)
  }
}

export function poseBody(a,reaction,time){
  const m=a.male,hips=a.rest.Hips.point, p=poseFor(a.config)
  const v=(...q)=>new Vector3(...q)
  applyStance(a,p.seated&&lowerCut(a.config).paired?'skirt':p.id,time)
  if(!p.seated)plantFeet(a,p)
  releaseContact(a,p)
  bodyAnswer(a,p,reaction)
  if(!p.seated&&a.gathered)foldCloth(a,false)
  if(p.seated){
    const skirt=lowerCut(a.config).paired
    const legs=()=> {
      for(const [n,s] of [['Left',1],['Right',-1]]){
        const bent=!skirt&&s===1
        const lift=a.seat?.[n]||0
        // Leave room for the thigh and gathered fabric in front of the pelvis.
        const thigh=skirt?v(.12-s*(lowerCut(a.config).closed?.087:.046),.29,1):v(s*.081,bent?.69:-.047,1)
        const shin=skirt?v(.23-s*(lowerCut(a.config).closed?.013:.031),-.47,1):v(s*.06,bent?-1:-.098,bent?.79:1)
        aim(a,n+'UpLeg',n+'Leg',moveLeg(thigh,lift*.5,a.bones[n+'Leg'].position.length()))
        aim(a,n+'Leg',n+'Foot',moveLeg(shin,lift*.5,a.bones[n+'Foot'].position.length()))
        aim(a,n+'Foot',n+'ToeBase',skirt?v(.19+s*.08,1,.58):v(s*.32,bent?.02:1,bent?1:.38))
      }
    }
    if(!a.seat){
      legs()
      a.seat=seatSupport(a)
      // With loose clothing the lowest contact can move from the
      // buttock to the outside of a thigh. Converge on one support plane.
      for(let i=0;i<6;i++){
        legs()
        const rest=seatSupport(a)
        a.seat.height=rest.height
        a.seat.Left+=rest.Left
        a.seat.Right+=rest.Right
        if(Math.max(Math.abs(rest.Left),Math.abs(rest.Right))<.00045)break
      }
    }
    legs()
    foldCloth(a,true)
    // Lower the supporting shoulder when a thicker seat raises the hips.
    const drop=Math.min(34,Math.max(6,(a.seat.height-(m?.129:.096))*388+8))
    a.bend('RightShoulder',-4,-4,drop)
    // A tall seat can put the support plane beyond a straight arm.
    // Shift the ribcage over that hand, keeping both leg lengths intact.
    if(a.seat.tilt==null){
      let tilt=skirt?8:3
      const total=a.bones.RightForeArm.position.length()+a.bones.RightHand.position.length()
      for(let i=0;i<4;i++){
        const arm=a.root.worldToLocal(a.bones.RightArm.getWorldPosition(v()))
        const distance=Math.hypot(.045,.075,arm.y-hips.y+a.seat.height-.023)
        if(distance<total-.003)break
        tilt=Math.min(20,tilt+(distance-total+.006)*300)
        a.bend('Spine',skirt?-13:-12,-5,tilt)
      }
      a.seat.tilt=tilt
    }
    a.bend('Spine',skirt?-13:-12,-5,a.seat.tilt)
    fitContact(a,p)
    touch(a,'floor')
    touch(a,'lap')
  }else if(p.id==='runway'){
    reach(a,'Right',v(-.146,hips.y+.327,.191),v(-1,-.4,0))
  }else if(p.id==='hip'){
    fitContact(a,p)
    touch(a,'waist')
  }else if(p.id==='cover'){
    reach(a,'Right',v(-.20,hips.y+.012,.153),v(-1,0,-.94))
  }else if(p.id==='salute'||p.id==='peace'){
    presentHand(a,p,p.id==='peace'?'peace':'wave',time)
  }
  if(reaction?.id==='exhale'&&!p.seated){
    const angle=reaction.cue.shoulder*Math.PI/180
    // Keep the palm on the waist, allowing the free arm to relax.
    if(p.id!=='hip')a.bones.LeftShoulder.rotateZ(angle)
    a.bones.RightShoulder.rotateZ(-angle)
  }
  fitContact(a,p)
  clearHands(a,p)
  // A greeting blends out of the current job pose and returns to it.
  // Starting it on the resting arm would snap the sleeve for one frame.
  workPose(a,time)
  moveArm(a,p,reaction)
  fittingPose(a,p,time)
  carryPose(a,p,time)
}
