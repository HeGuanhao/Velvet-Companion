// A tailored shirt is much denser than the contact mesh. Both are bound to
// the same armature; a small volumetric field carries silhouette changes to
// the two sides of the collar, long sleeve plackets and 3D fastening details.
import * as T from 'three'
import {currentColors} from './dyes.js'
import {sweepHem} from './clearance.js'
import {printGLSL} from './textiles.js'
import {bindElbows} from './sleeves.js'
import {sleeveField,foldsNormal} from './creases.js'

const original=new WeakMap()

function decode(block){
  let data=original.get(block)
  if(data)return data
  const {arrays,size,origin,spacing}=block.header
  const scaled=(name,scale,Type=Int16Array)=>Float32Array.from(block.array(Type,...arrays[name]),x=>x/scale)
  const position=scaled('position',16000)
  const attributes={
    normal:new T.BufferAttribute(block.array(Int16Array,...arrays.normal),3,true),
    uv:new T.BufferAttribute(scaled('uv',224),2),
    wash:new T.BufferAttribute(scaled('wash',16384,Uint16Array),1),
    skinIndex:new T.BufferAttribute(block.array(Uint8Array,...arrays.skinIndex),4),
    skinWeight:new T.BufferAttribute(block.array(Uint16Array,...arrays.skinWeight),4,true)
  }
  const index=new T.BufferAttribute(block.array(Uint32Array,...arrays.index),1)
  const nodes=new Uint32Array(position.length/3),uvs=new Float32Array(position.length)
  for(let i=0;i<position.length;i+=3){
    let id=0
    for(let k=0;k<3;k++){
      const u=(position[i+k]*1000-origin[k])/spacing
      const j=Math.min(size[k]-2,Math.max(0,Math.floor(u)))
      id=id*size[k]+j
      uvs[i+k]=u-j
    }
    nodes[i/3]=id*3
  }
  data={attributes,index,position,nodes,uvs}
  original.set(block,data)
  return data
}

// Bring all triangles along using eight shared nodes per point. Sample
// this only after a change in measurements, pose correction or seated hem.
function grade({block,model,mesh,matrices},key,delta){
  const {size,blocks,samples}=block.header
  const {target,indices,weights}=blocks[key]
  const neutral=block.array(Float32Array,...target)
  const ids=block.array(Uint16Array,...indices),w=block.array(Uint16Array,...weights)
  const {nodes,position:rest,uvs}=model
  const space=matrices
  const dy=3*size[2],dx=size[1]*dy
  for(let i=0,k=0;i<space.length;i+=3){
    let x=0,y=0,z=0
    for(let j=0;j<samples;j++,k++){
      const a=ids[k]*3,t=w[k]/65535
      x+=(delta[a]-neutral[a])*t
      y+=(delta[a+1]-neutral[a+1])*t
      z+=(delta[a+2]-neutral[a+2])*t
    }
    space[i]=x
    space[i+1]=y
    space[i+2]=z
  }
  const p=mesh.geometry.attributes.position,updated=p.array
  for(let i=0,n=0;i<rest.length;i+=3,n++){
    const u=uvs[i],v=uvs[i+1],t=uvs[i+2]
    for(let c=0;c<3;c++){
      const a=nodes[n]+c,b=a+dy,d=a+dx,e=d+dy
      const l=(space[a]*(1-v)+space[b]*v)*(1-t)+(space[a+3]*(1-v)+space[b+3]*v)*t
      const r=(space[d]*(1-v)+space[e]*v)*(1-t)+(space[d+3]*(1-v)+space[e+3]*v)*t
      updated[i+c]=rest[i+c]+l*(1-u)+r*u
    }
  }
  p.needsUpdate=true
}

