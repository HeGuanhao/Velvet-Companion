import {MathUtils} from 'three'

const {smoothstep,lerp}=MathUtils

// Sample the live forehead in the hair's coordinate system. A depth sheet
// per fit lets short roots follow edited head shapes without skinning each
// filament to a different triangle, or doing ray casts while animating.
const columns=133, rows=65
function depth(actor,origin){
  const g=actor.model?.face.geo??actor.detailMesh.geometry
  const p=g.attributes.position,ix=g.index.array
  const z=new Float32Array(columns*rows).fill(-99)
  const X=i=>p.getX(i)*1000+66, Y=i=>(p.getY(i)-origin.y)*1000-15, Z=i=>(p.getZ(i)-origin.z)*1000
  for(let j=0;j<ix.length;j+=3){
    const a=ix[j],b=ix[j+1],c=ix[j+2]
    if(Z(a)<-54||Y(a)<-14||Y(a)>79)continue
    const x=X(a),y=Y(a),bx=X(b)-x,by=Y(b)-y,cx=X(c)-x,cy=Y(c)-y
    const det=bx*cy-by*cx
    if(Math.abs(det)<.00001)continue
    const left=Math.max(0,Math.ceil(x+Math.min(0,bx,cx)))
    const right=Math.min(columns-1,x+Math.max(0,bx,cx))
    const bottom=Math.max(0,Math.ceil(y+Math.min(0,by,cy)))
    const top=Math.min(rows-1,y+Math.max(0,by,cy))
    for(let v=bottom;v<=top;v++)for(let u=left;u<=right;u++){
      const h=((u-x)*cy-(v-y)*cx)/det,k=((v-y)*bx-(u-x)*by)/det
      if(h<-.0001||k<-.0001||h+k>1.0001)continue
      const index=v*columns+u
      z[index]=Math.max(z[index],(1-h-k)*Z(a)+h*Z(b)+k*Z(c))
    }
  }
  return (x,y)=>{
    x+=66;y-=15
    if(x<0||x>=columns-1||y<0||y>=rows-1)return null
    const i=Math.floor(x),j=Math.floor(y),n=j*columns+i,k=n+columns
    if(Math.min(z[n],z[n+1],z[k],z[k+1])<-70)return null
    return lerp(lerp(z[n],z[n+1],x-i),lerp(z[k],z[k+1],x-i),y-j)
  }
}

export function growsUp({points,shoulder,tie}){
  const [p,q]=points
  return !shoulder&&!tie&&p.y>22&&p.y<54&&Math.abs(p.x)<56&&p.z>-24&&q.y>p.y+.58
}

export function fringeRoots(guides,paths,steps){
  const {data:array,width}=paths.image
  const pins=[]
  for(const [id,g] of guides.entries()){
    if(!growsUp(g))continue
    const start=4*((id%512)*3*width+Math.floor(id/512)*(steps+2))
    const baby=g.finish==='baby'
    const end=baby?17:12
    const count=1+Math.floor(steps*.41)
    for(let i=0;i<count;i++){
      const k=start+4*i,x=array[k],y=array[k+1],z=array[k+2]
      const distance=Math.hypot(x-array[start],y-array[start+1],z-array[start+2])
      if(distance>=end)break
      const release=smoothstep(distance,baby?5.1:.84,end)
      const rise=baby?-.054+distance*.097:-.75+distance*.327
      pins.push({k,x,y,z,release,rise})
    }
  }
  return (actor,uniforms)=>{
    if(!pins.length)return
    const at=depth(actor,uniforms.origin.value)
    const size=uniforms.headFit.value,v=uniforms.volume.value
    for(const {k,x,y,z,release,rise} of pins){
      const u=x*size.x*(1+v*.066*smoothstep(Math.abs(x),41,78))
      const h=y*lerp(1,size.y,smoothstep(y,8,95))+v*10*smoothstep(y,31,103)
      const d=at(u,h)
      const bias=size.z*smoothstep(y,23,76)*smoothstep(z,-63,-12)
      array[k+2]=d===null?z:lerp(d+rise-bias,z,release)
    }
    paths.needsUpdate=true
  }
}
