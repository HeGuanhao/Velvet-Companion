import {MathUtils} from 'three'

const {lerp,smoothstep}=MathUtils
const arch=(t,k=1)=>Math.sin(t*Math.PI)*k

// Front pieces in mm, projected onto the fitted shell. Layer order is
// shirt, facing, turned leaf, teeth and finally the slider or snap.
export function zipper(panel,along,length,height=6,scale=1){
  const n=Math.max(8,Math.ceil(length/2.7))
  for(const half of [-1,1]){
    panel(23,3,n,(u,t)=>{
      const tooth=(Math.round(t*n)+(half===1?1:0))%2
      const [x,y]=along(t,half*(.24+u*3.05)*scale)
      return [x,y,height+tooth*.9+arch(u,.36),.54+.39*tooth]
    },2.6)
  }
}

export function slider(panel,x,y,z){
  panel(23,6,6,(u,t)=>[x+(u-.5)*13,y-14*t,z+arch(u,1.9),.84],6)
  for(const side of [-1,1])
    panel(23,3,6,(u,t)=>[x-3*t+side*(1.84+u*2.78),y-7-t*22,z+3+t*3,.92],2.4)
  panel(23,5,3,(u,t)=>[x-3+(u-.5)*9,y-26-4*t,z+6,.79],2.4)
}

function motorcycle(neck,sx,{panel,stud}){
  const bottom=neck-558
  // Cotton scoop neck and a narrow bound rim underneath the lapel.
  panel(26,18,30,(u,t)=>{
    const x=lerp((u-.5)*105,27.7+(u-.5)*45,t)
    return [x,neck-23-14*arch(u)-t*(279-14*arch(u)),2.36+arch(u,.91),.9+.089*arch(u)]
  },4.1,4)
  panel(26,23,5,(u,t)=>[(u-.5)*105,neck-23-14*arch(u)-t*11,4+arch(t,1.23),.76+arch(t,.12)],4.7,3)
  for(const sign of [-1,1]){
    // The two leaves share a break point with the offset zip fronts.
    const centre=sign<0?12:44
    const lip=sign<0?43:109
    const base=sign<0?-24:81
    const leaf=(u,t)=>{
      const roll=arch(u)*arch(t)
      const from=lerp(sign*41,sign*166,u)
      const down=lerp(48,143,u)
      const x=lerp(from,centre,t)+sign*arch(t,12)*u
      return [x*sx,neck-lerp(down,301,t),9.4+roll*10+arch(u,3.4)+arch(t,2.8),.77+arch(u,.19)]
    }
    panel(22,22,28,(u,t)=>leaf(u,t*.993),8,6)
    panel(22,18,12,(u,t)=>[
      sign*sx*(lerp(57,120,u)+32*t-47*t*(1-u)),neck-lerp(2,43,u)-t*(74+8*u),
      17.66+arch(u,6)+arch(t,2.67),.82+arch(u,.16)
    ],9,5)
    stud(sign*127*sx,neck-150,6.32,17.3,23,true)
    // The facing continues below the lapel and turns into the waistband.
    const path=(t,d)=>[(lerp(centre,base,t)+d)*sx,lerp(neck-299,bottom,t)]
    panel(22,7,26,(u,t)=>[...path(t,sign*(u*14-2)),4.1+arch(u,1.7),.83+arch(u,.14)],5.5,3)
    zipper(panel,path,215,6.8)
    if(sign<0){
      zipper(panel,(t,d)=>{const [x,y]=leaf(1,t);return [x+d*.66,y+d*.68]},219,12)
      slider(panel,centre*sx,neck-294,12.2)
    }
    const dart=(t,dx)=>[sign*(lip+(sign<0?60:14)+27*(1-t)+dx)*sx,neck-350-118*t]
    panel(22,7,20,(u,t)=>[...dart(t,(u-.5)*19),2+arch(u,2),.83],4.7,4)
    zipper(panel,(t,d)=>dart(t,d),120,4.6,.69)
  }
}

