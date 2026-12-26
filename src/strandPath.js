import {Vector3} from 'three'

// Open, centripetal Catmull–Rom for guide locks. Evaluate the tangent at
// each knot once and share the same scratch buffers across all the locks.
// The short distance table gives uniform intervals along each curve.
export function combSampler(maxKnots,steps){
  const density=16
  const vectors=n=>Array.from({length:n},()=>new Vector3())
  const slopes=vectors(maxKnots),tangents=vectors(maxKnots)
  const centres=vectors(steps+1),a=new Vector3(),b=new Vector3()
  const span=new Float64Array(maxKnots)
  const distances=new Float64Array((maxKnots-1)*density+1)
  function hermite(p,k,t,target){
    const q=t*t*(3-2*t)
    return target.copy(p[k]).lerp(p[k+1],q)
      .addScaledVector(tangents[k],span[k]*t*(1-t)*(1-t))
      .addScaledVector(tangents[k+1],span[k]*t*t*(t-1))
  }
  return function sample(p){
    const n=p.length-1
    if(n<1||n>=maxKnots)throw new RangeError('Unexpected guide size')
    for(let i=0;i<n;i++){
      const slope=slopes[i].subVectors(p[i+1],p[i])
      span[i]=Math.sqrt(slope.length())||1
      slope.divideScalar(span[i])
    }
    tangents[0].copy(slopes[0])
    tangents[n].copy(slopes[n-1])
    for(let i=1;i<n;i++){
      tangents[i].copy(slopes[i-1]).lerp(slopes[i],span[i-1]/(span[i]+span[i-1]))
    }
    a.copy(p[0])
    let length=0,idx=0
    for(let k=0;k<n;k++){
      for(let j=1;j<=density;j++){
        hermite(p,k,j/density,b)
        length+=b.distanceTo(a)
        distances[++idx]=length
        a.copy(b)
      }
    }
    let next=1
    centres[0].copy(p[0])
    centres[steps].copy(p[n])
    for(let j=1;j<steps;j++){
      const at=length*j/steps
      while(next<idx&&distances[next]<at)next++
      const interval=distances[next]-distances[next-1]
      const t=(next-1+(interval?(at-distances[next-1])/interval:0))/density
      const k=Math.min(n-1,Math.floor(t))
      hermite(p,k,t-k,centres[j])
    }
    return centres
  }
}
