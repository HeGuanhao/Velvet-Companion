// The turntable fits the real guide lengths, including newly added cuts.
// A spare margin leaves room for flyaways, idle movement and the toolbar.
export function measureCut(guides){
  let low=170,radius=139,high=128
  for(const {points} of guides)for(const p of points){
    low=Math.max(low,-p.y)
    high=Math.max(high,p.y)
    radius=Math.max(radius,Math.hypot(p.x,p.z+81))
  }
  return {high:high*.001,low:low*.001,width:radius*.002+.086}
}

export function styleView(actor,view,aspect){
  if(!actor||!['hair','crown'].includes(view))return null
  const {low,high,width}=actor.hair.userData.frame
  if(view==='crown')return {height:Math.max(.441,Math.min(.59,width)/aspect),centre:1.571,tilt:.978}
  return {
    height:Math.max(.426,high+low+(low>.33?.148:.118),width/aspect),
    centre:1.55+(high-low)*.5-(low>.33?.003:.011),
    tilt:0
  }
}

// Cancel a chosen pose's head turn, so side and rear clicks still refer
// to the hair, even while a character is seated or resting on one hip.
export function aimAtHair(actor,rotate,gesture=null){
  const data=actor.hair.userData
  // Preserve the neutral correction through a click. Recomputing it
  // during a nod or spin would counter-rotate the body against the head.
  if(gesture&&data.cameraPose===actor.config.pose){
    actor.root.rotation.y+=data.cameraOffset
    return
  }
  const head=actor.bones.Head
  const orientation=head.getWorldQuaternion(head.quaternion.clone())
    .multiply(actor.rest.Head.w.clone().invert())
  const front=head.position.clone().set(0,0,1).applyQuaternion(orientation)
  const offset=rotate-Math.atan2(front.x,front.z)
  data.cameraPose=actor.config.pose
  data.cameraOffset=Math.atan2(Math.sin(offset),Math.cos(offset))
  actor.root.rotation.y+=data.cameraOffset
}
