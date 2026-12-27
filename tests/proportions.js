import assert from 'node:assert/strict'
import {presets} from '../src/looks.js'
import {bottoms} from '../src/catalog.js'
import {garments} from '../src/garments.js'

// Measure actual cross-sections, including skin hidden by an outfit.
// Sampling relative to each skeleton works for either character.
function depth(mesh,height,leg){
  const p=mesh.geometry.attributes.position
  let low=Infinity,high=-Infinity
  for(let i=0;i<p.count;i++){
    if(Math.abs(p.getY(i)-height)>.032)continue
    const x=p.getX(i)
    if(leg?x<=0||x>.27:Math.abs(x)>.166)continue
    low=Math.min(low,p.getZ(i))
    high=Math.max(high,p.getZ(i))
  }
  assert(high>low,mesh.name+' missing section at '+height)
  return high-low
}

function sample(a){
  const h=a.rest.Hips.point.y,knee=a.rest.LeftLeg.point.y
  const chest=h+(a.rest.Neck.point.y-h)*.585
  const thigh=knee+(a.rest.LeftUpLeg.point.y-knee)*.55
  const calf=knee+(a.rest.LeftFoot.point.y-knee)*.32
  const skin=a.root.getObjectByName('body')
  return [depth(skin,chest),depth(skin,thigh,true),depth(skin,calf,true),
    depth(a.fabric[0].mesh,chest),depth(a.bottom,thigh,true),depth(a.bottom,calf,true)]
}

export async function checkProportions(a){
  for(const gender of [0,1]){
    const base=presets[gender]
    await a.dress(structuredClone(base))
    const neutral=sample(a)
    for(const [part,key] of ['chestFit','thighFit','calfFit'].entries()){
      for(const sign of [-1,1]){
        await a.dress({...structuredClone(base),[key]:sign})
        const change=sample(a).map((n,k)=>(n-neutral[k])*sign)
        assert(change[part]>.006,key+' did not resize skin '+change)
        assert(change[part+3]>.004,key+' did not resize garment '+change)
        if(part>0){
          const other=3-part
          assert(Math.abs(change[other])<.0003&&Math.abs(change[other+3])<.0003,
            key+' changed the other segment '+change)
        }
      }
    }
    await a.dress(structuredClone(base))
    assert.deepEqual(sample(a),neutral,'proportions accumulated after reset')
    // Exercise the same fit with exposed calves, tailoring, skirts and
    // boots. Check the active seated mesh rather than the hidden skirt.
    for(const [bottom] of bottoms[gender])for(const sign of [-1,1]){
      const top=gender?'top_suit':'top_tee'
      const config={...structuredClone(base),clothes:[top,bottom,base.clothes[2]],
        build:.58*sign,waistFit:-.72*sign,chestFit:sign,thighFit:sign,calfFit:-sign}
      await a.dress(config)
      const skin=a.root.getObjectByName('body')
      if(!gender&&garments[bottom].paired){
        // Covered waist triangles must stay masked when the top is tucked.
        const band=Math.max(...a.ring.map(q=>q.body.y))-.030
        const p=skin.geometry.attributes.position,index=skin.geometry.index.array
        for(let i=0;i<index.length;i+=3){
          const x=index[i],y=index[i+1],z=index[i+2]
          if(Math.max(Math.abs(p.getX(x)),Math.abs(p.getX(y)),Math.abs(p.getX(z)))>=.268)continue
          const hi=Math.max(p.getY(x),p.getY(y),p.getY(z))
          assert(hi<=band-.006||hi>=band+.055,'exposed waistband '+bottom)
        }
      }
      for(const pose of ['idle','sit','hip']){
        a.config.pose=pose
        a.pose(.8)
        const lower=pose==='sit'&&garments[bottom].closed?a.seatSkirt:a.bottom
        assert(lower.visible&&lower.geometry.attributes.position.array.every(Number.isFinite),bottom+' '+pose)
        assert(skin.geometry.attributes.position.array.every(Number.isFinite))
      }
    }
  }
  console.log('Body and wardrobe checks passed')
}
