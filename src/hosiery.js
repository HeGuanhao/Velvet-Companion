import * as T from 'three'

const {lerp,smoothstep}=T.MathUtils
const tau=2*Math.PI

// Slice the actual shaped leg, including the vertices hidden by the shoe
// proxy. A different cross-section is used at every band of the stocking.
function calfSections(a,p,side){
  const edges=[]
  const seen=new Set()
  for(let i=0;i<a.baseIndex.length;i+=3){
    const ix=a.baseIndex
    if(side*p.getX(ix[i])<0||p.getY(ix[i])>.31)continue
    for(let j=0;j<3;j++){
      let u=ix[i+j],v=ix[i+(j+1)%3]
      if(p.getY(u)>p.getY(v))[u,v]=[v,u]
      const k=u*p.count+v
      if(seen.has(k)||p.getY(v)<.081||p.getY(u)>.235)continue
      edges.push([u,v])
      seen.add(k)
    }
  }
  return (x,y,z,n)=>{
    const cuts=[]
    for(const [u,v] of edges){
      if(p.getY(u)>y||p.getY(v)<=y)continue
      const t=(y-p.getY(u))/(p.getY(v)-p.getY(u))
      const dx=lerp(p.getX(u),p.getX(v),t)-x
      const dz=lerp(p.getZ(u),p.getZ(v),t)-z
      const angle=Math.atan2(dx,dz)
      cuts.push({angle:angle<0?angle+tau:angle,r:Math.hypot(dx,dz)})
    }
    if(cuts.length<4)return
    cuts.sort((a,b)=>a.angle-b.angle)
    cuts.unshift({angle:cuts.at(-1).angle-tau,r:cuts.at(-1).r})
    cuts.push({angle:cuts[1].angle+tau,r:cuts[1].r})
    const radii=new Float32Array(n)
    for(let i=0,k=1;i<n;i++){
      const angle=i*tau/n
      while(k+1<cuts.length&&cuts[k].angle<angle)k++
      const l=cuts[k-1],r=cuts[k]
      const span=r.angle-l.angle
      if(span>1.15)return
      // Intersect a ray with the straight chord between the two cuts.
      const den=l.r*Math.sin(angle-l.angle)+r.r*Math.sin(r.angle-angle)
      radii[i]=span<1e-6||den<1e-8?l.r:l.r*r.r*Math.sin(span)/den
    }
    return radii
  }
}

function stocking(block){
  const {columns,points:n,elements}=block.header
  const original=Float32Array.from(block.array(Int16Array,0,n*3),v=>v/128)
  const indices=block.array(Uint16Array,n*6,elements)
  const g=new T.BufferGeometry()
  g.setIndex([...indices,...Uint16Array.from(indices,i=>i+n)])
  g.setAttribute('position',new T.BufferAttribute(new Float32Array(n*6),3))
  g.setAttribute('skinIndex',new T.BufferAttribute(new Uint16Array(n*8),4))
  g.setAttribute('skinWeight',new T.BufferAttribute(new Float32Array(n*8),4))
  const uv=[]
  for(let i=0;i<2*n;i++)uv.push((i%columns)/columns,original[i%n*3+1])
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  const mat=new T.MeshStandardMaterial({roughness:.91,side:T.DoubleSide})
  mat.customProgramCacheKey=()=>'velvet-combed-knit'
  mat.onBeforeCompile=s=>{
    s.vertexShader='varying float row;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nrow=uv.y;')
    s.fragmentShader='varying float row;\n'+s.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      float pick=cos(row*7.6)*(1.-smoothstep(.15,.49,fwidth(row)));
      float hem=1.-smoothstep(.36,1.45,abs(row-189.8));
      float rim=1.-smoothstep(.12,.63,abs(row-210.2));
      diffuseColor.rgb*=(.92+.061*pick)*(1.-.126*hem-.19*rim);
    `)
  }
  const mesh=new T.SkinnedMesh(g,mat)
  mesh.userData.original=original
  mesh.name='ribbed-socks'
  mesh.frustumCulled=false
  mesh.castShadow=mesh.receiveShadow=true
  return mesh
}

export function fitKnit(a,proxy,body,long,neck){
  const block=a.atelier?.get('knit')
  if(!block)return
  proxy.material.visible=long
  if(a.stocking)a.stocking.visible=!long
  if(long)return
  const mesh=a.stocking??=stocking(block)
  if(mesh.parent!==a.footwear)a.footwear.add(mesh)
  mesh.bind(body.skeleton,body.bindMatrix)
  mesh.material.color.copy(proxy.material.color)
  const {columns,points:n}=block.header
  const {original}=mesh.userData
  const {position,skinIndex,skinWeight}=mesh.geometry.attributes
  const scale=a.male?1:.864
  const skin=body.geometry.attributes.position
  for(let leg=0;leg<2;leg++){
    const key=leg?'Left':'Right',s=leg?1:-1
    const foot=a.avatar.bones.indexOf(a.bones[key+'Foot'])
    const calf=a.avatar.bones.indexOf(a.bones[key+'Leg'])
    const ankle=a.rest[key+'Foot'].point,knee=a.rest[key+'Leg'].point
    const section=calfSections(a,skin,s)
    for(let j=0;j<n;j+=columns){
      const h=original[j*3+1]
      const y=lerp(ankle.y+(h-84)*.001*scale,a.male?.22:.209,(h-68)/145*((h-68)/145)**2)
      const weight=smoothstep(h,Math.max(neck-13,118),Math.max(158,neck+20))
      const slope=(y-ankle.y)/(knee.y-ankle.y)
      const x=lerp(ankle.x,lerp(ankle.x,knee.x,slope),weight)
      const z=lerp(ankle.z-.009*scale,lerp(ankle.z,knee.z,slope),weight)
      const outline=weight>0?section(x,y,z,columns):null
      const grip=smoothstep(h,77,162)
      for(let i=0;i<columns;i++){
        const at=n*leg+j+i
        const dx=original[3*(j+i)],dz=original[3*(j+i)+2],r=Math.hypot(dx,dz)
        const core=Math.hypot(dx*1.05,dz*1.19)*scale*.001
        const extent=outline?lerp(core,outline[i]+(r-30)*scale*.001,weight):core
        position.setXYZ(at,x+extent*dx/r,y,z+extent*dz/r)
        skinIndex.setXYZW(at,foot,calf,0,0)
        skinWeight.setXYZW(at,1-grip,grip,0,0)
      }
    }
  }
  for(const at of [position,skinIndex,skinWeight])at.needsUpdate=true
  mesh.geometry.computeVertexNormals()
}
