import assert from 'node:assert/strict'
import * as T from 'three'
import {hair,eyePalette,eyeTone,tops,bottoms} from '../src/catalog.js'
import {presets} from '../src/looks.js'

const read=new T.Vector3()
const shoeStyles=new Map()
const position=new T.Vector3(),start=new T.Vector3()
const vec=new T.Vector3()
const identity=new T.Quaternion()

export function checkDetails(actor,body,shoe,bottom){
  const {mesh,originals,edges,geometry}=actor.detailMesh
  assert(mesh.isSkinnedMesh&&mesh.parent===actor.root)
  assert.equal(geometry.attributes.position.count,originals.length+edges.length)
  assert(edges.length>originals.length)
  assert.equal(mesh.morphTargetInfluences,body.morphTargetInfluences)
  assert.equal(geometry.morphAttributes.position.length,body.geometry.morphAttributes.position.length)
  assert.equal(geometry.morphAttributes.position.length,7)
  for(const key of ['mouthSmile','eyeBlinkLeft','eyeBlinkRight','eyeSquintLeft','eyeSquintRight','browInnerUpLeft','browInnerUpRight']){
    assert(Number.isInteger(mesh.morphTargetDictionary[key]),key)
  }
  const sock=actor.root.getObjectByName('clothes-'+shoe)
  assert(sock.geometry.userData.hasSock)
  assert.equal(sock.material.map,null)
  const shoeMesh=actor.footwear
  assert.equal(shoeMesh.skeleton,body.skeleton)
  const {attributes:attr}=shoeMesh.geometry
  assert.equal(attr.position.count%2,0)
  if(!shoeStyles.has(shoe)){
    const {shoeCoord,finish,color}=attr
    assert(shoeCoord.array.every(Number.isFinite))
    assert(finish.array.every(Number.isFinite))
    assert(color.array.every(Number.isFinite))
    const materials=new Set()
    for(let i=0;i<finish.count;i++)materials.add(finish.getX(i))
    for(const type of [5,6,7])assert(materials.has(type),'missing rubber, seams or laces')
    shoeStyles.set(shoe,[attr.position.count,color.getX(0),finish.getY(0),color.getZ(color.count-2),color.getY(Math.floor(color.count*.4))].join('/'))
  }
  if(bottom==='bottom_shorts'||bottom==='bottom_pencil'){
    // A height mask on the source shoe used to leave a gap at the back.
    const {index,attributes}=body.geometry,p=attributes.position
    const covered=new Set(index.array)
    for(const id of actor.baseIndex){
      const y=p.getY(id)
      if(y>.193&&y<.27)assert(covered.has(id),'missing calf vertex '+id)
    }
  }
}

export function checkSoles(actor){
  // The forefoot can rotate, but no tread may stretch or stay behind.
  const shoe=actor.footwear
  const {position:p,shoeCoord,skinWeight}=shoe.geometry.attributes
  const n=p.count/2
  for(const [side,name] of ['RightFoot','LeftFoot'].entries()){
    const foot=actor.bones[name], bind=actor.rest[name]
    const q=foot.getWorldQuaternion(identity).multiply(bind.w.clone().invert())
    foot.getWorldPosition(start)
    let count=0
    for(let i=n*side;i<n*(side+1);i+=109){
      if(shoeCoord.getY(i)>37)continue
      assert.equal(skinWeight.getX(i),1)
      position.fromBufferAttribute(p,i).sub(bind.point).applyQuaternion(q).add(start)
      shoe.getVertexPosition(i,vec).applyMatrix4(shoe.matrixWorld)
      assert(vec.distanceToSquared(position)<1e-9,name+' sole detached')
      count++
    }
    assert(count>5)
  }
}

