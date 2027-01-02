import * as T from 'three'
import {contourLOD} from './contour.js'
import {controls} from './library.js'
import {build,sculpt,bindSurface,weld,mask} from './surface.js'
import {closeup,projectedFace} from './portrait.js'
import {uniforms,paint,flesh,eyes,cornea,bristles} from './finish.js'
import {cap,setHair,setBrows} from './groom.js'

function assemble(a,asset){
  const u=uniforms(),group=new T.Group()
  group.name='Velvet · '+asset.meta.character
  const cast={group,asset,u,palette:{},parts:[],near:false}
  const make=(k,mat)=>{
    const part=cast[k]=build(a,asset,k,mat,group)
    cast.parts.push(part)
  }
  const standard=(color,roughness)=>new T.MeshStandardMaterial({color,roughness,side:T.DoubleSide})
  make('skin',flesh(u))
  make('face',flesh(u))
  make('eye',eyes(u))
  make('cornea',cornea(u))
  cast.cornea.mesh.renderOrder=1
  make('teeth',standard('#4e2e29',.86))
  make('brow',bristles(u,true))
  make('lash',bristles(u,false))
  make('tear',standard('#834237',.35))
  make('roots',cap(u))
  return cast
}
function release(c){
  c.group.removeFromParent()
  c.contour?.geo.dispose()
  for(const part of c.parts){
    part.geo.dispose()
    for(const slot of part.levels||[])slot.fine.dispose()
    part.mesh.material.dispose()
    part.mesh.customDepthMaterial?.dispose()
  }
}

export function sculptCast(a,fit=false){
  const c=a.model
  if(!c)return
  const look=a.config,values=controls(look,c.asset.meta)
  const key=JSON.stringify([look.eyebrows,look.eyebrowDensity,...Object.values(values)])
  if(fit)bindSurface(a,c,values)
  if(fit||key!==c.sculptKey){
    c.sculptKey=key
    for(const part of c.parts){
      if(part===c.skin)continue
      sculpt(part,c.asset,values)
    }
    setBrows(c,look)
    c.face.generation=(c.face.generation||0)+1
    const width=1.+.068*values.headWidth,height=1.+.061*values.headHeight
    c.u.cut.value.set(width,height,values.foreheadSlope*5.95+values.foreheadHeight*2.3,c.u.cut.value.w)
    weld(c)
    if(c.near)closeup(c.face,c.level)
  }
  paint(c,look)
}

export function dressCast(a){
  const asset=a.library?.[+a.male]
  if(!asset)return
  if(a.model?.asset!==asset){
    if(a.model)release(a.model)
    a.model=assemble(a,asset)
    a.root.add(a.model.group)
  }
  const c=a.model,body=a.avatar.body
  for(const part of c.parts)part.mesh.bind(body.skeleton,body.bindMatrix)
  // The original mesh owns the skeleton (and children such as glasses).
  // Exclude just its own draws, including shadows, not its descendants.
  body.layers.disableAll()
  a.handProbes=a.digitProbes=null
  a.detailMesh.mesh.visible=false
  for(const child of a.root.children)if(/^(eyes|teeth|tongue|eyebrows|eyelashes)-/.test(child.name))child.visible=false
  sculptCast(a,true)
  c.ears=asset.meta.ear.map(i=>asset.cut.map[i])
}

export function animateCast(a){
  const c=a.model
  if(!c)return
  mask(a,c)
  const body=a.avatar.body,dict=body.morphTargetDictionary,values=body.morphTargetInfluences
  const read=name=>values[dict[name]]||0
  const cues={
    blinkL:read('eyeBlinkLeft'),blinkR:read('eyeBlinkRight'),
    smile:Math.max(0,read('mouthSmile')-.108)*.86,inner:read('browInnerUpLeft'),lift:read('browOuterUpRight'),
    cheek:read('mouthDimple'),squintL:read('eyeSquintLeft')*.61,squintR:read('eyeSquintRight')*.61
  }
  const gaze=a.eyes.material.userData.gaze
  if(gaze)c.u.gaze.value.set(T.MathUtils.clamp(gaze.x*370,-3.6,3.6),T.MathUtils.clamp(gaze.y*380,-2.9,2.9))
  for(const part of c.parts){
    for(let k=0;k<part.influences.length;k++)
      part.mesh.morphTargetInfluences[k]=cues[part.influences[k]]
  }
}

// Use physical framebuffer pixels, including the desktop companion, paired
// poses and saved pictures. Panning off the face releases the expensive tier.
export function castLOD(a,camera,pixels,shoeOnly,pitch){
  const c=a.model
  const span=shoeOnly?0:projectedFace(a,camera,pixels)
  // Normal single-character framing stays in the subdivided range.
  // The full two-level master is retained at portrait and eye distance.
  // A high-resolution desktop image can be supersampled before display.
  // Hysteresis prevents a breathing or nodding pose toggling detail.
  const level=span>(c.level===2?116:137)?2:span>(c.near?31:43)?1:0
  if(level!==c.level){
    closeup(c.face,level)
    c.level=level
    c.near=level>0
  }
  c.span=span
  c.u.near.value=T.MathUtils.smoothstep(span,89,206)
  a.detailMesh.mesh.visible=false
  a.detailMesh.projectedWidth=span
  for(const part of c.parts)part.mesh.visible=part===c.skin||!shoeOnly
  c.lash.mesh.visible=span>36&&!!a.config.eyelashes
  c.tear.mesh.visible=span>56
  c.cornea.mesh.visible=span>43
  c.brow.mesh.visible=span>0&&!!a.config.eyebrows
  c.teeth.mesh.visible=span>45
  contourLOD(c,pitch??span/.157)
  setHair(a,c,shoeOnly)
}
export function tintCast(a,look){
  const c=a.model
  if(!c)return
  paint(c,look)
  c.brow.mesh.material.opacity=Math.min(.92,(look.eyebrowDensity??1)*.57)
}
