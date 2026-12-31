import {tailored} from './surfaces.js'
import {BufferAttribute,MathUtils,Vector3} from 'three'
import {resetClearance,unskin} from './clearance.js'
import {garments,lowerCut,legOpening} from './garments.js'
import {finishEdges,settleDetails,openings} from './edging.js'
import {longSleeves,neckAllowance,restoreShoulder,cuffSeam,bindElbows} from './sleeves.js'
import {legCut,cutLeg,foldLeg} from './trousers.js'
import {subdivide,relaxPattern} from './subdivide.js'
import {seamLinks} from './clothLOD.js'
import {Surface} from './surface.js'
import {garmentSculpt} from './couture.js'

const {smoothstep:s,clamp,lerp}=MathUtils
const bell=t=>Math.exp(-t*t)
const joint=(a,side,n)=>a.rest[(side>0?'Left':'Right')+n].point

// Frame along the two segments of a limb. Work in bind space so seams and
// matching UV islands move together. No dependency on current camera angle.
function frame(a,side,arm){
  const start=joint(a,side,arm?'Arm':'UpLeg')
  const pivot=joint(a,side,arm?'ForeArm':'Leg')
  const end=joint(a,side,arm?'Hand':'Foot')
  const up=start.clone().sub(pivot).normalize(), down=pivot.clone().sub(end).normalize()
  const axis=up.clone().add(down).normalize()
  const cross=new Vector3().crossVectors(new Vector3(0,0,1),axis).normalize()
  return {pivot,up,down,axis,cross,length:pivot.distanceTo(end),
    front:new Vector3(0,0,1),across:new Vector3(),around:new Vector3()}
}

// Grade the portion over the raised thigh with the hip, in both the
// pattern and the final lap pass. A fixed cutoff creases wide builds.
const hipSpan=a=>1+.095*(a.config.build||0)

// Never pull a shirt tail into the hip joint. In a deep squat the left hip
// flexes past 120 degrees. Fabric slides up that side and gathers on the
// outside of the thigh, while the back panel stays below the belt.
function seatHem(a,x,y,z,low,tailored,span){
  const hip=a.rest.Hips.point.y
  const raised=!lowerCut(a.config).paired
  const front=s(z,-.090,.114)
  // Keep ribbed cloth tucked at the centre and side seam. Only the strip
  // spanning the raised thigh follows the higher hip crease.
  const side=span?.96*s(x,.011,.111)*(1-s(x/span,.125,.195)):tailored?s(x,-.113,.147):s(x,-.035,.134)
  const bend=raised?side*s(z,-.139,.091):0
  const stop=hip+(a.male?.304:.254)
  const amount=clamp((stop-y)/(stop-low),0,1)
  const hem=hip+lerp(a.male?-.052:-.002,a.male?.016:.038,front)+bend*(a.male?.119:.105)
  const yy=y+(hem-low)*amount*(.76+.24*amount)-(span?.034:0)*front*(1-side)*amount
  // A jacket has a supported front: stress runs from the button to the
  // lifted hip. Leave the outer quarters free to drape over the trousers.
  // Reserve the deeper, stacked compression for unstructured fabrics.
  let ease
  if(tailored){
    const lateral=s(Math.abs(x),.01,.15)
    const run=amount-.67+.094*lateral-.103*bend
    const turn=bell((run-.152)/.147)-.56*bell((run+.008)/.101)
    ease=(.003+.0034*lateral)*turn+.005*bend+.0062*amount*front
  }else{
    const fold=bell((amount-.86)/.103)-.62*bell((amount-.73)/.081)+.48*bell((amount-.57)/.10)
    ease=(.006+.008*bend)*fold+.005*bend
  }
  const radius=Math.max(.07,Math.hypot(x,z-.022))
  if(span){
    // The free thigh pushes forward. Distribute its load across the
    // front quarter before the contact solver tests individual vertices.
    const wrap=.004+.005*s(z,.048,.1)+.010*s(-x,.079,.122)*s(z,.03,.117)
    ease+=amount*wrap*s(Math.abs(x),.084,.143)*s(z,-.065,.03)
  }
  const waist=amount*(span?.006:tailored?.02:a.male?.046:.10)
  return [x*(1-waist+ease/radius),yy,.022+(z-.022)*(1-waist-.08*bend*amount+ease/radius)]
}

// On a joined seat some source vertices, even at x=0, inherit almost
// all their thigh weights from just one leg. Balance the two influences
// across the central gusset before either leg moves. Keep detached legs,
// the belt and any non-pelvic influences untouched.
function blendSeat(a,mesh,hip,indices){
  const {position:p,skinIndex:ids,skinWeight:w}=mesh.geometry.attributes
  const [pelvis,left,right]=['Hips','LeftUpLeg','RightUpLeg'].map(k=>a.avatar.bones.indexOf(a.bones[k]))
  if(Math.min(pelvis,left,right)<0)return
  for(const i of indices){
    const x=p.getX(i),h=p.getY(i)-hip
    if(Math.abs(x)>.067||h<-.215||h>.009)continue
    const atSeam=(1-s(Math.abs(x),.011,.067))*s(h,-.215,-.153)*(1-s(h,-.063,.009))
    if(!atSeam)continue
    let l=0,r=0,pel=0
    for(let j=i*4;j<i*4+4;j++){
      const id=ids.array[j],v=w.array[j]
      if(id===left)l+=v
      else if(id===right)r+=v
      else if(id===pelvis)pel+=v
    }
    if(l+r<.0001||Math.abs(1-l-r-pel)>.0001)continue
    const sum=(l+r)*.82
    const t=s(x,-.061,.061)
    l=lerp(l,sum*t,atSeam)
    r=lerp(r,sum*(1-t),atSeam)
    ids.setXYZW(i,pelvis,left,right,0)
    w.setXYZW(i,1-l-r,l,r,0)
  }
  ids.needsUpdate=w.needsUpdate=true
}

