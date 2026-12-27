import {mix,mirror,bell,sideburn} from './grooms.js'
import {slick} from './cuts/slick.js'
import {retro} from './cuts/retro.js'
import {natural} from './cuts/natural.js'
import {sidePart} from './cuts/sidePart.js'
import {choppy} from './cuts/choppy.js'
import {diagonal} from './cuts/diagonal.js'
import {lowTie} from './cuts/lowTie.js'
import {loosePerm} from './cuts/loosePerm.js'

// nape = longest back locks, temple = narrow sideburn length,
// crown and wave change the envelope, not the size of the head.
const cuts={
  short04:{part:5,nape:118,temple:35,crown:15,wave:7,fringe:'wavy'},
  flow_mid:{part:0,nape:118,temple:38,crown:15,wave:4,fringe:'centre'},
  flow_crop:{part:9,nape:118,temple:38,crown:15,wave:4.5,fringe:'centre',airy:true},
  flow_37:{part:27,nape:114,temple:35,crown:14,wave:4,fringe:'sidePart',shape:sidePart},
  flow_back:{part:16,nape:104,temple:34,crown:10,wave:4,fringe:'slick',hairline:{drop:8.6,turn:5.6},shape:slick},
  culturalibre_hair_02:{part:-36,nape:100,temple:32,crown:15,wave:2,fringe:'retro',hairline:{drop:9.1,turn:5.4},shape:retro},
  short01:{part:-12,nape:94,temple:32,crown:7,wave:4,fringe:'natural',hairline:{drop:5.3,turn:6.1},shape:natural},
  short02:{part:12,nape:111,temple:35,crown:15,wave:9,fringe:'choppy',shape:choppy},
  short03:{part:25,nape:110,temple:36,crown:14,wave:6,fringe:'slant',shape:diagonal},
  flow_dawn:{part:-6,nape:108,temple:36,crown:15,wave:11,fringe:'perm',shape:loosePerm},
  ponytail01:{part:-12,nape:96,temple:39,crown:10,wave:4,fringe:'tie',shape:lowTie}
}