const cottonGrain=`
  vec2 grainWidth=fwidth(grain);
  float u=grain.x;
  // Integrate each pinstripe over a pixel, including the unresolvable
  // portion. A thin stripe must not disappear as the camera pulls back.
  float halfLine=mix(.043,.071,poplin);
  float w=min(.48,grainWidth.x*.52+.002);
  float d1=abs(fract(u+.5)-.5);
  float d2=abs(fract(u+.63)-.5);
  float line=clamp((halfLine-d1+w)/(2.*w),0.,min(1.,halfLine/w));
  float shadowLine=clamp((.017-d2+w)/(2.*w),0.,min(1.,.017/w));
  float spun=sin(6.283185*grain.y*16.+sin(6.28*grain.x*10.)*.47);
  float warp=sin(grain.x*6.283185*10.);
  float structure=mix((spun*.025+warp*.023+spun*warp*.024),0.,smoothstep(.016,.084,length(grainWidth)));
  float twill=sin((grain.x+grain.y)*16.8)*(1.-smoothstep(.09,.31,length(grainWidth)));
`
const striped=`
  float lines=mix(.70*line+.31*shadowLine,1.4*halfLine+.0105,smoothstep(.21,.68,grainWidth.x));
  float twillSheen=(.64*twill+.36*warp)*(1.-smoothstep(.03,.106,length(grainWidth)));
  diffuseColor.rgb=mix(diffuseColor.rgb,dyeShade,lines*stripeAmount);
  // Crossed picks in poplin soften the warp edges without bleeding
  // into the seam or rotating the pocket's stripe direction.
  float pick=sin(6.283185*grain.y*4.0);
  float rib=poplin*(1.-smoothstep(.061,.134,length(grainWidth)))*pick;
  diffuseColor.rgb*=1.+structure*(1.+poplin*.38)+.036*twillSheen+.026*rib;
  if(design>0.){
    // Panel UVs are in 10.85 mm repeats even where a sleeve narrows.
    // Use the same print library as the rest of the wardrobe.
    float pitch=design==4.?19.:design==5.?13.:39.;
    float cols=16.;
    float radius=cols/(6.2831853*pitch);
    float phase=grain.x*.01085*pitch*6.2831853/cols;
    float mask=printMask(radius*vec2(cos(phase),sin(phase)),grain.y*.01085,cols,vec2(0.));
    vec3 ink=dot(diffuseColor.rgb,vec3(.3,.55,.15))>.42?vec3(.23,.08,.11):vec3(.87,.73,.67);
    if(design==4.)ink=vec3(.67,.43,.21);
    if(design==5.)ink=vec3(.97,.72,.64);
    diffuseColor.rgb=mix(diffuseColor.rgb,ink,mask*(design==4.?.73:design==5.?.85:.68));
  }
`

