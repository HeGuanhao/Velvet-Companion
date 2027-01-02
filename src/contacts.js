import {MathUtils,Matrix4,Quaternion,Vector3} from 'three'
import {wornUpper} from './shirts.js'
import {Surface} from './surface.js'
import {lowerCut} from './garments.js'
const v=(...args)=>new Vector3(...args)
const {clamp}=MathUtils

// Resolve a two-bone chain in avatar space. The pole determines elbow/knee direction.
export function aim(a,joint,child,direction){
  const b=a.bones[joint], target=a.bones[child].position.clone().applyQuaternion(b.quaternion).normalize()
  const parentWorld=b.parent.getWorldQuaternion(new Quaternion())
  const local=direction.clone().applyQuaternion(a.root.getWorldQuaternion(new Quaternion())).applyQuaternion(parentWorld.invert()).normalize()
  b.quaternion.premultiply(new Quaternion().setFromUnitVectors(target,local))
}
export function reach(a,side,goal,pole){
  const upper=side+'Arm',lower=side+'ForeArm',hand=side+'Hand'
  const start=a.root.worldToLocal(a.bones[upper].getWorldPosition(new Vector3()))
  const forward=goal.clone().sub(start)
  const len1=a.bones[lower].position.length(), len2=a.bones[hand].position.length()
  const d=Math.min(forward.length(),len1+len2-.001)
  forward.normalize()
  pole.addScaledVector(forward,-pole.dot(forward)).normalize()
  const along=(d*d+len1*len1-len2*len2)/(2*d)
  const toElbow=forward.clone().multiplyScalar(along).addScaledVector(pole,Math.sqrt(Math.max(0,len1*len1-along*along)))
  aim(a,upper,lower,toElbow)
  aim(a,lower,hand,forward.multiplyScalar(d).sub(toElbow))
}

const point=(a,name)=>a.root.worldToLocal(a.bones[name].getWorldPosition(v()))
const direction=(a,from,to)=>a.rest[to].point.clone().sub(a.rest[from].point).normalize()

// Express a model-space orientation under an arbitrary rotated parent.
function rotate(a,key,delta){
  const b=a.bones[key]
  b.quaternion.copy(b.parent.getWorldQuaternion(new Quaternion()).invert()
    .multiply(a.root.getWorldQuaternion(new Quaternion()))
    .multiply(delta).multiply(a.rest[key].w))
}
function basis(forward,side){
  const normal=v().crossVectors(forward,side).normalize()
  return new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(forward,
    v().crossVectors(normal,forward).normalize(),normal))
}
function handFrame(a,key,axis,normal){
  const left=key==='LeftHand'
  const toward=direction(a,key,key+'Middle1')
  const across=direction(a,key+'Pinky1',key+'Index1')
  const tangent=v().crossVectors(axis,normal).normalize().multiplyScalar(left?1:-1)
  return {across:tangent,rotation:basis(axis,tangent).multiply(basis(toward,across).invert())}
}

// A lifted hand passes through a forward pointing, thumb-up position.
// Directly slerping a hanging palm into an upright one changes branches
// close to 180 degrees and can invert the fingers in just one frame.
export function neutralReach(a,side){
  const key=side+'Hand',k=side==='Left'?1:-1
  const axis=v(-.079*k,.163,.984).normalize()
  const {rotation}=handFrame(a,key,axis,v(k,.075,.109))
  return a.root.getWorldQuaternion(new Quaternion()).multiply(rotation).multiply(a.rest[key].w)
}

