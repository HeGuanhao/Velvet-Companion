import * as T from 'three'

// The offline plate already has this view transform. Apply to the character
// only, *after* linear shading / premultiplied multisample resolve.
export function readDisplay(asset){
  if(!asset)return null
  const {size,span,slope,format,display}=asset.header
  if(format!=='RGBA8-sRGB'||display!=='sRGB'||size!==64||4*size**3!==asset.bytes.byteLength)return null
  const table=new T.Data3DTexture(asset.array(Uint8Array,0,4*size**3),size,size,size)
  table.name='Atelier • Blender display'
  table.colorSpace=T.NoColorSpace
  table.unpackAlignment=1
  table.magFilter=table.minFilter=T.LinearFilter
  table.needsUpdate=true
  return {table,params:new T.Vector3(slope,1/span,size)}
}

export function roomReflection(renderer,asset){
  if(!asset)return null
  const {width:w,height:h,space,format,luminance,rgb}=asset.header
  if(format!=='RGBA16F'||space!=='linear'||w!==2*h||w*h*8!==asset.bytes.byteLength||
    !(luminance>0)||!rgb?.every(q=>q>0))return null
  // Discount part of the warm wall colour in the reflected contribution.
  // Keep the chroma of the window, parquet and soft furnishing relative to
  // one another. Never apply a view transform to scene-referred radiance.
  const source=asset.array(Uint16Array,0,w*h*4)
  const data=new Uint16Array(source.length)
  const gains=rgb.map(c=>Math.min(2.,Math.max(.5,(luminance/c)**.72))*.46/luminance)
  const {toHalfFloat,fromHalfFloat}=T.DataUtils
  for(let i=0;i<data.length;i+=4){
    for(let j=0;j<3;j++)data[i+j]=toHalfFloat(fromHalfFloat(source[i+j])*gains[j])
    data[i+3]=source[i+3]
  }
  const eq=new T.DataTexture(data,w,h,T.RGBAFormat,T.HalfFloatType)
  eq.name='Atelier • Linear incident light'
  eq.mapping=T.EquirectangularReflectionMapping
  eq.colorSpace=T.LinearSRGBColorSpace
  eq.magFilter=eq.minFilter=T.LinearFilter
  eq.needsUpdate=true
  const gen=new T.PMREMGenerator(renderer)
  try{return gen.fromEquirectangular(eq)}
  finally{gen.dispose();eq.dispose()}
}
