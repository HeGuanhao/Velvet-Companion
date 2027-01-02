// Folded returns for the four work pockets on the cotton field coat.
// The bags are cut in patterns/mens/top_jacket.py. The original flaps and
// centre snaps remain on the coat. Every added point follows its host face.
const arch=t=>Math.sin(Math.PI*t)

export function mensExtras(cut,neck,scale,{panel,rear}){
  if(rear||cut.id!=='top_jacket')return false
  for(const side of [-1,1]){
    for(const [centre,top,pitch,half,length] of [[106,1230,-.046,46,104],[117,1012,.086,54,102]]){
      // The mouth rolls back into the bag just below the snap. Keep X
      // increasing across both pieces so their outward normals agree.
      const at=(offset,drop,rise,tone)=>[
        (side*centre+offset)*scale,top+pitch*side*offset-drop,rise,tone
      ]
      panel(6,18,5,(u,t)=>{
        const dx=(u*2-1)*(half-2)
        const bow=arch(u)
        return at(dx,4.2+8.5*t+.9*bow,1.36+1.68*arch(t)+.61*bow,.76+.15*arch(t))
      },4.1)
      // Each bellows has an inward crease between two standing edges.
      // Pinch them shut as they round into the bottom corners.
      for(const edge of [-1,1])panel(6,8,16,(u,t)=>{
        const along=u*2-1
        const dx=edge*(half-7-6*t**8)+along*(5.1-1.8*t**6)
        const tuck=Math.sin(2*Math.PI*u)**2
        const roll=arch(t)*(.51+1.42*tuck)
        return at(dx,13.1+(length-16.5)*t,.94+roll+.25*tuck,.70+.18*tuck+.05*arch(t))
      },3.45)
    }
  }
  return false
}
