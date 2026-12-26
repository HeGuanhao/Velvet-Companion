import {MathUtils, Vector3, Mesh, BufferGeometry, Float32BufferAttribute, MeshStandardMaterial, DoubleSide, CatmullRomCurve3} from 'three'
import {poseFor} from './poses.js'

const {smoothstep,lerp,clamp}=MathUtils
// Authoring sliders are normalized. Products reference an id, never a mesh copy.
export const shapes=[
  {id:'slim',name:'纤细',build:-.9,waist:-.3},
  {id:'classic',name:'自然',build:0,waist:0},
  {id:'curve',name:'曲线',build:.55,waist:-.92},
  {id:'full',name:'丰盈',build:.93,waist:.45},
  {id:'model',name:'秀场',build:-.42,waist:-.8,product:'body-model'}
]
export function dimensions(c){
  const k=clamp(c.build||0,-1,1), w=clamp(c.waistFit||0,-1,1)
  return {gain:k*(k<0 ? .105:.156),waist:w*.07}
}

// Apply native shoulder and back morphs before fitting proxies so shoulder
// anchors move along with the body. Keep the editing state independent.
export function physique(c){
  if(!c.gender)return c
  const t=clamp(c.taper??.76,0,1)
  return {...c,detail:{...c.detail,
    shoulders:(c.detail.shoulders||0)+.16*t,
    vShape:(c.detail.vShape||0)+.52*t,
    waist:(c.detail.waist||0)-.14*t}}
}

// Cut in at the natural waist. The hem eases back out over the hip; sleeves,
// hands, neck and collar are outside the field. Each garment starts with
// different amounts of spare fabric, especially the utility jacket.
const tailoring={
  top_shirt:  [.012,.01],
  top_crew:   [.026,.022],
  top_jacket: [.102,.072],
  top_suit:   [.067,.041],
  top_cable:  [.032,.021],
  top_tux:    [.049,.035],
}
function contour(p,hip,neck,t,cut){
  const h=(p.y-hip)/(neck-hip), x=Math.abs(p.x)
  if(h<-.4||h>1.046||x>.386)return
  const core=1-smoothstep(x,.212,.291)
  const belt=Math.exp(-Math.pow((h-.176)/.271,2))*core
  const chest=smoothstep(h,.245,.616)*(1-smoothstep(h,.68,1.01))
  const shoulder=smoothstep(x,.116,.22)*(1-smoothstep(x,.256,.386))*smoothstep(h,.41,.72)
  const trim=cut?t*core*(1-smoothstep(h,.18,.68)):0
  const width=t*(.072*chest*core+.049*shoulder-.093*belt)
  p.x*=1+width-trim*(cut?.[0]||0)
  p.z=.025+(p.z-.025)*(1+t*(.065*chest*core-.116*belt)-trim*(cut?.[1]||0))
  // A small convexity on each side of the sternum keeps a fitted cotton
  // tee from reading as a flat plane. Use the same displacement on skin.
  p.z+=.011*t*Math.exp(-Math.pow((x-.091)/.074,2)-Math.pow((h-.624)/.126,2))*smoothstep(p.z,.059,.13)
}

