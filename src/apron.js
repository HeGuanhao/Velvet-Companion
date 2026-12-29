import {Vector3,MathUtils} from 'three'
const {lerp,smoothstep}=MathUtils

// Measure on the fitted shirt, switching projection on the shoulder so
// both long straps stay continuous from chest stud to opposite waist.
export function apronHarness(a,front,top,back,vertex,indices){
  const neck=a.rest.Neck.point.y,scale=1+.062*(a.config.build||0)
  const start=(a.male?.122:.107)*scale-.016
  const crown=.093*scale
  const point=(x,y,z)=>new Vector3(x,y,z)
  for(const side of [-1,1]){
    const across=[]
    const cols=8
    for(let i=0;i<=cols;i++){
      const u=i/cols,x=crown+.019*(u-.5)
      const path=[]
      const append=(pos,src,n)=>{
        const shade=.86+.135*Math.sin(Math.PI*u)
        const radius=.0049+.0009*Math.sin(Math.PI*u)
        path.push({pos:pos.addScaledVector(n,radius),src,n,shade})
      }
      const at=edge=>side*(edge+.019*(u-.5))
      const toFront=point(0,0,1),toBack=point(0,0,-1)
      // End both vertical parts on the same shoulder cross section.
      const root=neck-.073
      const left=front(x*side,root),right=back(x*side,root)
      for(let j=0;j<=16;j++){
        const t=j/16,y=lerp(neck-.165,root,t)
        const px=at(lerp(start,crown,smoothstep(t,.25,1)))
        const q=front(px,y)
        const above=.0084*(1-smoothstep(t,.24,.81))
        append(point(px,y,q.z+above),q.source,toFront)
      }
      for(let j=1;j<40;j++){
        const t=j/40,z=lerp(left.z,right.z,t)
        const q=top(side*x,z)
        // Taper the surface normal through the two changes of projection.
        const ang=Math.PI*smoothstep(t,-.05,1.05)
        const n=point(0,Math.sin(ang),Math.cos(ang))
        append(point(side*x,q?.z??root,z),q?.source??(t<.5?left:right).source,n)
      }
      for(let j=0;j<=57;j++){
        const t=j/57,y=lerp(root,neck-.364,t)
        const px=at(crown-(crown+.112*scale)*t*(.87+.13*t))
        const q=back(px,y)
        const cross=side>0?.004*Math.exp(-(((t-.49)*8)**2)):0
        append(point(px,y,q.z-cross),q.source,toBack)
      }
      // A strip has two returned edges. Smooth only along it to keep
      // the bridge over the shoulder free from kinks at the projection.
      for(let pass=0;pass<3;pass++){
        const prev=path.map(p=>p.pos.clone())
        for(let k=1;k<path.length-1;k++)path[k].pos.lerp(prev[k-1].lerp(prev[k+1],.5),.49)
      }
      across.push(path)
    }
    const width=cols+3,rows=across[0].length
    for(let j=0;j<rows;j++)for(let k=-1;k<=cols+1;k++){
      const i=Math.max(0,Math.min(cols,k))
      const {pos,src,n,shade}=across[i][j],wall=i!==k
      const p=wall?pos.clone().addScaledVector(n,-.0039):pos
      const id=vertex(p,src,wall?.55:shade,41,i/cols,j/(rows-1))
      if(j>0&&k>=0)indices.push(id-width-1,id-width,id-1,id-1,id-width,id)
    }
  }
}
