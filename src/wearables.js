import {fitSling} from './sling.js'
import {Surface} from './surface.js'
import {fitBand} from './wrist.js'
import {Group,Vector3,MathUtils} from 'three'
import {jewel} from './goldsmith.js'
import {aim,reach,poseHand} from './contacts.js'
import {accessorySlots,validAccessory,crossbody,clutch} from './accessories.js'
import {garments} from './garments.js'

const v=(...p)=>new Vector3(...p)
const {clamp}=MathUtils
const point=(a,name)=>a.root.worldToLocal(a.bones[name].getWorldPosition(v()))
export function clearAccessories(a){
  if(!a.worn)return
  for(const item of Object.values(a.worn)){
    item.removeFromParent()
    item.traverse(m=>m.geometry?.dispose())
  }
  a.worn=null
}
export function fitAccessories(a){
  const c=a.config,block=a.atelier?.get('jewels')
  a.worn={}
  if(!block)return
  function mount(field,id){
    if(!block.header[id])return
    const obj=a.worn[field]=new Group()
    obj.name='wear-'+field
    obj.add(jewel(block,id))
    obj.scale.setScalar(.001)
    a.root.add(obj)
    return obj
  }
  for(const {id} of accessorySlots)if(validAccessory(id,c[id]))mount(id,c[id])
  if(a.worn.eyewear)fitFrames(a,a.worn.eyewear)
  if(a.worn.watch)fitBand(a,a.worn.watch)
  if(a.worn.handbag&&c.handbag==='ivory')a.worn.handbag.children[0].position.y=-110
  if(a.worn.handbag&&crossbody(c.handbag))a.worn.handbag.sling=fitSling(a,a.worn.handbag)
  if(c.workRole==='coffee'){
    const cup=mount('cup','latte')
    if(cup)cup.userData.pad=palmSamples(a)
  }
}

// The nose bridge changes independently of the eye sockets and ear width.
// Move the optical plane just beyond the closest part of the fitted face,
// then bend the little pad arms into contact without distorting the lenses.
function fitFrames(a,glasses){
  const head=a.rest.Head,inv=head.w.clone().invert(),origin=a.model?a.model.asset.meta.origin[2]*.001:a.eyes.geometry.boundingBox.max.z
  const p=(a.model?.face.geo??a.root.getObjectByName('body').geometry).attributes.position
  const [r,l]=a.earVertices
  const width=clamp((p.getX(l)-p.getX(r))/.149,.93,1.13)
  const reach=clamp((origin-(p.getZ(l)+p.getZ(r))*.5)/.085,.94,1.15)
  const geo=glasses.children[0].geometry,pos=geo.attributes.position
  const sport=a.config.eyewear==='surf'
  const height=(a.model?a.model.asset.meta.origin[1]*.001:a.eyeY)+(sport?.0005:-.0021)
  let offset=.006
  if(!sport&&a.detailMesh){
    const surface=new Surface(v(0,height,origin),v(0,0,1),.15,151)
      .add(a.model?{geometry:a.model.face.geo}:a.detailMesh,q=>Math.abs(q.y-height)<.05&&q.z>origin-.055,false)
    const pad=new Float32Array(pos.count),q=v()
    let front=-.001,stop=-.006
    for(let i=0;i<pos.count;i++){
      const x=pos.getX(i),y=pos.getY(i),z=pos.getZ(i)
      if(z< -9)continue
      const gap=surface.gap(q.set(x*.001*width,height+y*.001,origin+z*.001))
      if(!Number.isFinite(gap))continue
      if(Math.abs(x)<12&&Math.abs(y)<10&&z<13.9){
        pad[i]=1-MathUtils.smoothstep(z,10,13.9)
        if(pad[i]>.96)stop=Math.max(stop,-gap)
      }else front=Math.max(front,.00087-gap)
    }
    offset=clamp(Math.max(front,stop-.0025),-.001,.011)
    const contact=clamp((stop-offset)*1000-.19,-7,3)
    for(let i=0;i<pos.count;i++)if(pad[i])pos.setZ(i,pos.getZ(i)+pad[i]*contact)
  }
  // Leave the bridge intact as the temple ends extend behind the ears.
  for(let i=0;i<pos.count;i++){
    const z=pos.getZ(i)
    if(z< -17)pos.setZ(i,-17+(z+17)*(reach+(offset-.006)/.1))
  }
  geo.computeVertexNormals()
  glasses.position.set(0,height,origin+offset).sub(head.point).applyQuaternion(inv)
  glasses.scale.x*=width
  glasses.quaternion.copy(inv)
  a.bones.Head.add(glasses)
}

