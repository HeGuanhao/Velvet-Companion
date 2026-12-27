import assert from 'node:assert/strict'
import {Vector3} from 'three'

// Check what the lowest display level actually submits. Count different
// guides, not 34 copies of the same lock, and inspect the packed path.
export function checkEarContours(actor){
  const {geometry:g,material:{uniforms:u},userData:{counts,style}}=actor.hair
  const {anchor,fibre}=g.attributes
  const {data,width}=u.paths.value.image,steps=u.segments.value
  const fit=u.earFit.value
  const pos=actor.root.getObjectByName('body').geometry.attributes.position
  assert.equal(anchor.itemSize,2)
  assert.equal(anchor.count,fibre.count)
  assert.equal(fit.length,4+2*14)
  assert(anchor.array.every(s=>s===-2||s===-1||s>=0&&s<=fit.length))
  assert(fit.every(p=>Number.isFinite(p.length())))
  for(const slot of actor.male?[1,2,3,4]:[1,2])assert(anchor.array.includes(slot),'sideburn '+style)

  const sideMask=u.earBox.value.map(box=>box.w>0)
  if(actor.male||style==='flow_tail')assert.deepEqual(sideMask,[false,false])
  if(['long01','flow_glam','culturalibre_hair_01'].includes(style))assert.deepEqual(sideMask,[true,true])
  if(style==='bob02')assert.deepEqual(sideMask,[false,true])

  for(const side of [0,1]){
    const label=style+' side '+side
    const box=u.earBox.value[side],span=u.earSpan.value[side]
    assert(box.x>box.y+25&&Math.abs(box.w)>50&&span.y>span.x+12,'empty ear '+label)
    const rows=u.earDepth.value.length/2
    for(const v of u.earDepth.value.slice(side*rows,(side+1)*rows)){
      assert(v.x>=span.x-.01&&v.x<=v.y&&v.y<=span.y+.01,'ear outline '+label)
    }
    // The highest point must follow the edited mesh, including the
    // forward/backward rotation. Coordinates use the hair shader's units.
    const id=actor.vertexIds.indexOf(12012-(side?0:6599))
    assert(id>=0)
    const top=new Vector3().fromBufferAttribute(pos,id).sub(u.origin.value).multiplyScalar(1000)
    const offset=5+side*14
    const crest=fit[offset-1+6]
    assert(Math.abs(top.y-7-crest.y)<.001&&Math.abs(top.z+(actor.male?98:86)-crest.z)<.001,label)

    const seen=new Set(),bands=new Uint16Array(13)
    let overEar=0,crossings=0
    for(let j=0;j<counts[0];j++){
      const guide=fibre.getX(j),s=anchor.getX(j)-offset
      if(s<0||s>=13||seen.has(guide))continue
      seen.add(guide)
      const k=Math.floor(s),end=anchor.getY(j)-offset
      assert(end>=0&&end<=13,'crossed ears '+label)
      if(end!==s){crossings++;continue}
      bands[k]++
      const move=fit[offset-1+k].clone().lerp(fit[offset+k],s-k)
      const base=(guide%512)*3*width+Math.floor(guide/512)*(steps+2)
      // The front lower layer must blend into the point of the
      // sideburn. Two separate long tips used to show up head-on.
      if(actor.male&&s<=1){
        const last=(base+steps)*4
        assert(data[last+1]>-32,'second sideburn from ear rim '+label)
        if(data[last+1]<-20)assert(Math.abs(data[last])<75,'split sideburn '+label)
      }
      for(let q=Math.ceil(steps*.74);q<=steps;q++){
        const n=(base+q)*4
        if(Math.abs(data[n+1]+move.y-top.y)>4||Math.abs(data[n+2]+move.z-top.z)>6)continue
        if(Math.sign(data[n])!==Math.sign(top.x)||Math.abs(data[n])<60)continue
        overEar++
        break
      }
    }
    assert(bands.every(n=>n>=4),'missing section '+label)
    assert(crossings>0&&overEar>=8,'exposed ear crest '+label+' '+overEar)
  }
}
