import {hairline,sideburn,mirror,mix} from '../grooms.js'
import {shoulderWisps} from './shoulder.js'

// Half up, with three distinct paths. The upper sweep goes into the
// knot, an underlayer falls behind it, and two sections go in front
// of the shoulders. Keeping each guide on one side of the collar also
// lets the garment fitter choose a consistent surface during a turn.
function sweep(c,s,part){
  const {jitter:j,rand:r,lock,bunch,stray}=c
  for(let layer=0;layer<2;layer++){
    const n=layer?51:62
    for(let i=0;i<n;i++){
      const t=(i+r())/n,f=Math.sin(t*1.47),u=f**.79
      const a=part*s*(1-t*.68),z=3-109*t
      const lift=(4+1.7*Math.cos(t*9+s))*layer+j(1.1)
      const dip=Math.cos(13*t+s)*2.7
      const p=mirror([
        [a-5,56+48*u,z-19],[a,72+47*u,z-4],
        [19+a,79+42*u+lift,z+8],
        [44+.82*a,68+43*u+lift,z+7],
        [65+.48*a,47+43*u+lift,z-6],
        [74+6*u+lift,28+42*u+lift,z-28],
        [79+3*u+lift,14+39*u+dip,z-54+9*t],
        [80-11*u+lift,6+33*u+dip,-90-75*t],
        [76-21*u+lift,5+31*u+dip,-129-54*t],
        [62-22*u+lift,9+24*u+dip,-168-30*t],
        [41-15*u+lift,16+17*u,-189-17*t],
        [16-6*u,24+9*u+j(2),-211-4*t],
        [2,28+j(3),-209+j(4)]
      ],s)
      if(layer)bunch(p,3.58+j(.62),3,.047+.065*Math.sin(21*t),.73,'silk')
      else lock(p,5.41+j(.62),-.143,'lining')
      if(i%5===0)stray(p,2.8+r()*2)
    }
  }
  // The underside of the temples is visible when a side lock lifts.
  // Continue it towards the concha rather than cutting a straight edge.
  for(let i=0;i<31;i++){
    const u=(i+r())/31, x=s*part
    const p=mirror([[x,81,-36],[x+23,78,-3],[50,59,1],
      [63,41,-4-8*u],[70+4*u,23,-4-24*u],[72+5*u,5-9*(1-u),-8-39*u],
      [70+7*u,-15+25*u,-21-49*u],[68+8*u,-25+28*u,-57-32*u]],s)
    lock(p,2.81+j(.33),-.07,'silk')
    if(i%5===0)stray(p,1.76)
  }
  // Connect the lower rim to the twist. A second layer exits under
  // the knot and dissolves into the longer sections on either side.
  for(let k=0;k<42;k++){
    const u=(k+r())/42,h=65*u
    const p=mirror([[h*.84,98,-111],[h,84,-171+h*.42],
      [h,60,-193+h*.39],[h*.86,29,-205+h*.31],
      [h*.9,4,-201+h*.34],[h,-25,-199+h*.28],[h*1.16,-69,-193+h*.26],
      [h*1.27,-116,-191+h*.23],[h*1.34,-173,-185+h*.25]],s)
    lock(p,5.44+j(.7),-.17,'lining')
  }
  for(let i=0;i<24;i++){
    const f=(i+r())/24
    const p=mirror([[47,51,-41],[64,51,-45],[75,36,-63],
      [81,18,-76-17*f],[85,8,-89-30*f],[84,-1,-101-43*f],
      [77-9*f,-9,-141-32*f],[63-10*f,-17,-161-23*f],
      [49-9*f,-33,-180-18*f],[37,-94,-191-j(3)]],s)
    lock(p,4.29+j(.55),-.041,'silk')
  }
  // Centre of the crown curls over the back of the head and goes
  // *under* the satin. Raised ridges on each side soften the part.
  for(let i=0;i<39;i++){
    const f=(i+r())/39,x=54*f,h=6*Math.cos(f*1.6)+j(2)
    const p=mirror([
      [part*s*.45,94,-48],[x*.76,116+h-12*f*f,-73],
      [x,117+h-14*f*f,-102],[x*1.15,106+h-15*f*f,-139+7*f],
      [x*1.1,82+h-14*f,-172+13*f],[x*.78,56+h-7*f,-194+7*f],
      [x*.41,35+h,-204+j(2)],[5+7*f,26+j(4),-208+j(3)]
    ],s)
    bunch(p,4.01+j(.74),3,.034,.73,'silk')
    if(i%6===1)stray(p,3.4)
  }
}

