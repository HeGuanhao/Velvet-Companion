import * as T from 'three'
import {placeBow} from './ribbon.js'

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
  const lobes=new T.Group(),pendant=new T.Group(),mounts=[]
  const e=metals[Number(m)]
  function mount(sign,upper=false){
    const pivot=new T.Group()
    const setting=new T.Group()
    pivot.name=(upper?'helix':'lobe')+'-'+(sign<0?'R':'L')
    pivot.add(setting)
    lobes.add(pivot)
    mounts.push({sign,upper,pivot,setting,hanging:!upper&&cut!=='stud'})
    return setting
  }
  for(const sign of [-1,1]){
    const ear=mount(sign)
    if(cut==='stud'){
      const bezel=decorate(ear,new T.TorusGeometry(4.3,.86,16,48),e)
      bezel.rotation.y=sign*.74
      decorate(ear,m?new T.IcosahedronGeometry(4.36,0):new T.SphereGeometry(4.3,26,20),
        m?onyx:pearl,sign*1.6,0,1.71)
      continue
    }
    if(cut==='drop'){
      const hoop=decorate(ear,new T.TorusGeometry(7.25,1.4,14,48),e,0,-6,0)
      hoop.rotation.y=sign*.62
      if(m&&sign===1)continue
      const link=decorate(ear,new T.TorusGeometry(2.43,.81,12,28),e,0,-14)
      link.rotation.y=sign*1.91
      const ornament=decorate(ear,new T.OctahedronGeometry(6.3),e,0,-26)
      ornament.rotation.y=sign*.39
      ornament.scale.set(.91,1.8,.61)
      decorate(ornament,new T.OctahedronGeometry(5.1),m?onyx:stone,0,0,2.1)
      decorate(ear,new T.SphereGeometry(1.87,16,10),m?e:pearl,0,-38)
      continue
    }
    decorate(ear,new T.SphereGeometry(m?3:4,24,16),e)
    const ring=decorate(ear,new T.TorusGeometry(m?7:16,m?1.6:1.55,14,54),e,sign*2,m?-8:-17)
    ring.rotation.y=sign*.82
    if(!m||sign===-1){
      chain(ear,[[0,-2,2],[0,-15,2],[0,-28,2]],.7,e)
      decorate(ear,new T.OctahedronGeometry(3.8),m?e:stone,0,-29,2).scale.y=1.6
    }
    if(m){
      const hoop=decorate(mount(sign,true),new T.TorusGeometry(5,1.15,12,40),e,sign*.8,-4,.5)
      hoop.rotation.y=sign*1.12
    }
  }
  return {lobes,pendant,cut,mounts,male:m}
}

const gravity=new T.Vector3(0,-1,0),towards=new T.Vector3(),rotation=new T.Quaternion()
export function hangEarrings(actor){
  if(!actor.jewelry.lobes.visible)return
  for(const {hanging,pivot,setting} of actor.jewelry.mounts){
    if(!hanging)continue
    pivot.getWorldQuaternion(rotation)
    towards.copy(gravity).applyQuaternion(rotation.invert())
    setting.quaternion.setFromUnitVectors(gravity,towards)
    setting.updateMatrixWorld(true)
  }
}

