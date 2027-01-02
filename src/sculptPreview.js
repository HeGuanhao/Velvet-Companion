import {sculptCast} from './cast/player.js'
import {fitCast} from './cast/library.js'
import {HumanAvatar} from 'humanforge/human'
import {physique} from './fit.js'
import {opening} from './iris.js'
import {refreshPortrait} from './portrait.js'

// Scrub a second, uncostumed cage. The dressed skeleton stays in the current
// pose, and the production refit runs once on release. Reapply the measured
// collar displacement at every split of the original portrait cage.
function cage(actor){
  const pkg=actor.shapePackage
  return new HumanAvatar({...pkg,manifest:{...pkg.manifest,expressions:{}}})
}

function copyProxy(target,source){
  for(const field of ['position','normal']){
    const attr=target.attributes[field]
    attr.array.set(source.attributes[field].array)
    attr.needsUpdate=true
  }
  target.boundingSphere=null
}

export async function previewFace(actor,key){
  const source=actor.sculptor??=cage(actor)
  const config=actor.config,request=actor.request=Symbol()
  const base=physique(config)
  actor.form.apply(config)
  fitCast(actor.form.base,actor.model?.asset,config)
  for(const k in base.detail)actor.neutralDetails[k]=0
  await source.setConfig({...actor.avatar.getConfig(),detail:{...actor.neutralDetails,...base.detail},
    clothes:[],hair:null,eyebrows:null,eyelashes:null})
  if(actor.request!==request)return false

  const body=actor.root.getObjectByName('body')
  const src=source.group.getObjectByName('body').geometry.attributes
  const {position,normal}=body.geometry.attributes
  const offset=actor.fitOffset
  for(const i of actor.detailMesh.originals){
    const j=3*i
    position.setXYZ(i,src.position.getX(i)+offset[j],src.position.getY(i)+offset[j+1],src.position.getZ(i)+offset[j+2])
    normal.copyAt(i,src.normal,i)
  }
  position.needsUpdate=normal.needsUpdate=true
  for(const mesh of source.group.children)if(mesh.name!=='body'){
    const dst=actor.root.getObjectByName(mesh.name)
    if(dst)copyProxy(dst.geometry,mesh.geometry)
  }
  const eyes=actor.eyes.geometry
  eyes.computeBoundingBox()
  const {min,max}=eyes.boundingBox
  actor.eyeY=(min.y+max.y)/2
  body.material.userData.scalp.set(0,actor.eyeY,max.z)
  opening(actor,actor.eyes.material)

  const patch=actor.detailMesh
  const current=patch.geometry.attributes.position.array
  const previous=patch.previous??=new Float32Array(current.length)
  previous.set(current)
  actor.scrubbing=true
  refreshPortrait(actor,body)
  sculptCast(actor)
  for(const mesh of [actor.archStrands,actor.whiskers,actor.lashes]){
    mesh?.userData.refit?.(current,previous)
  }
  if(/^(ear|head|forehead|sculpt|eyeHeight)/.test(key)){
    actor.groom()
  }
  return true
}
