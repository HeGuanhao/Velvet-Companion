import {makeComb,mirror} from './grooms.js'

const halfPi=Math.PI*.5
const smooth=t=>t<0?0:t>1?1:t*t*(3-2*t)

// One perimeter running from the back of the ear to the middle of the
// neck. Its angle is measured on the lower head ellipse. The oblique
// line from the side eases into a very shallow arc across the back.
function edgeDepth(cut,a){
  const u=Math.max(0,Math.min(1,a/1.24))
  const slope=.68*Math.sin(1.24*u)/Math.sin(1.24)+.32*(1-Math.cos(1.24*u))/(1-Math.cos(1.24))
  const keep=1-smooth(a/.68)
  const long=['centre','wavy','sidePart'].includes(cut.fringe)
  const lift=long?5.2:['slick','natural','retro'].includes(cut.fringe)?-1:1.7
  return 23+lift*keep+(cut.nape-34)*slope+1.6*smooth((a-1.1)/.47)
}

function grade(cut,guides){
  for(const {points,finish} of guides){
    if(points.at(-1).z> -105)continue
    for(const p of points){
      if(p.z> -108||p.y> -8)continue
      const a=Math.atan2((-p.z-111)/57,Math.abs(p.x)/67)
      const d=edgeDepth(cut,a)-(finish==='lining'?9:5)
      const excess=-p.y-d
      const weight=smooth((-p.z-108)/6)
      p.y+=weight*.5*(excess+Math.sqrt(excess*excess+9))
      const taper=smooth((-p.y-30)/48)
      const contour=164+Math.max(0,p.y+79)*.72-p.x*p.x*.0062
      const extra=-p.z-contour
      p.z+=taper*.47*(extra+Math.sqrt(extra*extra+11))
    }
  }
}

// Keep the ponytail below the band free. Only the underlayer ahead
// of the knot turns upward, following the lower edge behind each ear.
function gather(c,guides){
  for(const {points} of guides)for(const p of points){
    if(p.z>=-108||p.z<=-191||p.y>=-12)continue
    const t=smooth((-p.z-108)/12)*smooth((p.z+191)/21)
    const excess=-p.y-(23+1.03*(-p.z-111))
    p.y+=t*.5*(excess+Math.sqrt(excess*excess+9))
  }
  for(const s of [-1,1]){
    const a=mirror([[61,28,-101],[75,18,-105],[78,0,-112],[76.4,-26,-115],
      [69.5,-44,-130],[56,-60,-150],[43,-72,-169],[20,-70,-195],[7,-68,-205]],s)
    const b=mirror([[51,57,-84],[70,51,-101],[78,43,-121],[76,25,-139],
      [71,7,-153],[59,-13,-171],[41,-34,-190],[22,-55,-204],[7,-67,-209]],s)
    c.fan(56,a,b,2.24,{curve:2,spread:.83,finish:'temple',tone:-.052})
  }
}