// Articulate the hand in a palm-local frame. Each phalanx has its own
// cumulative bend so a closed finger curves into the hand instead of
// spinning all three bones around the wrist.
export function poseHand(a,side,axis,palm,form='wave',flex=0){
  const key=side+'Hand',n=palm.clone().negate()
  axis.normalize()
  n.addScaledVector(axis,-n.dot(axis)).normalize()
  const {rotation,across}=handFrame(a,key,axis,n)
  rotate(a,key,rotation)
  const fingers=['Index','Middle','Ring','Pinky']
  const set=(finger,j,dir,bend)=>{
    const digit=key+finger,joint=digit+j
    const original=j===3?direction(a,digit+2,joint):direction(a,joint,digit+(j+1))
    const q=new Quaternion().setFromUnitVectors(original.applyQuaternion(rotation),dir.normalize()).multiply(rotation)
    if(bend)q.premultiply(bend)
    rotate(a,joint,q)
  }
  // Pinch the top of a closed clutch. The four fingers follow its front
  // flap and the thumb opposes them on the back, unlike a round handle.
  if(form==='clutch'){
    const slim=a.config.handbag==='lockbox'
    const flexion=a.male?
      [[.36,.49,.53],[.45,.55,.67],[.39,.49,.57],[.36,.52,.60]]:
      [[.31,.47,.55],[.43,.59,.67],[.42,.52,.60],[.52,.62,.70]]
    for(const [i,finger] of fingers.entries()){
      const spread=[.068,.018,-.018,-.077][i]
      // A shorter straight flap changes the contact plane for each finger.
      const pinch=slim?(a.male?[.059,.065,.003,.015]:[.071,.103,.020,.002])[i]:0
      flexion[i].forEach((bend,k)=>set(finger,k+1,axis.clone().multiplyScalar(Math.cos(bend+pinch))
        .addScaledVector(n,-Math.sin(bend+pinch)).addScaledVector(across,spread*(k===0?1:.86))))
    }
    const thumb=[[slim?(a.male?.394:.437):.325,.12,.946],a.male?[.725,-.08,.689]:[.506,-.08,.862],[.971,-.18,.238]]
    thumb.forEach(([up,out,front],k)=>set('Thumb',k+1,
      axis.clone().multiplyScalar(up).addScaledVector(across,out).addScaledVector(n,-front)))
    return
  }
  const adjust=form==='adjust'
  const tip=form==='tip'||adjust,offer=form==='offer'
  const wave=form==='wave'||tip||offer,peace=form==='peace'
  const hinge=peace?v().crossVectors(n,axis).normalize():null
  for(const [i,finger] of fingers.entries()){
    const closed=form==='grip'||(!wave&&(i>=2||(!peace&&i===1)))
    // Touch the hinge with the index pad. Curl the other three fingers
    // behind it so they clear the lens and the cheek.
    const bend=adjust?[[.055,.231,.405],[.24,.79,1.18],[.33,1.01,1.48],[.4,1.15,1.61]][i]:
      form==='grip'?[.412+.025*i,1.645+.022*i,2.76+.024*i]:
      closed&&peace?(i===2?[1.52,2.91,3.74]:[1.57,2.98,3.81]):closed?[1.16+i*.049,2.41+i*.038,2.94+i*.04]:
      offer?[.018+.022*i,.071+.049*i,.156+.061*i]:
      wave?[.045+.018*i,.133+.028*i,.225+.042*i]:
      peace?[.018+.012*i,.067+.027*i,.126+.057*i]:[.094,.22,.31]
    const spread=closed?(1.85-i)*.031:tip?[.032,.007,-.013,-.032][i]:
      offer?[.107,.025,-.032,-.097][i]:wave?[.14,.032,-.052,-.173][i]:peace?[.216,-.231][i]:.35
    for(let k=0;k<3;k++){
      if(form==='heart'&&i===0){
        const [up,out,front]=[[.128,.056,.976],[-.26,.11,.91],[-.235,.20,.85]][k]
        set(finger,k+1,axis.clone().multiplyScalar(up).addScaledVector(across,out).addScaledVector(n,-front))
        continue
      }
      const t=bend[k]+flex*(.48+k*.29)*(wave?(.76+i*.17):1)
      if(peace&&closed){
        // Follow the same hinge through 180 degrees. Directly aiming
        // each tip at its opposite axis can flip the distal phalanx.
        const dir=axis.clone().addScaledVector(across,spread*(k===0?1:.86))
        set(finger,k+1,dir,new Quaternion().setFromAxisAngle(hinge,t))
        continue
      }
      const dir=axis.clone().multiplyScalar(Math.cos(t)).addScaledVector(n,-Math.sin(t))
        .addScaledVector(across,spread*(k===0?1:.86))
      set(finger,k+1,dir)
    }
  }
  const thumb=form==='grip'?[[.85,.26,.40],[.87,-.09,.61],[.85,-.25,.46]]:tip?[[.87,.39,.23],[.91,.29,.28],[.92,.27,.34]]:
    offer?[[.71,.65,.14],[.81,.46,.18],[.86,.43,.23]]:wave?[[.62,.78,.07],[.74,.64,.09],[.8,.56,.15]]:
    // The thumb pad crosses the curled ring finger. Keep its saddle
    // open so the web follows the index base instead of collapsing.
    peace?[[.64,.25,.76],[.405,-.754,.59],[.166,-.961,.157]]:
    [[.91,.23,.22],[.96,-.03,.09],[.96,-.29,.07]]
  thumb.forEach(([up,out,front],k)=>set('Thumb',k+1,
    axis.clone().multiplyScalar(up).addScaledVector(across,out).addScaledVector(n,-front)))
}

