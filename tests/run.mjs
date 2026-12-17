import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {extname,resolve,sep} from 'node:path';
import {spawn} from 'node:child_process';
const measure=process.argv.includes('--coverage');
if(measure) process.env.COLLECT_COVERAGE='1';
const root=resolve(measure?'coverage/site':'dist');
const types={'.html':'text/html','.css':'text/css','.js':'text/javascript','.mjs':'text/javascript','.wasm':'application/wasm','.woff2':'font/woff2'};
const server=createServer(async(req,res)=>{
  try{
    const url=new URL(req.url,'http://localhost');
    if(!url.pathname.startsWith('/knickknacks/')) throw Error();
    const path=resolve(root,url.pathname.slice(13)||'index.html');
    if(!path.startsWith(root+sep)) throw Error();
    const body=await readFile(path);
    res.writeHead(200,{'Content-Type':types[extname(path)]||'application/octet-stream'});
    res.end(body);
  }catch{res.writeHead(404);res.end();}
});
const preview=process.argv.includes('--serve');
const defaults=['integration','pdf','reader','tools'];
const args=process.argv.slice(2);
const suites=(!measure && args.length)?args:defaults;

async function runSuite(name) {
  console.log('Testing',name);
  const code=await new Promise(done=>spawn(process.execPath,['tests/'+name+'.mjs'],{stdio:'inherit'}).once('exit',done));
  if(code!==0)process.exitCode=1;
}
server.listen(preview?8176:0,'127.0.0.1',async()=>{
  process.env.BASE_URL='http://127.0.0.1:'+server.address().port+'/knickknacks/';
  console.log(process.env.BASE_URL);
  if(preview)return;
  for (const name of suites) await runSuite(name);
  server.close();
  if(process.exitCode) return;
  if(measure) await (await import('./coverage.mjs')).mergeCoverage(suites);
});
