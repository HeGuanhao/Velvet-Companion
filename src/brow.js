import * as T from 'three'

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
  const ctx=canvas.getContext('2d')
  ctx.scale(scale,scale)
  ctx.lineCap='round'
  ctx.lineJoin='round'
  const {count,steps}=asset.header
  const data=asset.array(Float32Array,0,count*2*(1+2*steps))
  let n=0
  for(let side=0;side<2;side++){
    const y=side*height-1658
    for(let i=0;i<count;i++){
      const width=data[n++]
      let lx=data[n++],ly=data[n++]+y
      for(let j=1;j<steps;j++){
        const x=data[n++],v=data[n++]+y
        ctx.strokeStyle='rgba(255,255,255,'+(.36+.096*Math.cos(i*2.48))+')'
        ctx.lineWidth=width*(1.68-1.14*(j/steps)**2)
        ctx.beginPath()
        ctx.moveTo(lx,ly)
        ctx.lineTo(x,v)
        ctx.stroke()
        lx=x;ly=v
      }
    }
  }
  const map=new T.CanvasTexture(canvas)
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
  float archCoverage=texture2D(browArch,browUV).a;
  float browBody=texture2D(browArch,browUV,2.38).a;
  float browBed=texture2D(browArch,browUV,4.14).a;
  // The root wash carries the silhouette at a distance. In a portrait
  // let the actual raised hairs break it up instead of painting over gaps.
  float baseInk=browBody*.597+browBed*.42;
  float archPaint=min(.96,archCoverage*.67+baseInk*(1.-.39*nearLevel))
       *archRegion*(.641+.355*taper)*smoothstep(15.,31.,x);
  vec3 fibreColour=archInk.rgb*(.71+.39*natural+grain*.21);
  col=mix(col,fibreColour,archPaint*archInk.a*(1.-.183*nearLevel));
`
