import {shapes} from './fit.js'
import {restoreDyes,selectGarment} from './dyes.js'

// A shop preview and an owned product use the same dressing recipe.
// Keep it pure: previewing must not edit the wardrobe, a pending trial,
// the current character, or the wallet.
export function productLook(base,item){
  const c=structuredClone(base)
  if(item.pose)c.pose=item.pose
  if(item.shape){
    const q=shapes.find(s=>s.id===item.shape)
    c.build=q.build
    c.waistFit=q.waist
  }
  if(item.outfits){
    const [top,bottom,shoe]=item.outfits[c.gender]
    selectGarment(c,0,top)
    selectGarment(c,1,bottom)
    c.clothes[2]=shoe
    restoreDyes(c,top,item.top)
    restoreDyes(c,bottom,item.bottom)
    c.pattern=item.pattern
  }
  return c
}
