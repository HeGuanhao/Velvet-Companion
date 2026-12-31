import * as T from 'three'
import {browMax} from './vanity.js'

// Project Blender arches in the same UV patch as the lids. Mipmapped coverage
// keeps the eyebrow silhouette stable at desktop scale. Independent left and
// right passes retain the small variations in direction and strand length.
const arches=new WeakMap()
export function archTexture(asset){
  if(!asset||typeof document==='undefined')return null
  if(arches.has(asset))return arches.get(asset)
  const canvas=document.createElement('canvas')
  const scale=5, span=144, height=48
  canvas.width=span*scale
  canvas.height=2*height*scale
  const ctx=canvas.getContext('2d',{willReadFrequently:true})
  ctx.scale(scale,scale)
  ctx.lineCap='round'
  ctx.lineJoin='round'
  const {count,steps,base=count}=asset.header
  const data=asset.array(Float32Array,0,count*2*(1+2*steps))
  // The same reserve of Blender hairs is packed as a second coverage
  // channel. Both densities use the same mip chain and the same cut.
  const packed=new Uint8Array(canvas.width*canvas.height*2)
  for(let layer=0;layer<2;layer++){
    const begin=layer?base:0,end=layer?count:base
    for(let side=0;side<2;side++){
      const y=side*height-1658
      let n=(side*count+begin)*(1+2*steps)
      for(let i=begin;i<end;i++){
        const width=data[n++]
        let lx=data[n++],ly=data[n++]+y
        for(let j=1;j<steps;j++){
          const x=data[n++],v=data[n++]+y
          ctx.strokeStyle='rgba(255,255,255,'+(.36+.096*Math.cos(i*2.48))+')'
          ctx.lineWidth=width*(1.79-1.32*(j/(steps-1))**2)
          ctx.beginPath()
          ctx.moveTo(lx,ly)
          ctx.lineTo(x,v)
          ctx.stroke()
          lx=x;ly=v
        }
      }
    }
    const alpha=ctx.getImageData(0,0,canvas.width,canvas.height).data
    for(let i=0;i<alpha.length/4;i++)packed[2*i+layer]=alpha[i*4+3]
  }
  const map=new T.DataTexture(packed,canvas.width,canvas.height,T.RGFormat)
  map.generateMipmaps=true
  map.minFilter=T.LinearMipmapLinearFilter
  map.magFilter=T.LinearFilter
  map.needsUpdate=true
  map.flipY=false
  map.anisotropy=4
  arches.set(asset,map)
  return map
}

export function archShader(shader,material){
  const {archMap,ink,stubble}=material.userData
  shader.uniforms.browArch=archMap
  shader.uniforms.archInk={value:ink}
  shader.uniforms.stubble=stubble
  shader.fragmentShader='uniform vec4 archInk; uniform sampler2D browArch; uniform float stubble;\n'+shader.fragmentShader
}

export const archGLSL=String.raw`
  float archRegion=smoothstep(1658.,1667.,y)*(1.-smoothstep(1699.,1706.,y))*(1.-smoothstep(132.,143.,x));
  float taper=smoothstep(14.,39.,x)*(1.-smoothstep(87.,128.,x));
  float browY=(y-1686.-2.5*taper)*1.205+1686.;
  vec2 browUV=vec2(x/144.,(browY-1658.+step(1058.4,px.y)*48.)/96.);
  float extra=clamp((archInk.a-1.)/${(browMax-1).toFixed(2)},0.,1.);
  vec2 layers=vec2(1.-extra,extra);
  float archCoverage=dot(texture2D(browArch,browUV).rg,layers);
  float browBody=dot(texture2D(browArch,browUV,2.38).rg,layers);
  float browBed=dot(texture2D(browArch,browUV,4.14).rg,layers);
  // The root wash carries the silhouette at a distance. In a portrait
  // let the actual raised hairs break it up instead of painting over gaps.
  float baseInk=browBody*.59+browBed*.36;
  baseInk*=mix(.57,1.,smoothstep(.016,.28,archCoverage));
  float archPaint=min(.957,archCoverage*.69+baseInk*(1.-.56*nearLevel))
       *archRegion*(.623+.37*taper)*smoothstep(15.,32.,x);
  // Leave gaps between the raised strands in a portrait. At distance
  // use the original mip-filtered base to avoid flickering.
  float strandRead=step(1.5,finishLevel)*nearLevel;
  archPaint*=1.-strandRead*(.27+.18*(1.-taper))*(1.-.57*extra);
  vec3 fibreColour=archInk.rgb*(.71+.39*natural+grain*.21);
  col=mix(col,fibreColour,archPaint*min(1.,archInk.a)*(1.-.246*nearLevel));
`
