import {BufferAttribute,MathUtils,Quaternion,Vector3} from 'three'
import {relaxPattern} from './subdivide.js'

const {lerp,smoothstep:s}=MathUtils
const bell=x=>Math.exp(-x*x)
const v=()=>new Vector3()

// A scan inherits the body's very short elbow falloff. The fabric on the
// inside has to travel farther along the seam than the cloth over the bone.
// Use the bend bisector in the fitted rest pose, independent of UV cuts.
export function bindElbows(actor,g,cut={}){
  // Continuous tailored panels can fold narrow triangles back into the
  // sleeve. Separate sleeve islands already have their own seam shaping.
  const press=g.userData.pressedSleeve=!!cut.lapel&&!cut.sleeveIsland&&!cut.shortSleeve&&!cut.sleeveless
  if(cut.sleeveless||cut.shortSleeve)return
  if(press){
    const left=actor.rest.LeftForeArm.point,right=actor.rest.RightForeArm.point
    relaxPattern(g,4,(x,y,z)=>{
      const e=x>0?left:right
      const radius2=(x-e.x)**2+(y-e.y)**2+(z-e.z)**2
      return 1-s(radius2,.0081,.0256)
    })
  }
  const {position:p,skinIndex:ids,skinWeight:w}=g.attributes
  const q=v()
  for(const side of ['Left','Right']){
    const joint=key=>actor.rest[side+key].point
    const elbow=joint('ForeArm')
    const upper=joint('Arm').clone().sub(elbow),lower=joint('Hand').clone().sub(elbow)
    const span=Math.min(upper.length(),lower.length())
    upper.normalize();lower.normalize()
    const axis=v().subVectors(upper,lower).normalize()
    const inside=v().addVectors(upper,lower).normalize()
    const across=v().crossVectors(axis,inside)
    const arm=actor.avatar.bones.indexOf(actor.bones[side+'Arm'])
    const fore=actor.avatar.bones.indexOf(actor.bones[side+'ForeArm'])
    for(let i=0;i<p.count;i++){
      q.fromBufferAttribute(p,i).sub(elbow)
      if(q.lengthSq()>.045)continue
      const h=q.dot(axis)
      if(Math.abs(h)>=span*.63)continue
      let a=0,b=0,u=0,z=0,x=0,y=0
      for(let j=0;j<4;j++){
        const bone=ids.getComponent(i,j),weight=w.getComponent(i,j)
        if(bone===arm)a+=weight
        else if(bone===fore)b+=weight
        else if(weight>u){z=u;y=x;u=weight;x=bone}
        else if(weight>z){z=weight;y=bone}
      }
      const share=a+b
      if(share<=.58)continue
      // Keep a low slope at the crook, with zero slope at both ends.
      // A tight cubic here turns the lining inside out in deep flexion.
      // The forearm rotates inward when the hand rests on the hip.
      // Measure the room required on the sides of a loose sleeve too.
      const depth=Math.max(0,q.dot(inside)+.018),lateral=q.dot(across)*.92
      const radius=Math.sqrt(depth*depth+lateral*lateral)
      // Narrow the transition on the compressed side after pressing.
      // Both cuts still need the same clearance along the outer seam.
      const width=span*lerp(press?.26:.29,.56,s(radius,.005,.096))
      const d=MathUtils.clamp(h/width,-1,1)
      const ease=.5+d*(.6+d*d*(.05-.15*d*d))
      const blend=(1-s(Math.abs(h)/span,.51,.63))*s(share,.58,.89)
      const t=lerp(a/share,ease,blend)
      // Fade out chest influence along the upper arm. A loose underarm
      // sits near the chest in bind space even when it belongs to the sleeve.
      const reach=q.dot(upper)/span
      const keep=1-blend*(1-s(reach,.55,.75))
      const other=(u+z)>0?Math.max(0,1-share)*keep:0
      if(t>=1&&keep===1)continue
      const rest=other/(u+z||1)
      ids.setXYZW(i,arm,fore,x,y)
      w.setXYZW(i,t*(1-other),(1-t)*(1-other),u*rest,z*rest)
    }
  }
  ids.needsUpdate=w.needsUpdate=true
}

