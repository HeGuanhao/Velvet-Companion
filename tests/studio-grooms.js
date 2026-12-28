import assert from 'node:assert/strict'

// Check the packed result of the new Blender combs. Measure paths rather
// than instances: a single thick lock cannot pass as an entire hairline.
export function checkStudioHairline(style,male,{data,width,height},steps){
  const paired=()=>[new Set(),new Set()]
  const front=paired(),temple=paired(),bridge=paired(),fringe=paired(),loose=paired()
  const neck=new Set(),stripes=Array.from({length:5},()=>new Set())
  const nape=[new Float32Array(12),new Float32Array(12)]
  const scalp=new Float32Array(21).fill(Infinity)
  const part=male?null:Array.from({length:3},()=>Array.from({length:25},()=>new Map()))
  const crown=new Float32Array(17),bank=new Float32Array(8),tied=[0,0]
  const centre=[Infinity,Infinity],bend=[Infinity,Infinity]
  let knot=0,tail=0,guides=0,high=0
  for(let row=0;row<height;row+=3)for(let col=0;col<width;col+=steps+2){
    const id=row*width+col
    if(!data[4*id+3])continue
    guides++
    for(let l=0;l<=steps;l++){
      const j=(id+l)*4,x=data[j],y=data[j+1],z=data[j+2],r=data[j+3]
      if(!r)continue
      const a=Math.abs(x),side=+(x>0)
      high=Math.max(high,y)
      if(a<31.5&&z>1&&y>10&&r>.3){
        const k=Math.floor((x+31.5)/3)
        scalp[k]=Math.min(scalp[k],y)
      }
      // Down styles run *outside* the ear; the old sideburn-only
      // checkpoint at 66 mm is inside the ear and misses these strands.
      if(a>55&&a<116&&z> -104&&z< -29&&y<7&&y>-35)temple[side].add(id)
      if(a>61&&a<90&&z> -65&&z< -29&&y<6&&y>-11)bridge[side].add(id)
      if(a<51&&z> -4&&y>8&&y<55)front[side].add(id)
      if(a>10&&a<42&&z>2&&y>-9&&y<12&&r>.3)fringe[side].add(id)
      if(a>10&&a<51&&z>4&&y>10&&y<17&&r<.48)loose[side].add(id)
      if(z< -135&&a<52&&y< -65){
        neck.add(id)
        if(y< -80&&y> -94)stripes[Math.floor((x+52)*5/104)].add(id)
      }
      if(!male){
        // Three cross-sections from the fringe towards the whorl. One
        // isolated flyaway must not hide a hollow in the dense layers.
        if(r>=.8&&a<50&&y>=64&&z<= -22&&z> -94){
          const bin=part[Math.floor((-z-22)/24)][12+Math.round(x/4)]
          bin.set(id,Math.max(bin.get(id)||0,y))
        }
        continue
      }
      if(y< -10&&z< -111){
        const k=Math.min(11,Math.floor(24*Math.atan2((-z-111)/57,a/67)/Math.PI))
        nape[side][k]=Math.max(nape[side][k],-y)
      }
      if(a<10&&z> -5&&y>22&&r>.8)centre[side]=Math.min(centre[side],y)
      if(a>23&&a<33&&z> -9&&y>22&&r>.75)bend[side]=Math.min(bend[side],y)
      if(x>=29&&x<54&&z< -17&&z> -129&&r>1.1){
        const k=Math.floor((-z-17)/14)
        bank[k]=Math.max(bank[k],y)
      }
      if(z< -24&&z> -50&&a<25&&r>.83){
        const k=8+Math.round(x/3)
        crown[k]=Math.max(crown[k],y)
      }
      if(a<18&&z< -230){knot++;tail=Math.max(tail,-y)}
      if(y>=101&&y<109&&z> -110&&z< -12&&r>2)tied[side]=Math.max(tied[side],a)
    }
  }
  const check=(test,what)=>assert(test,style+' '+what)
  check(guides>1800&&high>90&&high<231,'missing groom volume')
  check(temple.every(side=>side.size>=30),'sparse temple coverage')
  check(front.every(side=>side.size>=14)&&scalp.every(y=>y<=64),'receding at the part')
  check(neck.size>=320&&stripes.every(s=>s.size>=3),'nape coverage')
  if(!male){
    for(const section of part){
      const profile=section.map(bin=>[...bin.values()].sort((a,b)=>b-a)[3])
      check(profile.every(Number.isFinite),'gap across crown')
      // A small natural seam is fine. Detect an inset at any parting,
      // including the swept cuts, at 12, 20 and 28 mm to either side.
      for(const step of [3,5,7])for(let i=step;i+step<profile.length;i++){
        const chord=.5*(profile[i-step]+profile[i+step])
        check(chord-profile[i]<4.5,'sunken part at x='+4*(i-12)+' mm')
      }
    }
    return
  }
  check(bridge.every(side=>side.size>=50),'gap above sideburn')
  if(style==='ponytail01'){
    check(knot>200&&tail>65&&tail<145,'missing low knot')
    check(tied.every(a=>a>68&&a<96)&&Math.abs(tied[0]-tied[1])<4,'dented crown')
    return
  }
  // A short fade clears the upper ear before merging into the slower,
  // curved neckline. Check continuity from each side and at the centre.
  for(const side of nape){
    check(side[0]>19&&side[0]<44&&side[11]>92&&side[11]<125,'nape length')
    check(side[0]<side[1]&&side[1]<side[2]&&side[2]<96,'broken ear taper')
    for(let k=3;k<12;k++)check(Math.abs(side[k]-side[k-1])<12,'break behind ear')
    check(Math.abs(side[11]-side[9])<6,'pointed nape')
  }
  check(nape[0].every((q,j)=>Math.abs(nape[1][j]-q)<9),'uneven neck')
  if(['flow_back','culturalibre_hair_02','short01'].includes(style)){
    check(fringe.every(q=>q.size<10),'loose bangs')
    check(centre.every(y=>y>31&&y<46)&&Math.abs(centre[1]-centre[0])<5,'uneven hairline')
    check(bend.every((y,k)=>y>centre[k]+1&&y<53),'missing temple arc')
  }else if(style==='flow_37'||style==='short03'){
    check(fringe[0].size>=120&&fringe[0].size>=fringe[1].size*3,'wrong fringe direction')
    if(style==='flow_37'){
      check(bank.every((y,k)=>y>111&&(!k||Math.abs(y-bank[k-1])<8)),'dip at 7/3 part')
      check(Math.max(...scalp)<54&&scalp[10]<44,'raised centre')
    }
  }else if(style==='short04'||style==='flow_mid'||style==='flow_crop'){
    check(loose.every(q=>q.size>=95)&&fringe.every(q=>q.size>=100),'missing fine brow ends')
    check(high<148,'raised crown')
    if(style==='flow_mid')check(scalp[10]>23&&scalp[10]<49&&scalp[8]<18&&scalp[12]<18,'closed part')
    if(style==='flow_crop'){
      const low=Math.min(...crown)
      check(low>99&&crown.indexOf(low)>8&&low+5<Math.min(crown[3],crown[16]),'missing micro part')
      check(Math.max(...scalp)<20,'open fringe')
    }
  }else check(fringe.every(q=>q.size>=24),'missing curls')
}
