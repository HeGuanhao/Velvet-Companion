import * as T from 'three'
import {softStrands,detailBrows,tintBrows} from './archStrands.js'
import {beards,clampRatio} from './vanity.js'

const beds=new WeakMap()
export function whiskerTexture(asset){
  if(!asset)return null
  if(beds.has(asset))return beds.get(asset)
  const [w,h]=asset.header.size
  const map=new T.DataTexture(asset.array(Uint8Array,0,4*w*h),w,h)
  map.minFilter=T.LinearMipmapLinearFilter
  map.magFilter=T.LinearFilter
  map.generateMipmaps=true
  map.needsUpdate=true
  beds.set(asset,map)
  return map
}

export const whiskerShader=String.raw`
  vec4 beds=texture2D(follicles,vec2(x/256.,(y-1720.)/272.));
  float kind=whiskerInk.a;
  float bed=kind<2.5?beds.r:kind<3.5?beds.g:beds.b;
  float dots=pow(abs(pigment(px*vec2(2.06,1.48))),2.)*7.83;
  // A slight cool cast where follicles show through the skin. Leave the
  // upper cheek and oral margin soft even at maximum stubble density.
  float jawShade=smoothstep(1827.,1921.,y+.21*x);
  // A short shadow is denser along the jaw, blending out on the cheek
  // and next to the philtrum. Individual hairs take over in close-up.
  float shave=1.-.17*nearLevel*(1.-.35*jawShade);
  float shade=kind<1.5?(.267+.381*jawShade+.054*beds.b)*shave:kind>3.5?.822:.756+.056*jawShade;
  float fuzz=clamp(.834+dots*detail*.361+.28*pigment(px*.239),0.,1.24);
  float jawBed=kind<1.5?mix(bed,bed*bed,.23):bed;
  float cover=clamp(stubble*jawBed*shade*fuzz,0.,.945)*(1.-lipstick);
  vec3 follicle=whiskerInk.rgb*vec3(.79,.81,.88)*(.74+natural);
  col=mix(col,follicle,cover);
`

// The full bind, including blinking and strand direction, is restored when
// the user releases the slider. While dragging keep existing GPU buffers
// and translate each follicle by its triangle's barycentric displacement.
function shiftFibres(attribute,start,end,now,then,ids,weights){
  const positions=attribute.array
  for(let axis=0;axis<3;axis++){
    let shift=0
    for(let j=0;j<3;j++){
      const offset=ids[j]*3+axis
      shift+=(now[offset]-then[offset])*weights[j]
    }
    if(shift)for(let k=start*3+axis;k<end*3;k+=3)positions[k]+=shift
  }
}

function remove(actor,key){
  const obj=actor[key]
  if(!obj)return
  obj.removeFromParent()
  obj.geometry.dispose()
  obj.material.dispose()
  actor[key]=null
}

