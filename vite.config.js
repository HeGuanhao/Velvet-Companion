import {defineConfig} from 'vite'

// Limit source discovery to the game and wardrobe tool. Generated offline
// HTML files contain the entire asset bundle and should never enter HMR.
export default defineConfig({
  optimizeDeps:{entries:['index.html','tools/thumbs.html']},
  server:{
    watch:{ignored:['**/.work/**','**/.playwright-cli/**','**/output/**',
      '**/preview/**','**/release/**','**/docs/media/**']}
  }
})
