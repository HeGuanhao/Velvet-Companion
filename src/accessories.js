// One slot per attachment. A missing field keeps older looks byte-for-byte
// unchanged until the first fitting. The same list drives the native host.
export const accessorySlots=[
  {id:'eyewear',name:'眼镜',items:[['surf','深湾运动墨镜','蓝色镜面 · 象牙白镜腿']]},
  {id:'handbag',name:'手包',items:[['ivory','象牙白手提包','双提手 · 折边皮革']]},
  {id:'watch',name:'腕表',items:[['classic','时序腕表','皮革表带 · 银色表壳']]}
]
export const validAccessory=(field,value)=>accessorySlots.some(slot=>
  slot.id===field&&slot.items.some(([id])=>id===value))