// Three lengths follow the occipital ridge. The flyaways and point-cut
// ends grow from inside the undercoat. Avoid a straight row of new roots.
function nape(c,cut,s){
  const {rand:r,jitter:j,bunch,lock,stray}=c
  const {part,wave,crown,nape,fringe}=cut
  const brushed=['slick','retro','tie'].includes(fringe)
  const short=fringe==='natural'||fringe==='retro'
  const texture=!brushed&&fringe!=='centre'
  const swirl=part*.25
  const taper=short?.98:brushed?.74:fringe==='choppy'?.49:.15
  const flow=fringe==='wavy'||fringe==='centre'||fringe==='sidePart'
  const tipAt=(f,u)=>{
    const edge=mix(f**4.16,u**2.7,taper)
    const tip=flow?4.7*Math.sin(21*f+1.1*s):texture?3.1*Math.sin(19*f+s):0
    return -nape+(nape-25)*edge+tip
  }
  for(let layer=0;layer<3;layer++){
    const n=[56,30,21][layer]
    for(let i=0;i<n;i++){
      const f=(i+r()-.92)/(n-.87),a=f*1.54
      const u=Math.sin(a),v=Math.cos(a),k=layer*.5
      const b=brushed?1:texture?0:.52
      const phase=f*29+s*2.4+.61*layer
      const bend=Math.sin(phase)*wave*k
      const cast=(short?-4:1)+(texture?8:5)*k-(brushed?5:0)
      const depth=(short?-4:3)+(texture?8:4)*k-(brushed?3:0)
      const end=tipAt(Math.max(f,0),Math.abs(u))+j(3.6+2.1*(1-taper))
      const y=layer===0?end:mix(end,-13+20*u,.21+.37*k+.16*taper)+j(4+wave*.46)
      const off=b*7*u
      const p=[
        [s*swirl+j(5),88+j(8),-111+j(13)],
        [37*u+s*swirl+off,113-10*v+crown*.58+k*6,-119-33*v],
        [(64+cast)*u+off*.7,84+9*u+k*5,-109-(78+depth*.9)*v],
        [(77+cast)*u+off*.13+bend*.69,39+14*u+k*10,-106-(104+depth*.86)*v+bend*.55],
        [(76+cast*.65)*u+bend*.67,5+9*u+k*9,-110-(95+depth*.76)*v-bend*.49],
        [(71+cast*.49)*u+bend*.48,-31+15*u+k*17,-118-(74+depth*.61)*v],
        [65*u+bend*.29,-54+16*u,-120-(59+depth)*v],
        [57*u+bend*.33+j(2),y+4,-117-(48+depth*.48)*v+j(1.6)]
      ]
      if(layer===2){
        p.splice(6,2)
        p[5]=[(76+cast*.46)*u-bend*.4,-19+24*u,-113-(84+depth*.69)*v+j(2)]
        p.push([(67+cast*.53)*u-bend*.58,y+4,-116-(69+depth*.72)*v+j(2)])
      }else if(layer===1){
        p.splice(6,2)
        p.push([(65+cast*.34)*u-bend*.74,y,-116-(61+depth*.6)*v+j(2)])
      }
      if(!layer){
        lock(mirror(p,s),5.68+r()*1.8,-.16,'lining')
        lock(mirror(p.map(([x,y,z],l)=>[x+1.7*v,y+j(1.7),z+1.6*u+(l>5?1.4:0)]),s),4.5,-.11,'nap')
      }else{
        const path=mirror(p,s)
        bunch(path,layer===1?5.9:5.2,layer===1?3:4,layer===1?-.09:.09,.9,'nap')
        if(i%3===0)stray(path,3+wave*.61)
      }
    }
  }
  // Connect the lower occipital curve to the neckline above each ear.
  // This band follows the side of the neck; it does not end at the centre.
  const down=flow?3:-2
  for(let i=0;i<41;i++){
    const a=(i+r())/41*1.23
    const u=Math.sin(a),v=Math.cos(a)
    const length=tipAt(a/1.29,u)+j(3)
    const x=53*u
    const z=-112-50*v
    const y=length+3
    const path=mirror([
      [64*u,28+j(5),-119-72*v],
      [75*u,7+j(3),-118-81*v],
      [74*u,-17+13*u,-117-74*v],
      [68*u,-41+18*u,-116-64*v],
      [60*u,y*.74,-111-56*v],
      [x+2,y-down,z+1.5+j(2)]
    ],s)
    bunch(path,2.44+j(.48),3,-.177,.76,'nap')
    if(i%4===0)stray(path,2.8)
  }
  // Taper to the hairline by distributing starts vertically, beneath the
  // longer layers. The lower ends are thinner, slightly shorter on the sides.
  for(let i=0;i<76;i++){
    const a=(i+r())/76*1.37,u=Math.sin(a),v=Math.cos(a)
    const y=tipAt(a/1.54,u)+4+j(4.6)
    const p=mirror([[61*u,j(21),-116-65*v],[68*u,-27+j(8),-117-69*v],
      [64*u,-45+j(4),-119-61*v],[58*u,y*.78,-118-53*v],[55*u+j(2),y,-116-49*v+j(2.5)]],s)
    lock(p,2.18+r()*1.92,-.19,'nap')
  }
  // Follow the lower neck ellipse past both sides of the centre line.
  // The longest wisps finish against the skin, avoiding a pointed overhang.
  const tight=brushed||short
  for(let i=0;i<61;i++){
    const f=(i+r())/61
    const a=f*1.326,u=Math.sin(a),v=Math.cos(a)
    const y=-nape+3+(tight?26:16)*u**4+j(tight?3.3:4.4)
    const path=mirror([
      [66*u,3+j(8),-110-75*v],[72*u,-23+j(4),-111-75*v],
      [68*u,-44+j(4),-110-67*v],[61*u,-56+j(3),-109-64*v],
      [60*u,y*.87,-109-64*v],[59*u+j(1.5),y,-108-62*v+j(2)]
    ],s)
    lock(path,3.3+j(.64),-.14,'nap')
    if(i%2===0)lock(path.map(([x,y,z])=>[x+s*1.7,y+j(1.82),z-.7]),2.3,-.097,'nap')
    if(i%6===1)stray(path,2.1,.021)
  }
}

