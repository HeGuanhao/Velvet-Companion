import {flowing} from './cuts/flowing.js'
import {updos} from './cuts/updos.js'
import {bobs} from './cuts/bobs.js'
import {ribbon} from './cuts/ribbon.js'
import {mirror,sideburn,bell,mix,hairline} from './grooms.js'

// Measurements in millimetres, relative to the eye line. Fringe, crown,
// and tips have separate controls so a side-part never flips the curl.
const cuts={
  long01:{shape:flowing,part:-9,length:475,lift:5,curl:5,drop:24,tuck:1},
  flow_glam:{shape:flowing,part:-14,length:506,lift:14,curl:20,drop:44,tuck:0},
  flow_tail:{shape:updos,part:0,length:390,lift:5,curl:14,up:'high'},
  flow_lob:{shape:bobs,part:6,length:244,lift:9,curl:13,drop:14,tuck:0},
  flow_half:{shape:ribbon,part:-5,length:494,up:'half'},
  ponytail01:{shape:updos,part:11,length:361,lift:7,curl:11,up:'low'},
  toigo_inverted_bob_with_bangs:{shape:bobs,part:-7,length:147,lift:8,curl:10,bob:true,bangs:true,tuck:0},
  rehmanpolanski_hair_bun_brown:{shape:updos,part:-10,length:0,lift:5,curl:7,up:'bun'},
  culturalibre_hair_01:{shape:flowing,part:31,length:440,lift:12,curl:11,drop:29,tuck:1},
  bob02:{shape:bobs,part:34,length:134,lift:6,curl:5,bob:true,bangs:false,tuck:1}
}

// A short overlapping root fan, followed by temple pieces. The lower edge
// takes a detour behind the ear on one side, exposing the lobe and earring.
function crown(c,cut,s){
  const {bunch,lock,jitter:j,rand:r,stray}=c
  const tuck=cut.tuck===s
  const root=s*cut.part
  for(let layer=0;layer<2;layer++){
    const n=layer?39:68
    for(let i=0;i<n;i++){
      const f=(i+r())/n,u=Math.sin(f*1.48)
      const z=1-109*f
      const y=64+50*Math.pow(u,.75)+j(1.72)
      const v=root*(1-.68*f)
      const e=layer*cut.lift
      const direction=tuck?1:0
      const path=mirror([
        [v-7,y+3,z-24],[v+1,y+5+.32*e,z-1],
        [v*.81+23,y+6+.7*e,z+9],
        [48+v*.52,52+52*u+.85*e,z+8],
        [65+v*.22,37+39*u+e,z-6],
        [74+5*u+e*.72,21+25*u,z-23-5*direction],
        [76+4*u+e*.51,10+14*u,z-42-8*direction],
        [76-7*u+e*.3,9-28*u,-87-54*f],
        [70-9*u,-7-27*u,-116-40*f],
        [64-10*u,-47-11*u,-137-29*f]
      ],s)
      if(tuck){
        // Roll a tucked section over the helix before it turns towards
        // the nape.
        for(const p of path){
          const rim=bell((p[2]+86)/24)
          p[1]+=rim*Math.max(0,18-p[1])
          p[0]-=rim*1.7
        }
      }
      if(layer){
        bunch(path,3.92+j(.65),3,.038,.82)
        if(i%5===0)stray(path,3.1+j(.6))
      }else{
        lock(path,5.13+j(.68),-.14,'lining')
        lock(path.map(([x,y,z])=>[x+j(1.7),y+j(1.8),z+j(1.8)]),4.53,-.037,'silk')
      }
    }
  }
  sideburn(c,s,false,39,0)
  if(tuck){
    // A small curve in front of a tucked ear, separate from the main lock.
    for(let i=0;i<13;i++){
      const q=(i+r())/13
      const p=mirror([[54,48,-21],[66,34,-29-11*q],[71,14,-38-13*q],
        [72,0,-46-9*q],[71,-16,-52-8*q],[67,-34-15*q+j(4),-57-7*q],
        [66,-54-7*q+j(5),-51-6*q]],s)
      lock(p,.79+j(.24),.043,'temple')
      if(i%4===2)stray(p,2.71)
    }
  }
}

