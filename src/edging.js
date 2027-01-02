import {outseam,felledStitches} from './outseam.js'
import {knitTrim} from './knitwear.js'
import {tailored} from './surfaces.js'
import * as T from 'three'
import {shoulderFold,tiedCheck,hoodRoll} from './foldedLayers.js'
import {editTrim} from './editTrim.js'
import {garments} from './garments.js'
import {currentColors} from './dyes.js'
import {pockets} from './pockets.js'
import {swatch} from './textiles.js'
import {turnback,notions,ribHem} from './trimmings.js'
import {biasStrap} from './seoulDetails.js'
import {cuffStrap} from './coastDetails.js'
import {apronHarness} from './apron.js'
import {foldedCollar} from './collars.js'

const v=(...q)=>new T.Vector3(...q)
const {lerp,smoothstep}=T.MathUtils

// Match vertices across UV seams before testing whether an edge is open.
// Boundary loops come from the cut itself, never from fixed vertex numbers.
export function openings(g,cut){
  if(g.userData.openings)return g.userData.openings
  const p=g.attributes.clothOrigin||g.attributes.position,ix=g.index.array
  const ids=new Map(),edges=new Map(),weld=new Int32Array(p.count)
  for(let i=0;i<p.count;i++){
    const k=Math.round(p.getX(i)*5000)+','+Math.round(p.getY(i)*5000)+','+Math.round(p.getZ(i)*5000)
    if(!ids.has(k))ids.set(k,i)
    weld[i]=ids.get(k)
  }
  for(let i=0;i<ix.length;i+=3)for(let j=0;j<3;j++){
    const a=weld[ix[i+j]],b=weld[ix[i+(j+1)%3]]
    const k=Math.min(a,b)*p.count+Math.max(a,b)
    if(edges.has(k))edges.delete(k)
    else if(a!==b)edges.set(k,[a,b])
  }
  const adj=new Map(),visited=new Set(),loops=[]
  for(const [a,b] of edges.values())for(const [i,j] of [[a,b],[b,a]]){
    if(!adj.has(i))adj.set(i,[])
    adj.get(i).push(j)
  }
  for(const first of adj.keys()){
    if(visited.has(first))continue
    let id=first
    const row=[]
    while(id!==undefined&&!visited.has(id)&&adj.get(id)?.length===2){
      visited.add(id);row.push(id)
      id=adj.get(id).find(q=>!visited.has(q))
    }
    if(row.length<12||!adj.get(row.at(-1)).includes(row[0]))continue
    const box=new T.Box3()
    for(const i of row)box.expandByPoint(v().fromBufferAttribute(p,i))
    const {min,max}=box
    const neck=min.y>1.21&&min.x<-.036&&max.x>.036&&max.x<(cut.neckShape?.238:cut.fullTank?.178:.136)
    const cuff=Math.min(Math.abs(min.x),Math.abs(max.x))>(cut.sleeveless?.078:.136)&&min.x*max.x>0&&max.z-min.z>.026
    const hem=!!cut.hemBand&&max.y<1.214&&min.x<-.058&&max.x>.058
    const waist=cut.layer==='lower'&&min.y>.848&&min.x<-.058&&max.x>.058
    if(neck||cuff||hem||waist)loops.push({row,neck,hem,waist})
  }
  // An open-front jacket has a single boundary up both zip tapes, around
  // the neck and across the hem. Use the actual plane intersections for
  // its new waist band, welding the split UV seam at the back.
  if(cut.hemBand&&g.userData.cutEdges&&!loops.some(q=>q.hem)){
    const map=new Map()
    for(const i of g.userData.cutEdges){
      const key=Math.round(p.getX(i)*1e4)*10000+Math.round(p.getZ(i)*1e4)
      if(!map.has(key))map.set(key,i)
    }
    const angle=i=>Math.atan2(p.getX(i),p.getZ(i)-.032)
    const row=[...map.values()].sort((l,r)=>angle(l)-angle(r))
    if(row.length>12)loops.push({row,neck:false,hem:true})
  }
  return g.userData.openings=loops
}

