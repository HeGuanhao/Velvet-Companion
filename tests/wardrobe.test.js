import {test} from 'node:test'
import {boutique,shopEntry,shopKinds,newShop,shopPage,priceOf,duePieces,isFree,inUse,shopLook} from '../src/boutique.js'
import {Bone,BufferGeometry,Float32BufferAttribute,MeshStandardMaterial,Skeleton,SkinnedMesh,Uint16BufferAttribute} from 'three'
import {clothLOD,releaseCloth} from '../src/clothLOD.js'
import assert from 'node:assert/strict'
import {allTab,stockPage,changeFilter} from '../src/pages.js'
import {accessorySlots,accessoryGroups,carriedByHand} from '../src/accessories.js'
import {uniform,jobFor} from '../src/work.js'
import {createGame,transact,products,restoreGame,jobs} from '../src/game.js'
import {wardrobe,findPiece,owns,pending,filterItems,garmentTags,totalPrice} from '../src/wardrobe.js'
import {presets} from '../src/looks.js'
import {faces,faceChoice,sculptFace,studioPortrait} from '../src/faces.js'
import {restoreProfile,normalizeLook} from '../src/profile.js'
import {beards,complexions,makeupStyles,makeupPresets,applyMakeup,normalSpread} from '../src/vanity.js'
import {garments} from '../src/garments.js'
import {selectGarment,matchGarment,dye,hexDye,currentColors,palettes,paletteColors,resetDye,outfitSamples} from '../src/dyes.js'
import {readdir} from 'node:fs/promises'
import {thumbnailKeys,verifyThumbnails} from '../tools/thumbnail-keys.js'

test('眉眼、胡须与肤质可独立保存，升级不添加胡须或给另一位角色串色',()=>{
  assert.equal(normalizeLook({gender:1},1).beard,'none')
  assert.equal(normalizeLook({gender:0,beard:'short'},0).beard,undefined)
  const bad=normalizeLook({gender:1,beard:'unknown',complexion:'invalid',muscleTone:-5,stubble:2},1)
  assert.equal(bad.beard,'none')
  assert.equal(bad.complexion,presets[1].complexion)
  assert.equal(bad.muscleTone,-1)
  assert.equal(bad.stubble,1)
  for(const [beard] of beards)for(const [complexion] of complexions){
    const patch={beard,complexion,skinTexture:.32,muscleTone:-.81,stubble:.61,beardColor:'#564324',
      eyes:'#775c53',eyebrowDensity:.87,eyebrowColor:'#674631',eyebrows:'eyebrow003'}
    const look={...presets[1],...patch,detail:{orbitDepth:-.83,sculpt:.96,browAngle:.18}}
    const {looks}=restoreProfile({looks:[presets[0],look]})
    for(const [k,v] of Object.entries(patch))assert.equal(looks[1][k],v,k)
    for(const [k,v] of Object.entries(look.detail))assert.equal(looks[1].detail[k],v,k)
    assert.equal(looks[0].complexion,presets[0].complexion)
  }
})

test('首尔穿搭按图试穿可以拆开解锁，已有下装和配色不重复收费',()=>{
  for(const gender of [0,1]){
    const state=createGame(),initial=structuredClone(state)
    const items=filterItems(state,gender,2,'首尔').matches
    assert.equal(items.length,8)
    assert.equal(filterItems(state,gender,2,'新品').matches.length,4)
    assert.equal(filterItems(state,gender,3,'新品').matches.length,4)
    assert.equal(matchGarment(structuredClone(presets[gender])),false)
    for(const {key,price} of items){
      const [id,color]=garments[key].match
      const lower=findPiece(gender,3,id)
      assert(lower&&lower.price>0)
      const look=structuredClone(presets[gender])
      selectGarment(look,0,key)
      dye(look,key,'main','#543210')
      assert(matchGarment(look))
      assert.equal(matchGarment(look),false)
      assert.equal(look.clothes[1],id)
      assert.equal(look.bottomColor,color)
      assert.equal(look.topColor,'#543210')
      assert.deepEqual(pending(state,look).map(p=>p.code),[key,id])
      assert.deepEqual(state,initial)
      const result=transact({...state,coins:500},'unlock',[id],gender)
      assert(result.ok)
      assert.equal(result.state.coins,500-lower.price)
      assert.equal(totalPrice(pending(result.state,look)),price)
      const other=items.find(p=>p.key!==key&&garments[p.key].match[0]===id)
      if(other){
        selectGarment(look,0,other.key)
        assert(matchGarment(look))
        assert.equal(totalPrice(pending(result.state,look)),other.price)
        assert.equal(look.bottomColor,garments[other.key].match[1])
      }
    }
  }
})

