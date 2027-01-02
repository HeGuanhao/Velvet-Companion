import {MathUtils,Vector3} from 'three'

// The pocket mouths follow the same notches as patterns/lower/*.py. Values
// are the first and last heights in mm, entry angle, and curvature factor.
const mouths={
  jeans:[932,784,.04,.84], shorts:[902,807,.02,.68],
  flare:[922,797,.46,.02], cigarette:[923,789,.49,-.12],
  palazzo:[916,782,.59,.14], highblue:[922,786,.087,.66],
  deepwash:[926,777,.06,.9], iceblue:[927,793,.115,.78],
  wash:[950,828,.033,.82], tailored:[982,824,.43,-.04],
  wide:[951,821,.53,.19], dinner:[963,830,.52,.045],
  cargo:[947,830,.55,.08], indigo:[944,823,.056,.92],
  bermuda:[976,851,.55,.07], inkfold:[946,831,.66,-.06],
  checktie:[938,814,.056,.77], ranger:[948,826,.46,.14],
  prefect:[981,842,.51,.03], runner:[895,784,.7,.05], dash:[932,808,.81,.03]
}
const arc=t=>Math.sin(Math.PI*t)
const lerp=(a,b,t)=>a+(b-a)*t

// New styles can borrow a graded block before they get their own notches.
function notches(table,cut,base){
  for(const id of [cut.id,cut.source]){
    const row=table[id?.slice(7)]
    if(Array.isArray(row))return row
  }
  return base
}

// Project from the thigh axis. Clipping a pocket under a coat shortens the
// visible section without moving its lower tack or distorting the arc.
export function pocketMouth(cut,hip,cover){
  const base=cut.yarn==='denim'?(cut.gender?mouths.wash:mouths.jeans):(cut.gender?mouths.tailored:mouths.flare)
  const [top,low,start,curve]=notches(mouths,cut,base)
  const y=t=>lerp(top,low,lerp(t,Math.sin(.5*Math.PI*t),curve))
  const hidden=cut.leg==='deepPleat'||cut.yarn==='jersey'
  const width=hidden?.058:cut.yarn==='denim'?.112:.087
  let l=0,r=1
  if(cover>hip-top)for(let i=0;i<12;i++){
    const m=(l+r)*.5
    if(y(m)>hip-cover)l=m
    else r=m
  }
  return (u,v)=>{
    const t=lerp(l,1,v)
    const lift=hidden?1.3+1.15*arc(u):1.95+2.26*arc(u)
    return [lerp(start,1.46,t)-(u-.5)*width,hip-y(t)+(u-.5)*6,lift,.68+.25*arc(u)]
  }
}

// Top edge, bag depth to the point, angle at the outer edge, angular span,
// pitch of the opening and depth of the two bevels on the patch bottom.
const patches={
  jeans:[864,124,2.42,1.067,8,46], shorts:[856,89,2.48,1.02,6,33],
  highblue:[857,119,2.45,1.02,6,43], deepwash:[856,129,2.4,1.11,10,44],
  iceblue:[868,123,2.43,1.08,8,40], wash:[894,134,2.39,1.1,9,51],
  indigo:[896,134,2.44,1.063,12,37], checktie:[881,132,2.38,1.11,6,47]
}

