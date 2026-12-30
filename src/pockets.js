import {bindWaistband,button} from './waistband.js'
import {Vector3,MathUtils} from 'three'
const {lerp}=MathUtils

// Intersect a horizontal ray with the fitted panels. This follows the actual
// thigh on a broad or a narrow avatar, including when the fabric is graded
// independently of the legs. Source weights also anchor the sewn-on parts.
function surface(a,g){
  const hip=a.rest.Hips.point.y,p=g.attributes.position,ix=g.index.array
  const bins=new Map(),cell=y=>Math.floor(y*50)
  for(let k=0;k<ix.length;k+=3){
    const i=ix[k],j=ix[k+1],l=ix[k+2]
    const lo=Math.min(p.getY(i),p.getY(j),p.getY(l))
    const hi=Math.max(p.getY(i),p.getY(j),p.getY(l))
    if(hi<hip-.565||hi===lo)continue
    for(let h=cell(lo);h<=cell(hi);h++){
      if(!bins.has(h))bins.set(h,[])
      bins.get(h).push(k)
    }
  }
  return (side,theta,offset,lift,waist=false)=>{
    const y=hip-offset*.001
    const n=side>0?'Left':'Right'
    const start=a.rest[n+'UpLeg'].point,end=a.rest[n+'Leg'].point
    const t=MathUtils.clamp((start.y-y)/(start.y-end.y),0,1)
    const ox=waist?0:lerp(start.x,end.x,t)*.92,oz=waist?.024:lerp(.024,end.z,t)
    const dx=side*Math.sin(theta),dz=Math.cos(theta)
    let best=0,source
    for(const k of bins.get(cell(y))||[]){
      const i=ix[k],j=ix[k+1],l=ix[k+2]
      // Orthographic coordinates in the vertical plane normal to the ray.
      const x=(p.getX(i)-ox)*dz-(p.getZ(i)-oz)*dx,z=p.getY(i)-y
      const bx=(p.getX(j)-ox)*dz-(p.getZ(j)-oz)*dx-x,bz=p.getY(j)-y-z
      const cx=(p.getX(l)-ox)*dz-(p.getZ(l)-oz)*dx-x,cz=p.getY(l)-y-z
      const det=bx*cz-bz*cx
      if(Math.abs(det)<1e-12)continue
      const s=(cx*z-cz*x)/det,r=(bz*x-bx*z)/det
      if(s<-.0001||r<-.0001||s+r>1.0001)continue
      const px=(1-s-r)*p.getX(i)+s*p.getX(j)+r*p.getX(l)
      const pz=(1-s-r)*p.getZ(i)+s*p.getZ(j)+r*p.getZ(l)
      const distance=dx*(px-ox)+dz*(pz-oz)
      if(distance<=best||(!waist&&side*px<.006))continue
      best=distance
      source=[[i,1-s-r],[j,s],[l,r]]
    }
    if(!source)return
    return {q:new Vector3(ox+dx*(best+lift*.001),y,oz+dz*(best+lift*.001)),source,dx,dz}
  }
}

// Turn a newly cut edge back under the shorts. Each section inherits
// its exact supporting vertex, including blended weights at the knee.
function turnHem(g,vertex,indices){
  const edges=g.userData.cutEdges
  if(!edges?.length)return
  const p=g.attributes.position,frame=g.attributes.clothFrame
  const rings=new Map()
  function section(i){
    if(rings.has(i))return rings.get(i)
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i)
    const out=new Vector3(Math.sign(x)*frame.getY(i),0,frame.getZ(i)).normalize()
    const a=Math.atan2(out.z,out.x)
    const ring=[[0,.2,.71],[.8,.44,.95],[1.6,1.7,.91],[1.9,4.1,.99],
      [1.2,13.3,.97],[.37,15.1,.77],[0,15.6,.61],[-3.1,.34,.44],[-5.7,14,.32],
      [-13,25,.27],[-35,29,.21],[-53,35,.16]]
      .map(([r,h,shade])=>vertex(new Vector3(x,y+h*.001,z).addScaledVector(out,r*.001),[[i,1]],
        shade,13,h*.05,a))
    rings.set(i,ring)
    return ring
  }
  for(let e=0;e<edges.length;e+=2){
    const a=section(edges[e]),b=section(edges[e+1])
    for(let i=1;i<=6;i++)indices.push(a[i-1],b[i-1],a[i],a[i],b[i-1],b[i])
    for(const [i,j] of [[0,7],[7,8],[8,9],[9,10],[10,11]])indices.push(a[i],b[i],a[j],a[j],b[i],b[j])
  }
}

