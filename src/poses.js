import {Vector3,Quaternion} from 'three'

// A pose can be selected in the wardrobe, or played over the current pose
// for the specified number of seconds on click. Save ids, not bone matrices.
export const poses=[
  {id:'idle',name:'自在站立',turn:0},
  {id:'salute',name:'镜头招呼',turn:.02},
  {id:'cover',name:'封面侧影',turn:-.69},
  {id:'hip',name:'街拍定格',turn:.33},
  {id:'sit',name:'席地小憩',turn:-.18,seated:true},
  {id:'runway',name:'回眸大片',turn:1.03,product:'pose-turn'}
]
export const gestures=[
  {id:'wave',name:'挥手',seconds:1.95},
  {id:'nod',name:'点头微笑',seconds:1.6},
  {id:'spin',name:'展示穿搭',seconds:2.15}
]
export const poseFor=c=>poses.find(p=>p.id===c.pose)||poses[0]
const rad=Math.PI/180

// Resolve a two-bone chain in avatar space. The pole determines elbow/knee direction.
function aim(a,joint,child,direction){
  const b=a.bones[joint], target=a.bones[child].position.clone().applyQuaternion(b.quaternion).normalize()
  const parentWorld=b.parent.getWorldQuaternion(new Quaternion())
  const local=direction.clone().applyQuaternion(a.root.getWorldQuaternion(new Quaternion())).applyQuaternion(parentWorld.invert()).normalize()
  b.quaternion.premultiply(new Quaternion().setFromUnitVectors(target,local))
}
function reach(a,side,goal,pole){
  const upper=side+'Arm',lower=side+'ForeArm',hand=side+'Hand'
  const start=a.root.worldToLocal(a.bones[upper].getWorldPosition(new Vector3()))
  const forward=goal.clone().sub(start)
  const len1=a.bones[lower].position.length(), len2=a.bones[hand].position.length()
  const d=Math.min(forward.length(),len1+len2-.001)
  forward.normalize()
  pole.addScaledVector(forward,-pole.dot(forward)).normalize()
  const along=(d*d+len1*len1-len2*len2)/(2*d)
  const toElbow=forward.clone().multiplyScalar(along).addScaledVector(pole,Math.sqrt(Math.max(0,len1*len1-along*along)))
  aim(a,upper,lower,toElbow)
  aim(a,lower,hand,forward.multiplyScalar(d).sub(toElbow))
}
function setPalm(a,n,offset,fan,down=false){
  const hand=a.bones[n+'Hand']
  const w=hand.parent.getWorldQuaternion(new Quaternion()).invert().multiply(a.root.getWorldQuaternion(new Quaternion()))
  const orig=a.rest[n+'Hand'].w
  const along=a.rest[n+'HandMiddle1'].point.clone().sub(a.rest[n+'Hand'].point).normalize()
  const target=(down?new Vector3(-.43,-.45,-.77):new Vector3(offset,1,.15)).normalize()
  const twist=new Quaternion().setFromAxisAngle(target,fan*rad)
  hand.quaternion.copy(w.multiply(twist).multiply(new Quaternion().setFromUnitVectors(along,target)).multiply(orig))
  for(const f of ['Index','Middle','Ring','Pinky'])for(let k=1;k<=3;k++)a.bend(n+'Hand'+f+k,0,0,0)
}
export function gestureAt(actor,now){
  const g=actor.reaction
  if(!g)return null
  const t=(now-g.at)/g.seconds
  if(t>=1){actor.reaction=null;return null}
  const blend=Math.min(1,t*4.5,(1-t)*4.5)
  return {...g,t,blend:blend*blend*(3-2*blend)}
}
// Measure once per outfit in model space. The support height varies with
// the trouser seat, skirt lining and actual heel. Keep each sole rigid and
// divide the lift between both leg segments instead of scaling a shoe.
function seatSupport(a){
  a.root.updateMatrixWorld(true)
  const skirt=a.config.clothes[1]==='bottom_pencil'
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
  if(p.seated){
    const skirt=/pencil|shorts/.test(a.config.clothes[1])
    a.bend('Spine',-9,-5,-4)
    a.bend('Spine1',5,0,0)
    a.bend('Head',skirt?-2:0,skirt?32:13,4)
    const legs=()=> {
      for(const [n,s] of [['Left',1],['Right',-1]]){
        const bent=!skirt&&s===1
        const lift=a.seat?.[n]||0
        const thigh=skirt?v(.12-s*.046,.29,1):v(s*.081,bent?.95:-.047,1)
        const shin=skirt?v(.23-s*.031,-.47,1):v(s*.06,bent?-1:-.098,bent?.613:1)
        aim(a,n+'UpLeg',n+'Leg',moveLeg(thigh,lift*.5,a.bones[n+'Leg'].position.length()))
        aim(a,n+'Leg',n+'Foot',moveLeg(shin,lift*.5,a.bones[n+'Foot'].position.length()))
        aim(a,n+'Foot',n+'ToeBase',skirt?v(.19+s*.08,1,.58):v(s*.32,bent?.02:1,bent?1:.38))
      }
    }
    if(!a.seat){
      legs()
      a.seat=seatSupport(a)
      legs()
      // The first adjustment also rotates the cloth at the upper thigh.
      // Measure that residual once. Reuse the result for all later frames.
      const rest=seatSupport(a)
      a.seat.height=rest.height
      a.seat.Left+=rest.Left
      a.seat.Right+=rest.Right
    }
    legs()
    const braces=skirt&&a.seat.height>.162
    reach(a,'Right',v(m?-.313:braces?-.252:-.29,hips.y+(m?.129:.072)-a.seat.height,braces?-.093:-.132),v(-1,0,-1))
    setPalm(a,'Right',0,30,true)
    const knee=a.root.worldToLocal(a.bones.LeftLeg.getWorldPosition(v()))
    reach(a,'Left',knee.add(skirt?v(.032,.141,-.132):v(.05,.062,.058)),v(1,0,-.1))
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
    reach(a,'Left',v(m ? .182:.179,hips.y+.10,.09),v(1,0,-.14))
    a.bend('LeftHand',-14,17,34)
    a.bend('RightUpLeg',6,-14,10)
  }else if(p.id==='cover'){
    a.bend('Spine',-4,8,3)
    a.bend('Head',4,30,-6)
    a.bend('LeftUpLeg',-9,17,2)
    a.bend('LeftLeg',16,0,0)
    reach(a,'Right',v(-.20,hips.y+.012,.153),v(-1,0,-.94))
  }else if(p.id==='salute'){
    a.bend('Head',5,-19,6)
    reach(a,'Right',v(m?-.203:-.176,a.eyeY-.028,.17),v(-1,-.5,.5))
    setPalm(a,'Right',.86,-18)
  }
  if(!reaction)return
  const {id,t,blend}=reaction
  if(id==='wave'){
    const chain=a.avatar.bones.filter(b=>b.name.includes('Right')&&/Arm|Hand/.test(b.name))
    const prior=chain.map(b=>b.quaternion.clone())
    const hand=a.root.worldToLocal(a.bones.RightHand.getWorldPosition(v()))
    reach(a,'Right',v(m?-.378:-.343,a.eyeY-.10,.205),v(-.7,-1,0))
    setPalm(a,'Right',.45*Math.sin(t*Math.PI*6),-32)
    chain.forEach((b,i)=>b.quaternion.slerp(prior[i],1-blend))
    if(p.seated&&blend<1){
      // Route the wrist in front of the body, instead of sweeping it out
      // beyond the small transparent window during the upstroke.
      hand.lerp(v(m?-.378:-.343,a.eyeY-.10,.205),blend)
      hand.z+=.20*Math.sin(Math.PI*blend)
      const pole=v(-1,0,-1).lerp(v(-.7,-1,0),blend)
      reach(a,'Right',hand,pole)
    }
  }else if(id==='nod'){
    a.bones.Head.rotateX(rad*blend*(6+8*Math.sin(t*4*Math.PI)))
    a.bones.Head.rotateZ(rad*blend*-8)
  }
  a.avatar.setExpression('mouthSmile',.3+.54*blend)
}
