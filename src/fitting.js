import {MathUtils,Quaternion,Vector3} from 'three'
import {fittingBeats} from './phrasing.js'
import {restHandle} from './wearables.js'
import {poseHand,reach,touch,neutralReach} from './contacts.js'

const v=(...p)=>new Vector3(...p)
const {smoothstep:s}=MathUtils
const pi=Math.PI
export const fittingTimes={
  shirt:1.92,trousers:1.79,shoe:1.87,eyewear:1.66,handbag:1.82,
  watch:2.08,earrings:1.51,necklace:1.85,hair:1.72
}
export function startFitting(a,kind,time){
  if(!Object.hasOwn(fittingTimes,kind))return
  a.reaction=a.queued=null
  a.fitting={kind,at:time,seconds:fittingTimes[kind],bagLift:0}
}
export const jointAt=(a,id)=>a.root.worldToLocal(a.bones[id].getWorldPosition(v()))

// Additional rotations are expressed in the avatar frame, independent
// of the turntable or the native desktop window's current orientation.
export function turnJoint(a,name,x,y,z){
  const b=a.bones[name]
  const inv=b.parent.getWorldQuaternion(new Quaternion()).invert().multiply(a.root.getWorldQuaternion(new Quaternion()))
  const delta=new Quaternion().setFromAxisAngle(v(1,0,0),x)
    .multiply(new Quaternion().setFromAxisAngle(v(0,1,0),y))
    .multiply(new Quaternion().setFromAxisAngle(v(0,0,1),z))
  b.quaternion.premultiply(inv.clone().multiply(delta).multiply(inv.invert()))
}

// Interpolate the *goal* along a clearance arc. The wrist rotates in
// world space; blending local rotations alone folds it inside the elbow.
function blendReach(a,side,w,arc,choose,high=false){
  if(w<.0001)return
  const k=side==='Left'?1:-1,key=side+'Hand',bone=a.bones[key]
  const start=jointAt(a,key),shoulder=jointAt(a,side+'Arm')
  const initial=bone.getWorldQuaternion(new Quaternion())
  const saved=[]
  bone.traverse(child=>{if(child!==bone&&child.isBone)saved.push([child,child.quaternion.clone()])})
  const elbow=jointAt(a,side+'ForeArm').sub(shoulder)
  const line=start.clone().sub(shoulder).normalize()
  elbow.addScaledVector(line,-line.dot(elbow)).normalize()
  const {goal,pole}=choose(key,start)
  const desired=bone.getWorldQuaternion(new Quaternion())
  const round=Math.sin(pi*w),target=start.lerp(goal,w)
  target.z+=arc*round
  target.x+=k*.089*round
  const guide=elbow.lerp(pole||v(k*.82,-1,-.17),s(w,0,.83))
  guide.x+=k*.18*round
  reach(a,side,target,guide)
  // Keep the free hand near the forearm until the last third of travel.
  // The grip releases before the elbow drops on the way back.
  const weight=w-.226*w*(1-w)
  if(high){
    const guide=neutralReach(a,side)
    initial.slerp(guide,weight).slerp(guide.slerp(desired,weight),weight)
  }else initial.slerp(desired,weight)
  bone.quaternion.copy(bone.parent.getWorldQuaternion(new Quaternion()).invert().multiply(initial))
  for(const [child,q] of saved)child.quaternion.slerp(q,1-weight)
}

export function guideHand(a,side,w,goal,axis,palm,form='tip',arc=.14,pole,finger){
  blendReach(a,side,w,arc,(key,start)=>{
    poseHand(a,side,axis,palm,form)
    if(finger){
      // Align the distal joint to the accessory, including finger length.
      const tip=jointAt(a,key+finger+'3'),prev=jointAt(a,key+finger+'2')
      tip.addScaledVector(tip.clone().sub(prev).normalize(),a.male?.017:.015)
      goal.sub(tip.sub(start))
    }
    return {goal,pole}
  },form==='adjust'||a.fitting?.kind==='hair'||a.fitting?.kind==='eyewear'||a.fitting?.kind==='earrings')
}

// Use the same pose-specific outer cloth as the static touch solver.
// Keep the initial twist in the arm while blending to the solved palm.
export function guideContact(a,side,w,kind,arc=.122){
  if(w>=1)return touch(a,kind)
  blendReach(a,side,w,arc,()=>{
    const arm=a.bones[side+'Arm'],elbow=a.bones[side+'ForeArm']
    const upper=arm.quaternion.clone(),lower=elbow.quaternion.clone()
    touch(a,kind)
    const wrist=a.bones[side+'Hand'],world=wrist.getWorldQuaternion(new Quaternion())
    arm.quaternion.copy(upper)
    elbow.quaternion.copy(lower)
    wrist.quaternion.copy(elbow.getWorldQuaternion(new Quaternion()).invert().multiply(world))
    return a.contactCache.get(kind)
  })
}

