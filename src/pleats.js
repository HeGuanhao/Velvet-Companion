import {SkinnedMesh,BufferGeometry,Uint16BufferAttribute,Float32BufferAttribute,DoubleSide,MathUtils} from 'three'
import {biasCut,dressBias} from './biasCut.js'
import {fabric} from './textiles.js'
import {currentColors} from './dyes.js'
import {garments} from './garments.js'

const {lerp,smoothstep}=MathUtils,tau=Math.PI*2
export const pleatCount=24
export const pleatSides=pleatCount*8
// Each pair of arrays describes one repeat in plan. Leave the last column
// short of 1 since it joins the next repeat. Monotone angles preserve the
// opaque hem facing when the seated skirt is fitted to the same folds.
const accordion={
  angle:[.043,.134,.364,.457,.543,.636,.866,.957],
  depth:[.035,.184,.826,.987,.987,.826,.184,.035],
  waist:.915,hem:.547,spread:.054,relief:.023,release:.25
}
const box={
  angle:[.019,.084,.111,.132,.171,.206,.278,.414,.586,.722,.794,.829,.868,.889,.916,.981],
  depth:[.05,.066,.22,.735,.96,1,.966,.932,.932,.966,1,.96,.735,.22,.066,.05],
  waist:.932,hem:.604,spread:.056,relief:.029,release:.38
}
const midnight={
  angle:[.026,.089,.132,.214,.336,.485,.637,.759,.816,.864,.923,.967],
  depth:[.066,.14,.266,.446,.584,.706,.847,.974,1,.925,.479,.117],
  waist:.91,hem:.603,spread:.043,relief:.025,release:.33
}
const profileFor=cut=>cut==='box'?box:cut==='midnight'?midnight:accordion
export const pleatProfile=cut=>cut.id==='bottom_midnight'?'midnight':cut.pleat
export function foldAngle(i,cut){
  if(cut==='gore')return tau*i/pleatSides
  const {angle}=profileFor(cut),n=angle.length
  return tau*(Math.floor(i/n)+angle[i%n])*n/pleatSides
}
export function foldHeight(i,cut){
  if(cut==='gore'){
    const phase=10*tau*i/pleatSides
    return .54+.39*Math.cos(phase)-.064*Math.cos(2*phase)
  }
  const {depth}=profileFor(cut)
  return depth[i%depth.length]
}
export const skirtHem=cut=>cut==='gore'?.374:profileFor(cut).hem

// Slice the lining after body fitting. Carry both endpoints of each edge
// through the angular interpolation, preserving the weights on both legs.
function section(g,edges,y){
  const {position:p}=g.attributes
  const contour=[]
  for(const [a,b] of edges){
    const l=p.getY(a),h=p.getY(b)
    if(y<l||y>=h)continue
    const t=(y-l)/(h-l)
    const x=lerp(p.getX(a),p.getX(b),t),z=lerp(p.getZ(a),p.getZ(b),t)
    const angle=(Math.atan2(x,z-.024)+tau)%tau
    contour.push({x,z,angle,a,b,t})
  }
  contour.sort((a,b)=>a.angle-b.angle)
  if(contour.length<3)return null
  const first=contour[0],last=contour.at(-1)
  contour.unshift({...last,angle:last.angle-tau})
  contour.push({...first,angle:first.angle+tau})
  return contour
}

