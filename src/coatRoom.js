import {Vector3,MathUtils} from 'three'
const {max,min,hypot,atan2,floor,PI}=Math
const {lerp,smoothstep}=MathUtils

// The belt and two hems have different topology from the skirt or jeans.
// Keep the outside sample in each angular cell of the unposed underlayer,
// including the raised welt/pocket geometry. Do not reskin hidden faces
// on every idle frame. Changes of clothes or body rebuild these anchors.
export function coatRoom(a,drop){
  const points=[],pt=new Vector3()
  const axis=a.rest.Hips.point,turn=2*PI
  const top=.137,bottom=top-drop-.075
  for(const mesh of [a.bottom,a.welts,a.pleats]){
    if(!mesh?.geometry.index)continue
    const cells=new Map(),p=mesh.geometry.attributes.position
    for(const i of new Set(mesh.geometry.index.array)){
      pt.fromBufferAttribute(p,i).sub(axis)
      if(pt.y>top||pt.y<bottom)continue
      const col=floor(atan2(pt.x,pt.z)*56/turn)
      const cell=col+floor(pt.y/.019)*64
      const r=pt.x**2+pt.z**2
      if(r>(cells.get(cell)?.r??0))cells.set(cell,{mesh,i,r})
    }
    points.push(...cells.values())
  }

  // Use a small, periodic radius field. A rounded clearance pad around
  // each landmark fills triangles between samples and lets a moving knee
  // push the nearest coat front without widening the entire garment.
  const cols=40,pitch=.024,rows=Math.ceil((top-bottom)/pitch)+1
  const sheet=new Float32Array(rows*cols)
  const arc=cols/turn
  function sample(hip){
    sheet.fill(0)
    for(const {mesh,i} of points){
      mesh.getVertexPosition(i,pt).sub(hip)
      const u=atan2(pt.x,pt.z)*arc+cols,t=(top-pt.y)/pitch
      const r=hypot(pt.x,pt.z)+.0095
      const mid=Math.round(u),row=Math.round(t)
      for(let j=max(0,row-3);j<=min(rows-1,row+3);j++){
        const radius=r-.0012*(t-j)**2
        for(let k=mid-2;k<=mid+2;k++){
          const at=j*cols+k%cols
          sheet[at]=max(sheet[at],radius-.0029*(u-k)**2)
        }
      }
    }
  }
  function clearance(px,py,pz,hip,d){
    if(d<.005)return 0
    const x=px-hip.x,z=pz-hip.z
    const t=(top+hip.y-py)/pitch
    if(t<0||t>=rows-1)return 0
    const u=atan2(x,z)*arc+cols
    const left=floor(u)%cols,right=(left+1)%cols,row=floor(t)*cols
    const limit=lerp(lerp(sheet[row+left],sheet[row+right],u%1),
      lerp(sheet[row+cols+left],sheet[row+cols+right],u%1),t%1)
    const dist=hypot(x,z),diff=limit-dist
    if(diff<-.012||dist<.03)return 0
    const extra=(diff>.012?diff:(diff+.012)**2/.048)*smoothstep(d,.005,.069)
    return extra/dist
  }
  return {sample,clearance}
}
