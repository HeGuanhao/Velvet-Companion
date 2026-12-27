import assert from 'node:assert/strict'
import {Quaternion,Vector3} from 'three'
import {poses,gestures,gestureAt} from '../src/poses.js'
import {clearance} from '../src/contacts.js'
import {presets} from '../src/looks.js'
import {tops} from '../src/catalog.js'

function checkClock(){
  const a={ambient:false,male:false}
  assert.equal(gestureAt(a,7.5),null)
  a.ambient=true
  assert.equal(gestureAt(a,11).id,'listen')
  a.onDuty=true
  assert.equal(gestureAt(a,7.5).id,'focus')
  assert.equal(gestureAt(a,20).id,'listen')
  assert.equal(gestureAt(a,32).id,'rest')
  const [first,second]=gestures
  a.reaction={...first,at:5}
  a.queued=second
  assert.equal(gestureAt(a,5).id,first.id)
  assert.equal(gestureAt(a,7.5).id,second.id)
  assert.equal(gestureAt(a,7.5).t,0)
  assert.equal(a.queued,null)
  assert.equal(gestureAt(a,9.5),null)
  assert.equal(a.reaction,null)
}

export async function checkMotion(actor){
  checkClock()
  let count=0,maxAngle=0,maxDistance=0,maxGap=0
  for(const i of [0,1]){
    const clothes=i?['top_suit','bottom_tailored','shoes03']:['top_marina','bottom_pleat','shoes05']
    await actor.dress({...presets[i],clothes})
    for(const pose of poses){
      actor.config.pose=pose.id
      const side=pose.seated?'Left':'Right'
      for(const g of gestures.filter(g=>['wave','peace','heart','thanks','tip','offer'].includes(g.id))){
        let previous={}
        actor.reaction={...g,at:0}
        for(let frame=0;frame<=60;frame++){
          actor.pose(g.seconds*frame/60)
          const current={}
          const tag=[i,pose.id,g.id,frame].join('/')
          for(const part of ['Arm','ForeArm','Hand']){
            const bone=actor.bones[side+part]
            const pos=actor.root.worldToLocal(bone.getWorldPosition(new Vector3()))
            const q=bone.getWorldQuaternion(new Quaternion())
            current[part]={pos,q}
            if(previous[part]){
              const angle=previous[part].q.angleTo(q)
              const distance=pos.distanceTo(previous[part].pos)
              assert(angle<.5&&distance<.09,tag+' discontinuity in '+part)
              maxAngle=Math.max(maxAngle,angle)
              maxDistance=Math.max(maxDistance,distance)
            }
          }
          if(pose.seated&&frame%10===0){
            const {min,palm}=clearance(actor,'floor')
            assert(min>-.002&&palm<.006,tag+' support hand')
          }
          previous=current
        }
        count++
      }
    }
    // Cloth thickness and the lapel geometry vary between tops. Check contact
    // against the actual garment, including during a seated greeting.
    for(const [id] of tops[i]){
      await actor.dress({...presets[i],clothes:[id,...clothes.slice(1)]})
      for(const pose of poses){
        actor.config.pose=pose.id
        actor.reaction={...gestures.find(g=>g.id==='thanks'),at:0}
        actor.pose(actor.reaction.seconds*.48)
        const {min,palm}=clearance(actor,'chest/'+pose.id)
        const tag=[id,pose.id,min,palm].join('/')
        assert(min>-.002&&palm<.009,tag+' chest contact')
        maxGap=Math.max(maxGap,palm)
        actor.reaction=null
      }
    }
  }
  console.log('Arm motion checks',count,'max angle / step / chest gap',[maxAngle,maxDistance,maxGap])
}
