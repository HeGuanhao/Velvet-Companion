// Companion pieces to the Eve patterns. Distances and panel lift are in mm.
// Panel projects onto the dressed garment and reuses its triangle weights.
const arc=u=>Math.sin(Math.PI*u)
const lerp=(a,b,t)=>a+(b-a)*t

function bouclePockets(scale,panel){
  for(const side of [-1,1]){
    // The existing 81 mm flap covers the mouth. Its button must sit clear
    // of the bag, so the pocket is shallow until it leaves the flap.
    const pocket=(u,t)=>{
      const edge=(2*u-1)**6
      const x=54+81*u+5*(1-2*u)*t**9
      const lift=1.2+1.3*t+2.9*arc(u)*arc(t)
      return [side*x*scale,1173-91*t+7*t**8*edge,lift,.84+.12*arc(u)]
    }
    panel(6,17,17,pocket,3.9,3)
    panel(0,17,3,(u,t)=>{
      const [x,y,z]=pocket(u,.88+t*.047)
      return [x,y,z+1,.79+.16*arc(t)]
    },1.6,2)
  }
}

function sailorBack(neck,scale,panel){
  // A square back fall turns over the shoulders into the two V fronts.
  // Both ribbons turn up the sides of the same drafted bottom edge.
  const fall=(u,t)=>{
    const x=2*u-1
    const top=16+19*x*x
    const low=157-7*x**10
    const width=102+17*t-5*t**10
    return [-width*x*scale,neck-lerp(top,low,t),
      3.4+2.2*arc(t)+1.3*t+1.3*arc(u),.92+.08*arc(u)-.08*t**9]
  }
  panel(0,40,24,fall,5.9,4)
  for(const inset of [.045,.081]){
    const row=1-1.78*inset
    const stripe=(u,t)=>{
      const [x,y,z]=fall(u,t)
      return [x,y,z+1.28,.97]
    }
    panel(6,39,2,(u,t)=>stripe(lerp(inset,1-inset,u),row+t*.018),1.7,2)
    for(const side of [-1,1])panel(6,2,22,(u,t)=>{
      const off=inset+.011*u
      return stripe(side<0?off:1-off,row*t)
    },1.7,2)
  }
}

function eclipseStay(neck,scale,panel){
  // The free upper strap is bound to the rim in biasStrap(). The narrower
  // second stay follows the clavicle on the fabric side of the cut.
  panel(0,5,32,(u,t)=>{
    const x=lerp(-37,161,t)
    const width=10.5+2*arc(t)
    return [x*scale,neck-91-.251*x-6*arc(t)+(u-.5)*width,
      2.65+1.6*arc(u)+.9*arc(t),.82+.16*arc(u)]
  },4.4,3)
}

function tennisTipping(neck,scale,panel){
  // Follow the two turned polo leaves, tapering the tipping before the
  // triangular tip. The two lines stay registered as the shoulder grades.
  for(const side of [-1,1])for(const edge of [.739,.86]){
    panel(4,3,16,(s,v)=>{
      const t=.858*v,u=edge+.05*s
      const x=lerp(14+50*u,65,t)+(2*u-1)*5.2*arc(t)+2*arc(u)
      const y=lerp(62-31*u,130,t)+6*(u-.52)*arc(t)
      return [side*x*scale,neck-y,4.52+2.9*t+2.3*arc(u)+3.5*arc(t),.93]
    },1.8,3)
  }
}

export function eveExtras(cut,neck,scale,{panel,rear}){
  if(rear){
    if(cut.sailor){
      sailorBack(neck,scale,panel)
      return true
    }
    return false
  }
  if(cut.finish==='boucle')bouclePockets(scale,panel)
  if(cut.finish==='eclipse')eclipseStay(neck,scale,panel)
  if(cut.finish==='polo')tennisTipping(neck,scale,panel)
  return false
}