// Crown sections fall on an elliptical arc around the back. Wave frequency,
// layer, arc length and the position of the bottom cut all vary independently.
function waterfall(c,cut,s){
  const {jitter:j,rand:r,bunch,lock,stray}=c
  const {length,curl,bob,bangs,part,lift}=cut
  const short=length<300,heavy=part*s<0
  for(let layer=0;layer<3;layer++){
    const n=[55,28,18][layer],k=layer*.5
    for(let i=0;i<n;i++){
      const f=(i+r()-.89)/(n-.64),a=f*(bob?1.52:1.39)
      const u=Math.sin(a),v=Math.cos(a)
      const zeta=f*23+s*1.18+layer*.77
      const twist=1.1*Math.sin(zeta)+s*.43+layer*.28
      const peak=lift*(.39+.84*k)+j(2.6)
      const depth=2+12*k+curl*.22
      const mass=k*(heavy?1.2:1)*(.41*curl+7)
      const arc=s*part*.44
      const path=[
        [arc+j(3),92+j(6),-74+j(9)],
        [25*u+arc,111+peak,-96-29*v],
        [(53+mass)*u+arc*.5,96+peak,-111-(49+depth*.48)*v],
        [(73+mass)*u,63+peak*.74,-110-(71+depth*.81)*v],
        [(81+mass)*u,18+j(4),-98-(83+depth)*v],
        [(81+mass)*u,-24+j(6),-115-(64+depth)*v]
      ]
      const len=bob?length+(bangs?-22:-37)*v-(bangs?12:21)*k+j(5):
        length*(1-(short?.132:.17)*u*u-.168*k)+Math.sin(zeta)*cut.drop*.47+j(short?8:15)
      const cycles=bob?.039:short?.037:curl>=14?.031:.022
      const pace=cycles*(.98+r()*.04)
      const steps=bob?5:short?8:13
      const offset=.78+Math.sin(zeta*2.73)*.22
      for(let l=1;l<=steps;l++){
        const t=l/steps,y=mix(24,len,t)
        const phase=twist+y*pace+f*4+t*t*.42*s
        const wave=curl*(.78+.53*k)*Math.min(1,t*2)*offset
        const drift=wave*Math.sin(phase)+j(1)
        const tail=bell((1-t)/.19)
        const round=bangs?8*Math.sin(t*3.24)-tail*1.68:5*Math.sin(t*3.2)-21*t*t
        const fall=bob?round:16*Math.sin(t*3.11)+curl*.32*t+(short?14:-7)*t*t
        const x=(81+mass+fall)*u+drift
        const flow=Math.min(1,(y-16)/185)
        const rear=bob?179+depth-(bangs?11:30)*t**1.72:175+34*flow+depth-18*t**3
        const width=bob?63-(bangs?8:23)*t:64-39*flow
        const z=-rear+(1-v)*width+wave*.78*Math.cos(phase)+j(1.25)
        path.push([x,-y,z])
      }
      const p=mirror(path,s)
      if(!layer){
        lock(p,5.76+r()*1.76,-.16,'lining')
        lock(p.map(([x,y,z])=>[x+j(3),y+j(1.2),z+j(3)]),5.28,-.073,'nap')
      }else{
        bunch(p,(layer===1?6.2:5.63)+j(.92),layer===1?5:6,layer===1?-.03:.096,.98,'ribbon')
        if(i%3===0)stray(p,5+r()*4)
      }
    }
  }
}

