import {Quaternion,Vector3,MathUtils} from 'three'

// Follow the load-bearing tread on the actual shoe. A small plantar flexion
// brings a relaxed forefoot down to the support plane without stretching a
// knee, changing the trouser length, or tilting the whole upper body.
const down=new Vector3(0,1,0),forward=new Vector3(0,0,1)
function fitFoot(a,name){
  const joint=name+'Foot',foot=a.bones[joint]
  const inv=a.root.getWorldQuaternion(new Quaternion()).invert()
  const origin=a.root.worldToLocal(foot.getWorldPosition(new Vector3()))
  const {point,w}=a.rest[joint]
  const q=inv.clone().multiply(foot.getWorldQuaternion(new Quaternion()))
  const rotation=q.clone().multiply(w.clone().invert())
  const {position,shoeCoord}=a.footwear.geometry.attributes
  const count=position.count/2,start=name==='Right'?0:count
  const tread=[],p=new Vector3()
  for(let i=start;i<start+count;i+=3){
    if(shoeCoord.getY(i)>35)continue
    tread.push(p.fromBufferAttribute(position,i).sub(point).applyQuaternion(rotation).clone())
  }
  const front=forward.clone().applyQuaternion(rotation).setY(0).normalize()
  const axis=new Vector3().crossVectors(down,front).normalize()
  const level=angle=>{
    let y=Infinity
    const c=Math.cos(angle),s=Math.sin(angle)
    for(const v of tread)y=Math.min(y,origin.y+c*v.y-s*front.dot(v))
    return y
  }
  const height=level(0)
  function plant(floor){
    let lo=0,hi=.145
    for(let i=0;i<10;i++){
      const angle=(lo+hi)*.5
      if(level(angle)<floor)hi=angle
      else lo=angle
    }
    const local=foot.parent.getWorldQuaternion(new Quaternion()).invert().multiply(inv.clone().invert())
    foot.quaternion.copy(local.multiply(new Quaternion().setFromAxisAngle(axis,hi)).multiply(q))
    return level(hi)
  }
  return {foot,height,plant}
}
export function plantFeet(a,pose){
  const cache=a.planted??=new Map()
  let support=cache.get(pose.id)
  if(!support){
    const feet=['Right','Left'].map(side=>fitFoot(a,side))
    const floor=Math.min(...feet.map(x=>x.height))
    for(const f of feet)if(f.height-floor>.00045)f.plant(floor)
    support={floor:MathUtils.clamp(floor,-.045,.045),joints:feet.map(f=>[f.foot,f.foot.quaternion.clone()])}
    cache.set(pose.id,support)
  }
  for(const [bone,q] of support.joints)bone.quaternion.copy(q)
  a.floor=support.floor
}

// A moving ankle cannot use the frozen contact from the standing pose.
// The rigid part of the sole is fully weighted to one foot. Project its
// points on the current local vertical, without reskinning both shoes.
export function followTread(a){
  const {geometry}=a.footwear
  const {position,shoeCoord}=geometry.attributes
  const n=position.count/2
  const q=new Quaternion(),p=new Vector3(),axis=new Vector3()
  const world=a.root.getWorldQuaternion(new Quaternion())
  let floor=Infinity
  for(const [side,key] of ['RightFoot','LeftFoot'].entries()){
    const b=a.bones[key],base=a.rest[key]
    const height=a.root.worldToLocal(b.getWorldPosition(p)).y
    b.getWorldQuaternion(q).invert().multiply(world)
    axis.copy(down).applyQuaternion(q).applyQuaternion(base.w)
    const offset=height-axis.dot(base.point)
    for(let i=side*n;i<(side+1)*n;i++){
      if(shoeCoord.getY(i)>32)continue
      floor=Math.min(floor,offset+axis.dot(p.fromBufferAttribute(position,i)))
    }
  }
  a.floor=floor
}
