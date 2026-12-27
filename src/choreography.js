import {Quaternion,MathUtils,Vector3} from 'three'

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

export function performanceCue(actor,id,t){
  const collection=actor.performance
  if(!collection?.cues[id])return null
  const {data,last,size}=collection.cues[id]
  const time=MathUtils.clamp(t,0,1)*last
  const frame=Math.min(last-1,Math.floor(time))
  const result={}
  for(let i=0;i<size;i++){
    const k=frame*size+i
    result[collection.channels[i]]=MathUtils.lerp(data[k],data[k+size],time-frame)
  }
  return result
}

export function applyStance(actor,id,time){
  const {poses,fps}=actor.performance
  const {data,last,size}=poses[id]
  const f=((time+(actor.male?.18:0))*fps%last+last)%last
  const frame=Math.floor(f),mix=f-frame
  // The upper arm clears broader shoulders. Preserve the original clip
  // on the hands and every phalanx before the secondary contact solve.
  const spread=actor.male?(actor.config.taper??.76)*2.15+Math.max(0,actor.config.build)*3.25:0
  let k=frame*size
  for(const {name,joint,from,to} of actor.cast){
    tmp.set(MathUtils.lerp(data[k],data[k+size],mix),MathUtils.lerp(data[k+1],data[k+size+1],mix),
      MathUtils.lerp(data[k+2],data[k+size+2],mix),MathUtils.lerp(data[k+3],data[k+size+3],mix)).normalize()
    if(spread&&(name==='LeftArm'||name==='RightArm')){
      tmp.multiply(adjust.setFromAxisAngle(spin,radians*spread*(name==='LeftArm'?1:-1)))
    }
    joint.quaternion.copy(from).multiply(tmp).multiply(to)
    k+=4
  }
}
