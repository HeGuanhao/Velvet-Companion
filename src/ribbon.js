import * as T from 'three'
import {jewel} from './goldsmith.js'

export function placeBow(actor,attach){
  if(actor.hair.userData.style!=='flow_half'||!actor.atelier?.has('jewels')){
    if(actor.ribbon){
      actor.ribbon.removeFromParent()
      actor.ribbon.children[0].geometry.dispose()
      actor.ribbon=null
    }
    return
  }
  if(!actor.ribbon){
    actor.ribbon=new T.Group()
    actor.ribbon.add(jewel(actor.atelier.get('jewels'),'bow'))
  }
  attach(actor.ribbon,'Head')
  alignBow(actor)
}
export function alignBow(actor){
  const bow=actor.ribbon.children[0]
  const {headFit,volume}=actor.hair.material.uniforms
  const v=volume.value
  bow.position.set(0,27*headFit.value.y+3*v,-211-19*v)
  bow.rotation.z=-.033
}
