import {Vector3,MathUtils} from 'three'

const {clamp,smoothstep,lerp,degToRad}=MathUtils

// Midpoint of both soles, including the forward offset from the ankle.
// Use the animated bones, so crossed feet and a seated pose still work.
function sole(actor,side){
  const key=side+'Foot',bone=actor.bones[key]
  const q=bone.getWorldQuaternion(bone.quaternion.clone()).multiply(actor.rest[key].w.clone().invert())
  return new Vector3(0,-.008,actor.male?.066:.056).applyQuaternion(q)
    .add(bone.getWorldPosition(new Vector3()))
}

// Cache a few support vertices per heel, instep and toe. Their skin weights
// follow both foot and shin. This also covers the raised sole of a bent leg.
const outlines=new WeakMap()
function shoeOutline(geometry){
  if(outlines.has(geometry))return outlines.get(geometry)
  const {position,shoeCoord}=geometry.attributes
  const cells=Array.from({length:6},()=>[])
  const point=new Vector3()
  for(let i=0;i<position.count;i++){
    const z=shoeCoord.getZ(i)
    const cell=cells[(i<position.count/2?0:3)+(z<0?0:z<115?1:2)]
    point.fromBufferAttribute(position,i)
    for(let k=0;k<3;k++){
      const v=point.getComponent(k),j=2*k
      if(!cell[j]||v<cell[j].v)cell[j]={i,v}
      if(!cell[j+1]||v>cell[j+1].v)cell[j+1]={i,v}
    }
  }
  const indices=new Set(cells.flat().map(p=>p.i))
  outlines.set(geometry,indices)
  return indices
}

// Fit the projected silhouette into a safe area between the controls.
// Use the steepest shoe lens (20° FOV). The positive depth term accounts
// for perspective magnification on the nearer of the two shoes.
function shoeSpan(actor,aspect,centre){
  const mesh=actor.footwear,p=new Vector3()
  let span=.32
  for(const i of shoeOutline(mesh.geometry)){
    mesh.getVertexPosition(i,p).applyMatrix4(mesh.matrixWorld).sub(centre)
    const width=Math.abs(p.x)/(.78*aspect)
    const vertical=Math.abs(.954*p.y-.299*p.z)/.64
    const near=Math.max(0,.299*p.y+.954*p.z)
    span=Math.max(span,2*Math.max(width,vertical)+.353*near)
  }
  return span
}

export function footFrame(actor,aspect,detail=true){
  const one=sole(actor,'Right'),two=sole(actor,'Left')
  const height=Math.max(.394,(one.distanceTo(two)+.45)/aspect,.31+.48*Math.abs(one.z-two.z)+Math.abs(one.y-two.y))
  const centre=one.lerp(two,.5)
  centre.y+=.015
  const span=detail?shoeSpan(actor,aspect,centre):0
  return {centre,height:Math.max(height,span),span}
}

// A single normalized track survives zoom steps, wardrobe refits and pose
// changes. Never store an offset in screen pixels or move the character rig.
export function newTrack(){
  return {at:null,slide:0,level:1,xScale:1,yScale:1}
}
export function resetTrack(track){
  track.at=null
  track.slide=0
}
export function setTrack(track,at,slide=0){
  track.at=clamp(at,0,1.1)
  track.slide=clamp(slide,-.33,.33)
}

function landmarks(actor){
  const head=actor.bones.Head.getWorldPosition(new Vector3())
  const q=actor.bones.Head.getWorldQuaternion(actor.bones.Head.quaternion.clone())
    .multiply(actor.rest.Head.w.clone().invert())
  const eyes=actor.eyes.geometry.boundingBox.getCenter(new Vector3())
    .sub(actor.rest.Head.point).applyQuaternion(q).add(head)
  return {eyes,hips:actor.bones.Hips.getWorldPosition(new Vector3())}
}

// Default shots keep their original lens and composition until the first
// drag. Then travel through the torso towards the feet, with a little
// downward pitch at the floor. Keep the face preset's exact entry point.
export function frameTrack(track,camera,actors,shot,view,width,height){
  const {mid,frame,feet}=shot
  const pair=actors.length>1
  const focus=new Vector3(),ankles=new Vector3(),waist=new Vector3()
  let spread=0,first,room=0
  for(const a of actors){
    const foot=feet||footFrame(a,camera.aspect,pair||track.at!==null&&track.at<.29),{eyes,hips}=landmarks(a)
    ankles.add(foot.centre)
    focus.add(eyes)
    waist.add(hips)
    spread=Math.max(spread,foot.span)
    if(pair){
      if(!first)first=foot
      else {
        // A seated and a standing partner can have matching eyes but soles
        // a metre apart in a portrait. Reserve space for the two footprints.
        const x=Math.abs(foot.centre.x-first.centre.x)
        const y=Math.abs(foot.centre.y-first.centre.y)
        const z=Math.abs(foot.centre.z-first.centre.z)
        room=Math.max((x+Math.max(foot.height,first.height)*camera.aspect)/camera.aspect,
          (y+.29+.32*z)/.68)
      }
    }
  }
  for(const v of [focus,ankles,waist])v.divideScalar(actors.length)
  const travel=Math.max(.4,focus.y-ankles.y)
  const home=feet?0:clamp((mid-ankles.y)/travel,0,1.1)
  const t=track.level=track.at??home
  const shoes=1-smoothstep(t,.025,.29)
  // Extremely tight eye shots would otherwise look into the empty space
  // between the shoes. At floor level fit the stance, even in a narrow pane.
  const base=feet?feet.height:frame
  const fitted=pair?lerp(base,Math.max(base,room),1-smoothstep(t,.05,.9)):
    lerp(base,Math.max(base,spread),shoes)
  track.yScale=fitted/(height*travel)
  track.xScale=fitted*camera.aspect/width
  if(track.at===null)return
  const layer=1-smoothstep(t,.46,.86)
  const target=feet?focus.clone():new Vector3(0,focus.y,view==='half'?0:.1)
  target.lerp(waist,layer).lerp(ankles,1-smoothstep(t,.04,.51))
  target.y=ankles.y+travel*t
  // At the tight eye lens a fixed 33 cm pan could lose the head entirely.
  // Leave extra room around the torso so cuffs and watches remain reachable.
  const reach=.22*smoothstep(t,.28,.54)*(1-smoothstep(t,.76,.94))
  const limit=.45*fitted*camera.aspect+reach
  track.slide=clamp(track.slide,-limit,limit)
  target.x+=track.slide
  const tilt=shoes*(feet?Math.asin(.299):.245)
  const d=fitted/(2*Math.tan(degToRad(camera.fov*.5)))
  camera.position.copy(target).add(new Vector3(0,Math.sin(tilt)*d,Math.cos(tilt)*d))
  camera.lookAt(target)
  return target
}
