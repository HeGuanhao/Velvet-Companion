import assert from 'node:assert/strict'
import {Actor} from '../src/actors.js'
import {defineGarment,garments} from '../src/garments.js'
import {presets} from '../src/looks.js'
import {clearance} from '../src/contacts.js'
import {Surface} from '../src/surface.js'
import {clearanceProfile} from '../src/clearance.js'
import {Vector3,Quaternion} from 'three'
import {poses} from '../src/poses.js'

const ranges={}
let examined=0,adjusted=0,largest=0
export function checkContact(a,pose){
  const {stats}=a.contactFit.active
  assert.equal(stats.pose,pose)
  assert(Number.isFinite(stats.overlap+stats.travel))
  const limit=Math.max(...a.config.clothes.slice(0,2).map(id=>clearanceProfile(id).move))
  assert(stats.travel<=limit+.0001,'unbounded cloth motion '+a.config.clothes)
  examined++
  if(stats.resolved)adjusted++
  largest=Math.max(largest,stats.travel)
  const contacts=pose==='hip'?['waist']:pose==='sit'?['lap','floor']:[]
  for(const kind of contacts){
    const {min,palm}=clearance(a,kind)
    const key=a.config.clothes.join('/')+'/'+a.config.build+'/'+a.config.waistFit
    const range=ranges[kind]??={min:Infinity,max:-Infinity,palm:-Infinity}
    if(min<range.min){range.min=min;range.nearest=key}
    if(min>range.max){range.max=min;range.farthest=key}
    if(palm>range.palm){range.palm=palm;range.highest=key}
    assert(Number.isFinite(min+palm),key+' missing '+kind+' contact')
  }
}
export function contactReport(){
  console.log('Layer clearance',examined,'poses,',adjusted,'adjusted, max shift (mm)',(largest*1000).toFixed(2))
  for(const [kind,r] of Object.entries(ranges)){
    console.log(kind,'nearest / farthest / palm (mm)',...[r.min,r.max,r.palm].map(v=>(v*1000).toFixed(2)),r.nearest,r.farthest,r.highest)
    assert(r.min>-.0025,kind+' hand penetration: '+r.nearest)
    assert(r.max<.004,kind+' floating fingers: '+r.farthest)
    assert(r.palm<.013,kind+' floating palm: '+r.highest)
  }
}
export async function checkNewCut(pkg){
  const surface=new Surface(new Vector3(),new Vector3(0,1,0))
  surface.triangle(new Vector3(0,0,.01),new Vector3(78,0,.01),new Vector3(39,79,.01))
  assert(Math.abs(surface.gap(new Vector3(0,.016,0))-.006)<1e-6)
  // Mesh data can be reused by a new design. Neither ID occurs in the
  // production code. This exercises the public, data-driven cut contract.
  const specs=[
    ['top_shirt',defineGarment('top_test_wool','试制上衣','#363239',1,'knit','wool')],
    ['bottom_wash',defineGarment('bottom_test_cotton','试制下装','#352432',1,'trousers','cotton')]
  ]
  const proxies=pkg.manifest.proxies.slice()
  for(const [source,spec] of specs){
    garments[spec.id]=spec
    proxies.push({...proxies.find(p=>p.id===source),id:spec.id})
  }
  try{
    const actor=new Actor({...pkg,manifest:{...pkg.manifest,proxies}})
    const clothes=[...specs.map(([,spec])=>spec.id),'shoes03']
    await actor.dress({...presets[1],clothes})
    assert(actor.fabric[0].rows.length>0)
    const p=actor.fabric[0].p,initial=p.array.slice()
    for(const pose of ['hip','sit','idle','sit','idle']){
      actor.config.pose=pose
      actor.pose(.8)
      checkContact(actor,pose)
      if(pose==='sit')assert.notDeepEqual(p.array,initial)
      if(pose==='idle')assert.deepEqual(p.array,initial)
    }
    for(const {g} of actor.fabric)for(const key of ['position','clothFrame','clothOrigin','normal']){
      assert(g.attributes[key].array.every(Number.isFinite),key)
    }
  }finally{
    for(const [,spec] of specs)delete garments[spec.id]
  }
}

// Inspect the complete rear band in the chest's moving frame. This catches
// both gaps between the facing and the shell and skin poking through them.
function checkNape(actor,label){
  const neck=actor.rest.Neck.point,spine=actor.bones.Spine2,rest=actor.rest.Spine2
  const rot=spine.getWorldQuaternion(new Quaternion()).multiply(rest.w.clone().invert())
  const center=neck.clone().sub(rest.point).applyQuaternion(rot).add(spine.getWorldPosition(new Vector3()))
  const rear=new Vector3(0,0,-1).applyQuaternion(rot)
  const zone=p=>p.y>neck.y-.145&&Math.abs(p.x)<.177&&p.z<.07
  const scan=()=>new Surface(center,rear,.18,181)
  const body=scan().add(actor.root.getObjectByName('body'),zone)
  const cloth=scan().add(actor.fabric[0].mesh,zone).add(actor.edging,zone)
  let samples=0
  for(let y=-2;y<=76;y++)for(let x=-80;x<=80;x++){
    const k=(y+90)*181+x+90
    if(!Number.isFinite(body.depth[k]))continue
    if(!Number.isFinite(cloth.depth[k])&&y<=12&&Math.abs(x)>=45)continue
    assert(cloth.depth[k]>=body.depth[k],label+' exposed nape at '+x+'/'+y)
    samples++
  }
  return samples
}

