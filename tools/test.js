import {build} from 'esbuild'
import {availableParallelism,totalmem} from 'node:os'
import {Worker} from 'node:worker_threads'
import assert from 'node:assert/strict'

const automatic=Math.min(3,Math.floor(totalmem()/2**31/2),Math.floor(availableParallelism()/3))
const jobs=Number(process.env.VELVET_TEST_JOBS||Math.max(1,automatic))
assert(Number.isInteger(jobs)&&jobs>=1&&jobs<=8,'VELVET_TEST_JOBS must be 1 through 8')
await build({entryPoints:['tests/fit.js'],bundle:true,platform:'node',format:'esm',outfile:'.work/fit-test.mjs'})

// Keep one actor per worker and exercise real changes of shoes, outfits and
// body shapes in sequence. Only the expensive matrix is partitioned.
const url=new URL('../.work/fit-test.mjs',import.meta.url)
const start=Date.now()
const reports=await Promise.all(Array.from({length:jobs},(_,rank)=>new Promise((resolve,reject)=>{
  const worker=new Worker(url,{workerData:{rank,jobs}})
  let result
  worker.on('message',data=>{result=data})
  worker.once('error',reject)
  worker.once('exit',code=>{
    if(code||!result)reject(new Error('Fitting worker '+(rank+1)+' stopped: '+code))
    else resolve(result)
  })
})))
for(const key of ['count','states','reactions']){
  const actual=reports.reduce((n,r)=>n+r[key],0)
  assert.equal(actual,reports[0].expected[key],key+' incomplete')
}
console.log('Verified full wardrobe',reports[0].expected,Math.round((Date.now()-start)/1000),'seconds')