// Project a pattern in x/y onto the front of the dressed chest and copy
// the supporting triangle's barycentrically blended skinning weights.
function frontPattern(g,neck,shoulder=false,rear=false){
  const {position:p}=g.attributes,ix=g.index.array,bins=new Map()
  const row=shoulder?i=>p.getZ(i):i=>p.getY(i)
  const depth=shoulder?i=>p.getY(i):i=>p.getZ(i)
  const cell=f=>Math.floor(f*30)
  for(let i=0;i<ix.length;i+=3){
    const a=ix[i],b=ix[i+1],c=ix[i+2]
    if(shoulder){
      if(p.getY(a)<neck-.19||Math.abs(p.getX(a))>.198)continue
    }else if(p.getY(a)<neck-.655||Math.abs(p.getX(a))>.255||(rear?p.getZ(a)>.07:p.getZ(a)<-.01))continue
    const ax=p.getX(a),ay=row(a),bx=p.getX(b),by=row(b),cx=p.getX(c),cy=row(c)
    const det=(bx-ax)*(cy-ay)-(by-ay)*(cx-ax)
    if(Math.abs(det)<1e-10)continue
    const tri={a,b,c,ax,ay,bx:bx-ax,by:by-ay,cx:cx-ax,cy:cy-ay,det}
    for(let u=cell(Math.min(ax,bx,cx));u<=cell(Math.max(ax,bx,cx));u++){
      for(let t=cell(Math.min(ay,by,cy));t<=cell(Math.max(ay,by,cy));t++){
        const k=u+t*256
        if(!bins.has(k))bins.set(k,[])
        bins.get(k).push(tri)
      }
    }
  }
  function sample(x,y){
    let closest=null
    for(const {a,b,c,ax,ay,bx,by,cx,cy,det} of bins.get(cell(x)+cell(y)*256)||[]){
      const s=((x-ax)*cy-(y-ay)*cx)/det,t=((y-ay)*bx-(x-ax)*by)/det
      if(s<-.0001||t<-.0001||s+t>1.0001)continue
      const z=(1-s-t)*depth(a)+s*depth(b)+t*depth(c)
      if(!closest||(rear?z<closest.z:z>closest.z))closest={z,source:[[a,1-s-t],[b,s],[c,t]]}
    }
    return closest
  }
  if(shoulder)return sample
  return (x,y,optional=false,exact=false)=>{
    if(exact)return sample(x,y)
    const xSign=x<0?-1:1
    for(let d=0;d<.06;d+=.003){
      const q=sample(x+xSign*d,y-d*.32)||sample(x-xSign*d,y+d*.24)
      if(q)return q
    }
    if(!optional)throw new Error('Lapel outside the upper garment')
    return null
  }
}

function rowsFor(peak){
  // Each row contains inner x / drop, then outer x / drop, in millimetres.
  // Both collar and lapel use the same break point at the gorge.
  const collar=[[65,-2,74,2],[66,17,104,21],[62,42,peak?118:130,peak?40:55],
    [57,65,91,peak?85:86]]
  const lapel=[[57,65,91,peak?85:86],[53,86,peak?157:129,peak?33:106],
    [47,125,peak?128:115,146],[34,177,peak?101:94,204],
    [15,229,peak?73:68,259],[-.4,283,peak?43:41,307],
    [-1,326,21,344],[-1,384,3,385]]
  return [collar,lapel]
}

function buildLapels(a,project,cut,vertex,indices,join){
  const neck=a.rest.Neck.point.y
  const peak=cut.lapel==='peak'
  const scaleX=(a.male?1:.86)*(1+.065*a.config.build)
  const length=a.male?1:.88
  for(const side of [-1,1])for(const [piece,rows] of rowsFor(peak).entries()){
    if(join&&!piece)continue
    const edge=[],paths=[],n=cut.satin?15:9
    for(let j=1;j<rows.length;j++){
      const start=rows[j-1],end=rows[j],steps=Math.max(3,Math.ceil(Math.abs(end[1]-start[1])/10))
      for(let i=j===1?0:1;i<=steps;i++){
        const [x0,y0,x1,y1]=start.map((q,k)=>lerp(q,end[k],i/steps))
        const line=[]
        for(let k=0;k<=n;k++){
          const t=k/n,x=lerp(x0,x1,t)*scaleX*.001*side
          const y=neck-lerp(y0,y1,t)*length*.001
          const {z,source}=project(x,y)
          const roll=Math.sin(Math.PI*t)*(.0018+.002*(1-t))+
            (cut.satin?.0023*Math.sin(Math.PI*t)*(1-smoothstep(y0,192,349)):0)
          const pocket=(peak&&side>0)?Math.exp(-(((neck-y-.124)/.046)**2)):0
          const lift=.0037+roll+(piece?.002:.001)+.0015*(1-t)+.0049*pocket
            +(peak?.0021*(1-smoothstep(t,0,.28))*(1-smoothstep(y0,75,148)):0)
          const shade=(piece?.78:.73)*(.91+.12*Math.sin(t*Math.PI))
          line.push({p:v(x,y,z+lift),source,shade,t})
        }
        paths.push(line)
      }
    }
    // A pressed edge rolls in one continuous arc over seams and buttons.
    for(let pass=0;pass<(cut.satin?6:3);pass++){
      const z=paths.map(row=>row.map(q=>q.p.z))
      for(let j=1;j<paths.length-1;j++)for(let k=0;k<=n;k++){
        const q=paths[j][k],u=z[j]
        const cross=k&&k<n?(u[k-1]+u[k+1])*.5:u[k]
        const along=(z[j-1][k]+z[j+1][k])*.5
        q.p.z=Math.max(u[k]-(cut.satin?.00039:.00078),.36*cross+.37*along+.27*u[k])
      }
    }
    if(join)join[side]=paths[0]
    for(const [j,row] of paths.entries()){
      for(const [k,q] of row.entries()){
        q.id=vertex(q.p,q.source,q.shade,1,q.t,neck-q.p.y)
        if(k&&j){
          const x=paths[j-1][k-1].id,y=paths[j-1][k].id,z=row[k-1].id
          if(side>0)indices.push(x,z,y,z,q.id,y)
          else indices.push(x,y,z,z,y,q.id)
        }
      }
      edge.push(row[n])
    }
    const border=[...edge,...paths.at(-1).slice(0,n).reverse(),...paths.slice(0,-1).map(r=>r[0]).reverse(),...paths[0].slice(1,n)]
    for(const q of border){
      q.wall=vertex(q.p.clone().add(v(0,0,-.0055)),q.source,.32,2,0,0)
      q.rim=vertex(q.p,q.source,.51,2,1,0)
    }
    for(let j=0;j<border.length;j++){
      const q=border[j],r=border[(j+1)%border.length]
      indices.push(q.wall,q.rim,r.rim,q.wall,r.rim,r.wall)
    }
  }
}

