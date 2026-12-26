// The visible twists are separate trajectories. Give each wave an
// individual phase and pitch, then taper the ends at different heights.
export function layered(style,s,lock,random){
  const lob=style==='flow_lob'
  const jitter=span=>span*(random()-.5)
  const fall=(path,r,t=0)=>lock(path,r,r,s,t+jitter(.27))
  const part=s*(lob?4:-13),tuck=lob?s<0:s>0
  // Fine foundation flowing over the scalp and behind the ears.
  for(let i=0;i<71;i++){
    const f=(i+random())/71,k=part*(1-.58*f),h=jitter(6)
    const z=4-109*f,r=63+49*Math.pow(Math.sin(f*1.51),.69)+h
    const a=jitter(6),w=jitter(8)
    fall([[k-8,r-10,z-14],[k,r+4,z+4],[21+.79*k,r+9,z+9],
      [49+.52*k,52+52*Math.sin(f*1.53)+h,z+8],
      [67+.19*k,39+40*f+h,z-4],[77+5*f+w*.38,27+24*f+a,z-17],
      [79+3*f,16+13*f+a,z-40],[74+4*f,7-19*f,z-68+23*f],
      [68+w,-22-28*f,-118-35*f],[66+w,-71,-126-33*f],
      [65+w,-127,-152-16*f],[71+w,-175,-173-11*f]],3+random()*3.48,-.137)
  }
  for(let i=0;i<43;i++){
    const f=(i+random())/43,z=-60-53*f,h=jitter(6),w=jitter(8)
    fall([[part-5,94,z],[part+3,115+h,z-4],[28+.26*part,117+h,z-7],
      [53,96+h,z-18],[74,73+h,z-26],[82-6*f,33+h,-109-42*f],
      [76+w-14*f,-19,-121-40*f],[68+w-12*f,-80,-136-34*f],
      [67+w-11*f,-126,-154-29*f]],3.5+random()*3)
  }
  for(let i=0;i<28;i++){
    const f=(i+random())/28,h=jitter(6),r=part
    fall([[r-7,59,-9-f*14],[r,63+h,7-f*12],[r+15,65+h+9*f,12-8*f],
      [32+r*.71,60+10*f+h,12-6*f],[53+r*.34,47+h+7*f,5-11*f],
      [65,28+h+7*f,-8-11*f],[75,14+h,-32-21*f],
      [76,7,-72-27*f],[71,-25,-108-19*f]],2+random()*2.1,-.06)
  }

  // Part into small sections at the nape. Some waves fold underneath,
  // leaving glimpses of the deeper locks for highlights to travel across.
  for(let group=0;group<11;group++){
    const phi=group*.98+s*.34+jitter(.83),rise=jitter(14)
    const phase=group%3*.43+.12*s
    const len=(lob?242+jitter(29):487+jitter(127))-group*(lob?2:5)
    const breadth=lob?6+random()*7:14+random()*9
    const beat=lob?.039+jitter(.006):.032+jitter(.004)
    for(let j=0;j<10;j++){
      const f=(group+(j+random())/10)/11,a=1.5*f,x=Math.sin(a),z=Math.cos(a)
      const h=jitter(7),k=part*.52+jitter(6),r=jitter(11),d=jitter(11)
      const layers=j<3?-6:4
      const path=[[k-7,89,-79+h],[k+x*17,115+h,-96-z*16],
        [k*.56+45*x,105+h,-104-39*z],
        [73*x,75+h,-102-70*z],[85*x+2*Math.sin(phi),38+h,-101-89*z],
        [84*x+r*.51,-4+rise,-105-84*z-layers],
        [78*x+r,-51+rise,-119-59*z-layers]]
      const end=len+jitter(lob?30:52)
      const pivot=lob?62:79,spread=phase+jitter(.31)
      for(let k=0;k<=11;k++){
        const y=pivot+(end-pivot)*k/11
        const wave=(y-pivot)*beat+phi*.55+spread
        const fz=Math.min(1,(y-49)/94)
        const x0=74*x+r+Math.sin(wave)*breadth*fz+6*Math.cos(2*wave)*fz
        const z0=130+fz*(lob?44:56)+35*z+Math.cos(wave)*breadth*fz+d
        const flare=lob?16*Math.pow(k/11,2):10*Math.sin(wave-.78)
        path.push([x0+flare*x,-y+rise*.46,-z0-layers])
      }
      fall(path,j===0?.9:2.35+random()*3.14,.06*Math.cos(phi)+layers*.013)
    }
  }

  // Sweep one side over the shoulder. Start the spiral above the collar,
  // then open up the lower arc and separate out a few loose tendrils.
  const locks=lob?(tuck?3:5):(tuck?3:6)
  for(let g=0;g<locks;g++){
    const phase=.93*g+.57*s+jitter(.68)
    const curl=lob?12+jitter(8):16+jitter(8)
    const reach=lob?248+10*g+jitter(38):(tuck&&g===0?224:421)+jitter(99)-g*6
    const color=jitter(.18)
    const n=lob?10:tuck?7:11
    for(let j=0;j<n;j++){
      const f=(g+(j+random())/n)/locks,h=jitter(6)
      const offset=jitter(10),z=-3-36*f,r=part+jitter(5)
      const height=60+41*Math.sqrt(f)+h
      const x=65+17*f+offset
      const path=[[r-8,height-8,z-13],[r+1,height+6,z+9],
        [24+.62*r,height+9,z+17],[52+.44*r,56+h+30*f,z+13],
        [70+9*f,29+h+21*f,z+3],[x+10,1+h+18*f,z-12],
        [x+4+9*Math.cos(phase),-35+h,z-17],[x+6+12*Math.cos(phase+.4),-58+h,z-16]]
      const end=reach+jitter(31),delta=phase+jitter(.33)
      for(let k=0;k<=12;k++){
        const y=81+(end-81)*k/12
        const a=(y-90)*(lob?.03:.035)+delta
        const envelope=Math.min(1,(y-53)/66)
        const bend=curl*Math.sin(a)*envelope
        const front=Math.min(1,Math.max(0,(y-205)/121))
        const roll=lob?10*Math.sin(phase)*Math.pow(k/12,2):9*Math.sin((y-91)*.019)
        path.push([x+3+11*envelope+roll+bend+(1-envelope)*11*Math.cos(phase+1),-y,
          z-13+front*(88+24*f)+Math.cos(a)*curl*envelope+offset])
      }
      fall(path,j<2?.76+random():1.68+random()*2.35,color+.087)
    }
  }
  // Transition over the shoulder from the side locks into the back.
  for(let j=0;j<27;j++){
    const f=(j+random())/27,h=jitter(8),v=jitter(14),x=78+v,t=Math.sin(8*f+s)
    const end=lob?235+jitter(39):330+jitter(87)
    fall([[part-7,75,-45],[28,113+h,-45],[61,93+h,-42-f*29],
      [80,57+h,-45-f*49],[82+v*.41,16,-75-39*f],
      [x+5*t,-24,-111-36*f],[x+7*t,-71,-117-36*f],
      [x+6*t,-108,-129-29*f],[x+9,-137,-141-25*f],
      [x+13,-169,-143-29*f],[x+9,-193,-155-29*f],
      [x+3*t,-end,-169-19*f]],j<7?.82:1.66+random()*1.55,.035)
  }
  for(let j=0;j<15;j++){
    const f=random(),h=jitter(6),x=53+15*f
    fall([[part-8,55,-12],[part-2,66+h,9],[23+part*.76,63+h,19-7*f],
      [x-11,48+h,14-6*f],[x+3,23+h,11-13*f],[x+7,-8,-3-12*f],
      [x+6,-41,-14+4*f],[x+2,-69,-15+9*f],[x+8,-104,-26+6*f],
      [x+13,-131-52*f,-23+5*f]],.43+random()*1.17,.11)
  }
}

