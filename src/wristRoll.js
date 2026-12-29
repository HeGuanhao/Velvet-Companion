import {Bone,MathUtils,Vector3} from 'three'

const {smoothstep,clamp}=MathUtils
const steps=3

// Linear skinning loses volume when the entire palm turn is concentrated
// at the wrist. Add roll joints to the end of the original joint list only
// once, before the skeleton is uploaded. Existing tracks, elbow, sleeves
// and IK targets still address exactly the same bones.
export function prepareRoll(a,skeleton){
  if(!a.roll){
    a.roll=['Left','Right'].map(side=>{
      const fore=a.bones[side+'ForeArm'],hand=a.bones[side+'Hand']
      const indices=[skeleton.bones.indexOf(fore)]
      const joints=Array.from({length:steps},(_,i)=>{
        const bone=new Bone()
        bone.name=side+'ForeArmRoll'+(i+1)
        fore.add(bone)
        indices.push(skeleton.bones.push(bone)-1)
        return bone
      })
      return {side,indices,joints,hand,axis:new Vector3()}
    })
    skeleton.boneInverses.length=0
    skeleton.init()
  }
  for(const {joints,axis,hand} of a.roll){
    axis.copy(hand.position).normalize()
    for(const b of joints)b.quaternion.identity()
  }
}

// Rebuilt after the normal clothing fit restores the original weights.
// Split only the forearm influence, preserving the sum and finger weights.
export function fitRoll(a,body){
  const {position,skinWeight,skinIndex}=body.geometry.attributes
  const w=skinWeight.array,ids=skinIndex.array,point=new Vector3()
  for(const {side,indices} of a.roll){
    const wrist=a.rest[side+'Hand'].point
    const up=a.rest[side+'ForeArm'].point.clone().sub(wrist)
    const length=up.length()
    up.normalize()
    for(let j=0;j<ids.length;j++){
      if(ids[j]!==indices[0]||!w[j])continue
      const base=j-j%4
      const d=point.fromBufferAttribute(position,base/4).sub(wrist).dot(up)/length
      const level=(1-smoothstep(d,.08,.79))*steps
      if(level===0)continue
      const lo=Math.floor(level),part=level-lo
      let slot=base
      while(slot<base+4&&w[slot])slot++
      if(part>0&&slot<base+4){
        ids[j]=indices[lo]
        ids[slot]=indices[lo+1]
        w[slot]=w[j]*part
        w[j]-=w[slot]
      }else ids[j]=indices[Math.round(level)]
    }
  }
  fitThumbWeb(a,body)
  skinWeight.needsUpdate=skinIndex.needsUpdate=true
}

// In a folded thumb the web stays with the first metacarpal and the
// index base. Let the thumb hinge move the free digit without dragging
// the web into the palm. Restrict the correction to shared skin weights.
function fitThumbWeb(a,body){
  const {position,skinWeight,skinIndex}=body.geometry.attributes
  const w=skinWeight.array,ids=skinIndex.array,point=new Vector3()
  for(const side of ['Left','Right']){
    const key=side+'Hand',index=k=>a.avatar.bones.indexOf(a.bones[key+k])
    const hand=index(''),saddle=index('Thumb1'),thumb=index('Thumb2')
    const wrist=a.rest[key].point
    const axis=a.rest[key+'Middle1'].point.clone().sub(wrist)
    axis.divideScalar(axis.lengthSq())
    for(let j=0;j<ids.length;j++){
      if(ids[j]!==thumb||!w[j])continue
      const start=j-j%4
      let palm=-1,base=-1
      for(let i=start;i<start+4;i++){
        if(ids[i]===hand)palm=i
        if(ids[i]===saddle)base=i
      }
      if(palm<0||w[palm]<.13)continue
      const h=point.fromBufferAttribute(position,start/4).sub(wrist).dot(axis)
      const blend=smoothstep(h,.43,.73)*smoothstep(w[palm],.13,.41)
      const moved=w[j]*.955*blend
      w[j]-=moved
      if(base>=0)w[base]+=.24*moved
      w[palm]+=moved*(base>=0?.76:1)
    }
  }
}

export function turnWrists(a,p,reaction){
  const held=p.id==='salute'||p.id==='peace'
  const raised=reaction?.id==='wave'||reaction?.id==='peace'
  const mix=smoothstep(reaction?.cue?.arm||0,.02,.97)
  const weight=(held?1-mix:0)+(raised?mix:0)
  for(const {axis,side,hand,joints} of a.roll){
    let amount=0
    if(weight&&(p.seated?'Left':'Right')===side){
      // Swing/twist decomposition in the forearm frame. Fade near a half
      // turn, where the shortest signed arc would otherwise swap sides.
      const q=hand.quaternion.clone().multiply(a.rest[side+'Hand'].q.clone().invert())
      const along=q.x*axis.x+q.y*axis.y+q.z*axis.z
      const angle=2*Math.atan2(along*Math.sign(q.w),Math.abs(q.w))
      amount=weight*clamp(.865*angle,-1.37,1.37)*smoothstep(Math.abs(q.w),0,.2)
    }
    for(let i=0;i<steps;i++)joints[i].quaternion.setFromAxisAngle(axis,amount*(i+1)/steps)
  }
}
