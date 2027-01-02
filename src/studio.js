import {releaseSkin} from './anatomy.js'
import {studioLight} from './studioLight.js'
import {frameTrack,footFrame} from './cameraTrack.js'
import {workTurn} from './workMotion.js'
import * as T from 'three'
import {RoomEnvironment} from 'three/examples/jsm/environments/RoomEnvironment.js'
import {poseFor,gestureAt} from './poses.js'
import {castLOD} from './cast/player.js'
import {portraitLOD} from './portrait.js'
import {clothLOD} from './clothLOD.js'
import {loadActors} from './actors.js'
import {lowerCut} from './garments.js'
import {garmentCamera} from './lining.js'
import {styleView,aimAtHair} from './hairView.js'

export async function studio(canvas,looks,recovering=false,smallCheck=false){
 const native=!!window.chrome?.webview
 const density=native?Math.min(devicePixelRatio,1.38):Math.min(Math.max(devicePixelRatio,1.4),1.75)
 const renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:true})
 // Combining sample coverage with blending preserves single wisps on
 // a transparent desktop. Check the default framebuffer only at creation.
 const multisampled=()=>{
   const gl=renderer.getContext()
   return gl.getParameter(gl.SAMPLES)>1
 }
 let antialiasHair=multisampled()
 const scene=new T.Scene()
 renderer.shadowMap.enabled=true
 renderer.shadowMap.type=T.PCFShadowMap
 let lighting
 function bakeLighting(){
   const pmrem=new T.PMREMGenerator(renderer),room=new RoomEnvironment()
   lighting?.dispose()
   lighting=pmrem.fromScene(room,.04)
   scene.environment=lighting.texture
   scene.environmentIntensity=.28
   pmrem.dispose()
   room.dispose()
 }
 bakeLighting()
 const camera=new T.PerspectiveCamera(19,1,.02,30)
 const sun=(color,intensity,x,y,z)=>{
   const l=new T.DirectionalLight(color,intensity)
   l.position.set(x,y,z)
   scene.add(l)
   return l
 }
 const sky=new T.HemisphereLight(0xfff6f7,0xffdbd1,.435)
 scene.add(sky)
 const key=sun(0xfff5ee,2.18,-4.7,4.6,4.9)
 key.target.position.y=1.15
 scene.add(key.target)
 key.castShadow=true
 key.shadow.mapSize.setScalar(smallCheck?512:recovering||native?1024:1536)
 Object.assign(key.shadow.camera,{left:-1.25,right:1.25,top:1.2,bottom:-1.2,near:.2,far:12})
 key.shadow.intensity=.55
 key.shadow.normalBias=.002
 key.shadow.bias=-.00015
 key.shadow.radius=3.5
 const fill=sun(0xe0e8ff,.53,3,1,4)
 const back=sun(0xffeddf,2.43,2,4,-4)
 const edge=sun(0xffe4dc,1.27,-3,2,-3)
 // Drop old renderer listeners while the lost context owns the buffers.
 // Disposing render targets after restoration would delete stale WebGL
 // handles in the *new* context. CPU attributes stay available for upload.
 let actors,light
 canvas.addEventListener('webglcontextlost',()=>{
   recovering=true
   light?.reset()
   lighting?.dispose()
   lighting=null
   scene.environment=null
   for(const lamp of [key,back]){
     lamp.shadow.map?.dispose()
     lamp.shadow.map=null
   }
   const allocated=new Set()
   function collect(node){
     if(node.isInstancedMesh)allocated.add(node)
     if(node.geometry)allocated.add(node.geometry)
     if(node.skeleton?.boneTexture)allocated.add(node.skeleton.boneTexture)
     if(node.customDepthMaterial)allocated.add(node.customDepthMaterial)
     if(node.material)for(const m of [].concat(node.material)){
       allocated.add(m)
       for(const value of Object.values(m))if(value?.isTexture)allocated.add(value)
     }
   }
   scene.traverse(collect)
   for(const a of actors||[]){
     releaseSkin(a)
     // The inactive face levels and fitted chains are intentionally
     // detached. A later outfit or pose change will reuse or free them.
     if(a.model){
       allocated.add(a.model.face.geo)
       for(const slot of a.model.face.levels||[])allocated.add(slot.fine)
       for(const uniform of Object.values(a.model.u))if(uniform.value?.isTexture)allocated.add(uniform.value)
     }
     if(a.detailMesh)allocated.add(a.detailMesh.geometry)
     a.detailMesh?.fine?.forEach(q=>allocated.add(q.geometry))
     a.jewelry?.fitted?.forEach(group=>group.traverse(collect))
   }
   for(const gpu of allocated)gpu.dispose()
 })
 canvas.addEventListener('webglcontextrestored',()=>{
   antialiasHair=multisampled()
   key.shadow.mapSize.setScalar(smallCheck?512:1024)
   bakeLighting()
 })
 actors=await loadActors(looks)
 light=studioLight(renderer,scene,camera,[key,fill,back,edge],sky,()=>lighting.texture,recovering||smallCheck,actors)
 let pet=false
 const brush=document.createElement('canvas')
 brush.width=brush.height=128
 const ctx=brush.getContext('2d')
 const shade=ctx.createRadialGradient(64,64,0,64,64,64)
 shade.addColorStop(0,'rgba(48,22,22,.83)')
 shade.addColorStop(.38,'rgba(52,28,26,.52)')
 shade.addColorStop(.69,'rgba(52,28,26,.106)')
 shade.addColorStop(1,'rgba(52,28,26,0)')
 ctx.fillStyle=shade
 ctx.fillRect(0,0,128,128)
 const map=new T.CanvasTexture(brush)
 const plane=new T.PlaneGeometry(1,1).rotateX(-Math.PI/2)
 function footprint() {
   const s=new T.Mesh(plane,new T.MeshBasicMaterial({map,transparent:true,depthWrite:false}))
   scene.add(s)
   return s
 }
 const direction=new T.Vector3(),base=new T.Vector3(),q=new T.Quaternion(),inverse=new T.Quaternion()
 // Follow each sole in world space. A raised toe should not leave a dark
 // contact patch behind the heel when the avatar sits down or turns away.
 function ground(a,seated,feet,floor=0){
   const s=a.male?1:.864, diffuse=a.shadow[0]
   diffuse.userData.seated=seated
   diffuse.userData.floor=floor
   diffuse.position.set(a.root.position.x,floor-.021,a.root.position.z)
   diffuse.scale.set(seated?.89:.94,1,seated?.86:.71)
   diffuse.material.opacity=feet?.24:seated?.8:.48
   for(const [i,joint] of ['LeftFoot','RightFoot'].entries()){
     const bone=a.bones[joint]
     bone.getWorldPosition(base)
     bone.getWorldQuaternion(q).multiply(inverse.copy(a.rest[joint].w).invert())
     direction.set(0,0,1).applyQuaternion(q)
     const yaw=Math.atan2(direction.x,direction.z)
     for(let end=0;end<2;end++){
       const patch=a.shadow[1+2*i+end]
       const p=patch.position.set(0,-.084*s,(end?.144:-.004)*s).applyQuaternion(q).add(base)
       const lift=T.MathUtils.smoothstep(p.y-floor,.005,.14)
       patch.rotation.y=yaw
       patch.scale.set((end?.244:.209)*s,1,(end?.34:.31)*s)
       patch.material.opacity=(end?.94:.83)*(1-.94*lift)
       p.y=Math.min(p.y-.003,base.y-.085*s)
     }
   }
 }
 actors.forEach(a=>{
   scene.add(a.root)
   a.shadow=Array.from({length:5},footprint)
 })
 function draw(view='full',rotate=0,time=0,active=-1,track=null){
   const h=canvas.clientHeight,w=canvas.clientWidth,ar=w/h
   const style=styleView(actors[active],view,ar)
   const eyeView=view==='eyes'&&active>=0,portrait=view==='face'||eyeView||!!style
   if(w<1||h<1||renderer.getContext().isContextLost())return 0
   // Allocate the resized buffer once, including when switching into pet
   // mode. Limit MSAA cost on high-DPI screens and after device resets.
   // A small desktop companion gets enough real samples for the fringe.
   // Keep the close-up cameras at native density and retain the pixel cap.
   const target=portrait||view==='feet'?0:Math.min(pet?3:1.85,(pet?940:1030)/h)
   // A smaller window alone would still supersample the pet to 940px.
   const ratio=smallCheck ? Math.min(.75,Math.sqrt(145000/(w*h)))
     : Math.min(recovering?1:Math.max(pet?1.15:density,target),Math.sqrt((recovering?1350000:2304000)/(w*h)))
   if(Math.floor(w*ratio)!==canvas.width || Math.floor(h*ratio)!==canvas.height)
     renderer.setDrawingBufferSize(w,h,ratio)
   camera.aspect=ar
   const pair=active<0, M=!!actors[active]?.male,feet=!pair&&view==='feet'
   const movable=track&&!pet&&view!=='full'&&view!=='crown'
   const moved=movable&&track.at!==null
   const shoeOnly=feet&&!moved
   const widePair=pair&&actors.some(a=>poseFor(a.config).seated)
   // In a portrait two heads are aligned. Return both actors to the same
   // floor as the lens descends, even if one of them is sitting.
   const settle=pair&&moved?1-T.MathUtils.smoothstep(track.at,.35,.91):0
   const offset=T.MathUtils.lerp(portrait?.233:view==='half'?.302:widePair?.49:.344,widePair?.49:.344,settle)
   const half=view==='half', seated=!pair&&poseFor(actors[active].config).seated
   const sittingAngle=seated?(M?-.37:lowerCut(actors[active].config).paired?-.49:.025)+rotate:0
   const action=seated&&gestureAt(actors[active],time)
   const spinRoom=action?.id==='spin'?T.MathUtils.smoothstep(Math.min(action.t,1-action.t),0,.115):0
   // Keep the framing steady at the widest point of the seated gesture.
   // A resting bag sits beyond the left hip. Reserve its full sweep in
   // narrow windows. Following the live hand would pump the camera on taps.
   const bag=seated&&actors[active].worn?.handbag&&!actors[active].worn.handbag.sling
   const feetSpace=Math.max(1.59*spinRoom,bag?1.22:0,.93+(bag?.54:.51)*Math.abs(Math.sin(sittingAngle)))
   const frame=style?style.height:eyeView?Math.max(.143,.207/ar):portrait?Math.max(pair ? .51:.505,(pair ? .87:.34)/ar):half?Math.max(.946,(pair ? 1.34:.64)/ar):Math.max(seated?(M?1.57:1.42):pet?1.98:!pair&&!M?1.87:2.04,(pair?(widePair?2.16:1.56):seated?feetSpace:1.12)/ar)
   camera.fov=portrait?15:19
   const mid=style?style.centre:eyeView?1.55:portrait?(pair?1.459:1.479):half?1.285:seated?(pet?frame/2-(bag?.238:.216)-.125*spinRoom:.467):pet?frame/2-.12:!pair&&!M ? .82:.895
   const distance=frame/(2*Math.tan(T.MathUtils.degToRad(camera.fov*.5)))
   const covered=actors.some((a,i)=>(pair||i===active)&&a.hemFacing&&poseFor(a.config).seated)
   const tilt=style?style.tilt:portrait||half?0:covered?.397:seated?.242:0
   camera.position.set(0,mid+Math.sin(tilt)*distance,Math.cos(tilt)*distance+(portrait ? .1:0))
   camera.rotation.x=-tilt
   camera.updateProjectionMatrix()
   for(const [i,a] of actors.entries()){
     a.root.visible=pair||i===active
     for(const s of a.shadow)s.visible=a.root.visible&&!pet&&((!portrait&&!half)||(moved&&track.at<.48))
     if(!a.root.visible)continue
     a.root.position.set(pair?(i?1:-1)*offset:0,portrait?1.55-a.eyeY:half?1.585-a.eyeY:0,0)
     const pose=poseFor(a.config),g=gestureAt(a,time)
     const spin=g?.id==='spin'?2*Math.PI*g.cue.turn:0
     a.root.rotation.y=(a.male?-.19:.205)+rotate+pose.turn+spin+workTurn(a,time)
     if(pose.seated&&lowerCut(a.config).paired)a.root.rotation.y-=.515
     if(pose.seated&&pair&&!portrait&&!half)a.root.rotation.y+=i?.58:-.31
     if(pose.seated&&!portrait&&!half){
       const sin=Math.sin(a.root.rotation.y)
       // The supporting arm extends behind the hip. Keep the fingertips
       // inside narrow desktop windows without pulsing the zoom on a wave.
       const margin=i&&!pair?T.MathUtils.smoothstep(sin,.13,.78)*.084:0
       a.root.position.x-=.370*sin-margin
       a.root.position.z=-.355*Math.cos(a.root.rotation.y)
     }
     a.pose(time)
     if(!pose.seated&&!half&&!portrait){
       a.root.position.y=-a.floor
       a.root.updateMatrixWorld(true)
     }
     if(style)aimAtHair(a,rotate+spin,g)
     if(pose.seated&&!portrait&&!half){
       a.root.position.y=a.seat.height-a.rest.Hips.point.y
       a.root.updateMatrixWorld(true)
     }
     a.footwear.visible=moved||(!portrait&&!half)
     a.hair.visible=!!a.config.hair&&!shoeOnly
     a.hair.material.alphaToCoverage=antialiasHair
     // With only one sample a faint fibre would write depth for the
     // whole pixel, punching a hole through denser hair behind it.
     // Still test against the opaque face, ears and clothing.
     a.hair.material.depthWrite=antialiasHair
     a.detailMesh.mesh.visible=!shoeOnly
     if(portrait || half){
       const head=a.bones.Head.getWorldPosition(new T.Vector3())
       a.root.position.y+=(portrait?1.55:1.585)-head.y-(a.eyeY-a.rest.Head.point.y)
       a.root.position.x+=(pair?(i?1:-1)*offset:0)-head.x
       if(settle){
         const y=pose.seated?a.seat.height-a.rest.Hips.point.y:-a.floor
         a.root.position.y=T.MathUtils.lerp(a.root.position.y,y,settle)
         if(pose.seated){
           a.root.position.x-=settle*.37*Math.sin(a.root.rotation.y)
           a.root.position.z=-settle*.355*Math.cos(a.root.rotation.y)
         }
       }
       if(eyeView){
         const q=a.bones.Head.getWorldQuaternion(new T.Quaternion()).multiply(a.rest.Head.w.clone().invert())
         const eyes=new T.Vector3()
         if(a.model){
           const g=a.model.eye.geo
           if(!g.boundingBox)g.computeBoundingBox()
           g.boundingBox.getCenter(eyes)
         }else a.eyes.geometry.boundingBox.getCenter(eyes)
         eyes.sub(a.rest.Head.point).applyQuaternion(q)
         a.root.position.x-=eyes.x
         a.root.position.y+=a.eyeY-a.rest.Head.point.y-eyes.y
       }
     }
     if(movable&&(portrait||half))a.root.updateMatrixWorld(true)
     if(a.shadow[0].visible){
       const floor=pose.seated?a.root.position.y+a.rest.Hips.point.y-a.seat.height:a.root.position.y+a.floor
       ground(a,pose.seated,feet||moved,portrait||half?floor:0)
     }
   }
   const shoes=feet?footFrame(actors[active],ar):null
   if(shoes){
     const {centre:middle,height:span}=shoes
     const d=span/(2*Math.tan(T.MathUtils.degToRad(10)))
     camera.position.copy(middle).add(new T.Vector3(0,.299*d,.954*d))
     camera.fov=20
     camera.lookAt(middle)
     camera.updateProjectionMatrix()
   }
   const aim=movable?frameTrack(track,camera,pair?actors:[actors[active]],{mid,frame,feet:shoes},view,w,h):null
   garmentCamera(camera,actors,feet&&moved?'studio':view,shoes?.centre,aim)
   camera.updateMatrixWorld()
   for(const a of actors)if(a.root.visible){
     const pitch=canvas.height/frame
     if(a.model){
       const pixels=pet?Math.min(canvas.height,1.25*h):canvas.height
       const span=2*Math.max(.1,camera.position.z)/camera.projectionMatrix.elements[5]
       castLOD(a,camera,pixels,shoeOnly,shoeOnly?pitch:pixels/span)
     }else if(!shoeOnly)portraitLOD(a,camera,canvas.height)
     if(!pet&&!recovering)clothLOD(a,!shoeOnly&&pitch>755,(moved||!portrait)&&pitch>670)
     else clothLOD(a,false,false)
   }
   light.render(pet)
   return pair ? Math.min(.25,offset/(frame*ar)) : 0
 }
 return {actors,draw,renderer,scene,camera,light,setPet(value){pet=value}}
}
