import * as T from 'three'

// Satin binding, expressed in millimetres from the centre of the knot.
// The selvages are separate rows in the cloth surface with a rolled edge.
const silk=new T.MeshStandardMaterial({color:0xfff4ed,roughness:.47,
  metalness:.062,vertexColors:true,side:T.DoubleSide,envMapIntensity:1.12})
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
        colours.push(tone,.86*tone,.78*tone)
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
      const width=9+20*Math.sin(h*2.07)**1.29
      const twist=v*2.39+r*.45+s*.36
      const x=1+(74+4*s)*h**.84+6*v*h-6.37*v**4*h**5
      const y=11*h+v*width+7*h*r+5*s*h+2.1*Math.sin(v*3.32+h*3.12)
      const z=21*r+5*h+6*Math.sin(twist*2)*(1-.52*h)+v*(8*r+5*s*h)
      return [s*x,y,z,.68+.17*h-.156*Math.cos(twist*2)]
    })
    // Tails twist over the loose hair. A shallow notch at the end is
    // part of the outline and remains visible from either side.
    strip(54,26,(t,v)=>{
      const f=Math.sin(Math.PI*t)
      const w=8+6*t+4.5*f
      const a=-.28+.81*Math.sin(t*3.93+.3*s)
      const x=9+40*Math.sin(t*1.85)+7*Math.sin(t*6.4+s)+v*w*Math.cos(a)
      const y=3-t*(121-12*s)-7*v*f+(1-Math.abs(v))*18*t**8
      const z=-9-41*t-13*f-3*Math.sin(t*6.9)+v*w*Math.sin(a)-3.68*Math.cos(v*3+4*t)
      return [s*x,y,z,.68+.132*t-.1*Math.cos(v*3+4*t)]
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
  bow.position.set(0,41*headFit.value.y+4*v,-223-17*v)
  bow.rotation.z=-.048
}
