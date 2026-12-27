import assert from 'node:assert/strict'
import {PerspectiveCamera,Vector3} from 'three'
import {sliders} from '../src/catalog.js'
import {presets} from '../src/looks.js'
import {previewFace} from '../src/sculptPreview.js'
import {portraitLOD,showPortrait} from '../src/portrait.js'
import {beards,retouch} from '../src/vanity.js'

function levels(a){
  const cam=new PerspectiveCamera(50,1,.01,50)
  a.pose(.48)
  const patch=a.detailMesh,body=a.root.getObjectByName('body')
  // Exercise the same two uniforms used by the skin deformation and
  // corneal reflection. A blink must not leave either eye illuminated.
  const shader={vertexShader:'',fragmentShader:'',uniforms:{}}
  a.eyes.material.onBeforeCompile(shader)
  const lids=shader.uniforms.closedLids.value
  assert.equal(lids,body.material.userData.lids)
  for(const [time,closed] of [[.48,false],[a.male?1.237:3.147,true],[.48,false]]){
    a.pose(time)
    for(const [i,side] of ['Left','Right'].entries()){
      const blink=body.morphTargetInfluences[body.morphTargetDictionary['eyeBlink'+side]]
      assert(Math.abs(lids.getComponent(i)-blink)<.00001)
      assert(closed?blink>.98:blink<.01)
    }
  }
  const point=a.bones.Head.getWorldPosition(new Vector3())
  const measure=width=>{
    cam.position.copy(point)
    cam.position.z+=.154*cam.projectionMatrix.elements[5]*500/width
    cam.updateMatrixWorld(true)
    portraitLOD(a,cam,1000)
    return patch.near
  }
  assert(!measure(55))
  assert(!measure(120))
  assert(measure(190))
  assert(measure(120))
  assert(!measure(90))
  const x=new Vector3(),y=new Vector3()
  for(const near of [false,true]){
    showPortrait(a,near)
    const g=patch.mesh.geometry
    const indices=near?patch.fine[1].originals.map(i=>patch.originals[patch.fine[0].originals[i]]):patch.originals
    const visible=new Set(body.geometry.index.array)
    let shared=0
    indices.forEach((id,i)=>{
      if(!visible.has(id))return
      shared++
      const gap=body.getVertexPosition(id,x).distanceTo(patch.mesh.getVertexPosition(i,y))
      assert(gap<.000001,'crack at neck in '+(near?'close-up':'desktop'))
    })
    assert(shared>8)
    assert(g.attributes.lidShift.array.every(Number.isFinite))
    assert(g.attributes.position.array.every(Number.isFinite))
    assert.equal(patch.mesh.morphTargetInfluences,body.morphTargetInfluences)
  }
  assert(patch.mesh.geometry.index.count>4*patch.geometry.index.count)
}

export async function checkPortrait(a,reference,m){
  const c=structuredClone(presets[m])
  await a.dress(c)
  levels(a)
  assert(a.archStrands.userData.strands>600)
  assert(a.lashes.geometry.index.count>1000)
  if(m){
    for(const [beard] of beards){
      retouch(a,{...c,beard,beardColor:'#795b46',eyebrowColor:'#53372c'})
      assert.equal(a.archStrands.material.color.getHexString(),'53372c')
      assert.equal(!!a.whiskers,beard!=='none')
      if(a.whiskers)assert.equal(a.whiskers.material.color.getHexString(),'795b46')
    }
    retouch(a,c)
  }
  const original=c.hair
  a.showBrows(true)
  assert.notEqual(a.hair.userData.style,original)
  assert.equal(c.hair,original)
  await a.dress(c)
  assert.notEqual(a.hair.userData.style,original)
  a.showBrows(false)
  assert.equal(a.hair.userData.style,original)
  const shirt=a.fabric[0].mesh.geometry
  let worst=0,brow=0,checks=0
  for(const [field,,limit=80] of sliders.flatMap(s=>s[1]))for(const side of [-1,1]){
    c.detail[field]=side*limit/100
    assert(await previewFace(a,field))
    assert.equal(a.fabric[0].mesh.geometry,shirt)
    assert.equal(a.detailMesh.near,false)
    await reference.dress(c)
    assert.deepEqual(a.eyes.geometry.attributes.position.array,reference.eyes.geometry.attributes.position.array)
    const p=a.root.getObjectByName('body').geometry.attributes.position
    const r=reference.root.getObjectByName('body').geometry.attributes.position
    for(const i of reference.detailMesh.originals){
      if(r.getY(i)<reference.eyeY-.112)continue
      worst=Math.max(worst,Math.hypot(p.getX(i)-r.getX(i),p.getY(i)-r.getY(i),p.getZ(i)-r.getZ(i)))
    }
    const live=a.archStrands.geometry.attributes.position.array
    const bound=reference.archStrands.geometry.attributes.position.array
    assert.equal(live.length,bound.length)
    for(let i=0;i<live.length;i++)brow=Math.max(brow,Math.abs(live[i]-bound[i]))
    assert(worst<.00001&&brow<.00001,field+' drift in mm '+worst*1000+' / '+brow*1000)
    c.detail[field]=presets[m].detail[field]??0
    checks++
  }
  const stale=previewFace(a,'jaw')
  await a.dress(c)
  assert.equal(await stale,false,'late preview replaced saved look')
  assert.equal(a.scrubbing,false)
  levels(a)
  console.log(m?'M':'F','slider endpoints',checks,'maximum error (mm)',worst*1000,brow*1000)
}
