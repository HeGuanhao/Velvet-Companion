import {tops,bottoms} from '../../src/catalog.js'
import {garments} from '../../src/garments.js'

// Also run on the *compressed and re-opened* library. Passing Python-side
// checks is insufficient if a channel or an offset was lost in the bundle.
export const loomNames=['cotton','rib','denim','tweed','wool','cable','jersey','silk','velvet']

export const solvedPatterns=[...tops.flat(),...bottoms.flat()].map(([id])=>id)

function check(ok,key){
  if(!ok)throw Error('Invalid baked asset '+key)
}

export function inspectFinish(bank){
  const probe=bank.get('studio_probe'),film=bank.get('studio_display')
  check(probe?.header.width===512&&probe.header.height===256&&probe.header.space==='linear'&&
    probe.header.source==='Cycles'&&probe.header.luminance>0&&probe.header.format==='RGBA16F'&&
    probe.bytes.byteLength===8*512*256&&probe.array(Uint16Array,0,512*256*4).every(v=>v<0x7c00),'studio_probe')
  check(film?.header.size===64&&film.header.view==='AgX'&&film.header.display==='sRGB'&&
    film.header.format==='RGBA8-sRGB'&&film.bytes.byteLength===4*64**3&&
    film.header.span===10&&film.header.slope===64,'studio_display')
  const rgb=film.array(Uint8Array,0,4*64**3)
  let gray=-1
  for(let j=0;j<64;j++){
    const index=j*4*(64*64+64+1)
    check(rgb[index]>=gray&&rgb[index+3]===255&&Math.abs(rgb[index]-rgb[index+2])<6,'studio_display')
    gray=rgb[index]
  }
  check(rgb[0]<10&&gray>=243,'studio_display')
  for(const s of ['M','F']){
    const name='anatomy_'+s,asset=bank.get(name)
    check(asset,name)
    const {cage:n,level1:m,level2:k,units,sculpt,triangles,domain,source}=asset.header
    check(n===13380&&m===53514&&k>m&&k<=sculpt&&sculpt===214050&&triangles===428096&&
      domain==='welded'&&source==='Blender'&&units===512&&asset.bytes.byteLength===(k-n)*4+k*6,name)
    const pairs=asset.array(Uint16Array,0,2*(k-n))
    let last=-1
    for(let i=n;i<k;i++){
      if(i===m)last=-1
      const j=2*(i-n),a=pairs[j],b=pairs[j+1],key=a*65536+b
      check(a<b&&b<(i<m?n:m)&&key>last,name)
      last=key
    }
    const d=asset.array(Int16Array,4*(k-n),3*k)
    check(d.some(v=>Math.abs(v)>.5*units)&&d.every(v=>Math.abs(v)<=8.2*units),name)
  }
  const swatches=[...loomNames,'merino','welt'].map(n=>'surface_'+n)
  for(const name of [...swatches,'portrait_M','portrait_F']){
    const entry=bank.get(name)
    check(entry,name)
    const {header:h,bytes}=entry
    const n=h.size
    check(h.space==='linear'&&h.channels==='Nx Ny AO Roughness'&&h.bake==='Cycles',name)
    check(Number.isInteger(n)&&n>=128&&n<=4096&&bytes.byteLength===4*n*n,name)
    if(name.startsWith('surface_')){
      check('surface_'+h.kind===name&&h.repeatMM>=5&&h.repeatMM<=200&&h.threads>=1,name)
    }else check(h.span===320&&h.offset?.[0]===898.4&&h.offset[1]===1610,name)
    const data=entry.array(Uint8Array,0,n*n*4)
    const mins=[255,255,255,255],maxs=[0,0,0,0]
    let ao=0,rough=0
    for(let j=0;j<data.length;j+=4){
      for(let c=0;c<4;c++){
        mins[c]=Math.min(data[j+c],mins[c])
        maxs[c]=Math.max(data[j+c],maxs[c])
      }
      ao+=data[j+2]
      rough+=data[j+3]
    }
    check(mins.every((v,i)=>maxs[i]>v)&&mins[3]>20,name)
    if(name.startsWith('surface_')){
      check(Math.abs(h.avgAO-ao/(n*n*255))<.0021&&Math.abs(h.avgRoughness-rough/(n*n*255))<.0021,name)
    }
  }
  for(const [name,source] of bank){
    if(!name.startsWith('shape_'))continue
    const key='contact_'+name.slice(6),entry=bank.get(key),n=source.header.count
    check(entry?.header.count===n&&entry.bytes.byteLength===n&&entry.header.domain==='rest',key)
    check(entry.array(Uint8Array,0,n).every(v=>v>=56),key)
  }
  const key='layers_campus',layer=bank.get(key)
  check(layer,key)
  const {count,indices,parts,units}=layer.header
  check(count>0&&count<65536&&indices>0&&indices%3===0&&units==='mm'&&
    layer.bytes.byteLength===28*count+indices*2,key)
  const v=layer.array(Float32Array,0,count*7)
  check(v.every(Number.isFinite)&&layer.array(Uint16Array,count*28,indices).every(i=>i<count),key)
  let first=0
  const expected=[60,61,61,62,62,62,63,64,64,65,65,66,66]
  check(parts.map(p=>p.part).sort().join(',')===expected.join(','),key)
  for(const p of parts){
    check(p.start===first&&p.count>0&&Number.isInteger(p.count),key)
    first+=p.count
    for(let j=p.start;j<first;j++)check(v[j*7+6]===p.part&&Math.abs(v[j*7+2])<=49,key)
  }
  check(first===count,key)
  const contacts=bank.get('sewing_campus')
  check(contacts?.header.shell===bank.get('shape_top_campus').header.count&&
    contacts.header.parts===count&&contacts.bytes.byteLength===contacts.header.shell+count,'sewing_campus')
  const draft=bank.get('gores_satin'),seams=bank.get('sewing_satin')
  check(draft&&seams,'gores_satin')
  const {panels,sides,rows,stitches}=draft.header
  const n=sides*(rows+1)
  check(draft.header.rest==='flat'&&draft.header.units==='mm'&&draft.header.source==='Blender Cloth'&&
    draft.header.fabric==='silk'&&draft.header.frames===32&&panels===10&&rows===38&&sides===200&&
    stitches===panels*(rows+1)&&draft.header.count===n&&draft.bytes.byteLength===12*n,'gores_satin')
  check(seams.header.count===n&&seams.header.source==='Cycles'&&seams.bytes.byteLength===n&&
    seams.array(Uint8Array,0,n).some(v=>v<249),'sewing_satin')
  const outer=draft.array(Float32Array,0,3*n)
  for(let j=0;j<=rows;j++){
    let winding=0
    for(let i=0;i<sides;i++){
      const a=3*(j*sides+i),b=3*(j*sides+(i+1)%sides)
      const x=outer[a],y=outer[a+1],z=outer[a+2]-24
      const r=Math.hypot(x,z)
      const da=Math.atan2(z*outer[b]-x*(outer[b+2]-24),x*outer[b]+z*(outer[b+2]-24))
      check(da>.0009&&da<.136&&r>80&&r<375&&y>320&&y<965&&
        (!j||outer[a-3*sides+1]>y),'gores_satin')
      winding+=da
    }
    check(Math.abs(winding-2*Math.PI)<1.e-4,'gores_satin')
  }
  for(const id of solvedPatterns){
    const k='drape_'+id,a=bank.get(k),n=bank.get('shape_'+id).header.count
    const yoke=garments[id].layer==='lower'&&!garments[id].closed
    check(a?.header.count===n&&a.header.yoke===yoke&&a.bytes.byteLength===(yoke?7:6)*n&&a.header.domain==='rest'&&
      a.header.units===128&&a.header.source==='Blender Cloth'&&a.header.frames===27&&
      a.header.cut===garments[id].cut&&a.header.ease>0&&a.header.mass>0&&a.header.bend>0&&
      a.header.material&&a.header.contact==='body',k)
    if(yoke){
      const gate=a.array(Uint8Array,6*n,n)
      check(gate.includes(0)&&gate.includes(255),k)
    }
    const offsets=a.array(Int16Array,0,3*n)
    check(offsets.some(v=>Math.abs(v)>12)&&offsets.every(v=>Math.abs(v)<=128*a.header.maxMM+1),k)
  }
}
