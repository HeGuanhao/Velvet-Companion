// Export one left pattern. Blender applies the cut-specific sole,
// toe roll, vamp and piping in millimetres before mirroring in game.
import {lastPattern} from '../../src/footwear.js'
import {shoes} from '../../src/catalog.js'
import {mkdir,writeFile} from 'node:fs/promises'
import {fileURLToPath} from 'node:url'

const root=fileURLToPath(new URL('../../.work/blender/base/',import.meta.url))
await mkdir(root,{recursive:true})
for(const [id,label] of shoes)for(const long of [0,1]){
  const {vertices,styles,colors,indices}=lastPattern(id,long)
  console.log(id,label,long,vertices.length/3,indices.length/3)
  const round=list=>list.map(n=>Math.round(n*1e5)/1e5)
  await writeFile(root+id+'_'+long+'.json',JSON.stringify({
    id,label,long,vertices:round(vertices),styles:round(styles),colors:round(colors),indices
  }))
}
