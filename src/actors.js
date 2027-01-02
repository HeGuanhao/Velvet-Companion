import * as T from 'three'
import { loadHumanPackage, HumanAvatar, DEFAULT_HUMAN } from 'humanforge/human'
import {readCast,fitCast} from './cast/library.js'
import {dressCast,animateCast,tintCast} from './cast/player.js'
import {fitAccessories,clearAccessories,settleAccessories} from './wearables.js'
import {prepareStage} from './choreography.js'
import {poseBody,poseFor} from './poses.js'
import {prepareRoll,fitRoll,turnWrists} from './wristRoll.js'
import {gestureAt,idleAt,expression} from './motion.js'
import {fitLayers, drape, physique, restoreLining} from './fit.js'
import {binary,loadTexture} from './assets.js'
import {loadStudioPack} from './library.js'
import {formDriver} from './figure.js'
import {cutGeometry,setHair} from './cast/groom.js'
import {sculptHair} from './hair.js'
import {cutTails,removeTails} from './tails.js'
import {pinShirt,unpinShirt} from './shirts.js'
import {fitFootwear} from './footwear.js'
import {alignBow} from './ribbon.js'
import {adorn,hangEarrings,layChains} from './jewelry.js'
import {facialHair,updateWhiskers} from './facialHair.js'
import {refineFace} from './portrait.js'
import {style} from './materials.js'
import {installLoom} from './textiles.js'
import {releaseSkin} from './anatomy.js'
import {releaseCloth} from './clothLOD.js'
import { presets } from './looks.js'
import {eyes,shoes} from './catalog.js'
import {garments} from './garments.js'

// A GPU morph layer is allocated per expression on every facial mesh.
// Keep the full source library, but upload only channels that the poses use.
const usedExpressions=new Set(['mouthSmile','eyeBlinkLeft','eyeBlinkRight',
  'eyeSquintLeft','eyeSquintRight','browInnerUpLeft','browInnerUpRight',
  'mouthDimple','browOuterUpLeft','browOuterUpRight'])
function renderPackage(pkg){
  const expressions=Object.fromEntries(Object.entries(pkg.manifest.expressions)
    .filter(([,name])=>usedExpressions.has(name)))
  const proxies=pkg.manifest.proxies.map(p=>shoes.some(([id])=>id===p.id)
    ? {...p,texture:null,normalTexture:null}:p)
  // The custom cut is rendered by Blender curves. Reuse the closest proxy
  // only when the atelier is absent (offline base-mesh authoring).
  const bold=proxies.find(p=>p.id==='eyebrow012')
  if(bold)proxies.push({...bold,id:'eyebrow013'})
  for(const spec of Object.values(garments)){
    if(!spec.source||proxies.some(p=>p.id===spec.id))continue
    const block=proxies.find(p=>p.id===spec.source)
    if(!block)throw Error('Missing garment pattern '+spec.source)
    proxies.push({...block,id:spec.id})
  }
  return {...pkg,manifest:{...pkg.manifest,expressions,proxies}}
}

const deg = T.MathUtils.degToRad
const v = (x=0, y=0, z=0)=>new T.Vector3(x,y,z)
export async function loadActors(looks=presets,library=loadStudioPack) {
  const [pkg,atelier,cast]=await Promise.all([
    loadHumanPackage('./human',{fetch:binary,loadTexture}),library?.(),
    library===loadStudioPack?Promise.all(['F','M'].map(k=>readCast(k))):null
  ])
  pkg.cast=cast
  pkg.atelier=atelier
  pkg.manifest.proxies.push(...JSON.parse(new TextDecoder().decode(await binary('./human/pieces.json'))))
  return Promise.all(looks.map(async config=>{
    const actor = new Actor(pkg)
    await actor.dress(config)
    return actor
  }))
}

