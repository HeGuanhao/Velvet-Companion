import {mirror,mix} from '../grooms.js'

// Sparse layers from both sides of the part follow the shoulder line.
// The outer locks turn with the long hair. The finer middle ones lift
// off the shoulder at different depths instead of forming a straight hem.
export function shoulderWisps(c,s,amount=1,behindEar=false){
  const {lock,rand:r,jitter:j}=c
  // Density, start and turn depths, tip depth, length and spread in mm.
  const falls=[
    [12,-63,-47,-23,169,13], [9,-71,-52,-41,162,15],
    [4,-86,-69,-52,154,14],  [3,-88,-82,-110,160,11],
    [4,-94,-91,-124,153,16], [6,-110,-107,-138,172,15],
    [9,-121,-123,-156,166,14], [10,-137,-148,-172,171,13],
    [13,-148,-161,-183,178,14]
  ]
  for(const [i,[count,z,bend,turn,length,width]] of falls.entries()){
    if(behindEar&&i<4)continue
    const n=Math.round(count*amount)
    for(let k=0;k<n;k++){
      const u=(k+r())/n-.5
      const offset=width*u
      const reach=length+s*4+6*u+j(8)
      const x=85+Math.sin(i*1.9+s)*5+6*u+j(2)
      const d=z+.83*offset+1.8*s-(behindEar?12:0)
      const b=bend+offset+1.2*s-(behindEar?12:0)
      const tip=turn+offset+5*u+j(3.5)
      const curl=3.2*Math.sin(1.13*i+s)+1.65*u+j(1.25)
      const path=[
        [72,35,d-8],[83,8,d+3],[88,-27,d+4],
        [x,-54,d+2+curl],[x+2,-74,mix(d,b,.18)+curl],[x+3,-97,mix(d,b,.59)+.55*curl],
        [x+8,-109,mix(d,b,.85)-.2*curl],[x+15,-reach+31,mix(b,tip,.11)-curl],
        [x+22,-reach+15,mix(b,tip,.55)-.85*curl],
        [x+29,-reach+4,tip],[x+36,-reach+1,tip+.24*(tip-b)],
        [x+41,-reach+8,tip+.33*(tip-b)]
      ]
      lock(mirror(path,s),.29+.37*r(),.044*Math.cos(i*1.36),'fringe')
      c.guides.at(-1).shoulder=true
    }
  }
}
