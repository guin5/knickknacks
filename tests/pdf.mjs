import {startCoverage, saveCoverage} from './coverage.mjs';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { chromium } from 'playwright';

const require = createRequire(import.meta.url);
const { PDFDocument, StandardFonts } = require('../vendor/pdf-lib.min.js');
const base = process.env.BASE_URL || 'http://localhost:8000/';
const browser = await chromium.launch({ channel: process.env.CHANNEL || undefined });
const page = await browser.newPage({ viewport: { width: 900, height: 700 } });
await startCoverage(page);

async function fixture(name, count, widthOffset) {
  const pdf = await PDFDocument.create();
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  for (let index = 0; index < count; index++) {
    pdf.addPage([widthOffset + index, 350]).drawText(name + ' page ' + (index + 1), { font });
  }
  return { name, mimeType: 'application/pdf', buffer: Buffer.from(await pdf.save()) };
}

async function expectCount(selector, count) {
  await page.waitForFunction(({ selector, count }) => document.querySelectorAll(selector).length === count, { selector, count });
}

try {
  let releasePdfJs;
  const pending = new Promise(resolve => { releasePdfJs = resolve; });
  await page.route('**/vendor/pdf.js', async route => {
    await pending;
    await route.continue();
  });
  await page.route('**/vendor/Sortable.min.js', route => route.abort());
  const fixtures = await Promise.all([fixture('A.pdf', 60, 200), fixture('B.pdf', 40, 300)]);
  await page.goto(base + '#mr');
  await page.waitForFunction(() => !document.querySelector('#mrBrowseBtn').disabled);
  assert.equal(await page.locator('script[src*="pdf.js"]').count(), 0, 'PDF.js loaded before any preview');
  const started = performance.now();
  await page.locator('#mrFileInput').setInputFiles(fixtures);
  await page.waitForFunction(() => document.querySelectorAll('.page-card').length === 100 && !document.querySelector('#mrExportBtn').disabled);
  console.log('100 pages editable with PDF.js blocked in', Math.round(performance.now() - started), 'ms');
  await page.getByText('Drag reorder unavailable.', { exact: false }).waitFor();

  const first = page.locator('.doc-card').first();
  const second = page.locator('.doc-card').last();
  const toggle = first.locator('.doc-toggle');
  await toggle.click();
  assert.equal(await toggle.getAttribute('aria-expanded'),'false');
  assert.equal(await first.locator('.pages').isHidden(),true);
  await toggle.click();
  assert.equal(await toggle.getAttribute('aria-expanded'),'true');
  const aId = await first.getAttribute('data-doc-id');
  const bId = await second.getAttribute('data-doc-id');
  const transferred = page.locator(`.page-card[data-home-doc="${aId}"][data-page-idx="59"]`);
  await transferred.locator('[data-action="move-later"]').click();
  assert.equal(await transferred.locator('xpath=ancestor::div[contains(@class,"doc-card")]').getAttribute('data-doc-id'), bId);
  const removed = page.locator(`.page-card[data-home-doc="${bId}"][data-page-idx="1"]`);
  await removed.locator('[data-action="remove-page"]').click();
  await expectCount('.page-card', 99);
  await page.getByRole('button', { name: 'Undo removal' }).click();
  await expectCount('.page-card', 100);
  await removed.locator('[data-action="remove-page"]').click();
  await expectCount('.page-card', 99);

  releasePdfJs();
  await page.unroute('**/vendor/Sortable.min.js');
  await page.getByRole('button', { name: 'Retry' }).filter({ visible: true }).click();
  const middle = page.locator(`.page-card[data-home-doc="${aId}"][data-page-idx="29"]`);
  await middle.scrollIntoViewIfNeeded();
  await middle.locator('img').waitFor();
  await transferred.scrollIntoViewIfNeeded();
  await transferred.locator('img').waitFor();
  // The middle preview is outside the viewport budget now, so its object URL and image are released.
  await middle.locator('img').waitFor({ state: 'detached' });
  await page.waitForFunction(() => !!document.querySelector('.pages')._sortable);
  assert.match(await page.locator('#mrSizePreview').textContent(), /Original files/);

  // Intercept the worker request to test cancellation while a merge is active,
  // then run a real download through the same worker and inspect page order.
  let workerStarted;
  const workerRequested = new Promise(resolve => { workerStarted = resolve; });
  let unblockWorker;
  const blockedWorker = new Promise(resolve => { unblockWorker = resolve; });
  await page.route('**/js/pdf-export-worker.js', async route => {
    workerStarted();
    await blockedWorker;
    await route.abort().catch(() => {});
  });
  await page.locator('#mrExportBtn').click();
  await workerRequested;
  await page.getByRole('button', { name: 'Cancel merge' }).click();
  await page.getByText('Merge cancelled', { exact: true }).waitFor();
  unblockWorker();
  await page.unroute('**/js/pdf-export-worker.js');

  const expected = await page.locator('.page-card').evaluateAll((cards, a) => cards.map(card => ({
    width: Number(card.dataset.pageIdx) + (card.dataset.homeDoc === a ? 200 : 300),
    text: `${card.dataset.homeDoc === a ? 'A' : 'B'}.pdf page ${Number(card.dataset.pageIdx) + 1}`,
  })), aId);
  const download = page.waitForEvent('download');
  await page.locator('#mrExportBtn').click();
  const result = await download;
  const bytes = await readFile(await result.path());
  const output = await PDFDocument.load(bytes);
  assert.deepEqual(output.getPages().map(pdfPage => pdfPage.getWidth()), expected.map(item => item.width));
  const actualText = await page.evaluate(async input => {
    const task = window.pdfjsLib.getDocument({ data: new Uint8Array(input), isEvalSupported: false });
    try {
      const pdf = await task.promise;
      const allText = [];
      for (let number = 1; number <= pdf.numPages; number++) {
        const pdfPage = await pdf.getPage(number);
        allText.push((await pdfPage.getTextContent()).items.map(item => item.str).join(''));
        pdfPage.cleanup();
      }
      return allText;
    } finally {
      await task.destroy();
    }
  }, Array.from(bytes));
  assert.deepEqual(actualText, expected.map(item => item.text));
  assert.match(await page.locator('#mrSizePreview').textContent(), /Output:.*bytes/);
  console.log('PDF regression passed: lazy previews, cross-file moves, removal/undo, cancellation, retry and 99-page output order.');
  // Exercise the cooperative fallback with the same real reordered document.
  await page.evaluate(()=>{window.Worker=undefined;});
  const fallback = page.waitForEvent('download');
  await page.locator('#mrExportBtn').click();
  const copy = await PDFDocument.load(await readFile(await (await fallback).path()));
  assert.deepEqual(copy.getPages().map(p=>p.getWidth()),expected.map(item=>item.width));
  await page.locator('#mrFileInput').setInputFiles({name:'damaged.pdf',mimeType:'application/pdf',buffer:Buffer.from('bad')});
  await page.getByText(/Could not add damaged.pdf/).waitFor();
  await expectCount('.page-card',99);
  await page.waitForSelector('#mrExportBtn:enabled');
  await saveCoverage(page);
} finally {
  await browser.close();
}
