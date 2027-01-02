// Run one representative per garment by default. --all covers every
// valid top × bottom × shoe combination at three body settings.
import {build} from 'esbuild'
import {Worker} from 'node:worker_threads'
import assert from 'node:assert/strict'
import {mkdir} from 'node:fs/promises'

const full=process.argv.includes('--all')
const workers=Number(process.env.VELVET_TEST_JOBS||(full?3:1))
assert.ok(Number.isInteger(workers)&&workers>0&&workers<=6)
await mkdir('.work',{recursive:true})
await build({entryPoints:['tests/cast.js'],bundle:true,platform:'node',format:'esm',outfile:'.work/test-cast.mjs'})
const start=Date.now()
const results=await Promise.all(Array.from({length:workers},(_,rank)=>new Promise((resolve,reject)=>{
  const w=new Worker(new URL('../.work/test-cast.mjs',import.meta.url),{workerData:{full,workers,rank}})
  let result
  w.on('message',r=>{result=r})
  w.once('error',reject)
  w.once('exit',code=>code||!result?reject(Error('Cast test failed '+rank)):resolve(result))
})))
for(const key of ['looks','poses','faces','actions','jobs','hair']){
  const total=results.reduce((sum,x)=>sum+x[key],0)
  console.log(key,total)
  if(key==='looks'||key==='poses')assert.equal(total,results[0].expected[key])
  else assert(total>0)
}
console.log('Verified Velvet character package',full?'matrix':'sample',Math.round((Date.now()-start)/1000),'seconds')