function denim(neck,sx,{panel,stud}){
  const bottom=neck-558
  for(const s of [-1,1]){
    const path=(t,d)=>[(s*(29+54*smoothstep(t,.012,.93))+d)*sx,lerp(neck-42,bottom,t)]
    panel(0,10,52,(u,t)=>[...path(t,s*(15*u-3)),3.6+arch(u,1.4),.73+.15*u],5.4,3)
    panel(10,2,52,(u,t)=>[...path(t,s*(8.6+u*1.3)),5.5,.62],1.7,3)
    zipper(panel,(t,d)=>path(t,s*d),480,5.7,.8)
    if(s>0)slider(panel,path(.03,0)[0],neck-53,8.1)
    const slit=(t,d)=>[s*(106+51*t+d)*sx,neck-326-139*t]
    panel(6,9,24,(u,t)=>[...slit(t,(u-.5)*19),3.7+arch(u,1.2),.85],6,4)
    panel(11,3,20,(u,t)=>[...slit(.035+t*.93,u*3-1.5),5.3,.54],2.4,2)
  }
  panel(0,18,8,(u,t)=>[(72+105*u)*sx,neck-186-20*t-6*u,3.9+arch(t,1.25),.84],5,3)
  zipper(panel,(t,d)=>[(79+t*91)*sx,neck-196-6*t+d],91,6.1,.79)
  slider(panel,85*sx,neck-193,7.7)
  panel(0,14,5,(s,t)=>[(51-s*37)*sx,neck-29-20*t+s*2,5+arch(t,1.6),.82],5.2,5)
  stud(27*sx,neck-38,5.8,8,23,true)
}

function friday(neck,sx,{panel,stud,band,hemAt}){
  const top=neck-71
  band(6,-15,15,neck-92,hemAt(15,neck-546),2.4)
  for(let j=4;j<6;j++)stud(0,top-52-j*76,5.1,4.5,5)
  const centre=t=>-5-9*arch(t)+4*t
  // Dropped knot, a loop running beneath the collar, a tapered blade
  // with a pressed centre, and a metal clip on the bias.
  for(const s of [-1,1]){
    panel(24,8,20,(u,t)=>[s*(lerp(43,8,t)+u*13)-7*t,neck-34-51*t-4*u,3.2+arch(u,1.2),.82],4,5)
  }
  panel(24,16,48,(u,t)=>{
    const width=lerp(12,26,t)*(1-.98*smoothstep(t,.92,1))
    const fold=Math.exp(-(((u-.46)/.126)**2)-((t-.07)/.113)**2)
    return [centre(t)+(u*2-1)*width,top-19-t*323,10.7+arch(u,4.5)+arch(t,6)-3.4*fold,.77+arch(u,.19)-.25*fold]
  },6,6)
  panel(24,14,12,(u,t)=>{
    const width=lerp(19.7,10.4,t)+arch(t,1.6)
    return [-6-3*t+width*(u*2-1),top+5-34*t+2*arch(u),15+arch(u,6)+arch(t,2),.77+arch(u,.23)]
  },10,6)
  panel(23,12,5,(u,t)=>[centre(.32)+u*29-16,top-122+2.4*u-6*t,21.3+arch(u,2)+arch(t,1.3),.89],5,4)
  panel(25,18,24,(u,t)=>[(53+92*u)*sx,neck-154-111*t+17*t*Math.abs(2*u-1),3.9+arch(u,2.7)*arch(t),.91],3.7,4)
  panel(25,16,6,(u,t)=>[(53+92*u)*sx,neck-154-14*t,4+arch(t),.86],3.2,3)
}

