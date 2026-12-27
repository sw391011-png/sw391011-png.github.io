'use strict';
const {chromium}=require('playwright');
const path=require('node:path'),assert=require('node:assert/strict'),fs=require('node:fs');
const appRoot = process.env.BRAIN_APP_ROOT || path.resolve(__dirname,'..');
const modulePath=path.join(appRoot,'js/brain-analysis.js'), stylePath=path.join(appRoot,'css/brain-analysis.css');
const vm=require('node:vm');
const dataPath=path.join(appRoot,'analysis-i18n.json');
const translations=fs.existsSync(dataPath)?require(dataPath):(()=>{const context={window:{}};vm.runInNewContext(fs.readFileSync(path.join(appRoot,'i18n.js'),'utf8'),context);return context.window.BRAIN_I18N;})();
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||(fs.existsSync('/tmp/chromium')?'/tmp/chromium':undefined),headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});
 try{
 const page=await browser.newPage({viewport:{width:320,height:860}}); const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.setContent('<!doctype html><html lang="ko"><head></head><body style="margin:0;padding:12px"><section id="analysis-container"></section></body></html>');
 await page.addStyleTag({content:'*{box-sizing:border-box}html{--text:#fff;--text-2:#c4cfdd;--surface:#182333;--surface-2:#1b2c40;--line:#505f72;--line-strong:#6c7a8a;--mint:#6fe7c1;--coral:#f2795f}body{background:#070d18;font:14px system-ui}p,h3,h4{margin:0}'});
 await page.addStyleTag({path:stylePath});
 await page.addScriptTag({path:modulePath});
 await page.evaluate(({translations})=>{ window.BRAIN_I18N=translations;window.__analysisData={};window.BrainStore={loadHistory:()=>({records:window.__analysisData})};window.trans=(key,vars)=>{let p=BRAIN_I18N[document.documentElement.lang];let s=p[key]||key;return vars?s.replace(/\{(\w+)\}/g,(m,k)=>vars[k]??m):s};BrainAnalysis.mount(document.querySelector('#analysis-container'),{t:window.trans}); },{translations});
 assert.ok((await page.locator('.analysis-empty').innerText()).includes('5일 이상'));
 assert.equal(await page.locator('progress').getAttribute('aria-valuetext'),'5일 중 0일');
 await page.evaluate(()=>{
  const days=Array.from({length:5},(_,i)=>{const dt=new Date();dt.setDate(dt.getDate()-i);dt.setHours([8,12,18,22,8][i],0,0,0);const d=dt.getFullYear()+'-'+String(dt.getMonth()+1).padStart(2,'0')+'-'+String(dt.getDate()).padStart(2,'0');return [d,{date:d,ts:dt.getTime(),score:[100,80,70,50,40][i],tags:[['coffee','sleep','<img src=x onerror=alert(1)>'],['coffee','sleep','<img src=x onerror=alert(1)>'],['coffee','sleep','<img src=x onerror=alert(1)>'],['sleep'],['sleep']][i],timeSlot:['morning','afternoon','evening','night',null][i],timeUnknown:i===4}];});window.__analysisData=Object.fromEntries(days);document.dispatchEvent(new CustomEvent('brain:history-changed'));
 });
 assert.equal(await page.locator('.analysis-empty').count(),0); assert.equal(await page.locator('.analysis-grid .analysis-card').count(),3);
 assert.equal(await page.locator('.analysis-table tbody tr').count(),3);
 assert.equal(await page.locator('.analysis-bars li').count(),4);
 assert.ok((await page.locator('.analysis-card__baseline').innerText()).includes('68'));
 assert.ok((await page.locator('.analysis-delta--up').first().innerText()).startsWith('+'));
 assert.ok((await page.locator('.analysis-delta--up').count())>0);
 assert.equal(await page.locator('#analysis-container img').count(),0,'tag markup must never be interpreted');
 assert.equal(await page.locator('.analysis-table-wrap').getAttribute('tabindex'),'0');
 assert.ok(await page.locator('.analysis-table-wrap').evaluate(e=>e.scrollWidth>e.clientWidth),'scrollable table itself');
 assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=320),'320px page does not overflow');
 await page.locator('.analysis-table-wrap').focus(); assert.ok(await page.locator('.analysis-table-wrap').evaluate(e=>e===document.activeElement));
 await page.evaluate(()=>{document.documentElement.lang='en';BrainAnalysis.render(document.querySelector('#analysis-container'),{t:trans})});
 assert.equal(await page.locator('.analysis-title').innerText(),'Condition analysis'); assert.equal(await page.locator('.analysis-card__title').first().innerText(),'Scores by tag');
 await page.evaluate(()=>{document.documentElement.lang='ja';BrainAnalysis.mount(document.querySelector('#analysis-container'),{t:trans});window.__analysisData={};document.dispatchEvent(new CustomEvent('brain:history-changed'));});
 assert.ok((await page.locator('.analysis-empty').innerText()).includes('5日以上'));
 assert.equal(await page.locator('.analysis-empty').count(),1,'mount idempotent');
 assert.equal(errors.length,0,errors.join(';'));
 console.log('analysis browser PASS: 320px, localized KO/EN/JA, table keyboard/scroll, reactive history event, safe tag markup, no page error');
 }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1;});
