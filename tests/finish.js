import assert from 'node:assert/strict'
import * as T from 'three'
import {Actor} from '../src/actors.js'
import {detailedSkin,skinField} from '../src/anatomy.js'
import {topology} from '../src/skinTopology.js'
import {showPortrait} from '../src/portrait.js'
import {finishLevel} from '../src/surfaces.js'
import {presets} from '../src/looks.js'
import {poses} from '../src/poses.js'
import {shoes} from '../src/catalog.js'

function skinCheck(layer){
  const g=layer.geo
  const {skinWeight:w,skinTailWeight:res,skinTailIndex:b,position,normal}=g.attributes
  assert(g.index.count>3*layer.g.index.count)
  assert(position.array.every(Number.isFinite)&&normal.array.every(Number.isFinite))
  assert.equal(res.count,position.count)
  let extended=0
  for(let i=0;i<res.count;i++){
    const j=i*4
    let main=0,tail=0
    for(let k=j;k<j+4;k++){
      main+=w.array[k]
      tail+=res.array[k]
      if(res.array[k])assert(b.array[k]<layer.body.skeleton.bones.length)
    }
    if(tail)extended++
    assert(Math.abs(1-main)<.0005&&tail>=0&&tail<.501)
  }
  assert(extended>6)
  const shader={vertexShader:'#include <skinbase_vertex>'}
  layer.depth.onBeforeCompile(shader)
  assert.match(shader.vertexShader,/skinTailIndex/)
  assert.equal(layer.material.userData,layer.body.material.userData)
}

function jointCheck(){
  // Two UV charts sharing one physical seam, eight equal influences.
  const g=new T.BufferGeometry()
  const ids=new Uint16Array([0,1,2,2,1,3])
  g.setAttribute('position',new T.Float32BufferAttribute(new Float32Array(18),3))
  g.setAttribute('uv',new T.Float32BufferAttribute(new Float32Array(12),2))
  g.setAttribute('skinIndex',new T.Uint16BufferAttribute(Array.from(ids,v=>[4*v,4*v+1,4*v+2,4*v+3]).flat(),4))
  g.setAttribute('skinWeight',new T.Float32BufferAttribute(new Float32Array(24).fill(.25),4))
  const patch=topology(g,[0,1,2,3,4,5],0,null,true,ids)
  assert.equal(patch.edges.length,2)
  assert.equal(patch.geometry.index.count,12)
  const a=patch.geometry.attributes
  for(const {id} of patch.edges){
    const weights=new Map()
    for(const [ids,w,scale] of [[a.skinIndex,a.skinWeight,.5],[a.skinTailIndex,a.skinTailWeight,1]]){
      for(let i=4*id;i<4*id+4;i++)weights.set(ids.array[i],w.array[i]*scale)
    }
    for(let i=4;i<12;i++)assert.equal(weights.get(i),.125)
  }
  patch.geometry.dispose()
  g.dispose()
}

export async function checkSurfaceModels(pkg){
  jointCheck()
  const orig=finishLevel.value
  try{
    for(const gender of [0,1]){
      const actor=new Actor(pkg)
      const config={...presets[gender],clothes:[...(gender?['top_campus','bottom_indigo']:['top_champagne','bottom_satin']),shoes[0][0]]}
      finishLevel.value=2
      await actor.dress(config)
      actor.pose(.37)
      const q=skinField(actor)
      assert(q&&q.k>q.m)
      assert.equal(q.link(0,0),-1)
      assert.equal(q.link(-1,3),-1)
      const layer=detailedSkin(actor)
      assert.equal(layer.g,layer.body.geometry)
      skinCheck(layer)
      showPortrait(actor,true)
      const face=actor.detailMesh
      assert.equal(face.field,q)
      assert(face.mesh.geometry.index.count>face.geometry.index.count)
      assert(face.mesh.geometry.attributes.position.array.every(Number.isFinite))
      actor.pose(.51)
      assert.equal(detailedSkin(actor)?.geo.uuid,layer.geo.uuid)
      actor.scrubbing=true
      assert(!detailedSkin(actor))
      actor.scrubbing=false
      if(!gender){
        const d=actor.pleats.geometry
        assert.equal(d.userData.draft,'gores_satin')
        assert.equal(d.attributes.position.count,8200)
        assert.equal(d.attributes.satinSeam.count,d.attributes.position.count)
        assert(d.attributes.seamDepth.array.some(v=>v>.02))
        assert.equal(actor.hemFacing.geometry.attributes.position.count,201)
        actor.config.pose=poses.find(p=>p.seated).id
        actor.pose(.7)
        const g=actor.seatSkirt.geometry
        assert.equal(g.userData.draft,'gores_satin')
        assert.equal(g.attributes.seamDepth.count,g.attributes.position.count)
        assert.equal(g.attributes.satinSeam.count,g.attributes.position.count)
        assert(g.attributes.position.array.every(Number.isFinite))
      }else{
        const attr=actor.welts.geometry.attributes.facing
        let points=0
        for(let j=0;j<attr.count;j++)if(attr.getY(j)===67)points++
        assert(points>100)
      }
      let freed=0
      for(const part of [layer.material,layer.depth,layer.geo])part.addEventListener('dispose',()=>freed++)
      finishLevel.value=0
      assert(!detailedSkin(actor))
      await actor.dress({...config,pose:presets[gender].pose})
      assert.equal(freed,3)
      assert(!actor.studioBody)
      if(!gender)assert(!actor.pleats.geometry.userData.draft)
      const attr=actor.welts.geometry.attributes.facing
      for(let j=0;j<attr.count;j++)assert(attr.getY(j)<67)
    }
  }finally{finishLevel.value=orig}
  console.log('Fitted skin, paired seam weights, sewn hems, trouser seams and legacy path passed')
}
