import * as T from 'three'

// Satin binding, expressed in millimetres from the centre of the knot.
// The selvages are separate rows in the cloth surface with a rolled edge.
const silk=new T.MeshStandardMaterial({color:0x232129,roughness:.69,
  metalness:.13,vertexColors:true,side:T.DoubleSide,envMapIntensity:1.12})
export function makeBow(){
  const positions=[],colours=[],indices=[],edges=[]
  function strip(length,width,point){
    const base=positions.length/3
    for(let i=0;i<=length;i++){
      const t=i/length
      for(let j=0;j<=width;j++){
        const v=2*j/width-1
        const edge=Math.abs(v)
        const cord=Math.max(0,(edge-.86)/.14)
        const [x,y,z,luma]=point(t,v)
        positions.push(x,y,z-.85*Math.sin(cord*Math.PI))
        const tone=luma*(1-.19*cord)
        colours.push(tone,.985*tone,.963*tone)
        const id=positions.length/3-1
        if(i&&(j===0||j===width))edges.push([id-width-1,id])
        if(j&&(i===0||i===length))edges.push([id-1,id])
        if(i&&j){
          const a=base+i*(width+1)+j,b=a-width-1
          indices.push(a,b,b-1,a,b-1,a-1)
        }
      }
    }
  }
  for(const s of [-1,1]){
    // Returning the back edge to the knot creates a real loop in profile.
    strip(74,29,(t,v)=>{
      const angle=t*Math.PI
      const h=Math.sin(angle),r=Math.sin(2*angle)
      const width=11+13*Math.sin(h*1.7)**1.4
      const twist=v*2.39+r*.45+s*.36
      const x=1+(64+2*s)*h**.78+1.9*v*h-2.22*v**6*h**5
      const y=2*h+v*width+3*h*r+2*s*h+1.64*Math.sin(v*3.32+h*3.12)
      const z=16*r+10*h+4.6*Math.sin(twist*2)*(1-.55*h)+v*(4*r+3*s*h)
      return [s*x,y,z,.68+.17*h-.156*Math.cos(twist*2)]
    })
    // One end hangs over the middle of the half-pony, the shorter
    // tail opens to the other side. Both ends have a folded square hem.
    strip(66,34,(t,v)=>{
      const f=Math.sin(Math.PI*t)
      const w=11+10*Math.sin(t*2.1)+3*t
      const a=-.12+.42*Math.sin(t*3.51+.38*s)
      const x=6+(s>0?53:14)*t+11*f+v*w*Math.cos(a)
      const y=-4-t*(165-37*s)-(3+f*2)*v
      const hem=Math.exp(-((t-.978)**2)/.000052)
      const z=-6-17*t-4*f-4*Math.sin(t*5)+v*w*Math.sin(a)-2.9*Math.cos(v*3+4*t)-hem*.63
      return [s*x,y,z,.73+.093*t-.09*Math.cos(v*3+4*t)-.071*hem]
    })
  }
  strip(44,20,(t,v)=>{
    const a=t*2*Math.PI
    const f=Math.cos(v*5.7+1.34*Math.sin(a))
    return [v*(12.3+.86*Math.cos(a)),Math.sin(a)*(15.1+1.7*f)+v*1.85,
      Math.cos(a)*(19+1.26*f)-4,.88+.094*f]
  })
  const geometry=new T.BufferGeometry()
  geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3))
  geometry.setAttribute('color',new T.Float32BufferAttribute(colours,3))
  geometry.setIndex(indices)
  geometry.computeVertexNormals()
  // Back surface and bound edge, 0.55 mm thick, including the fly ends.
  const n=positions.length/3
  const normals=geometry.attributes.normal
  for(let i=0;i<n;i++){
    const k=i*3
    positions.push(positions[k]-.55*normals.getX(i),positions[k+1]-.55*normals.getY(i),positions[k+2]-.55*normals.getZ(i))
    colours.push(colours[k]*.994,colours[k+1]*.994,colours[k+2]*.994)
  }
  for(let i=0,end=indices.length;i<end;i+=3)
    indices.push(n+indices[i],n+indices[i+2],n+indices[i+1])
  for(const [a,b] of edges)indices.push(a,b,a+n,b,b+n,a+n)
  geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3))
  geometry.setAttribute('color',new T.Float32BufferAttribute(colours,3))
  geometry.setIndex(indices)
  geometry.computeVertexNormals()
  const bow=new T.Mesh(geometry,silk)
  bow.name='half-up-satin'
  return bow
}
export function placeBow(actor,attach){
  if(actor.config.hair!=='flow_half'){
    if(actor.ribbon){
      actor.ribbon.removeFromParent()
      actor.ribbon.children[0].geometry.dispose()
      actor.ribbon=null
    }
    return
  }
  if(!actor.ribbon){
    actor.ribbon=new T.Group()
    actor.ribbon.add(makeBow())
  }
  attach(actor.ribbon,'Head')
  alignBow(actor)
}
export function alignBow(actor){
  const bow=actor.ribbon.children[0]
  const {headFit,volume}=actor.hair.material.uniforms
  const v=volume.value
  bow.position.set(0,27*headFit.value.y+3*v,-217-20*v)
  bow.rotation.z=-.033
}
