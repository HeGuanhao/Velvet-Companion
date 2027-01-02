import {loadHumanPackage} from 'humanforge/human'
import {readFile} from 'node:fs/promises'
import {resolve} from 'node:path'
import {Texture,Vector3,PerspectiveCamera,DoubleSide,Raycaster} from 'three'
import {Actor} from '../src/actors.js'
import {readCast} from '../src/cast/library.js'
import {presets} from '../src/looks.js'
import {shapes} from '../src/fit.js'
import {garments} from '../src/garments.js'
import {selectGarment} from '../src/dyes.js'
import {garmentCamera} from '../src/lining.js'
import {loadStudioPack} from '../src/library.js'

export async function loadFitting(root,library){
  const pkg=await loadHumanPackage(resolve(root,'public/human'),{
    fetch:async p=>new Uint8Array(await readFile(p)).buffer,
    loadTexture:async()=>new Texture()
  })
  pkg.atelier=await loadStudioPack(path=>readFile(library||resolve(root,'public',path)))
  pkg.cast=await Promise.all(['F','M'].map(tag=>readCast(tag,k=>readFile(resolve(root,'public',k)))))
  pkg.manifest.proxies.push(...JSON.parse(await readFile(resolve(root,'public/human/pieces.json'))))
  return pkg
}

export async function checkSkirtPatterns(pkg,step=1,requireCuts=false){
  const skirts=Object.values(garments).filter(c=>c.closed&&c.layer==='lower')
  const bodies=shapes.filter(s=>['slim','classic','full'].includes(s.id))
  let skirtPatterns=0
  for(const {id,pleat} of skirts)for(const source of pleat?['shell','pleats']:['shell']){
    const key='cut_'+id+(source==='pleats'?'_pleats':'')
    const plan=pkg.atelier.get(key)?.header
    if(plan?.id===id&&plan.source===source&&plan.cuts?.length)skirtPatterns++
    else if(requireCuts)throw Error('Missing or empty draft: '+key)
  }
  const actor=new Actor(pkg)
  const camera=new PerspectiveCamera(19,.86,.02,30)
  const ray=new Raycaster(),eye=new Vector3(),toward=new Vector3(),axis=new Vector3(0,1,0)
  const focus=new Vector3(),foot=new Vector3(0,.082,.065)
  let tag='',rays=0,triangles=0,checks=0
  const check=(ok,message)=>{if(!ok)throw Error(tag+' '+message)}

  function checkSeal(mesh){
    const g=mesh.geometry,{rows,rings}=g.userData.sealed
    const p=g.attributes.position,ix=g.index.array,mat=mesh.material
    check(mat.side===DoubleSide&&!mat.transparent&&mat.opacity===1&&mat.depthWrite,'translucent facing')
    check(rows>3&&rings>=96&&p.count>=rows*rings,'missing seated hem')
    check(p.array.every(Number.isFinite),'non-finite seated position')
    // Each arc of the last course must connect to the shared centre
    // with a triangle of positive area. Ignore the collapsed companion
    // triangle at the apex and the inward return of the waistband.
    const centre=new Vector3().fromBufferAttribute(p,rows-1)
    const u=new Vector3(),v=new Vector3(),sectors=new Set()
    for(let i=0;i<rings;i++){
      const last=(i+1)*rows-1
      check(u.fromBufferAttribute(p,last).distanceTo(centre)<1e-6,'open fan at '+i)
      u.fromBufferAttribute(p,last-1).sub(centre)
      v.fromBufferAttribute(p,((i+1)%rings)*rows+rows-2).sub(centre)
      check(u.cross(v).lengthSq()>1e-15,'collapsed hem sector '+i)
    }
    for(let j=0;j<ix.length;j+=3){
      const a=ix[j],b=ix[j+1],c=ix[j+2]
      if(a>=rows*rings||a%rows!==rows-2)continue
      if(b===(a+rows)%(rows*rings)&&c===a+1)sectors.add(a)
    }
    check(sectors.size===rings,'missing hem triangle')
    triangles+=sectors.size
  }

  for(const skirt of skirts)for(const body of bodies){
    tag=skirt.id+'/'+body.id
    const c=structuredClone(presets[skirt.gender])
    selectGarment(c,0,'top_crop')
    selectGarment(c,1,skirt.id)
    Object.assign(c,{build:body.build,waistFit:body.waist,pose:'idle'})
    await actor.dress(c)
    const skin=actor.root.getObjectByName('body').geometry
    const standing=skin.index
    check(actor.hemFacing&&actor.bottom.visible&&!actor.seatSkirt.visible,'standing lining')
    check(!!actor.pleats===!!skirt.pleat,'outer skirt missing or left from preceding outfit')
    check(actor.hemFacing.parent===(actor.pleats||actor.bottom),'unbound facing')
    actor.config.pose='sit'
    actor.pose(2.25)
    actor.root.updateMatrixWorld(true)
    check(actor.seatSkirt.visible&&!actor.bottom.visible&&actor.legCover,'seated substitution')
    checkSeal(actor.seatSkirt)
    const hip=actor.rest.Hips.point.y
    // Probe each side independently at the same interior targets as
    // tests/coverage.js. Only the active skirt may occlude the rays.
    for(const view of ['full','feet']){
      camera.position.set(0,view==='feet'?.44:.83,view==='feet'?1.33:5.4)
      camera.lookAt(view==='feet'?foot:focus.set(0,.83,0))
      garmentCamera(camera,[actor],view,foot)
      const minimum=view==='feet'?.98:hip+.42
      check(camera.position.y>=minimum-1e-6,'low '+view+' camera')
      for(let angle=0;angle<360;angle+=step){
        eye.copy(camera.position).applyAxisAngle(axis,angle*Math.PI/180)
        for(const side of [-1,1]){
          focus.set(side*.057,hip-.009,.188)
          ray.far=eye.distanceTo(focus)
          ray.set(eye,toward.subVectors(focus,eye).normalize())
          check(ray.intersectObject(actor.seatSkirt,false).length>0,
                'exposed '+view+' at '+angle+' degrees on side '+side)
          rays++
        }
      }
    }
    actor.config.pose='idle'
    actor.pose(2.7)
    check(skin.index===standing&&actor.bottom.visible&&!actor.seatSkirt.visible,'standing mask not restored')
    checks++
    console.log(tag+' sealed, '+4*360/step+' rays')
  }
  return {checks,step,triangles,rays,skirtPatterns,
    patterns:[...actor.atelier.keys()].filter(k=>k.startsWith('cut_')).length}
}
