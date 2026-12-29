import {Vector3,Matrix4,Quaternion,MathUtils} from 'three'

const {clamp}=MathUtils
const v=()=>new Vector3()
const local=(a,name)=>a.root.worldToLocal(a.bones['Right'+name].getWorldPosition(v()))

// A body morph can move the centre of the visible wrist by about a
// watch-band width, even when the joint itself has not moved. Keep only
// the local skin edges so we can measure a posed section at very low cost.
function section(a){
  const mesh=a.root.getObjectByName('body')
  const {position:p,skinIndex,skinWeight}=mesh.geometry.attributes
  const keys=new Set(['RightHand','RightForeArm'].map(id=>a.avatar.bones.indexOf(a.bones[id])))
  const wrist=a.rest.RightHand.point,up=a.rest.RightForeArm.point.clone().sub(wrist).normalize()
  const patch=new Map(),edges=[],visited=new Set(),q=v()
  for(let i=0;i<p.count;i++){
    q.fromBufferAttribute(p,i).sub(wrist)
    if(q.lengthSq()>.011||Math.abs(q.dot(up)-.023)>.055)continue
    let weight=0
    for(let j=i*4;j<i*4+4;j++)if(keys.has(skinIndex.array[j]))weight+=skinWeight.array[j]
    if(weight>.65)patch.set(i,v())
  }
  for(let j=0;j<a.baseIndex.length;j+=3)for(let k=0;k<3;k++){
    const i=a.baseIndex[j+k],l=a.baseIndex[j+(k+1)%3]
    if(!patch.has(i)||!patch.has(l))continue
    const id=Math.min(i,l)*p.count+Math.max(i,l)
    if(!visited.has(id))edges.push([patch.get(i),patch.get(l)])
    visited.add(id)
  }
  return (centre,x,y,z)=>{
    for(const [id,pt] of patch){
      mesh.getVertexPosition(id,q).sub(centre)
      pt.set(q.dot(x),q.dot(y),q.dot(z))
    }
    let left=Infinity,right=-Infinity,back=Infinity,front=-Infinity
    for(const [b,c] of edges){
      if((b.y>0)===(c.y>0))continue
      q.lerpVectors(b,c,b.y/(b.y-c.y))
      left=Math.min(left,q.x);right=Math.max(right,q.x)
      back=Math.min(back,q.z);front=Math.max(front,q.z)
    }
    if(right-left<.018||front-back<.018)return
    centre.addScaledVector(x,(left+right)/2).addScaledVector(z,(front+back)/2)
    return [500*(right-left),500*(front-back)]
  }
}

// Each ring is authored around the same 35 x 29 mm oval. Only the
// leather is flexible. The lugs, dial and hands translate as a unit.
export function fitBand(a,watch){
  const {geometry:g,material}=watch.children[0]
  const position=g.attributes.position,rest=position.clone()
  const leather=new Uint8Array(position.count)
  for(const {materialIndex,start,count} of g.groups){
    if(!['strap','piping'].includes(material[materialIndex].name))continue
    for(let j=start;j<start+count;j++)leather[g.index.array[j]]=1
  }
  const measure=section(a),scale=a.male?1:.91,standard=a.male?25:21.5
  const frame=new Matrix4(),turn=new Quaternion()
  let width,depth
  watch.fit=()=>{
    const wrist=local(a,'Hand')
    const y=local(a,'ForeArm').sub(wrist).normalize()
    const forward=local(a,'HandMiddle1').sub(wrist).normalize()
    // Transport the knuckle line to the forearm without losing the
    // twist when the palm lies flat against the floor.
    turn.setFromUnitVectors(forward,y.clone().negate())
    const x=local(a,'HandIndex1').sub(local(a,'HandPinky1'))
      .applyQuaternion(turn).projectOnPlane(y).normalize()
    const z=v().crossVectors(x,y)
    const centre=watch.position.copy(wrist).addScaledVector(y,.024)
    const [u,w]=measure(centre,x,y,z)||[standard,standard*.86]
    watch.quaternion.setFromRotationMatrix(frame.makeBasis(x,y,z))
    const band=clamp(u,standard-5,standard+6)+2.1
    const thick=clamp(w,standard-6,standard+5)+2.2
    if(Math.abs(width-band)<.21&&Math.abs(depth-thick)<.21)return
    width=band
    depth=thick
    for(let i=0;i<position.count;i++){
      const px=rest.getX(i),py=rest.getY(i),pz=rest.getZ(i)
      position.setXYZ(i,leather[i]?px*width/35:px*scale,py*scale,
        leather[i]?pz*depth/29:depth+(pz-29)*scale)
    }
    position.needsUpdate=true
    g.computeVertexNormals()
    g.computeBoundingSphere()
  }
}
