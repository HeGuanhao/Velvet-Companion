import {mirror,sideburn,bell,mix,hairline} from './grooms.js'

// Measurements in millimetres, relative to the eye line. Fringe, crown,
// and tips have separate controls so a side-part never flips the curl.
const cuts={
  long01:{part:-9,length:475,lift:5,curl:5,drop:24,tuck:1},
  flow_glam:{part:-14,length:506,lift:14,curl:20,drop:44,tuck:0},
  flow_tail:{part:0,length:390,lift:5,curl:14,up:'high'},
  flow_lob:{part:6,length:244,lift:9,curl:13,drop:14,tuck:0},
  flow_half:{part:-6,length:505,lift:7,curl:18,drop:40,up:'half'},
  ponytail01:{part:11,length:361,lift:7,curl:11,up:'low'},
  toigo_inverted_bob_with_bangs:{part:-7,length:147,lift:8,curl:10,bob:true,bangs:true,tuck:0},
  rehmanpolanski_hair_bun_brown:{part:-10,length:0,lift:5,curl:7,up:'bun'},
  culturalibre_hair_01:{part:31,length:440,lift:12,curl:11,drop:29,tuck:1},
  bob02:{part:34,length:134,lift:6,curl:5,bob:true,bangs:false,tuck:1}
}