// Direction over the ears differs between a combed cut and a fringe.
function sides(c,cut,s){
  const {jitter:j,rand:r,bunch,lock,stray}=c
  const {part,fringe,wave,temple}=cut
  const crop=fringe==='natural'||fringe==='choppy'
  const narrow=fringe==='natural'
  const pad=narrow?-2:fringe==='centre'?8:4
  for(let layer=0;layer<2;layer++){
    const n=layer?24:37
    for(let i=0;i<n;i++){
      const t=(i+r())/n
      const z=mix(narrow?-53:-35,-130,t)
      const sweep=narrow?16:crop?-18:10
      const x=71+7*Math.sin(t*2.79)
      const d=z-sweep
      const cast=layer*(4+pad)
      const tip=z+sweep*.3
      const end=2+11*bell((tip+101)/27)+14*bell((tip+36)/28)-(t>.86?23*(t-.86)*5:0)
      const y=end+j(3.82)+(layer===0?-2:1)+4*bell((tip+39)/26)
      const path=mirror([
        [s*part*.68,78-9*t,d-1],
        [43,98-14*t+cast,d-12],
        [64+pad+wave*.54,77+j(4)+cast,d+2],
        [x+pad+cast*.75+j(3.2),48+j(4),z-sweep*.47],
        [x+1.2+cast,29+j(3),z+j(3)],
        [x+cast*.68-2,y+10,tip+j(3)],
        [x-3+cast*.32,y,tip+2+j(3)]
      ],s)
      // The fore temple meets the skin before it reaches the cheek.
      const t0=Math.max(0,1-t*2.06)
      for(const [q,v] of path.entries()){
        v[0]-=s*t0*(q>3?7:4)
        v[2]-=(q>=3?13:4)*t0
        if(q>=4)v[2]-=(q-3)*3.1
        if(q<3&&v[2]<-125)v[2]+=(q===0?33:15)*t
      }
      if(layer)bunch(path,4.3+j(.9),4,.01,.71)
      else{
        lock(path,5.6,-.13,'lining')
        lock(path.map(([x,y,z])=>[x-s*1.8,y+j(1.3),z+j(1.9)]),4.2,-.18,'nap')
      }
      if(layer&&i%4===0)stray(path,2.2+.24*wave)
    }
  }
  sideburn(c,s,true,temple,crop?1:0)
}

// A broken part has narrow exposed roots, overlapped from the other side
// by small baby hairs. The crown is a continuous spiral, not two halves.
function crown(c,cut,s){
  const {jitter:j,rand:r,lock,stray}=c
  const {part,wave,crown}=cut
  for(let i=0;i<78;i++){
    const f=(i+r())/78
    const x=s*part*(1-.82*f)+Math.sin(f*11)*1.75
    const front=bell(f/.253)
    const z=-28-111*f,peak=117+crown-9*front-4*f*f+wave*.6*Math.sin(f*18+s*2)
    const bias=-17+20*front
    const path=mirror([
      [x+j(3),peak-crown-12,z],
      [x+6+j(2.5),peak-1.7,z+bias*.13],
      [x*.77+31+wave*.61,peak+6-4*f,z+bias*.37],
      [x*.36+61+wave*.61,peak-12+j(3),z+bias*.64+wave*Math.cos(f*16)],
      [78+wave*1.31+j(3),peak-43,z+bias-9*f],
      [77+wave*.74+j(2.2),30+wave*1.1+j(10),z+bias-7*f+j(5)]
    ],s)
    if(f<.26){
      for(let k=3;k<path.length;k++)path[k][2]-=(k-2)*(1-smooth(f/.26))*8
    }
    const rear=smooth(Math.max(0,(f-.51)/.49))
    for(let k=3;k<path.length;k++){
      path[k][0]*=1-rear*(k===3?.104:.25)
      path[k][2]+=rear*(k===3?2:8)
    }
    lock(path,5.9+j(1.7),-.075,'silk')
    lock(path.map(([x,y,z],k)=>[x+s*(j(1)-2),y-3-j(2),z+2+j(2)]),5.5,-.18,'lining')
    if(i%7===0)stray(path,2.7+wave*.45)
  }
}
const smooth=x=>x*x*(3-2*x)