// Smooth the handoff from the torso to a set-in sleeve. Some proxies give
// adjacent vertices 27% and 100% upper-arm influence. On lowering the arm,
// the outer vertex then overtakes the inner one and inverts the triangle.
// Work across a band around the joint and fade before the free underarm
// edges so separate sleeves stay independent of the body.
function blendArmholes(a,g,indices,cropped,narrow,short){
  const {position:p,skinIndex:ids,skinWeight:w}=g.attributes
  const bones=a.avatar.bones,ix=k=>bones.indexOf(a.bones[k])
  const left=ix('LeftArm'),right=ix('RightArm')
  const shoulders=[ix('RightShoulder'),ix('LeftShoulder')]
  const spine=ix('Spine2')
  const chest=ix('Spine1')
  const joints=[a.rest.RightArm.point,a.rest.LeftArm.point]
  const axes=short&&joints.map((p,i)=>joint(a,i?1:-1,'ForeArm').clone().sub(p).normalize())
  const local=new Vector3()
  const build=(a.config.build||0)*(a.male?.016:.012)
  for(const i of indices){
    const x=p.getX(i),side=+(x>0),pivot=joints[side]
    const y=p.getY(i)-pivot.y
    if(y<-.177||y>.05)continue
    // Raise the seam up the inside of the sleeve. Below the armpit the
    // bodice and sleeve separate even where their x coordinates overlap.
    const reach=Math.abs(x)-Math.abs(pivot.x)-build+.18*(y+.074)
    const dart=narrow?1-s(reach,-.004,.044):1
    const inside=cropped?(1-s(y,-.134,-.040))*dart:0
    const delta=reach-inside*.049
    const start=cropped?s(y,-.155,-.092):s(y,-.177,-.113)
    let mix=(1-s(Math.abs(delta),.05,.097))*start*(1-s(y,-.022,.05))
    if(!mix)continue
    const arm=side?left:right,shoulder=shoulders[side]
    let l=0,h=0,t=0,f=0
    for(let j=i*4;j<i*4+4;j++){
      const q=ids.array[j],r=w.array[j]
      if(q===arm)l+=r
      if(q===shoulder)h+=r
      if(q===spine)t+=r
      if(q===chest)f+=r
    }
    if(l+h+t+f<.96)continue
    if(short){
      // The inner short-sleeve edge can sit level with the armhole in
      // bind pose. Keep the original arm weights there. Blending it into
      // the chest makes the cuff collapse when the arm comes down.
      const along=local.fromBufferAttribute(p,i).sub(pivot).dot(axes[side])
      mix*=1-s(along,.026,.081)*s(l,.35,.85)
      if(!mix)continue
    }
    const turn=s(delta,-.089,.096)
    const pad=(1-turn)*lerp(cropped?.038:.31,.71,s(y,cropped?-.126:-.132,.021))
    const rib=(1-turn-pad)*(cropped?lerp(.44,1,s(y,-.133,-.03)):s(y,-.166,-.028))
    const share=l+h+t+f
    const first=lerp(l/share,turn,mix),second=lerp(h/share,pad,mix)
    const third=lerp(t/share,rib,mix)
    ids.setXYZW(i,arm,shoulder,spine,chest)
    w.setXYZW(i,first,second,third,Math.max(0,1-first-second-third))
  }
  ids.needsUpdate=w.needsUpdate=true
}

// A structured front hangs as a broad panel across the darts. Derive
// its centre line from the fitted garment at this chest/waist setting.
// Keep the armhole, shoulder, hem and sleeves on their original support.
function pressFront(g,neck,build){
  const p=g.attributes.position
  const span=.135*(1+.108*build)
  const samples=Array.from(new Set(g.index.array)).filter(i=>
    Math.abs(p.getX(i))<span*.39&&p.getZ(i)>.067&&p.getY(i)>neck-.433)
  const centre=[]
  for(let j=0;j<=44;j++){
    const y=neck-j*.01
    let sum=0,weight=0
    for(const i of samples){
      const k=bell((p.getY(i)-y)/.049)
      sum+=p.getZ(i)*k
      weight+=k
    }
    centre.push(sum/Math.max(.00001,weight))
  }
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i)
    const d=neck-y,u=Math.abs(x)/span
    const w=s(d,.070,.158)*(1-s(d,.304,.408))*s(z,.050,.103)*(1-s(u,.84,1.24))
    if(!w)continue
    const j=Math.floor(d*100)
    const front=lerp(centre[j],centre[j+1],d*100-j)
    const taper=.031+.014*s(d,.172,.267)
    p.setZ(i,lerp(z,front+.0016-taper*u**2.36,.92*w))
  }
}

// Two halves of a skirt are a single panel. Both thighs pull on its
// centre gradually. Nearest-leg skinning creates a vertical step every time
// one foot moves. Keep the waistband on the pelvis and leave the seated
// replacement mesh to its own support plane.
function skirtBinding(a,g,indices){
  const {position:p,skinIndex,skinWeight}=g.attributes
  const ids=['Hips','LeftUpLeg','RightUpLeg'].map(b=>a.avatar.bones.indexOf(a.bones[b]))
  const hip=a.rest.Hips.point
  const reach=a.rest.LeftUpLeg.point.x-a.rest.RightUpLeg.point.x
  for(const i of indices){
    const h=hip.y-p.getY(i)
    if(h<.018)continue
    const t=s(p.getX(i),-reach*.80,reach*.80)
    const legs=s(h,.018,.238)*(.76+.22*Math.abs(2*t-1))
    skinIndex.setXYZW(i,...ids,0)
    skinWeight.setXYZW(i,1-legs,t*legs,(1-t)*legs,0)
  }
  skinIndex.needsUpdate=skinWeight.needsUpdate=true
}

// Derive a signed distance to the sewn edge, in millimetres. The shell
// and the sleeve have different UVs but coincident points at the armhole.
// Limit the search to the shoulder so a placket or pocket cannot seed it.
function setSleeves(g,indices,frames,[axis,border]){
  const {clothOrigin:rest,uv,position:p}=g.attributes
  const twins=seamLinks(rest),ring=[[],[]]
  const sleeve=i=>uv.getComponent(i,axis)>border
  const band=g.attributes.armhole||new BufferAttribute(new Float32Array(p.count),1)
  if(!g.attributes.armhole)g.setAttribute('armhole',band)
  const cap=[]
  for(const i of indices){
    const x=rest.getX(i),u=Math.abs(x)
    if(u<.132||u>.381||rest.getY(i)<1.142)continue
    cap.push(i)
    if(sleeve(i)!==sleeve(twins[i]))ring[+(x>0)].push(new Vector3().fromBufferAttribute(rest,i))
  }
  band.array.fill(48)
  const point=new Vector3(),out=new Vector3()
  for(const i of cap){
    point.fromBufferAttribute(rest,i)
    const side=+(point.x>0),f=frames[side]
    let d2=.048*.048
    for(const q of ring[side])d2=Math.min(d2,point.distanceToSquared(q))
    if(d2>=.048*.048)continue
    const d=Math.sqrt(d2)*1000*(sleeve(i)?1:-1)
    // Keep the shader distance unsigned so it cannot cross zero again
    // where the cap ends and the rest of the sleeve takes over.
    band.setX(i,Math.abs(d))
    // Raise the outer cap above its seam allowance. No extra volume
    // under the armpit where the sleeve already folds into the body.
    out.subVectors(point,f.pivot)
    out.addScaledVector(f.up,-out.dot(f.up)).normalize()
    const ridge=.0026*bell((d-12)/9)-.00048*bell(d/4)
    point.fromBufferAttribute(p,i).addScaledVector(out,ridge*s(out.y,-.24,.46))
    p.setXYZ(i,point.x,point.y,point.z)
  }
  band.needsUpdate=true
}

