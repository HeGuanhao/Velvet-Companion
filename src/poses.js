import {Vector3} from 'three'
import {moveArm,presentHand} from './motion.js'
export {gestures,gestureAt} from './motion.js'
import {lowerCut} from './garments.js'
import {aim,reach,touch} from './contacts.js'
import {foldCloth} from './drape.js'
import {releaseContact,fitContact} from './clearance.js'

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
export function poseBody(a,reaction){
  const m=a.male,hips=a.rest.Hips.point, p=poseFor(a.config)
  const v=(...q)=>new Vector3(...q)
  releaseContact(a,p)
  if(!p.seated&&a.gathered)foldCloth(a,false)
  if(p.seated){
    const skirt=lowerCut(a.config).paired
    a.bend('Spine',skirt?-13:-12,-5,skirt?8:3)
    a.bend('Spine1',4,0,skirt?2:-1)
    a.bend('Head',skirt?-2:0,skirt?32:13,4)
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
    a.bend('Spine',-5,-8,3)
    a.bend('Spine1',-2,-9,1)
    a.bend('Neck',2,-13,0)
    a.bend('Head',2,-28,-8)
    a.bend('RightUpLeg',-12,-3,7)
    a.bend('RightLeg',15,0,0)
    reach(a,'Right',v(-.146,hips.y+.327,.191),v(-1,-.4,0))
    a.bend('RightHand',-15,-18,15)
  }else if(p.id==='hip'){
    a.bend('Spine',-4,-10,6)
    a.bend('Head',3,-16,-9)
    a.bend('RightUpLeg',6,-14,10)
    fitContact(a,p)
    touch(a,'waist')
  }else if(p.id==='cover'){
    a.bend('Spine',-4,8,3)
    a.bend('Head',4,30,-6)
    a.bend('LeftUpLeg',-9,17,2)
    a.bend('LeftLeg',16,0,0)
    reach(a,'Right',v(-.20,hips.y+.012,.153),v(-1,0,-.94))
  }else if(p.id==='salute'||p.id==='peace'){
    a.bend('Head',p.id==='peace'?3:1,-9,p.id==='peace'?9:4)
    presentHand(a,p,p.id==='peace'?'peace':'wave')
  }else if(p.id==='relaxed'){
    a.bend('Spine',-2,6,-3)
    a.bend('Spine1',1,4,-2)
    a.bend('Head',2,8,4)
    a.bend('LeftUpLeg',-13,8,-3)
    a.bend('LeftLeg',19,0,0)
    a.bend('RightUpLeg',3,-6,5)
    a.bend('RightArm',8,14,m?26:23)
  }
  fitContact(a,p)
  moveArm(a,p,reaction)
}