// Each curtain is one continuous elliptical arc. Above the brow the
// tangent starts almost horizontal at the part, slopes outwards and then
// turns in at the tip. Offsets change the radius, not the curl direction.
function centrePart(c,s,airy){
  const {rand:r,jitter:j,lock,bunch,stray}=c
  if(!airy){
    const a=mirror([[-1,85,-28],[-1,96,-8],[0,79,9],[4,69,15],
      [11,54,17],[16,37,17],[16,20,17],[11,-8,14]],s)
    const b=mirror([[0,90,-41],[13,105,-23],[41,93,-7],[56,79,-1],
      [62,58,-4],[64,34,-11],[68,20,-24],[71,5,-39]],s)
    c.fan(42,a,b,3.4,{curve:3,spread:1.05,finish:'ribbon',tone:-.08})
    // Follow the inner edge of the curtain with individual fibres. All
    // tips curve in from the same side. Nothing bridges the open part.
    for(let i=0;i<15;i++){
      const f=(i+.5)/15,offset=1.2+4.2*f
      const wisp=a.map(([x,y,z],l)=>{
        const below=Math.max(0,(l-2)/5)
        return [x-s*offset*Math.sin(below*2.12),y+below*(6+6*Math.sin(i*4+s)),z+.76*Math.cos(i)]
      })
      lock(wisp,.43,.022,'loose')
    }
  }

  // Horizontal centre, widest point, end height, depth in mm. Fan the
  // outer sections back to fill the temple without moving the sideburn.
  const arcs=[[-3,18,-12,17],[0,30,-10,16],[4,42,-14,12],[11,55,-9,7],
    [19,65,-14,0],[26,75,-10,-11],[31,84,-12,-24],[38,91,-14,-36],
    [40,95,-16,-51],[44,94,-17,-65]]
  for(const [k,[base,peak,level,depth]] of arcs.entries()){
    // The short, translucent fringe replaces the inner four arcs.
    if(airy&&k<4)continue
    const phase=Math.sin(2.2*k+s)
    const count=k===0?4:k<4?6:8
    for(let i=0;i<count;i++){
      const h=(i+r())/count-.5
      const t=(k+.5+h)/arcs.length
      const cx=base+4*h+phase*1.4
      const cy=43-8*t*t+phase*1.7
      const rx=peak-cx+h*10+phase*1.4
      const ry=101+6*t-cy+j(2.1)
      const y=level+phase*2.3+Math.abs(h)*7+j(3.1)
      const z=depth-h*(2+12*t)+j(1.5)
      const theta=Math.acos(Math.max(-.959,(y-cy)/ry))
      const p=[[j(1.6),88+11*t,-32-37*t],[.43*cx,99+14*t,-7-31*t]]
      for(let l=0;l<=7;l++){
        const a=mix(.16,theta,l/7)
        const bend=Math.sin(a)
        const drop=Math.max(0,-Math.cos(a))
        p.push([cx+rx*bend-(1+9*t*t)*drop*drop,cy+ry*Math.cos(a),
          z+10*bend-3*l/7+4*drop*(1-t)])
      }
      const line=mirror(p,s)
      bunch(line,1.84+j(.4),4,.015+.042*phase,.73,i%2?'ribbon':'fringe')
      if(!(i%4))stray(line,2.5+j(.85))
      const q=line.map(([x,y,z],l)=>{
        const f=l/(line.length-1)
        return [x+s*h*f*4+j(.48),y-(2.1+3.1*r())*f**4+j(.47),z+.68+j(.72)]
      })
      lock(q,.64+r()*.57,.018,'fringe')
      if(i%2)lock(q.map(([x,y,z],l)=>[x+j(.68),y-2.4*(l/9)**3,z+j(1)]),.56,.051,'fringe')
    }
  }
}

// Inner and outer sections share the same lift over the temple.
function curtains(c,cut,s){
  const {rand:r,jitter:j,bunch,lock,stray}=c
  const {part}=cut,root=s*part
  const large=s*part<0
  // The short front roots grow outwards, underneath the lift of the part.
  for(let i=0;i<36;i++){
    const t=(i+r())/36,z=-11-31*t
    const p=mirror([[root*.8,84,z-13],[root*.7,91,z+6],
      [root*.31+22,91+j(3),z+18],[34+root*.4+10*t,74+j(4),z+13],
      [55+7*t,51+j(3),z+5],[64+5*t,34-11*t,z-7],[72,9+j(4),-53-17*t]],s)
    lock(p,4.81,-.07,'lining')
    lock(p.map(([x,y,z])=>[x+j(1.1),y+j(3.1),z+j(2.4)]),4.22,-.036)
  }
  for(let i=0;i<24;i++){
    const q=(i+r())/24
    const p=mirror([[39+8*q,68,-6-14*q],[54,71+12*q,7-18*q],
      [67+8*q,49+9*q,-6-27*q],[73+7*q,23+j(6),-19-28*q],
      [73+6*q,10+j(4),-36-17*q],[71,1+j(5),-50-20*q]],s)
    bunch(p,3.72+j(.68),3,.012,.72,'silk')
  }
  for(let i=0;i<28;i++){
    const t=(i+r())/28
    const high=13*Math.sin(t*Math.PI)
    const z=3-55*t
    const endY=21-27*t+j(3.5)
    const g=large?0:9
    const p=mirror([
      [root*(.92-t*.36)+j(2),82+19*t,z-29],
      [root*(1-t*.37)+6+j(2),89+27*t+high*.61,z+7],
      [root*.71+27+j(2),103+21*t+high+g*.13,z+16],
      [49+root*.38+10*t,92+16*t+high,23-39*t],
      [61+9*t+(large?-4:2),63+19*t,19-42*t],
      [69+9*t,endY+20,(-4-39*t)+j(2.4)],
      [72+6*t,endY,-25-33*t+j(2.4)]
    ],s)
    bunch(p,4.65+j(.52),4,.02,.74)
    if(i%6===1)stray(p,3.5,.10)
  }
  centrePart(c,s,cut.airy)
}

