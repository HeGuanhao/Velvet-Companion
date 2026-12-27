import {MathUtils} from 'three'
const {smoothstep,clamp,lerp}=MathUtils

// Build once in bind space. Both sides of a seam use the same joint line
// even if their vertex order, resolution and skinning weights differ.
export function legProfile(actor,gain){
  const thigh=clamp(actor.config.thighFit||0,-1,1)
  const calf=clamp(actor.config.calfFit||0,-1,1)
  if(!thigh&&!calf)return null
  const axes=['Right','Left'].map(side=>['UpLeg','Leg','Foot'].map(k=>actor.rest[side+k].point))
  return (p,cut)=>{
    const x=Math.abs(p.x)
    const [hip,knee,ankle]=axes[+(p.x>0)]
    if(p.y>=hip.y||p.y<=ankle.y||x>=.32)return
    const upper=p.y>knee.y
    const a=upper?hip:knee,b=upper?knee:ankle
    const t=(a.y-p.y)/(a.y-b.y)
    // Ease out on either side of the patella. The lower leg carries most
    // of its volume high at the back, fading above the sock and boot.
    // A pressed crease bridges the hollow at the joint. A wider pattern
    // absorbs more of the change as ease instead of tracing the calf.
    const loose=cut?.cut==='wide'
    const tailored=cut&&!cut.closed&&cut.cut!=='stretch'&&!cut.paired
    const kneeEase=tailored?.056:.019
    const kneeDelta=kneeEase*(thigh+calf)
    const amount=upper?
      lerp(thigh*(tailored?.162:.18)*smoothstep(t,0,.34),kneeDelta,smoothstep(t,.46,1)):
      lerp(kneeDelta,calf*(tailored?.142:.21),smoothstep(t,0,.33))*
      (1-smoothstep(t,.38,tailored?.864:.766))
    if(!amount)return
    const k=amount*(1-smoothstep(x,.251,.32))
    if(cut?.closed){
      // A skirt spans both legs. Only release the shared envelope for
      // fuller thighs, never draw the cloth inward between the knees.
      const ease=Math.max(0,k)
      p.x*=1+.41*ease
      p.z=.024+(p.z-.024)*(1+.61*ease)
      return
    }
    const cx=lerp(a.x,b.x,t)*(1+gain*(upper?.72-.48*t:.24*(1-t)))
    const cz=lerp(a.z,b.z,t)-(upper?.004:.011)
    const dx=p.x-cx,dz=p.z-cz
    const follow=loose?.63:tailored?.88:1
    // A shared crotch seam stays on the midline. Bias calf depth to the
    // muscle behind the shin instead of inflating the shin itself.
    p.x+=dx*k*follow*smoothstep(x,0,.055)
    p.z+=dz*k*follow*(upper?1:1.12-.66*smoothstep(dz,-.012,.032))
  }
}
