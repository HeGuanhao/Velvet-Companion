import {makeComb} from './grooms.js'
import {makeFibres} from './filaments.js'
import {barber} from './barber.js'
import {coiffure} from './layers.js'
import {measureCut} from './hairView.js'

export function sculptHair(male,style){
  const c=makeComb(style||'',male)
  if(male)barber(style,c)
  else coiffure(style,c)
  const short=male&&style!=='ponytail01'
  const mesh=makeFibres(c.guides,short?48:64,c.rand)
  mesh.userData.style=style
  mesh.userData.male=male
  mesh.userData.frame=measureCut(c.guides)
  return mesh
}