function roots(c,cut,s){
  const {lock,jitter:j,rand:r}=c
  const at=cut.part
  for(let i=0;i<36;i++){
    const f=(i+r()-.47)/35.63
    const x=mix(at-s*5,s*72,f),u=Math.abs(x/72)
    const z=15-49*u**2.42
    const end=28+j(6)-13*u
    const p=[
      [x*.61,87-21*u,-72],[x*.67,115-17*u,-54],
      [x*.78,106-16*u,-24-17*u],[x*.85,85-11*u,3-35*u*u],
      [x,60-15*u,z-6],[x+s*2,end+11,z-2],[x+s*4,end,z-5]
    ]
    lock(p,4.6+r()*1.4,-.15,'lining')
    lock(p.map(([x,y,z],q)=>[x+j(2.1)+q*.7*s,y+j(1.3),z+1.5]),3.7,-.1,'silk')
  }
}

// The two curtains are cut separately. The part opens above the brows,
// with a short underlayer behind the turn and finer ends over the skin.
function softPart(c,cut,s){
  const {rand:r,jitter:j,bunch,stray,lock}=c
  const root=cut.part*s
  const left=s<0
  // Layout in mm from the eye line: tip, height, bend, depth. Shorter
  // sections separate neighbouring locks without cutting a straight line.
  const fringe=left?
    [[12,-5,13,21],[25,5,12,18],[34,-5,9,14],[44,0,6,9],[56,-2,3,1],[66,3,0,-19]]:
    [[21,-3,10,22],[29,-6,9,19],[40,4,11,14],[49,-4,8,9],[58,2,3,2],[67,0,0,-19]]
  for(const [section,[tip,height,bend,depth]] of fringe.entries()){
    const count=section===0?7:9
    const tilt=Math.sin(section*2.62+s)
    const outer=section>=4
    for(let i=0;i<count;i++){
      const h=(i+r())/count
      const f=(section+h)/6,u=Math.sin(1.47*f)
      const wave=tilt*2.35+Math.sin(3.6*h+s)*1.6
      const z=-24-39*f+j(2)
      const p=root*(1-.4*f)
      const top=105+16*u+3*tilt+j(2.6)
      const edge=h-.5
      const x=tip+edge*(outer?14:11)
      const y=height-(outer?1:3.2)+edge*(left?-6:6)+j(4.2)
      const d=depth-13*edge*u
      const curl=3.4+4.2*tilt
      const path=mirror([
        [p-11,90+14*u,z-33],[p-1,top-14,z-2],
        [p*.68+18+11*f+wave,top+3,3-61*f],
        [18+54*u+wave,top-15-7*u,18-53*f],
        [x+bend+4+wave,73+11*u,d+3],
        [x+bend*.54+wave,53+j(2)+11*u,d+9],
        [x-2.6+wave*.72,32+j(2)+3*u,d+6],
        [x-2.5+wave*.75+curl*.16,12+j(2),d+2],[x+7+curl+wave,y,d-4]
      ],s)
      const w=(outer?2.53:2.23)+j(.41)
      if(i%2===1)lock(path.slice(0,-1).map(([x,y,z])=>[x-2*s,y+6,z-4]),3.6,-.13,'lining')
      bunch(path,w,section===0?4:5,.013+.043*tilt,.7,'ribbon')
      if(i%4===0)stray(path,2.5+j(1))
    }
  }
  // A shorter tier leans out over the longer curtains. It repeats the
  // broad S at the temples and sweeps towards the ear.
  for(let q=0;q<5;q++){
    const a=q/4
    const lift=3.1*Math.sin(q*1.91+s)
    const count=6
    for(let i=0;i<count;i++){
      const f=(q+(i+r())/count)/5
      const u=Math.sin(1.47*f)
      const z=-17-99*f
      const d=15*Math.sin(f*8.7+s*.59)
      const path=mirror([
        [root*.79-6,105+j(6),z-17],
        [root*.67+13+d*.52,129+lift,z+4],
        [47+d,131+lift-7*u,z+12],
        [66+d*.77,112+lift-9*u,z+9],
        [84+3*u,85+j(5),z+1],
        [86+d*.66,64+lift,z-9],
        [83+d*.54,51+lift,z-22-f*7],
        [87-5*a,36+j(6)+13*a,z-32]
      ],s)
      bunch(path,4.12+j(.8),4,.049,.97,'ribbon')
      if(i%2===1)stray(path,5+j(2),.067)
    }
  }
  // Closely packed roots underneath the bend, pointing away from the split.
  const inner=mirror([[root-6,85,-27],[root,95,-4],[6+root*.46,92,8],
    [10+root*.43,75,17],[12,53,22],[8,35,23],[8,29,22]],s)
  const outer=mirror([[root,91,-26],[root+5,99,-19],[38,96,0],
    [59,74,3],[68,55,-9],[70,29,-20],[71,11,-38]],s)
  c.fan(41,inner,outer,4.66,{curve:4,spread:1.6,finish:'silk',tone:-.053})
  // The mid layer is separated into small bends. Only their finer
  // neighbours complete the return over the eyebrows.
  const ends=left?
    [[3,6,18,6],[11,3,18,6],[18,7,17,-2],[24,1,15,4],[30,5,15,2],
      [36,2,13,-4],[43,6,10,6],[50,1,7,3],[56,6,3,-2]]:
    [[12,6,19,4],[19,2,18,1],[23,5,17,5],[29,0,14,5],[35,4,12,8],
      [41,7,10,-3],[46,1,8,4],[53,4,4,5],[59,5,1,-2]]
  for(const [x,y,d,curl] of ends){
    for(let n=0;n<8;n++){
      const f=(n+r())/8-.5
      const dx=f*7.6+j(.56),dz=j(1.3)
      const tip=x+dx
      const fine=n%3===1
      const end=y-(fine?14:9)+j(4.4)+8*Math.abs(f)
      const path=mirror([[root,84,-25],[.42*x,87,1],[x+8+dx,64,d+5],
        [x+4+dx,43+j(1.1),d+9+dz],[tip-curl*.44,24+j(2),d+5+dz],
        [tip+curl*.32,11+j(2.5),d+2+dz],[tip+curl*1.3+f*6,end,d-1+dz]],s)
      lock(path,(fine?.51:.84)+j(.21),.034,'fringe')
      if(n%3===0)stray(path,2.4)
    }
  }
}