test('离线衣橱打包清单覆盖所有脸型与实机缩略图',async()=>{
  const files=await readdir(new URL('../public/thumbs/',import.meta.url))
  const actual=files.filter(n=>n.endsWith('.webp')).map(n=>n.slice(0,-5))
  assert.deepEqual(actual.sort(),[...thumbnailKeys].sort())
  const images=Object.fromEntries(actual.map(key=>[key,true]))
  verifyThumbnails(images)
  for(const {id} of faces.flat()){
    delete images[id]
    assert.throws(()=>verifyThumbnails(images),new RegExp(id))
    images[id]=true
  }
})

test('筛选使用完整款式编号，分类可重叠，基础套装和鞋履免费',()=>{
  const g=createGame()
  for(const i of [0,1]){
    assert.equal(pending(g,presets[i]).length,0)
    for(const tab of [1,2,3,4]){
      const {items,tags}=filterItems(g,i,tab)
      assert.equal(new Set(items.map(q=>q.code)).size,items.length)
      for(const q of items){
        assert.equal(q.price===0,tab===4||q.index===0)
        if(tab===4)continue
        assert(q.tags.length&&Number.isInteger(q.price)&&q.price>=0)
        for(const tag of q.tags){
          const row=filterItems(g,i,tab,tag).matches.find(x=>x.code===q.code)
          assert.equal(items[row.index],q)
        }
      }
      for(const t of tags)assert(filterItems(g,i,tab,t).matches.length>0)
    }
  }
  const short=findPiece(0,3,'bottom_shorts')
  assert(short.tags.includes('牛仔')&&short.tags.includes('短裤'))
  assert.deepEqual(garmentTags({tags:['泳装','夏日','夏日']}),['泳装','夏日'])
  assert.notEqual(findPiece(1,1,'ponytail01').code,findPiece(0,1,'ponytail01').code)
})
test('一次购买多件完全结算，余额不足、重复或不匹配的清单不扣费',()=>{
  const picked=['hair1_flow_37','top_suit','bottom_tailored']
  const look=structuredClone(presets[1])
  look.hair='flow_37'
  selectGarment(look,0,'top_suit')
  selectGarment(look,1,'bottom_tailored')
  const state=createGame(),sum=totalPrice(pending(state,look))
  state.coins=sum-1
  const first=transact(state,'unlock',picked,1)
  assert(!first.ok&&first.state===state&&!state.owned.length)
  state.coins=sum
  const forged=[null,[],[picked[0],picked[0]],['top_suit','top_cable'],['top_blazer'],['shoes04'],
    ['top_shirt'],['top_suit','unknown'],[{code:'top_suit',price:1}]]
  for(const request of forged)assert.equal(transact(state,'unlock',request,1).ok,false)
  const owned=transact(state,'unlock',picked,1).state
  assert.equal(owned.coins,0)
  assert.equal(pending(owned,look).length,0)
  assert.equal(transact({...owned,coins:999},'unlock',picked,1).ok,false)
  dye(look,'top_suit','tie','#993333')
  assert.equal(pending(owned,look).length,0)
  assert.equal(transact(owned,'collect',look,1).state.designs[1][0].colors.tie,'#993333')
  assert(!transact(state,'collect',look,1).ok)
  assert(!transact(owned,'collect',{...look,pattern:4},1).ok)
})
test('色号、穿搭取色和局部还原保留其他分区，配色预览与实穿一致',()=>{
  assert.equal(hexDye(' Ab93E0 '),'#ab93e0')
  assert.equal(hexDye('#B7b35f'),'#b7b35f')
  for(const bad of [null,404,'#ff1','7a33ECdd','red',['#542811'],'##765433']){
    assert.equal(hexDye(bad),null)
  }
  const look=structuredClone(presets[1])
  for(const [i,getTab] of [[0,2],[1,3]]){
    for(const {key} of filterItems(createGame(),1,getTab).items){
      selectGarment(look,i,key)
      for(let p=0;p<palettes.length;p++){
        dye(look,key,'palette',p)
        assert.deepEqual(currentColors(look,key),paletteColors(key,p))
      }
    }
  }
  selectGarment(look,0,'top_suit')
  selectGarment(look,1,'bottom_wash')
  dye(look,'top_suit','main','#113366')
  dye(look,'top_suit','tie','#7c4523')
  dye(look,'top_suit','lapel','#456789')
  dye(look,'bottom_wash','stitch','#89feee')
  const samples=outfitSamples(look,0,'tie').map(q=>q.color)
  assert(samples.includes('#89feee')&&samples.includes('#113366')&&!samples.includes('#7c4523'))
  assert.equal(new Set(samples).size,samples.length)
  resetDye(look,'top_suit','lapel')
  assert.equal(currentColors(look,'top_suit').lapel,'#113366')
  const before=structuredClone(look)
  dye(look,'top_suit','palette',-1)
  dye(look,'top_suit','tie','pink')
  assert.deepEqual(look,before)
  resetDye(look,'top_suit','main')
  assert.equal(currentColors(look,'top_suit').tie,'#7c4523')
  assert.equal(currentColors(look,'top_suit').lapel,look.topColor)
})
test('体态能分别保留负值，两位角色独立保存，旧存档保留耳朵与原有体型',()=>{
  const old=presets.map(({chestFit,thighFit,calfFit,...c})=>({
    ...c,build:-.42,waistFit:.19,detail:{...c.detail,earSize:-.16}
  }))
  const {looks}=restoreProfile({looks:old})
  for(const c of looks){
    assert.deepEqual([c.build,c.waistFit,c.chestFit,c.thighFit,c.calfFit],[-.42,.19,0,0,0])
    assert.equal(c.detail.earSize,-.16)
  }
  const a={chestFit:-.51,thighFit:.23,calfFit:-.74}
  const b={chestFit:.4,thighFit:-.29,calfFit:.33}
  Object.assign(looks[0],a)
  Object.assign(looks[1],b)
  const saved=restoreProfile(JSON.parse(JSON.stringify({looks}))).looks
  for(const [i,row] of [a,b].entries())for(const [key,value] of Object.entries(row))assert.equal(saved[i][key],value)
  Object.assign(looks[1],{thighFit:3,calfFit:Infinity,chestFit:-8,taper:-1})
  const c=restoreProfile({looks}).looks[1]
  assert.deepEqual([c.chestFit,c.thighFit,c.calfFit,c.taper],[-1,1,0,0])
})
test('五官预设只写可编辑的五官，不改变耳朵、妆容、发型、衣服和身材',()=>{
  for(const [i,set] of faces.entries()){
    const person=structuredClone(presets[i])
    person.detail.earAngle=.49
    person.detail.earSize=.11
    person.lipColor='#a63060'
    person.eyebrows='eyebrow003'
    person.hairColor='#cead75'
    person.skinTint='#ba937d'
    person.build=.8
    const reference=structuredClone(person)
    assert.equal(faceChoice(person),0)
    for(const n of [1,2,0]){
      sculptFace(person,n)
      const saved=structuredClone(presets)
      saved[i]=person
      const restored=restoreProfile({looks:saved}).looks[i]
      assert.equal(faceChoice(restored),n,set[n].name)
      assert.equal(restored.detail.earAngle,.49)
      assert.equal(restored.detail.earSize,.11)
      assert.equal(restored.lipColor,'#a63060')
      for(const key of ['eyebrows','hairColor','skinTint','build','clothes','hair'])
        assert.deepEqual(restored[key],reference[key])
    }
    assert.deepEqual(person,reference)
    person.detail.jaw=.69
    assert.equal(faceChoice(person),-1)
  }
})
test('上下眼影独立存储，新下颌线尊重原有脸型和旧存档',()=>{
  for(const [i,look] of presets.entries()){
    const legacy=structuredClone(look)
    delete legacy.lowerShadowAmount
    delete legacy.lowerShadowColor
    delete legacy.detail.jawLine
    legacy.shadowColor='#89586b'
    legacy.shadowAmount=.37
    const saved=structuredClone(presets)
    saved[i]=legacy
    const old=restoreProfile({looks:saved}).looks[i]
    assert.equal(old.lowerShadowAmount,0)
    assert.equal(old.detail.jawLine,0)
    assert.equal(old.shadowAmount,.37)
    assert.equal(old.shadowColor,'#89586b')
    assert(restoreProfile(null).looks[i].lowerShadowAmount>0)
    legacy.lowerShadowAmount=.58
    legacy.lowerShadowColor='#85475c'
    legacy.detail.jawLine=-.24
    const data=restoreProfile({looks:saved})
    assert.deepEqual(restoreProfile(data),data)
    const next=data.looks[i]
    assert.equal(next.lowerShadowColor,'#85475c')
    assert.equal(next.lowerShadowAmount,.58)
    assert.equal(next.shadowAmount,.37)
    assert.equal(next.detail.jawLine,-.24)
    legacy.lowerShadowAmount=-2
    legacy.detail.jawLine=2
    const limited=restoreProfile({looks:saved}).looks[i]
    assert.equal(limited.detail.jawLine,1)
    assert.equal(limited.lowerShadowAmount,0)
  }
})
test('旧存档保留已穿、收藏、已购套装，迁移后不能靠试穿获得新款',()=>{
  const looks=structuredClone(presets)
  looks[1].hair='ponytail01'
  delete looks[1].hairMix
  looks[1].clothes[0]='top_tux'
  looks[1].detail.jaw=-.17
  const shift={id:'photo',gender:1,until:1820000100000}
  const old={game:{coins:738,day:'2026-12-23',shift,owned:['stars'],
    designs:[[{top:'top_blazer',topColor:'#332233',pattern:4}],[]]},looks,companion:1}
  const migrated=restoreProfile(old)
  assert.equal(migrated.game.coins,738)
  assert.deepEqual(shift,migrated.game.shift)
  assert.equal(migrated.companion,1)
  assert.equal(migrated.looks[1].detail.jaw,-.17)
  assert.equal(migrated.looks[1].hairMix,0)
  for(const id of ['hair1_ponytail01','top_tux','top_blazer','bottom_tailored'])assert(migrated.game.owned.includes(id))
  assert.deepEqual(restoreProfile(migrated),migrated)
  migrated.looks[1].clothes[0]='top_varsity'
  const next=restoreProfile(migrated)
  assert(!next.game.owned.includes('top_varsity'))
  assert.equal(next.looks[1].clothes[0],presets[1].clothes[0])
  for(const p of products.filter(q=>q.outfits)){
    const g=transact({...createGame(),coins:p.price},'buy',p.id,1).state
    p.outfits.forEach((ids,i)=>ids.forEach((id,k)=>assert(owns(g,findPiece(i,k+2,id)))))
  }
})
test('损坏的数据不进入材质、商品列表或姿势选择',()=>{
  const looks=[{gender:0,hair:'not-found',eyebrows:'???',clothes:[42,null,'shoes99'],volume:99,
    pattern:5,pose:'runway',detail:{headWidth:12,earAngle:-9,eyeSize:Infinity},hairColor:'url(bad)',
    dyes:{top_suit:{main:'#763448'},top_crop:{main:'red'}}}]
  const p=restoreProfile({looks,turns:[99,null],game:{coins:-1,owned:['bad','top_suit'],designs:[null,[]]}})
  assert.equal(p.game.coins,100)
  assert.equal(p.looks[0].volume,1)
  assert.equal(p.looks[0].detail.headWidth,.45)
  assert.equal(p.looks[0].detail.earAngle,-1)
  assert.equal(p.looks[0].hairColor,presets[0].hairColor)
  assert.equal(p.looks[0].pose,'idle')
  assert.deepEqual(p.looks[0].dyes,{})
  assert.deepEqual(p.game.owned,[])
  assert.deepEqual(restoreGame(null),createGame())
})

