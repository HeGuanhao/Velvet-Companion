import test from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {NoColorSpace,RepeatWrapping} from 'three'
import {loadStudioPack} from '../src/library.js'
import {bindClothSurface,finishLevel,installSurfaces,tailored,tile} from '../src/surfaces.js'
import {portraitFinish} from '../src/portraitFinish.js'
import {inspectFinish,loomNames,solvedPatterns} from '../tools/blender/inspectFinish.mjs'
import {garments} from '../src/garments.js'
import {tops,bottoms} from '../src/catalog.js'

const bank=await loadStudioPack(name=>readFile(new URL('../public/'+name,import.meta.url)))

test('Cycles transport, seam occlusion, panels and cloth records survive VLT packing',()=>{
  inspectFinish(bank)
  for(const [id] of [...tops.flat(),...bottoms.flat()]){
    const shape=bank.get('shape_'+id),c=bank.get('contact_'+id)
    assert.equal(c.header.count,shape.header.count,id)
    assert.equal(c.bytes.byteLength,shape.header.count,id)
  }
  assert.equal(bank.get('layers_campus').header.parts.length,13)
  for(const [id] of [...bank].filter(([name])=>name.startsWith('drape_'))){
    assert.ok(solvedPatterns.includes(id.slice(6)))
  }
})
test('a missing installed swatch is rejected; an old preview can still render its original shader',()=>{
  const incomplete=new Map(bank)
  incomplete.delete('surface_merino')
  assert.throws(()=>inspectFinish(incomplete),/surface_merino/)
  installSurfaces(new Map())
  const s={uniforms:{},vertexShader:'',fragmentShader:'void main() {}'}
  bindClothSurface(s,garments.top_campus,'wool')
  assert.match(s.fragmentShader,/const float finishLevel=0/)
  assert.ok(!tailored(garments.top_campus))
  const skin={fragmentShader:'void main() {}'}
  portraitFinish(skin,undefined)
  assert.match(skin.fragmentShader,/const float finishLevel=0/)
})
test('linear channels are retained on the GPU with independent roughness and repeat tiling',()=>{
  installSurfaces(bank)
  try{
    for(const name of [...loomNames,'merino','welt']){
      const entry=bank.get('surface_'+name),tex=tile(name).texture
      assert.equal(tex.colorSpace,NoColorSpace)
      assert.equal(tex.image.width,entry.header.size)
      assert.equal(tex.image.data.buffer,entry.bytes.buffer)
      assert.equal(tex.image.data.byteOffset,entry.bytes.byteOffset)
      assert.ok(tex.generateMipmaps)
      assert.equal(tex.wrapS,RepeatWrapping)
      assert.equal(tex.wrapT,RepeatWrapping)
      assert.equal(tile(name).texture,tex)
    }
    let released=0
    tile('merino').texture.addEventListener('dispose',()=>released++)
    installSurfaces(bank)
    assert.equal(released,0)
    for(const level of [0,1,2,1,0,2]){
      finishLevel.value=level
      assert.equal(tailored(garments.top_campus),level===2)
      assert.equal(tailored(garments.top_petal),false)
    }
    installSurfaces(null)
    assert.equal(released,1)
  }finally{finishLevel.value=2;installSurfaces(null)}
})
