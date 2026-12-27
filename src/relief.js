import * as T from 'three'

// Linear data, never colour-managed. A mip chain filters the pore field first
// and then the small folds. Both heads use the same local facial UV bounds.
const maps=new WeakMap()
export function reliefMap(asset){
  if(!asset)return null
  if(maps.has(asset))return maps.get(asset)
  const {size}=asset.header
  const map=new T.DataTexture(asset.array(Uint8Array,0,size*size*4),size,size)
  map.minFilter=T.LinearMipmapLinearFilter
  map.magFilter=T.LinearFilter
  map.generateMipmaps=true
  map.anisotropy=4
  map.needsUpdate=true
  maps.set(asset,map)
  return map
}

// Sample red at a vertex for the pronounced fold, never the individual pores.
// Baked units are millimetres. Use the same UV frame as the GPU.
export function reliefSurface(asset,geometry){
  const {size,scale,offset}=asset.header
  const pixels=asset.array(Uint8Array,0,size*size*4)
  const p=geometry.attributes.position,n=geometry.attributes.normal,uv=geometry.attributes.uv
  const directions=n.array.slice(),weight=new Float32Array(p.count)
  for(let i=0;i<p.count;i++){
    const x=(uv.getY(i)*2048-offset[0])*scale-.5,y=(uv.getX(i)*2048-offset[1])*scale-.5
    if(x<1||y<1||x>=size-2||y>=size-2)continue
    const a=Math.floor(x),b=Math.floor(y),tx=x-a,ty=y-b,k=(a+b*size)*4
    const lower=pixels[k]+tx*(pixels[k+4]-pixels[k])
    const l=k+4*size, upper=pixels[l]+tx*(pixels[l+4]-pixels[l])
    const h=(lower+(upper-lower)*ty-128)/191250
    if(Math.abs(h)<.000008)continue
    // Reduce spurious facet highlights across the tear trough. The
    // screen-space gradient takes over the fine slope at this transition.
    const under=T.MathUtils.smoothstep(uv.getX(i)*2048,1723,1731)
      *(1-T.MathUtils.smoothstep(uv.getX(i)*2048,1741,1748))
    weight[i]=Math.min(.79,Math.abs(h)*3890)*(1-.77*under)
    p.setXYZ(i,p.getX(i)+n.getX(i)*h,p.getY(i)+n.getY(i)*h,p.getZ(i)+n.getZ(i)*h)
  }
  geometry.computeVertexNormals()
  const normal=new T.Vector3(),base=new T.Vector3()
  for(let i=0;i<p.count;i++){
    normal.fromBufferAttribute(n,i)
    base.fromArray(directions,3*i).lerp(normal,weight[i]).normalize()
    n.setXYZ(i,base.x,base.y,base.z)
  }
  p.needsUpdate=n.needsUpdate=true
}
