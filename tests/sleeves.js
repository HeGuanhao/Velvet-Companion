import assert from 'node:assert/strict'
import {Vector3} from 'three'
import {presets} from '../src/looks.js'
import {poses} from '../src/poses.js'
import {garments} from '../src/garments.js'
import {clothLOD} from '../src/clothLOD.js'
import {selectGarment} from '../src/dyes.js'

const vec=()=>new Vector3()

// Work around the actual elbow in its bind frame. Torso panels crossing
// behind the sleeve in a side view are unrelated to a folding sleeve.
function ring(actor,mesh,side){
  const g=mesh.geometry
  const {position:p,skinWeight:w,skinIndex:ids}=g.attributes
  const e=actor.rest[side+'ForeArm'].point
  const u=actor.rest[side+'Arm'].point.clone().sub(e).normalize()
  const d=actor.rest[side+'Hand'].point.clone().sub(e).normalize()
  const axis=u.clone().sub(d).normalize()
  const bones=new Set(['Arm','ForeArm'].map(x=>actor.avatar.bones.indexOf(actor.bones[side+x])))
  const entries=new Map(),points=[],faces=[],r=vec(),indices=g.index.array
  for(let i=0;i<p.count;i++){
    r.fromBufferAttribute(p,i).sub(e)
    if(r.lengthSq()>.0324)continue
    const y=r.dot(axis)
    if(Math.abs(y)>.093)continue
    let sum=0
    for(let j=0;j<4;j++){
      const wt=w.getComponent(i,j)
      if(bones.has(ids.getComponent(i,j)))sum+=wt
    }
    if(sum<.8)continue
    entries.set(i,points.length)
    points.push(vec().fromBufferAttribute(p,i))
  }
  for(let k=0;k<indices.length;k+=3){
    const a=entries.get(indices[k]);if(a===undefined)continue
    const b=entries.get(indices[k+1]),c=entries.get(indices[k+2])
    if(b!==undefined&&c!==undefined)faces.push([a,b,c])
  }
  const posed=points.map(vec)
  assert(faces.length>50,side+' missing sleeve at elbow')
  return {points,faces,current(){
    for(const [k,j] of entries)mesh.applyBoneTransform(k,posed[j].fromBufferAttribute(p,k))
    return posed
  }}
}
// Intersections use the open segment and triangle interior. Ignore edges
// shared across UV seams and any contact already present in bind space.
function crosses({points,faces,current}){
  const posed=current()
  const grid=new Map(),a=vec(),b=vec(),n=vec(),d=vec(),q=vec(),z=vec()
  function cut(x,y,z0){
    const dx=n.dot(d.subVectors(x,z0)),dy=n.dot(d.subVectors(y,z0))
    if(dx*dy>=0)return false
    d.lerpVectors(x,y,dx/(dx-dy)).sub(z0)
    const s=q.crossVectors(d,b).dot(n),r=z.crossVectors(a,d).dot(n),l=n.lengthSq()
    if(s<=.00001*l||r<=.00001*l||s+r>=.99999*l)return false
    return true
  }
  function hits(p0,p1,p2,l,m,o){
    a.subVectors(m,l);b.subVectors(o,l);n.crossVectors(a,b)
    return cut(p0,p1,l)||cut(p1,p2,l)||cut(p2,p0,l)
  }
  // Spatial hash keeps the fine mesh check local to each pair of panels.
  const scale=1/.014
  const bounds=[],done=new Int32Array(faces.length)
  for(let i=0;i<faces.length;i++){
    const [j,k,l]=faces[i]
    const x=posed[j],y=posed[k],w=posed[l]
    const x0=Math.min(x.x,y.x,w.x),x1=Math.max(x.x,y.x,w.x),y0=Math.min(x.y,y.y,w.y),y1=Math.max(x.y,y.y,w.y),z0=Math.min(x.z,y.z,w.z),z1=Math.max(x.z,y.z,w.z)
    bounds.push([x0,x1,y0,y1,z0,z1])
    for(let f=Math.floor(x0*scale);f<=x1*scale;f++)for(let g=Math.floor(y0*scale);g<=y1*scale;g++)for(let s=Math.floor(z0*scale);s<=z1*scale;s++){
      const key=(f*1024+g)*1024+s
      let list=grid.get(key)
      if(!list)grid.set(key,list=[])
      for(const id of list){
        if(done[id]===i+1)continue
        done[id]=i+1
        const box=bounds[id]
        if(box[0]>=x1||box[1]<=x0||box[2]>=y1||box[3]<=y0||box[4]>=z1||box[5]<=z0)continue
        const [r,t,u]=faces[id]
        if(j===r||j===t||j===u||k===r||k===t||k===u||l===r||l===t||l===u)continue
        const p=posed[r],m=posed[t],v=posed[u]
        if(Math.min(x.distanceToSquared(p),x.distanceToSquared(m),x.distanceToSquared(v),y.distanceToSquared(p),y.distanceToSquared(m),y.distanceToSquared(v),w.distanceToSquared(p),w.distanceToSquared(m),w.distanceToSquared(v))<1e-10) continue
        if(hits(x,y,w,p,m,v)||hits(p,m,v,x,y,w)){
          const A=points[j],B=points[k],C=points[l],D=points[r],E=points[t],F=points[u]
          if(hits(A,B,C,D,E,F)||hits(D,E,F,A,B,C))continue
          return true
        }
      }
      list.push(i)
    }
  }
  return false
}

export async function checkSleeves(actor){
  let count=0
  for(const {id,gender,lapel,shortSleeve,sleeveless} of Object.values(garments)){
    if(!lapel||shortSleeve||sleeveless)continue
    for(const size of [0,1,-1]){
      const c=structuredClone(presets[gender])
      selectGarment(c,0,id)
      selectGarment(c,1,gender?'bottom_tailored':'bottom_jeans')
      Object.assign(c,{build:size,chestFit:size,muscleTone:size,waistFit:size})
      await actor.dress(c)
      const top=actor.fabric[0]
      clothLOD(actor,true,false)
      const checks=[top.mesh,top.detail.shell].flatMap((mesh,lod)=>
        ['Left','Right'].map(side=>({side,lod,panel:ring(actor,mesh,side)})))
      for(const pose of poses){
        actor.config.pose=pose.id
        actor.pose(.48)
        clothLOD(actor,true,false)
        for(const {side,lod,panel} of checks){
          assert(!crosses(panel),[id,size,pose.id,side,lod?'fine':'base','sleeve crossed itself'].join(' '))
          count++
        }
      }
    }
  }
  assert(count>=4*3*poses.length*4)
  console.log('Tailored elbow checks',count)
}
