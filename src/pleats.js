import {SkinnedMesh,BufferGeometry,Uint16BufferAttribute,Float32BufferAttribute,DoubleSide,MathUtils} from 'three'
import {fabric} from './textiles.js'
import {currentColors} from './dyes.js'

const {lerp,smoothstep}=MathUtils,tau=Math.PI*2
export const pleatCount=24
// Horizontal floor plan of one folded panel. Two very close ridges give the
// fold a soft edge and the return is darker as it tucks beneath the next one.
const ridge=[0,.07,.14,.73,.8,.89,.95,1]
const height=[.08,.12,.33,.90,1,.94,.44,.12]
export const pleatSides=pleatCount*ridge.length
export const foldAngle=i=>tau*(Math.floor(i/ridge.length)+ridge[i%ridge.length])/pleatCount
export const foldHeight=i=>height[i%ridge.length]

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
  const hem=.547,top=.906
  for(let j=0;j<=rows+2;j++){
    const t=Math.min(1,j/rows),y=lerp(top,hem,t)
    const ring=section(g,edges,Math.max(y,.614))
    if(!ring)return
    let k=1
    const flare=smoothstep(t,0,.28)*.31+t*.69
    const strength=smoothstep(t,0,.31)*.60+t*.40
    for(let i=0;i<n;i++){
      const angle=foldAngle(i)
      while(k<ring.length-1&&ring[k].angle<angle)k++
      const l=ring[k-1],r=ring[k]
      const blend=(angle-l.angle)/Math.max(r.angle-l.angle,.000001)
      const fold=foldHeight(i)
      const depth=.002+.051*flare*t+.019*fold*strength-(j>rows?(j-rows)*.0023:0)
      const xx=lerp(l.x,r.x,blend)+Math.sin(angle)*depth
      const zz=lerp(l.z,r.z,blend)+Math.cos(angle)*depth
      const yy=y+t*.002*(1-fold)+(j===rows+2?.015:0)
      const s=j>rows?.39:.86-.48*(1-fold)**2*strength
      shade.push(s,s,s)
      pos.push(xx,yy,zz)
      frames.push(y-.45,xx,zz-.024,1)
      uv.push(angle/tau,t*.36)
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