// Both seam ends of the bias strap are carried by the slant opening.
// The interpolation also transfers weights when the exposed arm lifts.
export function biasStrap(row,pts,vertex,indices){
  function closest(x,y,z){
    let i=0,d=Infinity
    for(const [k,p] of pts.entries()){
      const r=(p.x-x)**2+(p.y-y)**2+(p.z-z)**2
      if(r<d){d=r;i=k}
    }
    return i
  }
  const start=closest(-.044,1.33,.088),end=closest(.181,1.309,.067)
  const A=pts[start],B=pts[end]
  // Soft section with a folded lip on both edges.
  const path=[[-1,0,.55],[-.96,.0019,.75],[-.8,.0025,.93],[0,.0029,1],
    [.8,.0025,.94],[.96,.0019,.8],[1,0,.57],[.86,-.001,.48],[-.86,-.001,.48]]
  const stride=path.length
  for(let i=0;i<=36;i++){
    const t=i/36
    const source=[[row[start],1-t],[row[end],t]]
    const p=A.clone().lerp(B,t)
    p.y-=.004+arch(t,.0022)
    p.z+=arch(t,.03)+.0024
    for(let j=0;j<stride;j++){
      const [side,z,shade]=path[j],q=p.clone()
      q.y+=side*.0094
      q.z+=z-side*.003
      const id=vertex(q,source,shade,0,(side+1)*.5,t)
      if(!i)continue
      const next=id+(j===stride-1?1-stride:1)
      indices.push(id-stride,next-stride,id,id,next-stride,next)
    }
  }
}

function eclipse(neck,sx,{panel,stud}){
  const line=t=>(63-16*t+arch(t,3))*sx
  panel(0,10,36,(u,t)=>[
    line(t)+(u-.5)*(24+7*t),neck-101-t*306,
    2.38+arch(u,1.14),.86+arch(u,.12)
  ],3.9,4)
  for(let j=0;j<6;j++)stud(line(.092+.154*j),neck-131-46*j,5.12,4.7,5)
  // The folded diagonal ends in a small joined V above the overlap.
  for(const s of [-1,1])panel(0,5,8,(u,t)=>[
    line(1)+s*(47*t+u*8),neck-386-38*t+u*6,2.26+arch(u,.9),.86
  ],3,3)
}

function tweed(neck,sx,{panel,stud}){
  const y=neck-50
  panel(0,9,44,(u,t)=>[
    -9+u*34-23*smoothstep(t,.916,1)*u,y-t*370,3.74+arch(u,1.8),.86+arch(u,.13)
  ],5.3,4)
  for(let j=0;j<5;j++)stud(5,y-27-j*78,10.7,7.4,28,true)
  for(const s of [-1,1]){
    const x0=55*sx,x1=141*sx
    panel(6,18,15,(u,t)=>[
      s*(lerp(x0,x1,u)+(1-2*u)*5*smoothstep(t,.92,1)),
      neck-281-t*99+3*t*(1-arch(u)),
      3.8+arch(u,4.9)*arch(t)+1.1*arch(u),.81+arch(u,.15)
    ],5.6,4)
    panel(0,14,6,(u,t)=>[
      s*lerp(x0,x1,u),neck-280-t*13,6+arch(t,1.3)+arch(u),.87
    ],5.1,4)
    stud(s*(x0+x1)*.5,neck-306,8.78,11.2,28,true)
  }
}

