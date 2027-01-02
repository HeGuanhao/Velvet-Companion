import * as T from 'three'
import {patch} from './finish.js'
import {makeComb} from '../grooms.js'
import {makeFibres} from '../filaments.js'
import {measureCut} from '../hairView.js'

export function cutGeometry(male,id,asset){
  const random=makeComb(id+'-cast',male).rand
  const path=asset.buffers['hair.path']
  const guides=[]
  let j=0
  for(const length of asset.buffers['hair.guides']){
    const points=[]
    for(let k=0;k<length;k++)points.push(new T.Vector3(path[j++]/64,path[j++]/64,path[j++]/64))
    const fine=random()<.045||asset.buffers['hair.edge'][guides.length]
    const start=points[0],tip=points.at(-1)
    const growth=male&&start.y<22&&start.z<-65
    // Use the thickness of a small bundle, with narrower flyaways at the
    // hairline. Keep the original flow instead of extruding a mesh shell.
    const collar=tip.y< -70&&start.z< -90
    const fringe=tip.y>14&&tip.z>-52&&Math.abs(tip.x)>20
    const radius=(male?(growth?1.74:fringe?1.12:1.31):collar?2.72:2.15)*(.68+random()*.58)
    const strand=fine||(!male&&start.y>34&&tip.y>12&&Math.abs(tip.x)<39)
    guides.push({points,radius:strand?radius*.55:radius,tone:.68+.5*random(),finish:strand?'loose':'cast'})
  }
  const mesh=makeFibres(guides,male?24:44,random,{guides:[],rand:random,cover:[false,false],portrait:true})
  Object.assign(mesh.userData,{style:id,male,studio:true,frame:measureCut(guides),portrait:true})
  return mesh
}

export function cap(u){
  const mat=new T.MeshStandardMaterial({roughness:.94,side:T.DoubleSide})
  return patch(mat,'roots',u,'attribute vec3 local; uniform vec4 cut; uniform vec3 mixHair;','',''+
    'transformed.x+=local.x*.001*(cut.x-1.);transformed.y+=local.y*.001*(cut.y-1.);'+
    'transformed.z+=.001*cut.z*smoothstep(23.,76.,local.y)*smoothstep(-63.,-12.,local.z);',
    'uniform vec3 root,tip,mixHair;','diffuseColor.rgb=.51*mix(root,tip,mixHair.x);')
}

export function setHair(a,c,hide){
  const use=a.hair.userData.portrait
  c.u.cut.value.w=!a.config.hair||hide?0:use?2:1
  c.u.hairDensity.value=a.avatar.body.material.userData.hairDensity.value
  c.roots.mesh.visible=!!a.config.hair&&!!use&&!hide
  a.hair.visible=!!a.config.hair&&!hide
  if(use){
    const f=a.hair.material.uniforms
    f.headFit.value.set(c.u.cut.value.x,c.u.cut.value.y,c.u.cut.value.z)
    f.origin.value.fromArray(c.asset.meta.origin).multiplyScalar(.001)
  }
}

// Thickness, end slope, length and arch in millimetres. The selected
// preset is the unmodified sculpt. Keep the hairs rather than swapping
// back to a texture on the former brow surface.
const shapes=[
  [ .89,0,0,-1.1],[.99,1,0,.55],[1.02,1.7,0,1.75],[.66,.4,1.7,-.5],
  [1,0,0,0],[.81,.8,1.85,.75],[.62,.15,.6,.5],[1.17,.15,-.3,-.81],
  [1.09,-.5,.2,.04],[.71,-.55,0,.9],[.85,.8,-3.,.8],[1,0,0,0],[1.02,.23,.3,.08]
]
export function setBrows(cast,look){
  const g=cast.brow.geo,attr=g.attributes.position,base=g.attributes.local
  const k=Number(look.eyebrows?.slice(-3))-1,m=look.gender
  const [wide,slope,long,arch]=shapes[k]||shapes[4]
  const opacity=look.eyebrowDensity??1
  const thick=wide*(.82+.18*opacity)*(m&&k!==11&&k!==12?.85:!m&&k===11?1.35:1)
  for(let i=0;i<attr.count;i++){
    const xx=base.getX(i),y=base.getY(i),x=Math.abs(xx),t=T.MathUtils.clamp((x-10)/49,0,1)
    const z=4*t*(1-t),mid=(m?7:11)+z*(m?3.15:6)
    const dx=long*t*t,dy=arch*z+slope*t+(thick-1)*(y-mid)
    attr.setXYZ(i,attr.getX(i)+Math.sign(xx)*dx*.001,attr.getY(i)+dy*.001,attr.getZ(i)+(.13*dy-dx*t)*.001)
  }
  attr.needsUpdate=true
  g.computeVertexNormals()
  const mat=cast.brow.mesh.material
  mat.transparent=true;mat.depthWrite=false
  mat.opacity=Math.min(.92,opacity*.57)
}
