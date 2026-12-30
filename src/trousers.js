import {MathUtils} from 'three'

const {smoothstep:s,lerp,clamp}=MathUtils
const exp=t=>Math.exp(-t*t)
const line=(d,w)=>exp(d/w)-.58*exp((d+w*1.48)/(w*.91))

// Stitches travel in leg-space and mip out with distance. Structural
// seams stay visible even when the thread itself is below a screen pixel.
export function trouserSeams(cut){
  const plan=legCut(cut)
  if(!plan)return ''
  const denim=cut.yarn==='denim'
  return `{
    float side=frameCloth.y;
    float rise=original.y-${cut.gender?'1.009':'.916'};
    float front=smoothstep(.027,.085,frameCloth.z);
    float show=smoothstep(.019,.052,side)*(1.-smoothstep(-.057,-.029,rise));
    float depth=frameCloth.z-.005;
    float ridge=show*ridgeAt(depth,.0024);
    float piping=show*ridgeAt(abs(depth)-.0043,.0022);
    float thread=show*rowOfStitching(abs(depth)-.0041,original.y*156.,.00082);
    vec3 topThread=${denim?'dye_stitch':'fabricTint*1.42+vec3(.021)'};
    diffuseColor.rgb*=1.-.43*ridge+.12*piping;
    diffuseColor.rgb=mix(diffuseColor.rgb,topThread,thread*${denim?'.52':'.44'});
    clothHeight+=.00134*piping+.00085*thread-.00196*ridge;
    // Folded hem and the vertical line pressed into suit trousers.
    float hem=ridgeAt(frameCloth.w-.102,.005);
    float hemstitch=rowOfStitching((frameCloth.w-.115)*.42,
      atan(frameCloth.z,frameCloth.y)*16.,.00075);
    // The pressed ridge catches light to one side. Release at the knee
    // under flexion, where an uninterrupted bright rule looks painted on.
    float press=smoothstep(.07,.17,frameCloth.w)*(1.-smoothstep(-.208,-.086,rise))
      *${plan.crease?'.93':'0.'};
    float relaxed=1.-.62*compression.z*ridgeAt(frameCloth.x-.01,.092);
    float facing=ridgeAt(side,.0058)*front*press*relaxed;
    float returnFold=(ridgeAt(side-.009,.005)+ridgeAt(side+.009,.005))*front*press*relaxed;
    diffuseColor.rgb*=1.-.23*hem+.14*hemstitch+.194*facing-.081*returnFold;
    clothHeight+=.00091*hemstitch-.00134*hem+.00164*facing-.00061*returnFold;
  }`
}

// Horizontal half measures at hem / calf / knee / thigh in millimetres.
// Choose one pattern per silhouette, independent of colour and material.
// 'break' controls the amount of spare length resting on the instep.
const cuts={
  deepPleat:{width:[93,89,92,105],depth:[84,84,88,107],break:7.5,fade:.95,crease:3.7},
  skater:{width:[82,83,87,103],depth:[76,78,84,102],break:8,fade:.9,crease:0},
  ranger:{width:[75,82,90,101],depth:[73,77,86,101],break:8.9,fade:.93,crease:0},
  pencil:{width:[57,63,71,91],depth:[63,68,77,97],break:3,fade:.91,crease:4.8},
  highblue:{width:[70,69,74,87],depth:[68,70,75,96],break:4,fade:.85,crease:0},
  puddle:{width:[93,86,85,97],depth:[84,81,81,99],break:8.2,fade:.95,crease:0},
  iceblue:{width:[78,72,72,87],depth:[73,71,73,94],break:4.8,fade:.92,crease:0},
  straight:{width:[68,71,75,90],depth:[70,73,76,99],break:5,fade:.85,crease:0},
  pressed:{width:[51,58,65,88],depth:[59,64,73,95],break:2.1,fade:.89,crease:5.3},
  dress:{width:[56,61,68,87],depth:[61,65,74,94],break:2,fade:.85,crease:3.8},
  flare:{width:[82,66,62,81],depth:[77,60,65,93],break:4,fade:.88,crease:2.1},
  parallel:{width:[79,77,82,97],depth:[71,71,78,96],break:5.1,fade:.91,crease:4.1},
  loose:{width:[76,75,81,96],depth:[70,73,79,97],break:7.5,fade:.77,crease:0},
  gathered:{width:[57,69,77,85],depth:[62,68,74,94],break:6,fade:.86,crease:0,cuff:1},
  utility:{width:[54,67,75,89],depth:[59,68,75,95],break:7.6,fade:.88,crease:0,cuff:1},
  bermuda:{width:[80,83,94,100],depth:[82,84,87,105],break:0,fade:.94,crease:5.8},
  track:{width:[48,62,72,91],depth:[54,67,74,97],break:5.4,fade:.95,crease:1.4,cuff:1},
  fitted:{width:[48,51,55,78],depth:[52,54,60,88],break:.6,fade:.31,crease:0}
}
export const legCut=cut=>cuts[cut.leg]||cuts[({wide:'parallel',trousers:'pressed',jeans:'straight',stretch:'fitted'})[cut.cut]]
const profile=(row,h)=>{
  const [hem,calf,knee,thigh]=row
  if(h<.045)return lerp(hem,calf,s(h,-.379,-.174))
    +(knee-calf)*s(h,-.17,.045)
  return lerp(knee,thigh,s(h,.024,.242))
}