const waistTouch=kind=>kind==='waist'||kind.startsWith('belt/')
const sideFor=kind=>kind==='floor'||kind.startsWith('belt/')||(kind.startsWith('chest/')&&kind!=='chest/sit')?'Right':'Left'

// Use the actual outer shell. Broad bind-space windows reject sleeves,
// the other arm and any portion of hair hanging in front of the body.
function target(a,kind){
  const h=a.rest.Hips.point.y,body=handSurface(a)
  const [,lower]=a.fabric
  if(kind.startsWith('chest/')){
    const side=sideFor(kind),s=side==='Right'?-1:1
    const collar=point(a,'Neck')
    const anchor=collar.clone().add(v(s*.002,a.male?-.124:-.103,.096))
    const n=v(0,.21,1).normalize()
    const axis=v(-s,.36,-.07).normalize()
    const torso=p=>Math.abs(p.x)<(a.male?.206:.16)&&p.y>h+.1&&p.y<h+.59&&p.z>-.018
    const map=new Surface(anchor,n,.49,96).add(body,torso)
    for(const layer of [...wornUpper(a),a.welts,a.model?null:a.detailMesh.mesh])if(layer?.geometry.index)map.add(layer,torso)
    const goal=map.place(anchor.clone(),a.male?.024:.022).addScaledVector(axis,a.male?-.089:-.076)
    return {goal,n,axis,pole:v(s,-1,-.15),gap:p=>map.gap(p)}
  }
  if(kind==='floor'){
    const base=h-a.seat.height,arm=point(a,'RightArm')
    const p=v(arm.x-.045,base+.030,arm.z-.075)
    return {goal:p,n:v(0,1,0),axis:v(-.71,-.145,-.70).normalize(),
      pole:v(-1,.06,-1),gap:p=>p.y-base}
  }
  const waist=waistTouch(kind),spec=lowerCut(a.config)
  const side=sideFor(kind)==='Right'?-1:1
  const n=waist?v(side*.80,0,.60):v(0,1,0)
  const anchor=waist?v(side*.119,h+.100,.10):point(a,'LeftLeg')
  if(!waist)anchor.add(spec.paired?v(-.032,.080,-.117):v(.004,.07,-.008))
  const map=new Surface(anchor,n)
  if(waist){
    const band=p=>p.x*side>-.06&&p.x*side<.29&&p.y>h-.15&&p.y<h+.29
    map.add(body,band).add(lower.mesh,band)
    if(a.tails){
      // The unbound lower panels, hardware and belt are posed in
      // avatar space. Sample them too before placing a hand on the hip.
      a.tails.drape(false)
      map.add(a.tails.mesh,band,false)
    }
    for(const detail of [...wornUpper(a),a.welts,a.pleats])if(detail?.geometry.index)map.add(detail,band)
  }else{
    const leg=p=>p.y>h-.64&&p.y<h-.115&&Math.abs(p.x)<.265
    if(spec.closed)map.add(a.seatSkirt,p=>p.z>.034)
    else map.add(body,leg).add(lower.mesh,leg)
  }
  const axis=waist?v(-side*.47,-.42,.76):spec.paired?v(-.73,spec.closed?.07:-.10,.67):v(-.64,-.065,.77)
  axis.normalize()
  const palm=map.place(anchor.clone(),a.male?.021:.018)
  // Lay the base of the palm, not the fingertips, against the garment.
  const goal=palm.addScaledVector(axis,a.male?-.075:-.062)
  return {goal,n,axis,pole:waist?v(side,0,-.29):v(1,-.20,-.20),gap:p=>map.gap(p)}
}

