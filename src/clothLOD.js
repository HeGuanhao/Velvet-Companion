import {BufferAttribute,BufferGeometry,SkinnedMesh,Vector3} from 'three'

// Link the coincident positions on a UV cut without merging UVs or weights.
export function seamLinks(p){
  const leader=new Uint32Array(p.count),seen=new Map()
  for(let i=0;i<p.count;i++){
    const key=Math.round(p.getX(i)*20000)*1e10+Math.round(p.getY(i)*20000)*1e5+Math.round(p.getZ(i)*20000)
    if(!seen.has(key))seen.set(key,i)
    leader[i]=seen.get(key)
  }
  return leader
}

// Close inspection is rendered on quadratic edge patches. Contact, pleats,
// the fitted belt and stitched details all retain their original indices.
// The triangle split and joint weights are constant between pose changes.
function pattern(g){
  const faces=g.index.array,base=g.attributes.position.count
  const edges=new Map(),left=[],right=[],tri=[]
  const split=(i,j)=>{
    if(i>j){const t=j;j=i;i=t}
    const key=i*base+j
    let id=edges.get(key)
    if(id===undefined){
      id=base+left.length
      edges.set(key,id);left.push(i);right.push(j)
    }
    return id
  }
  for(let k=0;k<faces.length;k+=3){
    const a=faces[k],b=faces[k+1],c=faces[k+2]
    const ab=split(a,b),bc=split(b,c),ca=split(c,a)
    tri.push(a,ab,ca,ab,b,bc,ca,bc,c,ab,bc,ca)
  }
  const fine=new BufferGeometry()
  fine.setIndex(tri)
  for(const [name,attr] of Object.entries(g.attributes)){
    const {itemSize:n,array:source}=attr
    const dest=new source.constructor((base+left.length)*n)
    dest.set(source)
    if(!['position','normal','skinIndex','skinWeight'].includes(name)){
      for(let k=0,t=source.length;k<left.length;k++){
        const l=left[k]*n,r=right[k]*n
        for(let j=0;j<n;j++)dest[t++]=(source[l+j]+source[r+j])*.5
      }
    }
    fine.setAttribute(name,new BufferAttribute(dest,n,attr.normalized))
  }
  const ix=fine.attributes.skinIndex.array,blend=fine.attributes.skinWeight.array
  const slots=new Int32Array(8),coeff=new Float32Array(8)
  for(let k=0;k<left.length;k++){
    let n=0
    for(let j=0;j<8;j++){
      const a=j<4?4*left[k]+j:4*right[k]+j-4
      if(blend[a]<1e-7)continue
      let p=0
      while(p<n&&slots[p]!==ix[a])p++
      if(p===n){slots[n]=ix[a];coeff[n++]=0}
      coeff[p]+=blend[a]
    }
    let total=0
    const offset=(base+k)*4
    for(let j=0;j<Math.min(n,4);j++){
      let p=0
      for(let i=1;i<n;i++)if(coeff[i]>coeff[p])p=i
      ix[offset+j]=slots[p]
      total+=blend[offset+j]=coeff[p]
      coeff[p]=0
    }
    for(let j=0;j<4;j++)blend[offset+j]/=total||1
  }
  // UV splits must give both sides of the edge the same midpoint.
  const leader=seamLinks(g.attributes.position)
  return {fine,left:Uint32Array.from(left),right:Uint32Array.from(right),
    directions:new Float32Array(base*3),leader,source:g.index,version:-1}
}

// Broad specular highlights reveal the coarse pattern under a smooth fabric.
// Filter normals only within the same facing panel, without shrinking the
// sleeve, moving contact points or crossing a sharp crease. The solver always
// recomputes unfiltered normals when it changes the fitted positions.
function softenPanel(layer){
  const {g,mesh}=layer
  // Smooth the two structured jackets as well. Their pile lobe reveals
  // facets at the shoulder even when the base cloth is very rough.
  const n=g.attributes.normal
  const amount=g.attributes.armhole?.63:Math.min(.83,(.74-mesh.material.roughness)*5.5)
  if(!(amount>0))return false
  if(layer.polished===n.version)return true
  const v=n.array,tri=g.index.array
  const acc=layer.normalScratch??=new Float32Array(n.count*4)
  function edge(a,b){
    const i=a*3,j=b*3,x=a*4,y=b*4
    const cosine=v[i]*v[j]+v[i+1]*v[j+1]+v[i+2]*v[j+2]
    if(cosine<.68)return
    const w=Math.min(1,(cosine-.68)*4)
    acc[x]+=v[j]*w;acc[x+1]+=v[j+1]*w;acc[x+2]+=v[j+2]*w;acc[x+3]+=w
    acc[y]+=v[i]*w;acc[y+1]+=v[i+1]*w;acc[y+2]+=v[i+2]*w;acc[y+3]+=w
  }
  for(let pass=0;pass<2;pass++){
    acc.fill(0)
    for(let i=0;i<tri.length;i+=3){
      const a=tri[i],b=tri[i+1],c=tri[i+2]
      edge(a,b);edge(b,c);edge(c,a)
    }
    for(let j=0,i=0;j<acc.length;j+=4,i+=3){
      if(!acc[j+3])continue
      const f=amount/acc[j+3]
      v[i]=v[i]*(1-amount)+acc[j]*f
      v[i+1]=v[i+1]*(1-amount)+acc[j+1]*f
      v[i+2]=v[i+2]*(1-amount)+acc[j+2]*f
    }
    g.normalizeNormals()
  }
  // Some patterns split a smooth panel along their UV islands. Match only
  // coincident points with compatible normals, keeping the seam in the UVs.
  if(!layer.uvJoins){
    const p=g.attributes.clothOrigin||g.attributes.position
    const leader=seamLinks(p),pairs=[]
    for(let i=0;i<n.count;i++)if(leader[i]!==i)pairs.push(i,leader[i])
    layer.uvJoins=Uint32Array.from(pairs)
  }
  const pairs=layer.uvJoins
  for(let q=0;q<pairs.length;q+=2){
    const i=pairs[q]*3,j=pairs[q+1]*3
    const cosine=v[i]*v[j]+v[i+1]*v[j+1]+v[i+2]*v[j+2]
    if(cosine<.86)continue
    const x=v[i]+v[j],y=v[i+1]+v[j+1],z=v[i+2]+v[j+2]
    const len=Math.hypot(x,y,z)
    v[i]=v[j]=x/len
    v[i+1]=v[j+1]=y/len
    v[i+2]=v[j+2]=z/len
  }
  n.needsUpdate=true
  layer.polished=n.version
  return true
}