export function pockets(a,mesh,cut,vertex,indices,rim){
  // Skirts carry a continuous, lined hem. The cut on a box skirt is
  // the hidden lining, with no separate rolled trouser cuffs.
  if(!cut.closed)turnHem(mesh.geometry,vertex,indices)
  if(cut.cut==='stretch'||(cut.closed&&!rim))return
  const sample=surface(a,mesh.geometry)
  bindWaistband(a,mesh,cut,rim,sample,vertex,indices)
  if(cut.closed)return
  const denim=cut.yarn==='denim',short=cut.paired||!!cut.aboveKnee
  const hip=a.rest.Hips.point.y
  const top=a.lining?71:a.ring.length?
    Math.max(-28,(hip-Math.max(...a.ring.map(r=>r.body.y)))*1000+36):52
  const xScale=a.male?1:.92
  for(const side of [-1,1]){
    // u runs around the thigh and v runs down it. Sew the border back
    // to the supporting cloth so no paper-thin faces show at the side.
    const sew=(kind,w,h,shape)=>{
      const grid=[]
      for(let j=0;j<=h;j++)for(let i=0;i<=w;i++){
        const u=i/w,v=j/h
        const [theta,y,lift,shade]=shape(u,v)
        const point=sample(side,theta,y*xScale,lift)
        if(!point)return
        grid.push({...point,shade,u,v,lift})
      }
      const start=grid.map(({q,source,shade,u,v})=>vertex(q,source,shade,kind,u,v))
      function border(i,j){
        const p=grid[i],q=grid[j]
        const wall=v=>vertex(v.q.clone().addScaledVector(new Vector3(v.dx,0,v.dz),-(v.lift+.5)*.001),
          v.source,.38,kind,v.u,v.v)
        const x=wall(p),y=wall(q)
        indices.push(start[i],x,start[j],x,y,start[j])
      }
      for(let j=0;j<=h;j++)for(let i=0;i<=w;i++){
        const k=j*(w+1)+i,m=k-w-1
        if(i&&j)indices.push(start[m-1],start[k-1],start[m],start[k-1],start[k],start[m])
        if(i&&(!j||j===h))border(k-1,k)
        if(j&&(!i||i===w))border(m,k)
      }
    }
    const roll=u=>Math.sin(Math.PI*u)
    // Slanted front opening, a separate dark pocket bag and turned welt.
    const front=(s,t)=>{
      const u=t,theta=denim?.03+1.395*u:.42+.98*u
      const y=lerp(top,short?135:159,denim?.15*u+.85*Math.sin(1.47*u):u)
      return [theta-(s-.5)*.101,y+(s-.5)*6,1.9+2.6*roll(s),.66+roll(s)*.29]
    }
    sew(6,5,17,front)
    sew(11,2,17,(s,t)=>{
      const [ang,y]=front(1,t)
      return [ang-.022*s,y,2.7,.42]
    })
    if(denim){
      for(const end of [.048,.965]){
        const [theta,y]=front(.5,end)
        button(a.atelier?.get('waist'),'Rivet',sample(side,theta,y*xScale,4.2),1,vertex,indices)
      }
      // Five-sided rear patch pocket with a fold at the opening.
      const base=Math.max(top+8,49)
      const patch=(u,v)=>[2.42+1.067*u+.075*v*(1-u),
        base+8*u+v*(short?96:132)-(short?27:51)*Math.abs(u-.55)*v**4,
        1.8+1.4*roll(u)+2.*roll(v),.66+.096*roll(u)]
      sew(12,16,15,patch)
      sew(12,16,3,(s,t)=>{
        const [x,y,h]=patch(s,t*.112)
        return [x,y,h+1.3+roll(t),.74]
      })
    }else{
      const base=Math.max(top+19,57)
      sew(6,13,4,(u,v)=>[2.39+1.01*u,base+10*u+v*17,2.1+1.6*roll(v),.77+.15*roll(v)])
      sew(11,13,2,(u,v)=>[2.37+1.05*u,base+10*u+v*4-1,2.4,.44])
      if(a.male)button(a.atelier?.get('waist'),'Horn',sample(side,2.85,(base+27)*xScale,1.5),.67,vertex,indices)
    }
    if(cut.leg==='utility'||cut.leg==='ranger'){
      // Box pocket, bellow gussets, hanging webbing and a separate flap.
      const box=(u,v)=>[.73+1.59*u,209+157*v,
        4+10*roll(u)*(.73+.47*roll(v))+3.3*Math.sin(3*Math.PI*u),.81+.119*roll(u)]
      sew(9,24,16,box)
      for(const c of [.18,.78])sew(9,4,13,(s,t)=>{
        const [x,y,h]=box(c+s*.075,.04+.92*t)
        return [x,y,h+1.6*roll(s)+1.7,.72+.18*roll(s)]
      })
      sew(9,24,7,(u,v)=>{
        const [x,y,h]=box(u,v*.28)
        return [x,y-9+v*11*(1-Math.abs(2*u-1)),h+4.8+v*2.4,.98-.06*v]
      })
      sew(4,4,12,(u,v)=>[1.46+.126*u,222+96*v,17+1.9*roll(u),.81+.17*roll(u)])
      sew(7,6,4,(u,v)=>[1.41+.219*u,252+13*v,20+1.8*roll(u),.74+.18*roll(v)])
    }
  }
}