test('试用定妆只改当前五官、妆容和肤质，保留耳型、发色、身材、姿势与穿搭',()=>{
  for(const [index,base] of presets.entries()){
    const c=structuredClone(base)
    Object.assign(c,{hairColor:'#502a24',height:.62,waistFit:-.4,pose:'sit',necklace:true,
      eyes:'#8283a4',eyebrowDensity:.125,eyebrows:'eyebrow003',skinTexture:.2,
      complexion:'weathered',lipAmount:0,lowerShadowColor:'#004411'})
    if(index)Object.assign(c,{beard:'goatee',stubble:.29})
    c.detail.earAngle=.48
    c.detail.earSize=.17
    c.detail.orbitDepth=-.43
    c.detail.eyeHeight=.34
    sculptFace(c,2)
    assert.equal(c.lipAmount,0)
    studioPortrait(c)
    assert.equal(faceChoice(c),0)
    assert.equal(c.detail.earAngle,.48)
    assert.equal(c.detail.earSize,.17)
    assert.equal(c.detail.eyeHeight,undefined)
    assert.equal(c.detail.orbitDepth,base.detail.orbitDepth)
    assert.deepEqual(c.clothes,base.clothes)
    assert.equal(c.waistFit,-.4)
    assert.equal(c.height,.62)
    assert.equal(c.pose,'sit')
    assert.equal(c.hairColor,'#502a24')
    assert.equal(c.necklace,true)
    for(const key of ['eyes','eyebrowDensity','eyebrows','skinTexture','complexion','lipAmount',
        'lowerShadowColor','beard','stubble'])assert.equal(c[key],base[key],key)
    assert.equal(normalizeLook(c,index).eyebrows,base.eyebrows)
    const snapshot=structuredClone(c)
    studioPortrait(c)
    assert.deepEqual(c,snapshot)
  }
})

