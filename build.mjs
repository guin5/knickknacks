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

await build({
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
});