// Ray from the torso centre through a garment vertex. Intersect the full base
// mesh (including triangles masked by clothes) with that vertex's height plane.
function torsoSection(actor,upper=1.12){
  const pos=actor.root.getObjectByName('body').geometry.attributes.position
  const index=actor.baseIndex
  const bands=new Map()
  const read=i=>new Vector3().fromBufferAttribute(pos,i)
  for(let j=0;j<index.length;j+=3){
    const a=index[j],b=index[j+1],c=index[j+2]
    if(pos.getY(a)<.75||pos.getY(a)>upper||Math.abs(pos.getX(a))>.223)continue
    const tri=[read(a),read(b),read(c)]
    const low=Math.min(tri[0].y,tri[1].y,tri[2].y),high=Math.max(tri[0].y,tri[1].y,tri[2].y)
    for(let row=Math.floor(low*100);row<=Math.floor(high*100);row++){
      if(!bands.has(row))bands.set(row,[])
      bands.get(row).push(tri)
    }
  }
  return (x,y,z)=>{
    const centre=.024,dx=x,dz=z-centre
    let scale=0
    for(const tri of bands.get(Math.floor(y*100))||[]){
      let start=false,ax=0,az=0
      for(let k=0;k<3;k++){
        const p=tri[k],q=tri[(k+1)%3]
        if((p.y>y)===(q.y>y))continue
        const s=(y-p.y)/(q.y-p.y)
        const bx=lerp(p.x,q.x,s),bz=lerp(p.z,q.z,s)-centre
        if(!start){start=true;ax=bx;az=bz;continue}
        const den=dx*(bz-az)-dz*(bx-ax)
        if(Math.abs(den)<1e-10)continue
        const ratio=(ax*bz-az*bx)/den
        const edge=(ax*dz-az*dx)/den
        if(edge>=-.00001&&edge<=1.00001&&ratio>scale)scale=ratio
      }
    }
    return scale
  }
}
function waistband(actor,mesh,radius){
  const p=mesh.geometry.attributes.position
  const jeans=mesh.name.endsWith('jeans'), skirt=mesh.name.endsWith('pencil')
  const shorts=mesh.name.endsWith('shorts')
  const ring=[]
  const top=Math.max(...Array.from(new Set(mesh.geometry.index.array),i=>p.getY(i)))
  for(const i of new Set(mesh.geometry.index.array)){
    let x=p.getX(i), y=p.getY(i), z=p.getZ(i)
    if(jeans&&y<.38){
      const a=1+.31*(1-smoothstep(y,.1,.38))
      const center=Math.sign(x)*(.16-.055*y)
      p.setXYZ(i,center+(x-center)*a,y-.021*(a-1)*3,(z-.028)*a+.028)
      continue
    }
    if(shorts&&y<.87){
      const f=1-smoothstep(y,.766,.87)
      p.setXYZ(i,x*(1+.065*f),y-.065*f,.022+(z-.022)*(1+.115*f))
    }
    if(y<.818)continue
    const d=top-y,blend=1-smoothstep(d,.052,.126)
    if(!blend)continue
    const newY=y+(jeans ? .048:skirt ? .012:.021)*blend
    const r=radius(x,newY,z), len=Math.hypot(x,z-.024)
    if(r<.58||r>1.45||len<.02)continue
    const ease=skirt ? .008:jeans ? .005+.0009*smoothstep(.024-z,.015,.045):.007
    const seam=1-smoothstep(d,.041,.115)
    const yoke=jeans?.0032*smoothstep(.024-z,.029,.092)*smoothstep(d,.028,.053):0
    const target=r+(ease+yoke+.003*(1-seam))/len
    const scale=lerp(1,Math.max(target,lerp(1,target,seam)),blend)
    p.setXYZ(i,x*scale,newY,.024+(z-.024)*scale)
    if(d<.036)ring.push({i,body:[x*r,newY,.024+(z-.024)*r]})
  }
  return ring
}

// Use a single continuous deformation field for all layers. The same point
// maps to the same new position on the body, a garment or a decorative trim.
export function reshapePoint(p,yHip,yNeck,gain,waist){
  const h=(p.y-yHip)/(yNeck-yHip)
  const field=smoothstep(h,-1.57,-.22)*(1-smoothstep(h,.46,1))
  const belt=Math.exp(-Math.pow((h-.29)/.27,2))
  const arm=smoothstep(Math.abs(p.x),.20,.32)
  const stretch=gain*field+waist*belt
  const edge=1/(1+Math.pow(Math.abs(p.x)/.29,5))
  p.x=p.x*(1+stretch*edge)+Math.sign(p.x)*arm*gain*.085
  const pivot=arm*.057+.023
  p.z=pivot+(p.z-pivot)*(1+1.27*stretch*edge)
  return p
}

