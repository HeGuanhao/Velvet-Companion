import * as T from 'three'
import assert from 'node:assert/strict'
import {presets} from '../src/looks.js'
import {garments} from '../src/garments.js'
import {bottoms} from '../src/catalog.js'
import {garmentCamera} from '../src/lining.js'
import {poses} from '../src/poses.js'

// Test only garments as occluders. Bake the posed vertices once so the
// ray test is independent of frustum caches left by previous animations.
function baked(mesh){
  const source=mesh.geometry
  const g=new T.BufferGeometry(),point=new T.Vector3(),p=source.attributes.position.clone()
  for(const i of new Set(source.index.array)){
    mesh.getVertexPosition(i,point)
    p.setXYZ(i,point.x,point.y,point.z)
  }
  g.setAttribute('position',p)
  g.setIndex(source.index)
  assert.equal(mesh.material.transparent,false,mesh.name)
  assert(mesh.material.opacity===1&&mesh.material.depthWrite,mesh.name)
  return new T.Mesh(g,new T.MeshBasicMaterial({side:T.DoubleSide}))
}
// The lower-back vertices restored for a short top must stop underneath
// the fitted seated belt. Check the rendered index, including a return
// to the original standing mask after the chair pose.
function checkRearWaist(actor,shell,tag){
  const body=actor.root.getObjectByName('body'),g=body.geometry
  const rim=shell.geometry.attributes.position.getY(0)
  const ray=new T.Raycaster(),p=new T.Vector3(),origin=new T.Vector3()
  let sample=0
  for(const i of new Set(g.index.array)){
    p.fromBufferAttribute(g.attributes.position,i)
    if(Math.abs(p.x)>.218||Math.abs(p.y-rim)>.14||p.z>.015)continue
    body.getVertexPosition(i,p)
    if(p.y>rim-.013||p.y<rim-.141)continue
    origin.set(0,p.y,.024)
    ray.set(origin,p.clone().sub(origin).normalize())
    const surface=ray.intersectObject(shell,false)[0]
    assert(surface&&surface.distance>=p.distanceTo(origin)-.0006,tag+' rear waist '+i)
    sample++
  }
  assert(sample>0,tag+' no overlap at belt')
}

export async function checkCoverage(actor){
  const camera=new T.PerspectiveCamera(19,.86,.02,30)
  const ray=new T.Raycaster(),point=new T.Vector3(),target=new T.Vector3()
  let rays=0
  for(const [id] of bottoms[0].filter(([id])=>garments[id].closed))for(const build of [-1,0,1]){
    const base=presets[0]
    await actor.dress({...base,clothes:[base.clothes[0],id,base.clothes[2]],build,waistFit:-build})
    assert(actor.hemFacing&&actor.seatSkirt.geometry.userData.sealed)
    // Cropped tops expose the waist. A triangle that straddles the rim
    // must survive proxy masks even when its centre is hidden by the skirt.
    const body=actor.root.getObjectByName('body').geometry
    const kept=new Set()
    const band=Math.max(...actor.ring.map(row=>row.body.y))
    for(let j=0;j<body.index.count;j+=3)kept.add(body.index.array.slice(j,j+3).join('/'))
    const standing=body.index,skin=body.attributes.position
    let checked=0
    for(let j=0;j<actor.baseIndex.length;j+=3){
      const tri=Array.from(actor.baseIndex.slice(j,j+3))
      if(tri.some(k=>Math.abs(skin.getX(k))>.235))continue
      const hi=Math.max(...tri.map(k=>skin.getY(k)))
      if(hi<band-.016||hi>band+.009)continue
      assert(kept.has(tri.join('/')),'missing skin above '+id+' waistband')
      checked++
    }
    assert(checked>10)
    for(const pose of poses){
      actor.config.pose=pose.id
      actor.pose(.56)
      actor.root.updateMatrixWorld(true)
      const meshes=(pose.seated?[actor.seatSkirt]:[actor.bottom,actor.pleats,actor.hemFacing].filter(Boolean)).map(baked)
      if(pose.seated)checkRearWaist(actor,meshes[0],id+'/'+build)
      else assert.equal(body.index,standing,'standing skin mask changed')
      const hip=actor.rest.Hips.point.y
      for(let angle=0;angle<360;angle+=15){
        const rad=angle*Math.PI/180
        const foot=new T.Vector3(0,.082,.065)
        const modes=pose.seated?['full','pair','feet','pet']:['full','feet']
        for(const view of modes){
          const feet=view==='feet',mid=feet?foot:new T.Vector3(0,.83,0)
          camera.position.set(0,feet?.44:.83,feet?1.33:5.4)
          camera.lookAt(mid)
          garmentCamera(camera,[actor],view,foot)
          assert(camera.position.y>hip+.035,'low skirt camera '+view)
          point.copy(camera.position).applyAxisAngle(new T.Vector3(0,1,0),rad)
          for(const side of [-1,1]){
            target.set(side*.057,hip-(pose.seated?.009:.121),pose.seated?.188:.021)
            ray.set(point,target.clone().sub(point).normalize())
            ray.far=point.distanceTo(target)
            const hit=ray.intersectObjects(meshes,false)
            assert(hit.length,'uncovered skirt '+[id,build,pose.id,angle,view,side].join('/'))
            rays++
          }
        }
      }
      for(const m of meshes){m.geometry.dispose();m.material.dispose()}
    }
    actor.config.pose='idle'
    actor.pose(.82)
    assert.equal(body.index,standing,'standing skin not restored')
  }
  console.log('Opaque skirt coverage:',rays,'view rays')
}