// The scan includes solid buttons, but its clearance was authored before
// adding sleeve ease. Project once in fitted space, outside the pose loop.
function mountCuffs(actor,mesh,count){
  const {position:p,uv,sleevePanel:panel}=mesh.geometry.attributes
  // Hardware shares its own UV islands, including the rim and threads.
  const isStud=i=>uv.getX(i)>.70&&uv.getY(i)<.31
  const pt=new Vector3()
  for(const side of ['Left','Right']){
    const sign=side==='Left'?1:-1
    const group=[]
    let first=Infinity,last=-Infinity
    for(let i=0;i<p.count;i++){
      if(p.getX(i)*sign<.38||!isStud(i))continue
      group.push(i)
      first=Math.min(first,panel.getX(i))
      last=Math.max(last,panel.getX(i))
    }
    if(!group.length)continue
    const wrist=actor.rest[side+'Hand'].point
    const axis=actor.rest[side+'ForeArm'].point.clone().sub(wrist).normalize()
    const center=new Vector3()
    for(const i of group)center.add(pt.fromBufferAttribute(p,i))
    center.divideScalar(group.length)
    const normal=center.clone().sub(wrist)
    normal.addScaledVector(axis,-normal.dot(axis)).normalize()
    const cloth=new Surface(center,normal,.125,96)
    cloth.add(mesh,(q,i)=>q.distanceToSquared(center)<.010&&!isStud(i),false)
    const pieces=Array.from({length:count},()=>[])
    for(const i of group)pieces[Math.min(count-1,Math.floor(count*(panel.getX(i)-first)/(last-first||1)))].push(i)
    for(const piece of pieces){
      // Move the entire button, including its shank, as one rigid piece.
      // Keep the back just inside the cloth even on a very narrow wrist.
      let low=Infinity
      for(const i of piece)low=Math.min(low,cloth.gap(pt.fromBufferAttribute(p,i)))
      const lift=clamp(-.00009-low,0,.0027)
      if(!lift)continue
      for(const i of piece){
        pt.fromBufferAttribute(p,i).addScaledVector(normal,lift)
        p.setXYZ(i,pt.x,pt.y,pt.z)
      }
    }
  }
}

// Expose the wrist when the wearer puts on a watch. Measure from
// the lowest corner of the actual cuff, with the sleeve still in its
// bind frame. Regrade below the elbow, before the edging is attached.
function exposeWrist(a,g,indices,f){
  const {position:p,skinIndex:ids,skinWeight:weights}=g.attributes
  const fore=a.avatar.bones.indexOf(a.bones.RightForeArm)
  const wrist=a.rest.RightHand.point,dir=f.down,pt=new Vector3()
  let edge=Infinity
  const local=[]
  for(const i of indices){
    pt.fromBufferAttribute(p,i).sub(wrist)
    const d=pt.dot(dir)
    if(d<-.076||d>.215||pt.addScaledVector(dir,-d).lengthSq()>.012)continue
    local.push([i,d])
    edge=Math.min(edge,d)
  }
  // Allow 6 mm between the rolled edge and the upper side of the strap.
  // Measure the actual shaped forearm: fixed 37 mm cylinders can leave a
  // wide black ring, especially when a fitted shirt slides up the arm.
  const edgeTarget=.041
  if(edge>=edgeTarget)return
  const slide=Math.min(.084,edgeTarget-edge)
  const body=a.root.getObjectByName('body').geometry
  const skin=body.attributes.position,inside=new Uint8Array(skin.count)
  let radius=0
  for(let i=0;i<skin.count;i++){
    pt.fromBufferAttribute(skin,i).sub(wrist)
    const d=pt.dot(dir)
    if(d<-.047||d>.112||pt.addScaledVector(dir,-d).lengthSq()>.008)continue
    inside[i]=1
    if(d>.031&&d<.066)radius=Math.max(radius,pt.length())
    // Preserve the full visible forearm, including the vertices of long
    // triangles that cross the rim. Hide the taper under the sleeve.
    if(d>.064){
      pt.multiplyScalar(-.21*s(d,.064,.105))
      skin.setXYZ(i,skin.getX(i)+pt.x,skin.getY(i)+pt.y,skin.getZ(i)+pt.z)
    }
  }
  const cut=garments[a.config.clothes[0]]
  const rim=clamp(radius+(cut.layer==='outer'?.006:.0038),.029,.047)
  for(const [i,d] of local){
    const w=1-s(d,edge+.018,.21)
    pt.fromBufferAttribute(p,i).sub(wrist).addScaledVector(dir,-d)
    // Preserve a shallow rake without exposing the inset at the far edge.
    const trim=.48*Math.min(.025,d-edge)*(1-s(d,edge+.025,edge+.094))
    const distance=d+slide*w-trim
    const r=pt.length()
    if(r>.002){
      const ease=s(distance,edgeTarget+.009,edgeTarget+.082)
      const fitted=rim+.15*(r-rim)+.058*(distance-edgeTarget)
      pt.setLength(lerp(fitted,Math.max(r,rim+.002*w),ease))
    }
    pt.add(wrist).addScaledVector(dir,distance)
    p.setXYZ(i,pt.x,pt.y,pt.z)
    if(distance<.127){
      ids.setXYZW(i,fore,0,0,0)
      weights.setXYZW(i,1,0,0,0)
    }
  }
  // Restore just the exposed faces from the shaped body, retaining
  // the original welded palm and wrist indices.
  ids.needsUpdate=weights.needsUpdate=true
  const next=[]
  for(const ix of [body.index.array,a.baseIndex]){
    for(let j=0;j<ix.length;j+=3){
      const a0=ix[j],b=ix[j+1],c=ix[j+2]
      const patch=!!(inside[a0]||inside[b]||inside[c])
      if(patch===(ix===a.baseIndex))next.push(a0,b,c)
    }
  }
  skin.needsUpdate=true
  body.setIndex(next)
}

