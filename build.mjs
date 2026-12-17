// This side-effect import regenerates vendor assets before the license read and site copy.
import './vendor.mjs';
import { readFile } from 'node:fs/promises';
import { build } from 'esbuild';

const ffmpegLicense = await readFile(new URL('./vendor/ffmpeg/LICENSE', import.meta.url), 'utf8');
const worker = await build({
  entryPoints: ['node_modules/@ffmpeg/ffmpeg/dist/esm/worker.js'],
  bundle: true,
  format: 'esm',
  minify: true,
  write: false,
});

const app = {
  entryPoints: ['js/app.js'],
  bundle: true,
  format: 'iife',
  minify: true,
  outfile: 'js/app.bundle.js',
  banner: { js: `/*! @ffmpeg/ffmpeg\n${ffmpegLicense.trimEnd()}\n*/` },
  define: { 'import.meta.url': 'document.baseURI' },
  plugins: [{
    name: 'ffmpeg-worker',
    setup(build) {
      // Embed the worker so it can also start from a local copy of index.html.
      build.onResolve({ filter: /^ffmpeg-worker-source$/ }, ({ path }) => ({ path, namespace: 'ffmpeg-worker' }));
      build.onLoad({ filter: /.*/, namespace: 'ffmpeg-worker' }, () => ({
        contents: worker.outputFiles[0].text,
        loader: 'text',
      }));
    },
  }],
};
const measure = process.argv.includes('--coverage');
const site = measure ? 'coverage/site' : 'dist';
// Root index.html needs a classic script for file URLs. Coverage only replaces its own site.
if (!measure) await build(app);

import { cp, mkdir, writeFile, rm } from 'node:fs/promises';
import {createHash} from 'node:crypto';
await rm(site,{recursive:true,force:true});
await mkdir(site+'/js',{recursive:true});
// The PDF worker is loaded by URL outside the app graph. Copy its relative imports at stable paths.
for (const path of ['vendor','fonts','js/pdf-export-worker.js','js/pdf-copy.js'])
  await cp(path,site+'/'+path,{recursive:true});
const {outfile,...options}=app;
const {metafile}=await build({...options,minify:!measure,sourcemap:measure ? 'external' : false,format:'esm',splitting:true,outdir:site+'/js',
  entryNames:'[name]-[hash]',chunkNames:'[name]-[hash]',metafile:true});
const entry=Object.keys(metafile.outputs).find(key=>metafile.outputs[key].entryPoint==='js/app.js');
const preload=metafile.outputs[entry].imports.filter(i=>i.kind==='import-statement')
  .map(i=>'<link rel="modulepreload" href="'+i.path.slice(site.length + 1)+'">').join('\n');
const css=(await readFile('style.css','utf8')).replaceAll('\r\n','\n');
const style='style-'+createHash('sha256').update(css).digest('hex').slice(0,12)+'.css';
await writeFile(site+'/'+style,css);
await writeFile(site+'/index.html',(await readFile('index.html','utf8')).replace('style.css',style).replace('</head>',preload+'\n</head>')
  .replace('defer src="js/app.bundle.js"','type="module" src="'+entry.slice(site.length + 1)+'"'));
