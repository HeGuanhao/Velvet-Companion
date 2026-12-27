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
  const lift=['slick','natural','retro'].includes(cut.fringe)?-1:cut.fringe==='crop'?4:1.7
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
      sample(-d,63.7-7*u+7.8*side,53+.44*layer,0)
      lock(mirror(p,s),layer?1.04+rand()*.44:1.77+rand()*.43,layer?-.083:-.155,'neck')
    }
  }
  edge.push(...c.guides)
}
