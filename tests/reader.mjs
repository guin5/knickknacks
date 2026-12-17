import {startCoverage, saveCoverage, reloadPage} from './coverage.mjs';
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import JSZip from 'jszip';

const baseURL = process.env.BASE_URL || 'http://localhost:8000/';
const baseline = process.env.BASELINE === '1';

async function makeBook() {
  const zip = new JSZip();
  zip.file('mimetype', 'application/epub+zip', { compression: 'STORE' });
  zip.file('META-INF/container.xml', `<?xml version="1.0"?>
    <container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container"><rootfiles><rootfile full-path="book.opf" media-type="application/oebps-package+xml"/></rootfiles></container>`);
  const chapterNames = Array.from({ length: 12 }, (_, i) => `chapter${i + 1}`);
  zip.file('book.opf', `<?xml version="1.0"?><package xmlns="http://www.idpf.org/2007/opf" version="3.0" unique-identifier="id">
    <metadata xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:identifier id="id">knickknacks-reader-test</dc:identifier><dc:title>Reader regression book</dc:title><dc:creator>Test author</dc:creator><dc:language>en</dc:language></metadata>
    <manifest><item id="nav" href="nav.xhtml" media-type="application/xhtml+xml" properties="nav"/>
    ${chapterNames.map(name => `<item id="${name}" href="${name}.xhtml" media-type="application/xhtml+xml"/>`).join('')}</manifest>
    <spine>${chapterNames.map(name => `<itemref idref="${name}"/>`).join('')}</spine></package>`);
  const xhtml = body => `<html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops"><head><title>Reader test</title></head><body>${body}</body></html>`;
  zip.file('nav.xhtml', xhtml(`<nav epub:type="toc"><ol>${chapterNames.map((name, i) => `<li><a href="${name}.xhtml">Chapter ${i + 1}</a></li>`).join('')}</ol></nav>`));
  for (const [index, name] of chapterNames.entries()) {
    const paragraphs = Array.from({ length: 80 }, (_, n) => `<p>Paragraph ${n + 1}. The reader test uses a long section of ordinary text to create enough pages for repeat navigation and bookmark checks. A reader can move forward or backward at any point in the story. More words fill this sample page.</p>`).join('');
    zip.file(`${name}.xhtml`, xhtml(`<h1>Chapter ${index + 1}</h1><p>indexneedle chapter ${index + 1}</p>${paragraphs}${index === 1 ? '<p>Unique cross <em>inline</em> target for finding a phrase.</p>' : ''}`));
  }
  return zip.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE' });
}

