import {MathUtils} from 'three'
import {finishLevel} from './surfaces.js'

const {smoothstep,lerp}=MathUtils
const tau=2*Math.PI
const layouts=new WeakMap()

// The lining grades to every waist, hip and thigh setting. Only take its
// change in girth, never its triangle layout, for the free outer shell.
function referenceRadius(y,s,c){
  const h=Math.max(0,.944-y)
  const w=.17+.039*(1-Math.exp(-h*8.36))+.007*smoothstep(h,.23,.32)
  const d=.105+.021*(1-Math.exp(-h*26))
  const shift=-.009*Math.exp(-Math.pow((h-.076)/.083,2))
  const k=1/Math.hypot(s/w,c/d)
  return k+shift*c
}

function pattern(source,contacts){
  const {count:n,sides,rows,top,hem,panels}=source.header
  const data=source.array(Float32Array,0,n*3)
  const ao=contacts.array(Uint8Array,0,n)
  const nodes=[],folds=new Float32Array(n)
  const stride=sides/panels
  for(let j=0;j<=rows;j++){
    const t=j/rows
    const y=lerp(top,hem,t)*.001
    let offset=0
    for(let i=0;i<sides;i++){
      const k=j*sides+i
      const x=data[3*k]*.001,z=data[3*k+2]*.001-.024
      const r=Math.hypot(x,z)
      const a=Math.atan2(x,z)
      const angle=i===0?a:a+(a<offset?tau:0)
      offset=angle
      const sin=x/r,cos=z/r
      const base=referenceRadius(Math.max(.614,y),sin,cos)
      const span=Math.abs(i%stride-stride*.5)
      const distance=span*tau*r*1000/sides
      const bevel=.00063*Math.exp(-Math.pow(distance/3.,2))
      const depth=r-base
      nodes.push({angle,sin,cos,delta:data[3*k+1]*.001-y,depth,base,distance,bevel,ao:1-ao[k]/255})
    }
    // The compressed seated shell remains sealed. Transfer the measured
    // cross-section *relief* rather than the entire free-hanging volume.
    const start=j*sides
    for(let i=0;i<sides;i++){
      let mean=0
      for(let h=-stride/2;h<stride/2;h++)mean+=nodes[start+(i+h+sides)%sides].depth/stride
      folds[start+i]=MathUtils.clamp(.54+(nodes[start+i].depth-mean)*29,.04,1.)
    }
  }
  return {nodes,sides,rows,top:top*.001,hem:hem*.001,
    // Blend neighbouring courses along the newly bent grain at the knee.
    sample(i,t){
      const y=Math.min(1,t)*rows,j=Math.floor(y),a=j*sides+i,b=Math.min(rows,j+1)*sides+i
      return {fold:lerp(folds[a],folds[b],y-j),distance:lerp(nodes[a].distance,nodes[b].distance,y-j),
        ao:lerp(nodes[a].ao,nodes[b].ao,y-j)}
    }
  }
}

export function biasCut(a,profile){
  if(profile!=='gore'||finishLevel.value<2)return
  const source=a.atelier?.get('gores_satin'),contact=a.atelier?.get('sewing_satin')
  if(!source||contact?.header.count!==source.header.count)return
  if(!layouts.has(source))layouts.set(source,pattern(source,contact))
  return layouts.get(source)
}

export function dressBias(node,radius,t,free){
  // The waist sits on the stay. Release the lower grain gradually, keeping
  // the signed difference between each individual gore and the fit block.
  const rise=smoothstep(t,0,.38)
  const grade=MathUtils.clamp(radius-node.base,-.042,.045)
  const drape=node.depth+(node.base-radius+grade)*rise
  const weight=lerp(.13,1,free)
  const lift=(.5*(drape+Math.hypot(drape,.005))-.001)*weight
  return .0038+lift*lerp(.29,1,smoothstep(t,0,.185))-node.bevel
}