// Each Blender guide has an attachment on a triangle of the unsplit body.
// Copy the same weighted displacement for every point along the fibre, with
// one extra local rotation for the blink. No per-frame CPU vertex update.
function attach(actor,asset,kind){
  const lashes=kind===0
  const key=lashes?'lashes':'whiskers'
  const {steps,count,stride}=asset.header, data=asset.array(Float32Array,0,count*stride)
  const body=actor.root.getObjectByName('body'), source=body.geometry
  const {skinIndex,skinWeight}=source.attributes
  const {originals,geometry}=actor.detailMesh
  const sourceId=new Int32Array(source.attributes.position.count).fill(-1)
  for(let i=0;i<originals.length;i++)sourceId[originals[i]]=i
  const rows=[]
  for(let id=0;id<count;id++){
    const k=id*stride,area=data[k+9]
    if(kind===4&&area!==2||kind===3&&area===0)continue
    if(sourceId[data[k]]<0||sourceId[data[k+1]]<0||sourceId[data[k+2]]<0)continue
    rows.push(k)
  }
  const n=2*steps*rows.length, g=new T.BufferGeometry()
  const vertices=new Float32Array(n*3),colors=new Float32Array(n*4)
  const wing=new Float32Array(n)
  const joints=new T.Uint16BufferAttribute(new Uint16Array(n*4),4)
  const weights=new T.Float32BufferAttribute(new Float32Array(n*4),4)
  const indices=new (n>65535?Uint32Array:Uint16Array)((steps-1)*6*rows.length)
  const targets=source.morphAttributes.position.map(()=>new Float32Array(n*3))
  const blinks=new Set(['eyeBlinkLeft','eyeBlinkRight'].map(k=>body.morphTargetDictionary[k]))
  const delta=new Float32Array(targets.length*3)
  const normal=new T.Vector3(),pt=new T.Vector3(),sample=new T.Vector3()
  let i=0,index=0
  for(const k of rows){
    const region=data[k+9], tone=data[k+10], curl=data[k+11]
    const opacity=lashes?(region?(actor.male?.625:.663):.885):(kind===1?.589:.796)
    const taper=kind===1?(region===2?.361:.354):kind===3&&region===1?1.49:kind===4?1.14:1
    const width=data[k+12]*.001*(lashes?3.32:kind===1?2.56:region===2?3.17:2.67)
    pt.set(0,0,0)
    normal.set(0,0,0)
    delta.fill(0)
    for(let r=0;r<3;r++){
      const id=data[k+r],a=data[k+3+r],j=sourceId[id]
      if(!a)continue
      pt.addScaledVector(sample.fromBufferAttribute(geometry.attributes.position,j),a)
      normal.addScaledVector(sample.fromBufferAttribute(geometry.attributes.normal,j),a)
      for(let h=0;h<targets.length;h++){
        // Use the fitted expression, including the cheek and lip roll,
        // so stubble stays on the skin during a smile.
        const arr=geometry.morphAttributes.position[h].array
        for(let v=0;v<3;v++)delta[3*h+v]+=arr[j*3+v]*a
        if(lashes&&blinks.has(h)&&(arr[j*3+1]!==0||
            h===body.morphTargetDictionary[source.attributes.position.getX(id)>0?'eyeBlinkLeft':'eyeBlinkRight'])){
          delta[3*h+1]+=geometry.attributes.lidShift.getY(j)*a
          delta[3*h+2]+=geometry.attributes.lidShift.getZ(j)*a
        }
      }
    }
    normal.normalize()
    pt.addScaledVector(normal,lashes?.000017:.000081)
    // The mobile lid turns as well as descending. Rotate the ribbon
    // around its root, including its width, so the tips remain in front
    // of the cheek rather than turning edge-on as the eye closes.
    const angle=lashes?curl*(region?.78:actor.male?1.19:1.25):0
    const tilt=Math.sin(angle),drop=1-Math.cos(angle)
    for(let j=0;j<steps;j++){
      const t=j/(steps-1),radius=width*(1-.61*t**1.49)
      const x=j?data[k+13+(j-1)*3]*.001*taper:0
      const y=j?data[k+14+(j-1)*3]*.001*taper:0
      const z=j?data[k+15+(j-1)*3]*.001*taper:0
      const bx=pt.x+x,by=pt.y+y,bz=pt.z+z
      const rgb=tone*(.82+t*.34)
      const alpha=opacity*(1-.975*t**2.09)
      if(j){
        indices[index++]=i-2;indices[index++]=i-1;indices[index++]=i
        indices[index++]=i;indices[index++]=i-1;indices[index++]=i+1
      }
      for(const side of [-1,1]){
        const q=i*3,s=i*4
        vertices[q]=bx+data[k+6]*radius*side
        vertices[q+1]=by+data[k+7]*radius*side
        vertices[q+2]=bz+data[k+8]*radius*side
        wing[i]=side
        colors[s]=rgb;colors[s+1]=rgb;colors[s+2]=rgb;colors[s+3]=alpha
        joints.copyAt(i,skinIndex,data[k])
        weights.copyAt(i,skinWeight,data[k])
        for(let h=0;h<targets.length;h++){
          const v=targets[h]
          const spin=lashes&&blinks.has(h)?T.MathUtils.smoothstep(Math.abs(delta[3*h+1]),.00012,.0008):0
          const dy=vertices[q+1]-pt.y,dz=vertices[q+2]-pt.z
          v[q]=delta[3*h]
          v[q+1]=delta[3*h+1]-spin*(dy*drop+dz*tilt)
          v[q+2]=delta[3*h+2]+spin*(dy*tilt-dz*drop)
        }
        i++
      }
    }
  }
  g.setIndex(new T.BufferAttribute(indices,1))
  g.setAttribute('position',new T.BufferAttribute(vertices,3))
  g.setAttribute('edgeFalloff',new T.BufferAttribute(wing,1))
  g.setAttribute('color',new T.BufferAttribute(colors,4))
  g.setAttribute('skinIndex',joints)
  g.setAttribute('skinWeight',weights)
  g.morphTargetsRelative=true
  g.morphAttributes.position=targets.map(a=>new T.BufferAttribute(a,3))
  const material=new T.MeshBasicMaterial({vertexColors:true,color:actor.male?'#301e1a':'#25141a',
    side:T.DoubleSide,transparent:true,depthWrite:false,toneMapped:false})
  softStrands(material)
  const mesh=new T.SkinnedMesh(g,material)
  mesh.name='portrait-'+key
  mesh.frustumCulled=false
  mesh.morphTargetDictionary=body.morphTargetDictionary
  mesh.morphTargetInfluences=body.morphTargetInfluences
  mesh.userData.kind=kind
  mesh.userData.refit=(now,then)=>{
    const ids=[0,0,0],w=[0,0,0],attr=g.attributes.position
    let start=0
    for(const k of rows){
      for(let j=0;j<3;j++){
        ids[j]=sourceId[data[k+j]]
        w[j]=data[k+3+j]
      }
      shiftFibres(attr,start,start+2*steps,now,then,ids,w)
      start+=2*steps
    }
    attr.needsUpdate=true
  }
  mesh.renderOrder=1
  mesh.bind(body.skeleton,body.bindMatrix)
  body.add(mesh)
  actor[key]=mesh
}

export function updateWhiskers(actor,look=actor.config){
  tintBrows(actor,look)
  const kind=look.gender?beards.findIndex(([style])=>style===look.beard):0
  const asset=actor.atelier?.get('whiskers')
  if(actor.whiskers?.userData.kind!==kind)remove(actor,'whiskers')
  if(kind<=0||!asset)return
  if(!actor.whiskers)attach(actor,asset,kind)
  const mat=actor.whiskers.material
  mat.color.set(look.beardColor||'#302320')
  mat.opacity=clampRatio(look.stubble??.6)
}

export function facialHair(actor){
  remove(actor,'whiskers')
  remove(actor,'lashes')
  detailBrows(actor)
  const asset=actor.atelier?.get(actor.male?'lash_M':'lash_F')
  if(asset)attach(actor,asset,0)
  for(const node of actor.root.children)if(node.name.startsWith('eyelashes-'))node.visible=!asset
  updateWhiskers(actor)
}
