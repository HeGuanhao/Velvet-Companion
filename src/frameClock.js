// Keep cadence on the display clock. At 60 Hz, e.g. 49.99 ms should not
// cost a fourth screen refresh. A late draw skips slots, never queues work.
export function frameClock(){
  let next=0,previous,rate=0
  return (now,fps)=>{
    if(!fps){
      previous=undefined
      rate=0
      return 0
    }
    const interval=1000/fps
    if(rate!==fps)next=now
    if(now+.55<next)return 0
    const elapsed=previous==null?interval:now-previous
    const late=now-next
    // Rebase after a stall so a floating-point remainder cannot trigger
    // an extra frame immediately after the first one.
    next=late>interval*1.5?now+interval:next+interval*Math.max(1,1+Math.floor((late+.55)/interval))
    previous=now
    rate=fps
    return Math.max(0,Math.min(elapsed,Math.min(110,interval*3)))*.001
  }
}