function prepare(a,mesh,top){
  const {geometry:g,material}=mesh
  const cut=garments[mesh.name.slice(8)],[bodyEase,limbEase]=cut.ease
  const {position:p,skinIndex,skinWeight}=g.attributes
  const hip=a.rest.Hips.point.y,neck=a.rest.Neck.point.y
  const frames=[frame(a,-1,top),frame(a,1,top)]
  // Square the two inserts on a single mirrored cutting table. Real
  // left and right elbow centres may differ with chest/shoulder sliders.
  const panels=top&&cut.sleevePanel===true?[-1,1].map(side=>{
    const avg=key=>{
      const [l,r]=frames.map(f=>f[key])
      return new Vector3(side*(r.x-l.x)*.5,(l.y+r.y)*.5,(l.z+r.z)*.5)
    }
    return {pivot:avg('pivot'),axis:avg('axis').normalize(),up:avg('up').normalize(),down:avg('down').normalize()}
  }):null
  const sewn=tailored(cut)
  const outer=cut.layer==='outer',tuck=cut.layer==='tucked'
  const cable=cut.rib,skirt=cut.closed
  const leg=!top&&legCut(cut)
  const contact=new Set(a.ring.map(r=>r.i))
  const waist=tuck?(a.ring.length?Math.max(...a.ring.map(r=>r.body.y)):hip+.028):0
  const linen=material.userData.compression.value
  const indices=new Set((!top&&a.lining?a.lining.full:g.index).array)
  if(leg)blendSeat(a,mesh,hip,indices)
  if(skirt)skirtBinding(a,g,indices)
  if(top&&!cut.sleeveless){
    // A fitted jacket's side dart ends just below the armpit. Lift the
    // transition there without pulling the inside sleeve into the dart.
    const narrow=!a.male&&outer
    blendArmholes(a,g,indices,cut.layer==='short'||narrow,narrow,cut.shortSleeve)
  }
  const cloth=g.attributes.clothFrame||new BufferAttribute(new Float32Array(p.count*4),4)
  const origin=g.attributes.clothOrigin||p.clone()
  if(!g.attributes.clothFrame){
    g.setAttribute('clothFrame',cloth)
    g.setAttribute('clothOrigin',origin)
  }
  // One continuous sleeve frame for panel seams and repeat prints.
  // The arm blend follows the garment's own skinning at the armhole,
  // even on the inside edge where the sleeve overlaps the body in X.
  let sleeve,armBones
  if(top&&!cut.sleeveless){
    sleeve=g.attributes.sleevePanel||new BufferAttribute(new Float32Array(p.count*4),4)
    if(!g.attributes.sleevePanel)g.setAttribute('sleevePanel',sleeve)
    sleeve.needsUpdate=true
    armBones=a.avatar.bones.map(b=>/^(Left|Right)(Arm|ForeArm|Hand)/.test(b.name.split(':').pop()))
  }
  const rows=[]
  const vec=new Vector3(),off=new Vector3(),bendAxis=new Vector3()
  const pelvis=a.avatar.bones.indexOf(a.bones.Hips)
  let low=Infinity
  if(outer)for(const i of indices)if(Math.abs(p.getX(i))<.247)low=Math.min(low,p.getY(i))
  for(const i of indices){
    vec.fromBufferAttribute(p,i)
    const {x,y,z}=vec
    const u=Math.abs(x),side=x>0?1:-1
    const arm=top?s(u,a.male?.196:.166,a.male?.297:.250):1
    const f=frames[x>0?1:0]
    off.subVectors(vec,f.pivot)
    const d=off.dot(f.axis)
    // The bind pose already bends the elbows. Switching axes at the elbow
    // made adjacent vertices jump up to 8 cm along the sleeve. Use distance
    // on the bisector through the bend and blend the radial frame as well.
    const dir=top?bendAxis.lerpVectors(f.down,f.up,s(d,-.106,.106)).normalize():d>0?f.up:f.down
    const along=top?lerp(d,off.dot(dir),s(Math.abs(d),.073,.196)):off.dot(dir)
    off.addScaledVector(dir,-off.dot(dir))
    const r=Math.max(.018,off.length())
    const h=y-hip
    const rel=off.dot(f.cross),depth=off.z
    // Independent weave coordinates prevent printed fabric from sliding
    // off a sleeve when the elbow bends or a hem is gathered.
    cloth.setXYZW(i,along,rel,depth,arm)
    origin.setXYZ(i,x,y,z)
    if(top){
      const core=1-arm, edge=1-s(y,neck-.218,neck-.064)
      const band=tuck?s(y,waist-.002,waist+.078):1
      const cuff=cable?lerp(.34,1,s(h,-.064,.016)):1
      const radius=Math.max(.045,Math.hypot(x,z-.027))
      const droop=.55+.56*bell((h-.109)/.156)
      const shear=h-.18*x-.18*z
      const roll=.0046*bell((shear-.062)/.030)-.0023*bell((shear-.109)/.020)
        +.003*bell((shear-.154)/.034)+.003*Math.sin(40*x+11*z)*bell((h-.10)/.17)
      const gap=core*edge*band*cuff*(bodyEase*.001*droop+roll)
      vec.x+=gap*x/radius
      vec.z+=gap*(z-.027)/radius
      if(cut.sleeve||cut.finish==='cherry'){
        const jacket=cut.finish==='tweed'||cut.finish==='marine',fitted=cut.sleeve==='fitted'
        const waist=bell((h-.176)/.119)*(1-s(u,.122,.187))
        const front=s(z,.041,.131)*(1-s(u,.12,.167))
        vec.x+=Math.sign(x)*s(u,.06,.136)*waist*(jacket?.011:fitted?.004:.006)
        if(!jacket)vec.z+=front*bell((h-.241)/.086)*(fitted?.013:.018)
        if(cut.layer==='short'){
          const hem=1-s(h,.061,.124)
          vec.x*=1-(jacket?.053:.044)*hem*core
          if(cut.neckShape&&cut.edition){
            // Give the back quarter of the knit room over a high rise.
            const behind=(1-s(z,.01,.073))*core*(1-s(y,low+.049,low+.154))
            vec.x+=behind*.0054*x/radius
            vec.z+=behind*.009*(z-.035)/radius
          }
          if(jacket){
            const hang=s(h,.055,.118)*(1-s(h,.225,.336))
            // Hold the jacket away from the waist without adding a second
            // chest on top of the wearer's fitted bust. Roll towards the
            // armhole instead of pulling the dart out with the sleeve.
            vec.x+=Math.sign(x)*.006*core*hang*s(u,.055,.114)
            vec.z+=front*(.008*hang+.008*bell((h-.291)/.083)*bell(x/.064))
            vec.z-=s(z,.062,.11)*s(u,.074,.148)*.010*bell((h-.278)/.087)
          }
        }
      }
      if(cut.fullTank){
        // Provide ease across the moving deltoid while retaining the
        // binding's attachment to the chest on the supporting side.
        const cap=bell((y-neck+.146)/.056)*s(u,.108,.196)*s(z,.033,.083)
        const curve=s(u,.127,.207)*bell((y-neck+.158)/.068)*s(z,.019,.088)
        const back=1-s(z,-.055,.046)
        const strap=s(u,.106,.183)
        vec.z+=.0064*cap+.0053*curve-.0017*strap*back*s(y,neck-.235,neck-.096)
        vec.y+=.0012*strap*s(y,neck-.115,neck-.046)*(1-s(z,.018,.081))
        const underarm=strap*bell((y-neck+.221)/.067)*bell((z-.035)/.099)
        const build=a.config.build||0
        const bicep=strap*bell((y-neck+.187)/.049)*s(z,.024,.093)*(.57+.43*build)
        vec.x+=Math.sign(x)*(.0075*bicep-(.019+.012*build)*underarm-(.012+.004*build)*curve)
        // Keep the side binding clear when the supporting shoulder drops.
        const ease=s(build,.12,.84),drop=1-(a.config.taper??.76)
        const armhole=(.009+.009*drop)*bell((h-.286)/.082)*s(u,.11,.179)
        const yoke=.010*(1-s(h,-.06,.09))*s(u,.057,.143)
        vec.x+=side*ease*(armhole+yoke)
        vec.z+=.0115*bicep
        vec.y-=.027*underarm
      }
      if(cut.edition&&a.male){
        // Hold a layer of air below the chest and let the fronts drape
        // into the waistband without extending the cuffs or shoulders.
        const ease=core*bell((h-.157)/.137)*s(u,.049,.13)
        vec.x+=ease*Math.sign(x)*(cut.hood?.015:.011)
        vec.z+=.006*core*s(z,.051,.122)*bell((h-.235)/.17)
      }
      if(cut.hemInset){
        // Taper the fronts and side seams together. Ease out at the ribs
        // and leave the sleeves independent of the waist measurement.
        const dart=(cut.waistInset||0)*bell((h-.126)/.124)
        const pull=.001*(cut.hemInset*(1-s(y,low+.038,hip+.162))+dart)*core
        vec.x-=pull*x/radius
        vec.z-=pull*.21*(z-.027)/radius
      }
      if(cut.hemSweep){
        // Flare only below the natural waist. Move pockets, flaps and the
        // shell together before taking the seated and contact snapshots.
        const spread=cut.hemSweep*.001*(1-s(y,low+.022,hip+.124))*core
        vec.x+=spread*x/radius
        vec.z+=.19*spread*(z-.027)/radius
      }
      // A raised collar needs room for the base of the neck and the
      // shoulder blades even where the ordinary torso allowance ends.
      // Apply this before binding the folded band and its seam.
      if(cut.collar){
        const upper=s(y,neck-.099,neck-.025)*(1-s(u,.058,.129))
        const back=s(.012-z,.006,.034)
        const front=s(z,.046,.073)
        vec.z+=upper*(front*.0032-back*.0096)
      }
      if(cut.finish==='top_tux'&&y>neck-.168&&u>.038&&z>.018){
        // Tuck the edge of the separate shirt bib under the satin. Its
        // outside corners previously surfaced through the shoulder roll.
        const uv=g.attributes.uv
        if(uv.getX(i)>.47&&uv.getX(i)<.592&&uv.getY(i)>.425&&uv.getY(i)<.595){
          const inside=s(u,.044,.093)*s(y,neck-.168,neck-.084)
          vec.x-=side*.014*inside
          vec.z-=.009*inside
        }
      }
      if(cut.finish==='varsity'){
        const armhole=u+.042*(1.46-y)+.095*Math.abs(z-.02)-.190
        vec.addScaledVector(off,.0041*bell(armhole/.007)*s(y,1.20,1.26)/r)
      }
      // Bridge the hollow below the bust and allow a small drop at the side seams.
      if(!a.male)vec.z+=gap*.47*s(z,.069,.130)*(1-s(h,.174,.32))
      vec.y-=core*band*edge*.0045*bell((h-.11)/.16)*Math.sin(16*x+11*z)
      if(sewn){
        // Ease falls over the waistband; the last shirt hem remains inside.
        const drop=neck-y,body=1-s(u,.155,.212)
        const tuck=.0063*bell((drop-.476+.095*x*side)/.023)
          -.0027*bell((drop-.499)/.01)+.0026*bell((drop-.539)/.006)
          -.0075*s(drop,.542,.57)
        const mag=Math.max(.03,Math.hypot(x,z-.025))
        vec.x+=body*tuck*x/mag
        vec.z+=body*tuck*(z-.025)/mag
      }
      if(outer&&y<hip+.015&&u<.272){
        skinIndex.setXYZW(i,pelvis,0,0,0)
        skinWeight.setXYZW(i,1,0,0,0)
      }
    }
    if(leg&&!contact.has(i)){
      cutLeg(a,leg,vec,off,f,h,along,cut,cloth,i)
      foldLeg(a,vec,cloth,i,cut)
    }else if(arm>0){
      let free=arm*s(along+f.length,top?.009:.047,top?.090:.158)
      if(top){
        free*=1-s(along,.154,.256)
        if(cut.shortSleeve){
          const inner=s(u-Math.abs(joint(a,side,'Arm').x),.001,.036)
          free=Math.max(free,inner*(1-s(r,.056,.075))*s(along,.018,.058)*(1-s(along,.144,.199)))
        }
      }else{
        // Keep the bespoke belt, sitting surface and exact shoe interface.
        free*=1-s(h,-.309,-.156)
        if(contact.has(i))free=0
        if(skirt){
          off.set(x,0,z-.025).normalize()
          free*=.125
        }
      }
      const t=along+.23*rel-.28*depth
      const buckling=.35*bell((t+.108)/.028)-.13*bell((t+.069)/.023)
        +.26*bell((t-.035)/.033)+.22*bell((t+.185)/.031)
      // A lightweight shirt tapers all the way from bicep to cuff. Vary
      // ease along the sleeve axis, independent of its bend and pose.
      const ease=cut.wrist?lerp(cut.wrist.ease,limbEase,s(along,-f.length+.014,.163)):limbEase
      vec.addScaledVector(off,free*ease*.001*(.91+buckling)/r)
      if(sewn){
        // A shaped cuff holds the sleeve under tension. Excess cloth
        // collects just above its ribbing and on the inside of the elbow.
        const fall=along+f.length
        const bend=fall-.29*depth+.14*rel
        const gather=.0064*bell((fall-.086)/.036)+.0033*bell((bend-.112)/.014)
          -.0019*bell((bend-.129)/.011)+.0027*bell((bend-.152)/.022)
        const welt=.0022*bell((fall-.007)/.01)-.0021*bell((fall-.052)/.009)
        vec.addScaledVector(off,free*(gather+welt)/r)

      }
      if(cut.finish==='cherry'){
        const puff=s(along,.038,.105)*(1-s(along,.158,.216))
        const peak=bell((along-.137)/.047)
        const pinch=1-s(along,.046,.10)
        vec.addScaledVector(off,arm*(.016*puff+.006*peak-.003*pinch)/r)
        vec.addScaledVector(f.up,.014*arm*(1-s(along,.06,.207)))
      }
      if(cut.wrist){
        // Bring the facing and the outside of the cuff in together. The
        // shirt block already includes the cloth at the wrist.
        const pinch=1-s(along+f.length,.036,.171)
        vec.addScaledVector(off,-cut.wrist.taper*pinch)
      }
      if(cut.cuffFit){
        // Grade around the upper-arm axis, keeping the opening length,
        // facing and stripes together. The underarm sits inside the torso
        // X envelope, so use the actual sleeve weights there.
        let sleeveWeight=0
        for(let j=i*4;j<i*4+4;j++)if(armBones[skinIndex.array[j]])sleeveWeight+=skinWeight.array[j]
        const alongArm=f.up.dot(off.subVectors(vec,f.pivot))
        off.addScaledVector(f.up,-alongArm)
        const taper=1-s(alongArm,.121,.211)
        vec.addScaledVector(off,-cut.cuffFit*taper*s(sleeveWeight,.1,.64))
      }
    }
    // Apply local girths after grading the pattern. Otherwise cutLeg
    // restores its stock width and a thickened knee can outgrow the cloth.
    if(!top)a.fitLeg?.(vec,cut)
    // Sleeve stripes have their own cross section. The old frame follows
    // the fold bisector, which drifts at the bend. Use an orthonormal
    // frame after sleeve ease, with positive X pointing out on both arms.
    if(sleeve){
      const panel=panels?.[x>0?1:0]||f
      off.subVectors(panels?off.set(x,y,z):vec,panel.pivot)
      const up=off.dot(panel.down)
      const h=off.dot(panel.axis)
      // A horizontal knit stripe uses just one rigid forearm frame. A
      // longitudinal panel takes the curve through the elbow onto the arm.
      const band=cut.sleevePanel==='band'
      const axis=band?f.down:bendAxis.lerpVectors(panel.down,panel.up,s(h,-.08,.082)).normalize()
      const across=f.across.crossVectors(f.front,axis).normalize()
      const around=f.around.crossVectors(axis,across)
      const lateral=-side*off.dot(across),depth=off.dot(around)
      // The two resting forearms have different rakes. Cut each stripe
      // on one plane, then let the bones carry both edges through a pose.
      const course=side>0?.193*lateral+.428*depth:.116*lateral+.498*depth
      let weight=0
      for(let j=i*4;j<i*4+4;j++)if(armBones[skinIndex.array[j]])weight+=skinWeight.array[j]
      const level=cut.wrist?up+f.length:band?up+course:up
      sleeve.setXYZW(i,level,lateral,depth,weight)
    }
    p.setXYZ(i,vec.x,vec.y,vec.z)
    if(outer&&y<hip+.308&&u<.265)rows.push(i)
  }
  if(top&&(cut.sleeve||cut.finish==='cherry')){
    relaxPattern(g,13,(x,y,z)=>{
      const panel=s(z,.039,.121)*(1-s(Math.abs(x),.10,.16))*s(y,neck-.373,neck-.299)
        *(1-s(y,neck-.16,neck-.116))
      const arm=s(Math.abs(x),.179,.247)*(1-s(Math.abs(x),.312,.375))
      return Math.max(arm*.63,panel*.92)
    })
  }
  if(cut.waistInset){
    relaxPattern(g,5,(x,y,z)=>{
      const side=s(Math.abs(x),.086,.15)*(1-s(Math.abs(x),.189,.23))
      const dart=side*(1-s(y,hip+.168,hip+.286))*s(y,low+.005,low+.045)
      const sleeve=cut.wrist?s(Math.abs(x),.18,.246)*(1-s(Math.abs(x),.48,.552)):0
      return Math.max(dart,.89*sleeve)
    })
  }
  if(cut.structured)pressFront(g,neck,a.config.build||0)
  if(top&&cut.cut==='blouse'){
    // Take the point off the end of the dart. Relax across welded UV
    // seams but keep the zip tape, hem, armholes and neckline in place.
    relaxPattern(g,11,(x,y,z)=>s(z,.066,.117)*s(Math.abs(x),.012,.056)*
      (1-s(Math.abs(x),.147,.186))*s(y,neck-.291,neck-.228)*(1-s(y,neck-.178,neck-.095)))
  }
  if(cut.relax){
    relaxPattern(g,cut.relax)
    // Set the warp direction on the pressed panel. A rib projected from
    // the uneven source cage would zigzag at every other side-seam vertex.
    origin.copyArray(p.array)
  }
  garmentSculpt(a,g,cut.id,indices,top?null:contact)
  if(top&&a.config.watch==='classic'&&!cut.sleeveless&&!cut.shortSleeve)exposeWrist(a,g,indices,frames[0])
  if(cut.sleeveIsland)setSleeves(g,indices,frames,cut.sleeveIsland)
  else if(sewn)setSleeves(g,indices,frames,[0,.705])
  if(cut.finish==='top_tux')mountCuffs(a,mesh,4)
  if(top)bindElbows(a,g,cut)
  // Snapshot both poses after shaping. Restoring a pre-press hem would
  // undo the tailored waist the first time the character stood back up.
  const span=cut.fullTank?hipSpan(a):0
  for(let k=0;k<rows.length;k++){
    const i=rows[k],x=p.getX(i),y=p.getY(i),z=p.getZ(i)
    rows[k]=[i,x,y,z,...seatHem(a,x,y,z,low,a.male&&cut.lapel,span)]
  }
  cloth.needsUpdate=origin.needsUpdate=p.needsUpdate=true
  if(outer)skinIndex.needsUpdate=skinWeight.needsUpdate=true
  g.computeVertexNormals()
  const elbows=top&&!cut.sleeveless&&!cut.shortSleeve?
    ['Left','Right'].map((side,k)=>elbowPlane(a,side,frames[1-k])):null
  return {p,g,linen,rows,mesh,elbows}
}

