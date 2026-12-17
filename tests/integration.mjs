import {startCoverage, saveCoverage, reloadPage} from './coverage.mjs';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {chromium} from 'playwright';
import {createRequire} from 'node:module';
import JSZip from 'jszip';
const XLSX=createRequire(import.meta.url)('../vendor/xlsx.full.min.js');
const base=process.env.BASE_URL;
const browser=await chromium.launch({channel:process.env.CHANNEL || undefined});
const page=await browser.newPage({viewport:{width:375,height:812},isMobile:true,hasTouch:true});
await startCoverage(page);
const errors=[], external=[];
page.setDefaultTimeout(30000);
page.on('pageerror',e=>errors.push(e.message));
await page.route('**/*',r=>{
  if(r.request().url().startsWith(base)) return r.continue();
  external.push(r.request().url());
  return r.abort();
});
const upload=async(name,buffer,mimeType='text/plain')=>{
  await page.setInputFiles('#cvFileInput',{name,buffer:Buffer.from(buffer),mimeType});
  await page.waitForFunction(name=>document.querySelector('#cvFileName').textContent===name && document.querySelector('#cvActions button'),name);
};
async function download(selector){
  const pending=page.waitForEvent('download');
  pending.catch(()=>{});
  await page.locator(selector).click();
  const file=await pending;
  console.log(file.suggestedFilename());
  return readFile(await file.path());
}
const convert=fmt=>download('[data-fmt='+fmt+']');
try{
for(const hash of ['home','files','mr','epub','units','clock','timer','alarm','stopwatch','words','speed']){
  await page.goto(base+'#'+hash);
  await page.locator('#tab-'+hash).waitFor();
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),hash);
}
await page.locator('#allTools').selectOption('units');
await page.waitForURL('**/#units');
await page.goBack();await page.waitForURL('**/#speed');
await page.goForward();await page.waitForURL('**/#units');
await page.locator('.wordmark').click();
// The hash changes before the hashchange handler reveals Home. Hidden links cannot take focus.
const firstTool=page.locator('.home-group a').first();
await firstTool.waitFor({state:'visible'});
await firstTool.focus();
assert(await firstTool.evaluate(link=>link===document.activeElement));
await page.keyboard.press('Enter');
await page.waitForURL('**/#files');
await reloadPage(page);
await upload('note.txt','First μ Δ\n\nSecond paragraph\n'+'W'.repeat(120));
assert.equal(await page.evaluate(()=>typeof PDFLib),'undefined');
const pdf=await convert('pdf');
assert.equal(pdf.slice(0,4).toString(),'%PDF');
await upload('note.pdf',pdf,'application/pdf');
await page.click('[data-all]');
await page.waitForSelector('[data-all]:enabled');
const text=(await convert('txt')).toString();
assert.match(text,/^Page 1[\s\S]*First μ Δ[\s\S]*Second paragraph/);
assert.equal(text.match(/W/g).length,120);
assert.match((await convert('md')).toString(),/^## Page 1/);
const wb=XLSX.utils.book_new(),cells=[['Atlanta, GA','"Hi"','two\nlines']];
for(const name of ['Alpha','Beta']) XLSX.utils.book_append_sheet(wb,XLSX.utils.aoa_to_sheet(cells),name);
await upload('sheets.xlsx',XLSX.write(wb,{type:'buffer',bookType:'xlsx'}));
// Freeze the ZIP dependency while the initial workbook parse creates the sheet picker.
let releaseZip;
const pendingZip=new Promise(resolve=>{releaseZip=resolve;});
await page.route('**/vendor/jszip.min.js',async route=>{
  await pendingZip;
  await route.continue();
},{times:1});
const downloading=convert('csv');
await page.waitForSelector('#cvActions select');
assert.equal(await page.isDisabled('#cvActions select'),true);
releaseZip();
const zip=await JSZip.loadAsync(await downloading);
assert.equal(await page.isEnabled('#cvActions select'),true);
assert.equal(Object.keys(zip.files).length,2);
await page.selectOption('#cvActions select','1');
const csv=(await convert('csv')).toString();
assert.equal(csv,await zip.file('2-Beta.csv').async('string'));
const parsed=XLSX.read(csv,{type:'string'});
assert.deepEqual(XLSX.utils.sheet_to_json(parsed.Sheets.Sheet1,{header:1}),cells);
await page.route('**/vendor/turndown.js',r=>r.abort(),{times:1});
await upload('note.html','<h1>Heading</h1><img src="https://invalid.test/tracker">');
await page.click('[data-fmt=md]');
await page.waitForSelector('#cvStatus .tool-retry:visible');
assert.match((await convert('txt')).toString(),/Heading/);
assert.match((await download('#cvStatus .tool-retry')).toString(),/# Heading/);
const slides=new JSZip();
slides.file('ppt/slides/slide1.xml','<a:r xmlns:a="urn:drawing"><a:t xml:space="preserve">A &amp; B</a:t></a:r>');
await upload('slides.pptx',await slides.generateAsync({type:'nodebuffer'}));
assert.match((await convert('txt')).toString(),/A & B/);
const docx=new JSZip();
docx.file('word/document.xml','<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body><w:p><w:r><w:t>Test document</w:t></w:r></w:p></w:body></w:document>');
await upload('document.docx',await docx.generateAsync({type:'nodebuffer'}));
assert.match(await page.innerText('[data-fmt=pdf]'),/text only/);
assert.match((await convert('txt')).toString(),/Test document/);
await page.setInputFiles('#cvFileInput',{name:'unsupported.bin',mimeType:'application/octet-stream',buffer:Buffer.from('invalid')});
await page.getByText(/Unsupported file type/).waitFor();
assert.equal(await page.locator('#cvActions button').count(),0);
assert.equal(await page.locator('#cvStatus').isHidden(),true);
const huge=Buffer.alloc(32);
huge.writeUInt16BE(0x8950);huge.writeUInt32BE(50000,16);huge.writeUInt32BE(50000,20);
await upload('large.png',huge,'image/png');
await page.click('[data-fmt=png]');
await page.getByText(/Image exceeds/).waitFor();
await page.click('#cvClearBtn');
await upload('small.png',Buffer.from(await page.evaluate(()=>document.createElement('canvas').toDataURL().split(',')[1]),'base64'),'image/png');
await page.click('[data-all]');
await page.waitForSelector('[data-all]:enabled');
assert.equal((await convert('webp')).toString('ascii',8,12),'WEBP');
const jpeg=await convert('jpeg');
await upload('roundtrip.jpg',jpeg,'image/jpeg');
assert.equal((await convert('png')).toString('hex',0,4),'89504e47');
const video=await readFile('tests/clip.webm');
await upload('clip.webm',video,'video/webm');
for(const fmt of ['mp4','webm','mp3']){
  const data=await download('[data-video-format='+fmt+']');
  assert(data.length>500);
  assert.equal(fmt==='mp4'?data.toString('ascii',4,8):fmt==='webm'?data.toString('hex',0,4):data.toString('ascii',0,3),{mp4:'ftyp',webm:'1a45dfa3',mp3:'ID3'}[fmt]);
}
assert.deepEqual(external,[]);
await page.goto(base+'#speed');
await page.route('**/vendor/speed.js',r=>r.abort(),{times:1});
await page.click('#speedRunBtn');
await page.getByText(/Could not start/).waitFor();
await page.route('https://speed.cloudflare.com/**',r=>r.abort());
await page.click('#speedRunBtn');
await page.getByText(/interrupted|Could not measure/).waitFor();
await page.route('https://speed.cloudflare.com/**',()=>{});
await page.selectOption('#speedMode','full');
await page.click('#speedRunBtn');
await page.getByRole('button',{name:'Stop',exact:true}).click();
await page.getByText('Stopped',{exact:true}).waitFor();
// Drive the real UI with controlled results, without consuming bandwidth.
await page.evaluate(()=>{
  window.CloudflareTest={default:class {
    constructor(config){
      this.config=config;
      this.results={getSummary:()=>({latency:23,download:15e6})};
    }
    play(){
      this.onResultsChange();
      if (this.config.measurements.length===5)
        this.onFinish({getSummary:()=>({latency:23,download:15e6,upload:8e6})});
    }
    pause(){}
  }};
});
await page.click('#speedRunBtn');
await page.getByRole('button',{name:'Stop',exact:true}).click();
assert.equal(await page.innerText('#speedDown'),'15.0 Mbps');
await page.selectOption('#speedMode','quick');
await page.click('#speedRunBtn');
await page.getByText('Test complete',{exact:true}).waitFor();
assert.equal(await page.innerText('#speedUp'),'8.0 Mbps');
await saveCoverage(page);
// Exercise standalone PDF.js fallback without a local HTTP origin.
await page.unrouteAll({behavior:'ignoreErrors'});
await page.goto(pathToFileURL('index.html').href+'#files');
await upload('standalone.pdf',pdf,'application/pdf');
assert.match((await convert('txt')).toString(),/First μ Δ/);
assert.deepEqual(errors,[]);
console.log('Integration passed');
} catch(error){
 console.error(errors,external,await page.locator('.tab-panel:visible').innerText());
 throw error;
} finally {await browser.close()}
