import {mix,mirror,bell,sideburn,hairline} from '../grooms.js'

// The barber combs the short bank down and back, while the long bank
// curls off the part and falls towards the opposite temple. Each section
// is indexed along the part so the teeth leave uninterrupted comb lines.
function rake(c,a,b,count,width,groups,bow,tone){
  const {rand,jitter:j,lock,bunch,stray}=c
  for(let i=0;i<count;i++){
    const u=(i+rand())/count
    const phase=(groups*u+.094*Math.sin(11*u))*Math.PI*2
    const rib=Math.cos(phase)
    const sway=j(.51)
    const path=a.map(([x,y,z],k)=>{
      const v=k/(a.length-1),w=Math.sin(Math.PI*v)
      const rise=bow*Math.sin(Math.PI*u)+1.45*rib
      const X=mix(x,b[k][0],u),Y=mix(y,b[k][1],u),Z=mix(z,b[k][2],u)
      const r=rise*w/Math.max(1,Math.hypot(X,Y,Z+96))
      return [X*(1+r)+sway+j(.24),Y*(1+r)+j(.48),Z+(Z+96)*r+j(.42)]
    })
    if(i%2===0)lock(path.map(([x,y,z])=>[x*.977,y-2.1,z-(z+96)*.022]),
      width*1.17,-.17,'lining')
    bunch(path,width+j(.28),3,tone+.19*rib,.42,'silk')
    if(i%4===0)stray(path,1.92+j(.64),.05)
  }
}

function flanks(c,cut,s){
  const {jitter:j,rand:r,bunch}=c
  const lower=mirror([[63,-6,-66],[69,-4,-67],[73,0,-69],[77,6,-76],
    [78,10,-93],[78,2,-119],[74,-9,-138],[68,-30,-147],[59,-54,-148]],s)
  const temple=mirror([[54,41,-28],[60,44,-24],[69,42,-39],[76,38,-58],
    [80,30,-92],[79,16,-126],[72,-3,-156],[62,-25,-174],[46,-55,-178]],s)
  const ridge=mirror([[36,54,-18],[41,63,-13],[54,66,-23],[67,63,-48],
    [77,52,-82],[80,38,-115],[73,11,-149],[61,-15,-171],[47,-42,-182]],s)
  rake(c,lower,temple,32,2.65,6,2.1,-.083)
  rake(c,temple,ridge,39,2.6,8,2,.016)
  for(let i=0;i<36;i++){
    const u=(i+r())/36
    const p=mirror([[72,31+41*u,-80],[79,23+47*u,-105],
      [77-6*u,8+48*u,-128-19*u],[71-7*u,-11+44*u,-139-37*u],
      [68-11*u,-31+37*u,-139-48*u],[58-16*u,-54+11*u+j(3),-135-46*u]],s)
    bunch(p,2.83+j(.3),3,-.05,.62,'nap')
  }
  for(let i=0;i<30;i++){
    const u=(i+r())/30
    const p=mirror([[63,30+22*u,-57],[71,17+17*u,-57],
      [73,7+17*u,-65],[74,1+18*u,-75],[76,2+21*u,-88],[77,7+17*u,-107]],s)
    c.lock(p,1.16+j(.18),-.11,'temple')
  }
  sideburn(c,s,true,cut.temple,-.45)
  hairline(c,s,true,cut)
  return ridge
}

function bank(c,ridge){
  const back=[[-31,94,-108],[-41,105,-109],[-51,108,-114],[-62,100,-127],
    [-66,83,-147],[-61,60,-169],[-53,35,-191],[-41,2,-197],[-34,-25,-193]]
  const middle=[[-35,77,-54],[-43,88,-54],[-54,86,-63],[-66,80,-79],
    [-75,68,-101],[-77,49,-134],[-71,25,-160],[-61,-6,-182],[-44,-35,-184]]
  rake(c,ridge,middle,44,2.17,9,1.8,.065)
  rake(c,middle,back,53,2.47,10,1.7,.043)
}

