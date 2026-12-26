import * as T from 'three'
import { loadHumanPackage, HumanAvatar, DEFAULT_HUMAN } from 'humanforge/human'
import {poseBody} from './poses.js'
import {gestureAt,idleAt,expression} from './motion.js'
import {fitLayers, drape, physique, restoreLining} from './fit.js'
import {binary,loadTexture} from './assets.js'
import {sculptHair} from './hair.js'
import {fitFootwear} from './footwear.js'
import {alignBow} from './ribbon.js'
import {adorn,hangEarrings} from './jewelry.js'
import {refineFace} from './portrait.js'
import {style} from './materials.js'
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
export async function loadActors(looks=presets) {
  const pkg = await loadHumanPackage('./human',{fetch:binary,loadTexture})
  pkg.manifest.proxies.push(...JSON.parse(new TextDecoder().decode(await binary('./human/pieces.json'))))
  return Promise.all(looks.map(async config=>{
    const actor = new Actor(pkg)
    await actor.dress(config)
    return actor
  }))
}

export class Actor {
  constructor(pkg) {
    this.neutralDetails={}
    this.baseIndex=pkg.body.index
    this.vertexIds=pkg.body.attributes._MH.array
    this.avatar = new HumanAvatar(renderPackage(pkg))
    this.root = this.avatar.group
    this.bones = Object.fromEntries(this.avatar.bones.map(b=>[b.name.split(':').pop(), b]))
  }
  async dress(config) {
    const {avatar,root} = this
    const token=this.request=Symbol()
    restoreLining(this)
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
    style(this)
    for(const layer of root.children)if(layer.name.startsWith('hair-'))layer.visible=false
    fitLayers(this)
    fitFootwear(this)
    refineFace(this)
    this.groom()
    this.pose()
  }
  // Styling preserves the fitted body and outfit, even during a gesture.
  groom(){
    const {config,root}=this
    if(this.hair?.userData.style!==config.hair||this.hair?.userData.male!==this.male){
      const next=sculptHair(this.male,config.hair)
      this.hair?.removeFromParent()
      this.hair?.geometry.dispose()
      this.hair?.material.dispose()
      this.hair=next
    }
    const {hair}=this
    hair.visible=!!config.hair
    if(hair.parent!==root)root.add(hair)
    hair.setActor(this,['long01','culturalibre_hair_01','flow_glam','flow_lob','flow_tail','flow_half','ponytail01'].includes(config.hair))
    adorn(this)
  }
  adjustVolume(){
    this.hair.setVolume(this)
    if(this.ribbon)alignBow(this)
  }
  // Pose in bind-pose coordinates, independent of each bone's local axes.
  bend(name, x, y, z) {
    const b=this.bones[name], {q,w}=this.rest[name]
    const turn = new T.Quaternion().setFromEuler(new T.Euler(deg(x),deg(y),deg(z),'YXZ'))
    b.quaternion.copy(q).multiply(w.clone().invert()).multiply(turn).multiply(w)
  }
  pose(time=0){
    const idle=idleAt(this,time),reaction=gestureAt(this,time),m=this.male
    const relaxed=this.config.pose==='idle'
    const shift=relaxed?idle.shift:0,breathe=idle.breath,turn=idle.look
    this.bend('Spine',-1.3,(m?-3:4)+shift*1.15,(m?1.8:-3.8)+.92*shift)
    this.bend('Spine1',-1+.42*breathe,-.82*shift,-.41*shift)
    this.bend('Neck',2,0,0)
    this.bend('Head',2+turn,(m?7:-8)+turn*2,m?-5.2:6.5)
    for(const [n,s] of [['Left',1],['Right',-1]]){
      this.bend(n+'Shoulder',-2,.42*shift,-s*(6-.44*shift-.23*breathe))
      const clearance=m ? (this.config.taper??.76)*2.15+Math.max(0,this.config.build)*3.25:0
      this.bend(n+'Arm',(s<0?18:13)+s*1.6*shift,-s*11,-s*(m?29-clearance:s<0?25:23))
      this.bend(n+'ForeArm',(s<0?8:12)+.84*breathe,-s*2,-s*(m?2:0))
      this.bend(n+'Hand',1+.82*shift,s*19,s*5)
      this.bend(n+'UpLeg', s<0?4:-7, s*5, -s*(m?3:s<0?7:5))
      this.bend(n+'Leg', s<0?1:10,0,0)
      this.bend(n+'Foot',s<0?-4:-2, s*5, s*4)
      for(let k=1;k<=3;k++)this.bend(n+'HandThumb'+k,0,0,0)
      for (const [finger,f] of ['Index','Middle','Ring','Pinky'].entries()) {
        for(let j=1;j<4;j++)this.bend(n+'Hand'+f+j,4.5+finger*.76,0,-s*((j===1?3.2:7.2)+finger*1.3+.7*shift))
      }
    }
    poseBody(this,reaction)
    expression(this,time,idle,reaction)
    drape(this)
    this.hair.setTime(time)
    this.root.updateMatrixWorld(true)
    hangEarrings(this)
  }
}