// A short overlapping root fan, followed by temple pieces. The lower edge
// takes a detour behind the ear on one side, exposing the lobe and earring.
function crown(c,cut,s){
  const {bunch,lock,jitter:j,rand:r,stray}=c
  const high=cut.up==='high',tuck=cut.up||cut.tuck===s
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
      const sweep=high?23:0
      const path=mirror([
        [v-7,y+3,z-24],[v+1,y+5+.32*e,z-1],
        [v*.81+23,y+6+.7*e,z+9],
        [48+v*.52,52+52*u+.85*e,z+8],
        [65+v*.22,37+39*u+e,z-6],
        [74+5*u+e*.72,21+25*u+sweep*.28,z-23-5*direction],
        [76+4*u+e*.51,10+14*u+sweep*.46,z-42-8*direction],
        [76-7*u+e*.3,9-28*u+sweep*.77,-87-54*f],
        [70-9*u,-7-27*u+sweep,-116-40*f],
        [64-10*u,-47-11*u+sweep*1.3,-137-29*f]
      ],s)
      if(tuck){
        // Roll a tucked section over the helix before it turns towards
        // the nape. The low tie and bun still sweep down behind the ear.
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
  sideburn(c,s,false,cut.up?34:39,0)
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

// Shape the compact front sections on the two graduated bobs.
function front(c,cut,s){
  const {rand:r,jitter:j,bunch,lock,stray}=c
  const {part,bangs,curl,lift,length,tuck}=cut
  const root=part*s,tucked=tuck===s,fringe=!bangs&&root<0
  for(let layer=0;layer<2;layer++){
    const n=layer?17:23
    for(let i=0;i<n;i++){
      const f=(i+r())/n
      const u=Math.sin(f*1.36)
      const k=layer*(5+curl*.22)
      const v=root*(1-.4*f)
      const z=6-69*f
      const y=63+47*Math.pow(u,.78)+j(1.57)
      const high=(root<0?1.14:.78)*lift+.77*k
      const sweep=fringe?14:0
      const path=[
        [v-6,y+1,z-26],[v,y+6+high*.4,z-3],[v*.76+22,y+8+high,z+6+sweep],
        [42+v*.45+11*f,54+46*u+high-sweep,14-62*f+sweep*.8],
        [64+v*.17+12*f,29+41*u+high*.59-sweep,6-57*f+sweep*.67],
        [74+13*f+k,4+19*u-sweep,-13-49*f]
      ]
      if(tucked){
        path[4][2]-=7
        path[5][2]-=18
        path[5][1]+=13
        path.push([79+k*.3,10+j(2),-77-31*f],[75,-8-19*f,-109-29*f],
          [64+9*f,-40-9*f,-128-17*f],[66+11*f,-79+j(7),-136-29*f])
      }else{
        const amp=bangs?14:5,len=length+(bangs?-5:1)-28*f+j(6)
        const w=amp*Math.sin(13*f+s)
        path.push([79+15*f+k+j(3),-24+j(5),-13-68*f],
          [76+15*f+k+w*.48,-47,-18-69*f-amp*Math.sin(14*f)],
          [75+18*f+k+w,-70,-23-67*f],
          [71+15*f+k-w*.61,-len*.84,-26-64*f+amp*Math.sin(12*f)],
          [65+f*15+k-amp*.74,-len,-31-60*f-amp*Math.cos(12*f)])
      }
      const p=mirror(path,s)
      const radius=(tucked?3.8:4.74)+j(.75)
      bunch(p,radius,layer?5:4,layer?.081:-.043,.94,'ribbon')
      if(i%5===1)stray(p,3+curl*.18)
      if(!layer)lock(p.map(([x,y,z])=>[x-s*1.44,y+j(1.74),z-1.81]),radius*.91,-.139,'lining')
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

// Round the short cuts around the earlobe with a clean graduated perimeter.
function bobLine(c,cut,s){
  const {jitter:j,rand:r,bunch,stray,lock}=c
  const bang=cut.bangs,tuck=cut.tuck===s
  const n=bang?32:29
  for(let i=0;i<n;i++){
    const t=(i+r())/n,a=Math.sin(2.67*t)
    const z=-44-91*t
    const end=cut.length-(bang?24:39)*t-(bang?9:10)+j(5)
    const wave=bang?9*Math.sin(12*t+s):3*Math.sin(9*t)
    const path=[
      [s*cut.part*.37,90,z*.72],[41,106+j(3),z*.82],[69,80+j(3),z*.86],
      [85,45+j(3),z],[89+4*a,9,z+wave*.49],
      [92+5*a+wave*.7,-21,z+wave],
      [90+a*6+wave,-54,z+wave*.72],
      [84+a*4-wave,-end*.67,z-3],
      [77-wave*.68,-end*.89,z-6],[66-wave*.24,-end,z-13]
    ]
    if(tuck){
      path[4]=[74,19,-81-44*t]
      path[5]=[72,9,-114-25*t]
      for(let k=6;k<10;k++)path[k][2]=-116-36*t-(k-6)*2.5
    }
    const p=mirror(path,s)
    lock(p,5.45,-.11,'lining')
    bunch(p,4.9,4,.022,.91,'ribbon')
    if(i%4===1)stray(p,4)
  }
  if(bang||tuck)return
  // A long diagonal sweep distinctive to the graduated side-part bob.
  const a=[[33,84,-25],[30,83,-2],[11,70,18],[-5,40,26],
    [-36,14,30],[-60,0,17],[-71,-29,4],[-72,-61,-5],[-62,-96,-19]]
  const b=[[31,81,-21],[25,89,1],[-12,81,14],[-40,56,20],
    [-64,34,8],[-78,11,-7],[-85,-24,-26],[-85,-76,-41],[-71,-126,-55]]
  c.fan(34,a,b,3.74,{tone:.034,curve:3,spread:1.73,finish:'ribbon'})
  stray(a,3.44)
}

function bobTendrils(c,cut,s){
  const {rand:r,lock,jitter:j,bunch,stray}=c
  const {part,bangs,curl}=cut
  const root=part*s,heavy=root<0
  for(let i=0;i<10;i++){
    const u=(i+r())/10
    const z=9-13*u
    const len=98+50*u+j(13)
    const wave=10+.37*curl
    const tip=wave*Math.sin(u*3.14+s*.56)
    const p=mirror([
      [root-7,74+j(2),z-25],[root+4,72+j(3),z-4],[26+root*.72,73+10*u,z+11],
      [43+root*.38+12*u,57+j(3)+(heavy?-6:0),z+11],
      [64+8*u,27+7*u,z+1],[70+9*u,5+j(3),z-12],
      [75+7*u,-21+j(4),z-17-7*u],[68+3*u+tip*.36,-47+j(3),z-8-3*u],
      [67+11*u+tip*.93,-len*.66,z-12+tip],[71+12*u+tip,-len*.84,z-18+tip*.73],
      [63+9*u-tip*.57,-len,z-6-tip*.92]
    ],s)
    const radius=1.38+j(.42)
    if(i%2===0)bunch(p,radius,3,.12,.72,'ribbon')
    else lock(p,radius,.073,'fine')
    if(i%3===0)stray(p,3.54)
  }
  if(bangs)frenchBangs(c,cut,s)
}

// A diagonal graduation curves around the back of the ear. Group the
// outer tips into separate bends so the short cuts do not form a straight
// curtain across the neck. French bob turns out, the side part tucks in.
function shapeBob(c,cut,s){
  const {rand:r,jitter:j,bunch,lock,stray}=c
  const french=cut.bangs,root=s*cut.part,tuck=cut.tuck===s
  const n=french?9:8
  for(let i=0;i<n;i++){
    const a=i/n
    const k=.16+a*1.33
    const u=Math.sin(k),v=Math.cos(k)
    const bend=Math.sin(i*2.16+s*.8)*4.3+3.3
    const y=french?-108-13*u+j(9):-65-27*u+j(9)
    const roll=2+Math.sin(i*3.38+s)*4
    for(let q=0;q<4;q++){
      const f=(q+r())/4
      const d=10*f-5
      const p=mirror([
        [root*.55+d,94,-94],[root*.5+29*u+d,116+roll,-110-33*v],
        [63*u+5,94+roll,-103-(53+roll)*v],
        [81*u+d+2,69,-99-(92+roll)*v],
        [87*u+d+4,23+j(3),-106-91*v],
        [(84+bend)*u+d,0,-106-(88+bend)*v],
        [(french?82:78)*u+d,-33+j(3),-116-70*v],
        [(french?83-bend*.5:70)*u+d,-57+j(3),-115-(french?64:53)*v],
        [(french?94:61)*u+d,y+18,-113-(french?71:45)*v],
        [(french?89+bend:56)*u+d-5,y+j(4),-110-(french?72:44)*v+d]
      ],s)
      bunch(p,3.04+j(.68),4,.047,.86,'ribbon')
      if(q%3===2)stray(p,3.1+j(1.7))
    }
  }
  for(let i=0;i<43;i++){
    const f=(i+r())/43,a=f*1.19,u=Math.sin(a),v=Math.cos(a)
    const end=french?-118+5*Math.sin(f*21+s):-92+16*u
    const p=mirror([[56*u,44,-83-75*v],[71*u,6,-104-87*v],
      [63*u,-32,-109-71*v],[57*u,-65,-101-57*v],
      [51*u+j(2),end+j(6),-102-49*v]],s)
    lock(p,3.72,-.136,'nap')
    if(i%4===0)stray(p,2.64)
  }
  if(tuck)return
  // A few shorter sections flatten against the side, reveal the ear on
  // the short bob and give the longer style a second wave near the jaw.
  for(let q=0;q<8;q++){
    const t=q/7
    const off=6*Math.sin(q*2.61+s)
    const z=-13-94*t
    const tip=-(french?126:116)+(french?22:53)*t+off
    for(let l=0;l<5;l++){
      const d=(l-2)*2+j(.74)
      const p=mirror([
        [root,82,z-27],[root*.71+6,95+19*t,z-10],
        [root*.33+34,99+10*t+off*.51,z+d+6],[62,83+off*.77,z+d+10],
        [79+off*.76,56+j(3),z+d+7],[87+8*t,31,z+d-6],[88,2,z+d-11],
        [83+off,-29,z+d+3],[92+off,tip*.57,z+d+9],
        [94-off,tip*.78,z+d+4],[87-off,tip*.94,z+d-10],
        [french?79:62,tip,z+d-15]
      ],s)
      bunch(p,3.76+j(.67),4,.082,.84,'ribbon')
      if(l===2)stray(p,5.42)
    }
  }
}
function frenchBangs(c,cut,s){
  const {rand:r,jitter:j,bunch,lock,stray}=c
  const root=cut.part*s
  // Taper into a softly broken line just above the brow. The roots
  // spread back into the crown in a fan instead of a single ridge.
  for(let i=0;i<34;i++){
    const f=(i+r()-.53)/33.75,x=f*62
    const p=mirror([[root,81,-52],[x*.49,104,-25],[x,90,2-21*f*f],
      [x+3,65,13-31*f*f],[x+4,44+j(5),14-39*f*f],[x+9,31+j(3),10-41*f*f]],s)
    lock(p,3.56+j(.76),-.103,'lining')
  }
  for(let q=0;q<8;q++){
    const u=q/7,x=1.5+55*u
    const roll=Math.sin(q*2.18+s*.65)*4.2
    const tip=1.05+2.8*bell(u/.32)-18*u**3+3.48*Math.cos(q*2.04+s)
    const z=23-32*u*u
    const w=q<2?1.32:2.05
    const bias=2.88*s+5.7*u+2.14*Math.sin(7*u+s)
    for(let i=0;i<5;i++){
      const d=(i+r())*1.67-3.96
      const p=mirror([
        [root+j(3),83,-65],[root*.52+x*.38,105+j(4),-41],
        [x*.88+d+roll*.85-6.3*s,100+j(3),-19-18*u],
        [x+d+roll*.75-6.3*s,89-16*u,z-11],[x+d+.31*roll-9*s,68-12*u,z-1],
        [x+d-roll*.48-5*s,45-6*u,z+1],[x+bias*.33+d*.86-roll*.51,24+tip*.39,z-1],
        [x+3.13+bias+d*.73,tip+6+j(1.28),z-3],[x+10.54+bias+d*.47,tip+j(1.67),z-9]
      ],s)
      bunch(p,w+j(.39),3,.072,.61,'ribbon')
      if(i%3===1)stray(p,2.62+j(.66))
    }
  }
}

// Comb up from the nape and back from the hairline into a single tie.
// The band is a set of crossed locks wound around the bundle.
// The sweep above the ear depends on the height of the knot. These locks
// start in the raised part and wind over the smoother layer underneath.
function tiedSides(c,cut,s){
  const {rand:r,jitter:j,bunch,lock,stray}=c
  const top=cut.up==='high',bun=cut.up==='bun',low=cut.up==='low'
  const root=cut.part*s
  for(let i=0;i<39;i++){
    const t=(i+r())/39
    const z=-18-94*t,k=top?20:0
    const lift=5*Math.sin(11*t+s*1.38)+j(2)
    const path=mirror([
      [root*.37,86+13*t,z-17],[root*.72+12,97+24*t+lift,z+2],
      [40,87+26*t+lift,z+3],[68-5*t,62+32*t+lift,z-9],
      [83-15*t*t,34+42*t+lift*.61,-65-76*t],[81-24*t*t,21+k*.36+29*t,-101-55*t],
      [69-26*t,11+k+22*t,-140-31*t],
      [56-28*t,(top?38:-13)+21*t,-158-22*t],
      [33-17*t,(top?54:-33)+10*t,-169-10*t],
      [13,(top?69:-58)+j(9),-173+j(5)]
    ],s)
    bunch(path,3.37+j(.43),4,.07,.79,'ribbon')
    if(i%5===1)stray(path,4.3)
  }
  if(top){
    // Soft lifted bangs with a narrow opening and a fine central wisp.
    const near=mirror([[root,81,-42],[root,91,-16],[3,84,11],
      [6,72,23],[13,47,24],[30,29,18],[49,14,4],[59,-6,-16]],s)
    const far=mirror([[root,85,-49],[12,97,-23],[40,89,1],
      [63,68,-8],[65,54,-19],[74,38,-34],[74,16,-51],[71,-13,-61]],s)
    c.fan(38,near,far,2.77,{curve:6,spread:2.58,finish:'ribbon'})
    for(let i=0;i<(s>0?5:10);i++){
      const f=i/13
      const shift=4*Math.cos(2.57*f+s)+j(1.4)
      const p=mirror([[root,87,-24],[2+shift,91,4],[6+shift,75,21],
        [4+shift+4*f,51,23],[8+shift+7*f,37,22],
        [22+shift+9*f,23+s*4+j(2),18],[38+shift+13*f,14+s*7+j(2),8]],s)
      lock(p,1.09+j(.26),.054,'ribbon')
      if(i%4===0)stray(p,3.34)
    }
  }
  const count=low?5:4
  for(let q=0;q<count;q++){
    const u=low?q/(count-1):[0,.17,.31,1][q]
    const d=Math.sin(s+.48*q)
    const swing=(top?5:bun?9:12)*d
    const end=(low?154:bun?133:114)+9*s-37*u+13*d
    const z=(low?-12:-22)-14*u
    const path=mirror([
      [root-6,83,-32+z],[root+3,86+j(3),z+5],
      [34+root*.62,77+12*u,z+15],[55+root*.21,55+13*u,z+12],
      [65+7*u,23+7*u,z+4],[70+7*u,4,z-3],
      [72+7*u,-end*.22,z-5-4*u],[68+8*u,-end*.39,z+.62*swing],
      [67+11*u+.46*swing,-end*.54,z+1.12*swing],[71+10*u+swing,-end*.71,z-6],
      [76+8*u+.46*swing,-end*.87,z-15-swing],[68+7*u,-end+j(4),z-18]
    ],s)
    const width=(low?2.08:top?1.33:1.51)*(q===0?1.13:q===1?1.09:q===2?.84:.5)
    bunch(path,width+j(.24),low?5:4,.083,1.35,'ribbon')
    if(q===1||low)bunch(path,width*.73,3,.013,1.88,'ribbon')
    stray(path,3.7+j(1.57))
  }
  if(low){
    // Low tie keeps the longer sweep by the cheekbone. Split the last
    // centimetres into fine, tapering locks.
    const a=mirror([[root,79,-29],[root-2,86,3],[31,79,19],[51,49,20],
      [65,11,3],[71,-15,-9],[73,-43,-13],[71,-74,-19],[65,-113,-34]],s)
    const b=mirror([[root,79,-38],[root+7,96,-6],[39,93,3],[61,69,1],
      [74,41,-16],[77,24,-42],[73,-8,-48],[77,-45,-39],[82,-104,-30]],s)
    c.fan(root<0?22:14,a,b,2.24,{curve:7,spread:2.1,finish:'ribbon'})
  }
}

function gathered(c,cut,s){
  const {rand:r,jitter:j,bunch,lock,stray}=c
  const high=cut.up==='high',bun=cut.up==='bun'
  const band=high?66:bun?-50:-61,z0=high?-169:-155
  for(let i=0;i<83;i++){
    const f=(i+r())/83,a=f*1.58,x=Math.sin(a),v=Math.cos(a)
    const top=mirror([
      [s*cut.part*.44,79+j(6),-42-j(12)],[24*x,114+j(4),-65-34*v],
      [56*x,105-12*x+j(4),-93-47*v],[74*x,81-28*x,-98-71*v],
      [81*x,57-25*x,-108-73*v],[77*x,high?48:9-16*x,-122-57*v],
      [50*x,high?59:-23,-142-33*v],[28*x,band+j(6),z0-13*v],[14*x,band+j(5),z0-15]
    ],s)
    bunch(top,4.88+j(.74),3,.009,.77,'silk')
    if(i%7===0)stray(top,2.86)
    // In a high ponytail, the lower pieces climb visibly behind the ear.
    const rise=high?0:24*x*x*x
    const nape=mirror([
      [43*x,-71+j(6)+25*x+rise,-109-28*v],[53*x,-55+j(2)+22*x+rise,-111-42*v],
      [66*x,high?-24+7*x:-43+15*x+rise,-113-52*v],[69*x,high?6+j(4):-42+15*x+rise*.71,-121-56*v],
      [57*x,high?32:-43+j(5)+rise*.4,-134-41*v],[37*x,high?51:-50,-144-37*v],
      [15*x,band+j(4),z0-7-12*v]
    ],s)
    lock(nape,5.31,-.06,'lining')
    lock(nape.map(([x,y,z])=>[x+s*3,y+j(2),z-2]),4.61,.014,'silk')
    if(i%5===0)stray(nape,3.4)
  }
  for(let i=0;i<40;i++){
    const t=(i+r())/40,k=high?14:8
    const sweep=mirror([
      [s*cut.part,71+20*t,-23-38*t],[34+8*t,79+22*t,-11-34*t],
      [61+3*t,54+37*t,-22-45*t],[75+2*t,32+37*t,-53-31*t],
      [80,15+k+39*t,-88-19*t],[73,12+1.64*k+28*t,-122],
      [62,high?43+19*t:30*t,-145],[32,high?59:-27+12*t,-168],
      [12,band,z0-14]
    ],s)
    bunch(sweep,4.01+j(.69),4,.048,.86,'silk')
    if(i%5===0)stray(sweep,2.56)
  }
  tiedSides(c,cut,s)
  if(bun)return knot(c,s)
  for(let i=0;i<23;i++){
    const f=i/22
    const path=[]
    for(let k=0;k<=8;k++){
      const a=k*Math.PI/8
      path.push([24*Math.sin(a),band+21*Math.cos(a)+4*f,z0-11-14*f+6*Math.cos(a)])
    }
    lock(mirror(path,s),2.94,.041*Math.sin(f*16)-.185,'silk')
  }
  // Staggered layers: shorter outer tufts lift at the tie, lower ones
  // have a longer fall. Vary the wave by section rather than by single hairs.
  for(let layer=0;layer<2;layer++){
    const count=layer?7:9
    for(let section=0;section<count;section++){
      const u=section/count,phi=u*2.91
      const phase=1.3*Math.sin(4*phi+s)+1.41*u+s*.43
      const height=high?28+11*layer:1+7*layer
      const length=cut.length-(high?43:35)*u-50*layer+12*Math.sin(phase)
      const twist=high?13:10
      for(let i=0;i<5;i++){
        const f=(i+r())/5
        const a=phi+2.91*f/count
        const v=Math.cos(a),x=16*Math.sin(a)
        const end=length+j(24)
        const arc=high?1:.88
        const p=[
          [x*.64,band+14*v,z0+5],[x,band+15*v,z0-16],
          [x*1.3,band+height*.61+18*v,z0-33*arc],
          [x*1.84,band+height-2+21*v,z0-51*arc-7*v],
          [x*2.32,band+height-15+17*v,z0-70*arc-15*v],
          [x*2.54,band+height-44+9*v,z0-83*arc-21*v]
        ]
        const top=band+height-44+9*v
        for(let k=1;k<=17;k++){
          const t=k/17
          const h=mix(-top,end,t)
          const angle=phase+t*(high?11.1:8.96)
          const swing=(twist+6*layer+9*t)*Math.min(1,t*5)
          const shift=4*Math.sin(t*7.3+s)
          const loose=9*Math.sin(t*3.56)*layer
          const lateral=x*(2.51+1.07*t)+swing*Math.sin(angle)+loose+shift
          const z=z0-84*arc-23*v+11*t+1.11*swing*Math.cos(angle)
          p.push([lateral+j(1.09),-h,z+j(1.43)])
        }
        const path=mirror(p,s)
        bunch(path,4.72+j(.93),layer?4:5,.021+layer*.057,.91,'ribbon')
        if(i===2||layer&&i===4)stray(path,5.64+j(2.87))
      }
    }
  }
}

// Low chignon made from two interwoven turns and the visible wrap.
// Wrap the ends into the base of the knot to keep the outline soft.
function knot(c,s){
  const {jitter:j,bunch,rand:r,stray}=c
  for(let i=0;i<43;i++){
    const u=(i+r())/43
    const phase=u*2.23+s*1.37
    const p=[[s*26,-37+j(5),-140],[s*25,-24+j(5),-157]]
    for(let k=0;k<=21;k++){
      const t=k/21,a=phase+t*8.11,rise=Math.sin(t*Math.PI)
      const rad=22+12*u+12*rise+4*Math.sin(t*11+phase)
      p.push([s*rad*Math.cos(a)*1.21,-57+rad*Math.sin(a)*.84-16*u-6*t,
        -149-42*rise-17*Math.cos(a*2-4*u)])
    }
    p.push([0,-61,-151])
    bunch(p,5.9+j(1),5,.023,.97,'ribbon')
    if(i%5===0)stray(p,5.3)
  }
  for(let i=0;i<18;i++){
    const t=i/18
    const path=mirror([[64,0,-104],[55,-16,-132],[37,-34,-166],
      [20,-47-22*t,-196],[-9,-62-22*t,-206],[-37,-60-15*t,-183],[-49,-56,-158],[-29,-50,-144]],s)
    bunch(path,3.3,3,.059,.84,'silk')
  }
  // Interlocking turns cross over the centre and disappear behind the
  // neckline. The second wrap slips under the first on the way in.
  for(let i=0;i<21;i++){
    const u=(i+r())/21
    const z=7*u,d=16*u
    const p=mirror([[25,-20,-158],[20,-37,-174],[46,-45-d,-187],
      [49-3*u,-58-d,-203],[31,-73-d,-214-z],[5,-76-d,-215-z],
      [-21,-63-d,-213-z],[s>0?-42:-32,-50-d,-197],
      [-31,-37,-176],[2,-57,-158]],s)
    const rise=s===1?11:-11
    for(let k=3;k<=7;k++)p[k][1]+=rise*Math.cos(k*.76)
    bunch(p,3.56+j(.72),3,.1,.78,'ribbon')
    if(i%6===1)stray(p,4.4)
  }
}

// Two twisted side sections meet above the occipital ridge. The loose
// lower section starts near the ear, leaving a narrow visible separation.
function halfUp(c,cut,s){
  const {jitter:j,rand:r,bunch,lock,stray}=c
  const root=cut.part*s
  waterfall(c,{...cut,length:cut.length-19,lift:6,curl:cut.curl*.86},s)
  for(let layer=0;layer<2;layer++){
    for(let i=0;i<42;i++){
      const f=(i+r())/42,u=Math.sin(f*1.41)
      const z=-24-86*f
      const h=layer*7+6*Math.cos(f*13+s)
      const path=mirror([
        [root*.83,72+14*u,z-18],[root*.84+5,86+26*u+h*.58,z+13],
        [24+root*.58,89+24*u+h,z+27],[52+root*.32,65+33*u+h,z+18],
        [73+7*u,37+41*u+h,z-2],[81+8*u,19+35*u+h*.87,z-33],
        [88-4*u,14+21*u+h*.69,-111-44*u],
        [79-18*u,18+12*u+h,-157-24*u],
        [62-24*u,26+10*u+h,-189-10*u],
        [33-12*u,34+5*u+h*.71,-203-4*u],[12-5*u,41+j(4),-208+j(4)]
      ],s)
      if(!layer)lock(path,5.7+j(.74),-.105,'lining')
      bunch(path,3.35+j(.56),3,.016+.046*layer,.83,'silk')
      if(i%6===1)stray(path,3.54)
    }
  }
  // Over the top, thread a smaller bundle through the twist before
  // releasing it into the longest, more pronounced S-curls at the back.
  for(let i=0;i<50;i++){
    const f=(i+r())/50,a=f*2.95
    const u=Math.sin(a),v=Math.cos(a)
    const phase=2.4*u+1.08*s
    const x=21*u
    const path=[
      [1,92,-64],[33*u,119+j(3),-91],[41*u,114+j(4),-131],
      [39*u,95+6*v,-166],[32*u,73+8*v,-188],[24*u,57+8*v,-204],
      [x*.66,43+7*v,-208],[x,14+9*v,-212-7*v],[x*1.63,-15,-215-13*v]
    ]
    const end=cut.length-32+26*Math.sin(f*9)+j(27)
    for(let k=1;k<=16;k++){
      const t=k/16,y=mix(15,end,t)
      const roll=phase+11.83*t
      const dx=23*Math.sin(roll)*Math.min(1,t*5)
      const dz=18*Math.cos(roll)*Math.min(1,t*5)
      path.push([x*(1.73+1.36*t)+dx-5*t+j(1.54),-y,-231-14*v-dz-18*t])
    }
    const p=mirror(path,s)
    bunch(p,4.88+j(.91),4,.092+.051*v,.85,'ribbon')
    if(i%6===0)stray(p,6.4)
  }
  // Lighter front pieces fall at the cheek and curve towards the earlobe.
  const a=mirror([[root-4,76,-30],[root+2,82,-5],[23+root*.75,80,11],
    [48+root*.34,52,16],[62,28,3],[71,3,-10],[72,-17,-15],
    [66,-42,-6],[63,-69,-2],[72,-94,-4],[77,-123,-20],[68,-145,-37]],s)
  const b=mirror([[root,83,-42],[root+5,96,-21],[29,93,-2],
    [54,80,-2],[71,52,-11],[78,30,-30],[83,13,-42],
    [85,-14,-50],[79,-49,-33],[85,-73,-21],[90,-103,-19],[81,-153,-44]],s)
  const e=a.map(([x,y,z],k)=>[x-s*4*bell((k-5)*.66),y-4*k/5,z-6])
  c.fan(11,a,e,1.54,{curve:4,spread:1.79,finish:'ribbon'})
  for(let i=0;i<3;i++){
    const u=[.17,.42,.84][i]
    const p=a.map(([x,y,z],k)=>[mix(x,b[k][0],u),mix(y,b[k][1],u)+i*k*1.1,mix(z,b[k][2],u)+j(2.14)])
    bunch(p,1.41+j(.24),4,.096,1,'ribbon')
    stray(p,2.8+j(1.47))
  }
  for(let q=0;q<4;q++)stray(q%2?a:b,3.78+j(1.47))
}

// Limit only the upper head, preserving the individual falls at the jaw
// and the lifted sections gathering into the two ponytails.
function blendCrown(c,cut){
  const up=!!cut.up
  const width=up?88:cut.bob?96:96+cut.curl*.28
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

// The tucked side follows the neck below the lobe. Preserve the soft
// outer bend of the French cut above the collar and at the jaw.
function formNeck(c,cut){
  const french=cut.bangs
  for(const {points} of c.guides){
    for(const p of points){
      if(p.y>-26)continue
      const t=Math.min(1,(-p.y-26)/(french?98:75))
      const tip=t*t*(3-2*t)
      const behind=Math.min(1,Math.max(0,(-p.z-73)/47))
      const edge=behind*tip
      const tuck=Math.sign(p.x)===cut.tuck
      const bend=tip*(tuck?.73:1)
      const turn=Math.max(0,Math.min(1,(-p.y-(french?65:45))/(french?55:52)))
      const curl=turn*turn*tip
      // Fold the perimeter under the jaw in short staggered sections.
      const section=Math.sin(.16*p.z+.062*p.x)+.38*Math.sin(.22*p.x)
      p.x*=1-edge*(french?.101:tuck?.258:.155)
      p.x-=Math.sign(p.x)*curl*(french?6.21:6.38)*(1+.37*section)
      p.z+=(french?10:tuck?16:11)*edge+curl*(4.1-2.4*section)
      if(tuck)p.y+=6.41*tip
      if(p.z>-72){
        p.x*=1-bend*(french?.022:.087)
        p.z-=bend*(french?1.7:6)
      }
      p.y+=curl*(4.1+1.56*section)
      // A short bevel, longest on the front quarter of the bob.
      const lower=Math.min(1,Math.max(0,(-p.y-54)/50))
      const shape=behind*lower*lower
      p.z+=shape*(french?5.4:8.7)
      p.x*=(1-.043*shape)
      p.y+=shape*(2.5*Math.sin(p.x*.107)+.3*(-p.y-(french?111:85)))
    }
  }
}

// Turn the last few centimetres of a long lock into an arc. Use a
// common curling direction within a section and offset the neighbouring
// section. Shorter layers expose their curved tips over the underlayer.
function bendEnds(c,cut){
  const strength=cut.curl
  if(cut.bob||cut.up==='bun')return
  const wavy=strength>9
  const short=cut.length<300
  const tied=!!cut.up&&cut.up!=='half'
  const half=cut.up==='half'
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
    const lift=tied?.61:half?.89:1
    const section=points.splice(start+1)
    const length=section.length
    const steps=Math.max(length,7)
    for(let k=1;k<=steps;k++){
      const t=k/steps
      const j=Math.min(length-1,Math.floor(t*length))
      const p=(j?section[j-1]:arc).clone().lerp(section[j],t*length-j)
      const side=(1-Math.cos(t*angle))*span/angle
      const up=(t-Math.sin(t*angle)/angle)*span
      const w=lift*(away?1:.48)
      p.x+=side*w*(.62*Math.tanh(turn)-.21*Math.sin(sweep*2))
      p.z+=side*w*(away?.44:-.46)*Math.cos(turn+.18)
      p.y+=up*w*rise
      points.push(p)
    }
  }
}

// Fine surface sections cover the join where the lower growth changes
// direction. Their tips meet the twist rather than ending behind the ear.
function tieSweep(c,cut,s){
  const {rand:r,jitter:j,bunch,stray}=c
  const high=cut.up==='high',bun=cut.up==='bun'
  const band=high?66:bun?-50:-61
  for(let i=0;i<34;i++){
    const t=(i+r())/34
    const wave=Math.sin(15*t+s)*2.25+j(.76)
    const z=t*45
    const path=mirror([
      [57,31+31*t,-60-z],[73,31+28*t,-69-z],
      [80+wave,20+30*t,-88-z],[78+wave,11+29*t,-110-z],
      [75+wave,high?18+24*t:-14+34*t,-119-z*.96],
      [69+wave,high?28+23*t:-35+27*t,-132-z*.8],
      [58+wave,high?46+19*t:-51+24*t,-148-z*.54],
      [36+wave,high?56+13*t:band-3+16*t,-158-z*.27],
      [17,band+j(7),-168-z*.33]
    ],s)
    bunch(path,3.13+j(.75),3,.058+.046*Math.sin(i*.96),.74,'ribbon')
    if(i%4===0)stray(path,2.57)
  }
}

function fringeRoots(c,cut){
  // The short fringe and the top share a root fan. Longitudinal
  // sections bridge the horizontal parting at the front of the bob.
  const {rand:r,jitter:j,bunch,stray}=c
  for(let i=0;i<39;i++){
    const f=(i+r())/39,u=2*f-1,x=49*u
    const arc=Math.cos(14*f)*2.6+j(.82)
    const wave=2.9*Math.sin(21*f)+j(.73)
    const p=[
      [cut.part+j(3),96,-109],[cut.part+x*.23,117+j(2),-85],
      [x*.51-9,125+arc-6*u*u,-60],[x*.65-11,118+arc-7*u*u,-34],
      [x*.79-9+wave,104+arc-8*u*u,-8-11*u*u],
      [x*.88-6+wave,83-9*u*u,14-18*u*u],
      [x-4+wave*.61,64-6*u*u,24-29*u*u],
      [x+wave,42-4*u*u,25-34*u*u],
      [x+6+u*6+wave,24-11*u*u+j(6),16-42*u*u]
    ]
    bunch(p,2.76+j(.63),3,.057+.054*Math.cos(i),.77,'ribbon')
    if(i%4===0)stray(p,2.6)
  }
}

export function coiffure(style,c){
  const cut=cuts[style]||cuts.long01
  for(const s of [-1,1]){
    crown(c,cut,s)
    if(cut.up==='half')halfUp(c,cut,s)
    else if(cut.up)gathered(c,cut,s)
    else{
      waterfall(c,cut,s)
      if(cut.bob){
        front(c,cut,s)
        bobLine(c,cut,s)
        shapeBob(c,cut,s)
      }else{
        fringe(c,cut,s)
        contour(c,cut,s)
      }
    }
    if(cut.bob&&cut.tuck!==s)bobTendrils(c,cut,s)
  }
  if(cut.up&&cut.up!=='half')for(const s of [-1,1])tieSweep(c,cut,s)
  if(cut.bangs)fringeRoots(c,cut)
  else for(const s of [-1,1])hairline(c,s,false,cut)
  if(cut.up!=='half')blendCrown(c,cut)
  if(cut.bob)formNeck(c,cut)
  bendEnds(c,cut)
  return cut
}