// A light curtain is made from a shorter cheek layer, sections passing
// the temple, and a deeper fall from behind the ear. The deepest layer
// crosses the trapezius before it comes forward over the shoulder.
// Dress a section past the ear in a local frame. Several locks follow
// the same turn before fanning apart at the cut. The front guide has a
// depth relative to a neutral blouse, preserving the stack on a new coat.
function ends(cut,s,path,f,rear,outer,j){
  const heavy=s*cut.part<0,deep=Math.abs(cut.part)>23
  const lob=cut.length<300,wave=cut.curl>=14
  const start=-path.at(-1)[1]
  const segment=f*(outer?6:5)
  const group=Math.floor(segment),u=segment-group
  const phase=s*.41+group*.23+.54*Math.sin(group*2.2+s)+(u-.5)*.34
  const weight=outer?.2:rear?1:0
  const away=path.at(-1)[2]<-112
  // The outer pieces brush the longer centre instead of dangling below it.
  const lock=Math.sin(group*2.56+s+2.4*weight)
  const cutback=outer?(wave?25:21):rear?5:9
  const tip=outer?.709+.085*f:rear?(away?.805+.084*f:.88+.15*f):.749+.16*f
  const length=lob?187+45*f+(rear?25:outer?12:0)+j(8)+11*lock:
    cut.length*tip+(heavy?14:-11)+j(10)+12*Math.sin(phase*2.71)+19*lock-cutback*(1-f)
  const steps=lob?9:17
  const [x0,,z0]=path.at(-1)
  for(let k=1;k<=steps;k++){
    const t=k/steps,h=mix(start,length,t)
    const on=Math.min(1,t*(outer?2.63:2.35))
    const roll=on*on*(3-2*on)
    const lean=Math.sin(Math.PI*t)
    const chest=Math.min(1,Math.max(0,(h-137)/205))
    const surface=-61+106*chest**2*(3-2*chest)
    let x,z
    if(away){
      const a=phase+h*.024
      x=78+12*f+5*lean-(32+10*Math.sin(phase*1.7))*t*t+10*Math.sin(a)
      z=-185-19*weight-9*Math.cos(a)
    }else if(lob){
      const section=f+.31*weight
      const kick=rear||outer&&f>.43
      const a=phase+(h-58)*.041+(outer?.14:.94)
      x=86+25*section+14*Math.sin(a)+(kick?39:-28)*t**2
      z=-36-16*section+13*Math.cos(a)+6*lean
    }else{
      const layer=Math.sin(phase*2.97+s)
      const arc=(h-81)*(wave?.032:deep?.021:.015)+phase+(rear?-1.24:outer?.76:.12)
      const width=wave?23:deep?13:8
      const bend=Math.sin(arc)*width*(.86+.26*layer)
      // The visible sweep ends at alternating depths. Let adjacent locks
      // turn in opposing arcs instead of combing every end to one point.
      const fan=outer?2:rear?10:-7
      const turn=rear?35-14*f:outer?42-11*layer:35+10*f
      const split=lock*(wave?14:11)+Math.sin(phase*3.1+.29*s)*6
      const sway=outer?6:rear?-7:3
      x=64+(heavy?8:3)+34*f+fan+10*lean+bend-turn*t**(wave?2.61:2.42)
        +split*t+sway*roll*Math.sin(4.5*t+.82*phase)
      x+=(wave?5:11)*Math.sin(4.17*t+phase)*roll*t
      const pitch=outer?25:rear?-17:0
      z=surface+pitch+7*layer+(wave?21:12)*Math.cos(arc)+6*lean-10*f+9*lock*roll
    }
    path.push([mix(x0,x,roll)+j(.58),-h,mix(z0,z,roll)+j(.47)])
  }
}

