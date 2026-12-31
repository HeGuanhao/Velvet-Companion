import {MathUtils,Vector3} from 'three'
import {finishLevel,tailored,tile,threadGLSL} from './surfaces.js'

const {smoothstep,lerp}=MathUtils

// Project the Blender pieces onto the clothed avatar. Carry both the
// barycentric skin binding and the local clearance into settleDetails().
export function campusFront(a,cut,project,vertex,indices,stud){
  const asset=a.atelier?.get('layers_campus')
  if(!asset||!tailored(cut))return false
  const {count,indices:total}=asset.header
  const p=asset.array(Float32Array,0,count*7)
  const ix=asset.array(Uint16Array,count*28,total)
  const occlusion=a.atelier.get('sewing_campus')
  const shade=occlusion?.header.parts===count?occlusion.array(Uint8Array,occlusion.header.shell,count):null
  const neck=a.rest.Neck.point.y
  const anchors=new Array(count)
  const build=a.config.build||0
  for(let i=0,k=0;i<count;i++,k+=7){
    const down=p[k+1]*.001
    const size=1+build*lerp(.032,.071,smoothstep(down,.04,.28))
    const x=p[k]*size*.001,y=neck-down
    let q
    for(let d=0;!q&&d<.084;d+=.003){
      q=project(x,y-d,true,true)
      if(!q||d===0)continue
      // Match the Blender projector at the actual throat boundary.
      // The unrefined probe spacing is visible as false tiny folds.
      let lo=d-.003,hi=d
      for(let pass=0;pass<7;pass++){
        const mid=(lo+hi)*.5
        const hit=project(x,y-mid,true,true)
        if(hit){q=hit;hi=mid}
        else lo=mid
      }
    }
    if(!q)return false
    anchors[i]={x,y,z:q.z+p[k+2]*.001,source:q.source}
  }
  let offset
  for(let i=0,k=0;i<count;i++,k+=7){
    const {x,y,z,source}=anchors[i]
    const falloff=shade?.[i]??255
    const id=vertex(new Vector3(x,y,z),source,p[k+3]*(.52+.48*falloff/255),p[k+6],p[k+4],p[k+5])
    if(i===0)offset=id
  }
  for(const i of ix)indices.push(offset+i)
  for(const d of [291,363,435,507]){
    const lift=d===291?15.8:d===363?12.5:11.7
    stud(0,neck*1000-d,9.57,lift,69)
  }
  return true
}

const trimPass=`
  float mark=edge.y;
  bool piece=mark>59.5&&mark<70.5;
  bool stand=abs(mark-67.)<.45;
  bool ribbon=abs(mark-62.)<.45||abs(mark-63.)<.45;
  bool binding=abs(mark-64.)<.45||abs(mark-66.)<.45;
  bool horn=abs(mark-69.)<.45;
  vec2 bandUV=edge.zw;
  vec4 cord=texture2D(ribTile,bandUV);
  vec4 poplin=texture2D(cottonTile,bandUV);
  vec4 silk=texture2D(biasTile,bandUV);
  float brushed=clamp((cord.b-.534)*.62,-.41,.32);
  vec2 trimSlope=vec2(0.);
  if(piece){
    if(stand||mark<61.5){
      float selvage=stand?edge.w:abs(edge.z)/2.2;
      float rail=stand?abs(selvage-.865):abs(min(selvage,1.-selvage)-.059);
      float dash=smoothstep(.28,.49,fract((stand?edge.z:edge.w)*(stand?122.:8.)));
      float seam=(1.-smoothstep(.005,.013+fwidth(rail),rail))*(.42+.52*dash);
      seam*=stand?1.:smoothstep(.12,.49,abs(edge.w))*(1.-smoothstep(2.09,2.71,abs(edge.w)));
      float detail=1.-smoothstep(.031,.138,fwidth(selvage));
      float needle=stand?.145:mark>60.5?.291:0.;
      diffuseColor.rgb=poplinTint*(1.+.54*(poplin.b-.923)-needle*seam*detail);
      trimSlope=(poplin.rg*2.-1.)*.24;
    }else if(ribbon){
      // A restrained satin bias which turns with the knot.
      float k=mark<62.5?1.:-.76;
      float b=bandUV.y*1.73+bandUV.x*1.52*k;
      float stripe=abs(fract(b+.5)-.5);
      float slant=cos(b*31.41593)*(1.-smoothstep(.043,.131,fwidth(b)));
      float selvedge=(1.-smoothstep(.02,.082+fwidth(b),stripe))*(1.-smoothstep(.061,.24,fwidth(b)));
      diffuseColor.rgb=tieTint*(.795+.079*slant+.32*(silk.b-.96)+.268*selvedge);
      trimSlope=(silk.rg*2.-1.)*.29;
    }else if(binding){
      float posU=mark<65.?edge.z:edge.z*1.8;
      float fromEdge=min(posU,1.-posU);
      float rail=abs(fromEdge-.078);
      float seam=(1.-smoothstep(.004,.029+fwidth(rail),rail))*smoothstep(.21,.34,fract(bandUV.y*9.));
      float rib=cos(bandUV.x*56.5487)*(1.-smoothstep(.22,.54,fwidth(bandUV.x)*9.));
      diffuseColor.rgb=(diffuseColor.rgb+.002)*(1.+brushed+.146*rib+.092*seam);
      trimSlope=(cord.rg*2.-1.)*.49;
    }else if(horn){
      vec2 p=2.*edge.zw-1.;
      float r=length(p);
      float lip=smoothstep(.725,.816,r)*(1.-smoothstep(.899,.961,r));
      float grain=cos(37.*p.x+sin(p.y*3.+p.x)*3.9);
      float hole=length(abs(p)-vec2(.215,.195));
      float thread=smoothstep(.023,.071,abs(abs(p.x)-abs(p.y)))*.72+.28;
      diffuseColor.rgb=studTint*(.63+.102*grain+.26*r);
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.426,.295,.152),lip*.56);
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.004),1.-smoothstep(.084,.13,hole));
      diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*.14,(1.-thread)*(1.-smoothstep(.22,.37,r)));
    }else if(mark<65.5)diffuseColor.rgb*=.63;
  }
`

