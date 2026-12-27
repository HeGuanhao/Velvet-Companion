// Exercise the game camera, actual GPU shaders and the two face meshes.
// Hysteresis allows both meshes to be rendered at exactly 121 px without
// forcing internal flags or comparing two different expressions.
import {studio} from '../../src/studio.js'
import {presets} from '../../src/looks.js'
import {hair} from '../../src/catalog.js'

const sweep=[
  42,74,104,109,112,121,131,137,141,156,239,259,520,
  259,240,191,156,141,137,134,130,121,112,109,104,90,65,42
]
function compare(a,b){
  let count=0,spikes=0,sum=0
  // Ignore the background and pixels at the silhouette.
  for(let i=0;i<a.length;i+=4)if(a[i+3]===255&&b[i+3]===255){
    const d=Math.max(Math.abs(a[i]-b[i]),Math.abs(a[i+1]-b[i+1]),Math.abs(a[i+2]-b[i+2]))
    count++
    if(d>20)spikes++
    sum+=d
  }
  if(count<5000||sum/count>6||spikes/count>.04)
    throw Error('Visible face LOD change '+JSON.stringify({count,spikes,sum}))
  return {pixels:count,spikes,mean:sum/count}
}

export async function checkZoom(canvas){
  const source=structuredClone(presets)
  // Pinned-up alternatives keep the eyebrows visible during the sweep.
  source[1].hair=hair[1][5][0]
  source[0].hair=hair[0][6][0]
  canvas.style.width=canvas.style.height='500px'
  const scene=await studio(canvas,source)
  const buffer=document.createElement('canvas')
  const ctx=buffer.getContext('2d',{willReadFrequently:true})
  const sample=()=>{
    buffer.width=canvas.width
    buffer.height=canvas.height
    ctx.drawImage(canvas,0,0)
    return ctx.getImageData((canvas.width>>1)-55,(canvas.height>>1)-147,110,160).data
  }
  const results=[]
  for(const gender of [1,0]){
    const actor=scene.actors[gender],patch=actor.detailMesh,face=patch.mesh
    const blinkSlot=face.morphTargetDictionary.eyeBlinkLeft
    actor.reaction=actor.queued=null
    actor.ambient=false
    const saved=JSON.stringify(actor.config)
    // Open, fully closed and glancing, on both sides of the face.
    for(const time of [.27,gender?1.235:3.145,4.61])for(const side of [0,.56,-.62]){
      const angle=(gender?.19:-.2)+side
      scene.camera.zoom=1
      scene.draw('face',angle,time,gender)
      const base=patch.projectedWidth,blink=face.morphTargetInfluences[blinkSlot]
      if(!Number.isFinite(blink)||Math.abs(blink-Number(time>.3&&time<4))>.01)
        throw Error('Check test clock against blink timing')
      let previous=0,alpha=0,last=false,crossings=0,before,delta
      const meshes=new Set(),strands=new Set()
      for(const width of sweep){
        scene.camera.zoom=width/base
        scene.draw('face',angle,time,gender)
        const now=patch.projectedWidth,near=width>(last?108:138)
        if(!Number.isFinite(now)||Math.abs(width-now)>.28||!!patch.near!==near)
          throw Error('Unexpected face resolution at '+[gender,time,side,width,now])
        if(near!==last)crossings++
        last=near
        const opacity=actor.archStrands.visible?actor.archStrands.material.opacity:0
        if(!Number.isFinite(opacity)||opacity<0||opacity>1||width<108&&opacity>0||width>259&&opacity<.83)
          throw Error('Eyebrow coverage at '+width)
        if((width-previous)*(opacity-alpha)<-.00001)throw Error('Non-monotonic eyebrow fade')
        if(width===42&&actor.lashes.visible||width>200&&!actor.lashes.visible)
          throw Error('Eyelash coverage at '+width)
        if(Math.abs(face.morphTargetInfluences[blinkSlot]-blink)>.001)throw Error('Blink reset during zoom')
        previous=width
        alpha=opacity
        meshes.add(face.geometry.index.count/3)
        strands.add(actor.hair.geometry.instanceCount)
        if(width===121){
          if(!before)before=sample()
          else delta=compare(before,sample())
        }
      }
      if(!delta||JSON.stringify(actor.config)!==saved||crossings!==2||meshes.size!==2||strands.size!==5)
        throw Error('Unstable zoom for '+[gender,time,side])
      results.push({gender,time,side,blink,delta,crossings,triangles:[...meshes],strands:[...strands]})
    }
  }
  return {frames:sweep.length*results.length,results}
}
