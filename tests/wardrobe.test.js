import {test} from 'node:test'
import assert from 'node:assert/strict'
import {createGame,transact,products,restoreGame} from '../src/game.js'
import {wardrobe,findPiece,owns,pending,filterItems,garmentTags,totalPrice} from '../src/wardrobe.js'
import {presets} from '../src/looks.js'
import {faces,faceChoice,sculptFace} from '../src/faces.js'
import {restoreProfile} from '../src/profile.js'
import {garments} from '../src/garments.js'
import {selectGarment,matchGarment,dye,hexDye,currentColors,palettes,paletteColors,resetDye,outfitSamples} from '../src/dyes.js'
import {readdir} from 'node:fs/promises'
import {thumbnailKeys,verifyThumbnails} from '../tools/thumbnail-keys.js'

test('首尔穿搭按图试穿可以拆开解锁，已有下装和配色不重复收费',()=>{
  for(const gender of [0,1]){
    const state=createGame(),initial=structuredClone(state)
    const items=filterItems(state,gender,2,'首尔').matches
    assert.equal(items.length,4)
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
