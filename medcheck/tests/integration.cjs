const assert=require('node:assert/strict');
const path=require('node:path');
const {chromium}=require(process.env.PLAYWRIGHT_PATH||'/opt/codex/runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const http=require('node:http'),fs=require('node:fs');
const dir=path.resolve(__dirname,'../..');
const server=http.createServer((req,res)=>{
  let f=path.join(dir,new URL(req.url,'http://localhost').pathname);if(f.endsWith('/'))f+='index.html';
  if(!f.startsWith(dir+path.sep)||!fs.existsSync(f)||!fs.statSync(f).isFile()){res.writeHead(404);res.end();return;}
  res.setHeader('Content-Type',({'.html':'text/html; charset=utf-8','.js':'application/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.json':'application/json','.png':'image/png'})[path.extname(f)]||'application/octet-stream');res.end(fs.readFileSync(f));
});
(async()=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+server.address().port;
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/tmp/chromium',headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});
 let checks=0;const check=(val,msg)=>{assert.ok(val,msg);checks++;};
 try{
  const context=await browser.newContext({viewport:{width:320,height:844},locale:'ko-KR',timezoneId:'Asia/Seoul',acceptDownloads:true,serviceWorkers:'block'});
  await context.route('**/*',r=>r.request().url().startsWith(base)&&!r.request().url().includes('/visit.js')&&!r.request().url().includes('/bench-ux.js')?r.continue():r.abort());
  const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.addInitScript(()=>{
    if(localStorage.getItem('qa_initialized'))return;
    const day=(n)=>{const d=new Date();d.setDate(d.getDate()+n);return d.getFullYear()+'-'+(d.getMonth()+1)+'-'+d.getDate();};
    localStorage.setItem('qa_initialized','1');
    localStorage.setItem('medcheck_profiles',JSON.stringify({active:'me',list:{
      me:{name:'테스트 나',sel:{},custom:[],times:{morning:'08:30'},done:{},history:{[day(-1)]:{total:2,done:2},[day(-2)]:{total:3,done:1},[day(-95)]:{total:1,done:1}},refill:{},fired:{}},
      other:{name:'테스트 가족',sel:{},custom:[],times:{},done:{},history:{[day(-1)]:{total:1,done:1}},refill:{},fired:{}}
    }}));
  });
  await page.goto(base+'/medcheck/?lang=ko');await page.waitForFunction(()=>window.MedcheckAdherence&&document.querySelector('#a11y-settings button'));
  check(await page.locator('#results').isHidden(),'initial empty selection');check(await page.evaluate(()=>MedcheckMigrate.loadDoses().length===5),'legacy migration active profile only');check(await page.evaluate(()=>!!localStorage.getItem('medcheck_doses_backup')),'old raw backup created');
  check(await page.locator('#adherence-heatmap .mh-cell').count()===7,'initial 7 days');
  await page.locator('[data-adherence-days="30"]').click();check(await page.locator('#adherence-heatmap .mh-cell').count()===30,'30 days');
  const ids=['multi','vd']; // synthetic test inputs only
  for(const id of ids)await page.locator('#chips [data-id="'+id+'"]').click();
  check(await page.locator('#results').isVisible(),'result panel visible');check(await page.locator('#totalBody').innerText()!=='','UL section rendered');check(await page.locator('#countRow .dup').count()>0,'duplicate warning');check(await page.locator('#warnList .wsrc a').count()>0,'warning source links');
  await page.locator('#doseList .dose-row').last().locator('input').first().fill('20');await page.locator('#doseList .dose-row').last().locator('input').first().dispatchEvent('change');check(await page.locator('#countRow .over').count()>0&&await page.locator('#totalBody tr.over').count()>0,'UL warning in synthetic input');check(await page.locator('#timeline .trow').count()===5,'schedule');
  check(await page.locator('#refillList').innerText()!=='','refill');await page.locator('#refillList .refill-in').first().fill('3');await page.locator('#refillList .refill-in').first().dispatchEvent('change');check(await page.locator('#refillList .refill-row.soon').count()>0,'refill date recalculated');check(await page.locator('#sumPreview').innerText()!=='','pharmacist summary');
  check(await page.locator('#checks .chk').count()>0,'original checklist');
  const before=await page.evaluate(()=>MedcheckMigrate.loadDoses().filter(x=>x.status==='taken'||x.status==='late').length);
  await page.locator('#checks .box').first().click();
  check(await page.evaluate(b=>MedcheckMigrate.loadDoses().filter(x=>x.status==='taken'||x.status==='late').length>b,before),'actual check creates timed rows');
  check(await page.locator('#checks .box').first().getAttribute('aria-pressed')==='true','aria check');
  await page.locator('#checks .box').first().click();check(await page.evaluate(b=>MedcheckMigrate.loadDoses().filter(x=>x.status==='taken'||x.status==='late').length===b,before),'undo ledger');
  await page.locator('#checks .box').first().click();
  await page.locator('#adherence-heatmap .mh-cell.is-today').click();check(await page.locator('#medcheck-day-detail[open]').isVisible(),'day detail opens');await page.keyboard.press('Escape');check(await page.locator('#medcheck-day-detail[open]').count()===0,'detail closes ESC');
  await page.locator('#famSelect').selectOption('other');check(await page.evaluate(()=>MedcheckMigrate.loadDoses().length===1),'family isolated');check(await page.locator('#results').isHidden(),'other no meds');
  await page.locator('#famSelect').selectOption('me');check(await page.locator('#results').isVisible(),'original profile medications retained');check(await page.locator('#checks .box').first().getAttribute('aria-pressed')==='true','check retained after switch');
  await page.locator('#a11y-settings [data-a11y-field="fontsize"][data-a11y-value="xlarge"]').click();check(await page.evaluate(()=>getComputedStyle(document.documentElement).fontSize==='24px'),'24px');
  await page.locator('#a11y-settings [data-a11y-field="theme"][data-a11y-value="high-contrast"]').click();check(await page.evaluate(()=>document.documentElement.dataset.theme==='high-contrast'),'high contrast');
  await page.locator('#a11y-settings [data-a11y-field="simple"][data-a11y-value="true"]').click();check(await page.locator('#adherence-panel').isHidden(),'simple hides optional stats');check(await page.locator('#checkCard').isVisible()&&await page.locator('#totalCard').isVisible()&&await page.locator('#checks').isVisible(),'simple preserves safety/UL and check');
  check(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'320 no horizontal scroll xlarge HC simple');
  await page.locator('#a11y-settings [data-a11y-field="simple"][data-a11y-value="false"]').click();check(await page.locator('#adherence-panel').isVisible(),'return full');
  await page.locator('#langSelect').selectOption('en');check(await page.locator('#adh-title').innerText()==='Medication check history','English labels');check((await page.locator('.adh-disclaimer').innerText()).includes('pharmacist or doctor'),'English disclaimer');
  await page.reload();check(await page.evaluate(()=>getComputedStyle(document.documentElement).fontSize==='24px'&&document.documentElement.dataset.theme==='high-contrast'),'persist mode');
  check(await page.locator('#checks .box').first().getAttribute('aria-pressed')==='true','check persisted reload');
  await page.locator('#a11y-settings [data-a11y-field="fontsize"][data-a11y-value="normal"]').click();await page.locator('#a11y-settings [data-a11y-field="theme"][data-a11y-value="default"]').click();
  await page.locator('#langSelect').selectOption('ko');
  await page.locator('#calFold summary').click();const downloadPromise=page.waitForEvent('download');await page.locator('#icsBtn').click();const ics=await downloadPromise;check(ics.suggestedFilename()==='medcheck-alarms.ics','ICS download works');const txt=fs.readFileSync(await ics.path(),'utf8');check(txt.includes('BEGIN:VCALENDAR')&&txt.includes('RRULE:FREQ=DAILY'),'ICS original recurrence');
  await page.evaluate(()=>{window.print=()=>{window.__printed=true;}});await page.locator('#printBtn').click();await page.waitForFunction(()=>window.__printed);check(true,'print function called');
  await page.locator('#pasteFold summary').click();await page.locator('#pasteBox').fill('마그네슘');await page.locator('#pasteBtn').click();check(await page.locator('#chips [data-id=magnesium]').getAttribute('aria-pressed')==='true','label paste selection');
  await page.locator('#adherence-panel').scrollIntoViewIfNeeded();await page.screenshot({path:'/tmp/medcheck-dashboard.png',fullPage:false});
  check(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'320 no horizontal scroll normal');
  check(errors.length===0,'page errors '+JSON.stringify(errors));
  await page.setViewportSize({width:1440,height:950});check(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'desktop 1440 no overflow');
  console.log('PASS '+checks+' integrated assertions, actual app entry point, 320px and desktop, errors='+JSON.stringify(errors));
 } finally {await browser.close();server.close();}
})().catch(e=>{console.error(e);server.close();process.exitCode=1;});