// A lock turns at the jaw and broadens towards the clavicle. The outer
// layer is slightly shorter and its turn starts earlier than the lining.
function overShoulder(c,s){
  const {jitter:j,rand:r,bunch,lock,stray}=c
  for(let k=0;k<3;k++){
    const n=[28,23,14][k]
    for(let i=0;i<n;i++){
      const f=(i+r())/n
      const wave=Math.sin(f*9.3+.52*s)*2+j(.82)
      const depth=k*4.35+wave
      const film=7.5*k+1.9*wave+j(2)-15
      const delay=12*f+3*k+1.5*s
      const end=350+3*s-7*k+4*Math.sin(4*f+s)+j(2.8)
      const shift=2*s+2*Math.sin(4*f)+wave
      const width=47*f
      const p=[
        [62,32,-88-32*f],[74+3*k,17,-84-43*f],
        [72+6*f+depth,-13,-85-32*f],
        [70+16*f+depth,-45,-81-22*f],
        [66+21*f+depth,-79,-68-24*f],
        [66+23*f+depth,-114,-55-19*f],
        [63+35*f+depth,-142,-48-15*f+film*.55],
        [58+42*f+shift,-164-delay,-37-14*f+film*.66],
        [56+47*f+shift,-186-delay,-26-14*f+film*.75],
        [62+51*f+shift,-208-delay,-11-14*f+film*.89],
        [62+48*f+shift,-230-delay,2-13*f+film],
        [67+47*f+shift,-252-delay,11-13*f+film]
      ]
      // The first bend arrives a little later on the surface. The
      // smaller nested lifts underneath keep the fold from splitting.
      const centre=60+width+shift
      const radius=33+16*f+k+2*s
      const reach=end-radius
      p.push([centre+7,-266-delay*.4,21-14*f+film],
        [centre+3,-(reach-13),28-17*f+film],[centre,-reach,32-18*f+film])
      for(let q=1;q<=8;q++){
        const angle=q/8*(2.32-.18*f+.064*k)
        p.push([centre-radius*(1-Math.cos(angle)),
          -reach-radius*Math.sin(angle),32-18*f+film-8*angle])
      }
      const path=mirror(p,s)
      if(!k)lock(path,5.17+j(.46),-.112,'lining')
      else bunch(path,3.76+j(.47),4,.045*k,.73,'ribbon')
      if(i%2===1)bunch(path.slice(9),2.96+j(.25),3,.04,.58,'ribbon')
      if(i%5===1)stray(path,2+r()*1.6)
    }
  }
}

// Fine curtain bangs skim the cheekbones, leaving both eyes clear.
function curtain(c,s,part){
  const {jitter:j,rand:r,bunch,lock,stray}=c
  for(let i=0;i<38;i++){
    const f=(i+r())/38,root=part*s,wave=1.4*Math.sin(f*13+s)
    const p=mirror([
      [root-2,79,-42],[root+3,86,-14-18*f],
      [root+13+7*f,83+17*f,11-12*f],
      [26+root+18*f,65+18*f,23-13*f],
      [36+root+19*f,40+17*f,24-19*f],
      [46+root*.5+18*f,18+13*f,17-25*f],
      [56+13*f+wave,3,11-23*f],
      [63+11*f+wave,-13-8*f,-4-27*f],
      [68+5*f,-22-20*f,-22-29*f],
      [70,-23-27*f+j(7),-53+6*f]
    ],s)
    if(i<11)lock(p,.43+r()*.39,.08,'fringe')
    else bunch(p,1.43+j(.41),3,.08,.9,'ribbon')
    if(i%4===0)stray(p,2.62+r()*2)
  }
  for(let k=0;k<12;k++){
    const t=(k+r())/12
    const p=mirror([[s*part,78,-13],[s*part+10,78,13],
      [24+s*part+13*t,61,22],[37+s*part+14*t,28,21],
      [47+s*part+15*t,3,17-13*t],[55+8*t,-28,8-16*t],
      [65+8*t,-49+12*t,-13-24*t],[65+9*t,-80+51*t+j(7),-22-31*t]],s)
    lock(p,.24+r()*.21,.064,'fringe')
    if(k%3===0)stray(p,3.1)
  }
}

