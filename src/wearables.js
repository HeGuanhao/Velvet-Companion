import {fitBand} from './wrist.js'
import {Group,Vector3,MathUtils} from 'three'
import {jewel} from './goldsmith.js'
import {reach,poseHand} from './contacts.js'
import {accessorySlots,validAccessory} from './accessories.js'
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
  const glasses=a.worn.eyewear
  if(glasses){
    const head=a.rest.Head,inv=head.w.clone().invert()
    const origin=a.eyes.geometry.boundingBox.max.z
    const p=a.root.getObjectByName('body').geometry.attributes.position
    const [r,l]=a.earVertices
    const width=clamp((p.getX(l)-p.getX(r))/.149,.93,1.13)
    const reach=clamp((origin-(p.getZ(l)+p.getZ(r))*.5)/.085,.94,1.15)
    // Set the hinge width and temple length after fitting ears. Do not
    // change the bridge curve as the arms extend behind the head.
    const geo=glasses.children[0].geometry
    const positions=geo.attributes.position
    for(let i=0;i<positions.count;i++){
      const z=positions.getZ(i)
      if(z< -17)positions.setZ(i,-17+(z+17)*reach)
    }
    glasses.position.set(0,a.eyeY+.0005,origin+.006).sub(head.point).applyQuaternion(inv)
    glasses.scale.x*=width
    glasses.quaternion.copy(inv)
    a.bones.Head.add(glasses)
  }
  if(a.worn.watch)fitBand(a,a.worn.watch)
  if(a.worn.handbag)a.worn.handbag.children[0].position.y=-110
  if(c.workRole==='coffee'){
    const cup=mount('cup','latte')
    if(cup)cup.userData.pad=palmSamples(a)
  }
}

// Keep the palm beside the layered hip. The handle has its own gravity
// frame, independent of twists at the wrist. On the floor it rests next
// to the seat and leaves the lap and the supporting hand free.
export function carryPose(a,p,time){
  if(!a.worn?.handbag||p.seated)return
  const size=a.male?1:0,hip=point(a,'Hips')
  const trench=!!garments[a.config.clothes[0]].trench
  const width=.299+.019*size+.015*(a.config.build||0)+(trench?.033:0)
  const lift=a.fitting?.bagLift||0
  const sway=Math.sin(time*1.72)*.006
  reach(a,'Left',v(hip.x+width+.026*Math.sin(lift*Math.PI),hip.y-.024+lift*.076,.102+sway+lift*.147),v(.71,-.24,-1.03))
  const bag=a.worn.handbag
  bag.rotation.set(.017*Math.sin(1.72*time)-.067*lift,1.426-.294*lift,-.069-.099*lift,'YXZ')
  const local=(x,y,z)=>v(x,y,z).applyQuaternion(bag.quaternion)
  poseHand(a,'Left',local(-.339,-1,.04),local(0,-.07,-1),'grip')
}
// Fit the flat base against the real palm, after finger curls, IK and
// body shaping. Restrict the search to the handful of supporting bones.
function palmSamples(a){
  const mesh=a.root.getObjectByName('body')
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
  const mesh=a.root.getObjectByName('body')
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
  return v(hip.x+.418,hip.y-(a.seat?.height||.115)+.241,.193)
}

export function settleAccessories(a){
  if(!a.worn)return
  const {watch,handbag,cup}=a.worn
  if(watch)watch.fit()
  if(handbag){
    if(a.gathered){
      handbag.position.copy(restHandle(a,point(a,'Hips')))
      handbag.rotation.set(0,.55,0)
    }else{
      const middle=point(a,'LeftHandMiddle1'),ring=point(a,'LeftHandRing1')
      handbag.position.lerpVectors(middle,ring,.5)
      handbag.position.add(v(-.003,.00443,-.02441).multiplyScalar(a.male?1.22:1).applyQuaternion(handbag.quaternion))
    }
  }
  if(cup)supportCup(a,cup)
}
