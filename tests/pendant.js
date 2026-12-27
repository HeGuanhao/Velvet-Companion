import assert from 'node:assert/strict'
import {Matrix4,Ray,Vector3} from 'three'
import {wornUpper} from '../src/shirts.js'
import {tops} from '../src/catalog.js'
import {presets} from '../src/looks.js'

// Cast against the actual skinned triangles, including trim added after fitting.
// Coordinates here are in the necklace's own millimetres. The return over the
// back of the neck is intentionally behind the throat and is not a front ray.
function checkChain(a,label){
  const pendant=a.jewelry.pendant
  const toLocal=pendant.matrixWorld.clone().invert()
  const band=new Map()
  for(const mesh of [a.root.getObjectByName('body'),...wornUpper(a)]){
    if(!mesh)continue
    const mat=new Matrix4().multiplyMatrices(toLocal,mesh.matrixWorld)
    const {attributes:{position:p},index:{array:ix}}=mesh.geometry
    const pos=[]
    const point=i=>pos[i]??=mesh.getVertexPosition(i,new Vector3()).applyMatrix4(mat)
    for(let i=0;i<ix.length;i+=3){
      const k=ix[i],h=p.getY(k)-a.eyeY
      if(Math.abs(p.getX(k))>.16||h>-.058||h<-.395||p.getZ(k)<-.036)continue
      const u=point(k),v=point(ix[i+1]),w=point(ix[i+2])
      const l=Math.min(u.x,v.x,w.x),r=Math.max(u.x,v.x,w.x)
      if(l>68||r<-68)continue
      const tri={u,v,w,l,r}
      const lo=Math.floor(Math.min(u.y,v.y,w.y)/10),hi=Math.floor(Math.max(u.y,v.y,w.y)/10)
      for(let j=lo;j<=hi;j++){
        if(!band.has(j))band.set(j,[])
        band.get(j).push(tri)
      }
    }
  }
  const ray=new Ray(new Vector3(),new Vector3(0,0,1))
  const hit=new Vector3()
  let count=0
  for(const piece of pendant.children){
    const path=piece.geometry?.parameters?.path
    if(!path||path.points.length<40)continue
    for(let i=7;i<path.points.length-7;i+=.5){
      const p=path.getPoint(i/(path.points.length-1))
      ray.origin.copy(p)
      let sampled=false
      for(const {u,v,w,l,r} of band.get(Math.floor(p.y/10))||[]){
        if(p.x<l||p.x>r)continue
        assert(!ray.intersectTriangle(u,v,w,false,hit),label+' necklace hidden at '+i)
        sampled=true
      }
      if(sampled)count++
    }
  }
  assert(count>180,label+' insufficient front samples')
  return count
}

export async function checkNecklaces(actor,gender){
  let count=0
  for(const [id] of tops[gender])for(const build of [-.98,0,.97]){
    const c={...presets[gender],necklace:true,chainStyle:'double',build,clothes:[id,...presets[gender].clothes.slice(1)]}
    await actor.dress(c)
    for(const pose of ['idle','hip','sit','salute','runway']){
      c.pose=pose
      actor.pose(.48)
      count+=checkChain(actor,[id,build,pose].join(' '))
    }
  }
  console.log('项链正面遮挡',gender,count,'处')
}