export function knitTrim(s,cut){
  if((cut.finish==='cloud'||cut.finish==='cocoa')&&tile('welt')){
    s.uniforms.fineRib={value:tile('welt').texture}
    s.uniforms.finishLevel=finishLevel
    s.fragmentShader='uniform sampler2D fineRib; uniform float finishLevel;\n'+s.fragmentShader
      .replace('void main() {',threadGLSL+'\nvoid main() {')
      .replace('diffuseColor.rgb*=edge.x;',`
        float turnedBand=(1.-step(.5,abs(edge.y-48.)))*step(.5,finishLevel);
        vec2 foldUV=vec2(edge.z*30.,-edge.w*4.1);
        vec4 fine=texture2D(fineRib,foldUV);
        float wovenLine=foldUV.x*9.;
        float wave=cos(wovenLine*6.283)*(1.-smoothstep(.18,.52,fwidth(wovenLine)));
        float binding=1.-smoothstep(.013,.036,abs(edge.w-.957));
        diffuseColor.rgb=mix(diffuseColor.rgb,diffuse*(.963+.36*(fine.b-.531)+.109*wave-.072*binding),turnedBand);
        diffuseColor.rgb*=edge.x;`)
      .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
        normal=threadNormal(normal,foldUV,fine.rg*2.-1.,.381*turnedBand);`)
      .replace('#include <metalnessmap_fragment>',`
        roughnessFactor=mix(roughnessFactor,fine.a,turnedBand);
        #include <metalnessmap_fragment>`)
    return
  }
  if(cut.finish!=='campus'||!tile('merino')||!tile('welt')||!tile('cotton')||!tile('silk'))return
  s.uniforms.ribTile={value:tile('welt').texture}
  s.uniforms.cottonTile={value:tile('cotton').texture}
  s.uniforms.biasTile={value:tile('silk').texture}
  s.fragmentShader='uniform sampler2D ribTile,cottonTile,biasTile;\n'+s.fragmentShader
    .replace('void main() {',threadGLSL+'\nvoid main() {')
    .replace('diffuseColor.rgb*=edge.x;',trimPass+'\n diffuseColor.rgb*=edge.x;')
    .replace('#include <metalnessmap_fragment>',`
      if(piece)roughnessFactor=horn?.294:ribbon?.48:binding?cord.a:poplin.a;
      #include <metalnessmap_fragment>
      if(horn)metalnessFactor=.27;`)
    .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
      normal=threadNormal(normal,bandUV,trimSlope,1.);`)
    .replace('#include <opaque_fragment>',`
      if(piece){
        if(ribbon){
          float grazing=1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.);
          outgoingLight=totalDiffuse+totalSpecular*.54+.126*sqrt(max(diffuseColor.rgb,vec3(0.)))*grazing;
        }else if(binding)outgoingLight-=totalSpecular*.64;
      }
      #include <opaque_fragment>`)
}
