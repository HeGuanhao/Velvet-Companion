// Seated skirt proof. Run with node tools/test-skirt-patterns.mjs.
// --library <wardrobe.vlt> tests an alternate bake without installing it.
// --step 5 samples every fifth degree instead of every degree.
// --require-cuts rejects a legacy pack without the six linings and four overskirts.
import assert from 'node:assert/strict'
import {parseArgs} from 'node:util'
import {fileURLToPath} from 'node:url'
import {build} from 'esbuild'

const root=fileURLToPath(new URL('../',import.meta.url))
const {values}=parseArgs({options:{
  library:{type:'string'},step:{type:'string',default:'1'},'require-cuts':{type:'boolean'}
}})
const step=Number(values.step)
assert(Number.isInteger(step)&&step>=1&&step<=15&&360%step===0,'Use an angular step dividing 360, from 1 to 15 degrees')
await build({absWorkingDir:root,entryPoints:['tests/skirt-patterns.js'],bundle:true,
  platform:'node',format:'esm',outfile:'.work/skirt-patterns.mjs'})
const {loadFitting,checkSkirtPatterns}=await import('../.work/skirt-patterns.mjs')
const pkg=await loadFitting(root,values.library)
const report=await checkSkirtPatterns(pkg,step,values['require-cuts'])
assert.equal(report.checks,18,'Expected six skirts in three body shapes')
assert.equal(report.rays,report.checks*4*360/step)
console.log(JSON.stringify(report))
