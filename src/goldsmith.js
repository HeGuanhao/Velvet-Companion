import * as T from 'three'

// Blender exports each piercing or charm in local millimetres relative to
// its attachment point. Materials are shared across both characters.
const finishes={
  gold:[0xefba75,.19,.9,3.5],platinum:[0xc8cfdd,.16,.84,3.6],
  garnet:[0x8e1031,.12,.26,2.1],onyx:[0x15131d,.13,.28,2.6],
  pearl:[0xfff4e4,.23,.15,2],crystal:[0xd2e2f3,.13,.55,3.2],
  burnish:[0x754121,.34,.54,2.4],ribbon:[0x2a2634,.59,.12,1.1],rim:[0x524b60,.53,.15,1.25]
}
export const polish=Object.fromEntries(Object.entries(finishes).map(([key,[color,roughness,metalness,envMapIntensity]])=>
  [key,new T.MeshStandardMaterial({name:key,color,roughness,metalness,envMapIntensity,
    side:T.DoubleSide,flatShading:['garnet','onyx','crystal'].includes(key)})]))

function setting(block,key){
  const [at,n,ranges]=block.header[key]
  const pos=Float32Array.from(block.array(Int16Array,at,n*3),v=>v/128)
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.BufferAttribute(pos,3))
  let cursor=0
  for(const [i,[,count]] of ranges.entries()){
    g.addGroup(cursor,count,i)
    cursor+=count
  }
  g.setIndex(new T.BufferAttribute(block.array(Uint16Array,at+n*6,cursor),1))
  g.computeVertexNormals()
  return g
}

export function jewel(block,key){
  const mesh=new T.Mesh(setting(block,key),block.header[key][2].map(([name])=>polish[name]))
  mesh.name=key
  return mesh
}

export function cable(block,path,material,width){
  const n=Math.max(1,Math.round(path.getLength()/(2.102*width)))
  const mesh=new T.InstancedMesh(setting(block,'link'),material,n)
  mesh.name='cable-links'
  const p=new T.Vector3(),t=new T.Vector3(),z=new T.Vector3(),y=new T.Vector3()
  const frame=new T.Matrix4(),roll=new T.Matrix4(),size=new T.Vector3().setScalar(width)
  for(let i=0;i<n;i++){
    const u=(i+.5)/n
    path.getPointAt(u,p)
    path.getTangentAt(u,t)
    // Transport the normal through the shoulder turn. Interlock adjacent
    // links at right angles. The master link is aligned along local X.
    if(i===0)z.set(0,0,1)
    y.crossVectors(z,t).normalize()
    z.crossVectors(t,y)
    frame.makeBasis(t,y,z).multiply(roll.makeRotationX(i%2?.71:.71-Math.PI/2))
    mesh.setMatrixAt(i,frame.scale(size).setPosition(p))
  }
  return mesh
}
