// Additional grooms use the fitted cap as an underlayer. Guides run from
// roots through the crown, nape and front fringe, in local millimetres.
export function groom(style,male,side,lock,rand){
  const strand=(points,r,d,tint=0)=>lock(points,r,d,side,tint)
  const signed=(points,r,d,tint=0)=>lock(points,r,d,1,tint)
  const bun=style==='rehmanpolanski_hair_bun_brown'
  if(bun||style==='ponytail01'){
    const rear=male?-220:-181, height=bun?51:55
    // Sweep around the skull in parallel arcs, gathering behind the crown.
    for(let i=0;i<27;i++){
      const t=i/26,a=t*1.55,f=Math.sin(a),g=Math.cos(a)
      const rise=rand()*4,wide=rand()*.9
      const z=male?16:0
      strand([[f*61,47-33*t,-17-51*t*t],
        [f*70,67-53*t*t+rise,-9-40*t*t],
        [f*77,104*g+20*(1-g)+rise,-32-41*t*t],
        [f*81,116*g+20*(1-g)+rise,-78-z-14*f],
        [f*71,102*g+23*(1-g)+rise,-128-1.4*z],
        [f*46,78*g+32*(1-g)+rise,-169-z*1.9],
        [f*13,height-8*f,rear-7]],6+wide,6+wide*2,-.055)
    }
    for(let i=0;i<15;i++){
      const f=i/14,q=1-f
      strand([[65-47*f,11-63*f,-53-64*f],
        [73-46*f,6-53*f,-67-56*f],
        [78-51*f,9-45*f,-96-38*f-(male?12:0)],
        [68-45*f,12-34*f,rear+36+q*5],
        [45-29*f,27-18*f,rear+12],[11,height,rear-9]],6,7,-.19)
    }
    if(bun){
      for(let i=0;i<28;i++){
        const a=i*Math.PI*2/28, r=34+4*rand()
        const spiral=[]
        for(let j=0;j<=9;j++){
          const t=j/9,q=a+1.55*t
          const rad=r*(.24+.99*Math.sin(Math.PI*t))
          spiral.push([rad*Math.sin(q),53+rad*Math.cos(q)*1.18,-163-92*t])
        }
        strand(spiral,8,10,.01)
      }
    }else{
      for(let i=0;i<23;i++){
        const f=i/22, a=f*3.15, s=Math.sin(a),z=Math.cos(a)
        const sway=rand()*26,len=230+rand()*82,d=male?17:0
        strand([[4,51,rear+10],[10*s,54+10*z,rear-11],
          [19*s,41+20*z,rear-36-d],[24*s,1+8*z,rear-55+24*z-d],
          [29*s+3,-72,rear-53+35*z-d],[21*s+6,-135,rear-34+29*z-d],
          [25*s,-192,rear-26+24*z-d],[17*s,-len+23,rear-9+20*z-d],
          [6*s+sway-12,-len,rear+7+11*z-d]],6+rand()*4,8,-.05)
      }
      for(let i=0;i<6;i++){
        const a=i/6*Math.PI
        strand([[0,42,rear-7],[13,50,rear-7],[12,62,rear-10-i],
          [3,70,rear-11-i],[0,66,rear-11-5*Math.cos(a)]],3.6,4,-.2)
      }
    }
    for(let j=0;j<30;j++){
      const f=j/29, a=f*1.56, s=Math.sin(a),c=Math.cos(a)
      strand([[s*62,43-28*f*f,-11-41*f*f],[s*68,53-31*f*f,-3-40*f*f],
        [s*71,71-48*f*f,-7-47*f*f],[s*81,106*c+21*(1-c),-30-40*f*f],
        [s*82,117*c+19*(1-c),-83],[s*65,102*c+26*(1-c),-140]],
        .65+rand()*1.9,.84+1.4*rand(),.04)
    }
    // A few wisps down the temple and in front of the ear.
    for(let j=0;j<(male?5:10);j++){
      const f=j/10,d=rand()*5
      strand([[45,52,-27],[58+4*f,41,-16-d],[68,13,-18-d],
        [70+3*f,male?1:-12,-32-d],[71,male?-7:-26-f*26,-37+d],[68+6*f,male?-20-rand()*7:-41-f*47,-40-d]],
      .52+1.8*rand(),1.13,.07)
    }
    return
  }

  if(!male){
    const long=style==='culturalibre_hair_01',swept=style==='bob02'
    const part=long?-23:swept?29:0
    const spread=long?86:83
    if(swept||long){
      for(let j=0;j<18;j++){
        const t=j/17,z=-9-t*97
        strand([[part*side-6,68,z-7],[part*side-2,82+25*t,z],
          [part*side+15,83+27*t,z+5],[43+part*side*.34,66+30*t,z+4],
          [68,43+26*t,z-4],[75,16,z-16]],10,10,-.19)
      }
      for(let j=0;j<11;j++){
        const t=j/10
        strand([[part*side-8,63,-18],[part*side-3,73,-3],
          [part*side+11,76,9-6*t],[31+part*side*.63,65+t*9,14-7*t],
          [53+part*side*.31,44,10-t*16],[66,7,3-26*t]],6,8,-.22)
      }
    }
    // Graduated layers at the back; leave a little length at the temples.
    for(let i=0;i<26;i++){
      const a=i/25*1.56,f=Math.sin(a),q=Math.cos(a)
      const x=spread*f, rise=rand()*8,rear=-90-q*(long?109:101)
      const end=long?332+rand()*73:swept?95+rand()*26:102+41*f+rand()*21
      const line=[[part*side,96,-70],[part*side*.77+x*.34,112+rise,-90-23*q],
        [x*.83+part*side*.25,91+rise,-91-65*q],
        [x*1.05,51+rise,rear+4],[x*1.127,-5,rear-3]]
      if(long){
        line.push([x*1.12,-70,rear-10],[x*1.2,-135,rear-45+20*q],
          [x*1.29,-215,-225+23*f],[x*1.04,-302,-227+42*f],
          [x*1.1,-end,-189+32*f])
      }else{
        line.push([x*1.105,-47,rear+3],[x,-end+19,rear+14],
          [x*.91,-end,rear+21])
      }
      strand(line,11+rand()*2,12)
    }
    for(let i=0;i<16;i++){
      const f=i/15,z=-94+f*91,w=rand()*9
      const line=[[part*side-5,83,-80],[part*side+18,113-18*f+w,-81+52*f],
        [54+part*side*.34,93-15*f+w,z-3],[80+f,54+w,z-7],
        [93-20*f,1,z-16],[95-24*f,-56,z-10]]
      if(long){
        const len=320+rand()*74
        line.push([81+15*f,-124,z-8],[99+27*f,-186,z+38],
          [93+35*f,-255,z+72],[83+44*f,-311,z+76],
          [92+23*f,-len,z+82])
      }else{
        const end=swept?96+17*f+rand()*14:119+46*f+rand()*22
        line.push([91-18*f,-end+20,z+4],[81-25*f,-end,z+14])
      }
      strand(line,8+rand()*5,8+rand()*4)
    }
    if(long){
      for(let j=0;j<14;j++){
        const t=j/13,r=rand()*8
        strand([[part*side-4,64,-15],[part*side+14,78+r,9],
          [39+part*side*.53,73+r,14-15*t],[61+12*t,41,12-16*t],
          [65+21*t,-21,-4-14*t],[70+26*t,-83,1-20*t],
          [92+24*t,-148,17-9*t],[106+18*t,-210,25],
          [78+35*t,-261,62],[71+42*t,-303-r,72],
          [77+45*t,-333-rand()*60,66]],6+2*rand(),8,.08)
      }
    }else if(swept&&side<0){
      for(let i=0;i<35;i++){
        const f=i/34,r=rand()*7
        signed([[35,86,-50],[25,99+r,-15],
          [8-42*f,89+f*11,6-9*f],[-5-56*f,53+r+23*f,22-18*f],
          [-31-57*f,14+23*f,23-47*f],[-55-38*f,-14+18*f,15-51*f],
          [-62-29*f,-45,2-37*f],[-67-20*f,-62-rand()*41,-3-19*f]],4+4*rand(),6,.12)
      }
    }else if(!swept){
      for(let j=0;j<27;j++){
        const f=j/26,r=rand()*6
        const x=64*f
        strand([[4,109,-84],[x*.35,116,-52],[x*.72,99,-11-16*f],
          [x*.9,75+r,16-29*f*f],[x,45+r,19-22*f*f],
          [x*.93,22+4*f-r+3*Math.cos(6*f),18-23*f*f]],5,6,.09)
      }
    }
    return
  }

  // Short men's styles share the tapered neckline. Vary direction and
  // length from the hairline to the crown for each cut.
  const sidePart=style==='short03', crop=style==='short02', quiff=style==='culturalibre_hair_02'
  for(let i=0;i<20;i++){
    const a=i/19*1.54,f=Math.sin(a),g=Math.cos(a)
    const x=78*f,back=-100-109*g,r=rand()*5
    strand([[0,104,-97],[x*.45,115+r,-106-29*g],
      [x*.84,85+r,-108-76*g],[x*1.04,41+r,back],
      [x*1.04,1+22*f*f,back+2],[x*.89,-39+48*f*f,back+10-21*f],
      [x*.62,-79+76*f*f-r,back+32-56*f]],9,10,-.07)
  }
  for(let j=0;j<28;j++){
    const f=j/27,r=rand()*5
    strand([[48,66,-36-59*f],[65,66+r-11*f,-29-63*f],
      [77,57+r-14*f,-37-88*f],[83,39+r-20*f,-48-96*f],
      [81-15*f,23-27*f,-71-91*f],[76-21*f,7-31*f,-89-81*f],
      [69-32*f,1-44*f,-117-54*f]],8,9,-.08)
  }
  for(let j=0;j<13;j++){
    const f=j/12,h=rand()*6
    strand([[32,102,-58-69*f],[60,99+h-8*f,-42-83*f],
      [77,77+h-8*f,-55-85*f],[85-14*f,47+h,-70-89*f],
      [81-18*f,29,-91-80*f],[74-21*f,12-17*f,-108-66*f],
      [57-18*f,3-44*f,-133-45*f]],8,9,-.09)
  }
  // The side panels cross the crown guides. Let them grow towards the
  // shelf above the ear and layer diagonally into the nape.
  for(let i=0;i<18;i++){
    const f=i/17,r=rand()*5
    strand([[28,82,-39-89*f],[46,108+r,-42-88*f],[67,91+r,-32-94*f],
      [79,65+r,-35-103*f],[84-9*f,43+r,-43-108*f],
      [80-19*f,28-11*f,-76-106*f],[68-26*f,16-21*f,-112-78*f],
      [62-29*f,5-34*f,-146-49*f]],7+rand()*3,9,.03)
  }
  for(let j=0;j<18;j++){
    const f=j/17
    strand([[59,48,-29-59*f],[74,44+f*22,-33-74*f],[80,37+10*f,-42-82*f],
      [80,26-3*f,-56-93*f],[79-14*f,13-f*21,-71-92*f],
      [68-11*f,8-f*37,-102-72*f]],6.8,6,-.1)
  }
  if(sidePart){
    for(let j=0;j<17;j++){
      const f=j/16, x=65*f
      strand([[29,81,-21],[x*.43,112-11*f,-36],[x*.86,121-24*f,-84],
        [x,114-33*f,-122],[x*.84,86-29*f,-168+6*f],
        [x*.73,34,-196+5*f]],10,11,-.19)
    }
  }else if(!crop){
    for(let j=0;j<28;j++){
      const f=j/27,x=67*f,r=rand()*8, z=quiff?7:-4
      strand([[x*.77,43-28*f*f,-20-26*f*f],[x*.89,55-33*f*f,z-9-26*f*f],
        [x*.95,80+r-31*f*f,z-4-39*f*f],
        [x*.87+side*(quiff?12:-8),115+r-43*f*f,z-26-41*f*f],
        [x*.95,124+r-39*f*f,-75-21*f*f],[x,101+r-27*f*f,-141],
        [x*.7,62,-188+14*f*f]],3+rand()*4,6)
    }
  }
  if(sidePart&&side<0){
    for(let j=0;j<34;j++){
      const f=j/33,r=rand()*7
      signed([[43,61,-39],[36,90+r,-28],[13-44*f,83+34*f,12-31*f],
        [-9-63*f,54+41*f,26-38*f],[-31-55*f,29+39*f,28-53*f],
        [-55-30*f,14+22*f,13-49*f],[-70-10*f,2+23*f-r,-14-54*f]],
        6+2*rand(),9,.045)
    }
    return
  }
  for(let j=0;j<26;j++){
    const f=j/25,x=f*72,h=rand()*7-33*f*f
    if(crop){
      const shift=rand()*20-12
      strand([[x*.42,109,-124],[x*.72,126+h,-85],
        [x*.94+5,116+h,-31],[x*1.04,86+h,5-36*f*f],
        [x+shift,63+rand()*16-37*f*f,24-48*f*f],
        [x+shift*.82-4,23+rand()*27-15*f*f,17-33*f*f]],7+rand()*4,9)
    }else if(sidePart){
      strand([[25,72,-51],[42,97+h,-20-48*f],[63,81+h,-12-51*f],
        [76,45,-19-46*f],[77,19,-31-61*f],[72,1,-53-67*f]],7,8)
    }else{
      const z=quiff?12:-6,tilt=quiff?side*22:side*-5
      strand([[x*.78,44-25*f*f,-26-32*f*f],[x*.92,65+h,z-4-33*f*f],
        [x*.89+tilt*.54,102+h,z-12-38*f*f],[x*.84+tilt*.67,119+h,z-48-32*f*f],
        [x+tilt*.43,118+h,-98-21*f*f],[x*.86,92+h,-161+8*f*f],
        [x*.7,51+h,-204+36*f*f],[x*.61,18-34*f,-205+29*f*f]],7+rand()*3,10)
    }
  }
}