// Work from the sewn openings rather than a global height. The arm
// rotates about the shoulder, so only the length inside the sleeve
// should be inset. The taper vanishes before the visible cuff edge.
function fitSleeves(actor,cloth){
  const body=actor.root.getObjectByName('body').geometry
  const p=body.attributes.position,q=cloth.attributes.position
  const hidden=new Uint8Array(p.count)
  const v=new Vector3(),offset=new Vector3()
  for(const {neck,hem,row} of cloth.userData.openings){
    if(neck||hem)continue
    const side=Math.sign(q.getX(row[0])),a=joint(actor,side,'Arm')
    const axis=joint(actor,side,'ForeArm').clone().sub(a).normalize()
    const rim=Math.min(...row.map(i=>v.fromBufferAttribute(q,i).sub(a).dot(axis)))
    if(rim<.046)continue
    for(let i=0;i<p.count;i++){
      if(p.getX(i)*side<Math.abs(a.x)-.033)continue
      v.fromBufferAttribute(p,i)
      const h=offset.subVectors(v,a).dot(axis)
      if(h<=0||h>=rim)continue
      offset.addScaledVector(axis,-h)
      const r=offset.length()
      // The shortest point on the opening sets a conservative limit
      // even for an angled cuff. Keep 18 mm of visible overlap inside.
      if(h>.009&&h<rim-.018&&r<.072)hidden[i]=1
      const w=s(h,0,.04)*(1-s(h,rim-.029,rim))*(1-s(r,.057,.084))
      if(!w)continue
      v.addScaledVector(offset,-.30*w)
      p.setXYZ(i,v.x,v.y,v.z)
    }
  }
  // Cull only triangles whose three corners are inside the sleeve.
  // The visible strip near the cuff uses the tapered inset above.
  const ix=body.index.array,kept=[]
  for(let i=0;i<ix.length;i+=3){
    const a=ix[i],b=ix[i+1],c=ix[i+2]
    if(hidden[a]&&hidden[b]&&hidden[c])continue
    kept.push(a,b,c)
  }
  body.setIndex(kept)
  p.needsUpdate=true
}