function surface(key,spec,uniforms){
  const mat=new T.MeshStandardMaterial({name:'shirt-'+key,color:'#'+spec.color,metalness:spec.metalness,
    roughness:spec.roughness,side:T.DoubleSide})
  const style=spec.pattern
  mat.customProgramCacheKey=()=> 'tailored-'+style
  mat.onBeforeCompile=s=>{
    Object.assign(s.uniforms,uniforms)
    s.vertexShader='attribute float wash; varying vec2 grain; varying float optical;\n'+s.vertexShader
      .replace('#include <begin_vertex>','#include <begin_vertex>\ngrain=uv;optical=wash;')
    let code=''
    if(style==='stripe')code=cottonGrain+striped
    if(style==='silk')code=cottonGrain+'diffuseColor.rgb*=1.+structure*2.1+twill*.125;'
    s.fragmentShader=`
      varying vec2 grain;
      varying float optical;
      uniform vec3 dyeShade;
      uniform float stripeAmount;
      uniform float poplin;
      uniform float design;
      ${style==='stripe'?printGLSL:''}
    `+s.fragmentShader.replace('#include <color_fragment>','#include <color_fragment>\n'+code+'\n diffuseColor.rgb*=optical;')
    if(style!=='stripe')return
    // Evaluate the local frame on the panel's fitted position, without
    // duplicating per-vertex coordinates from the coarse contact shell.
    s.vertexShader=`
      varying vec4 panelFrame;
      uniform vec3 pivots[2],axes[2];
    `+s.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      int k=position.x>0.?0:1;
      vec3 axis=axes[k];
      vec3 offset=(position-pivots[k])*1000.;
      float h=dot(offset,axis);
      vec3 radial=offset-axis*h;
      float t=dot(radial,normalize(cross(vec3(0.,0.,1.),axis)));
      float influence=(1.-smoothstep(93.,139.,length(radial)))*(1.-smoothstep(86.,131.,abs(h)));
      panelFrame=vec4(h,sign(position.x)*t,radial.z,sign(position.x)*influence);
    `)
    s.fragmentShader=s.fragmentShader.replace('#include <roughnessmap_fragment>',`
      #include <roughnessmap_fragment>
      roughnessFactor=clamp(roughnessFactor+.051*twillSheen+.025*rib+.018*twill-.031*lines*stripeAmount,.37,.94);
    `)
    s.fragmentShader=sleeveField+'varying vec4 panelFrame;uniform vec4 compression;\n'+s.fragmentShader.replace('#include <normal_fragment_maps>',`
      #include <normal_fragment_maps>
      float bend=panelFrame.w>0.?compression.x:compression.y;
      float fold=abs(panelFrame.w)*sleeveFold(panelFrame.x,panelFrame.y,panelFrame.z,bend,panelFrame.w>0.);
      float clothHeight=(.00108+.00017*poplin)*fold+.000016*twillSheen+.000018*rib;
      vec3 across=dFdx(-vViewPosition);
      vec3 down=dFdy(-vViewPosition);
      ${foldsNormal}
    `)
  }
  return mat
}

function create(block){
  const model=decode(block)
  const g=new T.BufferGeometry()
  const {groups,materials,size}=block.header
  g.setAttribute('position',new T.BufferAttribute(model.position.slice(),3))
  for(const [key,attr] of Object.entries(model.attributes)){
    // The workshop block is shared by the wardrobe, desktop and previews.
    g.setAttribute(key,key==='skinIndex'||key==='skinWeight'?attr.clone():attr)
  }
  g.setIndex(model.index)
  const uniforms={poplin:{value:0},design:{value:0},stripeAmount:{value:1},dyeShade:{value:new T.Color()},
    compression:{value:null},bendAxes:{value:null},pivots:{value:[]},axes:{value:[]}}
  const mats=groups.map(({start,count,mat},i)=>{
    g.addGroup(start,count,i)
    return surface(mat,materials[mat],uniforms)
  })
  const mesh=new T.SkinnedMesh(g,mats)
  mesh.name='tailored-shirt'
  mesh.frustumCulled=false
  mesh.castShadow=mesh.receiveShadow=true
  const matrices=new Float32Array(size[0]*size[1]*size[2]*3)
  return {mesh,block,model,uniforms,matrices,version:-1}
}

export function dyeShirt(actor,look,colors){
  const shirt=actor.shirt
  if(!shirt?.driver)return
  const friday=look.clothes[0]==='top_friday'
  const {uniforms,mesh,block}=shirt
  uniforms.design.value=look.pattern||0
  uniforms.poplin.value=friday?1:0
  uniforms.stripeAmount.value=friday?.89:look.pattern?0:.228
  uniforms.dyeShade.value.set(colors.stitch||colors.main)
  if(!friday)uniforms.dyeShade.value.lerp(new T.Color('#bbb5c0'),.44)
  for(const [i,surface] of mesh.material.entries()){
    const key=block.header.groups[i].mat
    surface.visible=friday||![6,7,10].includes(key)
    const c=surface.color
    if(key<=3||key===5||key===11){
      c.set(colors.main).multiplyScalar(({1:1.027,2:1.108,3:.82,5:.31,11:1.3})[key])
      if(key===11)c.lerp(new T.Color('#efefea'),friday?.28:.022)
      surface.roughness=friday?.81:.616
    }else if(key===6){
      c.set(colors.tie)
      surface.roughness=.576
    }
    else if(key===7)c.set(colors.metal)
    else if(key===8)c.set(friday?'#ecf4fd':'#565461')
    else if(key===4)c.set(friday?'#dfebff':'#aaa4a6')
  }
}

export function unpinShirt(actor){
  const shirt=actor.shirt
  if(!shirt?.driver)return
  shirt.mesh.removeFromParent()
  shirt.driver.material.visible=true
  shirt.driver.castShadow=shirt.shadow
  shirt.driver=null
  if(actor.edging)actor.edging.visible=true
}

export function pinShirt(actor){
  const block=actor.atelier?.get('panel_shirt'),key=actor.config.clothes[0]
  if(!block?.header.blocks[key])return
  const shirt=actor.shirt??=create(block)
  const base=actor.fabric[0]
  const {mesh}=shirt
  shirt.driver=base.mesh
  shirt.version=-1
  shirt.shadow=base.mesh.castShadow
  base.mesh.material.visible=false
  base.mesh.castShadow=false
  if(actor.edging)actor.edging.visible=false
  mesh.bind(base.mesh.skeleton,base.mesh.bindMatrix)
  base.mesh.add(mesh)
  dyeShirt(actor,actor.config,currentColors(actor.config,key))
  gradeShirt(actor)
  shirt.uniforms.compression.value=base.linen
  shirt.uniforms.bendAxes.value=base.mesh.material.userData.bendAxes.value
  for(const [k,side] of ['Left','Right'].entries()){
    const pivot=actor.rest[side+'ForeArm'].point
    const upper=actor.rest[side+'Arm'].point.clone().sub(pivot).normalize()
    const lower=actor.rest[side+'Hand'].point.clone().sub(pivot).normalize()
    shirt.uniforms.pivots.value[k]=pivot
    shirt.uniforms.axes.value[k]=upper.sub(lower).normalize()
  }
  // Re-bind the visible panels once per fitting, not on every hem change.
  for(const key of ['skinIndex','skinWeight']){
    mesh.geometry.attributes[key].array.set(shirt.model.attributes[key].array)
  }
  bindElbows(actor,mesh.geometry)
}

// Use the visible panels for hands, jewellery and depth tests.
export function wornUpper(a){
  return a.shirt?.driver?[a.shirt.mesh]:[a.fabric[0].mesh,a.edging].filter(Boolean)
}

export function gradeShirt(actor){
  const shirt=actor.shirt
  if(!shirt?.driver)return
  const {p}=actor.fabric[0]
  const lowers=actor.fabric[1].p.version
  if(shirt.version===p.version&&shirt.lowers===lowers)return
  grade(shirt,actor.config.clothes[0],p.array)
  sweepHem(actor,shirt.mesh,shirt.model.position)
  shirt.version=p.version
  shirt.lowers=lowers
}
