import {clutch,crossbody} from '../src/accessories.js'
import assert from 'node:assert/strict'
import {Vector3} from 'three'
import {handSamples} from '../src/contacts.js'
import {Surface} from '../src/surface.js'
import {presets} from '../src/looks.js'
import {selectGarment,matchGarment} from '../src/dyes.js'
import {fittingTimes,startFitting,jointAt} from '../src/fitting.js'
import {uniform} from '../src/work.js'
import {workTurn} from '../src/workMotion.js'

const v=()=>new Vector3()
const finite=p=>Number.isFinite(p.x+p.y+p.z)&&p.length()<2.25
function posed(a,time){
  a.pose(time)
  a.root.updateMatrixWorld(true)
  for(const k of ['Head','LeftHand','RightHand','LeftFoot','RightFoot'])assert(finite(jointAt(a,k)),k)
  for(const item of Object.values(a.worn)){
    assert(finite(item.getWorldPosition(v())),item.name)
    assert(Math.abs(item.quaternion.length()-1)<.0001,item.name)
  }
}

function touchEarring(a,seated){
  const side=seated?'Left':'Right'
  const anchor=a.jewelry.mounts.find(q=>!q.upper&&q.sign===(seated?1:-1))
  const lobe=a.root.worldToLocal(anchor.pivot.getWorldPosition(v()))
  const tip=jointAt(a,side+'HandIndex3')
  tip.addScaledVector(tip.clone().sub(jointAt(a,side+'HandIndex2')).normalize(),a.male?.017:.015)
  assert(tip.distanceTo(lobe)<.026,'Index too far from earring '+tip.distanceTo(lobe))
}

// Measure real sections on the free-hanging cloth, independent of the
// number of triangles chosen for the facing and pockets.
function checkHem(a,long){
  const g=a.tails.mesh.geometry,{position:p,uv}=g.attributes
  const width=[[-10,10],[-10,10]]
  for(let i=0;i<p.count;i++){
    const point=v().fromBufferAttribute(p,i)
    assert(finite(point))
    const drop=uv.getY(i)
    const slice=drop>(long?.79:.28)?1:drop>.16&&drop<.239?0:-1
    if(slice<0)continue
    const row=width[slice]
    row[0]=Math.max(row[0],point.x)
    row[1]=Math.min(row[1],point.x)
  }
  const [hip,hem]=width.map(([x,y])=>x-y)
  assert(hip>.29&&hem>.29&&hem<=hip+.012,'Coat flares at the hem '+[hip,hem])
}

// Compare the two moving lapel ends with the top edge of the skirt in
// actor-local coordinates. Only the overlap inside the seam is intentional.
function checkFacing(a){
  const {position,uv}=a.tails.mesh.geometry.attributes
  assert.deepEqual(a.coatJoins.map(q=>q.side).sort(),[-1,1])
  const edge=v()
  for(const {index} of a.coatJoins){
    const end=a.edging.getVertexPosition(index,v())
    let gap=Infinity
    for(let i=0;i<position.count;i++){
      if(uv.getY(i)===0)gap=Math.min(gap,edge.fromBufferAttribute(position,i).distanceTo(end))
    }
    assert(gap<.006,'Coat facing detached at the waist '+gap)
  }
}

async function checkProps(a,gender,build){
  const c=structuredClone(presets[gender])
  Object.assign(c,{build,waistFit:build,eyewear:'surf',watch:'classic',earrings:true})
  c.detail.earSize=build
  c.detail.earAngle=-build
  selectGarment(c,0,gender?'top_palm':'top_duster')
  matchGarment(c)
  await a.dress(c)
  assert(a.worn.watch&&a.worn.eyewear)
  for(const pose of ['idle','sit']){
    c.pose=pose
    const seated=pose==='sit'
    for(const [kind,duration] of Object.entries(fittingTimes)){
      if(kind==='handbag')continue
      startFitting(a,kind,0)
      for(const t of [.14,.51,.81,1.01]){
        posed(a,t*duration)
        assert.equal(a.fitting?.kind,t>1?undefined:kind)
        if(kind==='earrings'&&t===.51)touchEarring(a,seated)
        const wrist=jointAt(a,'RightHand')
        assert(a.worn.watch.position.distanceTo(wrist)<.064,'Detached watch')
      }
    }
  }
  for(const [handbag,eyewear,base] of [
    ['ivory','obsidian',.241],['baguette','browline',.218],['folio','glint',.126],['courier','vesper',null],
    ['crescent','noir',null],['onyxbag','feline',.244],['lockbox','alloy',.123],['crescent','sliver',null]
  ]){
    Object.assign(c,{handbag,eyewear})
    Object.assign(c.detail,{noseBridge:build*.7,noseDepth:-build*.76})
    await a.dress(c)
    const specs=a.worn.eyewear.children[0]
    assert.equal(specs.name,eyewear)
    assert(specs.material.every(Boolean))
    assert(specs.geometry.attributes.position.array.every(Number.isFinite))
    for(const pose of ['idle','sit']){
      a.config.pose=pose
      startFitting(a,'handbag',0)
      posed(a,fittingTimes.handbag*.51)
      const bag=a.worn.handbag,handle=bag.position
      assert.equal(bag.children[0].name,handbag)
      assert(bag.children[0].material.every(Boolean))
      if(crossbody(handbag)){
        checkSling(bag)
        posed(a,fittingTimes.handbag*1.13)
        checkSling(bag)
        if(pose==='idle')checkArmClearance(a)
      }else if(pose==='sit'){
        const height=handle.y-jointAt(a,'Hips').y+a.seat.height
        assert(Math.abs(height-base)<.002,'Handbag not on the floor')
        const finger=jointAt(a,'LeftHandMiddle3')
        assert(finger.distanceTo(handle)<.046,'Fingers missed '+handbag)
      }else{
        assert(jointAt(a,'LeftHandMiddle1').distanceTo(handle)<.047,'Loose grip')
        if(clutch(handbag)){
          checkClutch(a)
          posed(a,fittingTimes.handbag*1.13)
          checkClutch(a)
        }
      }
    }
  }
}

