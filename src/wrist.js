import {Vector3,Matrix4,Quaternion,MathUtils} from 'three'

const {clamp,lerp}=MathUtils
const slices=32
const directions=Array.from({length:slices},(_,i)=>{
  const t=i*Math.PI*2/slices
  return [Math.sin(t),Math.cos(t)]
})
const v=()=>new Vector3()
const local=(a,name)=>a.root.worldToLocal(a.bones['Right'+name].getWorldPosition(v()))

// A body morph can move the centre of the visible wrist by about a
// watch-band width, even when the joint itself has not moved. Keep only
// the local skin edges so we can measure a posed section at very low cost.
function section(a){
  const mesh=a.model?.skin.mesh??a.root.getObjectByName('body')
  const surface=a.model?.asset.cut.body??a.baseIndex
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
  for(let j=0;j<surface.length;j+=3)for(let k=0;k<3;k++){
    const i=surface[j+k],l=surface[j+(k+1)%3]
    if(!patch.has(i)||!patch.has(l))continue
    const id=Math.min(i,l)*p.count+Math.max(i,l)
    if(!visited.has(id))edges.push([patch.get(i),patch.get(l)])
    visited.add(id)
  }
  return (centre,x,y,z,support,span)=>{
    for(const [id,pt] of patch){
      mesh.getVertexPosition(id,q).sub(centre)
      pt.set(q.dot(x),q.dot(y),q.dot(z))
    }
    // Sample the actual outline at the hand side, middle and sleeve
    // side. An ellipse measured at a single height can cut into one
    // edge while the opposite edge floats above a turned wrist.
    let cx=0,cz=0
    support.fill(-Infinity)
    for(let k=0;k<3;k++){
      const h=(k-1)*span,start=k*slices
      for(const [b,c] of edges){
        if((b.y>h)===(c.y>h))continue
        q.lerpVectors(b,c,(h-b.y)/(c.y-b.y))
        for(let i=0;i<slices;i++){
          const [u,w]=directions[i]
          support[start+i]=Math.max(support[start+i],q.x*u+q.z*w)
        }
      }
      if(!Number.isFinite(support[start]))return false
      if(k===1){
        cx=(support[start+slices/4]-support[start+3*slices/4])/2
        cz=(support[start]-support[start+slices/2])/2
      }
    }
    centre.addScaledVector(x,cx).addScaledVector(z,cz)
    for(let i=0;i<support.length;i++){
      const [u,w]=directions[i%slices]
      support[i]=1000*(support[i]-cx*u-cz*w)
    }
    return true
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
  const support=new Float32Array(3*slices),last=new Float32Array(support.length)
  // Precompute a lookup for each leather vertex. Keep the piping and
  // rolled edge offset from the strap and the metal watch face rigid.
  const guide=[]
  for(let i=0;i<position.count;i++){
    if(!leather[i])continue
    const px=rest.getX(i),py=rest.getY(i),pz=rest.getZ(i)
    const radius=Math.hypot(px,pz),u=px/radius,w=pz/radius
    const angle=(1+Math.atan2(u,w)/(2*Math.PI))*slices
    const j=Math.floor(angle),k=(py<0?0:1)*slices
    const inset=radius-1/Math.hypot(u/35,w/29)
    const v=clamp(py/19+.5,0,1)*2
    guide[i]={u,w,inset,l:k+j%slices,r:k+(j+1)%slices,f:angle-j,t:v-k/slices}
  }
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
    if(!measure(centre,x,y,z,support,.010*scale))support.fill(standard)
    watch.quaternion.setFromRotationMatrix(frame.makeBasis(x,y,z))
    if(support.every((r,i)=>Math.abs(r-last[i])<.115))return
    last.set(support)
    const dial=support[slices]+1.65
    for(let i=0;i<position.count;i++){
      const py=rest.getY(i)*scale
      if(guide[i]){
        const {u,w,inset,l,r,f,t}=guide[i]
        const near=lerp(support[l],support[r],f)
        const far=lerp(support[l+slices],support[r+slices],f)
        const radius=lerp(near,far,t)+1.52+inset*scale
        position.setXYZ(i,u*radius,py,w*radius)
      }else position.setXYZ(i,rest.getX(i)*scale,py,dial+(rest.getZ(i)-29)*scale)
    }
    position.needsUpdate=true
    g.computeVertexNormals()
    g.computeBoundingSphere()
  }
}