test('近景和远景沿用同一片皮面的受光，保留折边、缝线和原有的骨骼权重',()=>{
  const panel=roughness=>{
    const g=new BufferGeometry()
    // The first two triangles make a gentle roll. The last one forms a sharp cuff.
    g.setAttribute('position',new Float32BufferAttribute([0,0,0,1,0,0,0,1,0,1,1,.2,1,0,-1],3))
    g.setAttribute('uv',new Float32BufferAttribute([0,0,1,0,0,1,1,1,.8,0],2))
    g.setAttribute('normal',new Float32BufferAttribute([0,0,1,0,0,1,0,0,1,.28,0,.96,0,1,0],3))
    g.setIndex([0,1,2,1,3,2,0,4,1])
    g.setAttribute('skinIndex',new Uint16BufferAttribute(new Array(20).fill(0),4))
    g.setAttribute('skinWeight',new Float32BufferAttribute(Array(5).fill([1,0,0,0]).flat(),4))
    const mesh=new SkinnedMesh(g,new MeshStandardMaterial({roughness}))
    const joint=new Bone()
    mesh.add(joint)
    mesh.bind(new Skeleton([joint]))
    return {mesh,g}
  }
  const leather=panel(.59),canvas=panel(.8)
  const actor={fabric:[leather]},g=leather.g
  const base=g.attributes.position.array.slice(),n=g.attributes.normal
  const unfiltered=n.array.slice()
  clothLOD(actor,true,false)
  const {fine}=leather.detail
  assert.equal(fine.index.count,4*g.index.count)
  assert.equal(g.drawRange.count,0)
  assert.deepEqual(g.attributes.position.array,base)
  assert.ok(n.getX(1)>0&&n.getX(3)<.28)
  assert.deepEqual(n.array.slice(-3),unfiltered.slice(-3))
  assert.deepEqual(fine.attributes.normal.array.slice(0,n.array.length),n.array)
  assert.equal(fine.attributes.uv.getX(5),.5)
  for(let i=0;i<fine.attributes.position.count;i++){
    assert.equal(fine.attributes.skinWeight.getX(i),1)
    const v=fine.attributes.normal
    assert.ok(Math.abs(Math.hypot(v.getX(i),v.getY(i),v.getZ(i))-1)<1e-6)
  }
  const normals=n.array.slice()
  for(let i=0;i<10;i++){
    clothLOD(actor,false,false)
    assert.equal(g.drawRange.count,Infinity)
    clothLOD(actor,true,false)
  }
  assert.deepEqual(n.array,normals)
  g.attributes.position.setZ(3,.1)
  g.attributes.position.needsUpdate=true
  g.computeVertexNormals()
  clothLOD(actor,true,false)
  assert.notDeepEqual(n.array,normals)
  assert.equal(fine.attributes.position.getZ(3),g.attributes.position.getZ(3))
  releaseCloth(actor)
  assert.equal(g.drawRange.count,Infinity)
  assert.equal(leather.detail,null)
  const matte={fabric:[canvas]}
  clothLOD(matte,true,false)
  assert.deepEqual(canvas.g.attributes.normal.array,unfiltered)
  releaseCloth(matte)
  for(const {mesh,g} of [leather,canvas]){
    mesh.skeleton.dispose()
    mesh.material.dispose()
    g.dispose()
  }
})

