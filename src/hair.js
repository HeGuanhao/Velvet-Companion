import {makeComb} from './grooms.js'
import {makeFibres} from './filaments.js'
import {barber} from './barber.js'
import {coiffure} from './layers.js'
import {measureCut} from './hairView.js'
import {finishNape} from './nape.js'
import {shapePart} from './parting.js'
import {earLayers} from './earContour.js'

export function sculptHair(male,style){
  const c=makeComb(style||'',male)
  const cut=male?barber(style,c):coiffure(style,c)
  const edge=earLayers(style,male,cut,c.guides)
  if(male)finishNape(style,cut,c.guides,edge.guides)
  shapePart(style,male,cut,c.guides,edge.guides)
  const short=male&&style!=='ponytail01'
  const mesh=makeFibres(c.guides,short?48:64,c.rand,edge)
  mesh.userData.style=style
  mesh.userData.male=male
  mesh.userData.frame=measureCut(c.guides)
  return mesh
}
