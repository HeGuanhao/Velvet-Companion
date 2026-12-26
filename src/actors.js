import * as T from 'three'
import { loadHumanPackage, HumanAvatar } from 'humanforge/human'
import {poseBody,gestureAt} from './poses.js'
import {fitLayers, drape, physique, restoreLining} from './fit.js'
import {binary,loadTexture} from './assets.js'
import {sculptHair} from './hair.js'
import {fitFootwear} from './footwear.js'
import {adorn} from './jewelry.js'
import {refineFace} from './portrait.js'
import {style} from './materials.js'
import { presets } from './looks.js'
import { eyes, shoes } from './catalog.js'

// A GPU morph layer is allocated per expression on every facial mesh.
// Keep the full source library, but upload only channels that the poses use.
const usedExpressions=new Set(['mouthSmile','eyeBlinkLeft','eyeBlinkRight',
  'eyeSquintLeft','eyeSquintRight','browInnerUpLeft','browInnerUpRight'])
function renderPackage(pkg){
  const expressions=Object.fromEntries(Object.entries(pkg.manifest.expressions)
    .filter(([,name])=>usedExpressions.has(name)))
  const proxies=pkg.manifest.proxies.map(p=>shoes.some(([id])=>id===p.id)
    ? {...p,texture:null,normalTexture:null}:p)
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
    const custom=config.hair?.startsWith('flow_')
    const hairProxy=custom?(config.gender?'short04':'long01'):config.hair==='short03'?'short04':config.hair
    await avatar.setConfig({...base,eyes:baseEyes,hair:hairProxy})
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
    if(this.hair?.userData.style!==config.hair){
      this.hair?.removeFromParent()
      this.hair?.geometry.dispose()
      this.hair?.material.dispose()
      this.hair=sculptHair(this.male,config.hair)
    }
    const {hair}=this
    hair.visible=!!config.hair
    for(const layer of root.children)if(layer.name.startsWith('hair-')){
      layer.visible=!custom&&!['long01','culturalibre_hair_01','bob02'].includes(config.hair)
    }
    hair.setActor(this,['long01','culturalibre_hair_01','flow_glam','flow_lob','flow_tail'].includes(config.hair))
    root.add(hair)
    fitLayers(this)
    fitFootwear(this)
    refineFace(this)
    adorn(this)
    this.pose()
  }
  // Pose in bind-pose coordinates, independent of each bone's local axes.
  bend(name, x, y, z) {
    const b=this.bones[name], {q,w}=this.rest[name]
    const turn = new T.Quaternion().setFromEuler(new T.Euler(deg(x),deg(y),deg(z),'YXZ'))
    b.quaternion.copy(q).multiply(w.clone().invert()).multiply(turn).multiply(w)
  }
  pose(time=0){
    const m=this.male, breathe=Math.sin(time*1.9), turn=Math.sin(time*.86)
    this.bend('Spine',-1.3, m?-3:4,m?1.8:-3.8)
    this.bend('Spine1', -1 + .36*breathe,0,0)
    this.bend('Neck',2,0,0)
    this.bend('Head',2+turn, (m?7:-8)+turn*2, m?-6:7)
    for(const [n,s] of [['Left',1],['Right',-1]]){
      this.bend(n+'Shoulder', -2, 0, -s*6)
      const clearance=m ? (this.config.taper??.76)*2.15+Math.max(0,this.config.build)*3.25:0
      this.bend(n+'Arm', s<0?18:13, -s*11, -s*(m?29-clearance:s<0?25:23))
      this.bend(n+'ForeArm', s<0?8:12, -s*2, -s*(m?2:0))
      this.bend(n+'Hand', 1, s*19, s*5)
      this.bend(n+'UpLeg', s<0?4:-7, s*5, -s*(m?3:s<0?7:5))
      this.bend(n+'Leg', s<0?1:10,0,0)
      this.bend(n+'Foot',s<0?-4:-2, s*5, s*4)
      for (const finger of ['Index','Middle','Ring','Pinky']) {
        for (let j=1;j<4;j++) this.bend(n+'Hand'+finger+j, 5,0,-s*(j===1?4:9))
      }
    }
    this.avatar.setExpression('mouthSmile',m ? .12:.21)
    this.avatar.setExpression('browInnerUpLeft',m ? .03:.14)
    this.avatar.setExpression('browInnerUpRight',m ? .03:.14)
    this.avatar.setExpression('eyeSquintLeft',m ? .115:.08)
    this.avatar.setExpression('eyeSquintRight',m ? .115:.08)
    poseBody(this,gestureAt(this,time))
    drape(this)
    this.hair.setTime(time)
    const phase=(time+(m?1.9:0))%4.6
    const blink=Math.max(0,1-Math.abs(phase-3.3)/.113)
    for(const side of ['Left','Right'])this.avatar.setExpression('eyeBlink'+side,blink)
    this.root.updateMatrixWorld(true)
  }
}