// Stagger the curls in depth as well as across the back. The upper
// bundle leaves the knot narrower than the free hair at the nape.
function cascade(c,s,cut){
  const {rand:r,jitter:j,bunch,lock,stray}=c
  for(let i=0;i<35;i++){
    const f=(i+r())/35,x=25*f,t=9*f+s
    const path=[[x,73,-158],[x,34,-196],[x+6,17,-202],
      [x+12,-20,-189],[x*1.38,-54,-191-8*f],
      [x*1.59,-104,-199],[x*1.78,-157,-200],
      [x*2.12,-196,-198],[x*2.31,-263,-201+15*Math.sin(t)]]
    lock(mirror(path,s),5.3+j(.8),-.15,'lining')
  }
  for(let k=0;k<3;k++){
    const tied=k===2,n=[49,42,31][k]
    for(let i=0;i<n;i++){
      const f=(i+r()-.77)/(n-.55),a=f*1.51
      const u=Math.sin(a),v=Math.cos(a)
      const d=Math.sin(f*17+s*.73+k)*3.3+j(1.25)
      const w=2+8*k+d
      const p=tied?[
        [u*26,68,-174],[u*19,46,-197],[u*12,26,-208],
        [u*19,3,-208],[u*31,-31,-207+d],[u*43,-66,-210+d]
      ]:[
        [u*34,83,-101],[u*54,80,-107-48*v],[u*71,52,-107-61*v],
        [u*(76+w),25,-109-84*v-8*k],[u*(77+w),-22,-116-71*v-5*k],
        [u*(78+w),-66,-125-57*v-4*k]
      ]
      const phase=1.31*f+s*.43+k*.27+Math.sin(6*f+s)*.24
      const length=cut.length-64*f*f-13*k+8*Math.sin(phase*2.5)+j(7)
      for(let q=1;q<=24;q++){
        const t=q/24,y=mix(66,length,t)
        const edge=tied?44+55*t:78+30*Math.sin(t*2.48)+w+9*t
        const rear=tied?211+21*Math.sin(t*2.4)-16*f:128+57*v+28*t+w
        const flow=phase+t*7.65+t*t*4.35
        const curl=(6+19*t)*Math.min(1,4*t)
        const x=edge*u+curl*Math.sin(flow)*(.44+.56*u)-20*u*t**4+d*(t+.13)
        const z=-rear-curl*.81*Math.cos(flow)
        p.push([x,-y+31*t**8,z])
      }
      const path=mirror(p,s)
      if(k===0)lock(path,6.18+j(.81),-.135,'lining')
      else bunch(path,4.82+j(.79),5,.02+.06*k,.93,'ribbon')
      if(k&&i%2===1)bunch(path.slice(12),3.45+j(.63),2,.042,.7,'ribbon')
      if(i%4===0)stray(path,3+r()*3)
    }
  }
}

export function ribbon(c,cut){
  for(const s of [-1,1]){
    sweep(c,s,cut.part)
    cascade(c,s,cut)
    overShoulder(c,s)
    curtain(c,s,cut.part)
    hairline(c,s,false,cut)
    sideburn(c,s,false,34)
  }
  for(const s of [-1,1])shoulderWisps(c,s,.65,true)
}