// Cut the front and the back separately. Positive values are retained
// fabric. Use the same curve to unmask just the newly exposed shoulder.
export function neckAllowance(shape,neck,x,y,z){
  const front=s(z,-.021,.064)
  if(shape==='cloud'||shape==='cocoa'){
    // A soft lowered neckline across the shoulder. Fade out at the
    // sleeve to retain a closed garment when raising either arm.
    // The diagonal fold sits over a complete sleeve. Ease the cut back
    // before it reaches the shortest side of the cap, even on slim builds.
    const fall=shape==='cloud'?.085+.016*front:.083+.017*front+x*(.045+.05*front)
    const drop=lerp(fall,.088,s(Math.abs(x),.139,.206))
    return neck-y-drop*(1-s(Math.abs(x),.228,.265))
  }
  const width=shape==='slant'?.14:.092
  const fromCentre=Math.abs(x-(shape==='slant'?.049:0))
  const side=1-s(fromCentre,width-.049,width+.049)
  const drop=shape==='slant'
    ?lerp(.054,.078,front)+.315*x
    :lerp(.042,.111-.016*bell((Math.abs(x)-.06)/.036),front)
  return neck-y-drop*side
}

export function restoreShoulder(actor,body,cut){
  const p=body.attributes.position,neck=actor.rest.Neck.point.y
  const inside=new Uint8Array(p.count)
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i)
    if(y<neck-.205||y>neck+.092||Math.abs(x)>(cut.edition?.278:.231))continue
    const d=neckAllowance(cut.neckShape,neck,x,y,z)
    if(d>.025)continue
    inside[i]=1
    // The cloth rolls outwards, the hidden skin turns in just below it.
    const fold=s(d,-.004,.024)
    p.setXYZ(i,x*(1-fold*.025),y-.004*fold,.021+(z-.021)*(1-.057*fold))
  }
  const faces=[]
  for(const src of [body.index.array,actor.baseIndex]){
    for(let i=0;i<src.length;i+=3){
      const a=src[i],b=src[i+1],c=src[i+2]
      if(!!(inside[a]||inside[b]||inside[c])===(src===actor.baseIndex))faces.push(a,b,c)
    }
  }
  body.setIndex(faces)
}

// Remove the turned-under return of a short cuff before attaching a
// longer piece. Otherwise the hidden inner ring creates a second edge.
export function cuffSeam(actor){
  const arms=['Right','Left'].map(side=>{
    const elbow=actor.rest[side+'ForeArm'].point
    const axis=actor.rest[side+'Arm'].point.clone().sub(elbow).normalize()
    return {elbow,axis}
  })
  const q=v()
  return (x,y,z)=>{
    const {axis,elbow}=arms[x<0?0:1]
    // A wider chest can reach the same X as the cuff. Restrict the
    // cutting plane to the upper arm cylinder, otherwise an accidental
    // hole in the bodice is also extruded into a sleeve.
    const h=axis.dot(q.set(x,y,z).sub(elbow))
    const radius=q.addScaledVector(axis,-h).length()
    return Math.max(.17-Math.abs(x),radius-.072,h-.146)
  }
}

