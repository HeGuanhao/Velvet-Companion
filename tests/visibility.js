import * as T from 'three'
import assert from 'node:assert/strict'
import {wornUpper} from '../src/shirts.js'
import {tops} from '../src/catalog.js'
import {garments} from '../src/garments.js'
import {presets} from '../src/looks.js'
import {poses} from '../src/poses.js'

// Orthographic depth pass in mesh coordinates. Sample actual posed faces,
// including long triangles and stitched UV islands. Exclude intentionally
// bare midriffs, décolletage and armholes in bind space, before rotation.
function bake(mesh,zone){
  const g=mesh.geometry,p=g.attributes.position,ix=g.index.array
  const out=new Float32Array(p.count*3),used=new Uint8Array(p.count),tri=[]
  const v=new T.Vector3()
  function visit(i){
    if(!used[i]){
      mesh.getVertexPosition(i,v).toArray(out,i*3)
      used[i]=1
    }
    tri.push(i*3)
  }
  for(let i=0;i<ix.length;i+=3){
    const a=ix[i],b=ix[i+1],c=ix[i+2]
    if(zone&&(!zone(p,a)||!zone(p,b)||!zone(p,c)))continue
    visit(a);visit(b);visit(c)
  }
  return {out,tri,used,cull:!!zone&&mesh.material.side===T.FrontSide}
}

const n=288,ppm=500
function depth({out,tri,used,cull},angle,buffer){
  const sin=Math.sin(angle),cos=Math.cos(angle),p=new Float32Array(out.length)
  for(let j=0;j<used.length;j++)if(used[j]){
    const i=j*3,x=out[i],z=out[i+2]
    p[i]=(cos*x+sin*z)*ppm+n*.5
    p[i+1]=(out[i+1]-1.2)*ppm+n*.5
    p[i+2]=z*cos-x*sin
  }
  for(let i=0;i<tri.length;i+=3){
    const a=tri[i],b=tri[i+1],c=tri[i+2]
    const ax=p[a],ay=p[a+1],az=p[a+2]
    const lx=Math.max(0,Math.ceil(Math.min(ax,p[b],p[c])))
    const rx=Math.min(n-1,Math.floor(Math.max(ax,p[b],p[c])))
    const ly=Math.max(0,Math.ceil(Math.min(ay,p[b+1],p[c+1])))
    const ry=Math.min(n-1,Math.floor(Math.max(ay,p[b+1],p[c+1])))
    if(rx<lx||ry<ly)continue
    const bx=p[b]-ax,by=p[b+1]-ay,cx=p[c]-ax,cy=p[c+1]-ay,det=bx*cy-by*cx
    if((cull&&det<=0)||Math.abs(det)<1e-8)continue
    for(let y=ly;y<=ry;y++)for(let x=lx;x<=rx;x++){
      const u=((x-ax)*cy-(y-ay)*cx)/det,w=((y-ay)*bx-(x-ax)*by)/det
      if(u<-.00001||w<-.00001||u+w>1.00001)continue
      const z=az+u*(p[b+2]-az)+w*(p[c+2]-az)
      buffer[y*n+x]=Math.max(buffer[y*n+x],z)
    }
  }
}

// Trace the top silhouette of the front panel near the collar. A V-shaped
// opening intentionally exposes skin higher than this line. The traced
// position is computed before posing, independently of the depth check.
function neckline(g,span=60){
  const p=g.attributes.clothOrigin,ix=g.index.array
  const height=new Float32Array(2*span+1)
  for(let i=0;i<ix.length;i+=3)for(let j=0;j<3;j++){
    const a=ix[i+j],b=ix[i+(j+1)%3]
    const u=p.getX(a)*1000+span,v=p.getX(b)*1000+span
    if(Math.abs(v-u)<.00001)continue
    const first=Math.max(0,Math.ceil(Math.min(u,v))),last=Math.min(span*2,Math.floor(Math.max(u,v)))
    for(let x=first;x<=last;x++){
      const t=(x-u)/(v-u)
      if(p.getZ(a)*(1-t)+p.getZ(b)*t<.034)continue
      height[x]=Math.max(height[x],p.getY(a)*(1-t)+p.getY(b)*t)
    }
  }
  // At a three-quarter angle skin beside a V can be seen through the
  // opening. Keep the lower of its centre and local edges within the bib.
  const tip=height[span]||Infinity
  return x=>Math.min(Math.abs(x)<.049?tip:Infinity,height[Math.round(x*1000)+span]||Infinity)
}

// Looking straight up a sleeve shows skin by design. Instead cast from
// both sides perpendicular to the posed upper arm. Keep the test strip
// inside the sewn cuff but wide enough to see unmasked skin underneath.
function sleeveWindow(actor,g,side){
  const start=actor.rest[side+'Arm'].point
  const axis=actor.rest[side+'ForeArm'].point.clone().sub(start).normalize()
  const p=g.attributes.position,point=new T.Vector3()
  const cuff=g.userData.openings.find(o=>!o.neck&&!o.hem&&p.getX(o.row[0])*start.x>0)
  assert(cuff,'missing cuff on '+side)
  const end=Math.min(...cuff.row.map(i=>point.fromBufferAttribute(p,i).sub(start).dot(axis)))
  return (body,i)=>{
    if(body.getX(i)*start.x<=0)return false
    point.fromBufferAttribute(body,i).sub(start)
    const h=point.dot(axis)
    return h>.034&&h<end-.008&&point.addScaledVector(axis,-h).length()<.059
  }
}