// Grade the actual shell, not the body. Morph from the imported waist to
// the desired lengthwise fall. Front and rear are different patterns.
// Leave the inseam narrow where the thighs meet and preserve ankle weights.
export function cutLeg(a,leg,vec,off,f,h,along,cut,frame,i){
  const side=vec.x>0?1:-1
  const mass=clamp(a.config.build||0,-1,1)
  const scale=a.male?1:.91
  const sY=f.length/.438
  const k=along/sY
  const ankle=(along+f.length)/sY
  const dx=off.x*side,dz=off.z
  const norm=Math.max(.009,Math.hypot(dx,dz))
  const lateral=dx/norm,depth=dz/norm
  const pos=(h+.223)/.159
  const blend=leg.fade*(1-s(pos,-.13,.8))
  const loose=leg.width[1]*.001
  const comfort=scale*(1+.087*mass)
  let width=.001*profile(leg.width,k)*comfort
  const cuff=leg.cuff||0
  const elastic=cuff*(1-s(ankle,.045,.116))
  const ankleRing=cuff*exp((ankle-.05)/.014)
  const gathering=.0036*ankleRing+.008*cuff*exp((ankle-.103)/.054)
  width+=gathering
  // At the seat the available space depends on both the stance and
  // the other leg. Most of the ease therefore falls on the outside.
  const inside=(1-s(lateral,-.82,-.12))*(.67+.33*s(k,-.19,.14))
  const top=1-s(h,-.179,-.088)
  const depthSize=.001*profile(leg.depth,k)*comfort+gathering
  const widthX=width*(1-.105*inside)
  const pressed=leg.crease
  const crease=pressed*.001*(exp(lateral/.146)-.31*exp(lateral/.38))*s(ankle,.031,.115)*top
  const zShift=(.008+.005*cuff)*exp((k+.226)/.165)
  const instep=s(depth,-.48,.57)
  const stack=(line(ankle-.083+.029*lateral+.014*side,.024)
    +.61*line(ankle-.147-.033*lateral,.016))*instep
    +.41*line(ankle-.118+.028*lateral,.026)*(1-instep)
  const calfCut=exp((k+.206)/.199)
  const centrePull=(a.male?.003:.001)*calfCut
  const seam=exp((depth-.016)/.132)*.0023
  let ring=(crease+stack*leg.break*.001+seam-.0022*elastic)*blend
  if(cut.aboveKnee){
    // Press both returns into the continuous front panel. The ridges
    // dissipate before the open edge, with a small valley beside each.
    const grain=.0085*line(dx+.017+.044*(h+.14),.013)+.006*line(dx-.016+.081*(h+.14),.012)
    ring+=grain*s(depth,.62,.91)*s(h,-.335,-.184)*(1-s(h,-.067,-.018))
    const edge=vec.y-f.pivot.y-cut.aboveKnee*.001
    ring+=.0023*exp(edge/.014)-.0018*exp((edge-.023)/.009)
  }else if(cut.leg==='track'){
    const outside=s(lateral,.45,.91)
    const pipe=dz-.012-.029*s(k,-.30,.22)+.034*exp((k-.081)/.143)
    ring+=.0022*outside*exp(pipe/.011)
    ring-=elastic*(.0028+.002*exp((ankle-.043)/.01))
  }
  const x=lerp(dx,lateral*widthX,blend)+ring*lateral-centrePull*blend
  const z=lerp(dz,depth*depthSize-zShift,blend)+ring*depth
  // Protect the shared centre seam. A point at exactly x=0 belongs to
  // the same leg as in the limb frame and has no lateral displacement.
  vec.x+=side*(x-dx)*s(Math.abs(vec.x),0,.015)
  vec.z+=z-dz
  if(a.male){
    // A shallow, paired seat dart releases the back panel over the hip.
    // Taper underneath, then allow the grain to hang to the shoe. Keep
    // the waistband, fly and the two joined crotch edges in place.
    const seat=exp((h+.128)/.109)*(1-s(h,-.078,-.024))
    const rear=1-s(vec.z,-.073,.024)
    const ax=Math.abs(vec.x)
    const centre=exp((ax-.094)/.101)
    const release=.025+.006*mass+(cut.cut==='jeans'?.004:0)
    const dart=exp((h+.222+.22*(ax-.09))/.035)*exp((ax-.092)/.081)
    vec.z+=rear*(.0056*dart-release*seat*(.43+.57*centre))
    const upperThigh=exp((h+.262)/.18)*s(ax,.049,.201)
    const sideCap=seat*s(ax,.131,.202)
    const inseam=exp((h+.221)/.126)*(1-s(ax,.024,.108))*s(ax,.011,.038)
    vec.x+=side*(.0083*sideCap-.0103*upperThigh-.008*inseam)
    if(cut.aboveKnee){
      // Allow the seat to hang between the thighs and let the silhouette
      // fall from the hip without tracing the tops of the quadriceps.
      const drop=exp(ax/.097)*exp((h+.154)/.152)*(1-s(h,-.082,.005))
      vec.y-=.032*drop
      vec.z+=s(vec.z,.005,.097)*(.012*drop+.005*exp((h+.21)/.13))
      vec.x+=side*.0082*exp((h+.31)/.164)*s(ax,.104,.175)
    }
  }
  // Slightly lengthen loose cuts over the shoe, retaining a clear sole.
  const foot=1-s(ankle,.026,.153)
  const slack=Math.min(.014,Math.max(0,loose-.066)*.62)
  // Break over the tongue on relaxed and long cuts. Keep the raised
  // toe clear as the heel lifts, so the rear carries most of the length.
  const extra=cut.edition?lerp(.004,.018,s(loose,.068,.084))*(1-.43*instep):0
  vec.y+=foot*(.010*instep-slack-extra)+.0026*Math.sin(5.4*lateral+.55*side)*foot
  // Store coordinates relative to the neutral leg, so a side stripe
  // follows a curved outseam all the way through a seated pose.
  frame.setXYZW(i,along,x,z+zShift*blend,clamp((along+f.length)/f.length,0,1))
}

