import {mix,mirror,bell,sideburn,hairline} from './grooms.js'

// nape = longest back locks, temple = narrow sideburn length,
// crown and wave change the envelope, not the size of the head.
const cuts={
  short04:{part:5,nape:102,temple:35,crown:15,wave:7,fringe:'wavy'},
  flow_mid:{part:0,nape:100,temple:40,crown:15,wave:4,fringe:'centre'},
  flow_crop:{part:10,nape:106,temple:39,crown:11,wave:5,fringe:'crop'},
  flow_37:{part:26,nape:105,temple:36,crown:12,wave:4,fringe:'comma'},
  flow_back:{part:16,nape:99,temple:33,crown:7,wave:1,fringe:'slick'},
  culturalibre_hair_02:{part:36,nape:96,temple:31,crown:18,wave:3,fringe:'retro'},
  short01:{part:-12,nape:94,temple:32,crown:6,wave:3,fringe:'natural'},
  short02:{part:16,nape:99,temple:36,crown:14,wave:10,fringe:'choppy'},
  short03:{part:24,nape:101,temple:41,crown:10,wave:4,fringe:'diagonal'},
  flow_dawn:{part:7,nape:99,temple:39,crown:23,wave:14,fringe:'perm'},
  ponytail01:{part:-12,nape:96,temple:39,crown:9,wave:2,fringe:'tie'}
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
  const taper=short?.98:brushed?.74:fringe==='crop'?.28:fringe==='choppy'?.49:.15
  const flow=fringe==='wavy'||fringe==='centre'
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
  const down=fringe==='crop'?6:flow?3:-2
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
  const back=['slick','retro','tie'].includes(fringe)
  const crop=['crop','natural','choppy'].includes(fringe)
  const narrow=back||fringe==='natural'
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
  const {part,wave,crown,fringe}=cut
  const slick=fringe==='slick'||fringe==='tie'
  for(let i=0;i<78;i++){
    const f=(i+r())/78
    const x=s*part*(1-.82*f)+Math.sin(f*11)*1.75
    const front=bell(f/.253)
    const z=-28-111*f,peak=117+crown-9*front-4*f*f+wave*.6*Math.sin(f*18+s*2)
    const bias=slick?-52:-17+20*front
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

// Curved curtains and a thin C-shaped comma. The lifted, swept body and
// the single fringe tip have different radii and different terminations.
function curtains(c,cut,s){
  const {rand:r,jitter:j,bunch,fan,lock,stray}=c
  const {fringe,part}=cut,root=s*part
  const comma=fringe==='comma',diagonal=fringe==='diagonal'
  const light=comma||fringe==='tie'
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
    const endY=(light?33:21)-27*t+j(3.5)
    const drop=diagonal&&large?16:0
    const g=large?0:9
    const p=mirror([
      [root*(.92-t*.36)+j(2),82+19*t,z-29],
      [root*(1-t*.37)+6+j(2),89+27*t+high*.61,z+7],
      [root*.71+27+j(2),103+21*t+high+g*.13,z+16],
      [49+root*.38+10*t,92+16*t+high-drop*.33,23-39*t],
      [61+9*t+(large?-4:2),63+19*t-drop*.57,19-42*t],
      [69+9*t,endY+20,(-4-39*t)+j(2.4)],
      [72+6*t,endY,-25-33*t+j(2.4)]
    ],s)
    if(diagonal&&large){
      p[3][0]=-(15+39*t);p[3][1]=60+37*t;p[3][2]=25-22*t
      p[4][0]=-(37+27*t);p[4][1]=35+24*t;p[4][2]=25-32*t
      p[5][0]=-(54+19*t);p[5][1]=20+12*t;p[5][2]=11-39*t
      p[6][0]=-(63+13*t);p[6][1]=1+15*t;p[6][2]=-7-42*t
    }
    bunch(p,(light?3.96:4.65)+j(.52),4,.02,.74)
    if(i%6===1)stray(p,3.5,.10)
  }
  if(comma&&large){
    const p=[[28,84,-22],[22,97,7],[-6,96,21],[-31,76,26],[-32,47,30],[-22,32,29],[-8,25,27],[7,26,23]]
    const q=[[23,83,-19],[16,86,4],[-3,82,18],[-20,61,25],[-22,42,28],[-15,31,26],[-5,27,24],[3,28,21]]
    const w=[[26,82,-20],[19,86,6],[-22,95,11],[-49,73,11],[-61,55,5],[-68,34,-7],[-71,27,-19],[-72,16,-29]]
    // Taper the width as each section turns, leaving air between the hook and temple.
    fan(11,p,w,2.46,{curve:8,spread:1.74,finish:'silk'})
    fan(10,p,q,1.49,{curve:4,spread:1.27,finish:'ribbon'})
    fan(5,q,[[28,83,-19],[19,86,6],[-1,73,18],[-15,59,26],[-19,40,29],[-13,30,26],[-3,24,24],[6,24,23]],
      1.1,{curve:1,spread:1.23,finish:'ribbon'})
    // Taper the hook into single hairs before the brow.
    for(let i=0;i<12;i++){
      const u=r()
      const lockPath=p.map((v,k)=>v.map((value,a)=>mix(value,q[k][a],u)+j(.96)))
      lockPath[5][1]+=j(4)
      lockPath[6][0]+=j(6)
      lock(lockPath,.85+r()*.64,.06,'fine')
    }
    stray(q,2)
    stray(p,3)
  }else if(diagonal&&large){
    // The long side fringe swings across the part and behind the temple.
    // Small groups peel away on the inner edge to soften the diagonal.
    const a=[[20,88,-29],[24,95,-4],[21,87,16],[15,65,27],[-1,46,32],[-26,33,27],[-49,17,14],[-64,4,-1]]
    const b=[[21,88,-28],[13,104,-7],[-11,101,20],[-25,70,27],[-42,47,25],[-57,26,10],[-64,9,-5],[-73,-6,-27]]
    fan(26,a,b,2.12,{curve:4,spread:2.06,finish:'ribbon'})
    for(let j0=0;j0<6;j0++){
      const path=a.map(([x,y,z],k)=>[x+1.8*j0*bell((k-4)*.55),y+j(1.7)-j0*1.1,z+j(1.4)])
      lock(path,1.42-j0*.17,.023,'temple')
      if(j0%2===1)stray(path,4.3)
    }
  }else if(!diagonal){
    const shift=light?19:2
    for(let i=0;i<9;i++){
      const u=(i+r())/9
      const g=mirror([
        [root*.79+j(2),82,-22],[root+4,86+j(3),17],
        [root*.72+26,90+9*u,33-8*u],
        [42+root*.30+8*u,62+shift+11*u,32-7*u],
        [48+10*u,38+shift+6*u,19-23*u],
        [48+17*u,23+shift-7*u,14-26*u],
        [light?47+23*u:32+26*u,15+shift-9*u,13-33*u]
      ],s)
      bunch(g,2.59,4,.07,.65,'ribbon')
      if(i%3===2)stray(g,2.9)
    }
  }
}

// The short cut follows the forehead instead of hanging down over the
// temples. Graduated tips sweep diagonally from the right-hand ridge.
function cropShort(c,cut,s){
  const {rand:r,jitter:j,lock,bunch,stray}=c
  for(let row=0;row<3;row++){
    const n=row?30:38,k=row/2
    for(let i=0;i<n;i++){
      const f=(i+r())/n
      const x=-5+72*f
      const d=-s*(11+5*Math.sin(f*6.2+1.3*k))+j(2.2)
      const u=Math.abs(x/69)
      const rise=4.3*Math.sin(19*f+k+s)+j(2.56)
      const end=30-5*u+rise+37*k+j(4.5)
      const z=25-49*u**2-27*k
      const h=121-31*u**2+rise
      const path=mirror([
        [x*.62-d*.61,92,-111-24*k],
        [x*.78-d*.59,h-3,-79-24*k],
        [x*.86-d*.44,h+3,-43-29*k],
        [x*.92-d*.24,h-13+4*k,-5-39*u*u-21*k],
        [x+d*.02,79+16*k-18*u,z-6],
        [x+d*.64,end+14,z+3],
        [x+d*1.22,end,z-2+j(2)]
      ],s)
      if(!row)lock(path.map(([x,y,z])=>[x,y-4,z-4]),4.3,-.13,'lining')
      bunch(path,3.19+j(.73),3,.044,.84,'ribbon')
      if(i%3===1)stray(path,3.41)
    }
  }
  // Blade-short sections ahead of the ear, without covering the pinna.
  for(let i=0;i<39;i++){
    const q=(i+r())/39
    const z=-27-102*q
    const p=mirror([
      [14,79,z-28],[37,97-14*q,z-27],[61,82+j(3),z-18],
      [73+4*q,54+j(4),z+1],[73+5*q,29+j(4),z],
      [70+6*q,16+11*bell(q/.23)+j(5),z-8]
    ],s)
    bunch(p,3.53+j(.46),3,-.056,.87,'silk')
  }
  // Forward-combed tufts bridge the short temple and the higher crown.
  for(let i=0;i<29;i++){
    const k=(i+r())/29
    const d=6*Math.cos(k*9)
    const p=mirror([
      [9,98,-121-13*k],[21,121+j(3),-104-15*k],
      [36+d*.41,121+j(3),-77-31*k],[51+6*k+d,111-7*k,-46-33*k],
      [62+13*k+d*.4,87-4*k,-20-47*k],[69+9*k,62-7*k,-18-49*k],
      [70+7*k,39+j(6),-27-51*k],[72+5*k,18+j(5),-38-47*k]
    ],s)
    bunch(p,3.26+j(.64),4,.071,.79,'ribbon')
    if(i%4===2)stray(p,3.1)
  }
}

function roots(c,cut,s){
  const {lock,jitter:j,rand:r}=c
  const at=cut.part
  const short=cut.fringe==='natural'
  for(let i=0;i<36;i++){
    const f=(i+r()-.47)/35.63
    const x=mix(at-s*5,s*72,f),u=Math.abs(x/72)
    const a=short?13:0
    const z=15-49*u**2.42
    const end=(short?46:28)+j(6)-13*u
    const p=[
      [x*.61,87-21*u,-72],[x*.67,115-17*u,-54],
      [x*.78,106-16*u,-24-17*u],[x*.85,85-11*u,3-35*u*u],
      [x,60+a-15*u,z-6],[x+s*2,end+11,z-2],[x+s*4,end,z-5]
    ]
    lock(p,4.6+r()*1.4,-.15,'lining')
    lock(p.map(([x,y,z],q)=>[x+j(2.1)+q*.7*s,y+j(1.3),z+1.5]),3.7,-.1,'silk')
  }
}

// A lifted middle with a small open root, two inward bends and the longer
// tips flicking back out at the brows. Each wave owns its own surface guides.
function softPart(c,cut,s){
  const {rand:r,jitter:j,bunch,stray,lock}=c
  const root=cut.part*s
  const l=s<0?1:0,asym=s<0?4:-2
  for(let section=0;section<6;section++){
    const k=section/5
    const count=section===0?7:9
    const offset=Math.sin(section*2.62+s)
    for(let i=0;i<count;i++){
      const h=(i+r())/count
      const f=(section+h)/6,u=Math.sin(1.47*f)
      const wave=offset*3.4+Math.sin(3.6*h+s)*2.1
      const z=-24-39*f+j(2)
      const p=root*(1-.4*f)
      const swing=9+8*offset+1.3*l
      const top=107+16*u+4*offset+j(3)
      const lip=11-15*f+7*Math.sin(12*f+s)+asym+j(5)
      const end=6+70*u+wave
      const depth=28-56*u*u
      const x=19+57*u
      const path=mirror([
        [p-11,90+14*u,z-33],[p-1,top-14,z-2],
        [p*.68+21+9*f+wave,top+3,5-61*f],
        [x,top-16-8*u,21-58*f],
        [x+8+wave,75+10*u,depth+2],
        [x+3+wave,53+j(3)+11*u,depth+4],
        [x-swing+wave*.66,34+j(3),depth+3],
        [end+wave*.6,lip+11,depth+1],[end+9+8*offset,lip,depth-6]
      ],s)
      const w=2.39+.8*k+j(.72)
      if(i%2===1)lock(path.map(([x,y,z])=>[x-2*s,y-1.9,z-3]),4.06,-.13,'lining')
      bunch(path,w,k<.12?4:5,.036+.055*offset,.83,'ribbon')
      if(i%4===0)stray(path,3+j(1.4))
    }
  }
  // A shorter tier leans out over the longer curtains. It repeats the
  // broad S at the temples and sweeps towards the ear.
  for(let q=0;q<5;q++){
    const a=q/4
    const lift=5*Math.sin(q*1.91+s)
    const count=6
    for(let i=0;i<count;i++){
      const f=(q+(i+r())/count)/5
      const u=Math.sin(1.47*f)
      const z=-9-106*f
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
  for(let i=0;i<(l?6:3);i++){
    const offset=j(6)+asym
    const path=mirror([[root,84,-25],[root*.9,99,-2],[12+offset,91,19],[12+offset,65,28],
      [10+j(3)+offset,40,29],[14+offset,21+j(5),31],[20+offset,11+j(5),23]],s)
    lock(path,.83+j(.28),.027,'ribbon')
    stray(path,3.6)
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

// Choppy tufts and a forward crop, with staggered heights at the fringe.
// Short lifted layers, with the same direction inside a small clump and
// a different root and bend for the neighbouring one.
function textureLayers(c,cut,s){
  const {bunch,stray,jitter:j,rand:r}=c
  const chop=cut.fringe==='choppy'
  const lift=chop?15:9
  const n=chop?5:3
  for(let row=0;row<n;row++){
    const k=row/(n-1)
    for(let q=0;q<10;q++){
      const t=(q+r())/10,x=mix(cut.part*s-6,73,t)
      const u=Math.abs(x)/79
      const side=Math.sin(14*t+row*.94+s)*.53
      const bend=(chop?j(1.34):.49-s*.65)+side
      const drift=bend*15
      const target=(chop?9:6)+j(chop?13:6)+(1-u)*6+bell(t/.161)*(chop?4:13)
      const high=106+cut.crown+lift*.55+j(chop?7:4)
      const arc=high-34*u*u
      const h=49
      const tip=target+k*h
      const z=chop?37:32
      const depth=z-51*u**2.12-42*k*k
      const path=mirror([
        [x*.55,86,-102-k*44],
        [x*.75+drift*.44,arc-2,-77-k*27],
        [x+drift*.79,arc+4,-45-k*45-15*u],
        [x+drift,arc-11,-6-48*k-39*u*u],
        [x+drift*.42,arc-32+j(3),depth-1],
        [x-drift*.24,tip+15,depth+4],
        [x-drift*.61,tip,depth-3-5*side]
      ],s)
      const radius=chop?3.03:3.35
      bunch(path,radius+j(.75),chop?5:4,.075+.076*bend,.8,'ribbon')
      if(q%3===0||chop)stray(path,lift*.47+j(1.6))
    }
  }
  for(let i=0;i<32;i++){
    const f=(i+r())/32
    const z=-24-120*f,q=f*11+s
    const curl=chop?12:9
    const extra=curl*Math.sin(q)
    const side=chop?10:5
    const top=104+cut.crown-13*f
    const path=mirror([
      [13,top-9,z-14],[33+extra,top+9+j(4),z-9],[55+extra,top-2,z+4],
      [76+side,top-23+j(4),z+12+extra],
      [81+side,top-43+j(8),z+8+extra],
      [82+side+extra*.39,top-67+j(10),z-4+extra]
    ],s)
    bunch(path,2.89+j(.58),4,.04+.078*Math.cos(q),.88,'ribbon')
    if(i%2===0)stray(path,4+j(1))
  }
}

function texture(c,cut,s){
  const {jitter:j,rand:r,bunch,stray}=c
  const chop=cut.fringe==='choppy',crop=cut.fringe==='crop'
  const width=chop?16:8
  for(let row=0;row<3;row++){
    const n=row===0?14:11
    for(let i=0;i<n;i++){
      const t=(i+r())/n,x=mix(cut.part-s*(row?5:4),77*s,t)
      const u=Math.abs(x/77),wave=Math.sin(11*t+s*2+row)*width
      const depth=32-64*u**2.66
      const side=chop?9:8
      const arch=118+cut.crown-(chop?29:21)*u*u+j(chop?7:3)
      const tip=chop?12+j(13):14+j(8)
      const tipY=tip-11*u**2+4*Math.cos(t*15+s)+bell(t/.17)*(crop?15:4)
      const lift=row*25
      const curve=[
        [x*.41+6,94,-127+j(9)],
        [x*.62+wave*.66,arch+2,-84-11*row],
        [x*.72+wave,arch-5+j(4),-44-19*u-11*row],
        [x*.85+wave*.49,arch-24+j(4),2-48*u*u-row*11],
        [x+side*s,74+lift*.74-14*u,depth-4-7*row],
        [x+wave*.65,tipY+22+lift*.85,depth+1-row*6.6],
        [x+wave*.58,tipY+lift,depth-3-row*7.1]
      ]
      if(row===2)curve[6][0]+=j(width*.8)
      if(crop&&row===0){
        curve[5][0]+=s*(3-6*u)
        curve[6][0]-=s*(1+8*u)
      }
      if(chop)curve[4][0]+=j(9)
      bunch(curve,(row?4.8:5.22)+j(.98),row?4:5,row?.123:.043,.77,'ribbon')
      if(i%3===1)stray(curve,2+cut.wave*.43,.08)
    }
  }
}

// Swept flanks start at the hairline, wrap behind the ear and overlap
// the crown. The tied style collects these same paths at its nape band.
function sweptFlank(c,cut,s){
  const {rand:r,jitter:j,bunch,lock,stray}=c
  const tied=cut.fringe==='tie',retro=cut.fringe==='retro'
  for(let layer=0;layer<2;layer++){
    for(let i=0;i<46;i++){
      const u=(i+r())/46,t=1-u
      const k=layer*(tied?4:6),a=Math.sin(u*Math.PI)
      const shift=retro?9*u:tied?-4:4*u
      const x=70-43*u**1.8
      const y=10+56*u+j(3)
      const z=-56+50*u**.82+j(1.8)
      const p=[
        [x-4,y,z-6],
        [x+2+k*.36,y+5+u*8,z],
        [75-37*u*u+k*.75,21+80*u+shift,z-17],
        [79-22*u*u+k,22+90*u+shift+j(2.5),-93+38*u],
        [81-21*u*u+k,16+100*u+shift+j(3),-120+9*u],
        [74-18*u*u+k*1.1,-2+96*u+j(4),-150-11*u],
        [60-16*u*u+k,-24+90*u+j(6),-173-19*u-k]
      ]
      if(!tied){
        // Shorter strokes curl under the main sweep above the ear.
        // Stagger the change of direction through the upper nape.
        const edge=(1-u)**4*(1+.11*Math.sin(1.4*i+s))
        p[4][1]-=edge*2
        p[5][1]-=edge*13
        p[5][2]+=edge*7
        p[6][0]+=edge*3.9
        p[6][1]-=edge*20
        p[6][2]+=edge*14
      }
      if(tied)p.push([30-9*t,-40+36*u,-180-24*u],[13*a,-62,-201+j(6)])
      else p.push([39-12*u,-46+65*u+j(7),-179-33*u],[36-19*u,-66+47*u+j(6),-168-29*u])
      const path=mirror(p,s)
      if(layer)bunch(path,3.36+u*1.45,4,.065,.75)
      else{
        lock(path,5.1,-.16,'lining')
        lock(path.map(([x,y,z])=>[x+s*2.7,y+j(2),z+j(1.6)]),4.46,-.05,'silk')
      }
      if(i%6===0)stray(path,2.3+j(1.2))
    }
  }
  for(let i=0;i<15;i++){
    const u=(i+r())/15
    const path=mirror([[66-2*u,18+22*u,-54+15*u],[73,19+18*u,-56+9*u],
      [74,12+14*u,-73],[74,12+10*u,-90],[77,18+8*u,-107],[74,17+6*u,-127]],s)
    bunch(path,2.16,3,-.05,.82,'temple')
  }
  // Feather the outer sweep across the occipital ridge.
  for(let i=0;i<28;i++){
    const u=(i+r())/28
    const p=mirror([[49-27*u,48+29*u,-27+10*u],[62-31*u,65+31*u,-25+9*u],
      [75-30*u,74+42*u,-52],[81-26*u,67+52*u,-91],
      [82-27*u,52+51*u,-132],[71-25*u,29+44*u,-166-j(5)],
      [55-19*u,-1+41*u,-190-j(4)],[43-24*u,-29+32*u,-188+j(5)],
      [36-22*u,-58+24*u,-173+j(5)]],s)
    bunch(p,3.82+j(.66),4,.04,.86,'silk')
    if(i%3===0)stray(p,3.6)
  }
  // Fine overlap behind the pinna. Follow the transition from the
  // horizontal surface comb into the downward nape.
  for(let i=0;i<39;i++){
    const q=(i+r())/39
    const path=mirror([
      [64,42+j(6),-68-38*q],[78,35+24*q,-95-24*q],
      [79-5*q,22+6*q,-120-23*q],[76-8*q,2+j(3),-126-38*q],
      [70-10*q,-25-14*q,-131-39*q],[61-14*q,-44-33*q+j(5),-122-42*q]
    ],s)
    bunch(path,3.91+j(.65),3,-.09,.75,'nap')
  }
  sideburn(c,s,true,cut.temple,-.55)
}

function brushed(c,cut,s){
  const {jitter:j,rand:r,bunch,lock,stray}=c
  const retro=cut.fringe==='retro',tie=cut.fringe==='tie'
  for(let i=0;i<61;i++){
    const u=(i+r()-.45)/60,x=63*u*s
    const w=Math.abs(u)
    const m=54+5.6*bell((w-.54)/.26)-20*w**3+1.2*Math.sin(21*u+s)+j(2.55)
    const z=-1-29*w*w-8*w**6
    const lean=retro?(x<21?-21:-5):tie?s*4:-12+5*Math.sin(u*9)
    const lift=(retro?31:tie?3:10)*(1-.83*w)
    const path=[
      [x*.96,m-4,z-4],
      [x,m+4,z+2+j(1)],
      [x*1.036+lean*.16,m+12+lift*.16,z+4+j(1.4)],
      [x*1.08+lean*.43,85-21*w*w+lift*.76,z-6+(retro?8:0)],
      [x*1.14+lean,110-35*w*w+lift,-38-15*w+j(4)],
      [x*1.14+lean*.89,119-41*w*w+lift*.55,-81+j(7)],
      [x*1.07+lean*.33,110-46*w*w+lift*.22,-131+j(5)],
      [x*.94,87-48*w*w,-168+14*w*w],
      [x*.77,54-38*w*w,-197+16*w*w+j(4)],
      [x*.61,13-29*w*w,-204+9*w*w+j(3)]
    ]
    if(retro&&x>25)for(let k=2;k<6;k++)path[k][1]-=11
    if(i%4===0)stray(path,r()*2.85,.09)
    if(i%2===0)lock(path.map(([x,y,z])=>[x,y-1.3,z-2]),2.76,-.11,'lining')
    bunch(path,2.05+j(.41),4,.062,.66,'temple')
  }
  sweptFlank(c,cut,s)
  hairline(c,s,true,cut)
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
function tieBack(c,s){
  const {bunch,rand:r,jitter:j,lock,stray}=c
  for(let i=0;i<64;i++){
    const f=(i+r())/64
    const a=f*3.14,u=Math.sin(a),v=Math.cos(a)
    const z=-201-11*v+j(2),x=14*u
    const curl=5*Math.sin(a*4+s)
    const p=mirror([
      [63*u,44,-111-51*u],[67*u,22,-129-42*u],
      [56*u,-4,-155-38*u],[39*u,-34,-171-25*u],
      [x,-56+j(3),z+6],[x*.86,-75+j(3),z-3],
      [x*1.86+curl*.37,-107+j(4),z-26+14*v],
      [x*2.49+curl,-143+j(6),z-32+22*v],
      [x*2.08-curl*.64,-183+j(5),z-21+15*v],
      [x*1.34+curl,-229+j(8),z-14+8*v],
      [x*.76-curl*1.53,-279+36*u+j(14),z-31+13*v],
      [x*.47-9+j(3),-312+46*u+j(12),z-21+7*v]
    ],s)
    bunch(p,4.09+j(.44),4,.025,.86,'ribbon')
    if(i%4===0)stray(p,4.7)
  }
  // Wrapped lock around the band, rising slightly at the centre.
  for(let i=0;i<21;i++){
    const t=i/21
    lock(mirror([[0,-61-13*t,-222],[15,-61-13*t,-218],[21,-62-13*t,-204],
      [16,-63-13*t,-189],[0,-66-13*t,-184]],s),2.31,-.23,'silk')
  }
  // Looser strands tucked alongside the eyes. Vary the length by side.
  for(let i=0;i<8;i++){
    const q=(i+r())/8
    const p=mirror([
      [30,67,-27],[46,64,-15],[56+q*4,54,-13],
      [65,33,-19-7*q],[68+q*5,11,-28-9*q],
      [65+q*5,-13,-29-10*q],[65+q*7,-30+s*11+j(4),-29-11*q],
      [69+q*7,-48+s*17+25*q+j(4),-45-8*q]
    ],s)
    lock(p,1.032-q*.48,.043,'ribbon')
    if(i%3===0)stray(p,2.4)
  }
}

// Blend the parietal ridge into the temple, without exposing the backing
// between a diagonal fringe and the strands combed towards the ear.
function transition(c,cut,s){
  const {jitter:j,rand:r,bunch,lock,stray,fan}=c
  const root=cut.part*s
  const split=['centre','comma','diagonal'].includes(cut.fringe)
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
  if(split||wave||cut.fringe==='crop'||cut.fringe==='choppy'){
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
  if(cut.fringe==='centre'){
    const skew=s<0?-1.2:1.2
    const a=mirror([[root,83,-26],[root+1,94,-2],[2+skew,89,18],
      [3+skew,70,32],[10+skew,49,34],[21+skew,37,31],[35+skew,23+s*4,21],[50,15+s*3,8]],s)
    const b=mirror([[root,83,-27],[root+9,108,4],[34,110,20],
      [52,85,23],[53,59,19],[46,37,13],[52,21,3],[68,1,-12]],s)
    fan(34,a,b,2.75,{curve:6,spread:2.55,finish:'ribbon'})
    const lower=a.map(([x,y,z],k)=>[x+(k<4?2:5)*s,y-3,z-4])
    const edge=b.map(([x,y,z],k)=>[x-3*s,y-1,z-4])
    fan(22,lower,edge,2.9,{curve:6,spread:1.94,finish:'silk'})
    for(let i=0;i<9;i++){
      const h=(i+r())/9
      const p=a.map(([x,y,z],k)=>[x+s*(j(1.6)-h*9*bell((k-6)*.47)),y-14*h+j(2.5),z+j(2)])
      lock(p,.83+r()*.53,.064,'ribbon')
      if(i%2===0)stray(p,3.2+j(1.7))
    }
  }
}

// The two sides of the spiral fringe are staggered. Vary each curl axis
// around the ear and keep the longest points clear of the eyebrows.
function dawn(c,cut,s){
  const {rand:r,jitter:j,bunch,lock,stray}=c
  const root=cut.part*s
  // Loose front with a shorter root layer under the waves.
  for(let i=0;i<45;i++){
    const f=(i+r())/45
    const u=Math.sin(1.51*f),x=root+u*(72-root),z=26-56*u*u
    const swing=6*Math.sin(f*12+s)
    const p=mirror([
      [root,86,-65],[root+x*.22,107+j(4),-35],[.74*x,107+j(5)-11*u,-9-20*u],
      [x+3,92-7*u,z-2],[x+7+swing,62+7*u,z+1],
      [x+2+swing,38+j(5),z-2],[x+10,22-7*u+j(5),z-7]
    ],s)
    lock(p,5.13+j(.8),-.15,'lining')
    lock(p.map(([x,y,z])=>[x+j(1.8),y+j(2),z-1.3]),4.4,-.1,'silk')
  }
  // Hand-set axes along the leading edge. The small locks around the
  // brows fold back on themselves. Leave the eye line clear.
  for(let q=0;q<9;q++){
    const h=q/8,k=Math.sin(h*1.38)
    const x=mix(root+(s<0?-3:2),75,k)
    const z=33-48*k*k
    const roll=15+9*Math.sin(q*1.64-.42*s)
    const y=4+11*Math.sin(2.15*q+s*.52)+3*s+11*bell(q/1.37)
    const lift=134+11*Math.sin(q*2.43+s)
    for(let n=0;n<6;n++){
      const f=(n+r())/6
      const d=f*9-4.5,bend=d*.73+roll
      const p=mirror([
        [root-6,97,-53-29*h],[root-3+d*.57,119,-28-37*h],
        [x*.59+d*.8+bend, lift,-1-29*k],
        [x+roll+d,113-7*k,z-18],[x+bend*.3+d,83-9*k,z+5],
        [x-bend*.54+d,56-6*k,z+8+4*Math.sin(q)],
        [x-bend*.73+d,34+6*Math.sin(q*.78),z+3],
        [x+d+1,17+y*.52,z+4],[x+d+15,10+y*.71,z-1],
        [x+d+21+j(2),y+11+j(4),z-8]
      ],s)
      const radius=2.63+j(.71)
      bunch(p,radius,4,.066+.097*Math.cos(q*2.25),.94,'ribbon')
      if(n%3===0)stray(p,3.7+j(1.8))
    }
  }
  // Coils fan away from the crown, lift, then turn out above the pinna.
  for(let layer=0;layer<2;layer++){
    for(let q=0;q<11;q++){
      const h=q/10
      const z=-10-146*h
      const w=Math.sin(1.84*q+s)
      const lean=9+8*Math.cos(1.35*q+s)
      const height=129+8*layer+9*w-12*h*h
      const base=11+29*layer+14*w-24*h*h
      const flare=6+9*w
      for(let n=0;n<4;n++){
        const d=3.3*(n-1.5)+j(.94)
        const p=mirror([
          [root,88,z-36],[root+5,121,z-18],[29+lean,height+5,z+d-6],
          [61+flare,height-6+d,z+d+12],[78+flare,height-25,z+d+10+lean],
          [82+8*w,height-48,z+d-3],[88-6*w,base+36,z+d-16],
          [84-layer*3,base+19,z+d-7],[87+flare*.63,base+6,z+d+5],
          [96+flare*.61,base+10+j(4),z+d+18]
        ],s)
        if(h>.69)for(let k=4;k<p.length;k++)p[k][0]*=1-(h-.69)*.58
        bunch(p,3.06+j(.74),4,.064+.071*w,1.02,'ribbon')
        if(n===1||n===2&&layer)stray(p,5.8+j(2.13))
      }
    }
  }
  for(let q=0;q<13;q++){
    const a=(q+r())*.093,u=Math.sin(a),v=Math.cos(a)
    const d=j(12),z=-115-106*v
    const p=mirror([
      [10,95,-126],[38*u,127+j(8),-148],[68*u+d,103,-119-72*v],
      [82*u+d,78+j(8),z-2],[81*u-d,43+j(8),z+1],
      [73*u-d,18+j(6),z+15],[69*u+d,8+j(9),z+8],[75*u+d,-5+j(7),z+6]
    ],s)
    bunch(p,5.3,5,.072,.96,'ribbon')
    stray(p,4.8)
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

// Small finishing sections fold over the brushed part, staying inside the
// back panel until the crown rolls towards the neckline.
function featherSweep(c,cut){
  const {jitter:j,rand,bunch,stray}=c
  for(const s of [-1,1])for(let k=0;k<37;k++){
    const u=(k+rand())/37,b=1.04*u+j(.013)
    const swirl=cut.part*.134+Math.sin(u*13+s)*1.5
    const fall=j(5)+4*Math.sin(13*u+s)
    const wave=2.56*Math.sin(25*u+s*.75)+j(1.1)
    const path=[]
    function row(h,r,z,a,f=1){
      path.push([s*r*Math.sin(a)+swirl*f,h,-111-(z+wave*f)*Math.cos(a)])
    }
    row(97-20*u,45,9,.513+b*1.43)
    row(112-30*u,61,39,.337+b*1.39)
    row(98-34*u,68,73,.271+b*1.37)
    row(79-42*u,76,96,.235+b*1.35)
    row(53-36*u,83,109,.17+b*1.23)
    row(27-32*u,83,111,.109+b*1.02)
    row(1-25*u,78,105,.026+b*.91)
    row(-19-21*u,71,98,-.023+b*.84,.91)
    row(-36+fall*.4-16*u,66,86,-.061+b*.78,.82)
    row(-54+fall*.6-2*u,62,73,-.054+b*.81,.55)
    row(-cut.nape+12+fall+u*12,58,56,-.037+b*.84,.4)
    bunch(path,3.65+j(.61),4,.046+.083*Math.sin(1.7*k),.78,'nap')
    if(k%3===0)stray(path,1.86+j(.76),.061)
  }
}

// The undercoat ends before the fine perimeter. Crown sections converge
// into larger, curved locks above paired points at the back of the neck.
function taperNape(c,cut){
  if(cut.fringe==='tie')return
  const neat=['slick','retro','natural'].includes(cut.fringe)
  const down=cut.fringe==='crop'?4:neat?0:1.5
  const fade=n=>smooth(Math.min(1,Math.max(0,n)))
  const swing=neat?.27:Math.min(1,.48+cut.wave*.049)
  for(const {points,finish,radius} of c.guides){
    const tip=points.at(-1)
    if(tip.z>-112||tip.y>-14)continue
    const centre=tip.x,x=Math.abs(centre)
    const side=fade((x-15)/48),corner=fade((x-34)/26)
    const sweep=Math.sin(centre*.22+cut.part*.49)*.55+Math.sin(centre*.45)*.36
    const lobes=bell((x-16)/12)
    const layer=finish==='lining'?1:fade((radius-1.75)/3.28)
    const point=Math.cos(centre*1.375+tip.z)
    const length=(neat?8:11)*side+7.9*corner-(1-side)*down+(neat?1.6:2.72)*sweep
      +layer*12.4+(neat?2.6:3.7)*(1-1.62*lobes)+point*(neat?3.5:5.7)
    const turn=2.6*Math.sin(centre*.097+cut.part)+1.1*sweep
    for(const q of points){
      const w=fade((-q.y-16)/82)*fade((-q.z-102)/23)
      const arch=swing*fade((-q.z-107)/49)*fade((q.y+87)/45)*fade((102-q.y)/58)
      const stream=centre*.19+q.y*.028+cut.part*.29
      const ripple=Math.sin(stream)+.38*Math.sin(1.47*stream-3.4)
      q.y+=length*w
      q.x+=w*(turn-.04*q.x)+3.9*arch*ripple
      q.z+=((finish==='lining'?2:.35)-1.8*corner)*w-arch*(3.45*Math.cos(stream)+1.3*ripple)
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

export function barber(style,c){
  const cut=cuts[style]||cuts.short04
  for(const s of [-1,1]){
    if(cut.fringe==='tie')tiedNape(c,s)
    else nape(c,cut,s)
    if(['slick','retro','tie'].includes(cut.fringe)){
      brushed(c,cut,s)
      if(cut.fringe==='tie')tieBack(c,s)
      continue
    }
    sides(c,cut,s)
    undercut(c,cut,s)
    if(cut.fringe==='natural'){
      roots(c,cut,s)
      cropShort(c,cut,s)
      continue
    }
    if(cut.fringe==='perm'){
      crown(c,cut,s)
      dawn(c,cut,s)
    }else if(cut.fringe==='wavy'){
      crown(c,cut,s)
      softPart(c,cut,s)
    }else if(cut.fringe==='crop'||cut.fringe==='choppy'){
      roots(c,cut,s)
      texture(c,cut,s)
      textureLayers(c,cut,s)
    }
    else{
      crown(c,cut,s)
      curtains(c,cut,s)
    }
    transition(c,cut,s)
  }
  for(const s of [-1,1])behindEar(c,cut,s)
  wrapBack(c,cut)
  if(['slick','retro'].includes(cut.fringe))featherSweep(c,cut)
  taperNape(c,cut)
  // Round the temples, bringing the undercut closer to the ear and the
  // longest ends into the softer curve of the neck.
  for(const {points,finish} of c.guides){
    const bias=finish==='loose'?1.046:finish==='lining'?.974:1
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
}