// Fitted silk loops have a central pleat and turned-under ends.
// The two long tails have different lengths and bias cuts.
function bow(panel,x,y,size,kind){
  for(const s of [-1,1]){
    const length=s<0?347:291
    panel(kind,16,40,(u,t)=>{
      const wind=s*arch(t,7)+5*Math.sin(t*7)+6*t
      const pleat=Math.sin(6.3*u+.72*t)
      return [x+size*(s*(7+18*t)+wind+(u-.5)*(31+27*t)),y-size*(t*length+19*t*t*s*(u-.5)),
        5+size*(6+arch(t,6.4)+2.46*pleat),.85+.082*pleat+.08*arch(u)]
    },4.36*size,5)
    panel(kind,18,22,(u,t)=>{
      const wave=Math.sin(3.8*Math.PI*u+t*.55)
      const left=lerp(3,16,t)+arch(t,4),right=lerp(14,86,t)+arch(t,6)-10*smoothstep(t,.862,1)
      return [x+size*s*lerp(left,right,u),y-size*(t*(116-13*u+9*arch(u))+u*5+arch(u,3)-3),
        6+size*(14.3+arch(t,10)+wave*(2.8+2*t)+arch(u,3)+7*arch(t**4)),.78+.11*wave+.119*arch(u)]
    },6.6*size,5)
  }
  panel(kind,12,10,(u,t)=>[
    x+size*((2*u-1)*(16-arch(t,2.6))),y+size*(11-29*t-2*u),
    6+size*(22+arch(t,3)+arch(u,5)),.77+.16*arch(u)
  ],10*size,5)
}

function champagne(neck,sx,{panel}){
  for(const s of [-1,1]){
    panel(27,10,20,(u,t)=>[
      s*sx*(lerp(54,2,t)+u*25),neck-7-66*t-14*u,
      5.2+arch(u,3.7)+arch(t,1.9),.8+arch(u,.18)
    ],4,6)
  }
  bow(panel,0,neck-77,.92,27)
}

function cherry(neck,sx,{panel,stud}){
  const y=neck-118
  panel(29,6,35,(u,t)=>[(u-.5)*19,y-304*t,2.15+arch(u,1.2),.87],3.8,3)
  for(let j=0;j<7;j++)stud(0,y-42-j*40,5.84,5.03,28,true)
  for(const s of [-1,1]){
    panel(29,7,16,(u,t)=>[s*(13*t+arch(t,5)+u*5.8),y+2-57*t,7+arch(u),.84],3.4,3)
    for(const edge of [-1,1])panel(29,6,14,(u,t)=>[
      s*(3+t*36+u*4.7),y+1+edge*arch(t,10)+u*2,8+arch(t,2),.84
    ],3,3)
  }
  stud(0,y-1,5,9,28,true)
}

function nuit(neck,sx,{panel,stud}){
  const edge=t=>(62+13*t)*sx
  const wrap=(u,t)=>{
    const x=lerp(edge(t),-136*sx,u)
    return [x,lerp(932,788+.53*x,t),3.72+arch(u,4)*arch(t),.81+arch(t,.12)]
  }
  panel(0,25,25,wrap,4.4,4)
  panel(0,8,34,(u,t)=>[edge(t)+(u-.5)*28,931-258*t,5.9+arch(u,1.6),.82],5.4,4)
  for(let j=0;j<7;j++)stud(edge(.18+.117*j),897-j*32,5.94,12.5,23,true)
  for(const s of [-1,1])panel(0,10,24,(u,t)=>[
    edge(t)+31+s*(t*8+arch(t,7))+u*25-15*t,
    948-(s<0?231:158)*t+17*t*u,9+arch(u,4.5)+arch(t,3.2),.76+arch(u,.13)
  ],6,4)
}

function satin(neck,sx,{panel,stud}){
  // Short gold bars to either side of a covered centre clasp.
  for(const s of [-1,1]){
    panel(23,18,5,(u,t)=>[s*sx*(6+83*u),957-10*t,5.3+arch(t,1.84),.84],5,5)
    for(const x of [23,47,71])stud(s*x*sx,952,3.43,6.7,28,true)
  }
  for(const s of [-1,1]){
    panel(23,5,6,(u,t)=>[s*(10+4*u),964-25*t,6.4+arch(u),.95],5,4)
    panel(23,7,4,(u,t)=>[-12+24*u,952+s*(8+4*t),6.4+arch(t),.86],5,4)
  }
}

const pieces={rider:motorcycle,denimZip:denim,friday,eclipse,tweed,champagne,cherry,nuit,satin}
export function seoulDetails(cut,neck,sx,tools){
  pieces[cut.finish]?.(neck,sx,tools)
}
