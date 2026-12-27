// The Blender garment rack is fitted over one neutral rest pose. References
// are taken on the *unpressed* pattern. Recutting sleeves on a larger body
// can insert different midpoints, so runtime vertex numbers are not enough.
const fields=new WeakMap()
const stride=1024, step=224 // 14 mm cells expressed in sixteenths of a mm
const cell=(x,y,z)=>(x*stride+y)*stride+z

function buildField(block,ref){
  let field=fields.get(block)
  if(field)return field
  field=new Map()
  for(let k=0;k<ref.length;k+=3){
    const key=cell(Math.floor(ref[k]/step),Math.floor(ref[k+1]/step),Math.floor(ref[k+2]/step))
    let bucket=field.get(key)
    if(!bucket)field.set(key,bucket=[])
    bucket.push(k)
  }
  fields.set(block,field)
  return field
}

function lookup(field,xyz,delta,x,y,z,total){
  const a=Math.floor(x/step),b=Math.floor(y/step),c=Math.floor(z/step)
  const radius=step*step
  let sx=0,sy=0,sz=0,weight=0
  for(let i=a-1;i<=a+1;i++)for(let j=b-1;j<=b+1;j++)for(let l=c-1;l<=c+1;l++){
    const bucket=field.get(cell(i,j,l))
    if(!bucket)continue
    for(let n=0;n<bucket.length;n++){
      const k=bucket[n]
      const d=(xyz[k]-x)**2+(xyz[k+1]-y)**2+(xyz[k+2]-z)**2
      if(d<5)return k
      if(d>radius)continue
      const w=(1-d/radius)**2/(d+64)
      sx+=w*delta[k]
      sy+=w*delta[k+1]
      sz+=w*delta[k+2]
      weight+=w
    }
  }
  const fade=1/(weight+.000003)
  total[0]=sx*fade
  total[1]=sy*fade
  total[2]=sz*fade
  return -1
}

export function garmentSculpt(actor,g,id,indices,stay){
  const block=actor.atelier?.get('shape_'+id),pattern=g.userData.pattern
  if(!block||!pattern||pattern.base!==block.header.original)return
  const {count,units}=block.header
  const ref=block.array(Int16Array,0,count*3)
  const delta=block.array(Int16Array,count*6,count*3)
  const scale=1/(units*1000),temp=new Float32Array(3)
  const pos=g.attributes.position.array,anchor=pattern.points
  let field
  for(const i of indices){
    if(stay?.has(i))continue
    const k=i*3
    let j=k
    if(i>=pattern.base){
      const x=anchor[k]*16000,y=anchor[k+1]*16000,z=anchor[k+2]*16000
      if(i>=count||Math.abs(x-ref[k])>1.2||Math.abs(y-ref[k+1])>1.2||Math.abs(z-ref[k+2])>1.2){
        field??=buildField(block,ref)
        j=lookup(field,ref,delta,x,y,z,temp)
      }
    }
    const shape=j<0?temp:delta
    if(j<0)j=0
    pos[k]+=shape[j]*scale
    pos[k+1]+=shape[j+1]*scale
    pos[k+2]+=shape[j+2]*scale
  }
  g.userData.sculpt=block.header.id
  g.userData.pattern=null
}
