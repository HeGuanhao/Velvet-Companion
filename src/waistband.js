import {MathUtils,Vector3} from 'three'

const tau=2*Math.PI
const direction=(q,t)=>q.set(Math.sin(t),0,Math.cos(t))
const centre=.024

// Transfer a shaped Blender part to a fitted pattern. All ornaments share
// the edging draw call. A rigid stud uses one tangent frame, whereas the
// fabric strips pick up the triangle and skin weights at every stitch.
function press(block,name,embed,vertex,indices){
  const [at,n,m]=block.header[name]
  const count=(n+1)*(m+1),v=block.array(Float32Array,at,7*count)
  const points=[]
  for(let i=0;i<v.length;i+=7){
    const anchor=embed(v[i],v[i+1],v[i+2])
    if(!anchor)return
    points.push(anchor)
  }
  for(let i=0,j=0;i<count;i++,j+=7){
    const {q,source}=points[i]
    const k=vertex(q,source,v[j+3],v[j+4],v[j+5],v[j+6])
    if(i>n&&i%(n+1))indices.push(k-n-2,k-1,k,k-n-2,k,k-n-1)
  }
}

export function button(block,name,seat,scale,vertex,indices){
  if(!seat||!block)return
  const {q,source,dx,dz}=seat
  press(block,name,(x,y,z)=>({
    q:q.clone().addScaledVector(new Vector3(x*dz+z*dx,y,z*dz-x*dx),scale*.001),source
  }),vertex,indices)
}

export function bindWaistband(a,mesh,cut,rim,sample,vertex,indices){
  const block=a.atelier?.get('waist')
  if(!block||!rim||a.lining||['nuit','satin','box','runner'].includes(cut.finish))return
  const p=mesh.geometry.attributes.position
  const rows=rim.row.map(i=>{
    const q=new Vector3().fromBufferAttribute(p,i)
    return {i,q,t:Math.atan2(q.x,q.z-centre)}
  }).sort((a,b)=>a.t-b.t)
  const arc=rows.reduce((n,r,i)=>n+r.q.distanceTo(rows[(i+1)%rows.length].q),0)
  if(arc<.42||arc>1.8)return
  rows.unshift({...rows.at(-1),t:rows.at(-1).t-tau})
  rows.push({...rows[1],t:rows[1].t+tau})
  const hip=a.rest.Hips.point.y
  const onRim=(angle,depth,lift)=>{
    const t=MathUtils.euclideanModulo(angle+Math.PI,tau)-Math.PI
    const i=Math.max(1,rows.findIndex(r=>r.t>=t))
    const left=rows[i-1],right=rows[i]
    const f=(t-left.t)/Math.max(.00001,right.t-left.t)
    const q=left.q.clone().lerp(right.q,f)
    if(depth>1){
      const hit=sample(1,t,(hip-q.y)*1000+depth,lift,true)
      if(hit)return hit
    }
    q.addScaledVector(direction(new Vector3(),t),lift*.001)
    q.y-=depth*.001
    return {q,source:[[left.i,1-f],[right.i,f]],dx:Math.sin(t),dz:Math.cos(t)}
  }
  const denim=cut.yarn==='denim',h=denim?1:.87
  press(block,'Waist binding',(x,y,z)=>onRim(tau*x/1000,-y*h,z),vertex,indices)
  if(cut.closed)return
  const radians=tau/(arc*1000)
  for(const t of [0.51,1.96,2.76]){
    for(const side of [-1,1]){
      press(block,'Keeper',(x,y,z)=>onRim(t*side+x*radians,-y*h,z),vertex,indices)
    }
  }
  press(block,'Fly',(x,y,z)=>onRim(x*radians,-y*(cut.paired?.79:.94),z),vertex,indices)
  button(block,denim?'Tack':'Horn',onRim(0,16*h,3.1),denim?1.07:.87,vertex,indices)
}
