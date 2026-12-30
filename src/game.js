import {currentColors,resolveDyes,paint} from './dyes.js'
import {findPiece,owns,worn,basket,wardrobe,totalPrice} from './wardrobe.js'
export const jobs=[
  {id:'coffee',name:'咖啡店帮手',seconds:30,pay:60},
  {id:'photo',name:'杂志拍摄',seconds:300,pay:180},
  {id:'show',name:'时装秀走台',seconds:600,pay:480}
]
export const products=[
  {id:'stars',name:'夜幕星光',kind:'套装',price:120,pattern:4,top:'#202038',bottom:'#393a50',
    outfits:[['top_crop','bottom_jeans','shoes03'],['top_shirt','bottom_tailored','shoes04']]},
  {id:'petals',name:'蔷薇花园',kind:'套装',price:180,pattern:5,top:'#974559',bottom:'#382430',
    outfits:[['top_blouse','bottom_pencil','shoes04'],['top_crew','bottom_wash','shoes05']]},
  {id:'pose-turn',name:'回眸大片',kind:'拍照动作',price:100,pose:'runway'},
  {id:'body-model',name:'秀场',kind:'体型预设',price:90,shape:'model'}
]
// Only a desktop click can grant a coin. These values also go into the
// Windows rules resource so the displayed allowance matches the host.
export const petReward={seconds:30,limit:20}
export const createGame=()=>({version:2,coins:100,owned:[],shift:null,workwear:'uniform',day:'',designs:[[],[]],
  petDay:0,petCount:0,lastPetCoin:0})