test('全部穿搭分页完整、不重复，筛选或切换已拥有后页码合法',()=>{
  const g=createGame()
  for(const gender of [0,1]){
    const first=stockPage(g,gender,allTab)
    const all=[]
    for(let page=0;page<first.pages;page++){
      const q=stockPage(g,gender,allTab,{page})
      assert.equal(q.page,page)
      assert(q.shown.length>0&&q.shown.length<=9)
      all.push(...q.shown)
    }
    assert.equal(new Set(all.map(item=>item.key)).size,first.total)
    const allPieces=wardrobe[gender].slice(2,5).flat()
    const want=[...seoulCodes[gender],...allPieces.map(item=>item.key),...products.filter(q=>q.outfits).map(q=>q.id),...jobs.map(q=>q.id)]
    assert.deepEqual(all.map(q=>q.key).sort(),want.sort())
    const seen=[]
    const arrivals=[...seoulCodes[gender],...allPieces.filter(q=>q.tags.includes('新品')).map(q=>q.key)]
    const filterNew=changeFilter({page:3},'新品')
    assert(first.tags.includes('新品'))
    const rack=stockPage(g,gender,allTab,filterNew)
    const sets=Array.from({length:rack.pages},(_,page)=>stockPage(g,gender,allTab,{...filterNew,page}).shown).flat()
    assert.deepEqual(sets.map(q=>q.key).sort(),arrivals.sort())
    assert.equal(rack.total,12)
    for(const tag of first.tags.filter(key=>key!=='新品')){
      const filter=changeFilter({page:4},tag)
      assert.equal(filter.page,0)
      const last=stockPage(g,gender,allTab,{...filter,page:1e5})
      assert.equal(last.page,last.pages-1)
      for(let page=0;page<last.pages;page++){
        const q=stockPage(g,gender,allTab,{...filter,page})
        assert(q.shown.every(item=>item.category===tag))
        seen.push(...q.shown.map(item=>item.key))
      }
    }
    assert.deepEqual(seen.sort(),want.sort())
    const defaults=stockPage(g,gender,allTab,changeFilter({page:3},'owned'))
    assert.equal(defaults.total,allPieces.filter(q=>!q.price).length)
    assert(defaults.shown.every(q=>!q.price&&!q.work))
    assert.equal(stockPage(g,gender,allTab,{page:-5}).page,0)
    assert.equal(stockPage(g,gender,allTab,{page:NaN}).page,0)
    for(const tab of [1,2,3,4]){
      const q=stockPage(g,gender,tab)
      assert.equal(q.total,wardrobe[gender][tab].length)
      assert(q.shown.length<=(tab===1?8:9))
    }
  }
})