export function denimPocket(cut,hip,cover,sew,mouth,side){
  const [y,depth,start,span,pitch,bevel]=notches(patches,cut,cut.gender?patches.wash:patches.jeans)
  const top=Math.max(hip-y,cover+5)
  const patch=(u,v)=>{
    const end=Math.abs(u-.53)
    const angle=start+span*u+.074*v*(1-u)
    const height=top+pitch*u+depth*v-bevel*end*v**4
    return [angle,height,1.86+1.31*arc(u)+1.87*arc(v),.71+.1*arc(u)]
  }
  sew(12,16,15,patch)
  sew(12,16,3,(u,v)=>{
    const [angle,y,lift]=patch(u,v*.114)
    return [angle,y,lift+1.34+arc(v),.79]
  },2.9)
  if(cut.id==='bottom_shorts'){
    // Carry the cotton bag down inside the leg. Only its dark folded lip
    // is visible at the opening. It stays above the turned-up cuff.
    sew(11,13,8,(u,v)=>{
      const [angle,y]=mouth(1,u)
      return [angle-.23*v,y+(64-23*u)*v,1.5-5.1*v,.56-.21*v]
    },1.9)
  }
  if(side<0&&(cut.id==='bottom_indigo'||cut.id==='bottom_jeans')){
    // A single coin pocket lies in the seam allowance above the scoop.
    sew(12,11,7,(u,v)=>{
      const [angle,y]=mouth(.4,.41+.36*u)
      const rise=Math.min(32,y-cover-3)
      return [angle,y-rise*(1-v)-4*v,1.47+1.65*arc(u)+.9*arc(v),.85]
    })
  }
}

export function utilityPocket(cut,sew){
  const small=cut.leg==='ranger'
  const reach=small?1.31:1.59
  const start=small?.866:.73
  const top=small?205:209
  const length=small?135:157
  const main=(u,v)=>{
    const side=Math.abs(2*u-1)
    const corner=(small?11:7)*side**8*v**6
    const fold=small?1.85*Math.cos(4*Math.PI*u):2.74*Math.sin(3*Math.PI*u)
    const depth=(small?8.1:11.7)*arc(u)*(.78+.34*arc(v))
    return [start+reach*u,top+length*v-corner,3.8+depth+fold,.82+.1*arc(u)]
  }
  sew(9,24,16,main)
  // Each bellows folds back into the pocket bag at its own projected
  // height. The flap and pull tab take their stand-off from that bag.
  for(const edge of small?[.14,.798]:[.19,.743])sew(9,5,13,(s,t)=>{
    const [angle,y,h]=main(edge+s*.069,.05+.9*t)
    return [angle,y,h+1.54+1.34*arc(s),.73+.19*arc(s)]
  },3.5)
  const flap=(u,v)=>{
    const point=1-Math.abs(2*u-1)
    const dip=small?9*point:5*point+3*arc(u)
    const [angle,y,h]=main(u,((small?36:43)+dip)*v/length)
    return [angle,y-8,h+4.15+2.12*v,.93+.07*arc(v)]
  }
  sew(9,24,7,flap,6.9)
  const web=small?.57:.493
  const tab=(u,v)=>{
    const [angle,y,h]=main(web+.08*(u-.5),.081+.57*v)
    const lift=h+3.44+3.3*(1-v)+1.04*arc(u)
    return [angle,y,lift,.81+.17*arc(u)]
  }
  sew(4,5,12,tab,4.4)
  sew(7,7,4,(u,v)=>{
    const [angle,y,h]=tab(.5,.39+.12*v)
    return [angle+.205*(u-.5),y,h+1.85+1.8*arc(u),.75+.18*arc(v)]
  },3.8)
}

// Underlap behind the native kick vent. Weights come from the margins on
// either side, with no dependency on vertex indices or a particular build.
export function ventFacing(sample,hip,vertex,indices){
  let previous
  for(let j=0;j<=21;j++){
    const drop=hip-lerp(753,582,j/21)
    const l=sample(-1,Math.PI-.217,drop,-4,true)
    const r=sample(1,Math.PI-.217,drop,-4,true)
    if(!l||!r)return
    const row=[]
    for(const t of [0,.18,.4,.73,.87,1]){
      const q=l.q.clone().lerp(r.q,t)
      q.z+=.0017*arc(t)
      const source=[...l.source.map(([i,w])=>[i,w*(1-t)]),...r.source.map(([i,w])=>[i,w*t])]
      const id=vertex(q,source,.81-.16*arc(t),11,t,j/21)
      const k=row.length
      if(previous&&k)indices.push(previous[k-1],row[k-1],previous[k],row[k-1],id,previous[k])
      row.push(id)
    }
    previous=row
  }
}