// An insert is mirrored in the local frame of each sleeve. Compare
// paired vertices in the original pattern, before the pose turns an arm.
function checkPanel(mesh,cut){
  const {sleevePanel:a,clothOrigin:p}=mesh.geometry.attributes
  assert(a.array.every(Number.isFinite))
  const left=[],right=[]
  for(const i of new Set(mesh.geometry.index.array)){
    if(Math.abs(p.getX(i))<.21||Math.abs(a.getX(i)+.09)>.108)continue
    const side=p.getX(i)<0?right:left
    side.push(i)
  }
  assert(left.length>50&&right.length>50,cut+' missing forearm')
  if(cut!=='top_apex')return
  const u=new Vector3(),v=new Vector3()
  let pairs=0
  for(const i of left){
    u.fromBufferAttribute(p,i)
    u.x*=-1
    const j=right.find(q=>v.fromBufferAttribute(p,q).distanceToSquared(u)<.0005**2)
    if(j==null)continue
    const delta=u.fromBufferAttribute(a,i).distanceTo(v.fromBufferAttribute(a,j))
    assert(delta<.005,'asymmetric racing insert')
    pairs++
  }
  assert(pairs>100,'insufficient mirrored arm samples')
}

// Read the actual fold, including the inner lip. Either side going
// straight across the V would close it when seen from slightly above.
function checkNotch(actor,cut){
  const {position:p,facing:f}=actor.edging.geometry.attributes
  const [width,depth]=cut.notch,outer=[],inner=[]
  const welts=[0,0],lips=[0,0]
  for(let i=0;i<f.count;i++){
    const side=+(p.getX(i)>0)
    if(f.getY(i)===18)welts[side]++
    if(f.getY(i)===19)lips[side]++
    if(f.getY(i)!==17||f.getW(i)!==1||p.getZ(i)<.045)continue
    const x=Math.abs(p.getX(i))
    if(x<.002)inner.push(p.getY(i))
    if(x>width&&x<width+.006)outer.push(p.getY(i))
  }
  const dip=Math.min(...outer)-Math.max(...inner)
  assert(dip>depth*.66&&dip<depth*1.35,'lost centre V')
  for(const counts of [welts,lips])assert(counts[0]>100&&counts[0]===counts[1],'missing mirrored welt')
}

// Intersect both sewn edges with the actual posed triangles. In the
// wardrobe's half-length view, a line across the front of either forearm
// must be straight even where the original shirt has an overlap.
function checkBand(actor){
  const {mesh,g}=actor.fabric[0],ids=g.index.array
  const {sleevePanel:s,clothOrigin:p}=g.attributes
  const distance=.946/(2*Math.tan(19*Math.PI/360))
  for(const side of [-1,1])for(const level of [-.111,-.077]){
    const line=[]
    for(let k=0;k<ids.length;k+=3)for(let j=0;j<3;j++){
      const a=ids[k+j],b=ids[k+(j+1)%3]
      const t=(level-s.getX(a))/(s.getX(b)-s.getX(a))
      if(!(t>=0&&t<1)||side*p.getX(a)<.26)continue
      const q=mesh.getVertexPosition(a,new Vector3()).lerp(mesh.getVertexPosition(b,new Vector3()),t)
      const scale=distance/(distance-q.z)
      line.push({x:q.x*scale,y:(q.y+1.585-actor.eyeY-1.285)*scale,z:q.z})
    }
    const zs=line.map(v=>v.z),mid=(Math.min(...zs)+Math.max(...zs))/2
    const front=line.filter(v=>v.z>=mid).sort((a,b)=>a.x-b.x)
    assert(front.length>16,'missing armband')
    const l=front[0],r=front.at(-1)
    assert(r.x-l.x>.084,'incomplete armband')
    const slope=(r.y-l.y)/(r.x-l.x)
    assert(Math.abs(slope)<.13,'crooked sleeve stripe')
    for(const p of front)assert(Math.abs(p.y-l.y-(p.x-l.x)*slope)<.004,'wavy sleeve stripe')
  }
}

export async function checkTrims(actor){
  let samples=0
  for(const cut of Object.values(garments).filter(c=>c.collar||c.sleevePanel)){
    const look=structuredClone(presets[cut.gender])
    look.clothes[0]=cut.id
    for(const build of [-1,0,1]){
      await actor.dress({...look,build,chestFit:build,taper:(build+1)/2,pose:'idle'})
      actor.pose(.32)
      if(cut.notch)checkNotch(actor,cut)
      if(cut.sleevePanel)checkPanel(actor.fabric[0].mesh,cut.id)
      if(cut.sleevePanel==='band')checkBand(actor)
      if(!cut.collar)continue
      for(const {id} of poses){
        actor.config.pose=id
        actor.pose(.32)
        actor.root.updateMatrixWorld(true)
        samples+=checkNape(actor,cut.id+'/'+build+'/'+id)
      }
    }
  }
  assert(samples>10000,'missing collar depth samples')
  console.log('Stand collar',samples,'depth samples')
}