// Continue the original sleeve opening along each fitted elbow and wrist.
// Reuse the first ring verbatim. Rotating its frame through the elbow
// keeps the inside seam on the same side even when the arms are asymmetric.
export function longSleeves(actor,g,loops,style){
  const {position:p,skinWeight:sw,skinIndex:si,uv}=g.attributes
  const xyz=Array.from(p.array),joints=Array.from(si.array),weights=Array.from(sw.array)
  const triangles=Array.from(g.index.array),tex=Array.from(uv.array)
  const body=actor.root.getObjectByName('body').geometry
  const skin=body.attributes.position
  const covered=new Uint8Array(skin.count)
  const wide=style==='lantern',slim=style==='fitted'
  const count=34
  for(const {row,neck,hem} of loops){
    if(neck||hem)continue
    const ring=row.map(i=>v().fromBufferAttribute(p,i))
    const size=ring.length
    const mid=ring.reduce((q,pt)=>q.add(pt),v()).multiplyScalar(1/size)
    const side=mid.x<0?'Right':'Left'
    const joint=name=>actor.rest[side+name].point
    const elbow=joint('ForeArm'),wrist=joint('Hand')
    const bone=name=>actor.avatar.bones.indexOf(actor.bones[side+name])
    const arm=bone('Arm'),fore=bone('ForeArm')
    const down=elbow.clone().sub(mid).normalize(),out=wrist.clone().sub(elbow).normalize()
    const first=mid.distanceTo(elbow),last=elbow.distanceTo(wrist)
    const length=first+last+(slim?.001:wide?-.009:.006)
    const rest=ring.map(pt=>{
      const q=pt.clone().sub(mid),h=down.dot(q)
      q.addScaledVector(down,-h)
      return {h,r:q.length(),radial:q.normalize()}
    })
    const forward=v().crossVectors(rest[0].radial,rest[1].radial).dot(down)>0
    let prev=row
    for(let k=1;k<=count;k++){
      const t=k/count,d=t*length,along=d-first
      const elbowBlend=s(along,-.045,.045)
      const axis=v().lerpVectors(down,out,elbowBlend).normalize()
      const frame=new Quaternion().setFromUnitVectors(down,axis)
      const centre=elbow.clone().addScaledVector(down,along*(1-elbowBlend)).addScaledVector(out,along*elbowBlend)
      const next=[]
      for(let n=0;n<size;n++){
        const {radial,r,h}=rest[n],dir=radial.clone().applyQuaternion(frame)
        const turn=Math.atan2(radial.z,radial.x*(mid.x>0?1:-1)+.025)
        const fall=s(along,.012,last)
        const cuff=s(length-d,wide?.038:.017,wide?.072:.057)
        const free=lerp(slim?.038:wide?.046:.041,slim?.024:wide?.035:.037,fall)
        const puff=wide?(.012*bell((fall-.67)/.39)+.0049*Math.cos(turn*8+1.7*fall)*s(fall,.24,.78)):0
        const radius=lerp(wide?.031:slim?.025:.037,free+puff,cuff)
        const crease=along+.34*dir.z*r+.017*dir.y
        const fold=(.0036*bell((crease-.026)/.014)-.0027*bell((crease+.005)/.014)
          +.0028*bell((crease+.031)/.016))*(.75+.21*dir.z)
        const press=1-s(t,0,.34)
        const q=centre.clone().addScaledVector(axis,h*press)
          .addScaledVector(dir,lerp(radius+fold,r,press))
        next.push(xyz.length/3)
        xyz.push(q.x,q.y,q.z)
        tex.push(.25+n/size*.49,.037+d*1.24)
        joints.push(arm,fore,0,0)
        weights.push(1-elbowBlend,elbowBlend,0,0)
      }
      for(let n=0;n<size;n++){
        const k=(n+1)%size,a=prev[n],b=prev[k],c=next[n],e=next[k]
        if(forward)triangles.push(a,b,c,b,e,c)
        else triangles.push(a,c,b,b,c,e)
      }
      prev=next
    }
    // Only remove covered arm faces. Keep a taper into each cuff and
    // preserve the entire hand, including the thumb base.
    const shoulder=joint('Arm'),upper=elbow.clone().sub(shoulder).normalize(),delta=v()
    for(let i=0;i<skin.count;i++){
      if(skin.getX(i)*Math.sign(mid.x)<Math.abs(shoulder.x)-.014)continue
      delta.fromBufferAttribute(skin,i).sub(elbow)
      const h=delta.dot(out),dir=h<0?upper:out
      const axial=dir.dot(delta)
      if(axial<-.219||axial>last+.008)continue
      delta.addScaledVector(dir,-axial)
      if(delta.length()>.078)continue
      if(axial<last-.022)covered[i]=1
      // The watch fitting restores an exposed strip of this forearm.
      // Leave its original section intact for the shared cuff pass.
      const watch=actor.config.watch==='classic'&&side==='Right'
      const w=watch?.27*(1-s(axial,last-.11,last-.071)):.27*(1-s(axial,last-.028,last+.004))
      skin.setXYZ(i,skin.getX(i)-delta.x*w,skin.getY(i)-delta.y*w,skin.getZ(i)-delta.z*w)
    }
  }
  if(g.userData.pattern){
    // Sleeve extensions have no source block. Give the added wrist rows
    // their own coordinates instead of borrowing a point from the bodice.
    const origin=g.userData.pattern.points,extended=new Float32Array(xyz)
    extended.set(origin)
    g.userData.pattern.points=extended
  }
  const kept=[],idx=body.index.array
  for(let j=0;j<idx.length;j+=3){
    const a=idx[j],b=idx[j+1],c=idx[j+2]
    if(!covered[a]||!covered[b]||!covered[c])kept.push(a,b,c)
  }
  body.setIndex(kept)
  skin.needsUpdate=true
  // g is the temporary refined pattern owned by this dress call.
  for(const [attr,data,size,Type] of [
    ['position',xyz,3,Float32Array],['uv',tex,2,Float32Array],
    ['skinIndex',joints,4,Uint16Array],['skinWeight',weights,4,Float32Array]
  ])g.setAttribute(attr,new BufferAttribute(new Type(data),size))
  g.setIndex(triangles)
  delete g.userData.openings
}
