import assert from 'node:assert/strict'
import * as T from 'three'
import {hair,eyePalette,eyeTone,tops,bottoms} from '../src/catalog.js'
import {presets} from '../src/looks.js'
import {garments} from '../src/garments.js'
import {combSampler} from '../src/strandPath.js'
import {styleView,aimAtHair} from '../src/hairView.js'
import {checkStudioHairline} from './studio-grooms.js'
import {checkEarContours} from './ears.js'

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
  const expressions=['mouthSmile','mouthDimple','eyeBlinkLeft','eyeBlinkRight','eyeSquintLeft','eyeSquintRight',
    'browInnerUpLeft','browInnerUpRight','browOuterUpLeft','browOuterUpRight']
  assert.equal(geometry.morphAttributes.position.length,expressions.length)
  for(const key of expressions){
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
  const cut=garments[bottom]
  assert.equal(shoeMesh.userData.last,shoe)
  if(cut.paired||cut.aboveKnee){
    assert(actor.stocking.visible&&!sock.material.visible,'exposed calf requires a fitted stocking')
    const p=actor.stocking.geometry.attributes.position
    for(let i=0;i<p.count;i+=7){
      const ankle=actor.rest[i<p.count/2?'RightFoot':'LeftFoot'].point
      const r=Math.hypot(p.getX(i)-ankle.x,p.getZ(i)-ankle.z)
      assert(r>.008&&r<.114,'stocking section out of range '+r)
    }
  }else assert(!actor.stocking?.visible&&sock.material.visible)
  if(cut.finish==='runner'||cut.cut==='stretch'){
    const rim=actor.waistPath
    assert(rim?.length>=18,'missing elastic waistband')
    const {facing}=actor.welts.geometry.attributes
    assert(facing.array.some((n,i)=>i%4===1&&n===16),'missing bound waist')
  }
  if(cut.aboveKnee){
    const g=actor.bottom.geometry,p=g.attributes.position
    assert(g.userData.cutEdges?.length>48,'missing folded hem')
    const counts=[0,0]
    for(const i of new Set(g.userData.cutEdges)){
      const x=p.getX(i)
      const knee=actor.rest[x>0?'LeftLeg':'RightLeg'].point.y
      assert(Math.abs(p.getY(i)-knee-cut.aboveKnee*.001)<.016,'uneven cut')
      counts[+(x>0)]++
    }
    assert(counts.every(n=>n>=16),'unfinished leg opening')
    const {facing}=actor.welts.geometry.attributes
    assert(facing.array.some((value,i)=>i%4===1&&value===13),'missing inner facing')
  }
  if(cut.paired||cut.aboveKnee){
    // A height mask on the source shoe used to leave a gap at the back.
    const {index,attributes}=body.geometry,p=attributes.position
    const covered=new Set(index.array)
    const upper=cut.aboveKnee?actor.rest.LeftLeg.point.y+.02:.27
    for(const id of actor.baseIndex){
      const y=p.getY(id)
      if(y>.193&&y<upper&&Math.abs(p.getX(id))<.251)assert(covered.has(id),'missing leg vertex '+id)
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

// Spot large folds that invert the front panel at the armhole. Deliberate
// pleats can turn away from the camera, so bound their area, not their count.
function checkArmholes(actor,top){
  const mesh=actor.fabric[0].mesh,g=mesh.geometry
  const ix=g.index.array,p=g.attributes.position,arm=actor.rest.LeftArm.point
  const [a,b,c,point,normal]=Array.from({length:5},()=>new T.Vector3())
  let reversed=0
  for(let i=0;i<ix.length;i+=3){
    const l=ix[i],r=ix[i+1],s=ix[i+2]
    a.fromBufferAttribute(p,l);b.fromBufferAttribute(p,r);c.fromBufferAttribute(p,s)
    point.copy(a).add(b).add(c).divideScalar(3)
    const u=Math.abs(point.x)-arm.x,h=point.y-arm.y
    if(u<-.068||u>.092||h<-.19||h>.046||point.z<arm.z+.02)continue
    normal.crossVectors(b.sub(a),c.sub(a))
    if(normal.z<.51*normal.length())continue
    mesh.getVertexPosition(l,a);mesh.getVertexPosition(r,b);mesh.getVertexPosition(s,c)
    normal.crossVectors(b.sub(a),c.sub(a))
    if(normal.z<-.25*normal.length())reversed-=normal.z*.5
  }
  assert(reversed<.00055,top+' armhole folded back '+Math.round(reversed*1e6)+' mm²')
}

// Fabric coordinates cannot jump at the boundary between elbow frames.
function sleeveContinuity(g,id){
  const {clothOrigin:p,clothFrame:f}=g.attributes,ix=g.index.array
  const a=new T.Vector3(),b=new T.Vector3()
  let samples=0
  for(let i=0;i<ix.length;i+=3)for(let j=0;j<3;j++){
    const u=ix[i+j],v=ix[i+(j+1)%3]
    if(f.getW(u)<.96||f.getW(v)<.96||Math.abs(f.getX(u))>.114||Math.abs(f.getX(v))>.114)continue
    const d=a.fromBufferAttribute(p,u).distanceTo(b.fromBufferAttribute(p,v))
    const length=Math.abs(f.getX(u)-f.getX(v))
    assert(length<1.56*d+.0001,id+' unstable sleeve coordinates')
    samples++
  }
  assert(samples>=3,id+' missing elbow section')
}

// Compare the imported pattern with its own trimmed index. Subdividing a
// sleeve can add thousands of triangles without bringing back a single
// retired collar face. Inspect the visible UV islands independently.
function checkRetired(actor,top){
  const {g,full}=actor.facingSource
  assert(full.count>g.index.count,top+' original facing still attached')
  const shown=actor.fabric[0].g,uv=shown.attributes.uv,ids=shown.index.array
  const inside=(i,[x0,x1,y0,y1])=>uv.getX(i)>=x0&&uv.getX(i)<=x1&&uv.getY(i)>=y0&&uv.getY(i)<=y1
  for(const rect of garments[top].retired){
    for(let i=0;i<ids.length;i+=3){
      if(!inside(ids[i],rect))continue
      assert(!inside(ids[i+1],rect)||!inside(ids[i+2],rect),top+' retired facing in the fitted mesh')
    }
  }
}

function checkDressBow(actor){
  const {position:p,skinWeight:w,skinIndex:b,facing:f}=actor.edging.geometry.attributes
  let bib=0,wing=0,first=-1,min=Infinity,max=-Infinity
  for(let i=0;i<f.count;i++){
    if(f.getY(i)===37)bib++
    if(f.getY(i)!==38)continue
    if(first<0)first=i
    // The entire bow needs the same binding even when the shoulders twist.
    for(let j=0;j<4;j++){
      assert.equal(b.array[i*4+j],b.array[first*4+j])
      assert.equal(w.array[i*4+j],w.array[first*4+j])
    }
    min=Math.min(min,p.getX(i))
    max=Math.max(max,p.getX(i))
    wing++
  }
  assert(bib>0&&wing>0,'missing dress shirt or satin bow')
  assert(min<-.05&&max>.05&&max-min<.116,'bow width out of range')
}

function checkTapers(actor,top){
  const {p,g}=actor.fabric[0],sleeve=g.attributes.sleevePanel,ids=g.index.array
  // Intersect the cloth rather than relying on a particular ring of vertices.
  function width(level,at,across,keep){
    let min=Infinity,max=-Infinity
    for(let i=0;i<ids.length;i+=3)for(let j=0;j<3;j++){
      const a=ids[i+j],b=ids[i+(j+1)%3]
      if(!keep(a)||!keep(b))continue
      const start=at(a),end=at(b)
      if(start===end||level<Math.min(start,end)||level>Math.max(start,end))continue
      const x=across(a)+(across(b)-across(a))*(level-start)/(end-start)
      min=Math.min(min,x)
      max=Math.max(max,x)
    }
    assert(max>min,top+' no section at '+level)
    return max-min
  }
  const hip=actor.rest.Hips.point.y
  const [hem,waist,rib]=[-.024,.117,.246].map(h=>width(hip+h,i=>p.getY(i),i=>p.getX(i),
    i=>sleeve.getW(i)<.18&&Math.abs(p.getX(i))<.239))
  assert(waist+.012<hem&&waist+.034<rib,top+' waist '+[hem,waist,rib])
  if(!garments[top].wrist)return
  for(const side of [-1,1]){
    const [cuff,lower,bicep]=[.025,.135,.345].map(h=>width(h,i=>sleeve.getX(i),
      i=>sleeve.getY(i),i=>sleeve.getW(i)>.62&&p.getX(i)*side>0))
    assert(cuff>.048&&cuff+.009<lower&&lower+.008<bicep,top+' sleeve '+side+' '+[cuff,lower,bicep])
  }
}

// Restore the full waist after a coat and fit it again. These switches
// reuse proxy geometry in the renderer, unlike loading a fresh avatar.
export async function checkWardrobe(actor,i){
  const c=presets[i],base=structuredClone(c)
  const original=()=>[actor.rest.LeftArm.point.toArray(),
    actor.root.getObjectByName('body').geometry.attributes.position.array.slice(),
    actor.fabric[0].p.array.slice()]
  await actor.dress(structuredClone(c))
  const first=original()
  const alternate=structuredClone(presets[1-i])
  alternate.detail.shoulders=.37
  alternate.detail.hips=.26
  await actor.dress(alternate)
  await actor.dress(structuredClone(c))
  const last=original()
  for(let i=0;i<last.length;i++){
    assert.equal(first[i].length,last[i].length)
    const changed=last[i].findIndex((v,j)=>Math.abs(v-first[i][j])>1e-6)
    assert.equal(changed,-1,'shape leaked between previews, layer '+i)
  }
  const bottom=bottoms[i][0][0]
  const configs=tops[i].map(([top])=>({...c,clothes:[top,bottom,c.clothes[2]]}))
  const lengths=[],shoulders=new Map()
  for(const cfg of configs){
    await actor.dress(cfg)
    lengths.push(actor.bottom.geometry.index.count)
    const top=cfg.clothes[0]
    if(garments[top].hemBand){
      const g=actor.fabric[0].g
      const hems=g.userData.openings.filter(o=>o.hem)
      assert.equal(hems.length,1,top+' has no hem facing')
      const p=g.attributes.position
      assert(hems[0].row.every(i=>p.getY(i)<1.201))
      assert(hems[0].row.some(i=>p.getZ(i)<-.01))
      assert(hems[0].row.some(i=>p.getZ(i)>.11))
    }
    if(!garments[top].sleeveless){
      actor.config.pose='idle'
      actor.pose(.32)
      checkArmholes(actor,top)
      // A flat XY projection collapses entire stars on the outside of
      // the arm. Both left and right sleeves need a radial coordinate
      // spanning their front and back in the garment's bind pose.
      const {sleevePanel:print,clothOrigin:origin}=actor.fabric[0].g.attributes
      assert(print.itemSize===4&&print.array.every(Number.isFinite),top+' sleeve frame')
      for(const side of [-1,1]){
        let front=false,back=false,outside=false
        for(let j=0;j<print.count;j++){
          if(side*origin.getX(j)<0||print.getW(j)<.61)continue
          front||=print.getZ(j)>.015
          back||=print.getZ(j)<-.015
          outside||=print.getY(j)>.018
        }
        assert(front&&back&&outside,top+' missing print surface on sleeve '+side)
      }
      actor.config.pose=c.pose
      actor.pose(.82)
      if(!garments[top].shortSleeve)sleeveContinuity(actor.fabric[0].g,top)
    }
    if(garments[top].retired)checkRetired(actor,top)
    if(top==='top_tux')checkDressBow(actor)
    if(garments[top].waistInset)checkTapers(actor,top)
    if(garments[top].sleeveless){
      const g=actor.root.getObjectByName('clothes-'+top).geometry
      assert.equal(g.userData.openings.filter(o=>o.neck).length,1)
      const armholes=g.userData.openings.filter(o=>!o.neck&&!o.hem)
      assert.equal(armholes.length,2,top+' needs exactly two armholes')
      assert.equal(g.userData.openings.length,3+Number(!!garments[top].hemBand),top+' open loops')
      for(const side of [-1,1]){
        assert(armholes.some(o=>o.row.every(i=>side*g.attributes.position.getX(i)>0)),
          top+' missing armhole on side '+side)
      }
      shoulders.set(top,g.attributes.skinWeight.array.slice())
      for(const pose of ['hip','idle','sit']){
        actor.config.pose=pose
        actor.pose(.82)
        for(const row of actor.contactFit.active.topRows){
          const [,x,y,z,dx,dy,dz]=row
          assert(Math.hypot(dx-x,dy-y,dz-z)<.008,top+' displaced by more than 8 mm at '+[x,y,z].join(',')+' in '+pose)
        }
      }
      actor.config.pose=c.pose
      actor.pose(.82)
    }
    if(actor.fabric[0].rows.length){
      const p=actor.fabric[0].p
      const standing=p.array.slice()
      actor.config.pose='sit'
      actor.pose(.82)
      assert(actor.gathered)
      assert.notDeepEqual(p.array,standing)
      actor.config.pose='idle'
      actor.pose(.82)
      assert.deepEqual(p.array,standing)
    }
  }
  for(const [index,cfg] of configs.entries()){
    await actor.dress(cfg)
    assert.equal(actor.bottom.geometry.index.count,lengths[index])
    // Reapplying the same tank must not slowly erase the shoulder weights.
    const top=cfg.clothes[0]
    if(shoulders.has(top)){
      const g=actor.root.getObjectByName('clothes-'+top).geometry
      assert.deepEqual(g.attributes.skinWeight.array,shoulders.get(top))
    }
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

// Count sampled curve intervals at maximum detail in v0.2.0. This is a
// regression floor for close-ups, not a numerical rating of the art.
const previousSegments=[
  {long01:432648,flow_glam:651360,flow_tail:790128,flow_lob:484128,
    ponytail01:152208,toigo_inverted_bob_with_bangs:109296,rehmanpolanski_hair_bun_brown:147744,
    culturalibre_hair_01:134640,bob02:140184},
  {short04:415968,flow_mid:574944,flow_crop:605664,flow_37:556608,flow_back:479136,
    culturalibre_hair_02:159456,short01:159456,short02:129888,short03:152064,ponytail01:96192}
]
// Both versions share a curved over-ear layer. Only the middle part
// opens all the way down to the brow. Read the final packed paths.
function checkCurtains(style,{data,width,height},steps,part){
  const lobes=[0,0],sides=[0,0],fines=[0,0],arches=[0,0]
  const thin=[0,0],tips=[0,0]
  for(let row=0;row<height;row+=3)for(let col=0;col<width;col+=steps+2){
    const first=4*(row*width+col),tip=first+4*steps
    if(!data[tip+3]||data[tip+1]>3)continue
    const side=+(data[tip]>0),x=i=>Math.abs(data[i]),z=i=>data[i+2]
    function nearest(target){
      let hit=first
      for(let i=first+4;i<=tip;i+=4)
        if(Math.abs(data[i+1]-target)<Math.abs(data[hit+1]-target))hit=i
      return hit
    }
    const top=nearest(67),peak=nearest(38),brow=nearest(10)
    if(z(peak)<-77&&z(peak)>-135&&x(peak)>86&&x(brow)>72&&x(top)>70&&
      x(peak)>x(brow)+3&&z(brow)>z(peak)+6&&z(top)>z(peak)+2)arches[side]++
    if(z(tip)<-70)continue
    if(x(tip)<44&&z(tip)>2&&z(peak)>5){
      tips[side]++
      if(data[tip+3]<.32&&data[peak+3]<1.15&&z(brow)>3&&z(tip)<z(peak)-4)thin[side]++
    }
    if(x(tip)<54&&z(tip)>3&&z(peak)>6){
      if(x(peak)<11&&data[peak+3]<.3&&x(tip)<x(peak)&&x(peak)>x(top))fines[side]++
      if(x(peak)>x(top)+2&&x(peak)>x(brow)+2&&x(tip)<x(brow))lobes[side]++
    }else if(z(tip)<1&&x(tip)>48&&x(peak)>64){
      if(x(peak)>x(brow)+1&&z(brow)>z(peak)+3)sides[side]++
      assert(x(tip)<82,style+' tip flaring out')
    }
  }
  assert(arches.every(n=>n>=48),style+' missing forward turn over ear')
  assert(sides.every(n=>n>=180),style+' temple ends should turn forward')
  if(style==='flow_crop'){
    assert(part.every(y=>y<21),'flow_crop gap above the brow')
    assert(tips.every((n,k)=>n>=28&&n<=95&&thin[k]>.72*n),'flow_crop fringe too thick or sparse')
    return
  }
  assert(fines.every(n=>n>0&&n<9),'flow_mid missing or overly thick part wisps')
  assert(lobes.every(n=>n>=85),'flow_mid C curve or brow length')
  // The intentional opening narrows towards the root. Keep its edges
  // clear of back-facing tufts and reject a high or off-centre part.
  for(const sign of [-1,1]){
    const [centre,inner,outer]=[0,1,2].map(d=>part[10+sign*d])
    assert(centre>=55&&centre<=72&&inner<centre&&outer<inner&&outer>=32&&outer<=55,
      'flow_mid uneven part or stray hair in opening')
  }
  assert(part.every((y,k)=>Math.abs(k-10)<3||y<=45),'flow_mid lifted brow fringe')
}

// Check the final texture, in eye-relative millimetres, so an accidental
// change to packing or curve sampling cannot quietly trim one side.
function checkHairline(style,male,{data,width,height},steps){
  const temples=[new Set(),new Set()],nape=new Set(),extent=[0,0,0,0,0]
  const short=male&&style!=='ponytail01'
  const curtain=male&&(style==='flow_mid'||style==='flow_crop')
  const ridge=new Float32Array(17),roots=new Uint16Array(10)
  const slope=[new Float32Array(12),new Float32Array(12)]
  const brow=[new Set(),new Set()],bridge=[new Set(),new Set()]
  const forelock=new Float32Array(17).fill(Infinity),bank=new Float32Array(8)
  const brushed=male&&['flow_back','culturalibre_hair_02','short01'].includes(style)
  const centre=[Infinity,Infinity],arches=[Infinity,Infinity],upper=[0,0]
  const rim=[new Uint16Array(4),new Uint16Array(4)]
  let knot=0,tail=0
  // Lowest visible guides across the hairline. Limit the width to the
  // forehead so a single fringe by the temple cannot fill in the part.
  const part=new Float32Array(21).fill(Infinity)
  const wisps=[new Set(),new Set()],corners=[new Set(),new Set()]
  let core=0,loose=0
  for(let row=0;row<height;row+=3){
    for(let col=0;col<width;col+=steps+2){
      const id=row*width+col
      for(let l=0;l<=steps;l++){
        const j=(id+l)*4,x=data[j],y=data[j+1],z=data[j+2]
        if(!data[j+3])continue
        if(male){
          const side=+(x>0),ax=Math.abs(x),r=data[j+3]
          if(ax>10&&ax<42&&z>2&&y>-9&&y<12&&r>.3)brow[side].add(id)
          if(ax>64&&ax<79&&z< -32&&z> -65&&y<1&&y> -11)bridge[side].add(id)
          if(style==='flow_37'){
            // Sample the narrower side of the part front to back. Only
            // the substantial guides count towards the silhouette.
            if(x>=29&&x<54&&z< -17&&z> -129&&r>1.1){
              const k=Math.floor((-z-17)/14)
              bank[k]=Math.max(bank[k],y)
            }
            if(x>=-30&&x<38&&z>1&&r>.5&&y>24){
              const k=Math.floor((x+30)/4)
              forelock[k]=Math.min(forelock[k],y)
            }
          }
          if(brushed){
            // Ignore the one loose lock on the slick cut. The solid front
            // should frame a low central point with an arch on either side.
            if(ax<10&&z> -5&&y>22&&r>.8)centre[side]=Math.min(centre[side],y)
            if(ax>23&&ax<33&&z> -9&&y>22&&r>.75)arches[side]=Math.min(arches[side],y)
            if(l===steps&&r>.14&&ax>=58&&ax<=76&&z>=-68&&z<=-22&&y>=0&&y<32)
              rim[side][Math.floor(y/8)]++
          }
          if(style==='ponytail01'){
            if(ax<18&&z< -230){
              knot++
              tail=Math.max(tail,-y)
            }
            // Check width partway down the crown, excluding flyaways.
            if(y>=101&&y<109&&z> -110&&z< -12&&r>2)upper[side]=Math.max(upper[side],ax)
          }
        }
        if(male&&(style==='short04'||curtain)){
          if(style==='flow_crop'&&z<-24&&z>-50&&Math.abs(x)<25&&data[j+3]>.83){
            const k=8+Math.round(x/3)
            ridge[k]=Math.max(ridge[k],y)
          }
          // Count short roots seated behind the fringe separately. The
          // brow-length guides alone can hide a receding hairline.
          if(style==='flow_crop'&&l===steps&&Math.abs(x)<40&&y>34&&y<53&&z>-5&&z<11)
            roots[Math.floor((x+40)/8)]++
          const ax=Math.abs(x),r=data[j+3]
          if(ax>10&&ax<51&&y>10&&y<17&&z>4&&r<.48)wisps[+(x>0)].add(id)
          if(ax>60&&ax<82&&z< -20&&z> -61&&Math.abs(y)<8)corners[+(x>0)].add(id)
          if(r>1.75)core=Math.max(core,y)
          if(r<.6)loose=Math.max(loose,y)
        }
        if(short&&z< -111&&y< -10){
          const side=slope[+(x>0)]
          const a=Math.atan2((-z-111)/57,Math.abs(x)/67)
          const k=Math.min(11,Math.floor(24*a/Math.PI))
          side[k]=Math.max(side[k],-y)
        }
        // A few separate fine hairs soften the centre without filling
        // it. Measure the main curtain and test the wisps separately.
        if(Math.abs(x)<31.5&&z>1&&y>10&&(style!=='flow_mid'||data[j+3]>.3)){
          const k=Math.floor((x+31.5)/3)
          part[k]=Math.min(part[k],y)
        }
        if(Math.abs(Math.abs(x)-(male?70:66))<8&&Math.abs(z+(male?77:66))<9&&Math.abs(y+23)<4)
          temples[+(x>0)].add(id)
        if(z<-135&&Math.abs(x)<52&&y<-65){
          nape.add(id)
          if(y<-80&&y>-94)extent[Math.floor((x+52)*5/104)]++
        }
      }
    }
  }
  if(male){
    if(style==='short04'||style==='flow_37')
      assert(bridge.every(a=>a.size>=135),'gap between fringe and sideburn on '+style)
    if(style==='flow_37'){
      assert(bank.every((y,k)=>y>115&&(!k||Math.abs(y-bank[k-1])<8)),
        'dip in the narrow bank of the 7/3 part')
      assert(Math.min(bank[3],bank[4])>=Math.max(bank[0],bank[7])+3,'flat 7/3 crown')
      // The parted fringe leaves two arcs and one lower central point.
      // Measure away from the long side, which can cover the left corner.
      const peak=Math.min(...forelock.slice(6,9))
      const left=Math.max(...forelock.slice(0,6)),right=Math.max(...forelock.slice(10,15))
      assert(peak>=35&&peak<=44&&forelock[7]<peak+3,'off-centre or missing widow’s peak')
      assert(Math.min(left,right)>peak+5&&Math.max(left,right)<56&&Math.abs(left-right)<5,
        '7/3 arches should rise evenly on both sides of the peak')
      assert(forelock.slice(1,16).every(y=>y>=32&&y<=56)&&right>forelock[16]+6,
        '7/3 exposed corner should arc down into the temple')
    }
    if(style==='flow_37'||style==='short03')
      assert(brow[0].size>=60&&brow[1].size<20,'wrong fringe direction on '+style)
    if(style==='short02')assert(brow.every(a=>a.size>50),'sparse layered fringe')
    if(brushed){
      assert(brow.every(a=>a.size<10),'loose bangs on brushed cut '+style)
      assert(centre.every(y=>y>36&&y<46)&&Math.abs(centre[0]-centre[1])<3,
        'uneven or raised hairline on '+style)
      assert(arches.every((y,k)=>y>centre[k]+2&&y<53),'flattened or raised arches on '+style)
      assert(rim.every(side=>side.every(n=>n>=5)),'break in temple taper on '+style)
    }
    if(style==='ponytail01'){
      assert(knot>100&&tail>65&&tail<125,'missing or overlong low knot')
      assert(upper.every(x=>x>64&&x<73)&&Math.abs(upper[0]-upper[1])<4,
        'dented or overfilled crown above the tied sections')
    }
  }
  if(style==='short04'&&male){
    assert(wisps.every(a=>a.size>=65),'short04 fringe above brows')
    assert(corners.every(a=>a.size>=120),'short04 missing temple transition')
    assert(core<129&&loose>core&&loose<139,'short04 crown profile')
  }
  if(curtain){
    checkCurtains(style,{data,width,height},steps,part)
    assert(wisps.every(a=>a.size>=42),style+' missing fine brow ends')
    assert(corners.every(a=>a.size>=240),style+' sparse temple')
    if(style==='flow_crop'){
      // The crown is divided a few millimetres to one side, with a
      // continuous layer at the roots rather than an empty slot.
      assert(roots.every(n=>n>=2),'flow_crop raised hairline under the long bangs')
      const low=Math.min(...ridge)
      assert(low>95&&ridge.indexOf(low)>8&&low+5<Math.min(ridge[3],ridge[16]),
        'flow_crop missing off-centre part')
    }
  }
  if(male&&(style==='short04'||curtain))
    assert(slope.every(side=>side[11]>104&&Math.abs(side[11]-side[9])<4),
      'short or pointed neckline on '+style)
  assert(temples.every(a=>a.size>=12),'thin temple on '+style)
  assert(nape.size>=120,'exposed rear on '+style)
  // A straight horizontal strip at -80mm would square off a barbered
  // neckline. Check both slopes independently, retaining full coverage
  // through the middle three sections. Tied hair narrows at the band.
  if(short){
    assert(extent.slice(1,4).every(n=>n>0),'missing centre at nape on '+style)
    for(const side of slope){
      assert(side[0]>20&&side[0]<39&&side[11]>82,'nape length on '+style)
      for(let k=1;k<side.length;k++){
        const rise=side[k]-side[k-1]
        assert(rise>=-3&&rise<=12,'break behind ear on '+style+' section '+k)
      }
    }
  }else if(style!=='ponytail01')assert(extent.every(n=>n>0),'missing nape sections on '+style)
  // Cover the complete window on parted styles. A high sharp notch
  // in even one 3mm section showed up as a triangle of exposed scalp.
  const limit=male?{short04:40,flow_37:65,short03:56}[style]:69
  if(limit)assert(part.every(y=>y<=limit),'raised part on '+style+' '+Math.max(...part))
}
function checkCurveSampler(){
  const points=[[2,78,-35],[34,119,-86],[36,104,-144],[28,77,-179],
    [14,73,-181],[13,43,-207],[36,21,-229],[22,-77,-216],[56,-120,-247]].map(v=>new T.Vector3(...v))
  const sample=combSampler(points.length,64)
  const curve=new T.CatmullRomCurve3(points)
  curve.arcLengthDivisions=1024
  const reference=curve.getSpacedPoints(64)
  const result=sample(points)
  assert(result.every((v,i)=>v.distanceTo(reference[i])<.15))
  assert(sample([points[0],points[0],points[1]]).every(v=>Number.isFinite(v.length())))
}
// Each wisp crossing the seam has its own route. A front/back sign
// would pull it off the shoulder again as soon as a top was changed.
function checkShoulderTips(style,paths,uniforms,studio){
  const {data,width,height}=paths,steps=uniforms.segments.value
  const ridge=uniforms.shoulderRidge.value
  const zones=[[],[]]
  for(let column=0;column<width/(steps+2);column++){
    for(let row=0;row<height/3;row++){
      const start=row*3*width+column*(steps+2)
      if(!data[4*start+3]||data[4*(start+width)+3]!==0)continue
      const tip=(start+steps)*4
      assert(data[tip+1]<-116,style+' floating shoulder tip')
      zones[+(data[tip]>0)].push(data[tip+2])
    }
  }
  const draped=['long01','culturalibre_hair_01','flow_half']
  if(studio)draped.push('flow_glam','flow_lob')
  if(!draped.includes(style)){
    assert(zones.every(z=>!z.length),style+' unexpected shoulder tip')
    return
  }
  assert(ridge.every(y=>y< -80&&y> -205),style+' shoulder profile')
  for(const z of zones){
    assert(z.length>=10,style+' missing shoulder guides')
    assert(Math.max(...z)-Math.min(...z)>40,style+' narrow shoulder guides')
  }
}

export async function checkGroom(actor,i){
  checkCurveSampler()
  const signatures=new Set()
  const camera=new T.PerspectiveCamera(15,1,.02,30)
  camera.position.set(0,1.5,2)
  camera.updateMatrixWorld()
  for(const [style] of hair[i]){
    const config={...presets[i],hair:style,volume:0}
    await actor.dress(config)
    const {geometry:g,material, userData}=actor.hair
    assert.equal(userData.style,style)
    const {high,low,width}=userData.frame
    for(const aspect of [.72,1,1.78]){
      const {height,centre}=styleView(actor,'hair',aspect)
      assert(centre+height*.5>1.55+high+.036)
      assert(centre-height*.5<1.55-low-.036)
      assert(height*aspect>=width-1e-6)
      assert(styleView(actor,'crown',aspect).tilt>.9)
    }
    for(const yaw of [0,-Math.PI/2,Math.PI,Math.PI/2]){
      actor.root.rotation.y=yaw+.63
      aimAtHair(actor,yaw)
      const q=actor.bones.Head.getWorldQuaternion(new T.Quaternion()).multiply(actor.rest.Head.w.clone().invert())
      const facing=new T.Vector3(0,0,1).applyQuaternion(q)
      assert(Math.cos(Math.atan2(facing.x,facing.z)-yaw)>.9999)
      const before=actor.root.rotation.y
      actor.root.rotation.y=yaw+.64
      aimAtHair(actor,yaw+.01,{id:'wave'})
      assert(Math.abs(actor.root.rotation.y-before-.01)<1e-6)
    }
    actor.root.rotation.y=0
    actor.root.updateMatrixWorld(true)
    const u=material.uniforms,paths=u.paths.value.image
    assert(paths.height<=2048&&paths.width<=2048)
    assert.equal(userData.studio,!!actor.atelier,'unexpected source '+style)
    if(userData.studio)checkStudioHairline(style,i,paths,u.segments.value)
    else checkHairline(style,i,paths,u.segments.value)
    if(!i)checkShoulderTips(style,paths,u,userData.studio)
    checkEarContours(actor)
    const body=actor.root.getObjectByName('body').material.userData
    assert(body.hairDensity.value.image.data.some(x=>x>0))
    assert(u.outerEdge.value.every(p=>Number.isFinite(p.x+p.y)&&p.x<=p.y))
    if(u.drape.value.x){
      for(const rows of [u.garment.value,u.outerEdge.value]){
        for(let k=10;k<rows.length;k++){
          assert(rows[k].y>=rows[k-1].y-1.601,'front drape '+style)
          assert(rows[k].x<=rows[k-1].x+2.401,'back drape '+style)
        }
      }
    }
    assert.equal(!!actor.ribbon,style==='flow_half')
    assert(g.attributes.fibre.count>7000,'insufficient individual strands on '+style)
    const segments=g.attributes.fibre.count*u.segments.value
    assert(segments>=2*(previousSegments[i][style]||0),'close cut '+style)
    assert.equal(actor.root.children.some(m=>m.visible&&m.name.startsWith('hair-')),false)
    const sample=Array.from(paths.data.filter((_,i)=>i%1399===0))
    const signature=JSON.stringify(sample)
    assert(!signatures.has(signature),'duplicate cut '+style)
    signatures.add(signature)
    assert(u.garment.value.every(p=>Number.isFinite(p.x+p.y)&&p.x<=p.y))
    assert(paths.height%3===0&&paths.width>2&&paths.data.every(Number.isFinite))
    for(const key of ['growth','fibre'])assert(g.attributes[key].array.every(Number.isFinite))
    const old=u.volume.value
    const counts=[],sections=[]
    for(const height of [93,220,435,750,1700]){
      actor.hair.onBeforeRender({domElement:{height}},null,camera)
      counts.push(g.instanceCount)
      sections.push(g.drawRange.count/6)
      assert(g.drawRange.start+g.drawRange.count<=g.index.count)
    }
    assert(counts[0]<counts.at(-1))
    const density=new Uint8Array(paths.height/3*Math.ceil(paths.width/(u.segments.value+2)))
    const ids=g.attributes.fibre
    for(let j=0;j<counts[0];j++)density[ids.getX(j)]++
    for(let j=counts[0];j<ids.count;j++)assert(density[ids.getX(j)]>=7,'missing inner fibres at distance '+style)
    const anti=actor.hair.material.alphaToCoverage
    for(const coverage of [true,false]){
      actor.hair.material.alphaToCoverage=coverage
      actor.hair.onBeforeRender({domElement:{height:93}},null,camera)
      assert.equal(u.coverageCompensation.value,coverage?1:0)
      actor.hair.onBeforeRender({domElement:{height:1700}},null,camera)
      assert.equal(u.coverageCompensation.value,0)
    }
    actor.hair.material.alphaToCoverage=anti
    assert(sections[0]<sections.at(-1))
    assert.equal(counts.at(-1),g.attributes.fibre.count)
    assert.equal(sections.at(-1),u.segments.value)
    const bow=actor.ribbon?.children[0],z=bow?.position.z
    actor.config.volume=1
    actor.adjustVolume()
    assert.equal(body.hairSize.value.z,u.volume.value)
    assert.equal(actor.hair.geometry,g)
    if(bow){
      assert(bow.position.z<z)
      assert(bow.geometry.attributes.normal.array.every(Number.isFinite))
      assert.equal(actor.ribbon.parent,actor.bones.Head)
    }
    await actor.dress({...config,volume:1})
    assert.equal(actor.hair.geometry,g)
    assert(Math.abs(u.volume.value-old-1)<1e-6)
    assert(Number.isFinite(read.fromBufferAttribute(actor.detailMesh.geometry.attributes.normal,30).length()))
    // Refit the same cut to both extremes without rebuilding the groom.
    let small
    for(const earSize of [-1,1]){
      const detail={...config.detail,earSize,earLobe:.65*earSize,earAngle:-earSize}
      await actor.dress({...config,detail,volume:(earSize+1)/2})
      assert.equal(actor.hair.geometry,g)
      checkEarContours(actor)
      const heights=u.earBox.value.map(b=>b.x-b.y)
      if(small)assert(heights.every((h,j)=>h>small[j]+5),'stale ear fit '+style)
      small=heights
    }
  }
  const geometry=actor.detailMesh.geometry,bones=actor.rest,old=actor.hair
  actor.config.hair=presets[i].hair
  actor.groom()
  assert.equal(actor.detailMesh.geometry,geometry)
  assert.equal(actor.rest,bones)
  assert.equal(old.parent,null)
  assert(!actor.ribbon)

  // The narrow locks follow the edited ear sockets once per fitting.
  // Increasing root volume must not pull the hair away from the ear.
  const anchors=[]
  for(const ear of [-1,1]){
    const detail={...presets[i].detail,earAngle:ear,earSize:ear}
    await actor.dress({...presets[i],detail,volume:0})
    const fit=actor.hair.material.uniforms.earFit.value
    assert(actor.templeVertices.every(k=>k>=0))
    assert(fit.every(p=>Number.isFinite(p.length())&&p.length()<18))
    assert(Math.abs(fit[0].x+fit[1].x)<.5)
    const snapshot=fit.map(p=>p.clone())
    actor.config.volume=1
    actor.adjustVolume()
    assert.deepEqual(fit,snapshot)
    anchors.push(snapshot)
  }
  for(let side=0;side<2;side++){
    assert(anchors[1][side].z-anchors[0][side].z>6)
    assert(anchors[0][side+2].z-anchors[1][side+2].z>6)
  }
}

export function checkStyles(count){
  assert.equal(shoeStyles.size,count)
  assert.equal(new Set(shoeStyles.values()).size,count)
}