// Relax four separate fingers around the tangent of the contact patch.
// The thumb has an opposing saddle joint and never follows this fan.
function curl(a,key,kind,axis,n,across){
  const {rotation}=a.contactCache.get(kind)
  const waist=waistTouch(kind),brace=kind==='floor',chest=kind.startsWith('chest/')
  const fingers=['Index','Middle','Ring','Pinky']
  for(const [index,f] of fingers.entries()){
    const digit=key+f
    const width=(1.40-index)*(brace?.08:waist?-.047:chest?-.027:.009)
    for(let k=1;k<=3;k++){
      const joint=digit+k
      const start=k<3?direction(a,joint,digit+(k+1)):direction(a,digit+2,joint)
      const flex=brace?[.04,.096,.138][k-1]:waist?[.29,.46,.60][k-1]:chest?[.056,.142,.23][k-1]:[.15,.38,.60][k-1]
      const dir=axis.clone().addScaledVector(across,width)
        .addScaledVector(n,brace?flex:-flex-.024*index).normalize()
      rotate(a,joint,new Quaternion().setFromUnitVectors(start.applyQuaternion(rotation),dir).multiply(rotation))
    }
  }
  const digit=key+'Thumb'
  for(let k=1;k<=3;k++){
    const joint=digit+k
    const start=k<3?direction(a,joint,digit+(k+1)):direction(a,digit+2,joint)
    const dir=across.clone().multiplyScalar(waist?.34:.81)
      .addScaledVector(axis,waist?.42+.18*k:.53+.09*k).addScaledVector(n,brace?-.05:waist?.11-k*.097:-.09).normalize()
    rotate(a,joint,new Quaternion().setFromUnitVectors(start.applyQuaternion(rotation),dir).multiply(rotation))
  }
}

// Use the currently dressed skin when there is a welded character. Its
// finger and palm IDs differ from the original fitting cage.
export const handSurface=a=>a.model?.skin.mesh??a.root.getObjectByName('body')

export function handSamples(a,key){
  if(a.handProbes?.[key])return a.handProbes[key]
  const body=handSurface(a)
  const {skinIndex,skinWeight}=body.geometry.attributes
  const samples=[]
  for(const i of new Set(body.geometry.index.array)){
    let hand=0,palm=0
    for(let j=i*4;j<i*4+4;j++){
      const name=a.avatar.bones[skinIndex.array[j]].name
      if(!name.includes(key))continue
      hand+=skinWeight.array[j]
      if(name.endsWith(key))palm+=skinWeight.array[j]
    }
    if(hand>.65)samples.push([i,palm>.55])
  }
  a.handProbes??={}
  return a.handProbes[key]=samples
}

// Side depth maps hold the actual skirt pleats, trouser pockets and jacket
// hem. Project only near the hip and exclude the sleeves and opposite thigh.
// Cache per dressed pose. Test the palm, individual fingers and thumb on each
// update so small idles do not carry a relaxed hand into a flared skirt.
function hipSurface(a,s){
  const fit=a.contactFit.active,key=s>0?'leftFlank':'rightFlank'
  if(fit[key])return fit[key]
  const y=a.rest.Hips.point.y
  const patch=new Surface(v(0,y-.103,.023),v(s,0,0),.656,112)
  const side=p=>p.x*s>-.019&&p.y>y-.46&&p.y<y+.204
  const sleeve=p=>side(p)&&Math.abs(p.x)<.238
  for(const layer of [a.bottom,a.welts,a.pleats])if(layer)patch.add(layer,side)
  for(const layer of wornUpper(a))patch.add(layer,sleeve)
  if(a.tails){
    // These panels are generated below the sewn belt independently of
    // the jacket. Fit them before sampling the side, including the pocket.
    if(!fit.tailReady){
      a.root.updateMatrixWorld(true)
      a.tails.drape(false)
      fit.tailReady=true
    }
    patch.add(a.tails.mesh,side,false)
  }
  return fit[key]=patch
}

export function fingerGap(a,name){
  const s=name==='Left'?1:-1,body=handSurface(a)
  const patch=hipSurface(a,s),temp=v()
  let gap=Infinity
  for(const [i] of handSamples(a,name+'Hand')){
    body.getVertexPosition(i,temp)
    if(temp.x*s<.054)continue
    gap=Math.min(gap,patch.gap(temp))
  }
  return gap
}

