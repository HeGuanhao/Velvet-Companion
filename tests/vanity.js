import assert from 'node:assert/strict'
import {Vector3,Quaternion} from 'three'
import {brows,applyMakeup,hairTint,retouch} from '../src/vanity.js'
import {faces,sculptFace} from '../src/faces.js'
import {presets} from '../src/looks.js'

async function checkJaw(actor,c){
  const base=structuredClone(c)
  base.detail.jawLine=0
  await actor.dress(base)
  const detail=actor.detailMesh.geometry
  const {position,normal}=detail.attributes
  const rest=position.clone(),before=normal.clone()
  const a=new Vector3(),b=new Vector3(),n=new Vector3(),m=new Vector3()
  for(const jawLine of [1,-1]){
    await actor.dress({...c,detail:{...c.detail,jawLine}})
    assert.equal(actor.detailMesh.geometry,detail)
    const changes=[0,0]
    for(let i=0;i<rest.count;i++){
      a.fromBufferAttribute(rest,i)
      b.fromBufferAttribute(position,i)
      const shift=a.distanceTo(b)
      if(!shift)continue
      assert(shift<.006,'excessive jaw displacement')
      assert(a.y<actor.eyeY-.042&&a.y>=actor.eyeY-.121,'jaw affected eyes or neck')
      n.fromBufferAttribute(normal,i)
      m.fromBufferAttribute(before,i)
      assert(Math.abs(n.length()-1)<1e-5&&m.dot(n)>.72,'invalid jaw normal')
      if(shift>.0005)changes[+(a.x>0)]++
    }
    assert(changes.every(n=>n>20),'no visible change on one side of the jaw')
  }
  await actor.dress(base)
  assert(position.array.every((v,i)=>v===rest.array[i]),'jaw deformation accumulated')
}

export async function checkVanity(actor,gender){
  const c=structuredClone(presets[gender])
  const down=new Vector3(0,-1,0),world=new Quaternion(),point=new Vector3()
  const get=id=>actor.root.getObjectByName(id)
  await actor.dress(c)
  const fit=()=>actor.hair.material.uniforms.headFit.value.clone()
  const neutral=fit()
  await actor.dress({...c,detail:{...c.detail,headWidth:.45,headHeight:.42,foreheadHeight:.45}})
  assert(fit().x>neutral.x+.055&&fit().y>neutral.y+.07)
  await actor.dress(c)
  assert(fit().distanceTo(neutral)<.00001,'reset must clear previously edited morphs')
  const baseline=actor.detailMesh.geometry.attributes.position.array.slice()
  for(const [n,{name}] of faces[gender].entries()){
    const look=structuredClone(c)
    sculptFace(look,n)
    await actor.dress(look)
    const p=actor.detailMesh.geometry.attributes.position.array
    assert(p.every(Number.isFinite),name)
    assert.equal(p.some((v,i)=>Math.abs(v-baseline[i])>.0007),n!==0,name+' face displacement')
    actor.reaction={id:'wink',at:0,seconds:1.55}
    actor.pose(.52)
    assert(actor.detailMesh.mesh.morphTargetInfluences.every(Number.isFinite),name+' wink')
    actor.reaction=null
  }
  await checkJaw(actor,c)
  const sampled={}
  for(const earStyle of ['signature','stud','drop']){
    for(const angle of [-1,1]){
      const detail={...c.detail,earAngle:angle,earSize:angle,earLobe:angle*.65}
      await actor.dress({...c,earStyle,detail,earrings:true})
      const body=get('body')
      // Enlarged lobes are still part of the head, even at shoulder level.
      // The two edge points must not be pulled down by a garment fit.
      const pos=body.geometry.attributes.position
      for(const [edge,adjacent] of [[12340,12027],[12329,12019]]){
        const delta=pos.getY(actor.vertexIds.indexOf(edge))-pos.getY(actor.vertexIds.indexOf(adjacent))
        assert(Math.abs(delta)<.007,'lobe pulled by the shoulder fit')
      }
      for(const pose of ['idle','sit']){
        actor.config.pose=pose
        actor.pose(.63)
        const origin=new Vector3(0,actor.eyeY,actor.eyes.geometry.boundingBox.max.z)
        for(const {pivot,hanging,setting,sign,upper,vertex} of actor.jewelry.mounts){
          const p=point.fromBufferAttribute(body.geometry.attributes.position,vertex)
          p.sub(origin).multiplyScalar(1000)
          assert(p.x*sign>57)
          assert(Math.abs(p.distanceTo(pivot.position)-(upper?.46:.91))<.005,'ear mount')
          if(hanging){
            setting.getWorldQuaternion(world)
            assert(point.copy(down).applyQuaternion(world).dot(down)>.9998,'pendant tilted')
          }
          if(!upper&&sign===1)sampled[angle]=pivot.position.clone()
        }
      }
    }
  }
  assert(sampled[-1].distanceTo(sampled[1])>5)
  for(const [eyebrows] of brows){
    await actor.dress({...c,eyebrows})
    const m=get('eyebrows-'+eyebrows)
    assert(m?.visible,eyebrows)
    const look={...c,eyebrowColor:'#814648',eyebrowDensity:.38,hairMix:.6,hairMode:2}
    applyMakeup(look,2)
    retouch(actor,look)
    assert.equal(m.material.opacity,.38)
    assert.equal(m.material.color.getHexString(),'814648')
    const skin=get('body').material.userData
    assert.equal(skin.lip.w,look.lipAmount)
    assert.equal(skin.blush.w,look.blushAmount)
    assert.equal(skin.shadow.w,look.shadowAmount)
    assert.equal(skin.lowerShadow.w,.21)
    const upper=skin.shadow.clone(),lower=skin.lowerShadow.clone()
    retouch(actor,{...look,lowerShadowAmount:.85,lowerShadowColor:'#713054'})
    assert(skin.shadow.equals(upper))
    assert.equal(skin.lowerShadow.w,.85)
    assert.notEqual(skin.lowerShadow.y,lower.y)
    retouch(actor,{...look,shadowAmount:0})
    assert.equal(skin.shadow.w,0)
    assert(skin.lowerShadow.equals(lower))
    assert.equal(actor.hair.material.uniforms.blend.value,.6)
    assert.equal(actor.hair.material.uniforms.mixMode.value,2)
    applyMakeup(look,0)
    retouch(actor,look)
    assert.equal(skin.shadow.w+skin.lowerShadow.w+skin.blush.w+skin.lip.w,0)
    const placement=skin.placement
    retouch(actor,{...look,blushStyle:'sun',shadowStyle:'halo',lowerShadowStyle:'wide',lowerShadowSpread:.84})
    assert.equal(skin.placement,placement)
    assert.deepEqual(placement.toArray(),[1,3,1,.84])
    retouch(actor,look)
  }
  for(const mode of [0,1,2]){
    const plain=hairTint({...c,hairMode:mode,hairMix:0})
    assert(plain.combined.equals(plain.a))
    const accent=hairTint({...c,hairMode:mode,hairMix:1})
    assert(accent.combined.getHex()===accent.b.getHex())
  }
}