// Millimetre-high geometric creases with finite support. Driven by strain
// at crotch, pocket, knee pit and instep. The material supplies finer grain.
export function foldLeg(a,vec,frame,i,cut){
  const [x,y,z]=[vec.x,vec.y,vec.z]
  const side=x>0?1:-1,axis=frame.getY(i),depth=frame.getZ(i)
  const theta=Math.atan2(axis,depth)
  const k=frame.getX(i)
  const h=y-a.rest.Hips.point.y
  const pressure=cut.fold
  const front=s(depth,-.019,.054),back=1-s(depth,-.048,.011)
  const loose=cut.yarn==='denim'?1:cut.yarn==='cotton'?1.15:.64
  const fold=(.0055*line(h+.121+.46*axis-.25*z,.025)
    +.0037*line(h+.169+.26*axis+.018*side,.018))
    *exp((axis+.038)/.074)*front
  const pocket=.0043*line(h+.124-.63*axis,.023)*exp((axis-.041)/.054)*front
  const knee=.0043*line(k-.019+axis*.47,.027)*back
    +.0035*line(k+.04-.17*axis-.022*side,.021)*back
    +.0033*line(k-.041+.57*axis+.015*side,.026)*front*exp((axis-side*.038)/.066)
  const d=(fold+pocket+knee)*pressure*loose*(1-s(h,-.09,-.037))
  vec.x+=side*Math.sin(theta)*d*s(Math.abs(x),0,.025)
  vec.z+=Math.cos(theta)*d
}