// Overlapping sections underneath the top and temple. Without them the
// two directions of growth can expose a triangular window on a 3/4 turn.
function undercut(c,cut,s){
  const {rand:r,jitter:j,lock}=c
  const short=cut.fringe==='natural'
  for(let i=0;i<48;i++){
    const f=(i+r())/48,z=-43-109*f
    const r0=Math.sin(3.14*f)
    const y=(short?109:118)+r0*3
    const path=mirror([
      [s*cut.part*.3,y-13,z+7],[19,y+1.8,z+5],
      [43+1.8*r0,y-6,z+7],[63+5*r0,y-23,z+4],
      [74+6*r0,y-48,z-6],[75+4*r0,y-70,z-9],
      [74,y-88,z-13]
    ],s)
    lock(path,5.88+j(.75),-.18,'lining')
    lock(path.map(([x,y,z])=>[x+j(1.1),y+j(2.2),z+j(2)]),4.97,-.095,'silk')
  }
}

// Gather even the low neck hairs through the same small knot. The hair on
// the underside climbs toward the band, the much longer crown falls into it.
function tiedNape(c,s){
  const {rand:r,jitter:j,bunch,lock,stray}=c
  for(let i=0;i<79;i++){
    const f=(i+r()-.38)/79,a=f*1.42,u=Math.sin(a),v=Math.cos(a)
    const bend=3*Math.sin(18*f+s)
    const p=mirror([
      [14*u,89+j(5),-104-16*v],
      [33*u,111-7*v,-131-25*v],
      [57*u,88-12*v,-114-73*v],
      [(75-8*u**4)*u,43+11*u,-109-101*v+bend],
      [(77-8*u**4)*u,11+7*u,-119-91*v],
      [64*u,-18+6*u,-144-60*v],
      [37*u,-41+6*u,-171-33*v],
      [14*u,-65+j(2),-196-10*v],
      [8*u,-79,-203-7*v]
    ],s)
    lock(p,5.8+j(.84),-.135,'lining')
    bunch(p.map(([x,y,z],l)=>[x+u*1.7*s,y+1.38,z-v*(l<5?2:1)]),
      3.89+j(.55),3,.015,.71,'silk')
    if(i%7===0)stray(p,2.9)
  }
  for(let i=0;i<54;i++){
    const f=(i+r())/54,a=f*1.32,u=Math.sin(a),v=Math.cos(a)
    const p=mirror([
      [49*u,-77+47*u**3+j(4),-105-48*v],
      [54*u,-79+50*u**3+j(4),-112-54*v],
      [57*u,-81+42*u**3,-126-50*v],
      [44*u,-80+27*u**3,-158-25*v],
      [21*u,-76+12*u**3,-184-15*v],
      [5*u,-66,-200+j(3)]
    ],s)
    lock(p,3.63,-.13,'temple')
    bunch(p,2.45,3,-.07,.92,'nap')
    if(i%6===0)stray(p,3)
  }
  // Behind each ear, sweep diagonally into the knot at different heights.
  // This fan covers the changing gap when the neck pitches forward.
  const a=mirror([[64,8,-124],[72,-1,-131],[67,-18,-139],
    [62,-36,-150],[53,-43,-166],[32,-53,-184],[12,-68,-202],[7,-78,-211]],s)
  const b=mirror([[39,-54,-115],[42,-65,-130],[41,-69,-147],
    [37,-74,-164],[30,-79,-172],[21,-77,-180],[10,-73,-192],[5,-67,-203]],s)
  c.fan(63,a,b,5.37,{curve:3,spread:2.26,tone:-.067})
  c.fan(37,mirror([[64,51,-111],[77,32,-131],[70,14,-155],
    [59,-4,-177],[44,-22,-188],[34,-39,-192],[12,-61,-201],[7,-79,-211]],s),
    b,4.56,{curve:6,spread:2.83,finish:'ribbon'})
}
// Blend the parietal ridge into the temple, without exposing the backing
// between a diagonal fringe and the strands combed towards the ear.
function transition(c,cut,s){
  const {jitter:j,rand:r,bunch,lock,stray}=c
  const root=cut.part*s
  const split=cut.fringe==='centre'||cut.fringe==='sidePart'
  const wave=cut.fringe==='wavy'
  for(let i=0;i<28;i++){
    const t=(i+r())/28
    const lean=wave?Math.sin(t*13+s)*7:0
    const p=mirror([
      [root*.77,88,-43-26*t],[20+root*.57,113,-25-33*t],
      [45+root*.23+6*t,103,1-45*t],[57+12*t,81,3-49*t],
      [68+lean*.43+11*t,56+j(4),-7-51*t],[72+lean*.14+9*t,29+j(3),-21-45*t],
      [72+j(2),4+j(6),-41-36*t],[72+j(2),-3+j(5),-56-17*t]
    ],s)
    lock(p,4.4+r()*1.6,-.105,'lining')
    bunch(p,3.9,3,-.04,.84,'silk')
    if(i%7===0)stray(p,3.4)
  }
  if(split||wave||cut.fringe==='choppy'){
    for(let i=0;i<26;i++){
      const t=(i+r())/26,z=-4-43*t
      const p=mirror([
        [root*.56,87,z-20],[root*.56+5,106,z-6],[root*.4+29,111+5*t,z+1],
        [55+9*t,96+j(3),z-5],[75+6*t,68+j(3),z-16],
        [75+8*t,41+j(4),z-29],[75+6*t,18+j(5),z-42]
      ],s)
      lock(p,5.93,-.072,'silk')
      lock(p.map(([x,y,z])=>[x+j(3),y-2+j(3),z+j(3)]),5.44,-.15,'lining')
    }
  }
}