// Keep the palm beside the layered hip. The handle has its own gravity
// frame, independent of twists at the wrist. On the floor it rests next
// to the seat and leaves the lap and the supporting hand free.
export function carryPose(a,p,time){
  if(!a.worn?.handbag||p.seated)return
  if(a.worn.handbag.sling){
    // Keep a dropped sleeve outside the strap. Skip contact poses, and
    // let the correction fade out as the wrist reaches for a prop.
    if(p.id==='hip')return
    const arm=point(a,'LeftArm'),elbow=point(a,'LeftForeArm'),hand=point(a,'LeftHand')
    const weight=MathUtils.smoothstep(elbow.y-hand.y,.065,.17)
    const clearance=a.worn.handbag.userData.flank+(a.male?.092:.083)
    const turn=weight*clamp(Math.max(
      (clearance-elbow.x)/Math.max(.15,arm.y-elbow.y),
      (clearance+.01-hand.x)/Math.max(.27,arm.y-hand.y)
    ),0,.174)
    if(turn)aim(a,'LeftArm','LeftForeArm',elbow.sub(arm).applyAxisAngle(v(0,0,1),turn))
    return
  }
  const size=a.male?1:0,hip=point(a,'Hips')
  const trench=!!garments[a.config.clothes[0]].trench
  const width=.299+.019*size+.015*(a.config.build||0)+(trench?.033:0)
  const lift=a.fitting?.bagLift||0
  // The handle follows the hand. Give the bag a delayed swing about
  // that handle; never translate it away from the finger contact.
  const phase=1.72*time+.19*Math.sin(.82*time)
  const sway=Math.sin(phase)*.008+.002*Math.sin(phase*2-.38)
  const t=a.fitting?.kind==='handbag'?(time-a.fitting.at)/a.fitting.seconds:0
  const drag=Math.sin(2*Math.PI*t)*Math.sin(Math.PI*t)**2
  reach(a,'Left',v(hip.x+width+.032*Math.sin(lift*Math.PI),hip.y-.024+lift*.084,.102+sway+lift*.147-.014*drag),v(.71,-.24,-1.03))
  const bag=a.worn.handbag
  bag.rotation.set(.023*Math.sin(phase-.45)-.067*lift+.044*drag,1.426-.294*lift-.068*drag,-.069-.099*lift,'YXZ')
  const local=(x,y,z)=>v(x,y,z).applyQuaternion(bag.quaternion)
  if(clutch(a.config.handbag))poseHand(a,'Left',local(-.339,-1,.44),local(a.male?0:.10,-.07,-1),'clutch')
  else poseHand(a,'Left',local(-.339,-1,.04),local(0,-.07,-1),'grip')
}
// Fit the flat base against the real palm, after finger curls, IK and
// body shaping. Restrict the search to the handful of supporting bones.
function palmSamples(a){
  const mesh=a.model?.skin.mesh??a.root.getObjectByName('body')
  const {skinIndex,skinWeight}=mesh.geometry.attributes
  const keep=new Set(a.avatar.bones.flatMap((b,i)=>/LeftHand(Middle|Ring|Index|Pinky)?[12]?$/.test(b.name)?[i]:[]))
  const pad=[]
  for(const i of new Set(mesh.geometry.index.array)){
    let w=0
    for(let j=i*4;j<i*4+4;j++)if(keep.has(skinIndex.array[j]))w+=skinWeight.array[j]
    if(w>.74)pad.push(i)
  }
  return pad
}
function supportCup(a,cup){
  const mesh=a.model?.skin.mesh??a.root.getObjectByName('body')
  const pos=cup.position.copy(point(a,'LeftHandMiddle1')).add(v(-.007,0,.003))
  const q=v()
  let height=-Infinity
  for(const i of cup.userData.pad){
    mesh.getVertexPosition(i,q)
    const r=Math.hypot(q.x-pos.x,q.z-pos.z)
    if(r<.039)height=Math.max(height,q.y-1.1*Math.max(0,r-.029))
  }
  pos.y=(Number.isFinite(height)?height:pos.y+.006)+.0463
}

// The origin of the bag is the centre of its upper handle. Share the
// seated position with the hand target, even on the first frame.
export function restHandle(a,hip){
  const lift={ivory:.241,baguette:.218,folio:.126,onyxbag:.244,lockbox:.123}[a.config.handbag]??.241
  return v(hip.x+.418,hip.y-(a.seat?.height||.115)+lift,.193)
}

export function settleAccessories(a){
  if(!a.worn)return
  const {watch,handbag,cup}=a.worn
  if(watch)watch.fit()
  if(handbag?.sling)handbag.sling()
  else if(handbag){
    if(a.gathered){
      handbag.position.copy(restHandle(a,point(a,'Hips')))
      handbag.rotation.set(0,.55,0)
    }else{
      const middle=point(a,'LeftHandMiddle1'),ring=point(a,'LeftHandRing1')
      handbag.position.lerpVectors(middle,ring,.5)
      const grip=clutch(a.config.handbag)
        ?v(-.003,a.male?.004:.008,a.male?-.0415:-.0405)
        :v(-.003,.00443,-.02441).multiplyScalar(a.male?1.22:1)
      handbag.position.add(grip.applyQuaternion(handbag.quaternion))
    }
  }
  if(cup)supportCup(a,cup)
}
