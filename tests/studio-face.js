import assert from 'node:assert/strict'
import {PerspectiveCamera,Vector3} from 'three'
import {sliders} from '../src/catalog.js'
import {presets} from '../src/looks.js'
import {faces,sculptFace} from '../src/faces.js'
import {previewFace} from '../src/sculptPreview.js'
import {portraitLOD,showPortrait} from '../src/portrait.js'
import {beards,retouch} from '../src/vanity.js'

function checkLowerLashes(a){
  // The centre of every root must stay on its original eyelid triangle
  // after editing the face, including a change made with the slider held.
  const asset=a.atelier.get('lash_M')
  const {steps,count,stride}=asset.header
  const fibres=asset.array(Float32Array,0,count*stride)
  const skin=a.root.getObjectByName('body').geometry.attributes.position
  const pos=a.lashes.geometry.attributes.position
  const left=new Vector3(),right=new Vector3(),root=new Vector3()
  const lengths=[[],[]]
  assert.equal(pos.count,2*steps*count)
  for(let i=0;i<count;i++){
    const k=i*stride
    if(fibres[k+9]!==1)continue
    root.set(0,0,0)
    for(let j=0;j<3;j++)root.addScaledVector(left.fromBufferAttribute(skin,fibres[k+j]),fibres[k+3+j])
    const at=i*2*steps
    left.fromBufferAttribute(pos,at).lerp(right.fromBufferAttribute(pos,at+1),.5)
    assert(left.distanceTo(root)<.00004,'lower lash detached from lid')
    const dy=fibres[k+stride-2]
    assert(dy<0&&fibres[k+stride-1]>0,'lower lash direction')
    lengths[+(root.x>0)].push(-dy)
  }
  for(const side of lengths){
    assert(side.length>24&&Math.max(...side)>2*Math.min(...side),'missing lower lash fans')
  }
}

function checkEyeRelief(a){
  const surface=a.atelier.get('relief_M')
  const {size,scale,offset:[ox,oy]}=surface.header
  const sample=(x,y)=>surface.bytes.getUint8(4*(Math.floor((1058.4+x-ox)*scale)+size*Math.floor((y-oy)*scale)))
  for(const side of [-1,1]){
    for(let u=58;u<=80;u+=2){
      const x=u*side,t=(u-69)/22
      // The red channel encodes displacement with zero at 128. There is
      // just one upper fold and a convex lower roll fading to the cheek.
      const crease=1699+8*t*t-2.5*t,roll=1733-8.6*t*t-1.04*t
      assert(sample(x,crease)<116&&sample(x,crease+3)>143,'flattened upper crease')
      assert(sample(x,roll)>153,'missing lower lid volume')
      for(let k=1;k<13;k++)assert(sample(x,roll+k)>=126,'trench below lower lid')
    }
  }
}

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

// Intersect the rendered mesh in millimetres, ignoring the ears and neck.
// Counting the nearest vertices alone is biased by uneven loop spacing.
function portraitSections(a){
  const {attributes:{position:p},index}=a.detailMesh.mesh.geometry
  const front=a.eyes.geometry.boundingBox.max.z
  const x=i=>p.getX(i)*1000,y=i=>(a.eyeY-p.getY(i))*1000,z=i=>(p.getZ(i)-front)*1000
  function width(height){
    let left=0,right=0
    for(let i=0;i<index.count;i+=3)for(let j=0;j<3;j++){
      const k=index.getX(i+j),l=index.getX(i+(j+1)%3)
      const u=y(k),v=y(l)
      if(u>=height||v<height)continue
      const t=(height-u)/(v-u)
      if(z(k)+(z(l)-z(k))*t < -69)continue
      const q=x(k)+(x(l)-x(k))*t
      left=Math.min(left,q)
      right=Math.max(right,q)
    }
    return right-left
  }
  function profile(lo,hi){
    let depth=-Infinity
    for(let i=0;i<p.count;i++)if(Math.abs(x(i))<7&&y(i)>=lo&&y(i)<hi)
      depth=Math.max(depth,z(i))
    return depth
  }
  return {cheeks:width(26),jaw:width(68),lower:width(81),
    nose:profile(22,45),lip:profile(51,74),chin:profile(83,111)}
}

async function checkProfiles(a,m){
  const look=structuredClone(presets[m])
  for(let style=0;style<faces[m].length;style++){
    sculptFace(look,style)
    await a.dress(look)
    for(const near of [false,true]){
      showPortrait(a,near)
      const {cheeks,jaw,lower,nose,lip,chin}=portraitSections(a)
      const name=faces[m][style].name+(near?' portrait':' desktop')
      // These bounds describe this cast, not anatomical rules for a
      // player's custom sculpt. A wide square jaw or pinched chin should
      // be caught even when the mesh remains closed and finite.
      assert(cheeks>125&&cheeks<155&&cheeks>jaw&&jaw>lower,name+' section order')
      const taper=jaw/cheeks
      assert(m?taper>.74&&taper<.856:taper>.704&&taper<.813,name+' taper '+taper)
      assert(lower/jaw>(m?.84:.775)&&lower/jaw<.97,name+' lower cheek transition')
      assert(nose-lip>4&&nose-lip<16,name+' nose and lip depth')
      assert(lip-chin>.3&&lip-chin<8,name+' lip and chin depth')
    }
  }
}

export async function checkPortrait(a,reference,m){
  await checkProfiles(a,m)
  const c=structuredClone(presets[m])
  await a.dress(c)
  levels(a)
  assert(a.archStrands.userData.strands>600)
  assert(a.lashes.geometry.index.count>1000)
  if(m){
    checkEyeRelief(a)
    checkLowerLashes(a)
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
    if(m&&field.startsWith('eye'))checkLowerLashes(a)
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