test('妆容区域独立存档，未设置范围的旧妆容不改变，定妆和清妆能还原区域',()=>{
  for(const gender of [0,1]){
    const legacy=structuredClone(presets[gender])
    delete legacy.lowerShadowSpread
    const fresh=normalizeLook(legacy,gender)
    assert.equal(fresh.lowerShadowSpread,normalSpread)
    for(const field of Object.keys(makeupStyles)){
      assert.equal(fresh[field],undefined)
      for(const invalid of ['__proto__','constructor',false,{},['wide']])
        assert(!Object.hasOwn(normalizeLook({...legacy,[field]:invalid},gender),field))
      for(const [id] of makeupStyles[field]){
        const next=normalizeLook({...legacy,[field]:id,lowerShadowSpread:1.5},gender)
        assert.equal(next[field]??'classic',id)
        assert.equal(next.lowerShadowSpread,1)
        assert.equal(next.lowerShadowAmount,legacy.lowerShadowAmount)
        assert.equal(next.shadowAmount,legacy.shadowAmount)
        assert.equal(next.blushColor,legacy.blushColor)
      }
    }
    for(let i=0;i<makeupPresets.length;i++){
      const c=structuredClone(fresh)
      applyMakeup(c,i)
      assert.deepEqual(normalizeLook(c,gender),c)
      const after=structuredClone(c)
      studioPortrait(after)
      assert.equal(after.lowerShadowSpread,normalSpread)
      applyMakeup(c,0)
      for(const field of Object.keys(makeupStyles)){
        assert.equal(c[field],undefined)
        assert.equal(after[field],undefined)
      }
      assert.equal(c.blushAmount+c.shadowAmount+c.lowerShadowAmount+c.lipAmount,0)
    }
  }
})

test('配饰总类的五个独立栏位在换装和个人打工造型之间互不覆盖',()=>{
  assert.deepEqual(accessoryGroups.map(g=>g.id),['eyewear','handbag','watch','necklace','earrings'])
  for(const gender of [0,1])for(const {id,items} of accessorySlots)for(const [key] of items){
    const worn={...presets[gender],eyewear:'glint',watch:'classic',handbag:'courier',
      earStyle:'stud',chainStyle:'coin',earrings:true,necklace:true,[id]:key}
    const c=normalizeLook(worn,gender)
    for(const slot of accessoryGroups)assert.equal(c[slot.id],worn[slot.id])
    for(const job of jobs){
      const own=uniform(c,job.id,'own')
      assert.equal(own.handbag,carriedByHand(c.handbag)?undefined:c.handbag)
      assert.equal(own.eyewear,worn.eyewear)
      assert.equal(own.earStyle,'stud')
      assert.equal(own.chainStyle,'coin')
      assert.equal(c.handbag,worn.handbag)
    }
  }
})