async function checkSleeves(a,skin,cover){
  const sides=['Left','Right']
  const arm=new T.Vector3(),elbow=new T.Vector3()
  let sampled=0,views=0
  for(const gender of [0,1])for(const [top] of tops[gender]){
    if(!garments[top].shortSleeve)continue
    const look=presets[gender]
    for(const build of [-1,0,1]){
      await a.dress({...look,build,waistFit:build,clothes:[top,...look.clothes.slice(1)]})
      const {g,mesh}=a.fabric[0]
      const windows=sides.map(side=>sleeveWindow(a,g,side))
      const before=sampled
      for(const {id} of poses){
        a.config.pose=id
        a.pose(.32)
        a.root.updateMatrixWorld(true)
        const layers=[mesh,a.edging].filter(Boolean).map(m=>bake(m))
        for(const [j,side] of sides.entries()){
          const body=bake(a.root.getObjectByName('body'),windows[j])
          a.bones[side+'Arm'].getWorldPosition(arm)
          a.bones[side+'ForeArm'].getWorldPosition(elbow).sub(arm)
          const yaw=Math.atan2(elbow.z,elbow.x)
          for(const angle of [yaw,yaw+Math.PI]){
            skin.fill(-Infinity)
            cover.fill(-Infinity)
            depth(body,angle,skin)
            for(const layer of layers)depth(layer,angle,cover)
            for(let k=0;k<skin.length;k++){
              if(skin[k]===-Infinity)continue
              if(skin[k]>cover[k]+.0003)assert.fail([top,build,id,side,'exposed sleeve',k].join('/'))
              sampled++
            }
            views++
          }
        }
      }
      assert(sampled>before,top+' missing skin just inside cuff')
    }
  }
  console.log('Short sleeves',views,'views,',sampled,'samples')
}

export async function checkVisibility(a){
  let views=0,rays=0,leaks=0
  const torso=new Float32Array(n*n),cover=new Float32Array(n*n)
  for(const gender of [0,1])for(const [top] of tops[gender]){
    const c=presets[gender],cut=garments[top]
    let hits=0,lit=0,worst=0,label=''
    for(const build of [-1,1]){
      await a.dress({...c,build,waistFit:-build,clothes:[top,...c.clothes.slice(1)]})
      const y=a.rest.Neck.point.y
      const low=cut.cut==='crop'&&!cut.extend?1.181:y-.295
      // An asymmetric neckline extends past the old 60 mm central bib.
      // Trace the entire front including the exposed shoulder.
      const rim=neckline(a.fabric[0].g,cut.neckShape?135:60)
      if(cut.sleeve){
        // A closed, wrist-length jacket can have no torso skin left to
        // sample. Also check the opaque garment itself for missing faces.
        a.config.pose='idle'
        a.pose(.25)
        const shell=bake(a.fabric[0].mesh)
        for(const yaw of [0,Math.PI]){
          cover.fill(-Infinity)
          depth(shell,yaw,cover)
          for(let j=84;j<=157;j++)for(let i=n/2-46;i<=n/2+46;i++)
            assert(cover[j*n+i]>.004,top+' opening through the bodice '+[build,yaw,i,j].join('/'))
        }
      }
      if(cut.openChest){
        // Depth against masked skin alone cannot catch a missing strip of
        // chest: both meshes could be absent, exposing the dark inner back.
        a.config.pose='idle'
        a.pose(.25)
        cover.fill(-Infinity)
        for(const mesh of [a.root.getObjectByName('body'),...wornUpper(a)]){
          if(mesh)depth(bake(mesh),0,cover)
        }
        const bottom=Math.ceil((y-cut.openChest+.015-1.2)*ppm+n*.5)
        const end=Math.floor((y-.041-1.2)*ppm+n*.5)
        assert(bottom>=0&&end<n&&end-bottom>20)
        for(let j=bottom;j<=end;j++)for(let i=n/2-11;i<=n/2+11;i++)
          assert(cover[j*n+i]>.023,top+' hole in open front '+[build,i,j].join('/'))
      }
      const zone=(p,i)=>{
        const x=p.getX(i),h=p.getY(i)
        if(Math.abs(x)>=(cut.sleeveless?.11:.135)||h<=low||h>=y-(cut.sleeveless?.178:.101))return false
        return p.getZ(i)<.035||h<rim(x)-.012
      }
      for(const pose of ['idle','hip','salute','sit']){
        a.config.pose=pose
        a.pose(.8)
        const skin=bake(a.root.getObjectByName('body'),zone)
        if(!skin.tri.length)continue
        const cloth=wornUpper(a).map(m=>bake(m))
        for(const yaw of [0,-.91,.91,Math.PI]){
          torso.fill(-Infinity);cover.fill(-Infinity)
          depth(skin,yaw,torso)
          for(const m of cloth)depth(m,yaw,cover)
          let visible=0
          for(let i=0;i<torso.length;i++)if(torso[i]>-Infinity){
            hits++
            if(torso[i]>cover[i]+.0003)visible++
          }
          if(visible>worst){worst=visible;label=[build,pose,yaw].join('/')}
          views++
          lit+=visible
        }
      }
    }
    assert.equal(worst,0,top+' exposed torso, '+label+' ('+worst+' pixels)')
    if(cut.layer==='short'&&!cut.sleeve)assert(hits>0,top+' no exposed-body test samples')
    rays+=hits
    leaks+=lit
  }
  assert(rays>100000&&views>0)
  console.log('Torso depth checks',views,'views,',rays,'samples,',leaks,'uncovered')
  await checkSleeves(a,torso,cover)
}
