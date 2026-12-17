import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFile } from 'node:fs/promises';
import { mergePdfPages } from '../js/pdf-copy.js';

const require = createRequire(import.meta.url);
const library = require('../vendor/pdf-lib.min.js');
const fontkit = require('../vendor/fontkit.umd.min.js');
const fontData = await readFile(new URL('../fonts/NotoSans-Regular.ttf', import.meta.url));

async function fixture(count, offset) {
  const pdf = await library.PDFDocument.create();
  pdf.registerFontkit(fontkit);
  const font = await pdf.embedFont(fontData, { subset: true });
  for (let i = 0; i < count; i++) {
    pdf.addPage([300, 420 + offset + i]).drawText('Repeated embedded text μ Δ ' + i, { font });
  }
  return new Blob([await pdf.save()]);
}

const sources = { a: await fixture(40, 0), b: await fixture(10, 100) };
const ordered = [
  ...Array.from({ length: 40 }, (_, pageIdx) => ({ homeDocId: 'a', pageIdx })),
  ...Array.from({ length: 10 }, (_, pageIdx) => ({ homeDocId: 'b', pageIdx })),
].reverse();
// Includes both sources and simulates reordered sections.
ordered.splice(17, 0, ...ordered.splice(1, 3));

async function perPage() {
  const out = await library.PDFDocument.create();
  const loaded = {};
  for (const [id, blob] of Object.entries(sources)) loaded[id] = await library.PDFDocument.load(await blob.arrayBuffer());
  for (const page of ordered) {
    const [copied] = await out.copyPages(loaded[page.homeDocId], [page.pageIdx]);
    out.addPage(copied);
  }
  return out.save();
}

const batched = () => mergePdfPages(library, sources, ordered, { progress() {}, yieldControl: () => Promise.resolve(), checkCancelled() {} });
const expected = ordered.map(({ homeDocId, pageIdx }) => 420 + (homeDocId === 'b' ? 100 : 0) + pageIdx);
async function measure(label, action) {
  const times = [];
  let bytes;
  for (let i = 0; i < 7; i++) {
    const start = performance.now();
    bytes = await action();
    times.push(performance.now() - start);
  }
  const pdf = await library.PDFDocument.load(bytes);
  assert.deepEqual(pdf.getPages().map(page => page.getHeight()), expected);
  times.sort((a, b) => a - b);
  console.log(label, 'bytes:', bytes.length, '| median ms:', times[3].toFixed(1));
  return bytes.length;
}
const before = await measure('Per-page copying', perPage);
const after = await measure('Batched copying', batched);
assert.ok(after < before);
console.log('Size reduction:', ((before - after) / before * 100).toFixed(1) + '%');
