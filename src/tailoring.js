import {MathUtils} from 'three'

const {lerp,smoothstep}=MathUtils
const roll=(t,r=1)=>Math.sin(Math.PI*t)*r
const bell=x=>Math.exp(-x*x)

// Measurements are across / below the neck pivot in mm. A leaf has a
// folded ridge and a separate return so its point stands away from the bib.
// The top edge follows the shirt opening. The tip moves out over the fabric.
const collars={
  top_blazer:[3, 2,-17, 45,-35, 39,49],
  blouse:[6,29,23, 65,2, 62,82],
  polo:[0,14,62, 64,31, 65,130],
  resort:[0,37,63, 78,21, 80,126],
}

function collarLeaf(style,neck,xScale,panel){
  const [kind,x0,y0,x1,y1,x2,y2]=collars[style]
  const camp=style==='resort'
  for(const side of [-1,1]){
    const pattern=(u,t,extra=0)=>{
      const x=lerp(lerp(x0,x1,u),x2,t)+(u*2-1)*roll(t,5.2)+roll(u,2)
      const drop=lerp(lerp(y0,y1,u),y2,t)+(u-.52)*roll(t,6)
      const height=3.2+2.9*t+roll(u,2.3)+roll(t,3.5)+extra
      const fold=.84+.13*roll(u)+.038*(1-t)
      return [x*side*xScale,neck-drop,height,fold]
    }
    panel(kind,12,17,(u,t)=>pattern(u,t*.986),5.2,4)
    if(camp)panel(4,3,17,(u,t)=>pattern(.842+.102*u,t*.904,.84),1.4,4)
  }
}

function fourInHand(neck,panel){
  // A narrower top edge rolls around the knot, casting a small dimple.
  panel(14,14,34,(u,t)=>{
    const w=lerp(12.3,32,t)*Math.min(1,.01+(1-t)*3.21)
    const v=2*u-1,fold=bell((v+.12)/.22)*bell((t-.088)/.146)
    return [w*v,neck-49-t*241,4.5+roll(u,3.7)-2.9*fold-7*smoothstep(t,.67,.95),.8+roll(u,.22)-.22*fold]
  },4.4,4)
  panel(14,14,12,(u,t)=>{
    const w=18.3-7.4*t+roll(t,3.2)
    return [w*(2*u-1),neck-38-t*25+1.6*roll(u)*(1-t),8.2+roll(u,5.6)+roll(t,2.2),
      .74+roll(u,.23)+roll(t,.1)]
  },8,5)
}

function weltPocket(name,neck,xScale,panel){
  const tux=name==='top_tux'
  const left=tux?101:107
  const span=tux?76:63
  const top=(u)=>neck-(tux?207:167)+6*u
  const x=(u)=>xScale*(left+span*u)
  // A linen handkerchief in two shallow peaks, tucked behind the mouth.
  if(tux)for(let fold=0;fold<2;fold++){
    panel(3,12,6,(u,t)=>{
      const v=.063+fold*.31+u*.55
      const h=(fold?26:21)*(1-Math.abs(u-.56)*1.6)
      return [x(v),top(v)+h*(1-t)-4*t,3.7+fold*1.8+roll(u),.8+roll(u,.12)]
    },3.6,3)
  }
  if(tux)return // This block already has a raised lip sewn to its shell.
  panel(11,16,3,(u,t)=>[x(u),top(u)+1.8-t*4,5+roll(t,.28),.66],4.2,4)
  panel(6,16,5,(u,t)=>[x(u),top(u)-t*14,6.6+roll(t)-t*2,.91+roll(t,.15)],6.8,4)
}

export function tailoring(style,neck,xScale,{panel,stud}){
  if(collars[style])collarLeaf(style,neck,xScale,panel)
  if(style==='top_suit')fourInHand(neck,panel)
  if(style==='top_suit'||style==='top_tux')weltPocket(style,neck,xScale,panel)
  if(style==='top_tux'){
    // A single piqué front runs under both peak lapels. Shape it to their
    // inner rails, continuing past the break so the placket has no cut end.
    const edge=[[58,64],[86,60],[125,54],[177,42],[229,23],[283,9],[296,7]]
    panel(37,24,48,(u,t)=>{
      const drop=68+226*t
      const i=edge.findIndex(q=>q[0]>=drop)
      const [top,x0]=edge[i-1],[bottom,x1]=edge[i]
      const span=lerp(x0,x1,(drop-top)/(bottom-top))*xScale
      const x=span*(2*u-1)
      const press=bell((Math.abs(x)-10)/2.6)
      return [x,neck-drop,1.9+roll(u,.57)-.24*press,.89-.052*press]
    },2.6,5)
    panel(3,8,34,(u,t)=>{
      const width=20-10*smoothstep(t,.81,1)
      return [width*(u-.5),1416-t*217,3.6+roll(u,.7),.81+roll(u,.14)]
    },3.7,4)
    for(const y of [1394,1342,1290])stud(0,y,4.4,5.9,8,true)
  }
  if(style==='top_blazer'){
    for(const y of [1043,970])stud(1,y,8.5,5.3,5)
    // Double lips, rolled at the mouth and drawn in at both ends.
    for(const side of [-1,1]){
      for(const row of [0,1])panel(6,15,4,(u,t)=>{
        const x=side*(61+68*u)*xScale
        return [x,1010+21*u-7*(row+t),2.4+roll(t,1.2)*smoothstep(u,.08,.26),.9+roll(t,.13)]
      },3.8,4)
    }
  }
}