function roll(c){
  const {rand:r,jitter:j,lock,bunch}=c
  // Feather the rising lip of the part between the swept bank and
  // the curled section. The narrow opening follows the scalp.
  const line=[[-40,55,-18],[-40,62,-13],[-41,67,-17],[-41,75,-30],
    [-41,83,-46],[-41,94,-68],[-41,103,-97],[-40,103,-124],[-45,89,-149],
    [-47,69,-174],[-45,34,-187]]
  const edge=[[-39,56,-18],[-39,61,-8],[-38,69,-4],[-36,78,1],
    [-36,89,3],[-34,99,-3],[-35,106,-33],[-36,108,-64],[-37,110,-96],
    [-39,108,-122],[-47,97,-149]]
  rake(c,line,edge,43,1.88,8,1.8,.089)
  // Short roots darken the part at crown height without sealing its
  // thinner leading edge near the forehead.
  for(let i=0;i<17;i++){
    const f=(i+r())/17,x=-43+11*f
    const p=[[x,68,-39],[x,88,-60],[x,99,-82],[x,103,-101],
      [x-6,101,-127],[x-16,83,-152],[x-17,60,-169]]
    lock(p,1.35+j(.14),-.17,'temple')
  }
  // Consecutive levels of the quiff go from the part to the temple.
  // The crest rolls over a short, lifted front and back into the crown.
  for(let i=0;i<188;i++){
    const u=(i+r())/188,x=-38+98*u,t=x/65
    const y=57+5*bell((x+36)/22)-3.6*bell((x-7)/17)-19*t**4+j(1.34)
    const z=-2-30*t*t-7*t**6
    const rib=Math.cos(u*82+1.7*Math.sin(14*u))
    const d=2.2*rib+j(.49)
    const a=Math.sin(Math.PI*u),slide=bell((u-.16)/.34)
    const path=[[x,y-4,z-8],[x,y+1,z-1],[x+1,y+8,z+4],
      [x+3+4*a,y+18+2*a,z+11+d*.5],
      [-36+110*u+10*a,89-23*u+24*a,z+15+9*a+d],
      [-34+112*u+17*a,99-33*u+37*a,z+9+14*a+d-4*slide],
      [-35+114*u+23*a,106-42*u+41*a,-33-22*u+29*a+d-4*slide],
      [-36+116*u+28*a,108-46*u+43*a,-64-25*u+18*a+d],
      [-37+117*u+30*a,106-49*u+41*a,-96-23*u+11*a],
      [-39+115*u+28*a,105-62*u+38*a,-122-19*u],
      [-47+115*u+25*a,98-71*u+43*a,-149-13*u],
      [-55+107*u+19*a,74-82*u+44*a,-173-7*u-7*a],
      [-48+95*u+14*a,35-72*u+36*a,-192+8*u-11*a],
      [-38+81*u+7*a,-12-37*u+24*a,-191+15*u-13*a+j(3)],
      [-25+57*u,-54-13*u+j(2),-173+j(4)]]
    if(i%2===0)lock(path.map(([v,w,q])=>[v*.969,w-3.8,q-(q+96)*.028]),3.2,-.16,'lining')
    bunch(path,2.43+j(.23),4,.12+rib*.21,.46,'temple')
    if(i%4===0)c.stray(path,1.49+j(.33),.061)
  }
  // The final narrow teeth curl under instead of ending in a square ledge.
  const curl=[[24,68,-16],[34,87,-4],[47,98,7],[59,96,11],[72,83,11],
    [74,71,4],[71,61,-2],[63,55,-11],[53,50,-18],[45,45,-25]]
  const inside=[[36,62,-21],[42,77,-14],[52,82,-7],[61,80,-3],[66,71,-1],
    [66,66,-4],[59,58,-10],[54,54,-13],[51,52,-16],[48,50,-20]]
  rake(c,curl,inside,24,1.47,5,1.3,.115)
  for(let i=0;i<17;i++){
    const path=curl.map(([x,y,z])=>[x+j(1),y+j(.76)-i*.34,z+j(1)+1.5])
    lock(path,.5+r()*.4,.095,'fringe')
  }
}

export function retro(c,cut,s){
  // Lower the high corners of the common underlayer beneath the diagonal roll.
  if(s>0)for(const {points} of c.guides)for(const p of points){
    if(p.y<=49||p.z>=-112)continue
    const hidden=bell((p.z+131)/30)*bell((p.x+40)/24)
    const mx=99+6*bell(p.x/37)-23*hidden
    p.x+=hidden*6
    const above=p.y-mx
    p.y-=.45*(above+Math.sqrt(above*above+23))
  }
  const ridge=flanks(c,cut,s)
  if(s<0)bank(c,ridge)
  else roll(c)
}

const smooth=u=>u<=0?0:u>=1?1:u*u*(3-2*u)

// Flatten the common high points of the undercut after the ear anchors
// have been fitted. Keep only a shallow crest above the larger bank.
retro.rim=(guides,main)=>{
  for(const group of [guides,main])for(const {points} of group){
    for(const p of points){
      const crest=bell((p.x-24)/37)*bell((p.z+27)/36)
      const seam=bell((p.x+41)/26)*bell((p.z+64)/68)
      const raise=smooth((p.y-63)/49)
      const crown=bell((p.z+107)/37)*bell((p.x+15)/40)
      p.y-=raise*(10.2-4.4*crest-6.8*seam-8.8*crown)
      const lift=smooth((p.y-55)/31)
      p.z-=9.8*lift*smooth((p.z+54)/54)*(1-.9*seam)
      if(Math.abs(p.x)<55)continue
      const side=bell((p.z+78)/60)*smooth((Math.abs(p.x)-59)/19)
      const tuck=(2.4+2.8*bell((p.y-46)/28))*side*smooth((p.y+12)/37)
      const fill=bell((p.y-42)/16)*bell((p.z+43)/48)*smooth((Math.abs(p.x)-62)/16)
      p.x-=Math.sign(p.x)*(tuck-2.74*fill)
    }
  }
}