function press(g,state,polished){
  const sleeve=g.userData.pressedSleeve&&g.attributes.clothFrame
  const {fine,left,right,leader,directions}=state
  const p=g.attributes.position,n=g.attributes.normal
  if(state.version===p.version&&state.normalVersion===n.version)return
  state.normalVersion=n.version
  const dst=fine.attributes.position
  state.version=p.version
  dst.array.set(p.array)
  directions.fill(0)
  const a=new Vector3(),b=new Vector3(),v=new Vector3(),m=new Vector3(),offset=new Vector3()
  for(let i=0;i<p.count;i++){
    const k=leader[i]*3
    directions[k]+=n.getX(i)
    directions[k+1]+=n.getY(i)
    directions[k+2]+=n.getZ(i)
  }
  for(let i=0;i<p.count;i++)if(leader[i]===i)
    v.fromArray(directions,i*3).normalize().toArray(directions,i*3)
  for(let k=0;k<left.length;k++){
    const i=left[k],j=right[k]
    a.fromArray(directions,leader[i]*3)
    b.fromArray(directions,leader[j]*3)
    m.fromBufferAttribute(p,i)
    v.fromBufferAttribute(p,j).sub(m)
    m.addScaledVector(v,.5)
    if(a.dot(b)>.43){
      offset.copy(b).multiplyScalar(v.dot(b)).addScaledVector(a,-v.dot(a))
      // Keep long edges inside the elbow close to the fitted cage.
      // A full quadratic bulge can cross the far side of a tight fold.
      const bend=sleeve&&sleeve.getW(i)>.8&&sleeve.getW(j)>.8&&
        Math.abs(sleeve.getX(i)+sleeve.getX(j))<.214
      m.add(offset.multiplyScalar(bend?.055:.12).clampLength(0,.00155))
    }
    m.toArray(dst.array,(p.count+k)*3)
  }
  dst.needsUpdate=true
  if(!polished)fine.computeVertexNormals()
  else{
    // Interpolate the same normals for both levels. Recomputing these from
    // the smaller triangles alone puts a grid of highlights on curved panels.
    const dstN=fine.attributes.normal
    dstN.array.set(n.array)
    for(let k=0;k<left.length;k++){
      a.fromBufferAttribute(n,left[k])
      b.fromBufferAttribute(n,right[k])
      a.add(b).normalize().toArray(dstN.array,3*(p.count+k))
    }
    dstN.needsUpdate=true
  }
}

function discard(layer){
  const d=layer.detail
  if(!d)return
  layer.g.setDrawRange(d.start,d.count)
  d.shell.removeFromParent()
  d.fine.dispose()
  layer.detail=null
}

export function releaseCloth(actor){
  for(const layer of actor.fabric||[])discard(layer)
}

export function clothLOD(actor,close,legs){
  for(const [k,layer] of actor.fabric.entries()){
    const {mesh,g}=layer
    if(actor.shirt?.driver===mesh)continue
    if(layer.detail&&layer.detail.source!==g.index)discard(layer)
    const polished=!k&&softenPanel(layer)
    const active=k?legs:close
    if(active&&!layer.detail){
      const state=layer.detail=pattern(g)
      const {start,count}=g.drawRange
      const shell=state.shell=new SkinnedMesh(state.fine,mesh.material)
      state.start=start;state.count=count
      shell.name='detail-'+mesh.name
      shell.castShadow=mesh.castShadow
      shell.receiveShadow=mesh.receiveShadow
      shell.frustumCulled=false
      mesh.add(shell)
      shell.bind(mesh.skeleton,mesh.bindMatrix)
    }
    const d=layer.detail
    if(!d)continue
    if(active)press(g,d,polished)
    d.shell.visible=active
    g.setDrawRange(d.start,active?0:d.count)
  }
}