test('配饰栏分别存取。拒绝跨栏编号，移除预览工种，不覆盖已有耳饰',()=>{
  const options={eyewear:'surf',watch:'classic',handbag:'ivory'}
  for(const gender of [0,1]){
    const legacy=normalizeLook(presets[gender],gender)
    const look=normalizeLook({...legacy,...options,workRole:'coffee'},gender)
    assert(!('workRole' in look))
    assert.equal(look.earStyle,legacy.earStyle)
    for(const {id} of accessorySlots){
      assert.equal(legacy[id],undefined)
      assert.equal(look[id],options[id])
      for(const bad of [id==='watch'?'ivory':'classic','__proto__',null,{},[look[id]]]){
        const without=normalizeLook({...look,[id]:bad},gender)
        assert.equal(without[id],undefined)
        for(const q of accessorySlots)if(q.id!==id)assert.equal(without[q.id],options[q.id])
      }
    }
    assert.deepEqual(pending(createGame(),look),pending(createGame(),legacy))
  }
})

test('工作造型可以预览并按期限借用，换装和领取报酬不转移制服所有权',()=>{
  const now=1812345678000
  for(const gender of [0,1])for(const job of jobs){
    const initial={...structuredClone(presets[gender]),eyewear:'surf',handbag:'ivory',watch:'classic',pose:'sit'}
    const saved=structuredClone(initial)
    const work=uniform(initial,job.id)
    const g=createGame(),shift=transact(g,'job',job.id,gender,now)
    assert(shift.ok)
    const end=now+job.seconds*1000
    assert.equal(jobFor(shift.state.shift,gender,end-1),job.id)
    assert.equal(jobFor(shift.state.shift,1-gender,now),null)
    assert.equal(jobFor(shift.state.shift,gender,end),null)
    assert.equal(work.pose,'idle')
    assert.equal(work.workRole,job.id)
    const swapped=transact(shift.state,'workwear','own',gender,now+1000)
    assert(swapped.ok)
    assert.deepEqual(swapped.state.shift,shift.state.shift)
    assert.equal(swapped.state.coins,shift.state.coins)
    assert.equal(swapped.state.workwear,'own')
    assert.equal(shift.state.workwear,'uniform')
    const personal=uniform(initial,job.id,swapped.state.workwear)
    assert.equal(personal.workRole,job.id)
    assert.deepEqual(personal.clothes,saved.clothes)
    assert.equal(personal.pose,'idle')
    assert.equal(personal.handbag,undefined)
    assert.equal(personal.eyewear,'surf')
    assert.equal(personal.watch,'classic')
    assert.equal(transact(swapped.state,'workwear','invalid',gender,now).ok,false)
    assert.deepEqual(transact(swapped.state,'workwear','uniform',gender,now).state,shift.state)
    assert.equal(work.handbag,undefined)
    assert.equal(work.watch,job.id==='photo'?'classic':undefined)
    assert.equal(work.eyewear,job.id==='show'?'surf':undefined)
    assert(work.clothes.every((key,i)=>findPiece(gender,i+2,key)))
    assert.deepEqual(initial,saved)
    assert.equal(shift.state.coins,g.coins)
    assert.deepEqual(shift.state.owned,[])
    assert(!transact(shift.state,'claim',null,gender,end-1).ok)
    const result=transact(shift.state,'claim',null,gender,end)
    assert.equal(result.state.coins,g.coins+job.pay)
    assert.deepEqual(result.state.owned,[])
    assert.equal(result.state.shift,null)
    assert.equal(jobFor({gender,id:'toString',until:end},gender,now),null)
    assert.equal(uniform(initial,null),initial)
  }
})