export function clearHands(a,pose){
  if(pose.seated)return
  // The fitting-room camera rotates the scene root. Refresh the inverse
  // bind on the nested skin before testing a cached flank on the first
  // frame after a turn. Bone-only updates leave the previous inverse here.
  if(a.model)a.root.updateMatrixWorld(true)
  for(const [name,s] of [['Left',1],['Right',-1]]){
    if((s>0&&pose.id==='hip')||(s<0&&['salute','peace','runway'].includes(pose.id)))continue
    const arm=name+'Arm',lower=name+'ForeArm'
    const joint=a.bones[arm]
    const pivot=point(a,arm)
    for(let pass=0;pass<3;pass++){
      joint.updateWorldMatrix(true,true)
      const gap=fingerGap(a,name)
      // A hard skip at 3 mm used to jump straight to 6 mm of clearance.
      // Ease the last 4 mm of correction for a resting, breathing hand.
      if(gap>=.007)break
      const wrist=point(a,name+'Hand')
      const length=pivot.y-wrist.y+.062
      if(length<.21)break
      const lift=gap<.003?.005-gap:(.007-gap)**2/.008
      const turn=clamp(lift/length,0,.109)
      const target=point(a,lower).sub(pivot).applyAxisAngle(v(0,0,s),turn)
      aim(a,arm,lower,target)
    }
  }
}

export function clearance(a,kind){
  const key=sideFor(kind)+'Hand'
  const {gap}=a.contactCache.get(kind)
  const body=handSurface(a),temp=v()
  a.root.updateMatrixWorld(true)
  let palm=Infinity,min=Infinity
  for(const [i,base] of handSamples(a,key)){
    const d=gap(body.getVertexPosition(i,temp))
    if(base)palm=Math.min(palm,d)
    min=Math.min(min,d)
  }
  return {palm,min}
}

// A cropped hem can create a step between the thumb saddle and the
// heel of the palm. Search up and down the same projected surface before
// adjusting the elbow. Only runs on first use of an outfit / pose pair.
function seatPalm(a,kind,key,place){
  const data=a.contactCache.get(kind)
  const {goal,axis,n,gap}=data,body=handSurface(a)
  a.root.updateMatrixWorld(true)
  const origin=goal.clone(),baseAxis=axis.clone()
  const anchor=goal.clone().addScaledVector(axis,.072)
  const spin=v().crossVectors(axis,n).normalize()
  const sample=handSamples(a,key).map(([i,palm])=>[body.getVertexPosition(i,v()).sub(anchor),palm])
  const temp=v(),delta=new Quaternion()
  let score=Infinity,best
  // Rotate around the palm centre. Pick the least movement which restores
  // both finger and palm contact. Always verify using the skinned hand below.
  for(const angle of [0,-.106,.085,-.182,.16]){
    delta.setFromAxisAngle(spin,angle)
    const points=sample.map(([pt,palm])=>[pt.clone().applyQuaternion(delta).add(anchor),palm])
    for(const rise of [0,-.011,.011,-.022,.022,-.031,.031]){
      let base=Infinity,min=Infinity,tips=Infinity
      for(const [p,palm] of points){
        temp.copy(p)
        temp.y+=rise
        const d=gap(temp)
        min=Math.min(min,d)
        if(palm)base=Math.min(base,d)
        else if(temp.y<anchor.y-.012)tips=Math.min(tips,d)
      }
      if(!Number.isFinite(min+base))continue
      const value=Math.max(0,base-min-.003)+.21*Math.min(.045,Math.max(0,tips-min-.004))
        +Math.abs(rise)*.116+Math.abs(angle)*.016
      if(value<score){
        best={angle,rise}
        score=value
      }
      if(!angle&&!rise&&score<.0028)return
    }
  }
  if(!best||!best.angle&&!best.rise)return
  delta.setFromAxisAngle(spin,best.angle)
  goal.copy(origin).sub(anchor).applyQuaternion(delta).add(anchor)
  goal.y+=best.rise
  axis.copy(baseAxis).applyQuaternion(delta)
  Object.assign(data,handFrame(a,key,axis,n))
  place()
  curl(a,key,kind,axis,n,data.across)
}

