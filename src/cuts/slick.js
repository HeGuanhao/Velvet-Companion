import {bell,hairline,mirror,sideburn} from '../grooms.js'

// The front roll, side wave and crown are one continuous section. The
// lower lanes bow down above the ear before turning into the occiput.
// u runs from the centre of the forehead to the corner, in either half.
function sweep(s,u,h,phase){
  const a=Math.sin(1.45*u),b=1-Math.cos(1.54*u)
  const x=62*u,y=55+6*bell((u-.55)/.29)-13*u**4,z=.41-26*u*u-7*u**5
  const swing=s*19*(1-u*u),wave=Math.sin(phase),rise=Math.cos(phase)
  const top=h*(1-.76*a),edge=h*a*.66-6*b**4
  const flat=bell(u/.26)*6.3
  return mirror([
    [x*.95,y-6,z-10],
    [x,y+2+wave*2.1,z-2],
    [x*1.046-swing*.22,y+13+.42*top+3.4*rise,z+5+top*.42+2.1*wave],
    [66*a-swing*.62+2.7*rise,90-34*b+top*.62+wave*5,z+13-10*a+top],
    [74*a-swing+edge+2.3*wave,111-49*b+top*.8+wave*3-flat*.49,-9-32*a+top*.5],
    [81*a-swing+edge,119-64*b+top+4*wave-flat,-37-25*a+wave*5],
    [82*a-.55*swing+edge,120-80*b+top+5*rise-flat,-75-24*a+rise*7],
    [81*a+edge,120-99*b+top+7*rise-flat*.63,-112-20*a+wave*7],
    [74*a+edge,109-88*b+top+6*wave,-152-10*a+rise*6],
    [56*a+edge,92-78*b+top,-184+7*a-h*.31+wave*4],
    [39*a+edge*.75,62-69*b,-203+14*a-h*.5],
    [22*a,18-51*b,-210+8*a-h*.34]
  ],s)
}

function waves(c,s){
  const {rand,jitter:j,bunch,stray,lock}=c
  // Break up the hairline with short roots and reserve a darker layer
  // beneath the visible waves, so a turn never opens a channel to skin.
  for(let i=0;i<62;i++){
    const u=(i+rand()-.48)/62
    const p=sweep(s,u,-4+j(1.1),u*6+s)
    p[0][1]+=j(2.4)
    p[1][1]+=j(1.5)
    lock(p,2.58+j(.5),-.136,'lining')
    lock(p.map(([x,y,z])=>[x+j(1),y+j(1.63),z+j(1.25)]),1.86,-.07,'silk')
  }
  // Offset adjacent crests and vary their width. Keep each crest
  // internally coherent, with wisps running tangent to the upper edge.
  const bounds=[0,.156,.256,.414,.57,.69,.823,.9,.97,1.045]
  for(let k=1;k<bounds.length;k++){
    const lo=bounds[k-1],span=bounds[k]-lo
    const h=7.8+j(2.6),phase=.64*s+k*1.43+j(.48)
    const n=Math.round(76*span)
    for(let i=0;i<n;i++){
      const t=(i+rand())/n
      const u=lo+span*t
      const crest=Math.sin(Math.PI*t)
      const p=sweep(s,u,h*crest+j(1.13),phase+t*.62)
      p[0][1]+=j(4.1)
      p[1][1]+=j(2.9)
      bunch(p,1.56+j(.42),4,.06+.19*crest,.65,'temple')
      if(i%2===0)stray(p,1.8+rand()*3.6)
      if(i%3===1){
        const q=sweep(s,u,h*crest+4.1+j(1.2),phase+t*.62+.21)
        lock(q,1.21+j(.42),.39,'fringe')
        stray(q,4+j(2))
      }
    }
  }
}

// Separate broad outer bends overlap the returning ends of the top.
function folds(c,s){
  const {jitter:j,rand,lock,bunch,stray}=c
  for(let i=0;i<55;i++){
    const u=(i+rand())/55,k=1-u
    const z=j(3.2),f=Math.sin(u*14+s)*3
    const path=mirror([[55-26*u,49+28*u,-28],[69-22*u,56+34*u,-39+z],
      [80-19*u,62+44*u+f,-63+z],[84-17*u,47+58*u+f,-92+z],
      [81-13*u,31+64*u+f,-120+z],
      [76-12*u,36+47*u+f,-147+z],
      [66-11*u,30+44*u+f,-171+z],
      [51-17*u,21+26*u+f,-191+7*k],
      [34-13*u,-5+37*u,-199+z],
      [19-12*u,-23+18*u,-191+z]],s)
    bunch(path,2.13+j(.65),3,.014+.036*f,.67,'ribbon')
    if(i%3===0)stray(path,2.6+j(1.37))
  }
  for(let i=0;i<26;i++){
    const u=(i+rand())/26
    const p=mirror([[51,40+20*u,-29],[65,48+26*u,-33],
      [75,50+25*u,-46],[80+j(1),49+23*u,-68],
      [83,27+28*u,-98-j(4)],[81,22+30*u,-117],
      [75,22+29*u,-148],[64,21+17*u,-175]],s)
    lock(p,1.1+j(.36),.19,'ribbon')
    if(i%2===0)stray(p,3.44+j(1.1))
  }
}

