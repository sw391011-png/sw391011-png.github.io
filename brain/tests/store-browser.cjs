'use strict';
const {chromium} = require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const http=require('node:http');
const root=path.resolve(process.env.BRAIN_TEST_ROOT || path.join(__dirname,'..'));
const mime={'.html':'text/html','.js':'application/javascript','.css':'text/css','.png':'image/png','.json':'application/json'};
const server=http.createServer((req,res)=>{
 const u=new URL(req.url,'http://localhost');
 const file=u.pathname==='/'?'index.html':u.pathname.slice(1);
 if(file==='visit.js'){res.writeHead(200,{'Content-Type':'application/javascript'});res.end('');return;}
 const p=path.resolve(root,file);
 if(!p.startsWith(root+path.sep)||!fs.existsSync(p)||!fs.statSync(p).isFile()){res.writeHead(404);res.end();return;}
 res.writeHead(200,{'Content-Type':mime[path.extname(p)]||'application/octet-stream'});fs.createReadStream(p).pipe(res);
});
(async()=>{
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 const origin='http://127.0.0.1:'+server.address().port;
 let browser;
 try{
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});
  const c=await browser.newContext({viewport:{width:360,height:800},timezoneId:'Asia/Seoul',acceptDownloads:true});
  await c.route('**/*',r=>r.request().url().startsWith(origin+'/')?r.continue():r.fulfill({status:200,body:''}));
  await c.addInitScript(()=>{
   if(sessionStorage.getItem('store-test-seeded'))return;
   sessionStorage.setItem('store-test-seeded','1');
   const date=(n,h)=>{const d=new Date();d.setDate(d.getDate()+n);d.setHours(h,0,0,0);return d;};
   const key=d=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
   const row=(n,h,score,extra={})=>({ts:date(n,h).getTime(),date:key(date(n,h)),score,mode:'quick',r:77,w:82,s:74,t:null,p:null,rt:300,ver:3,dev:'m',tags:['Sleep','coffee'],...extra});
   localStorage.setItem('brain_state_v1', JSON.stringify({v:1,runs:[row(-1,10,80),row(0,9,66),row(0,11,99,{mode:'full',t:80,p:90,go:85,extras:['go']})]}));
  });
  const p=await c.newPage(), errors=[];p.on('pageerror',e=>errors.push(e.message));p.on('dialog',d=>d.accept());
  await p.goto(origin+'/?lang=ko');await p.waitForFunction(()=>window.__brainDebug?.state().runs===3);
  const migrated=await p.evaluate(()=>({h:BrainStore.loadHistory(),backup:localStorage.getItem('brain_history_backup'),legacy:localStorage.getItem('brain_state_v1')}));
  assert.equal(migrated.h.meta.totalCount,2);assert.equal(migrated.h.meta.totalRuns,3);assert.equal(migrated.legacy,null);assert.ok(JSON.parse(migrated.backup).legacy);
  assert.equal(await p.locator('#heroScore').textContent(),'66');assert.equal(await p.locator('#recTodayScore').textContent(),'66');
  const downloadPromise=p.waitForEvent('download');await p.locator('#btnExportJson').click();const dl=await downloadPromise;
  const exported=JSON.parse(fs.readFileSync(await dl.path(),'utf8'));assert.equal(exported.runs.length,3);assert.equal(exported.runs.at(-1).score,99);assert.equal(exported.runs.at(-1).p,90);assert.equal(exported.runs.at(-1).go,85);
  const csvPromise=p.waitForEvent('download');await p.locator('#btnCsv').click();const csv=await csvPromise;
  assert.match(fs.readFileSync(await csv.path(),'utf8'),/full,99,/);
  const imported=await p.evaluate(()=>{const d=new Date();d.setDate(d.getDate()-2);d.setHours(18,0,0,0);const date=BrainMigrate.dateKey(d.getTime());return {version:1,records:{[date]:{ts:d.getTime(),score:74,metrics:{reaction:90,focus:72,memory:81},tags:[' 운동! ']}}};});
  await p.locator('#importFile').setInputFiles({name:'brain-test.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(imported))});
  await p.waitForFunction(()=>window.__brainDebug?.state().runs===4);
  assert.equal(await p.locator('#heroScore').textContent(),'66');
  assert.equal(await p.evaluate(()=>BrainStore.loadHistory().meta.totalCount),3);
  // Explicit delete must remove the migrated raw backup and old source. The
  // browser reload cannot resurrect it and there must be no JS error.
  await p.locator('#btnReset').click();
  await p.waitForFunction(()=>window.__brainDebug?.state().runs===0);
  assert.equal(await p.locator('#heroScore').textContent(),'--');
  assert.equal(await p.evaluate(()=>localStorage.getItem('brain_history_backup')),null);
  assert.equal(await p.evaluate(()=>localStorage.getItem('brain_state_v1')),null);
  await p.reload();await p.waitForFunction(()=>window.__brainDebug?.state().runs===0);
  assert.equal(await p.evaluate(()=>BrainStore.loadHistory().meta.totalCount),0);
  assert.deepEqual(errors,[]);
  console.log('PASS mobile actual legacy migration, first score shown, v3/CSV export, canonical import, reset/no resurrection across reload; no JS page errors');
 } finally {if(browser)await browser.close();server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;server.close();});