// A supported palm may still leave the fingertips pointing into space.
// Close individual fingers around the sampled surface with limited MCP
// and PIP flexion. Stop at the first contact and cache the result.
function settleFingers(a,kind,key){
  const data=a.contactCache.get(kind)
  const body=handSurface(a),{skinIndex,skinWeight}=body.geometry.attributes
  const sets=a.digitProbes??={}
  if(!sets[key]){
    sets[key]=['Thumb','Index','Middle','Ring','Pinky'].map(f=>{
      const id=key+f,indices=[]
      for(const [i] of handSamples(a,key)){
        for(let k=i*4;k<i*4+4;k++){
          const name=a.avatar.bones[skinIndex.array[k]].name
          if(skinWeight.array[k]>.14&&name.includes(id)){
            indices.push(i)
            break
          }
        }
      }
      return {id,indices,thumb:f==='Thumb'}
    })
  }
  const backup=[],sample=v()
  const root=a.root.getWorldQuaternion(new Quaternion())
  for(const {id,indices,thumb} of sets[key]){
    const first=a.bones[id+'1'],middle=a.bones[id+'2']
    const start=point(a,id+'1'),end=point(a,id+'3')
    const axis=v().crossVectors(data.n,end.sub(start)).normalize()
    const firstAxis=axis.clone().applyQuaternion(root).applyQuaternion(first.parent.getWorldQuaternion(new Quaternion()).invert())
    const middleAxis=axis.clone().applyQuaternion(root).applyQuaternion(first.getWorldQuaternion(new Quaternion()).invert())
    const q0=first.quaternion.clone(),q1=middle.quaternion.clone()
    const flex=angle=>{
      first.quaternion.setFromAxisAngle(firstAxis,angle).multiply(q0)
      middle.quaternion.setFromAxisAngle(middleAxis,angle*(thumb?.34:.69)).multiply(q1)
      first.updateMatrixWorld(true)
    }
    const gap=()=>{
      let d=Infinity
      for(const i of indices)d=Math.min(d,data.gap(body.getVertexPosition(i,sample)))
      return d
    }
    const before=gap()
    if(!Number.isFinite(before)||before<.004)continue
    let hi=Math.min(thumb?.224:.335,before*17),lo=0
    flex(hi)
    if(gap()<.001){
      for(let i=0;i<4;i++){
        const angle=(lo+hi)*.5
        flex(angle)
        if(gap()<.001)hi=angle
        else lo=angle
      }
      flex(lo)
    }
    if(gap()>before-.0004)flex(0)
    else backup.push([first,q0],[middle,q1])
  }
  // Shared skin weights between fingers can shift a neighbouring knuckle.
  if(backup.length&&clearance(a,kind).min<-.0015)
    for(const [joint,q] of backup)joint.quaternion.copy(q)
}

export function touch(a,kind){
  const side=sideFor(kind)
  const key=side+'Hand'
  let data=a.contactCache.get(kind)
  if(!data){
    a.root.updateMatrixWorld(true)
    data=target(a,kind)
    a.contactCache.set(kind,data)
    Object.assign(data,handFrame(a,key,data.axis,data.n))
  }
  const {goal,axis,n,pole}=data
  const place=()=>{
    reach(a,side,goal,pole.clone())
    rotate(a,key,data.rotation)
  }
  place()
  if(data.joints){
    for(const [b,q] of data.joints)b.quaternion.copy(q)
    return
  }
  curl(a,key,kind,axis,n,data.across)
  if(waistTouch(kind))seatPalm(a,kind,key,place)
  for(let i=0;i<5;i++){
    const {min,palm}=clearance(a,kind)
    if(!Number.isFinite(min))break
    if(i<2&&(kind==='lap'||kind.startsWith('chest/'))&&palm-min>.005){
      axis.addScaledVector(n,clamp((palm-min)*7,0,.19))
      axis.normalize()
      Object.assign(data,handFrame(a,key,axis,n))
      place()
      curl(a,key,kind,axis,n,data.across)
      continue
    }
    const gap=Math.min(min+.002,palm)
    if(Math.abs(gap-.001)<.00035)break
    goal.addScaledVector(n,clamp(.001-gap,-.035,.035))
    place()
  }
  if(waistTouch(kind)||kind==='lap')settleFingers(a,kind,key)
  data.joints=Object.entries(a.bones).filter(([name])=>name.startsWith(key)&&name!==key)
    .map(([,b])=>[b,b.quaternion.clone()])
}