const browser = await chromium.launch({ channel: process.env.CHANNEL || undefined });
try {
  const context = await browser.newContext({ viewport: { width: 1000, height: 800 } });
  const page = await context.newPage();
  await startCoverage(page);
  await page.goto(`${baseURL}#epub`);
  await page.waitForFunction(() => !document.querySelector('#epubBrowseBtn').disabled);
  await page.locator('#epubFileInput').setInputFiles({ name: 'reader-test.epub', mimeType: 'application/epub+zip', buffer: await makeBook() });
  await page.locator('#epubReader').waitFor({ state: 'visible' });
  await page.waitForFunction(() => document.querySelector('#epubViewport').getAttribute('aria-busy') === 'false');
  await page.evaluate(() => {
    window.readerSearchReads = 0;
    const arrayBuffer = File.prototype.arrayBuffer;
    File.prototype.arrayBuffer = function (...args) {
      window.readerSearchReads++;
      return arrayBuffer.apply(this, args);
    };
  });
  const position = () => page.evaluate(() => {
    const key = Object.keys(localStorage).find(key => key.startsWith('knickknacks-epub-position:'));
    return localStorage.getItem(key);
  });
  const waitForPositionChange = initial => page.waitForFunction(cfi => {
    const key = Object.keys(localStorage).find(key => key.startsWith('knickknacks-epub-position:'));
    return localStorage.getItem(key) !== cfi;
  }, initial);
  await page.locator('#epubSearchBtn').click();
  const runSearch = async query => {
    await page.locator('#epubSearchInput').fill(query);
    const started = Date.now();
    await page.locator('#epubSearchInput').press('Enter');
    await page.waitForFunction(() => /result|could not/i.test(document.querySelector('#epubSearchStatus').textContent));
    return { duration: Date.now() - started, count: await page.locator('.epub-search-result').count() };
  };
  await page.locator('#epubSearchInput').press('Escape');
  await page.locator('#epubSearchInput').waitFor({state:'hidden'});
  await page.locator('#epubSearchBtn').click();
  const cold = await runSearch('indexneedle');
  const repeated = await runSearch('indexneedle');
  assert.equal(cold.count, 12);
  assert.equal(repeated.count, cold.count);
  const cross = await runSearch('cross inline');
  const reads = await page.evaluate(() => window.readerSearchReads);
  console.log({ cold, repeated, cross, fileReads: reads });
  if (!baseline) {
    assert.equal(cross.count, 1);
    assert.equal(reads, 0);
  }
  if (cross.count) {
    const before = await position();
    await page.locator('.epub-search-result').first().click();
    await waitForPositionChange(before);
    await page.waitForFunction(() => document.querySelector('#epubViewport').getAttribute('aria-busy') === 'false');
    assert.match(await page.locator('#epubProgress').textContent(), /Chapter 2 of 12/);
  } else await page.locator('#epubOptionsClose').click();

  // Switch to single-page mode and start at chapter 1 for a reproducible turn count.
  await page.locator('#epubLayoutBtn').click();
  await page.waitForFunction(() => document.querySelector('#epubReader').dataset.layout === 'single' && document.querySelector('#epubViewport').getAttribute('aria-busy') === 'false');
  const goToStart = async () => {
    await page.locator('#epubContentsBtn').click();
    await page.locator('#epubChapters button').first().click();
    await page.waitForFunction(() => document.querySelector('#epubViewport').getAttribute('aria-busy') === 'false');
    await page.locator('#epubViewport').focus();
  };
  await goToStart();
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const sequentialStart = await position();
  await page.keyboard.press('Control+ArrowRight');
  await page.waitForTimeout(100);
  assert.equal(await position(), sequentialStart);
  const sequential = [];
  for (let i = 0; i < 6; i++) {
    const before = await position();
    await page.keyboard.press('ArrowRight');
    await waitForPositionChange(before);
    sequential.push(await position());
  }
  const expected = await position();
  await goToStart();
  assert.equal(await position(), sequentialStart);
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  const started = Date.now();
  await page.evaluate(() => {
    const viewport = document.querySelector('#epubViewport');
    const bounds = viewport.getBoundingClientRect();
    for (let i = 0; i < 6; i++) viewport.dispatchEvent(new MouseEvent('click', {
      clientX: bounds.right - 10, clientY: bounds.top + 40, view: window, bubbles: true,
    }));
  });
  let rapidTime;
  try {
    await page.waitForFunction(cfi => Object.entries(localStorage).some(([key, value]) => key.startsWith('knickknacks-epub-position:') && value === cfi), expected, { timeout: 3000 });
    rapidTime = Date.now() - started;
  } catch (error) {
    if (!baseline) console.error('Rapid turn sample', { sequential, actual: await position() });
    if (!baseline) throw error;
  }
  const actual = await position();
  console.log({ rapidTurnMs: rapidTime ?? 'Did not reach sixth page within 3 seconds', reachedExpected: actual === expected });
  if (!baseline) {
    assert.equal(actual, expected);
    // Interrupt the current animation with opposing turns and keep their order.
    await page.evaluate(() => {
      for (const key of ['ArrowLeft', 'ArrowLeft', 'ArrowRight']) {
        document.querySelector('#epubViewport').dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }));
      }
    });
    await page.waitForFunction(cfi => Object.entries(localStorage).some(([key, value]) => key.startsWith('knickknacks-epub-position:') && value === cfi), sequential[4]);
    // The target is reached once halfway through the sequence as well. Let the
    // queue finish and ensure the persisted location still describes that page.
    await page.waitForTimeout(500);
    assert.equal(await position(), sequential[4]);
  }

  // Bookmarks and the last reading position should survive closing and reloading.
  await page.locator('#epubBookmarkBtn').click();
  assert.equal(await page.locator('#epubBookmarkBtn').getAttribute('aria-pressed'), 'true');
  const bookmark = await page.evaluate(() => JSON.parse(localStorage.getItem(Object.keys(localStorage).find(key => key.startsWith('knickknacks-epub-bookmark:')))));
  await page.evaluate(() => {
    const key = Object.keys(localStorage).find(key => key.startsWith('knickknacks-epub-bookmark:'));
    localStorage.setItem(key + '-broken', '{');
  });
  await page.locator('#epubCloseBtn').click();
  await reloadPage(page);
  await page.locator('.epub-recent-open').first().click();
  await page.waitForFunction(() => !document.querySelector('#epubReader').hidden && document.querySelector('#epubViewport').getAttribute('aria-busy') === 'false');
  await page.locator('#epubContentsBtn').click();
  assert.equal(await page.locator('.epub-bookmark-open').count(), 1);
  assert.equal(await page.locator('.epub-bookmark-open').getAttribute('data-cfi'), bookmark.cfi);
  await page.locator('.epub-bookmark-open').click();
  await page.waitForFunction(() => document.querySelector('#epubBookmarkBtn').getAttribute('aria-pressed') === 'true');
  await page.setViewportSize({width:820,height:740});
  await page.waitForFunction(()=>document.querySelector('#epubViewport').getAttribute('aria-busy')==='false' &&
    document.querySelector('#epubBookmarkBtn').getAttribute('aria-pressed')==='true');
  await page.locator('#epubContentsBtn').click();
  await page.locator('.epub-bookmark-remove').click();
  assert.equal(await page.locator('.epub-bookmark-open').count(),0);
  await page.keyboard.press('Escape');
  await page.locator('#epubCloseBtn').click();
  await page.locator('.epub-recent-remove').click();
  await page.locator('.epub-recent-open').waitFor({state:'detached'});
  console.log('Bookmark close, reload, reopen, jump and removal passed.');
  await saveCoverage(page);
} finally {
  await browser.close();
}
