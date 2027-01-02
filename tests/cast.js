import {readFile} from 'node:fs/promises'
import {workerData,parentPort} from 'node:worker_threads'
import assert from 'node:assert/strict'
import * as T from 'three'
import {loadHumanPackage} from 'humanforge/human'
import {Actor} from '../src/actors.js'
import {loadStudioPack} from '../src/library.js'
import {presets} from '../src/looks.js'
import {poses,gestures} from '../src/poses.js'
import {tops,bottoms,hair,shoes,bodySliders,bodyMinimum} from '../src/catalog.js'
import {fittingTimes,startFitting} from '../src/fitting.js'
import {normalizeLook} from '../src/profile.js'
import {uniform} from '../src/work.js'
import {fingerGap} from '../src/contacts.js'
import {accessorySlots} from '../src/accessories.js'
import {readCast,controls} from '../src/cast/library.js'
import {sculptCast,castLOD} from '../src/cast/player.js'

const {rank,workers,full}=workerData
const output={looks:0,poses:0,faces:0,actions:0,jobs:0,hair:0,expected:{looks:0,poses:0}}
const fetch=async p=>new Uint8Array(await readFile(p)).buffer
const pkg=await loadHumanPackage('public/human',{fetch,loadTexture:async()=>new T.Texture()})
const asset=p=>readFile('public/'+p)
pkg.atelier=await loadStudioPack(asset)
pkg.cast=await Promise.all(['F','M'].map(tag=>readCast(tag,asset)))
pkg.manifest.proxies.push(...JSON.parse(await readFile('public/human/pieces.json')))
const point=new T.Vector3(),other=new T.Vector3()
function valid(a,label,thorough=false){
  const c=a.model
  assert(c&&c.group.parent===a.root&&c.asset.meta.character===(a.male?'M':'F'),label)
  assert(!a.detailMesh.mesh.visible&&!a.avatar.body.layers.mask,label+' legacy face shown')
  assert.equal(c.maskAt,a.avatar.body.geometry.index,label+' stale mask')
  for(const x of c.parts){
    const {geometry:g,skeleton:s}=x.mesh
    assert(s===a.avatar.body.skeleton&&g.index.count>0,label+' '+x.key)
    const {skinWeight:w,skinIndex:j,position:p}=g.attributes
    for(let k=0;k<g.index.count;k+=thorough?317:1291){
      const i=g.index.array[k]
      assert(i<p.count&&Math.abs(w.getX(i)+w.getY(i)+w.getZ(i)+w.getW(i)-1)<.00001,label+' skin weights')
      assert(j.getX(i)<s.bones.length,label+' joint index')
      x.mesh.getVertexPosition(i,point)
      assert(point.length()<2.2,label+' '+x.key+' nonfinite or out of bounds')
    }
  }
  for(const [i,j] of c.asset.cut.seam){
    const a=c.skin.geo.attributes.normal,b=c.face.mesh.geometry.attributes.normal
    assert(point.fromBufferAttribute(a,i).distanceTo(other.fromBufferAttribute(b,j))<.00001,label+' shading seam')
    c.skin.mesh.getVertexPosition(i,point)
    c.face.mesh.getVertexPosition(j,other)
    assert(point.distanceTo(other)<.00008,label+' neck opened '+point.distanceTo(other))
  }
  if(thorough){
    for(const [id,mesh] of [['skin',c.skin.mesh],...a.config.clothes.map(id=>[id,a.root.getObjectByName('clothes-'+id)])]){
      assert(mesh?.geometry.attributes.position.array.every(Number.isFinite),label+' '+id+' geometry')
    }
  }
}