// Keep the belt and the covered skin on the same joint chain. A raised knee
// must not pull one side of the belt down with the front of the thigh.
function bindWaist(actor,mesh){
  const g=mesh.geometry
  if(!g.userData.sourceWeights){
    const {skinIndex,skinWeight}=g.attributes
    g.userData.sourceWeights={skinIndex,skinWeight}
    // Some assets share the source buffers between the two characters.
    g.setAttribute('skinWeight',skinWeight.clone())
    g.setAttribute('skinIndex',skinIndex.clone())
  }
  const {position:p,skinIndex:ids,skinWeight:weights}=g.attributes
  const src=g.userData.sourceWeights
  const hip=actor.rest.Hips.point.y
  const hipId=actor.avatar.bones.indexOf(actor.bones.Hips)
  const spineId=actor.avatar.bones.indexOf(actor.bones.Spine)
  for(let i=0;i<p.count;i++){
    const d=p.getY(i)-hip
    const x=Math.abs(p.getX(i))
    if(d<-.16||d>.162||x>.235)continue
    const a=smoothstep(d,-.156,-.012)*(1-smoothstep(d,.096,.162))
    const f=smoothstep(d,.02,.166)
    const mixed=new Map([[hipId,a*(1-f)],[spineId,a*f]])
    for(let k=i*4;k<i*4+4;k++){
      const id=src.skinIndex.array[k]
      mixed.set(id,(mixed.get(id)||0)+(1-a)*src.skinWeight.array[k])
    }
    const sorted=[...mixed].sort((a,b)=>b[1]-a[1]).slice(0,4)
    const total=sorted.reduce((s,q)=>s+q[1],0)
    for(let k=0;k<4;k++){
      ids.array[i*4+k]=sorted[k]?.[0]||0
      weights.array[i*4+k]=(sorted[k]?.[1]||0)/total
    }
  }
  ids.needsUpdate=weights.needsUpdate=true
}
// The two edges of the imported centre-back vent have separate skin
// bindings. Pair their matching rows after shortening this fitted jacket.
// Keep the two UV islands and blend the edge normals to hide the join.
const jacketSeam=[
  [13079,13384],[12807,13094],[12808,13093],[12809,13092],
  [12997,13289],[12998,13288],[13009,13301],[13010,13300],
  [13081,13372],[13066,13361],[13067,13360],[13050,13342]
]
function closeJacket(garment){
  const {position:p,skinWeight:w,skinIndex:b,normal:n}=garment.geometry.attributes
  const v=new Vector3()
  for(const [left,right] of jacketSeam){
    const y=(p.getY(left)+p.getY(right))*.5,z=(p.getZ(left)+p.getZ(right))*.5
    p.setXYZ(left,0,y,z)
    p.setXYZ(right,0,y,z)
    v.set(n.getX(left)+n.getX(right),n.getY(left)+n.getY(right),n.getZ(left)+n.getZ(right)).normalize()
    n.setXYZ(left,v.x,v.y,v.z)
    n.setXYZ(right,v.x,v.y,v.z)
    b.copyAt(right,b,left)
    w.copyAt(right,w,left)
  }
  for(const i of new Set(garment.geometry.index.array)){
    const x=p.getX(i),y=p.getY(i)
    if(Math.abs(x)>.071||p.getZ(i)>-.02||y>1.084)continue
    const a=(1-smoothstep(Math.abs(x),.03,.071))*(1-smoothstep(y,.955,1.084))
    v.fromBufferAttribute(n,i).lerp(new Vector3(x*4.2,-.48,-1),a).normalize()
    n.setXYZ(i,v.x,v.y,v.z)
  }
  p.needsUpdate=n.needsUpdate=b.needsUpdate=w.needsUpdate=true
}

