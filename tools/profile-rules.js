import {mkdir,writeFile} from 'node:fs/promises'
import {accessoryGroups} from '../src/accessories.js'
import {presets} from '../src/looks.js'
import {poses} from '../src/poses.js'
import {wardrobe} from '../src/wardrobe.js'
import {jobs,products,petReward} from '../src/game.js'
import {rotationLimit} from '../src/profile.js'
import {regions} from '../src/dyes.js'
import {sliders,eyePalette,bodyMinimum} from '../src/catalog.js'
import {brows,browMax,beards,complexions,makeupStyles} from '../src/vanity.js'

// Generate from the same catalogue as the UI. The Windows host embeds this
// file as a resource, so a purchase message can only specify item IDs.
const pieces=wardrobe.flat(2).map(({code,gender,tab,key,price})=>{
  if(!Number.isSafeInteger(price)||price<0)throw Error('Invalid price '+code)
  return {code,gender,tab,key,price,regions:Object.keys(regions(key))}
})
const detail=Object.fromEntries(presets.flatMap(c=>Object.keys(c.detail).map(k=>[k,1])))
for(const [,fields] of sliders)for(const [k,,limit=80] of fields)detail[k]=limit/100
const rules={
  pieces,jobs,rotationLimit,browMax,presets,detail,bodyMinimum,petReward,
  products:products.map(({id,price,outfits,pattern,name})=>({id,price,name,pattern:pattern??-1,
    grants:(outfits||[]).flatMap((outfit,g)=>outfit.map((key,n)=>{
      const item=pieces.find(q=>q.key===key&&q.gender===g&&q.tab===n+2)
      if(!item)throw Error('No such piece '+key)
      return item.price?item.code:null
    })).filter(Boolean)})),
  poses:Object.fromEntries(poses.map(({id,product})=>[id,product||''])),
  accessories:Object.fromEntries(accessoryGroups.map(({id,field,items})=>[field??id,items.map(([key])=>key)])),
  makeupStyles:Object.fromEntries(Object.entries(makeupStyles).map(([field,items])=>[field,items.map(([key])=>key)])),
  beards:beards.map(([k])=>k),complexions:complexions.map(([k])=>k),
  eyes:eyePalette.map(([k])=>k),brows:brows.map(([k])=>k)
}
await mkdir('.work',{recursive:true})
await writeFile('.work/rules.json',JSON.stringify(rules))
