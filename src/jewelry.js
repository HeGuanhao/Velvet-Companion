import * as T from 'three'

const metals = [
  new T.MeshStandardMaterial({color:0xffc47a,metalness:.88,roughness:.2,envMapIntensity:3.5}),
  new T.MeshStandardMaterial({color:0xdde2ef,metalness:.85,roughness:.18,envMapIntensity:3.6})
]
const pearl=new T.MeshStandardMaterial({color:0xfff3e4,metalness:.24,roughness:.21,envMapIntensity:2.2})
const onyx=new T.MeshStandardMaterial({color:0x171c2d,metalness:.28,roughness:.15,envMapIntensity:2.7,flatShading:true})
const stone = new T.MeshStandardMaterial({color:0x921839,roughness:.14,metalness:.42,envMapIntensity:2.2,flatShading:true})

function decorate(parent,geometry,mat,x=0,y=0,z=0){
  const mesh=new T.Mesh(geometry,mat)
  mesh.position.set(x,y,z)
  parent.add(mesh)
  return mesh
}
function chain(parent,points,width,material){
  const path=new T.CatmullRomCurve3(points.map(a=>new T.Vector3(...a)))
  return decorate(parent,new T.TubeGeometry(path,112,width,8),material)
}

function pieces(m,cut) {
  const lobes = new T.Group(), pendant=new T.Group()
  const width=m?80:75
  const e=metals[Number(m)]
  for (let sign of [-1,1]){
    const x=sign*width, z=m?-91:-80
    if(cut==='stud'){
      const setting=decorate(lobes,new T.TorusGeometry(4.3,.86,12,40),e,x,-39,z)
      setting.rotation.y=sign*.74
      decorate(lobes,m?new T.IcosahedronGeometry(4.36,0):new T.SphereGeometry(4.3,24,16),
        m?onyx:pearl,x+sign*1.6,-39,z+1.71)
      continue
    }
    if(cut==='drop'){
      const hoop=decorate(lobes,new T.TorusGeometry(7.25,1.4,12,40),e,x,-45,z)
      hoop.rotation.y=sign*.62
      if(m&&sign===1)continue
      const link=decorate(lobes,new T.TorusGeometry(2.43,.81,10,24),e,x,-53,z)
      link.rotation.y=sign*1.91
      const ornament=decorate(lobes,new T.OctahedronGeometry(6.3),e,x,-65,z)
      ornament.rotation.y=sign*.39
      ornament.scale.set(.91,1.8,.61)
      decorate(ornament,new T.OctahedronGeometry(5.1),m?onyx:stone,0,0,2.1)
      decorate(lobes,new T.SphereGeometry(1.87,16,10),m?e:pearl,x,-77,z)
      continue
    }
    decorate(lobes,new T.SphereGeometry(m?3:4),e,x,-39,z)
    const ring=decorate(lobes,new T.TorusGeometry(m?7:16,m?1.6:1.55,10,48),e,x+sign*2,m?-47:-57,z)
    ring.rotation.y=sign*.82
    if(!m||sign===-1){
      chain(lobes,[[x,-41,z+2],[x,-54,z+2],[x,-67,z+2]],.7,e).userData.sign=sign
      decorate(lobes,new T.OctahedronGeometry(3.8),m?e:stone,x,-68,z+2).scale.y=1.6
    }
    if(m)decorate(lobes,new T.TorusGeometry(5,1.15,10,36),e,x+sign*5,-39,z-10).rotation.y=sign*1.12
  }
  return {lobes,pendant,cut}
}