export function tailor(a,garment,bottom){
  // Keep a metric copy of each cut before the adaptive hem / cuff splits.
  // The same interpolation on both surfaces lets one Blender sculpt fit all builds.
  for(const m of [garment,bottom]){
    const key=m.name.slice(8),block=a.atelier?.get('shape_'+key)
    const p=m.geometry.attributes.position
    const points=block&&block.header.original===p.count?block.array(Int16Array,0,p.count*3):null
    m.geometry.userData.pattern=points?{points:Float32Array.from(points,u=>u/16000),base:p.count}:
      !a.atelier?{points:p.array.slice(),base:p.count}:null
  }
  const lower=lowerCut(a.config)
  if(lower.pleat==='box'){
    // A short lining under the box pleats stops inside the turned hem.
    subdivide(a,bottom,.016,3,(x,y,z)=>y-.669)
  }else if(lower.closed){
    subdivide(a,bottom,.016,3)
  }else if(legCut(lower)){
    const cut=lower.aboveKnee
    const plane=cut?(x,y,z)=>y-legOpening(a,lower,x,z):null
    subdivide(a,bottom,cut?.016:.021,3,plane)
  }
  const upper=garments[a.config.clothes[0]]
  if(upper.cropBelow||upper.sleeve){
    const neck=a.rest.Neck.point.y,hem=neck-upper.cropBelow
    const cuff=upper.sleeve&&cuffSeam(a)
    subdivide(a,garment,.015,2,(x,y,z)=>{
      let edge=upper.cropBelow?y-hem+.93*Math.max(0,Math.abs(x)-.219):1
      if(cuff)edge=Math.min(edge,cuff(x,y,z))
      return upper.neckShape?Math.min(edge,neckAllowance(upper.neckShape,neck,x,y,z)):edge
    })
  }
  else if(upper.finish==='varsity')subdivide(a,garment,.015,2)
  else if(upper.cut==='blouse'||upper.wrist)subdivide(a,garment,.017,2)
  else subdivide(a,garment,.017,2)
  if(upper.neckShape)restoreShoulder(a,a.root.getObjectByName('body').geometry,upper)
  if(upper.sleeve)longSleeves(a,garment.geometry,openings(garment.geometry,upper),upper.sleeve)
  a.fabric=[prepare(a,garment,true),prepare(a,bottom,false)]
  finishEdges(a,garment)
  if(upper.shortSleeve)fitSleeves(a,garment.geometry)
  a.lap=null
  a.contactCache=new Map()
  a.gathered=false
  resetClearance(a)
}

