import {test} from 'node:test'
import {frameClock} from '../src/frameClock.js'
import assert from 'node:assert/strict'
import {transact,createGame,remaining,jobs,products,canPattern,restoreGame,petProgress,petReward} from '../src/game.js'
import {productLook} from '../src/product-look.js'
import {presets} from '../src/looks.js'
import {poses} from '../src/poses.js'
import {shapes} from '../src/fit.js'
import {tops,bottoms,shoes} from '../src/catalog.js'
test('时装秀十分钟后发放 480 金币，已接的旧任务保留结束时间',()=>{
  const now=Date.now(),game=transact(createGame(),'job','show',1,now).state
  assert.equal(game.shift.until,now+600000)
  assert.equal(transact(game,'claim',null,1,now+599999).ok,false)
  assert.equal(transact(game,'claim',null,1,now+600000).state.coins,game.coins+480)
  game.shift.until=now+3600000
  assert.equal(restoreGame(game).shift.until,game.shift.until)
})
test('显示刷新率不改变动作速度，桌宠待机限帧，暂停后不追帧',()=>{
  for(const hz of [60,90,120,144,165])for(const fps of [15,30,60]){
    const step=frameClock()
    let time=0,frames=0
    for(let i=0;i<4*hz;i++){
      const dt=step(i*1000/hz+.13*Math.sin(i),fps)
      if(dt)frames++
      time+=dt
    }
    assert.equal(frames,4*fps)
    assert(Math.abs(time-4)<1/hz+.001)
    assert.equal(step(4100,0),0)
    assert(Math.abs(step(30000,60)-1/60)<.0001)
    assert(step(80000,60)<=.05)
    assert.equal(step(80001,60),0)
  }
})
test('桌宠金币从旧档零次开始，跨日保留间隔，浏览器不能自行发奖',()=>{
  const now=new Date(2026,11,27,23,59,50).getTime()
  const old=restoreGame({version:2,coins:754})
  assert.deepEqual(petProgress(old,now),{count:0,wait:0,full:false,early:false})
  const g=restoreGame({...old,petCount:petReward.limit,petDay:20261227,lastPetCoin:now})
  assert.equal(petProgress(g,now+1).full,true)
  assert.equal(petProgress(g,now-1000).early,true)
  assert.deepEqual(petProgress(g,now+11500),{count:0,wait:19,full:false,early:false})
  assert.equal(petProgress(g,now+30000).wait,0)
  assert.equal(transact(g,'petCoin','fake',1,now+60000).ok,false)
  assert.equal(g.coins,754)
  assert.equal(restoreGame({...g,petCount:-1}).petCount,0)
})
test('每日签到按本地日期结算，重复请求不加钱',()=>{
  const when=new Date(2026,11,27,23,59,59).getTime()
  const a=transact(createGame(),'checkin',null,0,when).state
  assert.equal(a.coins,180)
  assert.equal(transact(a,'checkin',null,1,when).ok,false)
  assert.equal(transact(a,'checkin',null,1,when+1100).state.coins,260)
})
test('派工到期前不能领取，重进后男女共享进度，只结算一次',()=>{
  for(const job of jobs){
    const a=transact(createGame(),'job',job.id,1,0).state
    const restored=JSON.parse(JSON.stringify(a))
    const end=job.seconds*1000
    assert.equal(remaining(a,end-10),1)
    assert.equal(transact(a,'job',job.id,0,1).ok,false)
    assert.equal(transact(a,'claim',null,1,end-1).ok,false)
    const b=transact(restored,'claim',null,0,end).state
    assert.equal(b.coins,100+job.pay)
    assert.equal(transact(b,'claim',null,1,end+1).state.coins,b.coins)
  }
})
test('全部商品可用，检查余额和重复购买',()=>{
  for(const p of products){
    const first={...createGame(),coins:p.price}
    const a=transact(first,'buy',p.id,0).state
    assert.equal(a.coins,0)
    assert.equal(first.coins,p.price)
    assert.equal(transact({...a,coins:999},'buy',p.id,1).ok,false)
    assert.equal(transact({...first,coins:p.price-1},'buy',p.id,1).ok,false)
    if(p.pose)assert(poses.some(s=>s.id===p.pose&&s.product===p.id))
    if(p.shape)assert(shapes.some(s=>s.id===p.shape&&s.product===p.id))
    p.outfits?.forEach((outfit,i)=>outfit.forEach((id,k)=>assert([tops[i],bottoms[i],shoes][k].some(q=>q[0]===id))))
  }
})
test('商城可预览两位角色的套装、动作与体型，未解锁的印花不能收藏',()=>{
  const wallet=createGame(),before=structuredClone(wallet)
  for(const base of structuredClone(presets)){
    base.hair=base.gender?'flow_dawn':'flow_half'
    const previous=structuredClone(base)
    for(const item of products){
      const look=productLook(base,item)
      assert.notEqual(look,base)
      assert.notEqual(look.clothes,base.clothes)
      assert.equal(look.hair,base.hair)
      if(item.outfits){
        assert.deepEqual(look.clothes,item.outfits[base.gender])
        assert.equal(look.pattern,item.pattern)
        assert.equal(look.topColor,item.top)
        assert.equal(look.bottomColor,item.bottom)
        assert.equal(canPattern(wallet,look.pattern),false)
        assert.equal(transact(wallet,'collect',look,base.gender).ok,false)
      }else if(item.pose)assert.equal(look.pose,item.pose)
      else{
        const shape=shapes.find(s=>s.id===item.shape)
        assert.equal(look.build,shape.build)
        assert.equal(look.waistFit,shape.waist)
      }
      assert.deepEqual(base,previous)
      assert.deepEqual(wallet,before)
    }
  }
})
test('自制服装两人各自收藏，不能重复保存',()=>{
  const a=transact(createGame(),'collect',presets[0],0).state
  assert.equal(a.designs[1].length,0)
  assert.equal(transact(a,'collect',presets[0],0).ok,false)
  assert.equal(transact(a,'forget',0,0).state.designs[0].length,0)
})