// Test both faces of the rigid bag in its own millimetre coordinates.
// A handle-only wrist check cannot detect curled fingers inside a flap.
function checkClutch(a){
  const bag=a.worn.handbag,inv=bag.matrix.clone().invert()
  const body=a.root.getObjectByName('body'),q=v()
  const {skinIndex,skinWeight}=body.geometry.attributes
  const patch=sign=>new Surface(new Vector3(0,-51,0),new Vector3(0,0,sign),165,331)
    .add(bag.children[0],()=>true,false)
  const front=patch(1),back=patch(-1),gaps=new Map()
  for(const [i] of handSamples(a,'LeftHand')){
    let k=i*4
    for(let j=k+1;j<i*4+4;j++)if(skinWeight.array[j]>skinWeight.array[k])k=j
    const name=a.avatar.bones[skinIndex.array[k]].name
    const digit=/LeftHand(Thumb|Index|Middle|Ring|Pinky)/.exec(name)?.[1]
    body.getVertexPosition(i,q).applyMatrix4(inv)
    const d=(digit==='Thumb'?back:front).gap(q)
    assert(d>=0,'Hand crossed clutch surface '+name)
    if(digit)gaps.set(digit,Math.min(gaps.get(digit)??Infinity,d))
  }
  assert.equal(gaps.size,5)
  for(const [name,gap] of gaps)assert(gap<2,'Clutch grip lost '+name)
}

// A crop top exposes the entire returning strap. Test it without the
// overcoat that previously hid an intersection with the left forearm.
function checkArmClearance(a){
  const bag=a.worn.handbag
  const p=bag.getObjectByName('shoulder-strap').geometry.attributes.position
  const elbow=jointAt(a,'LeftForeArm')
  for(let i=p.count-20;i<p.count;i+=2){
    const centre=v().fromBufferAttribute(p,i).lerp(v().fromBufferAttribute(p,i+1),.5)
    assert(centre.applyMatrix4(bag.matrix).distanceTo(elbow)>(a.male?.055:.047),'Strap crossed elbow')
  }
}
async function checkSlingFit(a,gender,build,handbag){
  const c={...structuredClone(presets[gender]),handbag,build,waistFit:-build}
  selectGarment(c,0,gender?'top_shirt':'top_crop')
  matchGarment(c)
  await a.dress(c)
  c.pose='idle'
  posed(a,.52)
  checkArmClearance(a)
  c.pose='hip'
  posed(a,.52)
  const bag=a.worn.handbag,body=a.root.getObjectByName('body')
  const inv=bag.matrix.clone().invert(),point=v()
  let overlap=0
  for(const [i] of handSamples(a,'LeftHand')){
    body.getVertexPosition(i,point).applyMatrix4(inv)
    if(Math.abs(point.x)>99||Math.abs(point.y)>65)continue
    assert(point.z< -26,'Hand passed through bag')
    overlap++
  }
  assert(overlap>0,'Expected a hand supporting the rear of the case')
}

function checkSling(bag){
  const strap=bag.getObjectByName('shoulder-strap')
  const p=strap.geometry.attributes.position
  for(const [i,x] of [[0,-86],[p.count-2,86]]){
    const ring=v().fromBufferAttribute(p,i).lerp(v().fromBufferAttribute(p,i+1),.5)
    assert(ring.distanceTo(new Vector3(x,78,-7))<.02,'Detached buckle')
  }
  let previous
  for(let i=0;i<p.count;i+=2){
    const right=v().fromBufferAttribute(p,i).sub(v().fromBufferAttribute(p,i+1))
    if(bag.children[0].name==='crescent')assert(Math.abs(right.length()-10.6)<.04,'Crescent leather strap width')
    else assert(right.length()>13.9&&right.length()<22.1,'Bad strap width')
    if(previous)assert(right.dot(previous)>0,'Strap twisted')
    previous=right
  }
}