export class Actor {
  constructor(pkg) {
    this.atelier=pkg.atelier
    this.library=pkg.cast
    installLoom(this.atelier)
    this.neutralDetails={}
    this.baseIndex=pkg.body.index
    this.vertexIds=pkg.body.attributes._MH.array
    this.form=formDriver(pkg)
    this.shapePackage={...renderPackage(pkg),base:this.form.base}
    this.avatar=new HumanAvatar(this.shapePackage)
    this.root = this.avatar.group
    this.bones = Object.fromEntries(this.avatar.bones.map(b=>[b.name.split(':').pop(), b]))
  }
  async dress(config) {
    const {avatar,root} = this
    const token=this.request=Symbol()
    this.scrubbing=false
    // A gesture targets the outgoing meshes. In particular, discard
    // an unfinished bag reach before switching to the coffee shift.
    this.fitting=null
    clearAccessories(this)
    removeTails(this)
    releaseSkin(this)
    releaseCloth(this)
    unpinShirt(this)
    restoreLining(this)
    this.form.apply(config)
    fitCast(this.form.base,this.library?.[config.gender],config)
    const base=physique(config)
    const baseEyes=eyes.some(([id])=>id===config.eyes)?config.eyes:'grey'
    const hairProxy=config.gender?'short04':'long01'
    // HumanAvatar merges even a full config with the previous details.
    // Clear every previously used field, including non-UI shoulder, waist
    // and head morphs from other looks in a thumbnail or preview session.
    for(const key of Object.keys(base.detail||{}))this.neutralDetails[key]=0
    const detail={...this.neutralDetails,...base.detail}
    await avatar.setConfig({...DEFAULT_HUMAN,...base,detail,eyes:baseEyes,hair:hairProxy})
    if(this.request!==token)return
    root.position.set(0,0,0)
    root.rotation.set(0,0,0)
    root.updateMatrixWorld(true)
    const body=root.getObjectByName('body')
    // The authoring pass needs the source rig and its original skin weights.
    // Roll helpers only belong to playback of the baked actions.
    if(this.atelier?.get('stage'))prepareRoll(this,body.skeleton)
    body.bind(body.skeleton)
    for(const m of root.children)if(m!==body&&m.isSkinnedMesh)m.bind(body.skeleton,body.bindMatrix)
    this.config=config
    this.male=!!config.gender
    this.eyes = root.getObjectByName('eyes-high-poly')
    this.eyes.geometry.computeBoundingBox()
    this.eyeY = this.eyes.geometry.boundingBox.getCenter(v()).y
    this.rest={}
    for(const [name,b] of Object.entries(this.bones)){
      this.rest[name]={q:b.quaternion.clone(), w:b.getWorldQuaternion(new T.Quaternion()), point:b.getWorldPosition(v())}
    }
    this.planted?.clear()
    prepareStage(this)
    style(this)
    for(const layer of root.children)if(layer.name.startsWith('hair-'))layer.visible=false
    // Dressing can shift the neck and lower jaw. Preserve that displacement
    // so a temporary uncostumed face edit retains the same collar fit.
    const basePositions=body.geometry.attributes.position.array
    const offset=this.fitOffset??=new Float32Array(basePositions.length)
    offset.set(basePositions)
    fitLayers(this)
    for(let i=0;i<offset.length;i++)offset[i]=basePositions[i]-offset[i]
    cutTails(this)
    pinShirt(this)
    fitFootwear(this)
    refineFace(this)
    if(!this.library)facialHair(this)
    if(this.roll)fitRoll(this,body)
    dressCast(this)
    this.groom()
    fitAccessories(this)
    this.pose()
  }
  // The vanity mirror can pin the fringe out of the way. Do not write a
  // temporary studio groom to a look, the cart or the desktop companion.
  showBrows(value){
    if(!!this.browView===value)return
    this.browView=value
    this.groom()
  }
  // Styling preserves the fitted body and outfit, even during a gesture.
  groom(){
    const {config,root}=this
    const id=this.browView?(this.male?'culturalibre_hair_02':'rehmanpolanski_hair_bun_brown'):config.hair
    if(this.hair?.userData.style!==id||this.hair?.userData.male!==this.male){
      const asset=this.library?.[+this.male]
      const use=asset&&id===(this.male?'short04':'long01')
      const next=use?cutGeometry(this.male,id,asset):sculptHair(this.male,id,this.atelier)
      this.hair?.removeFromParent()
      this.hair?.geometry.dispose()
      this.hair?.material.dispose()
      this.hair=next
    }
    const {hair}=this
    hair.visible=!!config.hair
    if(hair.parent!==root)root.add(hair)
    hair.setActor(this,['long01','culturalibre_hair_01','flow_glam','flow_lob','flow_tail','flow_half','ponytail01'].includes(id))
    if(this.model)setHair(this,this.model,false)
    adorn(this)
  }
  touchWhiskers(look){
    if(this.model)tintCast(this,look)
    else updateWhiskers(this,look)
  }
  adjustVolume(){
    this.hair.setVolume(this)
    tintCast(this,this.config)
    if(this.ribbon)alignBow(this)
  }
  // Pose in bind-pose coordinates, independent of each bone's local axes.
  bend(name, x, y, z) {
    const b=this.bones[name], {q,w}=this.rest[name]
    const turn = new T.Quaternion().setFromEuler(new T.Euler(deg(x),deg(y),deg(z),'YXZ'))
    b.quaternion.copy(q).multiply(w.clone().invert()).multiply(turn).multiply(w)
  }
  pose(time=0){
    if(!this.performance){
      this.root.updateMatrixWorld(true)
      return
    }
    const idle=idleAt(this,time),reaction=gestureAt(this,time)
    poseBody(this,reaction,time)
    turnWrists(this,poseFor(this.config),reaction)
    expression(this,time,idle,reaction)
    drape(this)
    animateCast(this)
    this.hair.setTime(time)
    this.root.updateMatrixWorld(true)
    this.tails?.drape(this.gathered)
    settleAccessories(this)
    hangEarrings(this)
    layChains(this)
  }
}
