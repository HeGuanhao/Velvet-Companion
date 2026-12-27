import {MathUtils} from 'three'
import {bell,makeComb,mirror,mix} from '../grooms.js'

const {smoothstep}=MathUtils

// Fit the entire leading edge, including the short hairs and the opaque
// roots underneath them. Coordinates are in millimetres from the eye line.
// The crown, ear anchors and ends of a loose forelock stay in place.
export function shapeHairline(guides,edge,{drop,turn},fringe){
  const brushed=fringe!=='natural'
  for(const {points,radius} of guides)for(const p of points){
    const {x,y,z}=p
    if(z<=-74||y<=0||y>=92)continue
    const width=Math.abs(x)
    const front=smoothstep(z,-57,-16)*(1-smoothstep(width,45,72))
    const root=smoothstep(y,16,42)*(1-smoothstep(y,56,92))
    const lower=front*root*drop*(1+.10*bell(x/13))
    p.y-=lower
    p.z+=.12*lower

    // Turn back above the forehead corner, ease forward over the hollow
    // and return to the original angle at the base of the sideburn.
    const side=smoothstep(width,42,62)*smoothstep(-z,7,26)*(1-smoothstep(-z,48,74))*smoothstep(y,0,9)
    const bend=turn*side*(bell((y-20)/12)-.56*bell((y-39)/11))
    p.z+=bend
    p.y-=.36*bend
    p.x-=Math.sign(x)*.20*bend
    // Sink the blunt bases of the wide combed locks beneath the fine rim.
    if(brushed&&radius>1.1&&side>0){
      const inset=side*smoothstep(radius,1.1,2.45)*bell((y-24)/17)*bell((z+36)/17)
      p.z-=3.1*inset
      p.y+=1.6*inset
    }
  }

  const trim=makeComb('corners-'+fringe,true)
  for(const side of [-1,1])combCorner(trim,side,fringe)
  edge.push(...trim.guides)
}

// A short overlapping fan between the forehead and sideburn. The tips
// follow the temple of the neutral head; the tucked roots follow the sweep
// of the existing side layer. Avoid a blunt row of ends above the ear.
function combCorner(c,s,fringe){
  const {lock,jitter:j,rand}=c
  const short=fringe==='natural'
  const close=fringe==='slick'
  const hairline=[
    [73,-12,-72],[72,-2,-64],[70.6,6,-54],[68.5,13,-44],
    [65.6,20,-35],[62.6,28,-33],[60,36,-30],[55,42,-22],[48,47,-14]
  ]
  const count=short?76:91
  const lift=short?4:close?1:0
  const fall=short?18:0
  for(let i=0;i<count;i++){
    const t=(i+rand())/count,k=t*(hairline.length-1),n=Math.floor(k)
    const [x,y,z]=hairline[n].map((a,i)=>mix(a,hairline[n+1][i],k-n))
    const crest=Math.cos(29*t+.4*s)
    const h=y+j(.83)+lift*t
    const coverage=short?0:bell((y-24)/16)
    const d=z+j(.8)+4.8*coverage
    const arc=1.6*crest+j(.47)
    const wave=smoothstep(t,.03,.45)
    const path=mirror([
      [x+1+16*t,h+15+fall,d-46+fall],
      [x+3+14*t,h+17+fall,d-32+.76*fall],
      [x+4.7+10*t,h+14+5*t+.68*fall,d-22+.51*fall],
      [x+4.8+8*t,h+13+5*t+.31*fall,d-14+arc],
      [x+3.4+6*t,h+11+2*t,d-6+arc-1.1*coverage],
      [x+2.1+4*t+1.68*coverage,h+8,d-1+.42*arc],
      [x+1.1+1.4*t+2.1*coverage,h+4,d+.65*wave],
      [x-.18+1.98*coverage,h+j(1.21)-1.46*coverage,d+wave+j(.87)]
    ],s)
    lock(path,1.12+.11*wave+j(.16),-.018+.094*crest,'fringe')
    const fine=path.slice(-5).map(([v,w,b],l)=>{
      const u=smoothstep(l,1,4)
      return [v+s*j(.33),w-(2.8+j(1.35))*u,b+(1.55+j(1.54)+coverage)*u]
    })
    lock(fine,.38+rand()*.29,-.03,'baby')
  }
}
