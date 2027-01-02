import {Vector3} from 'three'

// Local, orthographic contact patch. Z is distance along the outward
// normal, not a camera depth. Project just the relevant skinned triangles
// onto a small grid. This is built once per outfit / pose, never per frame.
export class Surface {
  constructor(center,outward,width=.38,size=80){
    this.center=center.clone()
    this.n=outward.clone().normalize()
    this.u=new Vector3(1,0,0)
    if(Math.abs(this.n.y)<.98)this.u.crossVectors(this.n,new Vector3(0,1,0)).normalize()
    this.v=new Vector3().crossVectors(this.n,this.u).normalize()
    this.size=size
    this.scale=(size-1)/width
    this.depth=new Float32Array(size*size).fill(-Infinity)
    this.temp=new Vector3()
  }
  project(p,target){
    const delta=this.temp.subVectors(p,this.center)
    const c=(this.size-1)*.5
    return target.set(c+delta.dot(this.u)*this.scale,c+delta.dot(this.v)*this.scale,delta.dot(this.n))
  }
  add(mesh,include,skinned=true){
    const {index,attributes:{position:p}}=mesh.geometry
    const memo=new Array(p.count),tmp=new Vector3()
    const point=i=>{
      if(memo[i]!==undefined)return memo[i]
      tmp.fromBufferAttribute(p,i)
      if(!include(tmp,i))return memo[i]=null
      if(skinned)mesh.getVertexPosition(i,tmp)
      return memo[i]=this.project(tmp,new Vector3())
    }
    // Garments can share a mesh with optional details such as a tie.
    // A hidden group cannot support a chain, a bag strap or a hand.
    const range=(start,end)=>{
      for(let k=start;k<end;k+=3){
        const a=point(index.array[k]);if(!a)continue
        const b=point(index.array[k+1]);if(!b)continue
        const c=point(index.array[k+2]);if(!c)continue
        this.triangle(a,b,c)
      }
    }
    if(Array.isArray(mesh.material)&&mesh.geometry.groups?.length){
      for(const {start,count,materialIndex} of mesh.geometry.groups)
        if(mesh.material[materialIndex]?.visible)range(start,Math.min(start+count,index.count))
    }else range(0,index.count)
    return this
  }
  triangle(a,b,c){
    const n=this.size
    const left=Math.max(0,Math.ceil(Math.min(a.x,b.x,c.x)))
    const right=Math.min(n-1,Math.floor(Math.max(a.x,b.x,c.x)))
    const top=Math.max(0,Math.ceil(Math.min(a.y,b.y,c.y)))
    const end=Math.min(n-1,Math.floor(Math.max(a.y,b.y,c.y)))
    if(left>right||top>end)return
    const bx=b.x-a.x,by=b.y-a.y,cx=c.x-a.x,cy=c.y-a.y
    const det=bx*cy-by*cx
    if(Math.abs(det)<1e-6)return
    for(let y=top;y<=end;y++)for(let x=left;x<=right;x++){
      const s=((x-a.x)*cy-(y-a.y)*cx)/det
      const t=((y-a.y)*bx-(x-a.x)*by)/det
      if(s<0||t<0||s+t>1)continue
      const k=n*y+x
      this.depth[k]=Math.max(this.depth[k],a.z+s*(b.z-a.z)+t*(c.z-a.z))
    }
  }
  gap(pos){
    const {x,y,z}=this.project(pos,this.sample??=new Vector3())
    const n=this.size,i=Math.floor(x),j=Math.floor(y)
    if(i<0||j<0||i>=n-1||j>=n-1)return Infinity
    const d=this.depth,k=i+j*n,a=x-i,b=y-j
    const h0=d[k]*(1-a)+d[k+1]*a,h1=d[k+n]*(1-a)+d[k+n+1]*a
    if(!Number.isFinite(h0+h1))return z-d[Math.round(x)+n*Math.round(y)]
    return z-(h0*(1-b)+h1*b)
  }
  place(point,gap){
    const d=this.gap(point)
    if(Number.isFinite(d))point.addScaledVector(this.n,gap-d)
    return point
  }
}
