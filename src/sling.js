// Fitted shoulder strap. Trace the clothing once in its rest pose, then
// skin a short ribbon to the torso and both moving case rings. Coordinates
// here are metres in avatar space, except for the Blender ring positions.
import {BufferGeometry,Float32BufferAttribute,Mesh,MeshStandardMaterial,Matrix4,
  DoubleSide,Vector3,MathUtils,DynamicDrawUsage} from 'three'
import {handSamples,handSurface} from './contacts.js'
import {Surface} from './surface.js'
import {wornUpper} from './shirts.js'

const v=(...q)=>new Vector3(...q)
const {lerp,clamp,smoothstep}=MathUtils
const webbing=new MeshStandardMaterial({name:'indigo twill',color:0x303e54,
  side:DoubleSide,roughness:.78,metalness:.055})
webbing.onBeforeCompile=shader=>{
  shader.vertexShader='varying vec2 web;\n'+shader.vertexShader.replace('#include <begin_vertex>',
    '#include <begin_vertex>\nweb=uv;')
  shader.fragmentShader='varying vec2 web;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
    #include <color_fragment>
    float selvedge=min(web.x,1.-web.x);
    float px=max(.001,fwidth(web.x));
    float ridge=1.-smoothstep(.018,.051+px,abs(selvedge-.079));
    float stitch=smoothstep(.11,.21,fract(web.y*165.));
    float grain=sin(web.y*3695.+web.x*44.)*(1.-smoothstep(.00015,.0011,fwidth(web.y)));
    diffuseColor.rgb*=.94+.081*grain+.19*ridge+.32*ridge*stitch;
  `)
}

const leather=webbing.clone()
leather.name='chocolate leather'
leather.color.setHex(0x43262a)
leather.roughness=.47
leather.onBeforeCompile=webbing.onBeforeCompile

function fitRoute(a){
  const hip=a.rest.Hips.point.y,neck=a.rest.Neck.point.y
  const shoulder=-Math.abs(a.rest.RightArm.point.x)*(a.male?.579:.65)
  const body=handSurface(a)
  const triangles=a.model?.asset.cut.body??a.baseIndex
  const layers=[{geometry:{attributes:body.geometry.attributes,
    index:{array:triangles,count:triangles.length}}},...wornUpper(a),a.fabric[1].mesh]
  // The skin under a cut-out or open jacket must also support the strap.
  function depth(sign){
    const patch=new Surface(v(0,(hip+neck)*.5,0),v(0,0,sign),.79,187)
    for(const layer of layers)patch.add(layer,p=>Math.abs(p.x)<.238&&
      p.y>hip+.018&&p.y<neck+.05,false)
    const sample=v()
    return (x,y)=>-patch.gap(sample.set(x,y,0))
  }
  const front=depth(1),back=depth(-1)
  // Sweep a supporting tangent from the chest over the shoulder. A collar
  // or raised shoulder seam can change the radius for each outfit.
  const cap=[]
  for(let i=0;i<=22;i++){
    const t=i/11-1,theta=t*1.33
    const x=shoulder+(.024-.007*t)*t*t
    const dir=v(0,Math.cos(theta),-Math.sin(theta))
    let best=-Infinity,at=v(x,neck-.016,.025)
    for(let y=neck-.104;y<neck+.035;y+=.0035)for(const dx of [-.011,0,.011]){
      const z=t>0?-back(x+dx,y):front(x+dx,y)
      if(!Number.isFinite(z))continue
      const score=y*dir.y+z*dir.z
      if(score>best){at.set(x,y,z);best=score}
    }
    cap.push({at:at.addScaledVector(dir,.008),dir})
  }
  const wide=a.male?.169:.145
  const side=Math.max(wide,...[.05,.094,.139].map(dy=>{
    let x=wide
    while(x<.213&&front(x,hip+dy)>-.024)x+=.004
    return x
  }))
  // Align the inside plane of the case to the fullest diagonal across
  // waist, trouser waistband and hem. A cropped top needs less clearance.
  const moon=a.config.handbag==='crescent'
  const yaw=moon?(a.male?.842:.71):a.male?.585:.448,nx=Math.sin(yaw),nz=Math.cos(yaw)
  let distance=wide-.003
  for(let x=.037;x<side;x+=.006)for(let dy=.024;dy<.157;dy+=.009){
    const z=front(x,hip+dy)
    if(Number.isFinite(z))distance=Math.max(distance,nx*x+nz*z)
  }
  distance=clamp(distance+.034,.168,.259)
  const anchor=v(nx*distance+.004,hip+(moon?.023:.066),nz*distance+.007)
  const path=[...cap]
  for(const sign of [1,-1]){
    const query=sign===1?front:back
    const start=sign===1?cap[0]:cap.at(-1)
    const end=sign===1?anchor.x-.074*nz:side*.71
    const bottom=hip+(sign===1?.164:.197)
    for(let i=1;i<=21;i++){
      const u=i/21
      const x=lerp(start.at.x,end,u)
      const y=lerp(start.at.y,bottom,u)
      let z=.04
      for(const dx of [-.014,0,.014])for(const dy of [-.01,0,.01])
        z=Math.max(z,query(x+dx,y+dy))
      const at=v(x,y,sign*(z+.008))
      const dir=v(0,0,sign)
      if(sign===1)path.unshift({at,dir})
      else path.push({at,dir})
    }
  }
  // Tension spans the hollows between two raised points. Do not carry
  // the outline of a button or a cleavage seam into the weave.
  for(let i=0;i<14;i++){
    for(let k=1;k<path.length-1;k++){
      const {at,dir}=path[k]
      const chord=path[k-1].at.clone().lerp(path[k+1].at,.5).sub(at)
      const inward=Math.min(0,chord.dot(dir))
      at.addScaledVector(chord,.54).addScaledVector(dir,-inward*.485)
    }
  }
  // Keep track of which two torso bones act on each support.
  const bones=['Hips','Spine','Spine1','Spine2','RightShoulder'].map(key=>{
    const {point,w}=a.rest[key]
    return {bone:a.bones[key],y:point.y,inv:new Matrix4().makeRotationFromQuaternion(w)
      .setPosition(point).invert(),matrix:new Matrix4()}
  })
  for(const node of path){
    const y=node.at.y
    let i=0
    while(i<3&&y>bones[i+1].y)i++
    node.low=bones[i].matrix
    node.high=bones[i+1].matrix
    node.mix=clamp((y-bones[i].y)/(bones[i+1].y-bones[i].y),0,1)*(i===3?.68:1)
  }
  return {path,side,bones,yaw,anchor}
}

// Cloth silhouettes can change after lowering the arms. Sample the two
// edges on the posed garment once per pose. Cache only scalar clearances,
// so a nod or a turn continues to follow the animated spine each frame.
function poseClearance(a,points,normals){
  const hip=a.rest.Hips.point.y,neck=a.rest.Neck.point.y
  const front=new Surface(v(0,hip+.29,0),v(0,0,1),.86,161)
  const back=new Surface(v(0,hip+.29,0),v(0,0,-1),.86,161)
  const top=new Surface(v(-.112,neck,0),v(0,1,0),.63,134)
  // Fit the return run around the flank, not across the near sleeve.
  const side=new Surface(v(.14,hip+.17,0),v(1,0,0),.58,128)
  const near=p=>p.y>hip+.055&&p.y<neck+.032&&Math.abs(p.x)<(a.male?.218:.174)
  for(const mesh of [handSurface(a),...wornUpper(a)]){
    front.add(mesh,near)
    back.add(mesh,near)
    top.add(mesh,p=>near(p)&&p.y>neck-.177&&p.x<-.052)
    side.add(mesh,p=>p.x>.03&&p.x<.232&&p.y>hip+.025&&p.y<hip+.31)
  }
  const push=new Float32Array(points.length),q=v(),right=v()
  for(let i=2;i<points.length-1;i++){
    const normal=normals[i]
    const patch=normal.x>.64?side:normal.y>.712?top:normal.z>0?front:back
    right.subVectors(points[i+1],points[i-1]).cross(normal).normalize()
    let gap=Infinity
    for(const s of [-.011,0,.011])gap=Math.min(gap,patch.gap(q.copy(points[i]).addScaledVector(right,s)))
    push[i]=clamp((.005-gap)/Math.max(.55,normal.dot(patch.n)),0,.041)
  }
  for(let pass=0;pass<8;pass++)for(let i=1;i<push.length-1;i++)
    push[i]=Math.max(push[i],.487*(push[i-1]+push[i+1]))
  return push
}

// The rigid case should rest against the trouser waistband or jacket.
// Ignore sleeves that overlap the panel in this projection. Measurements
// on the rear face are made in the bag's local millimetres.
function panelOffset(a,bag){
  const hip=a.rest.Hips.point.y
  const panel=new Surface(bag.position,v(0,0,1).transformDirection(bag.matrix),.33,89)
  const body=handSurface(a)
  for(const mesh of [body,...wornUpper(a),a.fabric[1].mesh]){
    const {skinIndex:ids,skinWeight:weights}=mesh.geometry.attributes
    const arms=mesh.skeleton?.bones.map(b=>/Arm|Hand|Finger/.test(b.name))||[]
    panel.add(mesh,(p,i)=>{
      if(p.y<hip-.14||p.y>hip+.26||p.x<-.16||p.x>.245)return false
      if(!ids)return true
      let influence=0
      for(let j=i*4;j<i*4+4;j++)if(arms[ids.array[j]])influence+=weights.array[j]
      return influence<.22
    })
  }
  let gap=Infinity
  const sample=v()
  for(let x=-92;x<=92;x+=6)for(let y=-58;y<=58;y+=6){
    gap=Math.min(gap,panel.gap(sample.set(x,y,-26).applyMatrix4(bag.matrix)))
  }
  let offset=Number.isFinite(gap)?clamp(.009-gap,-.05,.04):0
  // A palm resting on the hip becomes the support for the rear panel.
  // Sample its posed vertices directly so fingers cannot pierce the case.
  if(a.config.pose==='hip'){
    const inv=bag.matrix.clone().invert()
    for(const [i] of handSamples(a,'LeftHand')){
      handSurface(a).getVertexPosition(i,sample).applyMatrix4(inv)
      if(Math.abs(sample.x)<(a.config.handbag==='crescent'?126:108)&&Math.abs(sample.y)<80)
        offset=Math.max(offset,(sample.z+34)*.001)
    }
  }
  return offset
}

export function fitSling(a,bag){
  const {path,side,bones,yaw,anchor}=fitRoute(a)
  bag.userData.flank=side
  const span=6,n=path.length+2*span
  const points=Array.from({length:n},()=>v()),normals=points.map(()=>v())
  const geo=new BufferGeometry(),indices=[]
  const attr=(size)=>new Float32BufferAttribute(new Float32Array(n*2*size),size).setUsage(DynamicDrawUsage)
  const pos=attr(3),norm=attr(3),uv=attr(2)
  for(let i=0;i<n-1;i++){
    const j=i*2
    indices.push(j,j+1,j+2,j+2,j+1,j+3)
  }
  geo.setAttribute('position',pos)
  geo.setAttribute('normal',norm)
  geo.setAttribute('uv',uv)
  geo.setIndex(indices)
  const moon=a.config.handbag==='crescent'
  const strap=new Mesh(geo,moon?leather:webbing)
  strap.name='shoulder-strap'
  strap.frustumCulled=false
  bag.add(strap)
  const tmp=v(),prev=v(),tangent=v(),across=v(),outer=v()
  const front=v(),back=v(),bend=v(),sidePoint=v()
  const rootInv=new Matrix4(),local=new Matrix4(),offsets=new Map(),panels=new Map()
  return ()=>{
    rootInv.copy(a.root.matrixWorld).invert()
    for(const b of bones)b.matrix.multiplyMatrices(rootInv,b.bone.matrixWorld).multiply(b.inv)
    const seat=a.gathered,lift=a.fitting?.bagLift||0
    const key=a.config.pose||'idle'
    bag.rotation.set(seat?-.11:.03,seat?1.23:yaw,-.05,'YXZ')
    if(seat)bag.position.set(side+.039,a.rest.Hips.point.y+.054,.082)
    else{
      bag.position.copy(anchor).applyMatrix4(bones[1].matrix)
      if(key==='hip')bag.position.add(tmp.set(-.017,.031,0))
      bag.updateMatrix()
      if(!panels.has(key))panels.set(key,panelOffset(a,bag))
      bag.position.addScaledVector(tmp.set(0,0,1).transformDirection(bag.matrix),panels.get(key))
        .add(tmp.set(.004*lift,.016*lift,.013*lift))
    }
    bag.rotation.z-=lift*.074
    bag.updateMatrix()
    local.copy(bag.matrix).invert()
    for(let i=0;i<path.length;i++){
      const {at,dir,low,high,mix}=path[i]
      points[span+i].copy(at).applyMatrix4(low).lerp(tmp.copy(at).applyMatrix4(high),mix)
      normals[span+i].copy(dir).transformDirection(low).lerp(tmp.copy(dir).transformDirection(high),mix).normalize()
    }
    front.set(-86,78,-7).applyMatrix4(bag.matrix)
    back.set(86,78,-7).applyMatrix4(bag.matrix)
    // A straight, taut run from the buckle to the first point of contact
    // avoids a kink where the strap leaves the chest, especially when seated.
    const end=span+(seat?12:8)
    for(let j=0;j<end;j++){
      const t=j/end
      const target=tmp.copy(front).lerp(points[end],t)
      if(j>=span)target.z=Math.max(target.z,points[j].z)
      points[j].copy(target)
      normals[j].copy(normals[end])
    }
    const last=n-1-span-4,p0=points[last]
    sidePoint.set(side-.002,a.rest.Hips.point.y+.171,-.039).applyMatrix4(bones[1].matrix)
    bend.copy(back).add(tmp.set(-.003,.028,seat?-.053:-.083))
    for(let i=last+1;i<n;i++){
      const t=(i-last)/(n-1-last),u=1-t
      points[i].copy(p0).multiplyScalar(u**3).addScaledVector(sidePoint,3*t*u*u)
        .addScaledVector(bend,3*u*t*t).addScaledVector(back,t**3)
      normals[i].set(1,0,0).lerp(normals[last],u*u).normalize()
    }
    // Distribute small bends over several stitches instead of leaving
    // a sharp elbow where the floating end meets a skinned support.
    for(let pass=0;pass<6;pass++)for(let i=1;i<n-1;i++){
      if(i>span+14&&i<last-4)continue
      const q=points[i]
      const shift=tmp.copy(points[i-1]).lerp(points[i+1],.5).sub(q)
      q.addScaledVector(shift,.46)
    }
    if(!offsets.has(key))offsets.set(key,poseClearance(a,points,normals))
    const margin=offsets.get(key)
    for(let i=1;i<n-1;i++)points[i].addScaledVector(normals[i],margin[i])
    let run=0
    prev.set(0,0,0)
    for(let i=0;i<n;i++){
      if(i)run+=points[i].distanceTo(points[i-1])
      tangent.subVectors(points[Math.min(i+1,n-1)],points[Math.max(i-1,0)]).normalize()
      across.crossVectors(tangent,normals[i])
      if(across.lengthSq()<1e-5)across.copy(prev)
      if(across.dot(prev)<0)across.negate()
      across.normalize()
      if(i)across.lerp(prev,.27).normalize()
      prev.copy(across)
      outer.crossVectors(across,tangent).normalize().transformDirection(local)
      const half=moon?.0053:.007+.004*smoothstep(Math.min(i,n-1-i),0,5)
      for(let j=0;j<2;j++){
        const index=i*2+j
        tmp.copy(points[i]).addScaledVector(across,(2*j-1)*half).applyMatrix4(local)
        pos.setXYZ(index,tmp.x,tmp.y,tmp.z)
        norm.setXYZ(index,outer.x,outer.y,outer.z)
        uv.setXY(index,j,run)
      }
    }
    pos.needsUpdate=norm.needsUpdate=uv.needsUpdate=true
  }
}
