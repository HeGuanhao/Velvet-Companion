import * as T from 'three'

// Paired outer rims, in welded cage space. Adjacent rings move at different
// rates. The lash root and upper margin belong to the same ring throughout.
const top=[6844,6841,6838,6785,6784,6790,6793,6796,6799]
const bottom=[6837,6834,6831,6828,6825,6820,6817,6814,6811]
const smooth=T.MathUtils.smoothstep,lerp=T.MathUtils.lerp

function attr(geometry,key){
  const n=geometry.attributes.position.count
  let a=geometry.attributes[key]
  if(!a)geometry.setAttribute(key,a=new T.BufferAttribute(new Float32Array(n*3),3))
  a.array.fill(0)
  a.needsUpdate=true
  return a
}

// Solve against the current eye opening, including personalised lids. The
// original expression stays in the shared morph table. These two attributes
// correct its end point and the shading of the folded skin.
export function eyelids(actor,body){
  const g=body.geometry
  const correction=attr(g,'lidShift')
  attr(g,'lidTurn')
  const p=g.attributes.position,uv=g.attributes.uv
  for(const sign of [-1,1]){
    const channel=body.morphTargetDictionary[sign>0?'eyeBlinkLeft':'eyeBlinkRight']
    const blink=g.morphAttributes.position[channel]
    if(!blink)continue
    const anchor=key=>actor.vertexIds.indexOf(sign===1?key:key-6784)
    const rows=top.map((id,j)=>{
      const i=anchor(id),l=anchor(bottom[j])
      const x=p.getX(i)*sign
      const V=1058.4-uv.getY(i)*2048
      // Keep a small overlap just inside the water line. Attenuate it
      // near the canthi, where the upper and lower rims already join.
      const w=smooth(j,-1,2)*(1-smooth(j,5,9))
      const dy=(p.getY(l)-p.getY(i)+.00061*w)
      const gz=(p.getZ(l)-p.getZ(i))*.57+.00044*w
      return {x,V,dy,gz,w,by:blink.getY(i),bz:blink.getZ(i)}
    })
    for(let i=0;i<p.count;i++){
      const y=uv.getX(i)*2048,r=(1058.4-uv.getY(i)*2048)*sign
      const x=p.getX(i)*sign
      if(y<1693||y>1736||x<.009||r<43||r>96||p.getY(i)<actor.eyeY-.025)continue
      let j=0
      while(j<rows.length-2&&rows[j+1].x<x)j++
      const a=rows[j],b=rows[j+1],t=T.MathUtils.clamp((x-a.x)/Math.max(.0001,b.x-a.x),0,1)
      const w=lerp(a.w,b.w,t)*smooth(r,46,52)*(1-smooth(r,85,90))
      const by=blink.getY(i),bz=blink.getZ(i)
      const f=by/Math.min(-.0005,lerp(a.by,b.by,t))
      if(by<-.000015){
        const dy=(lerp(a.dy,b.dy,t)-lerp(a.by,b.by,t))*f
        const dz=(lerp(a.gz,b.gz,t)-lerp(a.bz,b.bz,t))*f-.48*bz
        correction.setXYZ(i,0,w*dy,w*dz)
      }else if(y>1720){
        const v=w*(1-smooth(y,1726,1736))
        correction.setXYZ(i,0,.00087*v,.000094*v)
      }
    }
  }
}

export function transferLid(map,source,mesh){
  const geo=map.geometry
  const g=source.attributes.lidShift
  if(!g)return
  const dest=attr(geo,'lidShift')
  for(let i=0;i<map.originals.length;i++)dest.copyAt(i,g,map.originals[i])
  for(const {a,b,id} of map.edges){
    dest.setXYZ(id,0,.5*(g.getY(a)+g.getY(b)),.5*(g.getZ(a)+g.getZ(b)))
  }
  // Capture the correct smooth normals at closure. Reusing the wide-open
  // normals here would leave a dark wedge pointing out of the eyelid.
  const turn=attr(geo,'lidTurn'),p=geo.attributes.position,n=geo.attributes.normal
  const index=geo.index.array,closed=p.array.slice()
  for(const name of ['eyeBlinkLeft','eyeBlinkRight']){
    const target=geo.morphAttributes.position[mesh.morphTargetDictionary[name]]
    if(!target)continue
    for(let j=0;j<closed.length;j++)closed[j]+=target.array[j]
  }
  for(let j=0;j<closed.length;j++)closed[j]+=dest.array[j]
  const normal=new T.Vector3(),edge=new T.Vector3(),pt=new T.Vector3()
  const uv=geo.attributes.uv,fac=new Float32Array(p.count)
  for(let i=0;i<fac.length;i++){
    const u=uv.getX(i)*2048,v=Math.abs(uv.getY(i)*2048-1058.4)
    if(u<1691||u>1733||v<42||v>94)continue
    fac[i]=smooth(v,42,54)*(1-smooth(v,81,94))*smooth(u,1691,1701)*(1-smooth(u,1718,1733))
  }
  const add=i=>{
    turn.array[3*i]+=normal.x;turn.array[3*i+1]+=normal.y;turn.array[3*i+2]+=normal.z
  }
  for(let j=0;j<index.length;j+=3){
    const a=index[j],b=index[j+1],c=index[j+2]
    if(!(fac[a]||fac[b]||fac[c]))continue
    pt.fromArray(closed,3*a)
    normal.fromArray(closed,3*b).sub(pt).cross(edge.fromArray(closed,3*c).sub(pt))
    add(a);add(b);add(c)
  }
  const cap=new T.Vector3()
  for(let i=0;i<fac.length;i++){
    if(!fac[i]){turn.setXYZ(i,0,0,0);continue}
    normal.fromBufferAttribute(turn,i).normalize()
    if(normal.z<.19)normal.set(normal.x*.55,normal.y*.48,.63).normalize()
    // A closed lid follows the convex eyeball. Suppress coarse cage
    // facets and the open crease, retaining the curvature at the corners.
    const t=uv.getY(i)*2048-1058.4
    const x=(Math.abs(t)-69.)/22
    const y=uv.getX(i)*2048-(1698.8+8.1*x*x-2.46*x)
    const roll=smooth(y,-7,-1)*(1-smooth(y,9,15))
    cap.set(-Math.sign(t)*(.29+.52*x),.28-.055*y,1).normalize()
    normal.lerp(cap,.674*roll).normalize()
    normal.sub(pt.fromBufferAttribute(n,i)).multiplyScalar(fac[i])
    turn.setXYZ(i,normal.x,normal.y,normal.z)
  }
}

export function eyelidShader(shader,mat){
  mat.userData.lids??=new T.Vector2()
  shader.uniforms.lidBlink={value:mat.userData.lids}
  shader.vertexShader='attribute vec3 lidShift,lidTurn;uniform vec2 lidBlink;\n'+shader.vertexShader
    .replace('#include <beginnormal_vertex>','#include <beginnormal_vertex>\nfloat closeEye=position.x>0.?lidBlink.x:lidBlink.y;objectNormal+=lidTurn*closeEye;')
    .replace('#include <morphtarget_vertex>','#include <morphtarget_vertex>\ntransformed+=lidShift*closeEye;')
}