function flex(a,key){
  return s(a.bones[key].quaternion.angleTo(a.rest[key].q),.07,1.96)
}

// Resolve a forearm's bend in the sleeve's own bind frame. Using the
// forearm axis removes axial twist. Shoulder turns and camera rotation
// cannot move a crease from the inner elbow onto the outside.
function elbowPlane(a,side,f){
  const key=side+'ForeArm',bone=a.bones[key],{w,q}=a.rest[key]
  const parent=w.clone().multiply(q.clone().invert())
  const local=f.down.clone().negate().applyQuaternion(w.clone().invert())
  const lateral=f.cross.clone().multiplyScalar(side==='Left'?1:-1)
  const forward=new Vector3().crossVectors(f.axis,f.cross)
  const direction=new Vector3()
  return (axes,offset,bend)=>{
    direction.copy(local).applyQuaternion(bone.quaternion).applyQuaternion(parent).add(f.up)
    const weight=s(bend,.025,.277)
    const x=weight*direction.dot(lateral)
    const y=1-weight+weight*direction.dot(forward)
    const r=Math.hypot(x,y)
    axes.setComponent(offset,r>.001?x/r:0)
    axes.setComponent(offset+1,r>.001?y/r:1)
  }
}

// A compressive displacement is calculated on the posed surface. Map it
// back through the blended skinning transform, preserving the original
// weights, UV seams and lighting normals throughout the seated pose.
function pressLap(a,lower,seated){
  if(lowerCut(a.config).paired)return
  const {mesh,p,g}=lower
  if(seated&&!a.lap){
    const hip=a.rest.Hips.point,point=new Vector3(),delta=new Vector3()
    a.lap=[]
    a.root.updateMatrixWorld(true)
    const toRest=unskin(mesh)
    for(const i of new Set(g.index.array)){
      const height=hip.y-p.getY(i)
      if(p.getX(i)<.003||height<.074||height>.421)continue
      mesh.getVertexPosition(i,point)
      const x=point.x,y=point.y-hip.y,z=point.z-hip.z
      const contact=s(height,.078,.157)*(1-s(height,.234,.411))
        *s(x,.01,.099)*(1-s(z,.020,.182))*s(y,-.065,.075)
      if(!contact)continue
      const dx=contact*s(x,.108,.195)*(a.male?.038:.030)
      const dz=contact*(a.male?.035:.029)
      toRest(i,delta.set(-dx,-contact*.010,dz)).clampLength(0,.064)
      point.fromBufferAttribute(p,i)
      a.lap.push([i,point.x,point.y,point.z,point.x+delta.x,point.y+delta.y,point.z+delta.z])
    }
  }
  const k=seated?4:1
  for(const row of a.lap||[])p.setXYZ(row[0],row[k],row[k+1],row[k+2])
  p.needsUpdate=true
  g.computeVertexNormals()
}