// Short upright grain beneath the folded-back side. Fine fibres at the
// bottom let the temple show through, then merge into a dark upper row.
function fade(c,cut,s){
  const {jitter:j,rand,lock}=c
  for(let i=0;i<147;i++){
    const u=(i+rand())/147
    const z=-26-122*u
    const x=73.5+3.37*Math.sin(u*3.37)-11*bell(u/.214)
    const y=6+30*bell(u/.21)-18*bell((u-.416)/.11)-12*u**6
    const p=mirror([[x-4,y-2,z],[x,y+2+j(2.1),z-1],
      [x+1,27+16*(1-u)**4,z-4],[x+.4,46+5*(1-u),z-12],
      [x-3,59+j(4),z-25]],s)
    lock(p,.53+rand()*.4,.38,'baby')
    lock(p.map(([x,y,z])=>[x-j(1.36),y+j(4),z+j(1.9)]),.6,.19,'baby')
  }
  for(let i=0;i<43;i++){
    const u=(i+rand())/43
    // Grade the bottom of the swept layer into the narrow sideburn.
    // Let the last few locks turn down beside the lighter undercut.
    const ease=bell(u/.27)
    const z=-25-30*(1-u)-9.5*ease-2.1*bell((u-.48)/.22)
    const p=mirror([[58+7*(1-u),16+27*u-16*ease,z-3],[65+6*(1-u),18+32*u-16*ease+1.7*bell((u-.48)/.28),z],
      [74-3*u,26+32*u-8*ease,z-11],[73,31+28*u,-70-7*ease],
      [73+u,24+21*u,-97],[71,12+28*u,-125],[68,-9+28*u,-161]],s)
    lock(p,1.83+j(.49),-.127,'lining')
    lock(p.map(([x,y,z])=>[x+j(1.2),y+j(2),z+j(1.93)]),1.56+j(.44),-.076,'silk')
  }
  // Densely packed individual clippings let skin show through between
  // the short hairs, without isolated long teeth below the fold.
  for(let i=0;i<304;i++){
    const f=(i+rand())/304
    const z=-38-76*f
    const x=74.9+1.71*Math.sin(f*3)-7*bell(f/.241)+j(.55)
    const corner=bell(f/.181)
    const y=3.5+32*corner-19*bell((f-.473)/.203)+j(2.31)
    const p=mirror([[x-3,41+12*corner+j(5),z-1],[x+.5,30+16*corner+j(3),z+1],
      [x,18+24*corner+j(2),z+.7],[x-.12,8+y*.54+11*corner,z-.5],
      [x-1.5,y-4,z-1.2+j(.46)]],s)
    lock(p,.38+rand()*.23,.24,i%6||f<.17?'baby':'fringe')
    if(f>.29&&f<.61)c.guides.at(-1).anchor=s>0?2:1
  }
  const first=c.guides.length
  sideburn(c,s,true,cut.temple,-.5)
  for(const g of c.guides.slice(first)){
    g.radius*=.51
    if(c.rand()>.46)g.finish='baby'
    else g.finish='fringe'
    g.tone+=.17
    for(const p of g.points)if(p.y<-17)p.y+=(-p.y-17)*.41
  }
}

