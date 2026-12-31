import * as T from 'three'

// A view from beneath the pose, in metres, records only the nearest
// surface. Pre-filter *occupancy* rather than averaging heights with air.
// A planted heel needs a tighter penumbra than a raised toe or a hem.
const depth=`
void main(){
  float h=max(0.,gl_FragCoord.z*.60-.146);
  gl_FragColor=vec4(1.-smoothstep(.004,.049,h),
                    1.-smoothstep(.016,.137,h),
                    1.-smoothstep(.052,.267,h),
                    1.-smoothstep(.161,.453,h));
}`
const shade=`
uniform sampler2D proximity;
uniform float span;
varying vec2 st;
vec4 box(vec2 p,float size){
  float level=log2(size*512./span);
  vec2 o=vec2(.41,.17)*size/span;
  vec2 f=vec2(-o.y,o.x);
  return (textureLod(proximity,p+o,level)+textureLod(proximity,p-o,level)
        +textureLod(proximity,p+f,level)+textureLod(proximity,p-f,level))*.25;
}
void main(){
  vec2 d=vec2(1.,-.47)/span;
  vec2 edge=min(st,1.-st)*span;
  float fade=smoothstep(.004,.278,min(edge.x,edge.y));
  float tight=box(st-.0012*d,.009).r;
  float nearFoot=box(st-.008*d,.033).g;
  float medium=box(st-.028*d,.083).b;
  float broad=box(st-.070*d,.176).a;
  float amount=fade*(tight*.385+nearFoot*.287+medium*.177+broad*.180);
  if(amount<.0018)discard;
  gl_FragColor=vec4(.028,.015,.015,min(amount,.747));
}`

export function floorContact(renderer,scene,cast){
  const camera=new T.OrthographicCamera(-1,1,1,-1,.014,.614)
  camera.up.set(0,0,1)
  const nearest=new T.MeshBasicMaterial({side:T.DoubleSide})
  nearest.onBeforeCompile=s=>{s.fragmentShader=depth}
  const geometry=new T.PlaneGeometry().rotateX(-Math.PI/2)
  const slots=new Map()
  function make(actor){
    const map=new T.WebGLRenderTarget(512,512,{
      generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter,magFilter:T.LinearFilter
    })
    const material=new T.ShaderMaterial({
      uniforms:{span:{value:1},proximity:{value:map.texture}},
      vertexShader:`varying vec2 st;
        void main(){
          st=vec2(uv.x,1.-uv.y);
          gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
        }`,
      fragmentShader:shade,transparent:true,depthWrite:false,toneMapped:false
    })
    const plane=new T.Mesh(geometry,material)
    plane.name='Atelier • Ground contact'
    plane.visible=false
    scene.add(plane)
    const slot={map,plane,actor}
    slots.set(actor,slot)
    return slot
  }
  const active=[],hidden=[],color=new T.Color()
  const bounds=new T.Box3(),clip=new T.Frustum(),projection=new T.Matrix4()
  function begin(view){
    clip.setFromProjectionMatrix(projection.multiplyMatrices(view.projectionMatrix,view.matrixWorldInverse))
    for(const a of cast){
      const support=a.shadow?.[0]
      if(!support?.visible||!a.root.visible)continue
      const {seated,floor}=support.userData
      const at=a.root.position,yaw=a.root.rotation.y
      const x=at.x+(seated?.34*Math.sin(yaw):0)
      const z=at.z+(seated?.34*Math.cos(yaw):.052)
      const size=seated?2.22:1.45
      bounds.min.set(x-size/2,floor-.006,z-size/2)
      bounds.max.set(x+size/2,floor+.002,z+size/2)
      if(!clip.intersectsBox(bounds))continue
      const slot=slots.get(a)||make(a)
      slot.plane.position.set(x,floor-.003,z)
      slot.plane.material.uniforms.span.value=size
      slot.plane.scale.set(size,1,size)
      active.push(slot)
    }
    if(!active.length)return
    const original=scene.overrideMaterial,shadows=renderer.shadowMap
    const auto=shadows.autoUpdate,refresh=shadows.needsUpdate,prev=renderer.getRenderTarget()
    const alpha=renderer.getClearAlpha()
    renderer.getClearColor(color)
    try{
      // The procedural ellipses are retained only for the low-power path.
      // Never let them (or the second actor's plane) enter the height pass.
      for(const a of cast){
        if(a.root.visible){hidden.push(a.root);a.root.visible=false}
        for(const patch of a.shadow||[]){
          if(patch.visible){hidden.push(patch);patch.visible=false}
        }
      }
      shadows.autoUpdate=shadows.needsUpdate=false
      scene.overrideMaterial=nearest
      renderer.setClearColor(0,0)
      for(const {map,plane,actor} of active){
        const {x,y,z}=plane.position,r=plane.scale.x*.5
        camera.position.set(x,y-.157,z)
        camera.lookAt(x,y,z)
        camera.top=camera.right=r
        camera.left=camera.bottom=-r
        camera.updateProjectionMatrix()
        renderer.setRenderTarget(map)
        actor.root.visible=true
        renderer.render(scene,camera)
        actor.root.visible=false
      }
    }finally{
      renderer.setRenderTarget(prev)
      renderer.setClearColor(color,alpha)
      scene.overrideMaterial=original
      shadows.autoUpdate=auto;shadows.needsUpdate=refresh
      for(const a of cast)if(hidden.includes(a.root))a.root.visible=true
    }
    for(const slot of active)slot.plane.visible=true
  }
  function end(){
    for(const o of hidden)o.visible=true
    for(const s of active)s.plane.visible=false
    hidden.length=active.length=0
  }
  function dispose(){
    end()
    for(const {plane,map} of slots.values()){
      scene.remove(plane)
      plane.material.dispose()
      map.dispose()
    }
    slots.clear()
    nearest.dispose()
    geometry.dispose()
  }
  return {begin,end,dispose}
}
