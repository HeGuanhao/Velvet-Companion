import {Vector3,MathUtils} from 'three'
const {max,min,abs,sin,cos,ceil,floor}=Math
const {clamp,lerp,smoothstep:s}=MathUtils

// Side elevations of the actual seated underlayer. Build once per seat,
// including the raised leg, trouser pockets or the sealed skirt mesh.
// A short, rounded dilation bridges triangle edges. The envelope is
// sampled bilinearly by the two coat fronts, independent of their topology.
export function seatDepth(a){
  if(a.seat?.coatDepth)return a.seat.coatDepth
  const cols=94,rows=66,unit=.009,base=a.rest.Hips.point.y-.207
  const sheets=[new Float32Array(cols*rows),new Float32Array(cols*rows)]
  const back=new Float32Array(cols*rows),point=new Vector3()
  const layers=a.seatSkirt?.visible?[a.seatSkirt]:[a.bottom,a.welts]
  for(const m of layers){
    if(!m?.geometry.index)continue
    for(const i of new Set(m.geometry.index.array)){
      m.getVertexPosition(i,point)
      const {x,y,z}=point
      if(y<base||y>base+.566||z<-.181||z>.598)continue
      const u=(z+.191)/unit,v=(y-base)/unit,sheet=sheets[x>0?1:0]
      const ox=(x+.398)/unit
      for(let j=max(0,ceil(v-4));j<=min(rows-1,floor(v+4));j++){
        if(z<.015)for(let k=max(0,ceil(ox-5));k<=min(cols-1,floor(ox+5));k++){
          const delta=(ox-k)**2+(v-j)**2
          const at=j*cols+k
          back[at]=max(back[at],-z+.014-.0011*delta)
        }
        for(let k=max(0,ceil(u-4));k<=min(cols-1,floor(u+4));k++){
          const delta=(u-k)**2+(v-j)**2
          const at=j*cols+k
          sheet[at]=max(sheet[at],abs(x)+.012-.0015*delta)
        }
      }
    }
  }
  const get=(side,y,z)=>{
    const map=side===0?back:sheets[side>0?1:0]
    const u=clamp((z+(side===0?.398:.191))/unit,0,cols-1.001),v=clamp((y-base)/unit,0,rows-1.001)
    const at=floor(v)*cols+floor(u)
    return lerp(lerp(map[at],map[at+1],u%1),lerp(map[at+cols],map[at+cols+1],u%1),v%1)
  }
  if(a.seat)a.seat.coatDepth=get
  return get
}

// Continue the measured waistband down to the seat. A long free edge
// spills out along the floor after it has cleared the bent thigh.
export function seatedFront(p,i,q,anchor,hip,knee,scale,ground,get,open){
  const {angle,d,r,dy,fold}=q
  const front=cos(angle),side=angle<Math.PI?1:-1
  const lap=s(front,-.15,.96),rear=s(-front,.01,.80)
  const m=s(d,.008,.172),curve=s(d,.010,.202)
  const height=max(0,knee.y-hip.y)
  const raised=s(height,.036,.23)
  // The two leaves separate at the lap and slip round the thighs.
  // The downhill edge has farther to fall over the raised knee.
  const sweep=angle+side*(open?.88:1.18)*lap*curve
  const turn=sin(sweep)
  const reach=(.191*scale+.006*m+fold-.031*lap)*turn
  const roll=sin(d*26+angle*5+sin(3*angle))
  const rearDepth=.133+.024*m+fold
  const away=lap*min(.281,.45*max(0,d-.059))
  let x=hip.x+reach+side*(.028+.007*raised)*lap*curve
  let z=hip.z+(front<0?rearDepth:.167+fold)*front+away
  const lift=lap*(.063+.32*height)*s(d,0,.147)*(1-s(d,.153,.411))
  const foldAtHip=.012*sin(7*angle+28*d+.4)*s(d,.044,.19)
  let y=anchor.y-d+lift+foldAtHip
  if(!open){
    const belt=hip.y+.156*scale+.032*sin(angle)
    y+=max(0,belt-anchor.y)*s(front,.22,.94)*(1-s(d,.0,.162))
  }
  const join=s(d,-.005,.129)
  x=lerp(anchor.x,x,join)
  z=lerp(anchor.z,z,join)
  // The back overlaps the waistband, then rolls onto the floor. Spread
  // the extra length in irregular radial folds, flat under the bracing
  // wrist. The outer corners lie back down at different distances.
  const behind=s(-front,-.04,.43)
  const sideSeam=1-s(front,.24,.91)
  y+=(.028*sideSeam+.006*behind)*(1-s(d,0,.093))
  z-=behind*.007*s(d,0,.026)*(1-s(d,.03,.137))
  const underHand=side<0?s(rear,0,.81)*(1-s(-front,.52,.91)):0
  const landing=clamp(anchor.y-ground,.145,.325)+lap*(.074+.044*raised)
  const excess=max(0,d-landing+.075)
  const spill=s(excess,0,.176)
  const end=s(d,.596,.825)
  const foldAngle=27*excess+4*angle+1.1*sin(angle*3)
  const ripple=.53+.36*sin(foldAngle)+.11*sin(2*foldAngle+.57*angle)
  const hand=s(-turn,.32,.72)*(1-s(front,-.31,.01))
  const contact=1-.98*max(hand,underHand)
  const spread=excess*(.202+.044*sin(6*angle)+.021*roll)
  x+=turn*spread+.009*roll*spill*contact+.012*sin(14*angle+4*d)*s(d,.064,.306)
  z+=front*(spread+.007*spill*roll)-.020*rear*spill
  const extra=spill*(1-end*.98)*(.001+.030*ripple*ripple)*contact
  const floor=ground+.0017+extra
  const gap=y-floor
  y=floor+.5*(gap+Math.sqrt(gap*gap+.00033))
  const limit=get(0,y,x)
  if(limit>.004&&z<.013){
    const q=z+limit
    if(q>-.018)z-=behind*s(d,-.005,.02)*(q>.018?q:(q+.018)**2/.072)
  }
  const width=get(side,y,z)*s(front,-.9,-.07)
  const diff=width+.004*m-side*x
  if(diff>-.012&&d>.001){
    x+=side*s(d,-.003,.068-.052*sideSeam)*(diff>=.012?diff:(diff+.012)**2/.048)
  }
  const trim=spill*turn*turn
  // The belt end lies on the panel and turns under the lifted thigh.
  const edge=r*(1-.72*s(d,.013,.077)*s(r,.015,.023))
  p.setXYZ(i,x+edge*turn,y+dy+edge*trim,z+edge*cos(sweep))
}
