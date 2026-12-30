import {boutique} from '../src/boutique.js'
import {hair,tops,bottoms,shoes} from '../src/catalog.js'
import {accessorySlots,ornaments,jewelryThumb} from '../src/accessories.js'
import {products} from '../src/game.js'
import {uniforms} from '../src/work.js'
import {faces} from '../src/faces.js'
import {brows,beards} from '../src/vanity.js'

// The preview, WebView client and thumbnail exporter must use the same keys.
// Missing an image throws synchronously while opening its tab in an offline build.
export const sets=[...products.filter(p=>p.outfits).map(p=>p.id),...Object.keys(uniforms)]
export const editionArt=q=>q.edition&&(q.kind==='套装'||q.accent)
export const thumbnailKeys=[
  ...boutique.flatMap(cards=>cards.filter(editionArt).map(q=>q.art)),
  ...accessorySlots.flatMap(slot=>slot.items.map(([key])=>key)),
  ...ornaments.flatMap(({id,items})=>items.flatMap(([key])=>[0,1].map(i=>jewelryThumb(i,id,key)))),
  ...sets.flatMap(key=>[0,1].map(i=>'set-'+i+'-'+key)),
  ...hair.flatMap((list,i)=>list.map(([id])=>'hair-'+i+'-'+id)),
  ...beards.map(([id])=>'beard-'+id),
  ...faces.flat().map(({id})=>id),
  ...[...tops.flat(),...bottoms.flat(),...shoes,...brows].map(([id])=>id),
]
export function verifyThumbnails(files){
  const ids=new Set(thumbnailKeys)
  if(ids.size!==thumbnailKeys.length)throw Error('Duplicate thumbnail key')
  for(const key of ids)if(!Object.hasOwn(files,key)||!files[key])throw Error('Missing thumbnail: '+key)
}