const seoulCodes=[['F01','F04','F05','F12'],['M01','M04','M05','M07']]
const sharedCodes=['G01','G03','G05','G08','P01','P05','P08','E01','E06','B02','B03']
test('商城编号覆盖选款，按角色、种类、持有状态搜索翻页不漏款',()=>{
  for(const gender of [0,1]){
    const game=createGame(),items=boutique[gender],ids=[...seoulCodes[gender],...sharedCodes]
    const first=shopPage(game,gender,newShop())
    assert.equal(first.count,ids.length+8)
    assert.equal(new Set(items.map(q=>q.id)).size,items.length)
    assert.deepEqual(new Set(items.flatMap(q=>q.edition?[q.edition]:[])),new Set(ids))
    for(const q of items)assert(!q.art||thumbnailKeys.includes(q.art),q.art)
    const all=filter=>{
      const {pages,count}=shopPage(game,gender,filter)
      const batch=Array.from({length:pages},(_,page)=>shopPage(game,gender,{...filter,page}).shown).flat()
      assert.equal(batch.length,count)
      assert.equal(new Set(batch).size,count)
      return batch
    }
    assert.deepEqual(all({range:'全店'}),items)
    assert.deepEqual(all({range:'已拥有'}),items.filter(q=>priceOf(game,q)===0))
    assert.deepEqual(all({range:'待解锁'}),items.filter(q=>priceOf(game,q)>0))
    for(const category of shopKinds)
      assert.deepEqual(all({range:'全店',category}),items.filter(q=>q.kind===category))
    for(const id of ids){
      const results=all({query:id.toLowerCase()})
      assert.equal(results.length,id.startsWith('F')||id.startsWith('M')?3:1)
      assert(results.every(q=>q.edition===id))
      assert.equal(results[0],shopEntry(gender,id))
    }
    assert.deepEqual(all({query:' ｇ　０ ３ '}),[shopEntry(gender,'G03')])
    assert.equal(all({query:'下眼影'}).length,2)
    assert.equal(all({query:'配饰'}).length,7)
    assert.equal(all({query:seoulCodes[1-gender][0]}).length,0)
    assert.equal(shopPage(game,gender,{query:'<script>',page:999}).page,0)
    assert.equal(shopPage(game,gender,{page:999}).page,first.pages-1)
    assert.equal(shopPage(game,gender,{page:-1}).page,0)
    assert.equal(shopPage(game,gender,{range:'不存在',category:'不存在'}).count,first.count)
  }
})

test('商城套装沿用衣柜收据，试穿不改原造型，已购单件与免费鞋履自动抵扣',()=>{
  for(const gender of [0,1])for(const code of seoulCodes[gender]){
    const game={...createGame(),coins:500},look=structuredClone(presets[gender])
    const item=shopEntry(gender,code)
    const [top,bottom,shoe]=item.items
    const tried=shopLook(look,item)
    assert.deepEqual(tried.clothes,[top.key,bottom.key,shoe.key])
    assert.deepEqual(look,presets[gender])
    assert.equal(tried.bottomColor,garments[top.key].match[1])
    assert.equal(tried.pattern,0)
    assert.equal(shopLook(presets[1-gender],item),null)
    assert.equal(shopLook(look,{...item}),null)
    assert(inUse(tried,item))
    assert.deepEqual(duePieces(game,item),[top,bottom])
    assert.deepEqual(pending(game,tried),[top,bottom])
    assert.equal(priceOf(game,item),top.price+bottom.price)
    assert.equal(game.coins,500)
    const part=transact(game,'unlock',[bottom.code],gender)
    assert(part.ok)
    assert.equal(priceOf(part.state,item),top.price)
    assert.equal(priceOf(part.state,shopEntry(gender,bottom.code)),0)
    assert.equal(priceOf(part.state,shopEntry(gender,top.code)),top.price)
    const paid=transact(part.state,'unlock',duePieces(part.state,item).map(q=>q.code),gender)
    assert(paid.ok)
    assert.equal(paid.state.coins,500-top.price-bottom.price)
    assert.equal(priceOf(paid.state,item),0)
    const rack=stockPage(paid.state,gender,allTab,{tag:'套装',owned:true})
    assert.equal(rack.shown.length,1)
    assert.equal(rack.shown[0].ensemble,item)
    assert.equal(rack.shown[0].price,0)
    assert.deepEqual(pending(paid.state,tried),[])
    assert.deepEqual(normalizeLook(tried,gender).clothes,tried.clothes)
    assert(!transact(paid.state,'unlock',[top.code],gender).ok)
    dye(tried,top.key,'main','#331122')
    assert.equal(shopLook(tried,item).topColor,'#331122')
    assert.equal(shopLook(look,shopEntry(gender,'stars')),null)
  }
})

test('新配饰与妆容可独立叠加、保存和撤回，不清空唇色或另一处妆容',()=>{
  for(const gender of [0,1]){
    const original=structuredClone(presets[gender]),game=createGame()
    let look={...original,lipColor:'#bc6778',watch:'classic'}
    for(const id of sharedCodes){
      const item=shopEntry(gender,id),before=structuredClone(look)
      const next=shopLook(look,item)
      assert.deepEqual(look,before)
      assert(isFree(item)&&inUse(next,item)&&priceOf(game,item)===0)
      look=normalizeLook(next,gender)
      assert(inUse(look,item),id+' normalized')
      assert.equal(look.lipColor,'#bc6778')
      assert.equal(look.watch,'classic')
      assert.deepEqual(look.clothes,original.clothes)
      if(id[0]==='B')assert(inUse(look,shopEntry(gender,'E06')))
      if(id[0]==='P')assert(inUse(look,shopEntry(gender,'G08')))
    }
    assert.deepEqual(pending(game,look),[])
  }
})