export function fitPleats(a,mesh,cut){
  if(a.pleats){
    a.pleats.removeFromParent()
    a.pleats.geometry.dispose()
    a.pleats.material.dispose()
    a.pleats=null
  }
  if(!cut.pleat)return
  const g=mesh.geometry,ix=(a.lining?.full||g.index).array
  const {position:p,skinWeight:w,skinIndex:bones}=g.attributes
  const edges=[],seen=new Set()
  for(let j=0;j<ix.length;j+=3)for(let k=0;k<3;k++){
    const x=ix[j+k],z=ix[j+(k+1)%3]
    const key=Math.min(x,z)*p.count+Math.max(x,z)
    if(seen.has(key))continue
    seen.add(key)
    edges.push(p.getY(x)<p.getY(z)?[x,z]:[z,x])
  }
  const pos=[],uv=[],shade=[],weights=[],indices=[],ids=[],frames=[]
  const profile=pleatProfile(cut),draft=biasCut(a,profile)
  const shape=profile==='gore'?{waist:.925,spread:.132,relief:.046,release:.31}:profileFor(profile)
  const rows=draft?.rows??24,n=draft?.sides??pleatSides
  const hem=draft?.hem??skirtHem(profile),top=draft?.top??shape.waist
  const seam=[],grain=[]
  const upper=garments[a.config.clothes[0]],outer=upper.trench
  let cuff=a.rest.Neck.point.y-.364-.307
  // A closed blazer also covers the upper pleats. Measure only triangles
  // in the fitted shell, as the import retains unused source vertices.
  const jacket=upper.repair==='coat'||upper.repair==='vent'
  if(jacket){
    const g=a.root.getObjectByName('clothes-'+a.config.clothes[0]).geometry
    const p=g.attributes.position
    let edge=Infinity
    for(const i of g.index.array){
      if(Math.abs(p.getX(i))<.224&&p.getY(i)>.57)edge=Math.min(edge,p.getY(i))
    }
    if(Number.isFinite(edge))cuff=edge
  }
  const {spread,relief,release}=shape
  for(let j=0;j<=rows+2;j++){
    const t=Math.min(1,j/rows),y=lerp(top,hem,t)
    const ring=section(g,edges,Math.max(y,cut.pleat==='box'?.692:.614))
    if(!ring)return
    let k=1
    const flare=smoothstep(t,0,.28)*.31+t*.69
    // The weight of a coat presses down the pleats underneath. Let
    // them spring open gradually only below its hem. A long open coat
    // retains the shallow vertical folds visible between the facings.
    const free=jacket?smoothstep(cuff-y,.004,.135):!outer?1:outer==='long'?0:smoothstep(cuff-y,-.016,.207)
    const strength=(smoothstep(t,0,release)*.60+t*.40)*lerp(.22,1,free)
    for(let i=0;i<n;i++){
      const node=draft?.nodes[Math.min(j,rows)*n+i]
      let angle=node?.angle??foldAngle(i,profile)
      if(angle<ring[0].angle)angle+=tau
      if(angle>ring.at(-1).angle)angle-=tau
      if(k>1&&angle<ring[k-1].angle)k=1
      while(k<ring.length-1&&ring[k].angle<angle)k++
      const l=ring[k-1],r=ring[k]
      const blend=(angle-l.angle)/Math.max(r.angle-l.angle,.000001)
      const fold=foldHeight(i,profile)
      const x=lerp(l.x,r.x,blend),z=lerp(l.z,r.z,blend)
      const offset=node?dressBias(node,Math.hypot(x,z-.024),t,free)
        :.0034+spread*flare*t*free+relief*fold*strength
      const depth=offset-(j>rows?(j-rows)*.0023:0)-(jacket?.004*(1-free):0)
      const xx=x+Math.sin(angle)*depth
      const zz=z+Math.cos(angle)*depth
      const yy=y+(node?node.delta:t*.002*(1-fold))+(j===rows+2?.015:0)
      const s=j>rows?.39:node?.86:.86-(profile==='gore'?.28:.48)*(1-fold)**2*strength
      if(node){
        grain.push(node.distance)
        seam.push(node.ao)
      }else if(g.attributes.seamDepth){
        const d=g.attributes.seamDepth
        seam.push(lerp(lerp(d.getX(l.a),d.getX(l.b),l.t),lerp(d.getX(r.a),d.getX(r.b),r.t),blend)
          *(1-smoothstep(offset,.004,.032)))
      }
      shade.push(s,s,s)
      pos.push(xx,yy,zz)
      frames.push(y-.45,xx,zz-.024,1)
      uv.push(angle/tau,t*(top-hem))
      const influence=new Map()
      for(const [q,v] of [[l,1-blend],[r,blend]])for(const [id,f] of [[q.a,1-q.t],[q.b,q.t]]){
        for(let m=id*4;m<id*4+4;m++){
          const b=bones.array[m]
          influence.set(b,(influence.get(b)||0)+v*f*w.array[m])
        }
      }
      const list=[...influence].sort((a,b)=>b[1]-a[1]).slice(0,4)
      const sum=list.reduce((s,t)=>s+t[1],0)
      for(let m=0;m<4;m++){
        weights.push((list[m]?.[1]||0)/sum)
        ids.push(list[m]?.[0]||0)
      }
      if(j){
        const u=j*n+i,v=j*n+(i+1)%n
        indices.push(u-n,u,v-n,v-n,u,v)
      }
    }
  }
  // Sew the return into the previous shaped course. Copy the complete
  // skinning here so the turned allowance stays inside a flaring hem.
  for(let i=0;i<n;i++){
    const a=(rows-1)*n+i,b=(rows+2)*n+i
    const x=pos[3*a],z=pos[3*a+2]-.024
    const pull=1-.0047/Math.max(.1,Math.hypot(x,z))
    pos[3*b]=x*pull
    pos[3*b+1]=pos[3*a+1]
    pos[3*b+2]=.024+z*pull
    for(let h=0;h<4;h++){
      weights[4*b+h]=weights[4*a+h]
      ids[4*b+h]=ids[4*a+h]
    }
  }
  const geo=new BufferGeometry()
  for(const [attr,arr,size] of [['position',pos,3],['uv',uv,2],['color',shade,3],['clothFrame',frames,4],['skinWeight',weights,4]])
    geo.setAttribute(attr,new Float32BufferAttribute(arr,size))
  if(seam.length)geo.setAttribute('seamDepth',new Float32BufferAttribute(seam,1))
  if(grain.length){
    geo.setAttribute('satinSeam',new Float32BufferAttribute(grain,1))
    geo.userData.draft='gores_satin'
  }
  geo.setAttribute('clothOrigin',geo.attributes.position)
  geo.setAttribute('skinIndex',new Uint16BufferAttribute(ids,4))
  geo.setIndex(indices)
  geo.computeVertexNormals()
  const mat=mesh.material.clone()
  mat.userData={}
  mat.vertexColors=true
  mat.side=DoubleSide
  mat.normalMap=null
  fabric(mat,cut.id,a.config.bottomColor,0,currentColors(a.config,cut.id))
  const pleats=a.pleats=new SkinnedMesh(geo,mat)
  pleats.name='folded-skirt'
  pleats.frustumCulled=false
  pleats.receiveShadow=pleats.castShadow=true
  mesh.add(pleats)
  pleats.bind(mesh.skeleton,mesh.bindMatrix)
}