// Resolve the hem against a depth map of the actual posed thighs. A single
// high point mustn't leave a sharp peak, so share corrections along the
// grain first, then along a circular row around the waistband. The gathered
// seam stays on the cloth side of contact, even on a wide trouser leg.
function followLap(a,top,lower){
  if(!top.rows.length||top.lapLift||lowerCut(a.config).closed)return
  const hip=a.rest.Hips.point
  const field=new Surface(hip,new Vector3(0,1,0),.56,141)
  a.root.updateMatrixWorld(true)
  field.add(lower.mesh,p=>p.y<hip.y-.048&&p.y>hip.y-.42)
  const size=72,band=new Float32Array(size),floor=band.slice().fill(Infinity)
  const q=new Vector3(),d=new Vector3(),transform=unskin(top.mesh)
  const arrival=x=>size*(.5+Math.atan2(x[4],x[6]-.024)/(Math.PI*2))
  for(const row of top.rows){
    const i=Math.round(arrival(row))%size
    floor[i]=Math.min(floor[i],row[5])
  }
  for(const row of top.rows){
    const i=Math.round(arrival(row))%size
    if(row[5]>floor[i]+.021)continue
    top.mesh.getVertexPosition(row[0],q)
    const dz=q.z-hip.z
    if(dz<-.044)continue
    const gap=field.gap(q)
    if(!Number.isFinite(gap))continue
    // A bent-up leg also has a far face above the lap. Cap the slide
    // at the hip crease to keep the belt under the front panel.
    const height=Math.min(hip.y+.152-q.y,Math.min(.078,.010-gap))
    band[i]=Math.max(band[i],height*s(dz,-.044,.031))
  }
  const wrap=i=>(i+size)%size
  const lid=band.slice()
  for(let i=0;i<size;i++)for(let j=-6;j<=6;j++)
    lid[i]=Math.max(lid[i],band[wrap(i+j)]*bell(j/4.6))
  for(let pass=0;pass<3;pass++){
    const sample=lid.slice()
    for(let i=0;i<size;i++)lid[i]=.5*sample[i]+.25*(sample[wrap(i-1)]+sample[wrap(i+1)])
  }
  const {fullTank,lapel}=garments[a.config.clothes[0]]
  const shaped=a.male&&lapel,span=fullTank?hipSpan(a):0
  if(shaped){
    // Share the *final height* across the adjoining panels, not just
    // the raw clearance correction. An isolated high point on a knee
    // then lifts the neighbouring cloth without pulling the seam down.
    const floorLift=lid.slice()
    for(let i=0;i<size;i++){
      if(!Number.isFinite(floor[i]))continue
      let sum=0,weight=0
      for(let j=-9;j<=9;j++){
        const k=wrap(i+j)
        if(!Number.isFinite(floor[k]))continue
        const w=bell(j/5.7)
        sum+=w*(floor[k]+floorLift[k])
        weight+=w
      }
      lid[i]=Math.max(lid[i],sum/weight-floor[i])
    }
  }
  for(const row of top.rows){
    const t=arrival(row),i=Math.floor(t)
    const weight=shaped?1-s(row[2],hip.y-.092,hip.y+.201):1-s(row[5],hip.y+.02,hip.y+.281)
    const tuck=span?s(Math.abs(row[4]),.017,.073)*(1-s(row[4]/span,.122,.192)):1
    const lift=lerp(lid[wrap(i)],lid[wrap(i+1)],t-i)*weight*tuck
    if(lift<.0001)continue
    const r=Math.max(.081,Math.hypot(row[4],row[6]-.024))
    transform(row[0],d.set(.048*row[4]/r,1,.048*(row[6]-.024)/r).multiplyScalar(lift))
    row[4]+=d.x;row[5]+=d.y;row[6]+=d.z
    top.p.setXYZ(row[0],row[4],row[5],row[6])
  }
  top.lapLift=true
}

export function foldCloth(a,seated){
  const [top,lower]=a.fabric
  if(seated!==a.gathered){
    if(a.lining)lower.g.setIndex(seated?a.lining.full:a.lining.trimmed)
    pressLap(a,lower,seated)
    const k=seated?4:1
    for(const row of top.rows)top.p.setXYZ(row[0],row[k],row[k+1],row[k+2])
    if(seated)followLap(a,top,lower)
    a.gathered=seated
    if(top.rows.length){
      top.p.needsUpdate=true
      top.g.computeVertexNormals()
      settleDetails(a.edging)
    }
    settleDetails(a.welts)
  }
  const lean=flex(a,'Spine')*6
  top.linen.set(flex(a,'LeftForeArm'),flex(a,'RightForeArm'),+seated,lean)
  if(top.elbows){
    const axes=top.mesh.material.userData.bendAxes.value
    top.elbows[0](axes,0,top.linen.x)
    top.elbows[1](axes,2,top.linen.y)
  }
  lower.linen.set(flex(a,'LeftLeg'),flex(a,'RightLeg'),+seated,lean)
}
