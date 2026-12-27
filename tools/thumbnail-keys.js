import {hair,tops,bottoms,shoes} from '../src/catalog.js'
import {faces} from '../src/faces.js'
import {brows,beards} from '../src/vanity.js'

// The preview, WebView client and thumbnail exporter must use the same keys.
// Missing an image throws synchronously while opening its tab in an offline build.
export const thumbnailKeys=[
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
