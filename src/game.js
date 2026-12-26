export const jobs=[
  {id:'coffee',name:'咖啡店帮手',seconds:30,pay:60},
  {id:'photo',name:'杂志拍摄',seconds:300,pay:180},
  {id:'show',name:'时装秀走台',seconds:3600,pay:480}
]
export const products=[
  {id:'stars',name:'夜幕星光',kind:'套装',price:120,pattern:4,top:'#202038',bottom:'#393a50',
    outfits:[['top_crop','bottom_jeans','shoes03'],['top_shirt','bottom_tailored','shoes04']]},
  {id:'petals',name:'蔷薇花园',kind:'套装',price:180,pattern:5,top:'#974559',bottom:'#382430',
    outfits:[['top_blouse','bottom_pencil','shoes04'],['top_crew','bottom_wash','shoes05']]},
  {id:'pose-turn',name:'回眸大片',kind:'拍照动作',price:100,pose:'runway'},
  {id:'body-model',name:'秀场',kind:'体型预设',price:90,shape:'model'}
]
export const createGame=()=>({coins:100,owned:[],shift:null,day:'',designs:[[],[]]})
export function dayKey(now){
  const d=new Date(now)
  return [d.getFullYear(),d.getMonth()+1,d.getDate()].join('-')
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
  if(action==='checkin'){
    const day=dayKey(now)
    if(g.day===day)return fail('今天已经签过到了')
    g.day=day
    g.coins+=80
    return done('签到成功，获得 80 枚金币')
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
    return done('「'+item.name+'」已解锁，男女角色都可以使用')
  }
  if(action==='collect'){
    const list=g.designs[gender]
    const design={top:id.clothes[0],topColor:id.topColor,pattern:id.pattern||0}
    if(list.some(d=>d.top===design.top&&d.topColor===design.topColor&&d.pattern===design.pattern))return fail('这件上衣已经收藏过了')
    if(list.length>=24)return fail('已收藏 24 件，请先移除一件')
    list.unshift(design)
    return done('已存入本机的自制上衣')
  }
  if(action==='forget'&&g.designs[gender][id]){
    g.designs[gender].splice(id,1)
    return done('已移除收藏，当前穿搭不变')
  }
  return fail('无法执行此操作')
}
