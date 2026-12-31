import {clothLOD} from '../src/clothLOD.js'
import assert from 'node:assert/strict'
import * as T from 'three'
import {garments} from '../src/garments.js'
import {presets} from '../src/looks.js'
import {shoes} from '../src/catalog.js'
import {Actor} from '../src/actors.js'

// Against the triangulated seated skirt, cast short horizontal rays from
// a point inside the hip. Group candidate triangles by millimetre of rise.
function checkTuckedHem(a){
  clothLOD(a,true,false)
  a.root.updateMatrixWorld(true)
  const blouse=a.fabric[0].detail.shell
  const shell=a.seatSkirt.geometry
  const edge=shell.attributes.position.getY(0)
  const limit=edge-.13
  const bins=Array.from({length:131},()=>[])
  const tri=shell.index.array,pos=shell.attributes.position
  const p=i=>new T.Vector3().fromBufferAttribute(pos,i)
  for(let i=0;i<tri.length;i+=3){
    const x=p(tri[i]),y=p(tri[i+1]),z=p(tri[i+2])
    const lo=Math.max(0,Math.floor(1000*(Math.min(x.y,y.y,z.y)-limit)))
    const hi=Math.min(130,Math.floor(1000*(Math.max(x.y,y.y,z.y)-limit)))
    if(lo>hi)continue
    const face=[x,y,z]
    for(let j=lo;j<=hi;j++)bins[j].push(face)
  }
  const ray=new T.Ray(),pt=new T.Vector3(),hit=new T.Vector3()
  let worst=-.5,count=0,which=-1
  const f=blouse.geometry.attributes.clothFrame
  for(const i of new Set(blouse.geometry.index.array)){
    if(f&&f.getW(i)>.29)continue
    if(blouse.geometry.attributes.position.getY(i)>edge+.037)continue
    blouse.getVertexPosition(i,pt)
    if(pt.y<limit||pt.y>edge-.012||Math.abs(pt.x)>.225)continue
    ray.origin.set(a.rest.Hips.point.x,pt.y,.024)
    ray.direction.subVectors(pt,ray.origin)
    const r=ray.direction.length()
    if(r<.065||r>.236)continue
    ray.direction.normalize()
    let d=0
    for(const face of bins[Math.floor(1000*(pt.y-limit))]){
      if(ray.intersectTriangle(face[0],face[1],face[2],false,hit))d=Math.max(d,ray.origin.distanceTo(hit))
    }
    if(d<.047)continue
    count++
    if(r-d>worst){
      worst=r-d
      which=i
    }
  }
  const key=a.config.clothes.join('/')+' build='+a.config.build+' waist='+a.config.waistFit
  assert(count>100,'No tucked hem samples '+key)
  assert(worst<=0,'Tucked vertex '+which+' sticks out by '+(worst*1000).toFixed(2)+' mm '+key)
  return count
}

export async function checkSeatedHems(pkg){
  const actor=new Actor(pkg)
  const tops=Object.values(garments).filter(g=>g.gender===0&&g.layer==='tucked')
  const skirts=Object.values(garments).filter(g=>g.gender===0&&g.closed)
  let pairs=0,points=0
  for(const [build,waistFit] of [[0,0],[1,1],[-1,-1],[1,-1],[-1,1]]){
    for(const top of tops){
      for(const bottom of skirts){
        await actor.dress({...structuredClone(presets[0]),pose:'sit',
          clothes:[top.id,bottom.id,shoes[0][0]],build,waistFit})
        actor.pose(2.25)
        points+=checkTuckedHem(actor)
        pairs++
      }
    }
  }
  assert(pairs>=150)
  console.log('Seated waistbands checked',pairs,'combinations and',points,'buried points')
}