// Bend the existing layers along an ellipse. A lock falling from the
// crown sweeps towards the centre behind the ears. Moving every layer by
// the same field keeps the backing and highlights continuous on a turn.
function wrapBack(c,cut){
  const neat=cut.fringe==='slick'||cut.fringe==='retro'
  const tied=cut.fringe==='tie'
  const rough=cut.fringe==='perm'||cut.fringe==='choppy'
  const swirl=cut.part*.087
  const ramp=t=>smooth(Math.max(0,Math.min(1,t)))
  for(const {points,finish} of c.guides){
    if(points.at(-1).z>-104)continue
    for(const p of points){
      const u=ramp((-p.z-115)/50)*ramp((p.y+93)/49)
      if(!u)continue
      const cx=(p.x-swirl)/79,cz=(-p.z-110)/106
      const radius=Math.hypot(cx,cz),theta=Math.atan2(cx,cz)
      const sweep=(neat?.372:tied?.112:rough?.121:.095)
      const height=(p.y-43)*.015
      const ripple=.38*Math.sin(6.4*theta+height+cut.part*.1)+.24*Math.cos(11.5*theta-1.08*height)
      const wave=(neat?.017:tied?.019:.043+cut.wave*.0073)*ripple
      const flow=u*sweep*(ramp((p.y+44)/127)-.626)
      const bend=theta+Math.sin(theta*2.1)*flow+wave*u
      const st=finish==='lining'?.35:1
      const depth=(neat?2:rough?5:3.6)*st*ripple*bell(height)*u
      p.x=swirl+79*radius*Math.sin(bend)
      p.z=-110-106*radius*Math.cos(bend)-depth
    }
  }
}