// Project onto the front of this particular neckline after fitting. Work in
// millimetres from the eyes so every style can share the same pendant design.
function neckline(actor){
  // Bin only triangles that can touch the chain. The facing pass includes
  // the rolled neckline, lapel returns, collar points, bows and tie knot.
  const rows=Array.from({length:31},()=>[])
  const bucket=y=>Math.max(0,Math.min(rows.length-1,Math.floor(-y/12)))
  const origin=actor.eyes.geometry.boundingBox.max.z
  for(const mesh of [actor.root.getObjectByName('body'),actor.fabric[0].mesh,actor.edging]){
    if(!mesh)continue
    const {attributes:{position:p},index:{array:idx}}=mesh.geometry
    const point=j=>[1000*p.getX(j),1000*(p.getY(j)-actor.eyeY),1000*(p.getZ(j)-origin)]
    for(let i=0;i<idx.length;i+=3){
      const j=idx[i],h=p.getY(j)-actor.eyeY
      if(h>-.063||h<-.371||Math.abs(p.getX(j))>.14||p.getZ(j)<origin-.189)continue
      const [x,y,z]=point(j),[ax,ay,az]=point(idx[i+1]),[bx,by,bz]=point(idx[i+2])
      const det=(ax-x)*(by-y)-(ay-y)*(bx-x)
      if(Math.abs(det)<.001)continue
      const tri={x,y,z,x0:Math.min(x,ax,bx),x1:Math.max(x,ax,bx),y0:Math.min(y,ay,by),y1:Math.max(y,ay,by),
        ax:(ax-x)/det,ay:(ay-y)/det,bx:(bx-x)/det,by:(by-y)/det,az:az-z,bz:bz-z}
      for(let j=bucket(tri.y1);j<=bucket(tri.y0);j++)rows[j].push(tri)
    }
  }
  return (x,y)=>{
    let front=-143
    for(const t of rows[bucket(y)]){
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
  const open=['top_shirt','top_jacket','top_blouse','top_cardigan'].includes(actor.config.clothes[0])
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
      // A moving shoulder drags the tips of a collar more than it moves
      // the sternum. Sample diagonally as well as across the centreline.
      let z=Math.max(back,surface(x,y))
      for(const s of [-1,1])z=Math.max(z,
        surface(x+s*3,y),surface(x,y+s*3.9),
        surface(x+s*5.4,y+4)-.9,surface(x+s*5.4,y-4)-.9)
      const allowance=m?4.45+4.24*u*u:3.64+2.37*u*u
      points.push([x,y,z+allowance])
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
    // The necklace drops inside a raised stand at the back of the neck.
    const inward=actor.config.clothes[0]==='top_varsity'||actor.config.clothes[0]==='top_apex'?10:0
    const centerBack=[0,-height+6,m?-179+inward:-155]
    const arc=s=>[[s*side*.54,-height+7,m?-175+inward:-151],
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
  if(actor.jewelry?.cut!==cut||actor.jewelry?.male!==actor.male){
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
  placeBow(actor,place)
  const {lobes,pendant}=actor.jewelry
  place(lobes,'Head')
  // Stable MakeHuman IDs locate the two piercings even across UV splits.
  // Attach the pivot to the actual surface normal after every ear morph.
  const {position:p,normal:n}=actor.root.getObjectByName('body').geometry.attributes
  const origin=actor.eyes.geometry.boundingBox.max.z
  const out=new T.Vector3()
  actor.earVertices??=[5464,12063,5453,12052].map(id=>actor.vertexIds.indexOf(id))
  for(const mount of actor.jewelry.mounts){
    const {sign,upper,pivot}=mount
    const j=actor.earVertices[(sign>0?1:0)+(upper?2:0)]
    const normal=out.fromBufferAttribute(n,j).normalize()
    pivot.position.set(p.getX(j),p.getY(j)-actor.eyeY,p.getZ(j)-origin)
    pivot.position.multiplyScalar(1000).addScaledVector(normal,upper?.46:.91)
    const yaw=Math.atan2(normal.x*sign,Math.max(.08,normal.z))
    pivot.rotation.set(0,sign*(yaw-(upper?1.12:.82)),0)
    mount.vertex=j
  }
  const key=[actor.config.clothes[0],actor.config.chainStyle,actor.config.build,actor.config.waistFit,actor.config.taper,actor.config.chestFit,
    actor.config.detail.neckWidth,actor.config.detail.neckLength,actor.eyeY,origin].join('/')
  if(actor.jewelry.fit!==key){
    drapeChains(actor,pendant)
    actor.jewelry.fit=key
  }
  place(pendant,'Spine2')
  lobes.visible=actor.config.earrings!==false
  pendant.visible=actor.config.necklace!==false
}