// A small section rolled around the true opening supplies visible thickness
// at grazing angles. The two rows of topstitching are shaded on the cloth.
function bindDetail(a,mesh,key,build){
  const cut=garments[mesh.name.slice(8)]
  const g=mesh.geometry,{position:p,skinWeight:w,skinIndex:ids}=g.attributes
  const pos=[],indices=[],weights=[],bones=[],info=[]
  const ties=[],sample=v()
  function vertex(pt,source,shade,kind,u,t){
    const id=pos.length/3
    pos.push(pt.x,pt.y,pt.z)
    info.push(shade,kind,u,t)
    if(pt.y<a.rest.Hips.point.y+.37||cut.collar||cut.neckShape||cut.sleeve){
      const dx=pt.clone()
      for(const [i,f] of source)dx.addScaledVector(sample.fromBufferAttribute(p,i),-f)
      ties.push({id,source,dx})
    }
    if(source.length===1){
      const slot=source[0][0]*4
      for(let i=slot;i<slot+4;i++){bones.push(ids.array[i]);weights.push(w.array[i])}
    }else{
      const mix=new Map()
      for(const [i,f] of source)for(let j=i*4;j<i*4+4;j++)if(w.array[j]>0&&f>0)
        mix.set(ids.array[j],(mix.get(ids.array[j])||0)+f*w.array[j])
      const sorted=[...mix].sort((a,b)=>b[1]-a[1]).slice(0,4)
      const sum=sorted.reduce((v,q)=>v+q[1],0)
      for(let i=0;i<4;i++){bones.push(sorted[i]?.[0]||0);weights.push((sorted[i]?.[1]||0)/sum)}
    }
    return id
  }
  build(cut,vertex,indices,pos)
  assemble(a,mesh,key,cut,{indices,pos,weights,bones,info,ties})
}

