import {Vector3,MathUtils} from 'three'
import {finishLevel,hasSurface} from './surfaces.js'
import {legCut} from './trousers.js'

// Fold an allowance on the actual fitted leg. Each rail intersects the
// same source edges as the cloth below it, even on a recut hem or a bent
// knee. Offsets and skin weights are rebound by edging.settleDetails.
const denim=[[-7.4,-.20,.76],[-6.2,.88,.92],[-4.1,1.31,1.02],[-1,.57,.83],
             [.3,.14,.59],[2.1,1.23,.93],[4.4,1.48,.99],[6.3,.81,.88],[7.4,-.20,.74]]
const pressed=[[-4.3,-.14,.81],[-2.5,.73,.98],[0,.11,.64],[1.7,.88,1.02],[4.3,-.14,.79]]
const braid=[[-11.1,-.17,.55],[-10.2,.95,.78],[-8.6,1.35,.94],[0,1.49,1],[8.6,1.35,.94],[10.2,.95,.78],[11.1,-.17,.55]]
export function outseam(a,g,cut,vertex,indices){
  if(finishLevel.value<2||!hasSurface('denim')||!legCut(cut)||cut.yarn==='jersey')return
  const {position:p,clothFrame:f}=g.attributes
  if(!f)return
  const ix=g.index.array,hip=a.rest.Hips.point.y
  const kind=cut.leg==='dress'?69:cut.yarn==='denim'||cut.yarn==='cotton'?67:68
  const contrast=cut.yarn==='denim'?(cut.leg==='loose'?.855:.548):.92
  const rails=kind===69?braid:kind===67?denim:pressed
  const max=rails.at(-1)[0]
  const vertices=new Map()
  // Clip a triangle in the local width coordinate. The two sides of the
  // same clipped edge can reuse a single vertex id, with no weld tolerance.
  const node=i=>({a:i,b:i,t:0,u:f.getZ(i)*1000-5})
  function clip(poly,u,left){
    const out=[]
    let l=poly.at(-1)
    for(const r of poly){
      if((l.u<u&&r.u>u)||(l.u>u&&r.u<u)){
        const a=l.a!==l.b?l.a:r.a!==r.b?r.a:Math.min(l.a,r.a)
        const b=l.a!==l.b?l.b:r.a!==r.b?r.b:Math.max(l.a,r.a)
        const t=(u+5-f.getZ(a)*1000)/(1000*(f.getZ(b)-f.getZ(a)))
        out.push({a,b,t,u})
      }
      if(left?r.u>=u:r.u<=u)out.push(r)
      l=r
    }
    return out
  }
  const emit=(v,lo,hi)=>{
    const {a,b,t,u}=v
    const key=(a*p.count+b)*16+(a===b?0:rails.indexOf(u===lo[0]?lo:hi)+1)
    if(vertices.has(key))return vertices.get(key)
    const s=(u-lo[0])/(hi[0]-lo[0])
    const q=new Vector3().fromBufferAttribute(p,a)
    if(a!==b)q.lerp(new Vector3().fromBufferAttribute(p,b),t)
    const h=hip-q.y,side=Math.sign(q.x)
    // Fade the relief underneath the hip pocket and the hem turn.
    const visible=MathUtils.smoothstep(h,.041,.096)*MathUtils.smoothstep(q.y,.107,.14)
    const lift=MathUtils.lerp(lo[1],hi[1],s)
    q.x+=side*MathUtils.lerp(-.4,lift,visible)*.001
    const id=vertex(q,a===b?[[a,1]]:[[a,1-t],[b,t]],MathUtils.lerp(lo[2],hi[2],s)*contrast,kind,u,q.y)
    vertices.set(key,id)
    return id
  }
  for(let k=0;k<ix.length;k+=3){
    const a=ix[k],b=ix[k+1],c=ix[k+2]
    if(Math.max(f.getY(a),f.getY(b),f.getY(c))<.035||
       Math.min(f.getY(a),f.getY(b),f.getY(c))<.002||
       Math.min(p.getY(a),p.getY(b),p.getY(c))>hip-.04)continue
    const l=1000*Math.min(f.getZ(a),f.getZ(b),f.getZ(c))-5
    const h=1000*Math.max(f.getZ(a),f.getZ(b),f.getZ(c))-5
    if(l>max||h< -max)continue
    const tri=[node(a),node(b),node(c)]
    for(let j=1;j<rails.length;j++){
      const lo=rails[j-1],hi=rails[j]
      if(h<=lo[0]||l>=hi[0])continue
      const poly=clip(clip(tri,lo[0],true),hi[0],false)
      if(poly.length<3)continue
      const i=emit(poly[0],lo,hi)
      let prev=emit(poly[1],lo,hi)
      for(let m=2;m<poly.length;m++){
        const next=emit(poly[m],lo,hi)
        if(prev!==i&&prev!==next&&next!==i)indices.push(i,prev,next)
        prev=next
      }
    }
  }
}

export const felledStitches=`
  if(edge.y>66.5&&edge.y<69.5){
    float z=abs(edge.z);
    float gap=fwidth(z);
    float twill=1.+.154*(facingWeave.r-.5)+.049*(facingWeave.a-.5);
    float along=edge.w*192.;
    float picket=mix(.66,smoothstep(.21,.38,fract(along)),1.-smoothstep(.28,.83,fwidth(along)));
    float sewing=(1.-smoothstep(.24,.78+.47*gap,abs(z-4.29)))*picket;
    sewing*=1.-smoothstep(1.55,5.7,gap);
    vec3 cord=edge.y<67.5?threadTint*1.30:outerTint*1.48+.015;
    diffuseColor.rgb=edge.y>68.5
      ?outerTint*(.64+.36*twill)+vec3(.004,.004,.008)*max(0.,1.-z*.1)
      :mix(outerTint*twill,cord,sewing*(edge.y<67.5?.79:.21));
  }
`
