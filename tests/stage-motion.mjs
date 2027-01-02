import {loadHumanPackage} from 'humanforge/human'
import {readFile,writeFile} from 'node:fs/promises'
import {Quaternion,Vector3,Texture} from 'three'
import {Actor} from '../src/actors.js'
import {readCast} from '../src/cast/library.js'
import {loadStudioPack} from '../src/library.js'
import {presets} from '../src/looks.js'
import {poses,gestures} from '../src/poses.js'
import {startFitting,fittingTimes} from '../src/fitting.js'
import assert from 'node:assert/strict'

const pkg=await loadHumanPackage('public/human',{fetch:async p=>new Uint8Array(await readFile(p)).buffer,loadTexture:async()=>new Texture()})
pkg.atelier=await loadStudioPack(path=>readFile('public/'+path))
pkg.cast=await Promise.all(['F','M'].map(tag=>readCast(tag,k=>readFile('public/'+k))))
pkg.manifest.proxies.push(...JSON.parse(await readFile('public/human/pieces.json')))
// Supply a JSON path to retain per-transition diagnostics. At least sixty
// equally spaced samples keep this independent of the render frame rate.
const [output,regex='',builds='0,-1,1',phase='2.743',samples='60']=process.argv.slice(2)
const frames=Number(samples)
assert.ok(Number.isInteger(frames) && frames>=60,'Use at least 60 steps')
const take=new RegExp(regex)
const v=new Vector3(),q=new Quaternion()
const rows=[]
for(const i of [1,0]){
  const a=new Actor(pkg)
  for(const build of builds.split(',').map(Number)){
    const look={...structuredClone(presets[i]),earrings:true,earStyle:'drop',eyewear:'surf',necklace:true,watch:'classic',build,waistFit:build}
    await a.dress(look)
    for(const p of poses){
      const joints=['Arm','ForeArm','Hand','HandIndex3','HandThumb2','HandPinky2','Shoulder','Foot'].flatMap(k=>['Right'+k,'Left'+k])
      for(const type of [...Object.keys(fittingTimes),...gestures.map(x=>'rx-'+x.id)]){
        const id=[i?'M':'F',build,p.id,type].join('/')
        if(!take.test(id))continue
        const g=gestures.find(g=>type==='rx-'+g.id)
        const start=Number(phase)
        a.config.pose=p.id
        a.fitting=null
        if(g)a.reaction={...g,at:start}
        else startFitting(a,type,start)
        const seconds=g?.seconds||fittingTimes[type]
        let prev,peak=0,spike='',time=0,dist=0,err=0
        for(let j=0;j<=frames;j++){
          a.pose(start+j*seconds/frames)
          const row=joints.map(k=>[a.bones[k].getWorldPosition(v).clone(),a.bones[k].getWorldQuaternion(q).clone()])
          if(prev)row.forEach(([point,rot],k)=>{
            const angle=rot.angleTo(prev[k][1])
            const displacement=point.distanceTo(prev[k][0])
            if(!Number.isFinite(angle+displacement))throw Error(id+' invalid joint '+j)
            if(angle>peak){peak=angle;spike=joints[k];time=j}
            if(angle>.5||displacement>.098)err++
            dist=Math.max(dist,displacement)
          })
          prev=row
        }
        a.fitting=a.reaction=a.queued=null
        const row={id,time,spike,angle:+peak.toFixed(4),distance:+dist.toFixed(4),err}
        rows.push(row)
        if(err)console.log(id,time,spike,row.angle,row.distance)
      }
    }
    if(output)await writeFile(output,JSON.stringify(rows))
  }
}
console.log('Total',rows.length,'spikes',rows.filter(r=>r.err).length,'max angle',Math.max(...rows.map(r=>r.angle)),'max step',Math.max(...rows.map(r=>r.distance)))

assert.ok(rows.length,'No transitions matched')
assert.equal(rows.filter(row=>row.err).length,0,'Discontinuity in wrist, shoulder or foot motion')
