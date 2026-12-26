import {build} from 'esbuild'
await build({entryPoints:['tests/fit.js'],bundle:true,platform:'node',format:'esm',outfile:'.work/fit-test.mjs'})
await import('../.work/fit-test.mjs')