function fadeSlickRim(rim,main){
  // Round only the high islands of the wave. The spaces between them
  // keep the texture where it crosses the crown and passes the ear.
  for(const {points,finish} of main)for(const p of points){
    if(p.y<0)continue
    const x=Math.abs(p.x)
    if(p.y>72){
      const high=119.5-.0054*(p.x+3)**2-3*bell((p.z+63)/23)+1.72*bell((p.z+120)/25)
        +(finish==='loose'?3.6:0)
      const d=p.y-high
      p.y-=.314*(d+Math.sqrt(d*d+4))
    }
    if(p.z<-153){
      // Bring the tips beneath the outer roll where they meet the nape.
      const side=Math.min(1,(-p.z-153)/35)
      p.z+=side*(6.1*bell((p.y-46)/21)-4.6*bell((p.y-79)/17))
    }
    if(x>64&&p.z>-151&&p.z<-21){
      const over=bell((p.z+91)/32)*bell((p.y-21)/16)
      const broad=bell((p.z+103)/38)*bell((p.y-56)/20)
      const t=Math.min(1,(x-64)/12)
      const fall=bell((p.z+100)/44)*bell((p.y-33)/27)
      const d=x-80
      p.x+=Math.sign(p.x)*t*(3.8*over-1.5*broad-.392*fall*(d+Math.sqrt(d*d+9)))
    }
  }
  for(const g of rim){
    const z=g.points.at(-1).z
    const w=bell((z+88)/39)
    g.radius*=1-.681*w
    g.tone+=.23*w
    if(w>.84&&Math.cos(g.anchor*157)>.65)g.finish='baby'
    else if(w>.41)g.finish='fringe'
  }
}

function roots(c,s){
  const {lock,rand,jitter:j}=c
  for(let i=0;i<121;i++){
    const u=(i+rand())/121
    const x=64*u,y=55+6*bell((u-.55)/.29)-16*u**4,z=.41-25*u*u-8*u**5
    const p=mirror([[x-2,y+31,z-10],[x-4,y+23,z+4],
      [x-2,y+14,z+5.2],[x,y+6,z+3.4],[x+1.8,y+.4+j(3),z+2.3],
      [x+1+j(1.3),y-3+j(2.4),z]],s)
    lock(p,.46+rand()*.31,.12,'fringe')
  }
}

export function slick(c,cut,s){
  waves(c,s)
  folds(c,s)
  fade(c,cut,s)
  const first=c.guides.length
  hairline(c,s,true,cut)
  for(const {points} of c.guides.slice(first))for(const p of points){
    if(Math.abs(p.x)>53){
      const t=Math.min(1,(Math.abs(p.x)-53)/13)
      p.z+=.91*t
      p.y+=1.45*t
    }
  }
  roots(c,s)
  if(s>0){
    // The existing undercoat supports both sides. Suppress any high
    // guides as a continuous layer once both halves have been combed.
    for(const g of c.guides){
      if(g.points[0].z>-75)continue
      for(const p of g.points){
        const k=Math.max(0,Math.min(1,(p.y-23)/58))
        p.x*=1-.075*k
        p.y-=k*11.6
        p.z+=k*3.8
      }
    }
    // Small bends catch the light along the near edges of the side waves.
    for(const side of [-1,1])for(let i=0;i<11;i++){
      const u=i/10,h=22*u+2*Math.sin(u*16)
      const t=Math.sin(u*9+side)
      const p=mirror([[42,57+h,-25],[62,66+h,-35],[78,70+h,-52],
        [85-6*u,66+h,-71],[88-7*u,47+h,-97+t*3],
        [86-6*u,35+h,-124+t*5],[79-5*u,44+h,-147],
        [68-4*u,43+h,-167],[55-8*u,29+h,-184],[47-10*u,21+h,-181]],side)
      c.bunch(p,1.16+c.jitter(.21),3,.26+.122*t,.95,'fringe')
      c.stray(p,3+c.jitter(1.2))
    }
    // A stray lock falls back out of the roll, parallel to the forehead.
    for(let f=0;f<2;f++){
      c.lock([[-2,88,-19],[3,90,4],[11+f,82,13+f],
        [17+f,62,13+f],[22+f,39-4*f,11+f],[16+f,16+6*f,10],
        [9+f,2+5*f,10]],.157+c.rand()*.045,.15,'fringe')
    }
    // A fine crest rises just above each larger wave. A few broken
    // tips along the face and sides keep the dark silhouette porous.
    for(const side of [-1,1])for(let i=0;i<26;i++){
      const u=(i+c.rand())/26
      const phase=Math.sin(12*u+.4*side)
      const p=sweep(side,u,6+2.5*phase,.4+u*12)
      for(let k=3;k<p.length-1;k++){
        p[k][0]+=side*u*(3+phase)
        p[k][1]+=(1-u)*5.8+3.8*Math.sin(k*1.63+u*9)
        p[k][2]+=3.3*Math.cos(k*1.08+u*8)
      }
      c.lock(p,.38+c.rand()*.42,.33,'loose')
      c.stray(p,3+c.jitter(1.63))
      if(i%3===2)c.lock(p,.31,.35,'fringe')
    }
  }
}
slick.rim=fadeSlickRim