// Raise the tie to the upper occiput. The lower half gathers upward
// from the nape while the temples and hairline comb in from the front.
export function pony(s,lock,random){
  const jitter=n=>n*(random()-.5)
  const lay=(path,r,t=0)=>lock(path,r,r,s,t+jitter(.23))
  for(let j=0;j<114;j++){
    const f=(j+random())/114,x=Math.sin(f*1.56),u=Math.cos(f*1.56)
    const y=52+4*Math.sin(f*3.9)-14*f*f+jitter(4)
    const z=4-27*x*x,q=jitter(5)
    lay([[64*x-4,y,z-11],[64*x-2,y+4,z+2],
      [69*x-3,y+15+u*7,z+2],
      [76*x-2,50+54*u+q,-23-24*x*x],
      [78*x-1,43+79*u+q,-76-15*x*x],
      [68*x-2,48+62*u+q,-130-6*x*x],
      [46*x-2,68+26*u+q,-165],
      [22*x-2,83+15*u+q,-180],
      [13*x-2,99+9*u+q,-200]],2.8+random()*3.17)
  }
  for(let j=0;j<87;j++){
    const f=(j+random())/87,x=67+5*f,z=-24-f*97,q=jitter(6)
    const h=-22+26*Math.sin(f*3.6)+q
    lay([[x-8,h,z-17],[x,h+8,z-10],
      [x+4,11+9*Math.sin(f*4.4)+q,z-14],
      [80-8*f,24-8*f+q,-58-84*f],
      [78-13*f,36+q,-105-46*f],
      [59-12*f,48+q,-143-25*f],[33,70+q,-169-6*f],
      [15,89+q,-182],[13,104+q,-206]],2.16+random()*2.77,-.03)
  }
  for(let j=0;j<99;j++){
    const f=(j+random())/99,x=Math.sin(f*1.47),z=Math.cos(f*1.47)
    const h=jitter(9),d=jitter(6)
    lay([[37*x-3,-84+41*f+h,-113-18*z],
      [45*x-2,-64+38*f+h,-121-24*z],
      [58*x-3,-42+32*f+h,-115-45*z],
      [69*x-2,-18+23*f+h,-112-61*z],
      [75*x-2,9+17*f+h,-107-74*z+d],
      [66*x,39+11*f,-124-58*z+d],
      [47*x,61+h,-149-31*z],[23*x-1,79+h,-176-10*z],
      [16*x-2,94+h,-191-6*z],[10*x-3,102+h,-210]],3.5+random()*2.74,-.08)
  }
  // Comb a thinner layer between the outer edge of the forehead and
  // the gathered sections above the ears.
  for(let j=0;j<66;j++){
    const f=(j+random())/66,h=jitter(6),z=-13-32*f
    lay([[53,32+18*f,z+1],[63,37+17*f+h,z-1],
      [72+3*f,33+23*f+h,z-14],
      [78+2*f,26+31*f+h,z-46],[76-3*f,34+31*f+h,z-85],
      [64-13*f,49+27*f+h,z-115],[41-9*f,62+19*f,z-139],
      [16,86+h,-185],[10,102+h,-207]],2.13+random()*2.47,-.023)
  }
  // Cross a narrow twist of hair around the gathered base. Each path turns
  // a full revolution so the tie remains closed at every viewing angle.
  for(let j=0;j<21;j++){
    const f=(j+random())/21,r=22+jitter(3)
    const loop=[]
    for(let k=0;k<=16;k++){
      const a=2.9*Math.PI*k/16+f*1.9
      loop.push([Math.cos(a)*r,80+18*f+Math.sin(a)*r*.79+4*k/16,
        -174-20*f+Math.sin(a)*r*.59-4*k/16])
    }
    lay(loop,1.43+random()*.81,.17)
  }
  // Alternate the direction of the curved ends and taper the silhouette.
  for(let j=0;j<119;j++){
    const f=(j+random())/119,theta=f*3.14,x=Math.sin(theta),z=Math.cos(theta)
    const w=jitter(17),v=jitter(23),a=jitter(11)
    const phi=1.55*theta+s*.83,h=368+jitter(132)-44*x
    const path=[[x*9-2,82+7*z,-174+7*z],[x*13-2,94+9*z,-188+5*z],
      [x*19-2,110+16*z+a*.4,-203+8*z],
      [x*30+w*.4-1,110+23*z+a,-228+5*z],
      [x*37+w,89+19*z+a,-246-24*z-v*.43],
      [x*42+w,46+16*z,-254-27*z-v*.62],
      [x*43+w+3*s,-8+11*z,-255-26*z-v]]
    for(let k=1;k<=10;k++){
      const y=9+(h-9)*k/10,t=k/10
      const drift=16*Math.sin(y*.021+1.22)
      const swing=(5+t*14)*Math.cos(y*.026+phi)
      path.push([x*(43-10*t)+w+s*drift+swing,-y,
        -253-26*z-v-11*Math.sin(t*6+phi*.23)-t*t*(61+22*Math.sin(2*theta))])
    }
    lay(path,j%8===0?.87:1.67+random()*2.26,.05)
  }
  for(let j=0;j<(s<0?15:9);j++){
    const f=random(),h=jitter(8),x=57+12*f
    lay([[32,52,-15],[42,57+h,1-14*f],[56,43+h,1-17*f],
      [x,23,-3-19*f],[x+5,-12,-11-15*f],
      [x+3,-41,-15-13*f],[x+2,-64,-18-15*f],
      [x+3,-92,-25-18*f],[x+8,-107-49*f,-33-18*f]],.45+random()*.94,.09)
  }
  for(let j=0;j<19;j++){
    const f=random(),z=-109-20*f,x=51+16*f
    lay([[x,28,z],[x+3,1,z-6],[x+4,-21,z-12],
      [x+2,-54,z-13],[x-4,-77,z-14],[x-7,-103-36*f,z-19]],.22+random()*.56,-.015)
  }
}
