import {chromium} from 'playwright';
import {PDFDocument} from 'pdf-lib';
import {resolve,extname} from 'node:path';
import {readFileSync,readdirSync} from 'node:fs';
import {gzipSync} from 'node:zlib';
const old = !!process.env.BASELINE;
const root = old ? process.env.BASELINE : 'dist';
const assets=old?['app.bundle.js']:readdirSync(root+'/js').filter(name=>/^(app|chunk)-/.test(name));
const files=assets.map(name=>readFileSync(resolve(root,'js',name)));
console.log('raw/gzip',files.reduce((n,f)=>n+f.length,0),files.reduce((n,f)=>n+gzipSync(f).length,0));
const doc = await PDFDocument.create();
for(let i=0;i<40;i++) doc.addPage().drawText('Sample page '+i);
const file = {name:'test.pdf',mimeType:'application/pdf',buffer:Buffer.from(await doc.save())};
const browser = await chromium.launch({channel:process.env.CHANNEL||undefined});
try {
for(const mobile of [false,true]){
 const rows=[];
 for(let i=0;i<5;i++){
 const page = await browser.newPage(mobile?{viewport:{width:390,height:844},isMobile:true,hasTouch:true}:{});
 page.setDefaultTimeout(30000);
 const cdp=await page.context().newCDPSession(page);
 if(mobile) await cdp.send('Emulation.setCPUThrottlingRate',{rate:4});
 let peak=0;
 const sampler=setInterval(()=>cdp.send('Runtime.getHeapUsage').then(x=>peak=Math.max(peak,x.usedSize+x.backingStorageSize)).catch(()=>{}),25);
 try{
 await page.route('**/*',route=>{
   const u=new URL(route.request().url()), name=u.pathname.split('/').pop();
   const path=u.hostname==='bench.test'?resolve(root,u.pathname.slice(1)||'index.html'):
     name==='Sortable.min.js'||name==='pdf-lib.min.js'?resolve('vendor',name):
     /^pdf.*\.js$/.test(name)?resolve(process.env.OLD_PDF||'',name):null;
   return path ? route.fulfill({path,headers:{'Access-Control-Allow-Origin':'*'},contentType:extname(path).endsWith('js')?'text/javascript':undefined}):route.abort();
 });
 await page.goto('http://bench.test/');
 const cold=await page.evaluate(()=>performance.getEntriesByType('navigation')[0].domContentLoadedEventEnd);
 const time=()=>page.evaluate(()=>performance.now());
 await page.evaluate(()=>location.hash='files');
 await page.waitForSelector('#cvBrowseBtn');
 let t=await time();
 await page.setInputFiles('#cvFileInput',file);
 const dl=page.waitForEvent('download');
 dl.catch(()=>{});
 await page.waitForFunction(()=>document.querySelector('[data-fmt=txt]:enabled'));
 await page.evaluate(()=>document.querySelector('[data-fmt=txt]').click());
 await dl;
 const download=await time()-t;
 await page.evaluate(()=>location.hash='mr');
 await page.waitForSelector('#mrFileInput:enabled',{state:'attached'});
 t=await time();
 await page.setInputFiles('#mrFileInput',file);
 await page.waitForFunction(()=>document.querySelector('#mrExportBtn:enabled'));
 rows.push([cold,download,await time()-t,peak/1048576]);
 } finally {clearInterval(sampler);await page.close()}
 }
 console.log(mobile?'390px 4x':'desktop','median DCL, download, editable ms, sampled JS+buffers MiB',rows[0].map((_,j)=>rows.map(r=>r[j]).sort((a,b)=>a-b)[2].toFixed(1)));
}
} finally {await browser.close()}