// Open the outer layer around the occipital ridge. Keep the close-set
// roots at the nape, and let the longer sections start further forward
// on the crown. The angle is measured from the back of the head.
function sweepLayers(c,guides){
  for(const g of guides){
    if(g.anchor||g.points.at(-1).z> -103)continue
    for(const p of g.points){
      const q=smooth((-p.z-105)/55)*smooth((p.y+61)/65)
      const trim=q*Math.exp(-(((p.y-49)/44)**2))
      p.z+=7.5*trim
      p.x*=1-.036*trim
    }
    if(g.finish!=='lining'&&g.points.at(-1).z< -133)g.radius*=.84
  }
  const {rand:r,jitter:j,lock,stray}=c
  for(const s of [-1,1])for(let k=0;k<43;k++){
    const t=(k+.4+j(.21))/43
    const a=1.5*t,side=Math.sin(a)
    const phase=2.6*k+.8*s
    const lift=2.36*Math.sin(phase)+j(1.61)
    const turn=.413*side+j(.067)
    const end=-44+27*t+j(8)
    for(let i=0;i<5;i++){
      const angle=a+(i-2)*.0084+j(.003)
      const fly=i===4
      const h=lift+(fly?2.37:0)+j(1.26)
      const line=[]
      function section(y,back,flank,lean,loft){
        const b=angle+lean*turn
        const radius=back+(flank-back)*side*side+loft*h*.01
        line.push([80*radius*Math.sin(b)+j(.35),y+j(.96),
          -104-109*radius*Math.cos(b)+j(.42)])
      }
      section(94,.16,.36,.9,0)
      section(121,.35,.57,1.13,.29)
      section(116,.55,.78,1,.58)
      section(101,.727,.923,.75,.86)
      section(82,.904,1.043,.49,1)
      section(62,1.003,1.101,.23,1)
      section(42,1.021,1.105,.05,1)
      section(22,1.007,1.068,0,.86)
      section(3,.961,1.019,-.015,.58)
      section(end*.47,.87,.982,.035,.25)
      section(end+j(3),.782,.91,.09,0)
      const path=mirror(line,s)
      lock(path,fly?.61:1.67+j(.54),.026+.08*Math.sin(phase),fly?'loose':'ribbon')
      if(i===3)stray(path,2.2+r()*3.27,.081)
      if(fly){
        // Vary the peak and length of each fine arc. Both ends stay
        // inside the main layer, so the fine hairs never float free.
        const fan=1+Math.floor(4*r())
        const height=.23+.4*r(),loft=1.08+r()*3.1
        const sway=j(3.2)
        for(let n=0;n<fan;n++){
          const slip=j(1.25)
          const wisp=path.map(([x,y,z],m)=>{
            const u=m/(path.length-1)
            const pull=Math.exp(-(((u-height)/.155)**2))*loft-1.4
            const scatter=(sway*Math.sin(u*5)+slip)*Math.sin(u*Math.PI)
            return [x+s*(side*pull+.8*scatter)+j(.49),
              y+pull*(1-u)*.74+j(.52),z-(1-.55*side)*pull+.8*scatter+j(.51)]
          })
          lock(wisp,.31+r()*.43,.085,'loose')
        }
      }
    }
  }
}

// Two short layers turn with the neck. Close-set, fine ends under the
// longer locks stop the clumps above them imprinting scallops at the edge.
export function finishNape(style,cut,guides,edge){
  const c=makeComb('collar-'+style,true)
  if(cut.fringe==='tie'){
    gather(c,guides)
    edge.push(...c.guides)
    return
  }
  grade(cut,guides)
  grade(cut,edge)
  const {rand,jitter:j,lock}=c
  const neat=['slick','retro','natural'].includes(cut.fringe)
  const long=['centre','wavy','sidePart'].includes(cut.fringe)
  for(const s of [-1,1])for(let layer=0;layer<2;layer++){
    const count=layer?92:157
    for(let i=0;i<count;i++){
      const a=(i+rand())/count*halfPi
      const u=Math.sin(a),side=1-smooth((a-.12)/.52)
      const d=edgeDepth(cut,a)+j(layer?1.12:.72)+.41*Math.sin(a*17+s)
      const sweep=(neat?.25:.176)*Math.sin(1.8*a)
      const dx=j(.49),dz=j(.64)
      const h=layer*1.47
      const p=[]
      function sample(y,rx,rz,t){
        p.push([rx*Math.cos(a-sweep*t)+dx,y,-111-rz*Math.sin(a-sweep*t)+dz])
      }
      sample(21+j(9),65,70,1)
      sample(5+j(3),73+h,84,.77)
      sample(-d*.31,74.5+h,79+h,.58)
      sample(-d*.62,70.5+h+3.2*side,67+h,.34)
      sample(-d*.82,66.8+h+6.2*side,58+h,.14)
      // Tuck long points against the neck below the occipital bone.
      const tuck=long?4.6*smooth((d-90)/18):0
      sample(-d,63.7-7*u+7.8*side,53+.44*layer-tuck,0)
      lock(mirror(p,s),layer?1.04+rand()*.44:1.77+rand()*.43,layer?-.083:-.155,'neck')
    }
  }
  // Overlap the first millimetres of the neckline with the moving
  // ear. The lower ends run tangent to the perimeter on either side.
  if(long)for(const s of [-1,1])for(let i=0;i<64;i++){
    const f=(i+rand())/64
    const span=-6+30*f
    const depth=28+span*1.16+j(1.15)
    const z=-111-span
    const w=72.8-4.4*f*f+j(.9)
    lock(mirror([[w-6,28,z+5],[w+3,13,z+3],[w+2,-3,z+2],
      [w+1,-depth*.62,z+1],[w,-depth*.84,z+.35],[w-1,-depth,z]],s),
      1.11+rand()*.61,-.15,'neck')
    c.guides.at(-1).anchor=s>0?4:3
  }
  if(cut.fringe==='centre'||cut.fringe==='sidePart')sweepLayers(c,guides)
  edge.push(...c.guides)
}