export function fittingPose(a,p,time){
  const f=a.fitting
  if(!f)return
  const t=(time-f.at)/f.seconds
  if(t>=1||t<0){a.fitting=null;return}
  const {w,look,sweep,relax,intent}=fittingBeats(f.kind,t)
  const seat=p.seated
  const side=seat?'Left':'Right',sign=seat?1:-1
  const hip=jointAt(a,'Hips'),neck=jointAt(a,'Neck'),head=jointAt(a,'Head')
  const eye=head.y+a.eyeY-a.rest.Head.point.y
  const offset=a.male?.018:0
  const nod=(tilt,yaw,roll=0)=>{
    const pitch=tilt*look-.029*intent+.021*relax
    turnJoint(a,'Neck',.31*pitch,.37*yaw*look,.24*roll*look)
    turnJoint(a,'Head',.69*pitch,.63*yaw*look,.76*roll*look-.029*sign*relax)
  }
  if(f.kind==='shoe'){
    nod(.32,sign*.16)
    const tap=(.915+.085*Math.cos(pi*4*t))*w
    const toe=s(t,.32,.503)*(1-s(t,.535,.811))
    if(!seat){
      turnJoint(a,'RightUpLeg',-.264*tap,-.142*tap,-.038*tap)
      turnJoint(a,'RightLeg',.207*tap+.061*toe,0,0)
      turnJoint(a,'RightFoot',(.061-.104*Math.sin(pi*sweep))*tap,-.119*tap-.062*toe,.029*toe)
      if(p.id!=='hip')turnJoint(a,'Spine',.056*look,0,-.045*tap)
    }else turnJoint(a,'RightFoot',-.139*tap,-.15*tap,0)
    return
  }
  if(f.kind==='handbag'){
    f.bagLift=w
    nod(.202,.285+.059*sweep,.043)
    if(a.worn?.handbag?.sling){
      guideContact(a,side,w,seat?'lap':'chest/'+p.id,seat?.062:.159)
    }else if(seat&&a.worn?.handbag){
      const grip=restHandle(a,hip).add(v(.012*sweep,.012,-.006*sweep))
      guideHand(a,'Left',w,grip,v(.49,-.87,-.067),v(-.63,-.37,-.57),
        'offer',.067,v(.84,-.18,-.78),'Middle')
    }else if(!a.worn?.handbag){
      guideHand(a,'Left',w,hip.add(seat?v(.318,.169,.161):v(.3,.061,.14)),v(.32,-1,.17),v(-1,0,.19),'offer',.098)
    }
    return
  }
  if(f.kind==='watch'){
    nod(seat?.385:.312,seat?-.235:-.143,-.062-.034*sweep)
    // The watch stays on the right wrist when seated. Clear the
    // outside of the raised leg, then present the dial above the lap.
    const wrist=neck.add(seat?v(-.156-offset,-.18+.026*sweep,.303):v(-.053-offset,-.161+.027*sweep,.244))
    guideHand(a,'Right',w,wrist,v(.956,.194+.044*sweep,.141),v(.09,-.88,.57-.92*sweep),
      'offer',seat?.104:.182,v(-.69,-1,-.08))
    return
  }
  if(f.kind==='trousers'){
    nod(.192,sign*(.179-.079*sweep),.047*sign)
    guideContact(a,side,w,seat?'lap':'belt/'+p.id,seat?.047:.116)
    return
  }
  if(f.kind==='shirt'){
    nod(.15+.043*(1-sweep),sign*(.154-.071*sweep),.045*sign)
    guideContact(a,side,w,'chest/'+p.id,.151)
    return
  }
  if(f.kind==='necklace'){
    nod(.214,sign*.102)
    const z=(seat?.244:.217)+.016*(a.config.chestFit||0)
    const goal=neck.add(v(sign*(.061-.018*sweep),-.102-sweep*.029,z+.006*Math.sin(pi*sweep)))
    guideHand(a,side,w,goal,v(-sign*.58,.86,-.34),v(0,-.36,-1),'tip',.151)
    return
  }
  const hair=f.kind==='hair',ear=f.kind==='earrings'
  nod(.04,sign*(ear?-.21:-.113),sign*(.065-.037*sweep))
  if(ear){
    const lobe=a.jewelry.mounts.find(m=>!m.upper&&m.sign===sign)
    if(lobe){
      const goal=a.root.worldToLocal(lobe.pivot.getWorldPosition(v()))
      goal.add(v(sign*(.009+.003*sweep),-.005+.006*sweep,.007))
      guideHand(a,side,w,goal,v(-sign*.454,.777,-.436),v(-sign*.9,-.20,-.44),'adjust',.154,undefined,'Index')
      return
    }
  }
  if(f.kind==='eyewear'&&a.worn?.eyewear){
    const hinge=a.worn.eyewear.localToWorld(v(sign*(70-2*sweep),5+4*sweep,-1-5*sweep))
    guideHand(a,side,w,a.root.worldToLocal(hinge),
      v(-sign*.39,.823,-.46),v(-sign*.93,-.18,-.36),'adjust',.141,undefined,'Index')
    return
  }
  const wrist=v(head.x+sign*(hair?.168:ear?.158:.144),eye+(hair?-.017:-.092)-offset,head.z+(ear?.081:hair?.127:.191)-sweep*.013)
  if(hair){
    wrist.y+=.033*Math.sin(pi*sweep)
    wrist.z+=.037-.066*sweep
    wrist.x+=sign*(.018*sweep-.008)
  }
  guideHand(a,side,w,wrist,v(-sign*.54,.865,ear?-.43:-.34),v(-sign*.84,-.12,-.53),'tip',.15)
}
