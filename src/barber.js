// Each cut is a combing plan in millimetres relative to the eyes. The nape,
// temples, lifted roots and fringe overlap, but have independent lengths.
const cuts=['flow_mid','flow_crop','flow_37','flow_back']
export const isBarber=id=>cuts.includes(id)
export function barber(style,s,lock,rng){
  const centre=style==='flow_mid',crop=style==='flow_crop'
  const sweep=style==='flow_37',slick=style==='flow_back'
  const jitter=w=>w*(rng()-.5)
  const tuft=(points,r,t=0)=>{
    const pts=points.map(([x,y,z])=>{
      if(z<-109&&y<64){
        // Sit the free ends just outside the taper of the skull.
        const drop=Math.max(0,10-y), taper=Math.max(0,y-38)
        const width=82-.31*drop-.11*taper,depth=114-Math.min(54,.57*drop)-.21*taper
        const radius=Math.hypot(x/width,(z+97)/depth)
        if(radius>1){
          const a=1-(1-1/radius)*Math.min(1,(-109-z)/33)
          x*=a
          z=(z+97)*a-97
        }
      }
      if(y<58&&x>61){
        const back=Math.max(0,Math.min(1,(z+138)/26))
        x-=Math.min(1,(x-61)/12)*Math.min(1,(58-y)/27)*back*(slick?7:crop?5:centre?3.5:4.3)
        if(y<13&&z<-56&&z>-125){
          const cover=(1-Math.cos(2*Math.PI*(z+56)/69))*.5
          x-=8*cover*Math.min(1,(13-y)/10)
        }
      }
      return [x,y,z]
    })
    lock(pts,r,r,s,t+jitter(.23))
  }
  const end=centre?105:crop?69:sweep?87:66
  const lift=centre?6:crop?4:sweep?3:0
  const offset=centre?0:crop?9:sweep?31:-12
  const root=s*offset

  // Inward graining under the occipital bone. Break the hairline gently at
  // the ears and let a narrow peak extend below the rest of the taper.
  for(let i=0;i<85;i++){
    const f=(i+rng())/85,theta=f*1.61,x=Math.sin(theta),z=Math.cos(theta)
    const h=jitter(7),m=jitter(5),w=3*Math.sin(16*f)+jitter(5)
    const length=-end+(end-15)*Math.pow(f,centre?1.57:slick?3.2:2.45)+jitter(11)+3*Math.sin(13*f)
    const div=centre?9*s:crop?5*s:-8*s
    tuft([[div-7,95,-102],[div+24*x-7,116+h,-111-24*z],
      [55*x+div*.51-4,100+h,-102-69*z],
      [72*x-3+w*.6,75+h,-101-(93+lift*.5)*z],
      [(78+lift*.45)*x-3+m,42+h,-96-(112+lift*.47)*z],
      [(79+lift*.36)*x-2+m,11+h+15*f*f,-98-(110+lift*.44)*z],
      [76*x-2+m,-22+h+34*f*f,-99-(101+lift*.53)*z],
      [63*x+w-3,-47+h+47*f*f,-106-(83+lift*.44)*z],
      [50*x-4+w,length+14,-129-56*z+m],
      [43*x-3+w,length,-133-42*z+m]],3.4+rng()*3.1,-.08)
  }
  // Deep, close-set short layers below the crown, blending into sideburns.
  for(let i=0;i<45;i++){
    const f=(i+rng())/45,a=1.43*f,x=Math.sin(a),z=Math.cos(a),t=jitter(6)
    tuft([[56*x,70,-115-60*z],[78*x-3,42,-112-96*z],
      [81*x-3,9+t,-101-107*z],[73*x-3,-33+t+23*f*f,-114-84*z],
      [65*x-3,-57+t+44*f*f,-123-66*z],
      [54*x-3,-end+51*f*f+t,-128-51*z]],2.4+rng()*2.7,-.21)
  }
  for(let i=0;i<60;i++){
    const f=(i+rng())/60,y=jitter(6),z=-24-96*f,d=jitter(4)
    const x=67+9*Math.sin(f*2.64)
    tuft([[x-9,60,z+15],[x-2,48+y,z+4],[x+3,35+y,z-1],
      [x+5+d,23+y,z-10],[x+5+d,14+y,z-18],
      [x+d+2,5+y-21*f*f,z-30],[x-4-6*f+d,-9+y-32*f*f,z-40]],
      2.7+rng()*2.5,-.17)
  }
  for(let i=0;i<27;i++){
    const f=(i+rng())/27,z=-36-f*27,y=jitter(10)
    tuft([[60,50,z+13],[69,34,z+9],[71+5*f,21,z+5],
      [74+4*f,8,z],[74+3*f,-6+y,z-4],
      [71+5*f,-30+21*f+y,z-11]],.82+rng()*1.35,-.16)
  }
  // Mid-length breaks over the temples, directed behind the ear.
  for(let i=0;i<53;i++){
    const f=(i+rng())/53,h=jitter(8),v=jitter(7),z=-11-f*82
    const dist=lift*Math.sin(1.29+2.1*f)*.6+2*Math.sin(f*15),r=dist+v*.48
    tuft([[34,80,z-13],[61+h*.5,79+h,z-9],[74+r,60+h,z-18],
      [80+r,43+h,z-31],[81+r*.84,26+h,z-51],
      [78+r,12+h-22*f,z-69],[71+r,-4+h-33*f,z-83],
      [64+r,-21+h-35*f,z-91]],2.65+rng()*3.05)
  }

  // Baby hairs bridge the roots. Bury the first few millimetres in the
  // brow, then part and sweep them towards the ear in a continuous arc.
  if(!slick){
    for(let j=0;j<40;j++){
      const f=(j+rng())/40,h=jitter(9),k=root*(1-.44*f),z=-21*f
      tuft([[k-6,56+11*f+h,z-9],[k-2,60+14*f+h,z+6],
        [k*.67+22,62+23*f+h,z+13],
        [43+root*.32,55+28*f+h,z+11],[61+root*.12,37+41*f+h,z-4],
        [73,23+34*f+h,z-25],[76,16+21*f+h,z-40],
        [74,3+16*f+h,z-68]],1.8+rng()*2.23,-.135)
    }
  }
  // Soft overhang on the crown. Vary the flow direction, break length
  // and gap between layers independently from the cut of the nape.
  for(let j=0;j<66;j++){
    const f=(j+rng())/66,a=f*1.78,x=Math.sin(a),z=Math.cos(a)
    const t=jitter(10),w=7*Math.sin(f*20+.7*s),d=jitter(7)+w
    const u=slick?23*s:sweep?-15*s:centre?11:3
    const h=(slick?1:crop?10:6)+jitter(9)
    const r=slick?1:crop?9:centre?11:6
    const fall=centre?58:crop?21:sweep?43:39
    const tip=fall*(1-f*.82)+t+w
    const tone=(j%9<3?.14:-.06)+(1-f)*.07
    tuft([[u-6,87,-88+t],[u*.94+18*x-7,112+h,-93-35*z],
      [u*.64+45*x-3,102+h,-99-72*z],
      [u*.29+71*x-2,72+h+t,-103-(93+r*.48)*z],
      [(82+r*.46)*x+d*.38,44+h+t,-106-(108+r*.74)*z],
      [(84+r*.47)*x+d*.52,14+h+t+16*f,-112-(102+r*.76)*z],
      [(78+r*.58)*x+d,2-tip*.55+19*f,-115-(94+r*.67)*z],
      [(72+r*.62)*x+1.35*d,-tip+9*f,-123-(79+r*.47)*z],
      [68*x+1.4*d,-tip-18+9*f,-137-58*z]],1.27+rng()*2.84,tone)
  }

  // Tightly brushed back. Fan every lock out from a curved hairline,
  // then comb it in past the crown so the quiff reads in profile.
  if(slick){
    for(let i=0;i<122;i++){
      const f=(i+rng())/122,w=Math.sin(f*1.43),a=jitter(4)
      const z=2-32*w*w, y=50+5*Math.sin(f*4.4)-6*f+3*f*f+jitter(3)
      const v=1.5*Math.sin(f*9+s)+jitter(4)
      const arc=Math.cos(f*1.43)
      tuft([[64*w-3,y+1,z-11],[64*w-2,y+4,z+2],
        [69*w-2,y+17+arc*10+a,z+9],
        [73*w-3,58+49*arc+a,z+7-5*w],
        [76*w-s*5,56+69*arc+v,z-31],
        [80*w-s*6,43+83*arc+v,-92],
        [80*w-s*4,34+81*arc+v,-89-76*arc],
        [82*w-s*2,16+68*arc+v,-111-80*arc],
        [73*w-5,-2+49*arc+v,-153-53*arc],
        [67*w,-29+38*arc+v,-160-48*arc]],
        2.9+rng()*3.13,.065)
    }
    // Thin raked baby hairs trace the hairline without a raised top row.
    for(let j=0;j<51;j++){
      const f=(j+rng())/51,x=63*f,z=3-32*f*f,h=jitter(6)
      tuft([[x-2,49+h,z-9],[x,52+h,z+1],[x,58+h,z+4],
        [x+s*5,66+h,z+5],[x*1.02,87+h-17*f,z+2],
        [x*1.09,99+h-21*f,z-18]],.39+rng()*.54,-.08)
    }
    return
  }

  // Root lift on both sides of the part. Narrow the short side of a 3/7
  // part and shift the longer side forward before it folds around the ear.
  const off=sweep&&s===1
  for(let i=0;i<81;i++){
    const f=(i+rng())/81,z=-18-104*f,v=jitter(7),q=Math.sin(2.1*f)
    const k=root*(1-f*.47)
    const h=75+37*q+(off?-9:0)+v*.5
    const y=(off?-11:0)+jitter(6)+(crop?6:0)
    tuft([[k-11,h-11,z-1],[k-2,h+2,z+7],
      [k*.79+22,98+q*25+y,z+14],[47+k*.41,86+22*q+y,z+9],
      [69+k*.13,82+y,z+5],
      [80+lift*.51+v,56+q*9+y,z-8],
      [84+lift*.47+v,33+q*7+y,z-24],
      [78+lift*.32+v,19+y-18*f,z-47],[63+v,3+y-29*f,z-66]],
      3.1+rng()*3.6,-.02)
  }
  if(centre){
    // Curtain bangs lift away from the centre before curving back in
    // towards the cheek. Keep the two falls slightly asymmetric.
    for(let i=0;i<78;i++){
      const f=(i+rng())/78,h=jitter(8),k=f*1.08,u=Math.sin(12*f+.9*s)*5
      const z=20-66*f*f
      const r=jitter(7),a=3*s+u*.71+r
      tuft([[-6,54+33*f,-11-46*f],[-2,72+h+22*f,6-41*f],
        [14,95+h+14*f,17-51*f],[35+15*f,90+h+8*f,25-58*f],
        [46+23*k+a,71+h,22-61*f],[42+32*k+a,49+h,z-8*f],
        [31+49*k+a,25+h+8*f,z-17*f],[28+47*k+a,4+h+10*f,z-26*f],
        [44+34*k+a,-16+h+19*f,z-8-28*f]],2.95+rng()*3.8,.046)
    }
    for(let i=0;i<31;i++){
      const f=(i+rng())/31,h=jitter(7),u=jitter(7)+5*s
      tuft([[-4,56,-8],[2+f*3,72+h,11],[12+9*f,85+h,23],[14+31*f,69+h,28-9*f],
        [15+36*f+u,44+h,25-13*f],[14+32*f+u,16+h,21-16*f],
        [13+29*f+u,5+h,16-16*f],[24+31*f,-12+h,12-16*f]],.68+rng()*1.68,.17)
    }
    for(let j=0;j<17;j++){
      const f=rng(),a=jitter(7),u=3*s+jitter(11)
      tuft([[-4,69,-14],[3,75+a,9],[14+6*f,79+a,24],
        [17+11*f+u,56+a,27],[11+14*f+u,25+a,24],
        [4+18*f+u,6+a,17],[13+17*f+u,-8+a,14]],.48+rng()*.91,.2)
    }
  }else if(crop){
    for(let j=0;j<32;j++){
      const f=(j+rng())/32,x=7*s+66*f,z=2-27*f*f,d=jitter(12)
      tuft([[x*.5,84,-69],[x*.72,113,-54],
        [x*.78,108-23*f,-14],[x,86-16*f,z+5],
        [x,55+d,z+17],[x+4,41+d,z+14],[x-3,24+d,z+12]],2.62+rng()*2.7,-.18)
    }
    // Textured crop with a subtle break at the lifting roots. Each small
    // cluster has its own tilt, length, bends and a few escaping filaments.
    for(let clump=0;clump<19;clump++){
      const p=(clump+.5)/19,h=jitter(21),w=jitter(18),end=jitter(28)
      const x=9*(1-p)*s+73*p,dir=jitter(20)+4*s
      for(let j=0;j<6;j++){
        const f=p+jitter(.09),a=jitter(6),l=end+jitter(11),v=5*Math.sin(p*9.6)+w
        const z=18-43*f*f
        tuft([[x*.54,91,-97+v],[x*.69,126-29*f+h*.36,-72+v],
          [x*.82+v,127-36*f+h,-34+v],
          [x+v*.61,107-25*f+h,4-38*f*f+v],
          [x+5+v*.43,78-19*f+h,19-46*f*f+v*.56],
          [x+7+a,54-14*f+h*.6,z+9+v*.32],
          [x+a,31+h*.45+l*.5,z+5],
          [x-7+dir+a,12+l,z+2],[x-9+dir,1+l,z-2]],
          j===0?.85:2.43+rng()*2.91,.065+j*.009)
      }
    }
  }else if(off){
    for(let i=0;i<52;i++){
      const f=(i+rng())/52,h=jitter(10),z=-2-40*f
      tuft([[25,53,z-11],[35,65+h,z+8],[56,77+h,z+1],[71,62+h,z-11],
        [79,42+h,z-28],[80+jitter(7),22+h,z-53],
        [73,12+h,z-87],[62,2+h,z-118]],2.31+rng()*3.5)
    }
  }else{
    for(let i=0;i<99;i++){
      const f=(i+rng())/99,h=jitter(7),v=jitter(8),d=Math.sin(f*6.3)*6
      const z=10-44*f*f,y=-13+39*f+h
      tuft([[-35,56+y*.2,-9-51*f],[-28,72+y*.74,7-42*f],
        [-9,84+y,23-34*f],[23,77+y+d,32-44*f],
        [49+d,56+y,24-45*f],[57+15*f+v,36+y,z+7],
        [59+21*f+v,13+y,z-4],[64+15*f+v,-4+y,z-23],
        [73,-18+y,z-54]],2.9+rng()*4,.063)
    }
    for(let j=0;j<27;j++){
      const f=rng(),h=jitter(10),d=jitter(7)
      tuft([[-33,56,-13],[-27,65+h,11],[-6,67+h,27],
        [19,40+22*f+h,30],[34+11*f,24+h,23],
        [37+17*f+d,13+h,12],[34+21*f+d,-5+h,5]],1+rng()*1.49,.14)
    }
  }
}