function fringe(c,cut,s){
  const {rand:r,jitter:j,bunch,stray,lock}=c
  const root=cut.part*s,tuck=cut.tuck===s,heavy=root<=0
  const sidePart=Math.abs(root)>23,short=cut.length<300
  const curl=cut.curl
  const bend=sidePart&&heavy?27:heavy?9:4
  for(let row=0;row<3;row++){
    const rear=row===2,face=row===0
    const count=face?14:rear?28:23
    for(let i=0;i<count;i++){
      const f=(i+r())/count
      const z=face?6-13*f:rear?-54-49*f:-3-56*f
      const offset=face?0:rear?.51+.46*f:.69*f
      const arch=Math.sin(offset*1.57)
      const lift=cut.lift*(heavy?.87:.71)+j(1.7)
      const x=root*(1-.53*offset)
      const y=63+46*Math.pow(arch,.82)+j(1.2)
      const sweep=bend*(1-arch)*(face?.83:.53)
      const path=[
        [x-9,y+3,z-22],[x+4,y+7+lift*.23,z-2],
        [24+x*.83,y+10+lift*.83,z+9+.32*sweep],
        [43+x*.49+8*arch,59+42*arch+.92*lift-.76*sweep,z+7+.24*sweep],
        [65+x*.17+8*arch,34+51*arch+.55*lift-.75*sweep,z-7+.17*sweep]
      ]
      const turn=Math.sin(f*15+row*2+s)
      const swing=curl*(.58+.54*r())*(tuck?.75:1)
      const R=rear?1:0
      if(face){
        // A visible curtain sweeps around the outer corner of the eye.
        // Let the first pieces lift away from the cheek and tuck one side.
        const tier=i<3?0:i<7?1:2
        const flake=.92*Math.sin(i*2.14+s)+.38*turn
        const wave=curl>=14
        const shade=heavy?1:0
        const tip=tuck?96+26*f:short?[81,121,157][tier]+11*f:[103,161,207][tier]+16*f
        const edge=51.8+15*f-2.35*shade+1.43*flake
        const fan=1.35*turn+1.48*flake
        const twist=s*(wave?6:3)*Math.sin(tier*1.63)
        path[3][0]=37+.41*x+4.8*f
        path[3][1]-=6.9*(1-f)*(heavy?1:.78)
        path[3][2]+=5.3-3*f
        path[4][0]=edge-2.53
        path[4][1]-=6.7*(1-f)
        path[4][2]=6-12*f
        path.push([edge+2.3+fan,7+j(2),1-17*f],
          [edge+9+fan,-14+j(2.1),-7-16*f],
          [edge+10+(wave?2:0)+flake,-41+j(3),-13-16*f],
          [60+8*f+twist+fan,-tip*.67,-9-11*f+turn*4],
          [55+5*f+fan-twist*.61,-tip+j(8),-8-13*f+turn*4])
        if(tier===2&&!tuck)path.push([68+5*turn,-tip-28,4*f])
        if(tuck&&i>7){
          path.splice(5,5,[70+6*f,14,-32-13*f],[75,6,-55-17*f],
            [77,5,-71-24*f],[78,-3,-95-9*f],[79,-42,-113-7*f])
        }
      }else{
        const phase=s*.44+row*.68+.82*Math.sin(11.5*f+s)+.84*f
        const a=72+26*f+7*R
        const side=tuck||rear,back=sidePart&&tuck||rear&&f>(tuck?.53:.78)
        if(side){
          // Follow the ear rim. The front layer is combed back over the
          // temple on the tucked side, leaving the earring uncovered.
          const drop=tuck?103+34*arch:68+62*f
          path.push([76+9*arch,18+31*arch,-51-45*arch],
            [78+11*arch,7+14*arch,9-drop],
            [78+16*arch,-18,-drop],
            [84+10*arch,-56,-drop+(back?-7:9)],
            [82+11*arch,-88+j(3),back?-153:-drop*.82],
            [80+15*arch,-117,back?-171:-drop*.66])
        }else{
          path.push([75+15*f,8+16*arch,-13-48*f],
            [80+15*f+turn*3,-24+j(3),-27-47*f],
            [78+18*f+turn*swing*.49,-61+j(3),-32-38*f+turn*4],
            [a+Math.sin(phase)*swing*.4,-101+j(3),-37-25*f],
            [a+6+turn*5,-125,-33-18*f])
        }
        if(back)path.push([89+6*arch,-145,-180])
        else path.push([a+5+turn*4,-145,side?-42-21*arch:-28-21*f])
        ends(cut,s,path,f,rear,false,j)
      }
      const p=mirror(path,s)
      const radius=face?(tuck?(i>7?1.66:.82):i<3?1.08:i<7?1.56:2.08)+j(.25):rear?5.62+j(.72):4.96+j(.61)
      const shade=face?.12:rear?-.035:.063
      bunch(p,radius,face?3:rear?6:5,shade,.91,'ribbon')
      if(i%4===1)stray(p,3.2+curl*.12)
      if(!face)lock(p.map(([x,y,z])=>[x-1.8*s,y+j(1.9),z-2.6]),radius*1.14,-.124,'lining')
    }
  }
}

// Longer surface layers have a common wave rhythm. Offset neighbouring
// sections a little so the highlights describe strands rather than rings.
function contour(c,cut,s){
  const {rand:r,jitter:j,bunch,stray,lock}=c
  const root=cut.part*s,heavy=root<0,tuck=cut.tuck===s
  const curve=cut.curl
  const margin=tuck?-81:-18
  const count=tuck?27:43
  for(let i=0;i<count;i++){
    const f=(i+r())/count
    const q=tuck?.57+.43*f:f
    const angle=q*1.435
    const u=Math.sin(angle)
    const z=-15-112*q
    const crest=cut.lift*(heavy?1:.72)
    const ear=margin-(tuck?58:108)*f
    const phase=s*.56+.81*Math.sin(f*14.1+s)+q*.75
    const field=curve*(.74+.33*Math.cos(f*17.2))
    const dx=phase*2.1,dy=j(1.9)
    const path=[
      [root*.74-7,76+30*q,z-18],[root*.72,86+30*u+dy,z+4],
      [32+root*.55,99+14*u+.83*crest+dy,z+12],
      [55+root*.44,89+17*u+.66*crest+dy,z+13],
      [76+root*.15+6*u,58+19*u+.5*crest+dy,z+9],
      [80+10*u+.32*curve+dx,21+13*u,ear+9+8*u],
      [83+13*u+.58*curve*Math.sin(phase),-11+j(3),ear-5-2*u],
      [84+16*u+field*Math.sin(1.1+phase),-49+j(3),ear-4+field*.5*Math.cos(phase)]
    ]
    const back=tuck&&Math.abs(root)>23||f>(tuck?.65:.87)
    path.push([84+11*u+field*.82*Math.sin(phase+1.7),-83,
        back?-149:ear*.78-4],
      [78+19*u+field*.75*Math.sin(phase+2.47),-118,back?-170:ear*.51-14])
    ends(cut,s,path,f,false,true,j)
    const p=mirror(path,s)
    const radius=4.81+j(.72)
    bunch(p,radius,4,.063+.1*Math.cos(f*19+s),.88,'ribbon')
    if(i%3===1)stray(p,5.5)
    if(i%2===0)lock(p.map(([x,y,z])=>[x-3*s,y-1.8,z-1.3]),5.6,-.08,'silk')
  }
}