async function inspect(a,gender){
  const c=structuredClone(presets[gender])
  await a.dress(c)
  const m=a.model,asset=m.asset
  assert(Object.values(controls(c,asset.meta)).every(x=>x===0))
  assert.equal(Object.keys(asset.meta.limits).length,43)
  assert.equal(asset.meta.frames.length,9)
  assert.equal(asset.meta.weld,110)
  // Neutral picker colours must not be multiplied onto the baked
  // undertone a second time. Dark and custom skin must remain selectable.
  const tint=m.u.tint.value,neutral=tint.clone()
  assert(neutral.toArray().every(x=>x>.93&&x<1.08),'default skin white balance')
  assert(!gender||neutral.r>neutral.g&&neutral.b>neutral.g,'yellow cast')
  a.touchWhiskers({...c,skinTint:'#794431'})
  assert(tint.toArray().every((x,i)=>x>0&&x<neutral.toArray()[i]*.45),'custom skin ignored')
  a.touchWhiskers(c)
  assert(tint.equals(neutral),'retouch accumulated colour')
  const {local,skinWeight,skinIndex}=m.skin.geo.attributes
  const joints=new Set([a.bones.Head,a.bones.Neck,a.bones.Spine2])
  let band=0
  for(let i=0;i<local.count;i++){
    if(local.getY(i)<-158||local.getY(i)>-138||Math.abs(local.getX(i))>63)continue
    band++
    for(let k=i*4;k<i*4+4;k++)if(skinWeight.array[k]>0)
      assert(joints.has(m.skin.mesh.skeleton.bones[skinIndex.array[k]]),'shoulder crease in neck')
  }
  assert(band>50,'missing throat band')
  const camera=new T.PerspectiveCamera(30,.9,.001,40)
  function tier(distance,level,y=a.eyeY){
    camera.position.set(0,y,distance);camera.updateMatrixWorld()
    castLOD(a,camera,820,false)
    assert.equal(m.level,level)
    assert.equal(m.face.mesh.geometry.index.count,m.face.geo.index.count*4**level)
    const hi=m.contour
    if(hi?.mesh.visible){
      const g=hi.mesh.geometry
      assert(!m.skin.mesh.visible&&g.index.count===m.skin.geo.index.count*4,'body mask')
      for(let j=0;j<g.index.count;j+=79){
        const i=g.index.array[j],w=g.attributes.skinWeight
        hi.mesh.getVertexPosition(i,point)
        assert(point.length()<2.2&&Math.abs(w.getX(i)+w.getY(i)+w.getZ(i)+w.getW(i)-1)<.00001,'fine bind')
      }
    }
    valid(a,'detail '+level)
  }
  tier(9,0)
  tier(3,1)
  tier(1.48,2)
  tier(1.87,2)
  tier(2.3,1)
  tier(.89,2)
  tier(.89,0,.1)
  tier(.89,2)
  tier(10,0)
  const basis=m.face.geo.attributes.position.array.slice()
  for(const [key,max] of Object.entries(asset.meta.limits)){
    const base=c.detail[key]
    for(const sign of [-1,1]){
      c.detail[key]=max*sign
      sculptCast(a)
      const arr=m.face.geo.attributes.position.array
      assert(arr.every(Number.isFinite)&&arr.some((x,i)=>Math.abs(x-basis[i])>.000004),key+' inactive')
      output.faces++
    }
    if(base==null)delete c.detail[key]
    else c.detail[key]=base
  }
  sculptCast(a)
  assert.deepEqual(m.face.geo.attributes.position.array,basis)
  const opening=c.detail.eyeOpening
  c.detail.eyeOpening=asset.meta.limits.eyeOpening
  sculptCast(a)
  for(const level of [2,0,1,2]){
    tier([10,3,.89][level],level)
    for(const part of [m.face,m.lash]){
      for(const corrective of ['blinkL','blinkR']){
        const attr=part.mesh.geometry.attributes[corrective]
        assert(attr?.array.some(x=>Math.abs(x)>.00001),'static eyelids '+part.key)
      }
    }
  }
  c.detail.eyeOpening=opening
  sculptCast(a)
  tier(10,0)
  for(const part of [m.face,m.lash])for(const key of ['blinkL','blinkR'])
    assert(!part.mesh.geometry.attributes[key].array.some(x=>x!==0),'stale corrective')
  const rest=m.skin.geo.attributes.position.array.slice()
  for(const [key] of bodySliders){
    if(!(key in c))continue
    for(const value of [1,bodyMinimum[key]]){
      const changed=normalizeLook({...c,[key]:value},gender)
      assert.equal(changed[key],value)
      await a.dress(changed)
      assert(m.skin.geo.attributes.position.array.some((x,i)=>Math.abs(x-rest[i])>.00002),key+' inactive')
      valid(a,key,true)
    }
  }
  for(const [id] of hair[gender]){
    a.config.hair=id
    a.groom()
    assert.equal(a.hair.userData.style,id)
    output.hair++
  }
  await a.dress(c)
  for(const p of poses){
    c.pose=p.id
    for(const item of [...gestures,...Object.entries(fittingTimes).map(([id,seconds])=>({id,seconds,tryOn:true}))]){
      a.reaction=a.fitting=null
      if(item.tryOn)startFitting(a,item.id,0)
      else a.reaction={...item,at:0}
      for(const t of [.12,.42,.85,1.01]){
        a.pose(item.seconds*t)
        valid(a,p.id+'/'+item.id)
      }
      output.actions++
    }
  }
  // Show every optional accessory on both new rigs. Switch skins without
  // resetting the skeleton or the cached geometry from the last outfit.
  const ids=accessorySlots.map(slot=>slot.items.map(([id])=>id))
  for(let i=0;i<Math.max(...ids.map(row=>row.length));i++){
    const values=Object.fromEntries(accessorySlots.map((slot,j)=>[slot.id,ids[j][i%ids[j].length]]))
    const look={...structuredClone(presets[gender]),...values,forearmFit:i%2?1:-1,palmFit:i%2?-1:1}
    await a.dress(look)
    for(const pose of ['peace','sit']){
      look.pose=pose
      a.root.rotation.y=-1.24
      a.pose(.64)
      for(const k of Object.keys(values)){
        assert(a.worn[k]?.parent,k+' missing')
        a.worn[k].traverse(node=>{
          assert(node.matrixWorld.elements.every(Number.isFinite),k+' matrix')
          const pos=node.geometry?.attributes.position
          if(pos)assert(pos.array.every(Number.isFinite),k+' invalid vertices')
        })
      }
      valid(a,pose+' accessories')
    }
  }
  if(!gender){
    const coat={...structuredClone(presets[gender]),clothes:['top_duster','bottom_satin','shoes05'],
      build:.91,hipFit:.2,waistFit:-.43,shoulderFit:1,chestFit:.91,armFit:.83,
      forearmFit:.91,thighFit:-.44,calfFit:.25,pose:'peace'}
    await a.dress(coat)
    for(const angle of [1.34,-1.41,0]){
      a.root.rotation.y=angle
      a.pose(.57)
      const gap=fingerGap(a,'Left')
      assert(Number.isFinite(gap)&&gap>=-.0015,'hand through turn '+gap)
    }
  }
  for(const role of ['coffee','photo','show'])for(const mode of ['own','uniform']){
    await a.dress(uniform(presets[gender],role,mode))
    for(const t of [.37,1.82,4.91,7.4]){
      a.pose(t);valid(a,role+'/'+mode,true)
    }
    output.jobs++
  }
}

let row=0
for(const g of [1,0]){
  const a=new Actor(pkg)
  if(!rank)await inspect(a,g)
  for(const value of [0,-1,1])for(const [k,[top]] of tops[g].entries()){
    const chosen=full?bottoms[g].flatMap(([id])=>shoes.map(([shoe])=>[id,shoe])):
      [[bottoms[g][k%bottoms[g].length][0],shoes[k%shoes.length][0]]]
    const expected=chosen.length
    output.expected.looks+=expected
    output.expected.poses+=expected*poses.length
    if(row++%workers!==rank)continue
    for(const [bottom,shoe] of chosen){
      const c=structuredClone(presets[g])
      c.clothes=[top,bottom,shoe]
      for(const [key] of bodySliders)if(key in c)c[key]=key==='taper'?(value===0?c[key]:value>0?1:0):value
      const label=[g,value,top,bottom,shoe].join('/')
      await a.dress(c)
      valid(a,label,true)
      for(const [j,p] of poses.entries()){
        c.pose=p.id
        a.pose(2.16+.34*j)
        valid(a,label+'/'+p.id)
        output.poses++
      }
      output.looks++
    }
    console.log(rank,g,value,top,output.looks,output.poses)
  }
}
parentPort.postMessage(output)
