import assert from 'node:assert/strict'
import {Actor} from '../src/actors.js'
import {defineGarment,garments} from '../src/garments.js'
import {presets} from '../src/looks.js'
import {clearance} from '../src/contacts.js'
import {Surface} from '../src/surface.js'
import {clearanceProfile} from '../src/clearance.js'
import {Vector3} from 'three'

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