// Project onto the front of this particular neckline after fitting. Work in
// millimetres from the eyes so every style can share the same pendant design.
function neckline(actor){
  const tris=[]
  const origin=actor.eyes.geometry.boundingBox.max.z
  for(const name of ['body','clothes-'+actor.config.clothes[0]]){
    const {attributes:{position:p},index:{array:idx}}=actor.root.getObjectByName(name).geometry
    const point=j=>[1000*p.getX(j),1000*(p.getY(j)-actor.eyeY),1000*(p.getZ(j)-origin)]
    for(let i=0;i<idx.length;i+=3){
      const j=idx[i],h=p.getY(j)-actor.eyeY
      if(h>-.074||h<-.352||Math.abs(p.getX(j))>.12||p.getZ(j)<origin-.189)continue
      const [x,y,z]=point(j),[ax,ay,az]=point(idx[i+1]),[bx,by,bz]=point(idx[i+2])
      const det=(ax-x)*(by-y)-(ay-y)*(bx-x)
      if(Math.abs(det)<.001)continue
      tris.push({x,y,z,x0:Math.min(x,ax,bx),x1:Math.max(x,ax,bx),y0:Math.min(y,ay,by),y1:Math.max(y,ay,by),
        ax:(ax-x)/det,ay:(ay-y)/det,bx:(bx-x)/det,by:(by-y)/det,az:az-z,bz:bz-z})
    }
  }
  return (x,y)=>{
    let front=-143
    for(const t of tris){
      if(x<t.x0||x>t.x1||y<t.y0||y>t.y1)continue
      const u=(x-t.x)*t.by-(y-t.y)*t.bx,v=(y-t.y)*t.ax-(x-t.x)*t.ay
      if(u>=-1e-5&&v>=-1e-5&&u+v<=1.00001)front=Math.max(front,t.z+t.az*u+t.bz*v)
    }
    return front
  }
}

function drapeChains(actor,pendant){
  const m=actor.male,mat=metals[+m],surface=neckline(actor)
  // The chain bridges the space between the lapels, hanging under gravity.
  const open=['top_shirt','top_jacket','top_blouse'].includes(actor.config.clothes[0])
  const suit=/suit|tux/.test(actor.config.clothes[0])
  const choice=actor.config.chainStyle
  const width=m?open?48:59:51
  const height=m?(open||suit?147:138):134
  pendant.traverse(node=>node.geometry?.dispose())
  pendant.clear()
  for(const k of choice==='plain'?[0]:choice==='coin'?[1]:[0,1]){
    const drop=(m?243+23*k:177+21*k)-height
    const points=[]
    for(let i=-30;i<=30;i++){
      const t=i/30,u=Math.abs(t)
      const x=width*t*(1+(open?.51:.73)*(1-u))
      const y=-height-drop*(1-Math.pow(u,m?1.43:1.6))
      const back=(m?-84:-80)-23*Math.pow(u,4)
      const z=Math.max(back,surface(x,y),surface(x+2,y),surface(x-2,y))
      points.push([x,y,z+(m?4.1:3.25)])
    }
    // A chain spans hollows. Constrain the slope first, then smooth without
    // cutting through any high point of a collar or a button placket.
    for(let pass=0;pass<2;pass++){
      points.reverse()
      for(let i=1;i<points.length;i++){
        const [x,y,z]=points[i-1],p=points[i]
        p[2]=Math.max(p[2],z-.72*Math.hypot(x-p[0],y-p[1]))
      }
    }
    for(let pass=0;pass<9;pass++){
      const depth=points.map(p=>p[2])
      for(let i=1;i<points.length-1;i++){
        points[i][2]=Math.max(depth[i],.5*(depth[i+1]+depth[i-1]))
      }
    }
    const [x,y,z]=points[30]
    const side=m?65:54
    const centerBack=[0,-height+6,m?-179:-155]
    const arc=s=>[[s*side*.54,-height+7,m?-175:-151],
      [s*side*.89,-height+7,m?-162:-143],
      [s*side,-height+6,m?-133:-122],
      [s*(width+(side-width)*.51),-height+4,(points[s<0?0:60][2]-(m?133:122))*.5]]
    const line=chain(pendant,[centerBack,...arc(-1),...points,...arc(1).reverse(),centerBack],m?1.14:.94,mat)
    line.castShadow=true
    if(k){
      decorate(pendant,new T.TorusGeometry(3,1,8,32),mat,x,y-2,z+1)
      const dz=Math.max(2,surface(x,y-23)+5-z)
      const angle=-Math.atan2(dz,23)
      const center=z+dz*.55+2.4
      // A bail follows the slope from the jump ring to the hanging charm.
      chain(pendant,[[x,y-3,z+1],[x,y-5,z+2+dz*.19],
        [x,y-8,z+2+dz*.37],[x,y-12,center]],.93,mat)
      if(choice==='coin'){
        const coin=decorate(pendant,new T.CylinderGeometry(10.7,10.7,1.8,56),mat,x,y-16,center+1)
        coin.rotation.x=Math.PI/2+angle
        const rim=decorate(coin,new T.TorusGeometry(9.84,.84,10,48),mat,0,1.1)
        rim.rotation.x=Math.PI/2
        decorate(coin,new T.CylinderGeometry(8.9,8.9,.33,48),m?onyx:pearl,0,1.04)
        const star=decorate(coin,new T.OctahedronGeometry(4.8),mat,0,1.58)
        star.scale.set(1,.59,1.58)
        for(let j=0;j<12;j++){
          const theta=2*Math.PI*j/12
          decorate(coin,new T.SphereGeometry(.49,8,5),mat,7.9*Math.cos(theta),1.46,7.9*Math.sin(theta))
        }
      }else if(m){
        const tag=decorate(pendant,new T.BoxGeometry(7,20,2.3),mat,x,y-13,center)
        tag.rotation.x=angle
        decorate(tag,new T.BoxGeometry(3.2,13,.6),metals[0],0,0,1.17)
      } else {
        const setting=decorate(pendant,new T.OctahedronGeometry(6.6),mat,x,y-12,center)
        setting.rotation.x=angle
        setting.scale.set(1,1.4,.6)
        decorate(setting,new T.OctahedronGeometry(5.4),stone,0,0,2.9)
      }
    }else if(!m&&choice!=='plain'){
      for(let j=0;j<=20;j++){
        const p=line.geometry.parameters.path.getPointAt(.29+j*.021)
        decorate(pendant,new T.SphereGeometry(1.58,10,8),mat,...p.toArray())
      }
    }
  }
}