export function fitLayers(actor){
  const {root,config,male,rest}=actor
  const {gain,waist}=dimensions(config)
  const base=root.getObjectByName('body')
  const bottom=root.getObjectByName('clothes-'+config.clothes[1])
  if(config.clothes[0]==='top_crop'){
    // The imported sports top hides a crew-neck region. Restore triangles
    // to the edge of this lower neckline, including its UV seam.
    const g=base.geometry,p=g.attributes.position
    const indices=Array.from(g.index.array),kept=new Set()
    for(let i=0;i<indices.length;i+=3)kept.add(indices[i]+','+indices[i+1]+','+indices[i+2])
    const ix=actor.baseIndex
    for(let i=0;i<ix.length;i+=3){
      const v=ix[i]
      if(p.getY(v)<actor.eyeY-.257||p.getY(v)>actor.eyeY-.125||Math.abs(p.getX(v))>.084)continue
      if(!kept.has(v+','+ix[i+1]+','+ix[i+2]))indices.push(v,ix[i+1],ix[i+2])
    }
    g.setIndex(indices)
  }
  actor.bottom=bottom
  bottom.visible=true
  if(actor.seatSkirt)actor.seatSkirt.visible=false
  const garment=root.getObjectByName('clothes-'+config.clothes[0])
  const cami=config.clothes[0]==='top_cami'
  const radius=male?null:torsoSection(actor,cami?1.34:1.12)
  actor.ring=male?[]:waistband(actor,bottom,radius)
  if(cami){
    const p=garment.geometry.attributes.position
    const {skinIndex}=garment.geometry.attributes
    const spine=actor.avatar.bones.indexOf(actor.bones.Spine2)
    for(const i of new Set(garment.geometry.index.array)){
      const x=p.getX(i),y=Math.max(1.01,p.getY(i)),z=p.getZ(i)
      if(y>1.281)continue
      // A nearby arm is not part of the torso cross-section. Keep the
      // bodice on the ribcage when a hand lifts away from the side.
      for(let k=i*4;k<i*4+4;k++){
        const joint=actor.avatar.bones[skinIndex.array[k]]
        if(/Arm/.test(joint?.name))skinIndex.array[k]=spine
      }
      const len=Math.hypot(x,z-.024),r=radius(x,y,z)
      const gap=.009+.012*smoothstep(y,1.047,1.19)
      const weight=(1-smoothstep(y,1.17,1.276))*.73
      if(r<.57||r>1.37||len<.045)continue
      const scale=Math.min(1.045,Math.max(lerp(1,r+gap/len,weight),r+.006/len))
      p.setXYZ(i,x*scale,y,.024+(z-.024)*scale)
    }
  }
  // Tuck a fitted tee or blouse just inside the actual waistband, including
  // the hollow of the back. Only the hidden strip descends below the belt.
  if(!male&&/tee|blouse/.test(garment.name)){
    const p=garment.geometry.attributes.position
    const rim=Math.max(...actor.ring.map(q=>q.body[1]))
    for(const i of new Set(garment.geometry.index.array)){
      const x=p.getX(i),y=p.getY(i),z=p.getZ(i)
      if(y>rim+.057||Math.abs(x)>.215)continue
      const r=radius(x,y,z)
      if(r<.47||r>1.39)continue
      const f=lerp(Math.min(1,r+.003),1,smoothstep(y,rim-.011,rim+.057))
      p.setXYZ(i,x*f,y,.024+(z-.024)*f)
    }
  }
  // The top edge of a trouser or skirt is sewn underneath these outer
  // layers. Trim only the permanently covered portion of the lining.
  const covered={top_cable:.97,top_shirt:.991,top_crew:.996,top_jacket:.99,top_suit:.991,
    top_blazer:.962,top_longcoat:.98,top_tux:1.003}[config.clothes[0]]
  if(covered){
    const g=bottom.geometry,p=g.attributes.position,visible=[],index=g.index.array
    for(let j=0;j<index.length;j+=3){
      const a=index[j],b=index[j+1],c=index[j+2]
      const back=p.getZ(a)+p.getZ(b)+p.getZ(c)<0
      const limit=back&&config.clothes[0]==='top_blazer'?.931:covered
      if(Math.min(p.getY(a),p.getY(b),p.getY(c))>limit)continue
      if(back&&config.clothes[0]==='top_blazer'&&(p.getY(a)+p.getY(b)+p.getY(c))/3>.927)continue
      visible.push(a,b,c)
    }
    actor.lining={geometry:g,full:g.index}
    g.setIndex(visible)
  }
  const yHip=rest.Hips.point.y,yNeck=rest.Neck.point.y
  // Sample the undeformed body before changing its vertices. A fitted
  // jacket follows the new height of its hem rather than the seat width
  // at the original length of the coat.
  if(config.clothes[0]==='top_blazer'){
    const p=garment.geometry.attributes.position
    for(const i of new Set(garment.geometry.index.array)){
      const x=p.getX(i),y=p.getY(i),z=p.getZ(i)
      if(y>=1.053||Math.abs(x)>.238)continue
      const h=.103*clamp((1.008-y)/.216,0,1)
      const r=radius(x,y+h,z),len=Math.hypot(x,z-.024)
      if(r<.48||r>1.44||len<.045)continue
      const ease=.015+.005*smoothstep(.024-z,.043,.124)
      const f=lerp(1,r+ease/len,.92*(1-smoothstep(y,.89,1.05)))
      const rear=(1-smoothstep(Math.abs(x),.008,.061))*(1-smoothstep(z,-.064,-.026))
      const seam=rear*(1-smoothstep(y,.963,1.05))
      const smoothBack=.024-.128*radius(.048,y+h,-.104)-.027
      p.setXYZ(i,x*f,y+h,lerp(.024+(z-.024)*f,smoothBack-.004,seam))
    }
  }
  const warp=p=>reshapePoint(p,yHip,yNeck,gain,waist)
  actor.ring.forEach(s=>{s.body=warp(new Vector3(...s.body))})
  const visibleCalf=/pencil|shorts/.test(config.clothes[1])
  const pt=new Vector3()
  const t=clamp(config.taper??.76,0,1)
  const visited=new Set()
  for(const mesh of root.children){
    if(!mesh.visible||!mesh.isMesh||mesh===actor.hair||mesh===actor.footwear||mesh.name==='portrait'||visited.has(mesh.geometry))continue
    visited.add(mesh.geometry)
    const p=mesh.geometry.attributes.position
    const top=mesh.name.startsWith('clothes-top_')
    const cut=top?tailoring[mesh.name.slice(8)]:null
    const shoes=mesh.name.startsWith('clothes-shoes')
    if(mesh===base||mesh===bottom||top)bindWaist(actor,mesh)
    for(let i=0;i<p.count;i++){
      pt.fromBufferAttribute(p,i)
      const {x,y,z}=pt
      if(male&&config.hair!=='ponytail01'&&mesh.name.startsWith('hair-')){
        // Ease the short undercut into the nape. The imported cap extends
        // several centimetres beyond the head where the neckline narrows.
        const h=actor.eyeY-y, back=actor.eyes.geometry.boundingBox.max.z-z
        const f=smoothstep(h,.009,.092)*smoothstep(back,.128,.184)
        const bound=.169+.014*(1-smoothstep(h,.033,.073))-.009*Math.pow(x/.035,2)
        pt.z+=f*Math.max(0,back-bound)*.877
        pt.x*=1-.058*f
      }
      if(mesh===base&&!male&&bottom.name.endsWith('jeans')&&y>.883&&y<1.018&&Math.abs(x)<.213){
        // Compress the hidden skin just under the band. At the actual rim
        // this fades out so the fabric still follows the waist closely.
        const f=(1-smoothstep(y,.969,1.014))*smoothstep(.024-z,.008,.057)
        pt.x*=1-.047*f
        pt.z+=.008*f
      }
      if(mesh===bottom&&y<.225&&!visibleCalf){
        const joint=(x>0?'Left':'Right')+'Foot'
        const ankle=rest[joint].point, scale=male?1:.864
        const t=(y-ankle.y)/scale
        const f=1-smoothstep(t,.017,.131)
        const dx=(x-ankle.x)/scale,dz=(z-ankle.z)/scale
        const radius=Math.hypot(dx/.056,(dz+.002)/.075)
        if(f>0&&radius>.18){
          const spread=lerp(1,1/radius,f*.92)
          pt.x=ankle.x+scale*dx*spread
          pt.z=ankle.z+scale*dz*spread
          pt.y+=scale*f*(.012+.018*smoothstep(dz,-.061,.086))
          // Blend the hem towards the foot as the ankle bends in a pose.
          const {skinIndex,skinWeight}=mesh.geometry.attributes
          const footId=actor.avatar.bones.indexOf(actor.bones[joint])
          const legId=actor.avatar.bones.indexOf(actor.bones[joint.replace('Foot','Leg')])
          const w=.81*f
          skinIndex.setXYZW(i,footId,legId,0,0)
          skinWeight.setXYZW(i,w,1-w,0,0)
        }
      }
      if(mesh===base&&visibleCalf&&y<.227){
        const centre=rest[(x>0?'Left':'Right')+'Foot'].point
        const padding=1-.14*(1-smoothstep(y,.192,.227))
        pt.x=centre.x+(x-centre.x)*padding
        pt.z=centre.z+(z-centre.z)*padding
      }
      if(shoes&&y>.086&&!visibleCalf){
        const scale=1-.38*smoothstep(y,.085,.13)
        const center=Math.sign(x)*(male ? .19:.151)
        pt.x=center+(x-center)*scale
        pt.z=(z-.025)*scale+.025
      }
      // Keep upper arms inside the sleeve across the full shoulder slider.
      // Fade before the exposed elbow and preserve the bare arm on a tank.
      if(mesh===base&&male&&Math.abs(x)>.178&&y>1.208){
        const arm=smoothstep(Math.abs(x),.178,.251)
        const sleeve=smoothstep(y,config.clothes[0]==='top_crew'?1.265:1.208,1.345)
        const layer=arm*sleeve
        pt.z=.043+(pt.z-.043)*(1-.29*layer)
        pt.x-=Math.sign(x)*layer*.003
      }
      if(mesh===base&&male&&y>1.39&&y<1.57&&Math.abs(x)>.068&&Math.abs(x)<.19)pt.y-=.012
      if(top&&male&&Math.abs(x)<.263){
        const f=(1-smoothstep(y,1.037,1.18))*(1-smoothstep(Math.abs(x),.215,.263))
        const expand=/shirt|crew/.test(mesh.name)?.043:.039
        pt.x*=1+expand*f
        pt.z=.024+(pt.z-.024)*(1+(expand+.02)*f)
      }
      if(top&&!male&&/blazer|longcoat/.test(mesh.name)&&Math.abs(x)<.272&&y<1.092){
        const blazer=mesh.name.endsWith('blazer')
        const h=clamp((.968-y)/(blazer?.176:.25),0,1)
        const f=(1-smoothstep(y,.929,1.092))*(1-smoothstep(Math.abs(x),.213,.272))
        const lift=blazer?0:.069
        pt.y+=lift*h
        pt.x*=1+((blazer?.008:.042)-h*(blazer?.006:.045))*f
        pt.z=.024+(pt.z-.024)*(1+((blazer?.009:.045)-h*(blazer?.006:.067))*f)
        if(y<.93){
          const {skinIndex,skinWeight}=mesh.geometry.attributes
          const hip=actor.avatar.bones.indexOf(actor.bones.Hips)
          skinIndex.setXYZW(i,hip,0,0,0)
          skinWeight.setXYZW(i,1,0,0,0)
        }
      }
      if(male&&(mesh===base||top||mesh===bottom))contour(pt,yHip,yNeck,t,cut)
      if(y<yNeck+.03)warp(pt)
      p.setXYZ(i,pt.x,pt.y,pt.z)
    }
    p.needsUpdate=true
  }
  // The high-rise waistband covers the lower back, including the seam at
  // the centre of the jeans. Keep the visible rim attached to exposed skin.
  if(!male&&bottom.name.endsWith('jeans')){
    const g=base.geometry,p=g.attributes.position,kept=[],idx=g.index.array
    for(let i=0;i<idx.length;i+=3){
      const a=idx[i],b=idx[i+1],c=idx[i+2]
      const hi=Math.max(p.getY(a),p.getY(b),p.getY(c))
      const middle=(p.getY(a)+p.getY(b)+p.getY(c))/3
      if(hi<.978&&middle>.892&&Math.abs(p.getX(a))<.23&&p.getZ(a)<0)continue
      kept.push(a,b,c)
    }
    g.setIndex(kept)
  }
  if(garment.name.endsWith('blazer'))closeJacket(garment)
  actor.seat=null
  actor.coat=null
  if(/blazer|longcoat/.test(garment.name))prepareCoat(actor,garment)
  if(bottom.name.endsWith('pencil'))tailorSkirt(actor,warp)
  if(visibleCalf){
    const g=base.geometry,p=g.attributes.position,kept=[],idx=g.index.array
    const hem=bottom.name.endsWith('shorts')?.727:.633
    // The shoe proxy masks entire triangles, including the skin immediately
    // above the back of the ribbed cuff. Restore a continuous band of calf
    // from the original topology, tucked inside the sock below its rim.
    for(const tri of [idx,actor.baseIndex]){
      for(let i=0;i<tri.length;i+=3){
        const a=tri[i],b=tri[i+1],c=tri[i+2]
        const y=(p.getY(a)+p.getY(b)+p.getY(c))/3
        const calf=y>.172&&y<.315
        if(calf===(tri===actor.baseIndex)&&(y<hem||y>.885))kept.push(a,b,c)
      }
    }
    g.setIndex(kept)
  }
}

