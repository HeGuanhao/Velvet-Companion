import {workerData,parentPort} from 'node:worker_threads'
import { loadHumanPackage } from 'humanforge/human'
import {readFile} from 'node:fs/promises'
import * as T from 'three'
import {presets} from '../src/looks.js'
import {Actor} from '../src/actors.js'
import {checkNewCut,checkContact,contactReport,checkTrims} from './cloth.js'
import {checkCoverage} from './coverage.js'
import {checkVisibility} from './visibility.js'
import {checkVanity} from './vanity.js'
import {checkPortrait} from './studio-face.js'
import {checkNecklaces} from './pendant.js'
import {checkMotion} from './motion.js'
import {checkFittings} from './fittings.js'
import {checkSleeves} from './sleeves.js'
import {bottoms,tops,shoes} from '../src/catalog.js'
import {loadStudioPack} from '../src/library.js'
const pkg=await loadHumanPackage('public/human',{fetch:async p=>new Uint8Array(await readFile(p)).buffer,loadTexture:async()=>new T.Texture()})
pkg.atelier=await loadStudioPack(path=>readFile('public/'+path))
pkg.manifest.proxies.push(...JSON.parse(await readFile('public/human/pieces.json')))

import assert from 'node:assert/strict'
import {shapes} from '../src/fit.js'
import {garments} from '../src/garments.js'
import {poses,gestures} from '../src/poses.js'
import {checkDetails,checkGroom,checkSoles,checkStyles,checkWardrobe,checkSeat} from './details.js'
import {checkSurfaceModels} from './finish.js'
import {checkSeatedHems} from './seatedHems.js'
import {checkProportions} from './proportions.js'
// Full fitting matrix, divided on complete rows. Each row includes every
// shoe and bottom for one top and one body. Run the common checks just once.
const {rank=0,jobs=1}=workerData||{}
const report='['+(rank+1)+'/'+jobs+']'
if(rank===0){
  await checkSurfaceModels(pkg)
  await checkSeatedHems(pkg)
  await checkProportions(new Actor(pkg))
  await checkNewCut(pkg)
  await checkTrims(new Actor(pkg))
  await checkCoverage(new Actor(pkg))
  await checkVisibility(new Actor(pkg))
  await checkMotion(new Actor(pkg))
  await checkSleeves(new Actor(pkg))
  await checkFittings(new Actor(pkg))
}
let row=0
const morphs=[...shapes,...[-1,1].flatMap(build=>[-1,1].map(waist=>({build,waist})))]
const vec=new T.Vector3()
const finite=v=>Number.isFinite(v.x+v.y+v.z)
let count=0,states=0,reactions=0
const range={}
for(const gender of [0,1]){
  const a=new Actor(pkg)
  if(rank===jobs-1)await checkPortrait(new Actor(pkg),new Actor(pkg),gender)
  if(rank===0){
    await checkWardrobe(a,gender)
    await checkGroom(a,gender)
    await checkVanity(a,gender)
    await checkNecklaces(a,gender)
  }
  for(const {build,waist} of morphs){
    const selection=tops[gender].filter(()=>row++%jobs===rank)
    const started=Date.now()
    for(const [top] of selection)for(const [bottom] of bottoms[gender])for(const [shoe] of shoes){
      const c={...presets[gender],build,waistFit:waist,clothes:[top,bottom,shoe],detail:{...presets[gender].detail,earSize:waist}}
      if(gender&&Math.abs(build)===1)c.taper=waist<0?0:1
      await a.dress(c)
      count++
      const layers=c.clothes.map(id=>a.root.getObjectByName('clothes-'+id))
      const body=a.root.getObjectByName('body')
      checkDetails(a,body,shoe,bottom)
      layers.push(body,a.detailMesh.mesh,a.footwear)
      if(a.stocking?.visible)layers.push(a.stocking)
      if(shoe===shoes[0][0]){
        assert.equal(Boolean(a.pleats),Boolean(garments[bottom].pleat))
        for(const trim of [a.edging,a.welts,a.pleats])if(trim)layers.push(trim)
      }
      for(const layer of layers){
        assert(layer?.isSkinnedMesh&&layer.geometry.index.count)
        const g=layer.geometry
        const {position:p,skinWeight:w}=g.attributes
        for(let i=0;i<p.count;i++){
          if(!finite(vec.fromBufferAttribute(p,i)))assert.fail(layer.name+' invalid vertex')
          const sum=w.getX(i)+w.getY(i)+w.getZ(i)+w.getW(i)
          if(Math.abs(1-sum)>.01)assert.fail(layer.name+' invalid skinning '+sum)
        }
      }
      if(!gender)assert(a.ring.length>45)
      for(const {body,i} of a.ring){
        const gap=1000*vec.fromBufferAttribute(layers[1].geometry.attributes.position,i).distanceTo(body)
        const bounds=range[bottom]??=[Infinity,-Infinity]
        bounds[0]=Math.min(bounds[0],gap)
        bounds[1]=Math.max(bounds[1],gap)
        assert(gap>=3.5&&gap<=11,[top,bottom,build,waist,i,gap].join(' '))
      }
      for(const pose of poses){
        a.config.pose=pose.id
        a.pose(.8)
        checkContact(a,pose.id)
        states++
        checkSoles(a)
        if(pose.seated)checkSeat(a)
        const special=!!pose.seated&&!!garments[bottom].closed
        assert.equal(a.bottom.visible,!special)
        assert.equal(!!a.seatSkirt?.visible,special)
        if(special)assert(a.seatSkirt.geometry.attributes.position.array.every(Number.isFinite))
        for(const bone of ['Head','LeftHand','RightHand','LeftFoot','RightFoot']){
          const pt=a.bones[bone].getWorldPosition(vec)
          assert(finite(pt)&&pt.length()<2.15)
        }
        // Sample the skinned geometry as well as checking the raw mesh.
        for(const layer of layers){
          const {index,attributes}=layer.geometry
          for(let i=0;i<index.count;i+=layer===a.footwear?1277:layer===a.detailMesh.mesh?509:97){
            const id=index.array[i]
            layer.applyBoneTransform(id,vec.fromBufferAttribute(attributes.position,id))
            assert(finite(vec)&&vec.length()<2.15,layer.name+' out of bounds')
          }
        }
      }
      if(shoe===shoes[0][0]){
        for(const gesture of gestures){
          a.reaction={...gesture,at:0}
          a.pose(gesture.seconds*.48)
          assert(finite(a.bones.RightHand.getWorldPosition(vec)))
          a.pose(gesture.seconds+.01)
          assert.equal(a.reaction,null)
          reactions++
        }
      }
    }
    console.log(report,gender?'男':'女',build,waist,count,'组',Math.round((Date.now()-started)/1000),'s')
  }
}
checkStyles(shoes.length)
contactReport()
console.log(count,'组服装体型',states,'次姿势检查',reactions,'次互动检查')
console.log('女款腰头抽样间距 / mm',range)
const total=[0,1].reduce((n,g)=>n+morphs.length*tops[g].length*bottoms[g].length*shoes.length,0)
const expected={count:total,states:total*poses.length,reactions:total*gestures.length/shoes.length}
parentPort?.postMessage({expected,count,states,reactions})
