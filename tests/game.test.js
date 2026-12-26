import {test} from 'node:test'
import assert from 'node:assert/strict'
import {transact,createGame,remaining,jobs,products} from '../src/game.js'
import {presets} from '../src/looks.js'
import {poses} from '../src/poses.js'
import {shapes} from '../src/fit.js'
import {tops,bottoms,shoes} from '../src/catalog.js'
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
test('自制服装两人各自收藏，不能重复保存',()=>{
  const a=transact(createGame(),'collect',presets[0],0).state
  assert.equal(a.designs[1].length,0)
  assert.equal(transact(a,'collect',presets[0],0).ok,false)
  assert.equal(transact(a,'forget',0,0).state.designs[0].length,0)
})
