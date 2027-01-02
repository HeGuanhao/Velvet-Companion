import {Quaternion,MathUtils,Vector3} from 'three'

import {settleStance} from './phrasing.js'

// Blender actions are relative to the authored rest axes. Convert to each
// player's own joint frame; length and location always come from their body.
const tracks=new WeakMap()
const spin=new Vector3(0,0,1)
const tmp=new Quaternion(),adjust=new Quaternion(),radians=Math.PI/180
function library(pack,male){
  const role=male?'M':'F'
  if(!tracks.has(pack))tracks.set(pack,{})
  const actors=tracks.get(pack)
  if(actors[role])return actors[role]
  const {fps,channels,actors:source}=pack.header
  const {joints,poses,cues}=source[role]
  const read=(map,Type,size)=>Object.fromEntries(Object.entries(map).map(([id,[offset,count]])=>
    [id,{data:pack.array(Type,offset,count*size),last:count-1,size}]))
  return actors[role]={fps,channels,joints,
    poses:read(poses,Int16Array,4*joints.length),cues:read(cues,Float32Array,channels.length)}
}

export function prepareStage(actor){
  const block=actor.atelier?.get('stage')
  // The neutral authoring pass captures fitting blocks before baking actions.
  if(!block)return
  const collection=actor.performance=library(block,actor.male)
  actor.cast=collection.joints.map(name=>{
    const {q,w}=actor.rest[name]
    return {name,joint:actor.bones[name],from:q.clone().multiply(w.clone().invert()),to:w}
  })
}

// Shape-preserving Hermite slopes keep the authored holds and do not
// overshoot an extremum (especially important for closed fingers and eyelids).
function tangent(a,b){
  return a*b<=0?0:2*a*b/(a+b)
}
export function performanceCue(actor,id,t){
  const collection=actor.performance
  if(!collection?.cues[id])return null
  const {data,last,size}=collection.cues[id]
  const time=MathUtils.clamp(t,0,1)*last
  const frame=Math.min(last-1,Math.floor(time))
  const u=time-frame,v=1-u
  const result={}
  for(let i=0;i<size;i++){
    const k=frame*size+i
    const a=data[k],b=data[k+size],step=b-a
    const incoming=frame?tangent(a-data[k-size],step):0
    const outgoing=frame+1<last?tangent(step,data[k+2*size]-b):0
    result[collection.channels[i]]=a+step*u*u*(3-2*u)+u*v*(v*incoming-u*outgoing)
  }
  return result
}

// Adjacent samples from Blender lie on one quaternion hemisphere. Interpolate
// the four channels on a periodic cubic and project back onto the unit sphere.
// The last baked sample is a copy of frame zero, so wrap the neighbours too.
function stanceChannel(data,k,prev,next,size,u){
  const a=data[k],b=data[k+size],d=b-a,v=1-u
  return a+d*u*u*(3-2*u)+u*v*(v*tangent(a-data[k+prev],d)-u*tangent(d,data[k+next]-b))
}

export function applyStance(actor,id,time){
  const {poses,fps}=actor.performance
  const {data,last,size}=poses[id]
  const f=((time+(actor.male?.18:0))*fps%last+last)%last
  const frame=Math.floor(f),mix=f-frame
  const prev=frame?-size:(last-1)*size,next=frame+1<last?2*size:(2-last)*size
  // The upper arm clears broader shoulders. Preserve the original clip
  // on the hands and every phalanx before the secondary contact solve.
  const spread=actor.male?(actor.config.taper??.76)*2.15+Math.max(0,actor.config.build)*3.25:0
  let k=frame*size
  for(const {name,joint,from,to} of actor.cast){
    tmp.set(stanceChannel(data,k,prev,next,size,mix),stanceChannel(data,k+1,prev,next,size,mix),
      stanceChannel(data,k+2,prev,next,size,mix),stanceChannel(data,k+3,prev,next,size,mix)).normalize()
    if(spread&&(name==='LeftArm'||name==='RightArm')){
      tmp.multiply(adjust.setFromAxisAngle(spin,radians*spread*(name==='LeftArm'?1:-1)))
    }
    joint.quaternion.copy(from).multiply(tmp).multiply(to)
    k+=4
  }
  settleStance(actor,id,f/last)
}
