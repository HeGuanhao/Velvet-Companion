import {SkinnedMesh,BufferGeometry,Uint16BufferAttribute,Float32BufferAttribute,DoubleSide,MathUtils} from 'three'
import {fabric} from './textiles.js'
import {currentColors} from './dyes.js'
import {garments} from './garments.js'

const {lerp,smoothstep}=MathUtils,tau=Math.PI*2
export const pleatCount=24
// Horizontal floor plan of one folded panel. Two very close ridges give the
// fold a soft edge and the return is darker as it tucks beneath the next one.
const ridge=[0,.07,.14,.73,.8,.89,.95,1]
const height=[.08,.12,.33,.90,1,.94,.44,.12]
export const pleatSides=pleatCount*ridge.length
// Ten soft gores on the satin skirt, twelve opposed pairs on the
// school skirt. All profiles retain the same ring order for sitting.
const boxAngles=[0,.09,.102,.129,.166,.186,.246,.39,.5,.61,.754,.814,.834,.871,.898,.91]
const boxDepth=[.06,.08,.31,.84,.97,1,.97,.94,.94,.94,.97,1,.97,.84,.31,.08]
export function foldAngle(i,cut){
  if(cut==='gore')return tau*i/pleatSides
  if(cut==='box')return tau*(Math.floor(i/16)+boxAngles[i%16])/12
  return tau*(Math.floor(i/ridge.length)+ridge[i%ridge.length])/pleatCount
}
export function foldHeight(i,cut){
  if(cut==='gore'){
    const phase=10*tau*i/pleatSides
    return .54+.39*Math.cos(phase)-.064*Math.cos(2*phase)
  }
  if(cut==='box')return boxDepth[i%16]
  return height[i%ridge.length]
}
export const skirtHem=cut=>cut==='gore'?.374:cut==='box'?.604:.547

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
  const rows=24,n=pleatSides
  const profile=cut.pleat,hem=skirtHem(profile),top=profile===true?.906:.925
  const outer=garments[a.config.clothes[0]].trench
  const cuff=a.rest.Neck.point.y-.364-.307
  const spread=profile==='gore'?.132:profile==='box'?.056:.051
  const amplitude=profile==='gore'?.046:profile==='box'?.028:.019
  for(let j=0;j<=rows+2;j++){
    const t=Math.min(1,j/rows),y=lerp(top,hem,t)
    const ring=section(g,edges,Math.max(y,profile==='box'?.692:.614))
    if(!ring)return
    let k=1
    const flare=smoothstep(t,0,.28)*.31+t*.69
    // The weight of a coat presses down the pleats underneath. Let
    // them spring open gradually only below its hem. A long open coat
    // retains the shallow vertical folds visible between the facings.
    const free=!outer?1:outer==='long'?0:smoothstep(cuff-y,-.016,.207)
    const strength=(smoothstep(t,0,.31)*.60+t*.40)*lerp(.22,1,free)
    for(let i=0;i<n;i++){
      const angle=foldAngle(i,profile)
      while(k<ring.length-1&&ring[k].angle<angle)k++
      const l=ring[k-1],r=ring[k]
      const blend=(angle-l.angle)/Math.max(r.angle-l.angle,.000001)
      const fold=foldHeight(i,profile)
      const depth=.002+spread*flare*t*free+amplitude*fold*strength-(j>rows?(j-rows)*.0023:0)
      const xx=lerp(l.x,r.x,blend)+Math.sin(angle)*depth
      const zz=lerp(l.z,r.z,blend)+Math.cos(angle)*depth
      const yy=y+t*.002*(1-fold)+(j===rows+2?.015:0)
      const s=j>rows?.39:.86-(profile==='gore'?.28:.48)*(1-fold)**2*strength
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
  const geo=new BufferGeometry()
  for(const [attr,arr,size] of [['position',pos,3],['uv',uv,2],['color',shade,3],['clothFrame',frames,4],['skinWeight',weights,4]])
    geo.setAttribute(attr,new Float32BufferAttribute(arr,size))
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