// A narrow skirt cannot follow independent thigh rotations. Shape a seated
// correction with a continuous front, a folded hem and a dark fitted lining.
// Each key section gives the centre, half width and the forward radial vector.
function tailorSkirt(a,warp){
  const mesh=a.seatSkirt??=new Mesh(new BufferGeometry(),new MeshStandardMaterial({
    roughness:.81,side:DoubleSide,vertexColors:true
  }))
  mesh.name='seated-hem'
  mesh.castShadow=mesh.receiveShadow=true
  mesh.material.color.set(a.config.bottomColor)
  const rows=[
    [0,1.005,.022,.154,0,.116],[0,.992,.025,.159,.012,.121],
    [0,.96,.031,.174,.047,.13],[0,.916,.05,.193,.095,.144],
    [0,.89,.10,.20,.135,.113],[.005,.89,.161,.199,.144,.077],
    [.016,.923,.233,.19,.132,.04],[.028,.956,.297,.18,.111,-.005],
    [.037,.969,.329,.174,.098,-.03],[.038,.97,.337,.173,.096,-.034],
  ]
  const n=64,m=36,pts=[],col=[],tri=[]
  const rounded=x=>Math.sign(x)*Math.pow(Math.abs(x),.61)
  for(let i=0;i<n;i++){
    const angle=i*2*Math.PI/n
    const curve=new CatmullRomCurve3(rows.map(([x,y,z,w,dy,dz],j)=>{
      const f=smoothstep(j,1,7)
      const u=lerp(Math.sin(angle),rounded(Math.sin(angle)),f)
      const v=lerp(Math.cos(angle),rounded(Math.cos(angle)),f)
      const point=new Vector3(x+w*u,y+dy*v,z+dz*v)
      const wide=warp(point.clone())
      // The hem lies in front of the knees. Preserve its length when the
      // waist grows, leaving only the width coupled to the thighs here.
      wide.z=lerp(wide.z,point.z,f)
      wide.y+=.014*f*v
      wide.x=lerp(wide.x,point.x*(1+.089*a.config.build),f)
      wide.y+=v*.012*f*Math.max(0,a.config.build)
      return wide
    }))
    for(let j=0;j<=m+1;j++){
      const k=i*(m+2)+j,l=((i+1)%n)*(m+2)+j
      const p=curve.getPoint(Math.min(j,m)/m)
      if(j===m+1)p.lerp(new Vector3(.03,.96,.27),1)
      pts.push(p.x,p.y,p.z)
      const shade=j>m?.02:j===m?.16:j===m-1||j===3?.68:.86+.035*Math.sin(j*.9+i*.26)
      col.push(shade,shade,shade)
      if(j>0)tri.push(k-1,l-1,k,k,l-1,l)
    }
  }
  mesh.geometry.dispose()
  const g=mesh.geometry=new BufferGeometry()
  g.setAttribute('position',new Float32BufferAttribute(pts,3))
  g.setAttribute('color',new Float32BufferAttribute(col,3))
  g.setIndex(tri)
  g.computeVertexNormals()
  a.root.add(mesh)
}