// Limit only the upper head, preserving the individual falls at the jaw.
function blendCrown(c,cut){
  const width=96+cut.curl*.28
  const height=118+cut.lift*.88
  for(const {points,finish} of c.guides){
    const ease=finish==='loose'?1.046:finish==='lining'?.979:1
    for(const p of points){
      if(p.y<10||p.z<-165)continue
      const at=Math.min(1,(p.y-10)/63)
      const weight=at*at*(3-2*at)
      const r=Math.hypot(p.x/width,(p.y-4)/height,(p.z+87)/122)
      const k=1-weight*.86*Math.max(0,r-ease)/Math.max(1,r)
      p.x*=k
      p.y=4+(p.y-4)*k
      p.z=-87+(p.z+87)*k
    }
  }
}

// Turn the last few centimetres of a long lock into an arc. Use a
// common curling direction within a section and offset the neighbouring
// section. Shorter layers expose their curved tips over the underlayer.
function bendEnds(c,cut){
  const strength=cut.curl
  const wavy=strength>9
  const short=cut.length<300
  for(const {points,finish} of c.guides){
    const end=points.at(-1)
    if(end.y>-(short?152:203))continue
    const away=end.z<-93
    if(!away&&end.y>-246)continue
    const span=short?67:!away?85:wavy?124:93
    let start=points.length-2
    while(start>1&&points[start].y-end.y<span)start--
    if(points[start].y-end.y<20)continue
    const arc=points[start]
    const x=arc.x,z=arc.z
    const tress=Math.sin(x*.074+z*.032+cut.part)+.43*Math.sin(.11*x-.037*z)
    const turn=tress*.84+(x<0?.47:-.47)
    const sweep=Math.atan2(x,Math.abs(z))
    const depth=(end.y*.049+3*sweep)*.8
    const curl=(wavy?1.43:.84)+.14*Math.sin(depth)+strength*.024
    const angle=curl*(1+.13*tress)*(finish==='lining'?.93:1)
    const rise=short?.83:wavy?.88:.54
    const section=points.splice(start+1)
    const length=section.length
    const steps=Math.max(length,7)
    for(let k=1;k<=steps;k++){
      const t=k/steps
      const j=Math.min(length-1,Math.floor(t*length))
      const p=(j?section[j-1]:arc).clone().lerp(section[j],t*length-j)
      const side=(1-Math.cos(t*angle))*span/angle
      const up=(t-Math.sin(t*angle)/angle)*span
      const w=away?1:.48
      p.x+=side*w*(.62*Math.tanh(turn)-.21*Math.sin(sweep*2))
      p.z+=side*w*(away?.44:-.46)*Math.cos(turn+.18)
      p.y+=up*w*rise
      points.push(p)
    }
  }
}

// Loose styles keep a common cap and back. The selected cut replaces
// the face-framing sections while the tied styles and bobs supply their
// own complete guides, including the edges around the ears.
function longLayers(c,cut){
  for(const s of [-1,1]){
    crown(c,cut,s)
    waterfall(c,cut,s)
    fringe(c,cut,s)
    contour(c,cut,s)
  }
  if(!cut.bangs)for(const s of [-1,1])hairline(c,s,false,cut)
  blendCrown(c,cut)
  bendEnds(c,cut)
}

export function coiffure(style,c){
  const cut={...(cuts[style]||cuts.long01)}
  cut.shape(c,cut,style,()=>longLayers(c,cut))
  return cut
}
