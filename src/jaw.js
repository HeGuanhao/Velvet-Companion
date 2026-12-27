import {Vector3,MathUtils} from 'three'

const {smoothstep,lerp,clamp}=MathUtils
// A matched set of MakeHuman landmarks from the chin to the angle of the
// jaw. Measure the current face, after chin length, width and fullness.
// Both sides of this character share the same underlying symmetric cage.
const landmarks=[11833,7617,7460,7691]
const bell=t=>Math.exp(-t*t)

export function shapeJaw(actor,base,position,normal){
  const strength=clamp(actor.config.detail?.jawLine||0,-1,1)
  if(!strength)return
  const ids=actor.jawLandmarks??=landmarks.map(k=>actor.vertexIds.indexOf(k))
  if(ids.some(i=>i<0))return
  const [chin,mid,angle,ear]=ids.map(id=>new Vector3().fromBufferAttribute(base,id))
  const length=chin.z-angle.z
  if(length<.026)return
  // The natural face is neutral. Soften negative values without
  // inverting the ridge, and cap the maximum projection below 4 mm.
  const gain=strength*(strength<0?.49:actor.male?.86:.8)
  const eyeY=actor.eyeY

  // Give the lateral rim a little more projection while tucking the soft
  // tissue directly beneath it. Keep the lips, ears and neck seam fixed.
  function offset(x,y,z,out){
    const u=(chin.z-z)/length,t=clamp(u,0,1)
    const side=Math.sign(x),ax=Math.abs(x)
    const bow=4*t*(1-t)
    const cx=lerp(chin.x,angle.x,t)+bow*(mid.x-(chin.x+angle.x)*.5)
    const cy=lerp(chin.y,angle.y,t)+bow*(mid.y-(chin.y+angle.y)*.5)
    const dx=ax-cx,dy=y-cy
    const zone=smoothstep(u,-.13,.36)*(1-smoothstep(u,1,1.37))*
      smoothstep(y,eyeY-.121,eyeY-.104)*(1-smoothstep(y,ear.y-.003,ear.y+.02))*
      (1-smoothstep(ax,angle.x+.011,angle.x+.021))
    const roll=bell(dx/.014)*bell(dy/.012)
    const under=bell((dx+.013)/.017)*bell((dy+.011)/.014)
    const cheek=bell((dx-.006)/.018)*bell((dy-.016)/.016)
    const corner=bell((u-.96)/.31)
    return out.set(side*((.0028+.0013*corner)*roll-.00165*cheek-.0014*under),
      .0036*under-(.00155+.0016*corner)*roll,-.0028*under-.0013*corner*roll)
      .multiplyScalar(gain*zone)
  }

  const d=new Vector3(),n=new Vector3(),aux=new Vector3(),p=new Vector3()
  const a=new Vector3(),b=new Vector3(),e=.0001
  for(let i=0;i<position.count;i++){
    const {x,y,z}=p.fromBufferAttribute(position,i)
    if(z>chin.z+length*.13||z<chin.z-length*1.37||y>ear.y+.02||
       y<eyeY-.121||Math.abs(x)>angle.x+.021)continue
    offset(x,y,z,d)
    if(!d.lengthSq())continue
    position.setXYZ(i,x+d.x,y+d.y,z+d.z)
    // Transfer the tangent planes through this local deformation. Using
    // the original normals preserves smooth shading across UV splits.
    n.fromBufferAttribute(normal,i)
    aux.set(Math.abs(n.x)<.85?1:0,Math.abs(n.x)<.85?0:1,0)
    a.crossVectors(aux,n).normalize().multiplyScalar(e)
    b.crossVectors(n,a)
    for(const t of [a,b]){
      offset(x+t.x,y+t.y,z+t.z,aux)
      t.add(aux).sub(d)
    }
    n.crossVectors(a,b).normalize()
    normal.setXYZ(i,n.x,n.y,n.z)
  }
}