export function finishEdges(a,mesh){
  bindDetail(a,mesh,'edging',(cut,vertex,indices,pos)=>finishTop(a,mesh,cut,vertex,indices,pos))
  a.waistPath=null
  bindDetail(a,a.bottom,'welts',(cut,vertex,indices)=>{
    const g=a.bottom.geometry
    const rim=openings(g,cut).find(q=>q.waist)
    pockets(a,a.bottom,cut,vertex,indices,rim)
    if(!cut.closed)outseam(a,g,cut,vertex,indices)
    if(cut.sash)tiedCheck(a,g,vertex,indices)
    if(cut.finish==='nuit'||cut.finish==='satin'||cut.sash)
      notions(a,cut,frontPattern(a.bottom.geometry,1.02),vertex,indices)
    const elastic=cut.finish==='runner'||cut.cut==='stretch'
    if(!elastic&&garments[a.config.clothes[0]].layer!=='short')return
    if(!rim)return
    const path=a.waistPath=rim.row.map(i=>v().fromBufferAttribute(g.attributes.position,i))
    if(elastic)ribHem(rim.row,path,.024,vertex,indices,false,true)
  })
}
function finishTop(a,mesh,cut,vertex,indices,pos){
  const g=mesh.geometry,p=g.attributes.position
  const dist=g.attributes.opening||new T.BufferAttribute(new Float32Array(p.count*2),2)
  dist.array.fill(.12)
  if(!g.attributes.opening)g.setAttribute('opening',dist)
  dist.needsUpdate=true
  const temp=v(),q=v()
  for(const {row,neck,hem} of openings(g,cut)){
    if(neck&&cut.lapel)continue
    const pts=row.map(i=>v().fromBufferAttribute(p,i)),count=pts.length
    if(!neck&&!hem&&cut.trench)cuffStrap(a,g,row,pts,vertex,indices)
    if(neck&&cut.neckShape==='slant')biasStrap(row,pts,vertex,indices)
    if(hem){
      ribHem(row,pts,cut.hemBand,vertex,indices,cut.zipHem)
      continue
    }
    const box=new T.Box3().setFromPoints(pts).expandByScalar(.055)
    const segments=pts.map((p,j)=>new T.Line3(p,pts[(j+1)%count]))
    for(let i=0;i<p.count;i++){
      temp.fromBufferAttribute(p,i)
      if(!box.containsPoint(temp))continue
      let nearest=.12
      for(const line of segments)nearest=Math.min(nearest,line.closestPointToPoint(temp,true,q).distanceTo(temp))
      const index=i*2+(neck?0:1)
      dist.array[index]=Math.min(nearest,dist.array[index])
    }
    // The shirt block has an internal overlap at the forearm. Its raw
    // edge sits under the knit or an intact outer cotton sleeve.
    if(!neck&&(cut.finish==='cardigan'||cut.wrist))continue
    if(!cut.sleeveless)turnback(row,pts,neck,cut,vertex,indices)
    const sides=7,start=pos.length/3
    const radius=cut.edge==='bias'?.00167:cut.edge==='rib'?.0029:cut.edge?neck?.0024:.0019:.00115
    for(let j=0;j<count;j++){
      const id=row[j],next=pts[(j+1)%count],prev=pts[(j+count-1)%count]
      const tangent=next.clone().sub(prev).normalize()
      const normal=v().fromBufferAttribute(g.attributes.normal,id).normalize()
      const side=v().crossVectors(tangent,normal).normalize()
      for(let k=0;k<sides;k++){
        const angle=k*Math.PI*2/sides
        const pt=pts[j].clone().addScaledVector(normal,radius*Math.cos(angle))
          .addScaledVector(side,radius*Math.sin(angle))
        vertex(pt,[[id,1]],.76+.12*Math.cos(angle),cut.lapel||(neck&&tailored(cut))?3:0,0,0)
        const a=start+j*sides+k,b=start+j*sides+(k+1)%sides
        const c=start+((j+1)%count)*sides+k,d=start+((j+1)%count)*sides+(k+1)%sides
        indices.push(a,b,c,b,d,c)
      }
    }
  }
  if(cut.hood)hoodRoll(a,g,openings(g,cut).find(q=>q.neck)?.row,vertex,indices)
  if(cut.neckShape==='cloud'||cut.neckShape==='cocoa')shoulderFold(a,g,cut,vertex,indices)
  const project=frontPattern(g,a.rest.Neck.point.y)
  const join=cut.lapel?{}:null
  if(cut.lapel)buildLapels(a,project,cut,vertex,indices,join)
  if(join||cut.cut==='shirt'||cut.poloCollar){
    const shoulder=frontPattern(g,a.rest.Neck.point.y,true)
    foldedCollar(a,cut,project,shoulder,join,vertex,indices)
  }
  if(a.config.workRole==='coffee'&&a.config.workwear!=='own'){
    const neck=a.rest.Neck.point.y
    apronHarness(a,project,frontPattern(g,neck,true),frontPattern(g,neck,false,true),vertex,indices)
  }
  notions(a,cut,project,vertex,indices)
  if(cut.trench||cut.hood||cut.sailor)notions(a,cut,frontPattern(g,a.rest.Neck.point.y,false,true),vertex,indices,true)
}
function assemble(a,mesh,key,cut,{indices,pos,weights,bones,info,ties}){
  if(a[key]){
    a[key].removeFromParent()
    a[key].geometry.dispose()
    a[key].material.dispose()
    a[key]=null
  }
  if(!indices.length)return
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  geo.setAttribute('skinIndex',new T.Uint16BufferAttribute(bones,4))
  geo.setAttribute('skinWeight',new T.Float32BufferAttribute(weights,4))
  geo.setAttribute('facing',new T.Float32BufferAttribute(info,4))
  geo.setIndex(indices)
  geo.computeVertexNormals()
  const dye=currentColors(a.config,cut.id)
  const mat=new T.MeshStandardMaterial({side:T.DoubleSide,roughness:cut.satin?.54:.79})
  mat.customProgramCacheKey=()=>cut.finish==='campus'?'bound-knitwear':['cloud','cocoa'].includes(cut.finish)?'bound-roll':cut.edition?'bound-seoul-edit':cut.satin?'bound-satin':'bound-woven'
  tintEdges(mat,dye)
  mat.onBeforeCompile=s=>{
    Object.assign(s.uniforms,mat.userData.facing)
    s.uniforms.facingYarn={value:swatch(cut.satin?'silk':['jersey','cable'].includes(cut.yarn)?'rib':cut.yarn)}
    const coords='varying vec4 edge; varying vec2 patternXY;\n'
    s.vertexShader='attribute vec4 facing; '+coords+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n edge=facing; patternXY=position.xy;')
    s.fragmentShader='uniform sampler2D facingYarn; uniform vec3 bandTint,poplinTint,outerTint,contrastTint,studTint,panelTint,threadTint,tieTint,liningTint; '+coords+s.fragmentShader.replace('#include <map_fragment>',`
      vec4 facingWeave=texture2D(facingYarn,patternXY*6.4);
      float seam=abs(edge.z-.91);
      float dash=step(.36,fract(edge.w*165.));
      float pick=(1.-smoothstep(.003,.019+fwidth(edge.z)*.6,seam))*dash;
      if(edge.y>.5&&edge.y<1.5){
        float weave=(edge.z*16.-edge.w*305.)*6.283;
        float grain=cos(weave)*(1.-smoothstep(1.6,3.9,fwidth(weave)));
        diffuseColor.rgb*=1.-.19*pick+.046*grain;
        diffuseColor.rgb+=.0048*pick;
      }
      if(edge.y>2.5&&edge.y<3.5)diffuseColor.rgb=poplinTint;
      if(edge.y>3.5&&edge.y<4.5)diffuseColor.rgb=contrastTint;
      if(edge.y>4.5&&edge.y<5.5)diffuseColor.rgb=studTint;
      if(edge.y>5.5&&edge.y<6.5)diffuseColor.rgb=outerTint;
      if(edge.y>6.5&&edge.y<7.5)diffuseColor.rgb=vec3(.47,.445,.39);
      if(abs(edge.y-8.)<.5)diffuseColor.rgb=mix(outerTint,vec3(.20,.153,.132),.64);
      if(abs(edge.y-9.)<.5)diffuseColor.rgb=panelTint;
      if(abs(edge.y-10.)<.5)diffuseColor.rgb=threadTint;
      if(abs(edge.y-11.)<.5)diffuseColor.rgb=outerTint*.4;
      if(abs(edge.y-12.)<.5){
        vec2 st=edge.zw;
        float twill=cos((st.x*54.+st.y*62.)*6.283);
        float edgeFade=.5-max(abs(st.x-.5),abs(st.y-.5));
        float stitch=abs(abs(edgeFade-.061)-.021);
        float thread=(1.-smoothstep(.002,.009+fwidth(edgeFade),stitch))
          *step(.29,fract((st.x+st.y)*23.));
        vec3 base=outerTint*(.88+.12*edgeFade+.087*twill*(1.-smoothstep(.006,.024,fwidth(st.x))));
        diffuseColor.rgb=mix(base,threadTint,.43*thread);
      }
      if(abs(edge.y-13.)<.5){
        float seam=abs(edge.z-.64);
        float dash=step(.34,fract(edge.w*15.92));
        float thread=1.-smoothstep(.023,.048+fwidth(seam)*.6,seam);
        diffuseColor.rgb=mix(outerTint,threadTint,thread*dash*.63);
      }
      if(abs(edge.y-14.)<.5){
        // Keep the bias weave aligned on each side of the knot.
        vec2 st=edge.zw;
        float phase=st.y*21.5+st.x*3.4;
        float signal=1.-smoothstep(.13,.59,fwidth(phase));
        float bar=abs(fract(phase)-.5);
        float stripe=1.-smoothstep(.036,.088,bar);
        float twill=cos(phase*19.)*(1.-smoothstep(.083,.216,fwidth(phase)));
        diffuseColor.rgb=tieTint*(.86+.105*twill)+signal*stripe*(.034+.27*tieTint);
      }
      if(abs(edge.y-5.)<.5||abs(edge.y-8.)<.5){
        float hole=length(abs(edge.zw-.5)-vec2(.129,.087));
        diffuseColor.rgb*=.13+.87*smoothstep(.048,.082,hole);
      }
      if(edge.y>19.5&&edge.y<21.5){
        bool poplin=edge.y<20.5;
        float across=edge.w;
        float rim=abs(across-.932);
        float pick=(1.-smoothstep(.006,.017+fwidth(across)*.6,rim))*smoothstep(.28,.45,fract(edge.z*96.));
        float twill=cos((across*12.+edge.z*143.)*6.283);
        float weave=twill*(1.-smoothstep(.12,.46,fwidth(edge.z)*143.));
        diffuseColor.rgb=poplin?poplinTint:diffuseColor.rgb;
        diffuseColor.rgb*=1.+.034*weave+.22*(facingWeave.r-.5)-.188*pick;
        diffuseColor.rgb+=.0036*pick;
      }
      if(abs(edge.y-26.)<.5)diffuseColor.rgb=liningTint*(.96+.13*(facingWeave.r-.5));
      if(abs(edge.y-27.)<.5){
        float lip=abs(abs(edge.z-.5)-.447);
        float roll=1.-smoothstep(.002,.028+.35*fwidth(lip),lip);
        diffuseColor.rgb*=.97+.14*(facingWeave.a-.5)-.08*roll;
      }
      if(abs(edge.y-28.)<.5){
        float d=length(edge.zw-.5);
        float bead=1.-smoothstep(.307,.375,d);
        diffuseColor.rgb=mix(studTint,mix(studTint,vec3(.986,.947,.894),.67),bead);
      }
      if(abs(edge.y-29.)<.5){
        vec2 tile=abs(fract(patternXY*104.+.5)-.5);
        vec2 aa=max(fwidth(patternXY)*54.,vec2(.0001));
        vec2 yarn=1.-smoothstep(max(vec2(.0),.205-aa),.205+aa,tile);
        diffuseColor.rgb=mix(outerTint,contrastTint,.104*(yarn.x+yarn.y)+.42*yarn.x*yarn.y);
      }
      if(abs(edge.y-25.)<.5||abs(edge.y-30.)<.5){
        bool leaf=edge.y>29.5;
        float sheet=leaf?.56:1.;
        float line=abs(fract((leaf?abs(patternXY.x)-patternXY.y*.718:patternXY.x)*87.+.5)-.5);
        float aa=fwidth(patternXY.x)*44.;
        diffuseColor.rgb=mix(outerTint,threadTint,.62*sheet*(1.-smoothstep(max(0.,.084-aa),.084+aa,line)));
        float join=1.-smoothstep(.021,.056,abs(edge.w-.923));
        diffuseColor.rgb*=(leaf?1.12:1.034)+.12*(facingWeave.a-.45)-.14*join;
      }
      if(abs(edge.y-22.)<.5){
        float dist=min(min(edge.z,1.-edge.z),min(edge.w,1.-edge.w));
        float rim=1.-smoothstep(.005,.018+fwidth(dist)*.54,abs(dist-.041));
        float stitch=rim*step(.3,fract((edge.z+edge.w)*34.));
        diffuseColor.rgb=mix(diffuseColor.rgb,threadTint,stitch*.38);
        diffuseColor.rgb*=.98+.16*(facingWeave.a-.5);
      }
      if(abs(edge.y-23.)<.5)diffuseColor.rgb=studTint;
      if(abs(edge.y-24.)<.5){
        float twill=(edge.z*20.+edge.w*86.)*6.283;
        diffuseColor.rgb=tieTint*(.96+.072*cos(twill)*(1.-smoothstep(1.,4.2,fwidth(twill))));
      }
      if(abs(edge.y-17.)<.5){
        // Follow the circumference so the ribs turn around the neck and
        // the topstitch dips at the V with the folded rim.
        float course=edge.z*128.;
        float rib=cos(6.283*course)*(1.-smoothstep(.21,.63,fwidth(course)));
        float lip=abs(edge.w-.808);
        float thread=(1.-smoothstep(.013,.028+.42*fwidth(edge.w),lip))*smoothstep(.27,.42,fract(edge.z*104.));
        float join=1.-smoothstep(.024,.068,abs(edge.w-.165));
        diffuseColor.rgb*=.99+.126*rib+.26*(facingWeave.r-.5)-.17*join;
        diffuseColor.rgb=mix(diffuseColor.rgb,contrastTint,.134*thread);
      }
      if(abs(edge.y-18.)<.5)diffuseColor.rgb=outerTint*.32;
      if(abs(edge.y-19.)<.5){
        float seam=1.-smoothstep(.034,.102+fwidth(edge.z)*.51,abs(edge.z-.72));
        float ends=1.-smoothstep(.006,.015,min(edge.w,1.-edge.w));
        float thread=seam*step(.31,fract(edge.w*27.));
        diffuseColor.rgb=mix(diffuseColor.rgb,outerTint,.32);
        diffuseColor.rgb=mix(diffuseColor.rgb,contrastTint,.233*max(ends,thread));
      }
      if(abs(edge.y-15.)<.5){
        float phase=edge.z*144.;
        float wave=cos(phase*6.283)*(1.-smoothstep(.17,.53,fwidth(phase)));
        float rail=abs(abs(edge.w-.53)-.153);
        float stripe=1.-smoothstep(.038,.061+fwidth(edge.w)*.42,rail);
        diffuseColor.rgb=mix(diffuseColor.rgb,contrastTint,stripe*.89)*(.93+.121*wave);
      }
      if(abs(edge.y-16.)<.5){
        float phase=edge.z*209.;
        float wave=cos(phase*6.283)*(1.-smoothstep(.16,.51,fwidth(phase)));
        float rail=abs(abs(edge.w-.5)-.33);
        float thread=1.-smoothstep(.017,.05+.35*fwidth(edge.w),rail);
        diffuseColor.rgb=bandTint*(.91+.09*wave+.14*(facingWeave.r-.5)-.26*thread);
      }
      if(abs(edge.y-6.)<.5||abs(edge.y-9.)<.5||abs(edge.y-43.)<.5){
        vec2 d=.5-abs(edge.zw-.5);
        float edgeDist=min(d.x,d.y);
        float loom=edge.z*13.4+edge.w*37.;
        float bias=cos(loom*6.283)*(1.-smoothstep(.14,.52,fwidth(loom)));
        float jitter=.42*(facingWeave.r-.5)+.35*(facingWeave.a-.5);
        diffuseColor.rgb*=.984+.046*bias+jitter;
        float thread=(1.-smoothstep(.004,.012+fwidth(edgeDist)*.75,abs(edgeDist-.044)))
          *smoothstep(.32,.44,fract((edge.z+edge.w)*16.));
        diffuseColor.rgb=mix(diffuseColor.rgb,threadTint,thread*.38);
        diffuseColor.rgb*=1.-.17*(1.-smoothstep(.014,.028,edgeDist));
      }else if(edge.y<.5||abs(edge.y-3.)<.5){
        float distToSeam=abs(min(edge.z,1.-edge.z)-.084);
        float thread=(1.-smoothstep(.008,.022+fwidth(edge.z),distToSeam))*step(.33,fract(edge.w*61.));
        diffuseColor.rgb*=1.-.21*thread;
      }
      if(edge.y>30.5&&edge.y<34.){
        float along=edge.z,drop=edge.w;
        bool belt=edge.y<31.5;
        bool loop=edge.y>31.5&&edge.y<32.5;
        float rail=belt?abs(abs(drop-.538)-.23):loop?abs(abs(along-.5)-.323):abs(along-.856);
        float dashes=belt?along*166.:drop*(loop?9.:27.);
        float onLine=1.-smoothstep(.008,.026+fwidth(rail)*.51,rail);
        float stitch=onLine*smoothstep(.19,.43,fract(dashes));
        float threads=(facingWeave.r-.5)*.17+.062*(facingWeave.a-.5);
        diffuseColor.rgb=outerTint*((belt?.82:.89)+threads);
        diffuseColor.rgb=mix(diffuseColor.rgb,threadTint,.41*stitch);
      }
      if(abs(edge.y-35.)<.5){
        diffuseColor.rgb=mix(vec3(.39,.25,.12),vec3(.88,.71,.43),edge.x*.59);
        diffuseColor.rgb*=.94+.061*cos(edge.z*200.);
      }
      if(abs(edge.y-38.)<.5){
        float ridge=(edge.z*25.+edge.w*41.)*6.283;
        float twill=cos(ridge)*(1.-smoothstep(1.4,3.6,fwidth(ridge)));
        diffuseColor.rgb=tieTint*(.952+.058*twill+.22*(facingWeave.g-.5));
      }
      if(abs(edge.y-37.)<.5){
        float x=abs(patternXY.x);
        float pleat=(x-.016)*158.;
        float rib=cos(pleat*6.283)*(1.-smoothstep(.16,.57,fwidth(pleat)));
        float yoke=smoothstep(.013,.015,x)*(1.-smoothstep(.035,.038,x));
        diffuseColor.rgb=poplinTint*(.936+.054*yoke*rib+.09*(facingWeave.r-.5));
      }
      if(abs(edge.y-36.)<.5)diffuseColor.rgb=outerTint*.44+vec3(.048,.035,.022);
      if(abs(edge.y-42.)<.5){
        float groove=abs(min(edge.w,1.-edge.w)-.13);
        float stitch=(1.-smoothstep(.002,.024+fwidth(groove)*.44,groove))*step(.38,fract(58.*edge.z));
        diffuseColor.rgb*=.98+.14*(facingWeave.a-.5)-.18*stitch;
      }
      if(abs(edge.y-40.5)<1.){
        bool strap=edge.y>40.5;
        float rim=min(min(edge.z,1.-edge.z),min(edge.w,1.-edge.w));
        float stitch=(1.-smoothstep(.005,.012+fwidth(rim)*.47,abs(rim-.033)))
          *step(.29,fract(32.*(edge.z+edge.w)));
        vec3 canvas=strap?vec3(.18,.082,.034):vec3(.0168,.0802,.0648);
        diffuseColor.rgb=canvas*(.96+.18*(facingWeave.a-.5)-.18*(1.-smoothstep(.0,.027,rim)))+.061*stitch;
      }
      ${cut.edition?editTrim:''}
      ${felledStitches}
      diffuseColor.rgb*=edge.x;
    `).replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
      if(abs(edge.y-5.)<.5||(edge.y>6.5&&edge.y<8.5))roughnessFactor=.30;
      if(abs(edge.y-14.)<.5||abs(edge.y-24.)<.5)roughnessFactor=.52;
      if(abs(edge.y-22.)<.5)roughnessFactor=.492;
      if(abs(edge.y-23.)<.5)roughnessFactor=.272;
      if(abs(edge.y-27.)<.5)roughnessFactor=.422;
      if(abs(edge.y-35.)<.5)roughnessFactor=.281;
      if(abs(edge.y-69.)<.5)roughnessFactor=.367;
      if(abs(edge.y-38.)<.5)roughnessFactor=.418;
      if(abs(edge.y-28.)<.5)roughnessFactor=.24;
      if(abs(edge.y-21.)<.5)roughnessFactor=max(roughnessFactor,.715);
    `).replace('#include <metalnessmap_fragment>',`#include <metalnessmap_fragment>
      if(abs(edge.y-5.)<.5||abs(edge.y-7.)<.5)metalnessFactor=.43;
      if(abs(edge.y-23.)<.5||abs(edge.y-35.)<.5)metalnessFactor=.56;
    `)
    if(cut.satin)s.fragmentShader=s.fragmentShader.replace('#include <opaque_fragment>',`
      // Follow the rolled cross-section. The highlight moves across the
      // facing with the viewer and fades before the hand-stitched edge.
      bool peak=abs(edge.y-1.)<.5;
      bool collar=abs(edge.y-21.)<.5;
      if(peak||collar){
        float t=peak?edge.z:edge.w;
        vec3 eye=normalize(vViewPosition);
        float incidence=clamp(dot(eye,normal),0.,1.);
        float yaw=normal.x*sign(patternXY.x);
        float centre=.41-.21*yaw+.052*normal.y;
        float dist=(t-centre)/(peak?.315:.43);
        float roll=exp(-dist*dist);
        float lip=1.-smoothstep(.008,.043,abs(t-.966));
        float rim=pow(1.-incidence,1.77);
        vec3 yarn=sqrt(max(diffuseColor.rgb,vec3(0.)));
        vec3 flint=(.0065+.091*yarn)*vec3(.92,.955,1.);
        float sheen=(.91+facingWeave.r*.18)*(.81*roll+.48*lip+1.36*rim);
        outgoingLight=totalDiffuse*.82+totalSpecular*.255+flint*sheen;
      }
      #include <opaque_fragment>
    `)
    knitTrim(s,cut)
  }
  const trim=a[key]=new T.SkinnedMesh(geo,mat)
  trim.name=key==='edging'?'bound-edges':'bound-pockets'
  trim.userData.ties=ties
  trim.frustumCulled=false
  trim.receiveShadow=true
  trim.castShadow=true
  mesh.add(trim)
  trim.bind(mesh.skeleton,mesh.bindMatrix)
}

export function tintEdges(mat,dye){
  mat.color.set(dye.lapel||dye.trim||dye.main)
  const uniforms=mat.userData.facing??={}
  for(const [uniform,color] of Object.entries({
    bandTint:dye.band||dye.main,liningTint:dye.lining||dye.main,
    poplinTint:dye.shirt||dye.main,outerTint:dye.main,tieTint:dye.tie||dye.bow||dye.main,
    threadTint:dye.stitch||dye.accent||dye.main,panelTint:dye.panel||dye.main,
    contrastTint:dye.accent||dye.main,studTint:dye.metal||'#bb9858'
  })){
    uniforms[uniform]??={value:new T.Color()}
    uniforms[uniform].value.set(color)
  }
}

// Base cloth can be pressed or gathered after binding. Move the related
// seams too, without accumulating drift across repeated outfit changes.
export function settleDetails(trim){
  if(!trim)return
  const src=trim.parent.geometry.attributes.position
  const out=trim.geometry.attributes.position,pt=v(),sample=v()
  for(const {id,source,dx} of trim.userData.ties){
    pt.copy(dx)
    for(const [i,f] of source)pt.addScaledVector(sample.fromBufferAttribute(src,i),f)
    out.setXYZ(id,pt.x,pt.y,pt.z)
  }
  out.needsUpdate=true
  trim.geometry.computeVertexNormals()
}