// Restore the full waist after a coat and fit it again. These switches
// reuse proxy geometry in the renderer, unlike loading a fresh avatar.
export async function checkWardrobe(actor,i){
  const c=presets[i],base=structuredClone(c)
  const bottom=bottoms[i][0][0]
  const configs=tops[i].map(([top])=>({...c,clothes:[top,bottom,c.clothes[2]]}))
  const lengths=[]
  for(const cfg of configs){
    await actor.dress(cfg)
    lengths.push(actor.bottom.geometry.index.count)
    if(actor.coat){
      const p=actor.coat.p
      const standing=p.array.slice()
      actor.config.pose='sit'
      actor.pose(.82)
      assert(actor.coat.seated)
      assert.notDeepEqual(p.array,standing)
      actor.config.pose='idle'
      actor.pose(.82)
      assert.deepEqual(p.array,standing)
    }
  }
  for(const [index,cfg] of configs.entries()){
    await actor.dress(cfg)
    assert.equal(actor.bottom.geometry.index.count,lengths[index])
  }
  for(const [id,hex] of [...eyePalette,['#6d91b7','#6d91b7']]){
    await actor.dress({...c,eyes:id})
    assert.equal(actor.config.eyes,id)
    assert.equal(actor.eyes.material.userData.iris.getHexString(),hex.slice(1))
    assert.equal(eyeTone(id),hex)
  }
  assert.equal(eyeTone('invalid'),eyeTone('brown'))
  assert.equal(eyeTone('#aBcDeF'),'#abcdef')
  assert.deepEqual(presets[i],base)
}

export function checkSeat(a){
  const {height}=a.seat
  assert(height>.082&&height<.24)
  const floor=a.rest.Hips.point.y-height
  const piece=a.seatSkirt?.visible?a.seatSkirt:a.bottom
  let seat=Infinity
  const g=piece.geometry
  for(const i of new Set(g.index.array)){
    if(g.attributes.position.getY(i)>.65)seat=Math.min(seat,piece.getVertexPosition(i,vec).y)
  }
  const {position,shoeCoord}=a.footwear.geometry.attributes
  const soles=[Infinity,Infinity]
  for(let i=0;i<position.count;i+=4){
    if(shoeCoord.getY(i)>45)continue
    const side=i<position.count/2?0:1
    soles[side]=Math.min(soles[side],a.footwear.getVertexPosition(i,vec).y)
  }
  for(const y of [seat,...soles]){
    assert(Math.abs(y-floor)<.003,'ground mismatch '+[a.config.clothes,a.config.build,a.config.waistFit,y-floor].join('/'))
  }
}

export async function checkGroom(actor,i){
  const signatures=new Set()
  const camera=new T.PerspectiveCamera(15,1,.02,30)
  camera.position.set(0,1.5,2)
  camera.updateMatrixWorld()
  for(const [style] of hair[i]){
    const config={...presets[i],hair:style,volume:0}
    await actor.dress(config)
    const {geometry:g,material, userData}=actor.hair
    assert.equal(userData.style,style)
    const u=material.uniforms,paths=u.paths.value.image
    assert(paths.height<=2048&&paths.width<=2048)
    if(style.startsWith('flow_')){
      assert(g.attributes.fibre.count>7000,'insufficient individual strands on '+style)
      assert.equal(actor.root.children.some(m=>m.visible&&m.name.startsWith('hair-')),false)
      const sample=Array.from(paths.data.filter((_,i)=>i%1399===0))
      const signature=JSON.stringify(sample)
      assert(!signatures.has(signature),'duplicate cut '+style)
      signatures.add(signature)
    }
    assert(paths.height%3===0&&paths.width>2&&paths.data.every(Number.isFinite))
    for(const key of ['growth','fibre'])assert(g.attributes[key].array.every(Number.isFinite))
    const old=u.volume.value
    const counts=[]
    for(const height of [110,350,670,1500]){
      actor.hair.onBeforeRender({domElement:{height}},null,camera)
      counts.push(g.instanceCount)
    }
    assert(counts[0]<counts.at(-1))
    assert.equal(counts.at(-1),g.attributes.fibre.count)
    await actor.dress({...config,volume:1})
    assert.equal(actor.hair.geometry,g)
    assert(Math.abs(u.volume.value-old-1)<1e-6)
    assert(Number.isFinite(read.fromBufferAttribute(actor.detailMesh.geometry.attributes.normal,30).length()))
  }
}

export function checkStyles(count){
  assert.equal(shoeStyles.size,count)
  assert.equal(new Set(shoeStyles.values()).size,count)
}