export const canPattern=(game,n)=>Number.isInteger(n)&&n>=0&&n<6&&(n<4||game.owned.includes(products[n-4].id))
function grant(g,q){
  if(q?.price&&!g.owned.includes(q.code))g.owned.push(q.code)
}
function grantBundle(g,p){
  p.outfits?.forEach((outfit,i)=>outfit.forEach((key,k)=>grant(g,findPiece(i,k+2,key))))
}
// Import equipped items and saved designs once. A later preview never
// counts as ownership, even if an old pair of WebView keys is still present.
export function restoreGame(data,looks){
  const g=createGame(),legacy=!data?.version
  if(Number.isSafeInteger(data?.coins)&&data.coins>=0&&data.coins<=100000000)g.coins=data.coins
  if(typeof data?.day==='string'&&/^\d{4}-\d{1,2}-\d{1,2}$/.test(data.day))g.day=data.day
  if(Number.isSafeInteger(data?.petDay)&&data.petDay>0&&data.petDay<=99991231&&
    Number.isInteger(data.petCount)&&data.petCount>0&&data.petCount<=petReward.limit&&
    Number.isSafeInteger(data.lastPetCoin)&&data.lastPetCoin>0){
    g.petDay=data.petDay
    g.petCount=data.petCount
    g.lastPetCoin=data.lastPetCoin
  }
  if(data?.workwear==='own')g.workwear='own'
  const shift=data?.shift
  if(jobs.some(q=>q.id===shift?.id)&&[0,1].includes(shift.gender)&&Number.isSafeInteger(shift.until))
    g.shift={id:shift.id,gender:shift.gender,until:shift.until}
  if(Array.isArray(data?.owned)){
    const allowed=new Set(products.map(p=>p.id))
    if(!legacy)for(const q of wardrobe.flat(2))if(q.price)allowed.add(q.code)
    g.owned=[...new Set(data.owned.filter(k=>allowed.has(k)))]
  }
  for(const p of products)if(g.owned.includes(p.id))grantBundle(g,p)
  for(const i of [0,1]){
    if(legacy&&looks?.[i])worn(looks[i]).forEach(q=>grant(g,q))
    const list=data?.designs?.[i]
    if(!Array.isArray(list))continue
    for(const d of list.slice(0,24)){
      const top=findPiece(i,2,d?.top)
      if(!top)continue
      if(legacy)grant(g,top)
      if(!owns(g,top))continue
      const topColor=paint(d.topColor,'#888888')
      g.designs[i].push({top:top.key,topColor,pattern:canPattern(g,d.pattern)?d.pattern:0,
        colors:resolveDyes(top.key,topColor,d.colors)})
    }
  }
  return g
}
export function dayKey(now){
  const d=new Date(now)
  return [d.getFullYear(),d.getMonth()+1,d.getDate()].join('-')
}
// Display only. Changing the browser clock cannot trigger a payment.
export function petProgress(game,now=Date.now()){
  const d=new Date(now),today=d.getFullYear()*10000+(d.getMonth()+1)*100+d.getDate()
  const count=today>game.petDay?0:game.petCount
  const wait=Math.max(0,Math.ceil((game.lastPetCoin-now)/1000+petReward.seconds))
  return {count,wait,full:count>=petReward.limit,early:today<game.petDay||now<game.lastPetCoin}
}
export function remaining(game,now=Date.now()){
  return game.shift?Math.max(0,Math.ceil((game.shift.until-now)/1000)):0
}
// All actions are local. Committing the returned state after a successful
// storage write prevents double payouts when a user clicks twice.
export function transact(state,action,id,gender,now=Date.now()){
  const g=structuredClone(state)
  const fail=message=>({state,message,ok:false})
  const done=message=>({state:g,message,ok:true})
  if(gender!==0&&gender!==1)return fail('未选择角色')
  if(action==='unlock'){
    const list=basket(g,gender,id)
    if(!list)return fail('款式已解锁或选择无效')
    const cost=totalPrice(list)
    if(cost>g.coins)return fail('金币不足，还差 '+(cost-g.coins)+' 枚')
    g.coins-=cost
    list.forEach(q=>grant(g,q))
    return done('已解锁 '+list.length+' 款，可随时免费换色')
  }
  if(action==='checkin'){
    const day=dayKey(now)
    if(g.day===day)return fail('今天已经签过到了')
    g.day=day
    g.coins+=80
    return done('签到成功，获得 80 枚金币')
  }
  if(action==='workwear'){
    if(id!=='uniform'&&id!=='own')return fail('无效的打工穿搭')
    g.workwear=id
    return done('')
  }
  if(action==='job'){
    const job=jobs.find(j=>j.id===id)
    if(!job||g.shift)return fail('同一时间只能接一份工作')
    g.shift={id,gender,until:now+job.seconds*1000}
    return done('已接下「'+job.name+'」，离线也会计时')
  }
  if(action==='claim'){
    if(!g.shift||remaining(g,now))return fail('暂时没有可领取的报酬')
    const job=jobs.find(j=>j.id===g.shift.id)
    if(!job)return fail('未找到这份工作')
    g.coins+=job.pay
    g.shift=null
    return done('完成工作，获得 '+job.pay+' 枚金币')
  }
  if(action==='buy'){
    const item=products.find(p=>p.id===id)
    if(!item||g.owned.includes(id))return fail('已拥有该商品')
    if(item.price>g.coins)return fail('金币不足，还差 '+(item.price-g.coins)+' 枚')
    g.coins-=item.price
    g.owned.push(id)
    grantBundle(g,item)
    return done('「'+item.name+'」已解锁，男女角色都可以使用')
  }
  if(action==='collect'){
    if(!owns(g,findPiece(gender,2,id?.clothes?.[0])))return fail('请先解锁这件上衣')
    if(!canPattern(g,id.pattern??0))return fail('请先解锁这个图案')
    const list=g.designs[gender]
    const design={top:id.clothes[0],topColor:id.topColor,pattern:id.pattern||0,colors:currentColors(id,id.clothes[0])}
    if(list.some(d=>d.top===design.top&&d.topColor===design.topColor&&d.pattern===design.pattern&&
      JSON.stringify(d.colors)===JSON.stringify(design.colors)))return fail('这件上衣已经收藏过了')
    if(list.length>=24)return fail('已收藏 24 件，请先移除一件')
    list.unshift(design)
    return done('已存入本机的自制上衣')
  }
  if(action==='forget'&&Number.isInteger(id)&&g.designs[gender][id]){
    g.designs[gender].splice(id,1)
    return done('已移除收藏，当前穿搭不变')
  }
  return fail('无法执行此操作')
}