// Store a second hem shape in bind space. When the thighs lift, the
// front gathers at the belt while the back falls behind the hips.
function prepareCoat(actor,garment){
  const p=garment.geometry.attributes.position
  const coat=actor.coat={seated:false,p,rows:[]}
  const short=garment.name.endsWith('blazer')
  for(const i of new Set(garment.geometry.index.array)){
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i)
    if(y>=1.043||Math.abs(x)>.29)continue
    const t=clamp((1.043-y)/(short?.148:.256),0,1.14)
    const front=smoothstep(z,-.056,.091)
    const hem=lerp(.925,.965,front)
    const nx=x*(1-t*(short?.023:.112))
    const nz=.024+(z-.024)*(1-t*(.011+.144*front))+.003*Math.sin(t*17)
    coat.rows.push([i,x,y,z,nx,lerp(1.043,hem,t),nz])
  }
}
export function restoreLining(actor){
  if(!actor.lining)return
  // HumanAvatar updates positions and normals on the existing proxy when
  // only the top changes. Restore every seam before fitting the next top.
  const {geometry,full}=actor.lining
  geometry.setIndex(full)
  actor.lining=null
}
export function drape(actor){
  const {coat}=actor
  const seated=!!poseFor(actor.config).seated
  if(coat&&coat.seated!==seated){
    const k=seated?4:1
    for(const r of coat.rows)coat.p.setXYZ(r[0],r[k],r[k+1],r[k+2])
    coat.seated=seated
    coat.p.needsUpdate=true
  }
  const skirt=actor.bottom.name.endsWith('pencil')&&seated
  if(actor.seatSkirt)actor.seatSkirt.visible=skirt
  actor.bottom.visible=!skirt
}