export function adorn(actor){
  const cut=actor.config.earStyle||'signature'
  if(actor.jewelry?.cut!==cut){
    if(actor.jewelry){
      for(const part of [actor.jewelry.lobes,actor.jewelry.pendant]){
        part.removeFromParent()
        part.traverse(m=>m.geometry?.dispose())
      }
    }
    actor.jewelry=pieces(actor.male,cut)
  }
  const place=(item,joint)=>{
    const {point,w}=actor.rest[joint]
    const inv=w.clone().invert()
    item.position.set(0,actor.eyeY,actor.eyes.geometry.boundingBox.max.z).sub(point).applyQuaternion(inv)
    item.quaternion.copy(inv)
    item.scale.setScalar(.001)
    actor.bones[joint].add(item)
  }
  const {lobes,pendant}=actor.jewelry
  place(lobes,'Head')
  // Re-anchor each ornament to the actual ear lobe, including ear morphs.
  const p=actor.root.getObjectByName('body').geometry.attributes.position
  const origin=actor.eyes.geometry.boundingBox.max.z
  for(const child of lobes.children){
    child.userData.rest??=child.position.clone()
    const side=child.userData.sign||Math.sign(child.userData.rest.x)
    const j=actor.vertexIds.indexOf(side<0?5464:12063)
    child.position.copy(child.userData.rest)
    child.position.x+=1000*p.getX(j)-side*(actor.male?80:75)
    child.position.y+=1000*(p.getY(j)-actor.eyeY)+39
    child.position.z+=1000*(p.getZ(j)-origin)+(actor.male?93:82)
  }
  const key=[actor.config.clothes[0],actor.config.chainStyle,actor.config.build,actor.config.waistFit,actor.config.taper,
    actor.config.detail.neckWidth,actor.config.detail.neckLength,actor.eyeY,origin].join('/')
  if(actor.jewelry.fit!==key){
    drapeChains(actor,pendant)
    actor.jewelry.fit=key
  }
  place(pendant,'Spine2')
  lobes.visible=actor.config.earrings!==false
  pendant.visible=actor.config.necklace!==false
}
