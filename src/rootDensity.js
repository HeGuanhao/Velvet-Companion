import {Data3DTexture,LinearFilter,RedFormat} from 'three'

// Bind-pose hair density in a 256 × 288 × 288 mm box centred on the head.
// One byte per cell. The same volume is shared by the body and face patch,
// and stays in head space during turns and expressions.
const nx=64,ny=72,nz=72,plane=nx*ny
// Estimate local sky visibility at two depths above each guide. Store
// the factor in the absolute value of the frame's signed drape channel,
// so it interpolates with the curl and requires no per-frame ray casts.
function shadeGuides(curves,width,steps,count,field){
  const limit=(n,max)=>Math.max(0,Math.min(max-1,Math.round(n)))
  function shade(x,y,z){
    const i=limit((x+126)/4,nx),j=limit((y+142)/4,ny),k=limit((z+230)/4,nz)
    return field[i+j*nx+k*plane]
  }
  for(let id=0;id<count;id++){
    const start=(id%512)*3*width+Math.floor(id/512)*(steps+2)
    for(let k=0;k<=steps;k++){
      const i=4*(start+k)
      const x=curves[i],y=curves[i+1],z=curves[i+2],r=curves[i+3]
      const j=i+4*width+3
      const d=(3.5+r*.67)/Math.max(1,Math.hypot(1.18*x,y,z+98))
      const a=x*1.18*d,b=y*d+1.6,c=(z+98)*d
      const cover=shade(x+a,y+b,z+c)*.62+shade(x+2*a,y+2*b,z+2*c)*.38
      const exposure=1-.5*Math.min(cover*1.51,1)
      curves[j]=Math.sign(curves[j])*exposure
      if(k===steps)curves[j+4]=curves[j]
    }
  }
}

export function rootField(curves,width,steps,count){
  const field=new Float32Array(plane*nz),tmp=new Float32Array(field.length)
  for(let id=0;id<count;id++){
    const start=(id%512)*3*width+Math.floor(id/512)*(steps+2)
    for(let k=0;k<=steps;k++){
      const i=4*(start+k)
      const x=Math.floor((curves[i]+128)/4)
      const y=Math.floor((curves[i+1]+144)/4)
      const z=Math.floor((curves[i+2]+232)/4)
      if(x<0||x>=nx||y<0||y>=ny||z<0||z>=nz)continue
      const radius=curves[i+3]
      const cell=x+y*nx+z*plane
      field[cell]=Math.min(1,field[cell]+.21*radius*radius)
    }
  }
  // A tent filter along each axis softens the contact shadow. Truncate
  // at row boundaries so a long curl on one side cannot shade the other.
  function blur(a,b,stride,length){
    const step=stride*length
    for(let origin=0;origin<a.length;origin+=step){
      const end=origin+step-2*stride
      b.fill(0,origin,origin+2*stride)
      for(let i=origin+2*stride;i<end;i++)
        b[i]=(a[i-2*stride]+4*a[i-stride]+6*a[i]+4*a[i+stride]+a[i+2*stride])/16
      b.fill(0,end,end+2*stride)
    }
  }
  for(let pass=0;pass<2;pass++){
    const a=pass?tmp:field,b=pass?field:tmp
    blur(a,b,1,nx)
    blur(b,a,nx,ny)
    blur(a,b,plane,nz)
  }
  shadeGuides(curves,width,steps,count,field)
  const data=new Uint8Array(field.length)
  for(let i=0;i<field.length;i++)data[i]=Math.round(Math.min(1,field[i]*1.62)*255)
  const texture=new Data3DTexture(data,nx,ny,nz)
  texture.format=RedFormat
  texture.magFilter=texture.minFilter=LinearFilter
  texture.needsUpdate=true
  return texture
}

export const densityShader=`
  uniform highp sampler3D hairDensity;
  uniform vec4 hairSize;
  vec3 rootPoint(vec3 pos){
    pos.x/=mix(1.,hairSize.x,smoothstep(-146.,-19.,pos.y));
    pos.y=(pos.y-10.*hairSize.z*smoothstep(31.,103.,pos.y))/mix(1.,hairSize.y,smoothstep(8.,95.,pos.y));
    pos.x/=1.+.066*hairSize.z*smoothstep(41.,78.,abs(pos.x));
    pos.z-=hairSize.w*smoothstep(23.,76.,pos.y)*smoothstep(-63.,-12.,pos.z);
    return (pos+vec3(128.,144.,232.))/vec3(256.,288.,288.);
  }
  float shadowAt(vec3 p){
    return texture(hairDensity,rootPoint(p)).r;
  }
`