// The hair just behind the ear is much shorter than the back and much
// finer than the sideburn. The exposed skin widens towards the earlobe.
function behindEar(c,cut,s){
  const first=c.guides.length
  const {jitter:j,rand,lock,stray}=c
  const clean=['slick','retro','tie'].includes(cut.fringe)
  for(let i=0;i<50;i++){
    const u=(i+rand())/50
    const z=-111-29*u
    const y=-8-53*u**.72+j(4.1)
    const wave=2.08*Math.sin(u*16+s)
    const x=72-(clean?1.6:0)+j(1.18)
    const p=mirror([
      [x-5,40,z+12],[x+5,21+j(5),z+6],[x+3,7,z+3],
      [x-.88+wave,y*.45,z-.36],[x-5+wave,y*.77,z-1.8],
      [x-9+wave,y,z-1.6-j(1.76)]
    ],s)
    lock(p,1.04+1.26*u+j(.3),-.058,'temple')
    if(i%5===0)stray(p,1.05)
  }
  for(let i=first;i<c.guides.length;i++)c.guides[i].anchor=s>0?4:3
}

// Shared sections for cuts that use the same fitted sides and lining.
// Individual cuts own their part, fringe, top and optional final contour.
const sections={sides,undercut,roots,transition}

export function barber(style,c){
  const cut=cuts[style]||cuts.short04
  for(const s of [-1,1]){
    if(cut.fringe==='tie')tiedNape(c,s)
    else nape(c,cut,s)
    if(cut.shape){
      cut.shape(c,cut,s,sections)
      continue
    }
    sides(c,cut,s)
    undercut(c,cut,s)
    crown(c,cut,s)
    if(cut.fringe==='wavy')softPart(c,cut,s)
    else curtains(c,cut,s)
    transition(c,cut,s)
  }
  for(const s of [-1,1])behindEar(c,cut,s)
  wrapBack(c,cut)
  // Round the temples, bringing the undercut closer to the ear and the
  // longest ends into the softer curve of the neck.
  for(const {points,finish,lift:clearance} of c.guides){
    // A raised tuft may stand slightly proud of the fitted cap.
    const bias=clearance??(finish==='loose'?1.046:finish==='lining'?.974:1)
    const high=114+cut.crown*1.56
    for(const p of points){
      if(p.y<13&&p.z<-145&&cut.fringe!=='tie'){
        const u=smooth(Math.min(1,(13-p.y)/53))
        const back=-218+Math.max(0,6-p.y)*.548+p.x*p.x*.0043
        const protrusion=back-p.z
        p.z+=u*.478*(protrusion+Math.sqrt(protrusion*protrusion+21))
      }
      if(p.y<0&&p.z<-112&&cut.fringe!=='tie'){
        const lower=smooth(Math.min(1,Math.max(0,(-p.y-51)/43)))
        p.z+=lower*Math.min(7.6,Math.max(0,(p.z+196)*.21))
        p.x*=1+.038*lower
      }
      // Lower the parted styles without moving the anchors at the ears.
      if((cut.fringe==='wavy'||cut.fringe==='centre')&&p.y>62){
        const height=cut.fringe==='wavy'?14.8:10.5
        p.y-=(height-3.9*bell((p.x-cut.part)/15))*smooth(Math.min(1,(p.y-62)/79))
      }
      if(p.y<0||p.z<-162)continue
      const lift=Math.min(1,Math.max(0,p.y/86))
      const r=Math.hypot(p.x/(89+lift*(4+cut.wave)),(p.y-9)/high,(p.z+98)/(124+lift*10))
      const excess=Math.max(0,r-bias)
      const fit=1-.88*excess/Math.max(1,r)
      p.x*=fit
      p.y=9+(p.y-9)*fit
      p.z=-98+(p.z+98)*fit
    }
  }
  return cut
}