// Compare the posed torso and cloth at the actual seated waist, including
// the oblique view into the gap between the lifted leg and shirt.
async function checkWaist(a){
  const shapes=[[-1,-1,.76],[0,0,.76],[1,1,1],[1,-1,0],[-.42,-.8,.76]]
  for(const [build,waistFit,taper] of shapes)for(const bottom of ['bottom_wash','bottom_cargo','bottom_bermuda','bottom_tailored']){
    const c=structuredClone(presets[1])
    Object.assign(c,{build,waistFit,taper,pose:'sit'})
    selectGarment(c,0,'top_harbor')
    selectGarment(c,1,bottom)
    await a.dress(c)
    posed(a,.6)
    for(const [,x,y,z,dx,dy,dz] of a.contactFit.active.topRows)
      assert(Math.hypot(dx-x,dy-y,dz-z)<.008,'Excessive tank displacement '+[bottom,build,waistFit])
    const hip=a.rest.Hips.point
    const centre=hip.clone().add(new Vector3(0,.056,0))
    const inBelt=p=>p.y>hip.y-.15&&p.y<hip.y+.273&&Math.abs(p.x)<.22
    for(const yaw of [-1.14,0,.64,1.84,2.78]){
      const n=new Vector3(Math.sin(yaw),.05,Math.cos(yaw))
      const skin=new Surface(centre,n,.525,120).add(a.root.getObjectByName('body'),inBelt)
      const cloth=new Surface(centre,n,.525,120)
      for(const m of [a.fabric[0].mesh,a.bottom,a.waistFacing,a.welts,a.edging])
        if(m)cloth.add(m,()=>true)
      let samples=0
      for(let y=40;y<73;y++)for(let x=17;x<102;x++){
        const i=y*120+x,d=skin.depth[i]
        if(d>.011&&d<.219){
          samples++
          assert(d-cloth.depth[i]<=.0006,'Exposed waist '+[bottom,build,yaw,x,y])
        }
      }
      assert(samples>50,'Missing waist samples')
    }
  }
}

export async function checkFittings(a){
  await checkWaist(a)
  for(const gender of [0,1]){
    for(const build of [-1,0,1]){
      await checkProps(a,gender,build)
      for(const bag of ['courier','crescent'])await checkSlingFit(a,gender,build,bag)
    }
    for(const [role,cycle] of [['coffee',8.2],['photo',12.4],['show',10.4]]){
      await a.dress(uniform(presets[gender],role))
      assert.equal(a.fitting,null)
      a.onDuty=true
      assert.equal(!!a.worn.cup,role==='coffee')
      assert.equal(!!a.worn.watch,role==='photo')
      assert.equal(!!a.worn.eyewear,role==='show')
      let prev
      for(let j=0;j<=36;j++){
        const time=cycle*j/36
        posed(a,time)
        assert(Number.isFinite(workTurn(a,time)))
        if(a.worn.cup){
          const q=a.worn.cup.position
          if(prev)assert(prev.distanceTo(q)<.148,'Discontinuous tray motion '+[gender,j,prev.distanceTo(q)])
          prev=q.clone()
        }
        if(role==='show'){
          const shoe=a.footwear,p=v()
          let floor=Infinity
          for(let i=0;i<shoe.geometry.attributes.position.count;i+=13)
            floor=Math.min(floor,shoe.getVertexPosition(i,p).y)
          assert(Math.abs(floor-a.floor)<.008,'Runway lost support')
        }
      }
      const c={...presets[gender],handbag:'courier',eyewear:'glint',watch:'classic'}
      await a.dress(uniform(c,role,'own'))
      assert.equal(!!a.worn.cup,role==='coffee')
      assert.equal(a.worn.eyewear.children[0].name,'glint')
      assert.deepEqual(a.config.clothes,c.clothes)
      for(let j=0;j<=6;j++){
        posed(a,cycle*j/6)
        checkSling(a.worn.handbag)
      }
      a.onDuty=false
    }
    await a.dress(structuredClone(presets[gender]))
    assert.deepEqual(Object.keys(a.worn),[])
    assert(!a.tails)
  }
  for(const top of ['top_scout','top_duster'])for(const build of [-1,0,1]){
    const c=structuredClone(presets[0])
    Object.assign(c,{build,waistFit:build})
    selectGarment(c,0,top)
    matchGarment(c)
    await a.dress(c)
    for(const pose of ['idle','sit','idle']){
      a.config.pose=pose
      posed(a,.63)
      if(top==='top_duster')checkFacing(a)
      else assert.deepEqual(a.coatJoins,[])
      if(pose!=='sit')checkHem(a,top==='top_duster')
      else{
        const p=a.tails.mesh.geometry.attributes.position
        const floor=jointAt(a,'Hips').y-a.seat.height
        for(let i=0;i<p.count;i++)assert(p.getY(i)>=floor-.003,'Coat below the floor')
      }
    }
  }
}