// Imported shorts and selvage jeans have native openings. Weld duplicates
// across a texture seam for the boundary walk, but keep the original
// support vertices and bones when sewing the turn-up.
function legEdges(g,limit){
  const p=g.attributes.clothOrigin||g.attributes.position
  const trim=g.index.array,weld=new Map(),edges=new Map()
  const ids=new Int32Array(p.count)
  ids.fill(-1)
  const key=i=>{
    if(ids[i]!==-1)return ids[i]
    const mark=[p.getX(i),p.getY(i),p.getZ(i)].map(x=>Math.round(x*1e5)).join('/')
    if(!weld.has(mark))weld.set(mark,i)
    return ids[i]=weld.get(mark)
  }
  for(let j=0;j<trim.length;j+=3){
    if(Math.min(p.getY(trim[j]),p.getY(trim[j+1]),p.getY(trim[j+2]))>limit)continue
    for(let k=0;k<3;k++){
      const a=key(trim[j+k]),b=key(trim[j+(k+1)%3])
      if(a===b||Math.max(p.getY(a),p.getY(b))>limit)continue
      const hash=Math.min(a,b)*p.count+Math.max(a,b)
      if(edges.has(hash))edges.delete(hash)
      else edges.set(hash,[a,b])
    }
  }
  return edges.values()
}

export function denimTurnup(a,g,cut,sample,vertex,indices){
  const short=cut.id==='bottom_shorts'
  const p=g.attributes.position
  const rows=new Map(),height=short?35:49
  const turns=[[0,0,.78],[1,1.65,.94],[3,2.42,1.04],[8,2.12,.96],
    [height*.36,1.97,.9],[height*.52,2.2,.99],[height-7,2.44,.98],
    [height-3,2.85,1.07],[height-1,2.47,.98],[height,1.64,.79],[height-1,-.19,.57]]
  function trace(pt,anchor){
    const side=Math.sign(pt.x)
    const [proximal,distal]=(short?['UpLeg','Leg']:['Leg','Foot'])
      .map(part=>a.rest[(side>0?'Left':'Right')+part].point)
    const f=Math.max(0,Math.min(1,(proximal.y-pt.y)/(proximal.y-distal.y)))
    const dx=pt.x-lerp(proximal.x,distal.x,f)*(short?.92:1)
    const dz=pt.z-lerp(short?.024:proximal.z,distal.z,f)
    const angle=Math.atan2(side*dx,dz)
    const radial=new Vector3(dx,0,dz).normalize()
    // Let the short inseam take a 21 mm turn, opening to 35 mm outside.
    const taper=short?1-.4*MathUtils.smoothstep(-Math.sin(angle),.25,.94):1
    return turns.map(([course,lift,shade])=>{
      const h=course*taper
      const hit=h>0&&sample(side,angle,(a.rest.Hips.point.y-pt.y)*1000-h,lift)
      const q=hit?hit.q:pt.clone().addScaledVector(radial,lift*.001)
      if(!hit)q.y+=h*.001
      return vertex(q,hit?hit.source:anchor,shade,13,course/height,angle)
    })
  }
  function row(i,point){
    if(!rows.has(i))rows.set(i,trace(point,[[i,1]]))
    return rows.get(i)
  }
  for(const [i,j] of legEdges(g,short?.761:.19)){
    const left=new Vector3().fromBufferAttribute(p,i),right=new Vector3().fromBufferAttribute(p,j)
    // Coarse portions of a native opening span up to 50 mm. Interpolate
    // on that exact edge, then project the upper fold at each new notch.
    const count=Math.ceil(left.distanceTo(right)/.018)
    let l=row(i,left)
    for(let n=1;n<=count;n++){
      const t=n/count
      const r=n===count?row(j,right):trace(left.clone().lerp(right,t),[[i,1-t],[j,t]])
      for(let k=1;k<turns.length;k++)indices.push(l[k-1],r[k-1],l[k],l[k],r[k-1],r[k])
      l=r
    }
  }
}
