import {copyFileSync, readFileSync, writeFileSync, readdirSync, mkdirSync} from 'node:fs';
import {build} from 'esbuild';

// Keys refer to installed packages. Keep copied paths in sync with runtime loaders and Fallow exclusions.
const assets = {
  'pdf-lib': 'dist/pdf-lib.min.js',
  '@pdf-lib/fontkit': 'dist/fontkit.umd.min.js',
  'pdfjs-dist': 'build/pdf.worker.min.mjs',
  sortablejs: 'Sortable.min.js',
  mammoth: 'mammoth.browser.min.js',
  turndown: 'dist/turndown.js',
  utif: 'UTIF.js',
  pako: 'dist/pako.min.js',
  heic2any: 'dist/heic2any.min.js',
  jszip: 'dist/jszip.min.js',
  '@fontsource-variable/inter':'files/inter-latin-wght-normal.woff2',
  '@fontsource-variable/jetbrains-mono':'files/jetbrains-mono-latin-wght-normal.woff2',
  '@fontsource/instrument-serif':'files/instrument-serif-latin-400-normal.woff2',
  '@ffmpeg/core':'dist/esm/ffmpeg-core.js',
  '@cloudflare/speedtest':'dist/speedtest.js'
};
mkdirSync('vendor/licenses',{recursive:true});
for(const [name,path] of Object.entries(assets)){
  const root = 'node_modules/'+name+'/';
  const license = readdirSync(root).find(f=>/^licen[cs]e/i.test(f));
  if(license) copyFileSync(root+license,'vendor/licenses/'+name.split('/').pop()+'.txt');
  if(name !== '@cloudflare/speedtest') copyFileSync(root+path,'vendor/'+path.split('/').pop());
}
copyFileSync('node_modules/@ffmpeg/core/dist/esm/ffmpeg-core.wasm','vendor/ffmpeg-core.wasm');
copyFileSync('node_modules/@fontsource/instrument-serif/files/instrument-serif-latin-400-italic.woff2','vendor/instrument-serif-latin-400-italic.woff2');
writeFileSync('vendor/noto.js','window.notoData="'+readFileSync('fonts/NotoSans-Regular.ttf').toString('base64')+'";');
for(const [entry,out,globalName] of [['pdfjs-dist/build/pdf.mjs','pdf'],['pdfjs-dist/build/pdf.worker.mjs','pdf-local-worker','pdfjsWorker'],['@cloudflare/speedtest/dist/speedtest.js','speed','CloudflareTest']]){
  await build({entryPoints:['node_modules/'+entry],format:'iife',globalName,minify:true,outfile:'vendor/'+out+'.js'});
}
