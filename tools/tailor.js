// Run through esbuild for the TypeScript asset loader. Export the two halves
// of a suit as independently skinnable proxies, preserving UVs and normal maps.
import * as T from 'three'
import { HumanAvatar, loadHumanPackage } from 'humanforge/human'
import {readFile, writeFile} from 'node:fs/promises'
import {gunzipSync, gzipSync} from 'node:zlib'
import {presets} from '../src/looks.js'

const root='public/human'
const pkg=await loadHumanPackage(root,{
  fetch: async path=>new Uint8Array(await readFile(path)).buffer,
  loadTexture: async ()=>new T.Texture()
})
const parts=[]
function glbWithIndex(bytes,index){
  const glb=gunzipSync(bytes)
  const len=glb.readUInt32LE(12)
  const doc=JSON.parse(glb.subarray(20,20+len))
  const acc=doc.accessors[doc.meshes[0].primitives[0].indices]
  if(acc.componentType!==5123)throw Error('Expected 16-bit indices')
  const i=doc.bufferViews[acc.bufferView]
  const bin=glb.subarray(28+len)
  const start=(i.byteOffset||0)+(acc.byteOffset||0)
  index.forEach((v,k)=>bin.writeUInt16LE(v,start+2*k))
  acc.count=index.length
  acc.min=[index.reduce((m,i)=>Math.min(m,i),Infinity)]
  acc.max=[index.reduce((m,i)=>Math.max(m,i),0)]
  const json=Buffer.from(JSON.stringify(doc))
  const padded=(json.length+3)&~3
  const result=Buffer.alloc(28+padded+bin.length,32)
  glb.copy(result,0,0,20)
  result.writeUInt32LE(result.length,8)
  result.writeUInt32LE(padded,12)
  json.copy(result,20)
  glb.copy(result,20+padded,20+len,28+len)
  bin.copy(result,28+padded)
  return gzipSync(result,{level:9})
}
function split(g,seam,mode){
  const pos=g.attributes.position, tris=g.index.array
  const parent=Array.from({length:pos.count},(_,x)=>x)
  const find=x=>x===parent[x]?x:parent[x]=find(parent[x])
  const weld=new Map()
  for(let i=0;i<pos.count;i++){
    const key=new T.Vector3().fromBufferAttribute(pos,i).toArray().map(x=>Math.round(x*10000)).join('/')
    if(weld.has(key))parent[i]=weld.get(key)
    else weld.set(key,i)
  }
  for(let i=0;i<tris.length;i+=3){
    const a=tris[i],b=tris[i+1],c=tris[i+2]
    parent[find(b)]=find(a)
    parent[find(c)]=find(a)
  }
  const max=new Map(),min=new Map()
  for(let i=0;i<pos.count;i++){
    const r=find(i)
    max.set(r,Math.max(max.get(r)||0,pos.getY(i)))
    min.set(r,Math.min(min.get(r)??Infinity,pos.getY(i)))
  }
  const result={top:[],bottom:[]}
  for(let i=0;i<tris.length;i+=3){
    // An open jacket can fall below the waist. Keep its buttons and cuffs
    // with the coat by separating the leg/skirt at component level. Only
    // the single-piece dress needs a cut, finished at runtime at the hem.
    const part=find(tris[i])
    const upper=mode==='coat'?min.get(part)>.69:mode==='camisole'?
      Math.max(pos.getY(tris[i]),pos.getY(tris[i+1]),pos.getY(tris[i+2]))>1.01:max.get(part)>seam
    const slot=upper?'top':'bottom'
    result[slot].push(tris[i],tris[i+1],tris[i+2])
  }
  return result
}

const options=[
  [
    ['female_sportsuit01','crop','stretch'],['female_casualsuit01','tee','jeans'],
    ['female_casualsuit02',null,'shorts'],['female_elegantsuit01','blouse','pencil'],
    ['toigo_female_suit','blazer',null,'coat'],['toigo_female_suit_2','longcoat','flare','coat'],
    ['toigo_camisole_dress_with_full_skirt','cami',null,'camisole']
  ],
  [
    ['male_casualsuit03','shirt','wash'],['male_casualsuit06','crew'],
    ['male_casualsuit05','jacket'],['male_elegantsuit01','suit','tailored'],
    ['male_casualsuit02','cable'],['toigo_suit_with_dinner_jacket','tux','dinner','coat'],
    ['toigo_male_suit_3',null,'wide','coat']
  ]
]
for(const [gender,items] of options.entries()){
  const avatar=new HumanAvatar(pkg)
  for(const [id,top,bottom,mode] of items){
    await avatar.setConfig({...presets[gender],clothes:[id]})
    const mesh=avatar.group.getObjectByName('clothes-'+id)
    const meta=pkg.manifest.proxies.find(p=>p.id===id)
    const indices=split(mesh.geometry,gender?1.138:1.022,mode)
    for(const [slot,code] of Object.entries({top,bottom})){
      if(!code)continue
      const part=slot+'_'+code, index=indices[slot]
      if(!index.length) throw new Error('No triangles in '+part)
      const visibleMask=[]
      for(const [a,b] of meta.deleteVerts??[]){
        for(let i=a;i<=b;i++){
          const y=avatar.positions[i*3+1]
          if(mode==='camisole'&&(y<1.073||y>1.187||Math.abs(avatar.positions[i*3])>.142))continue
          if((slot==='top')!==(y>(gender?1.035:.918)))continue
          const tail=visibleMask.at(-1)
          if(tail && tail[1]===i-1)tail[1]++
          else visibleMask.push([i,i])
        }
      }
      const file='proxies/'+part+'.glb.gz'
      const out=glbWithIndex(await readFile(root+'/'+meta.file),index)
      await writeFile(root+'/'+file,out)
      parts.push({...meta,id:part,file,deleteVerts:visibleMask,triangles:index.length/3})
      console.log(part,index.length/3,visibleMask.length)
    }
  }
}
await writeFile(root+'/pieces.json',JSON.stringify(parts))
