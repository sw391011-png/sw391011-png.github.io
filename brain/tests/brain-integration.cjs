/* Browser integration against local static checkout. All external calls mocked;
   game actions/timing are synthetic QA only, never submitted to a real leaderboard. */
const assert=require('node:assert/strict'), {chromium}=require('playwright'), {spawn}=require('node:child_process'), path=require('node:path'),fs=require('node:fs');
const root=path.resolve(__dirname,'../..'),base='http://127.0.0.1:8770/brain/';
(async()=>{
 const server=spawn('python',['-m','http.server','8770','--bind','127.0.0.1'],{cwd:root,stdio:'ignore'});let browser;
 try {
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});
  let count=0;const ok=(v,msg)=>{assert.ok(v,msg);count++;};
  async function setup(viewport,seed){
   const ctx=await browser.newContext({viewport,locale:'ko-KR',timezoneId:'Asia/Seoul',colorScheme:'dark',acceptDownloads:true,serviceWorkers:'block',permissions:['clipboard-read','clipboard-write']});const errors=[],external=[];
   await ctx.route('**/*',async route=>{const u=new URL(route.request().url());if(u.hostname==='127.0.0.1'&&u.pathname!='/visit.js')return route.continue();external.push({url:u.hostname,method:route.request().method()});return route.fulfill({status:200,contentType:'application/javascript',body:''});});
   const p=await ctx.newPage();p.on('pageerror',e=>errors.push(e.message));p.on('dialog',d=>d.accept());
   if(seed)await p.addInitScript(()=>{try{if(sessionStorage.getItem('qa-seeded'))return;sessionStorage.setItem('qa-seeded','1');const rows=[];const key=d=>[d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');
      for(let i=7;i>=1;i--){let d=new Date();d.setDate(d.getDate()-i);d.setHours(i%2?8:14,5,0,0);rows.push({ts:d.getTime(),date:key(d),ver:3,mode:i%2?'full':'quick',score:70+i,r:75+i,w:80,s:66+i,t:i%2?88:null,p:i%2?91:null,rt:310,d4:4,d5:4,acc:87,srt:500,correct:7,total:8,dev:'m',q:'ok',tags:i>=3?['Sleep','coffee']:['coffee']});}
      let same={...rows[0],ts:rows[0].ts+3600000,score:99};let old=new Date();old.setDate(old.getDate()-100);rows.push(same,{ts:old.getTime(),date:key(old),score:30,r:30});localStorage.setItem('brain_state_v1',JSON.stringify({v:1,runs:rows}));localStorage.setItem('brain_prefs',JSON.stringify({cb:false,big:false,left:true,sound:false}));}catch(_){}});return {ctx,p,errors,external};
  }
 const a=await setup({width:320,height:800},true),p=a.p;
 await p.goto(base+'?lang=ko');await p.locator('#heatmap-container .ht-cell').first().waitFor();
 let h=await p.evaluate(()=>BrainStore.loadHistory());
 ok(h.version===1&&h.meta.totalCount===7&&h.meta.totalRuns===8,'migrate 7 dates + retest and prune');
 ok(await p.evaluate(()=>!!localStorage.getItem('brain_history_backup')),'raw migration backup');
 const first=Object.keys(h.records).sort()[0];ok(h.records[first].score===77&&h.records[first].attempts[0].score===99,'first daily rep preserved');
 ok(await p.locator('#heatmap-container .ht-cell').count()===91,'13×7 grid');
 ok((await p.locator('#heatmap-streak').innerText()).includes('7'),'grace streak');
 ok(await p.locator('#analysis-container table').count()>=1,'analysis populated');
 await p.locator('#heatmap-container .ht-cell[data-key="'+first+'"]').click();ok(await p.locator('#brain-day-detail').evaluate(e=>e.open),'date modal');
 ok((await p.locator('#brain-day-detail-body').innerText()).includes('77'),'date details');await p.keyboard.press('Escape');ok(!await p.locator('#brain-day-detail').evaluate(e=>e.open),'escape modal');
 await p.locator('#settings summary').click();await p.locator('[data-theme-pref="light"]').click();
 ok(await p.evaluate(()=>document.documentElement.dataset.theme==='light'&&localStorage.getItem('brain_theme')!==null),'light persistence');
 await p.locator('[data-theme-pref="high-contrast"]').click();ok(await p.evaluate(()=>document.documentElement.dataset.theme==='high-contrast'),'high contrast');
 await p.locator('#prefCb').check();ok(await p.locator('.brain-heatmap.is-colorblind .ht-cell__symbol').count()>0,'colorblind symbols');
 await p.locator('#prefBig').check();ok(await p.evaluate(()=>document.body.classList.contains('big-text')&&document.body.classList.contains('lefthand')),'existing accessibility');
 for(const lang of ['en','ja','ko']){await p.locator('.lang-switch [data-lang="'+lang+'"]').first().click();
  ok(await p.evaluate(()=>__brainMissingKeys().length===0),'i18n keys '+lang);
  ok(await p.locator('#heatmap-container .ht-cell').count()===91,'localized heatmap '+lang);
  ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'320 overflow '+lang);
  ok(await p.evaluate(()=>{const a=document.querySelector('.brand').getBoundingClientRect(),b=document.querySelector('.lang-switch').getBoundingClientRect(),c=document.querySelector('#topStreak').getBoundingClientRect();return a.right<=b.left+1&&c.top>=Math.min(a.bottom,b.bottom)-1;}),'320 header controls nonoverlap '+lang);}
 await p.reload();await p.locator('#heatmap-container .ht-cell').first().waitFor();ok(await p.evaluate(()=>document.documentElement.dataset.theme==='high-contrast'),'theme reload');
 // Demonstrate event refresh without changing legacy game source: add a synthetic local QA record.
 await p.evaluate(()=>{const d=new Date();d.setHours(9,0,0,0);BrainStore.upsertToday({ts:d.getTime(),score:81,mode:'quick',metrics:{reaction:80,memory:82,focus:81},tags:['sleep','coffee']});});
 ok(await p.locator('.ht-cell.is-today.ht-cell--filled').count()===1,'event refresh');ok((await p.locator('#heatmap-streak').innerText()).includes('8'),'streak update');
 const dl=p.waitForEvent('download');await p.locator('#btnExportJson').click();const file=await dl;ok(file.suggestedFilename().endsWith('.json'),'legacy backup download');
 const exported=JSON.parse(fs.readFileSync(await file.path(),'utf8'));ok(!!BrainExportHasRuns(exported),'backup full attempts');
 function BrainExportHasRuns(d){return Array.isArray(d.runs)&&d.runs.length===9||d.version===1&&d.meta?.totalRuns===9;}
 await p.locator('#btnReset').click();ok(await p.evaluate(()=>BrainStore.loadHistory().meta.totalCount===0&&!localStorage.getItem('brain_history_backup')&&!localStorage.getItem('brain_state_v1')),'clear both history and backup');
 ok(await p.locator('#btnImportJson').isVisible(),'new device can restore');ok((await p.locator('#analysis-container').innerText()).length>0,'under-five-day guidance');
 await p.locator('#importFile').setInputFiles({name:'backup.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(exported))});
 await p.waitForFunction(()=>BrainStore.loadHistory().meta.totalRuns===9);ok(true,'restore all runs');
 if(process.env.BRAIN_QA_SCREENSHOT){await p.locator('#analysis-container').scrollIntoViewIfNeeded();await p.screenshot({path:'/tmp/brain-qa-analysis.png'});}
 ok(!a.errors.length,'no seeded browser errors: '+a.errors.join('|'));await a.ctx.close();
 // Real quick/full game transition and render with a test-only virtual clock and DOM input.
 const gameWidth=Number(process.env.BRAIN_GAME_WIDTH)||390;const b=await setup({width:gameWidth,height:844},false),q=b.p;
 await q.clock.install({time:new Date()});await q.goto(base+'?lang=ko');const mode=process.env.BRAIN_TEST_MODE==='quick'?'quick':'full';await q.locator(mode==='full'?'#btnFull':'#btnQuick').click();
 const seen=new Set();
 for(let i=0;i<1000;i++){
  if(await q.evaluate(()=>__brainDebug.state().view==='result'))break;
  const game=await q.evaluate(()=>{
   const s=document.querySelector('#stage');const go=s.querySelector('#stageGo');if(go){if(!go.dataset.qa){go.dataset.qa='1';go.click()}return 'intro';}
   const pad=s.querySelector('#pad');if(pad){if(pad.classList.contains('wait'))delete pad.dataset.qa;if(pad.classList.contains('go')&&!pad.dataset.qa){pad.dataset.qa='1';window.dispatchEvent(new KeyboardEvent('keydown',{key:' ',code:'Space'}));}return 'rt';}
   const row=s.querySelector('#digitRow');if(row){const shown=[...row.querySelectorAll('.digit.show')].map(x=>x.textContent).join('');if(shown)row.dataset.qaDigits=shown;
     const keypad=s.querySelector('#keypad');if(keypad&&!keypad.hidden&&!row.dataset.qaDone){row.dataset.qaDone='1';for(const d of [...(row.dataset.qaDigits||'12345')].reverse()){[...keypad.querySelectorAll('.key')].find(x=>x.textContent===d)?.click();}keypad.querySelector('.key.ok')?.click();}return 'wm';}
   const word=s.querySelector('#stWord');if(word){if(!word.dataset.qa){word.dataset.qa='1';const ink=['red','blue','green','yellow'].find(c=>word.classList.contains('ink-'+c));const map={red:'빨강',blue:'파랑',green:'초록',yellow:'노랑'};s.querySelector('.choice[data-a="'+(map[ink]===word.querySelector('.ink-text').textContent?1:0)+'"]')?.click();}return 'st';}
   const ts=s.querySelector('#tsPad');if(ts){if(!ts.classList.contains('run')&&!ts.classList.contains('done')&&!ts.dataset.qaStart){ts.dataset.qaTarget=String(Number(ts.querySelector('.pad-big').textContent.match(/\d+/)?.[0])||5);ts.dataset.qaStart=String(performance.now());ts.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true,cancelable:true}));}
    else if(ts.classList.contains('run')&&performance.now()-Number(ts.dataset.qaStart)>=Number(ts.dataset.qaTarget)*1000){ts.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true,cancelable:true}));}return 'ts';}
   const grid=s.querySelector('#corsiGrid');if(grid){let seq=JSON.parse(grid.dataset.qaSeq||'[]');const lit=grid.querySelector('.corsi-tile.lit');if(lit){if(grid.dataset.qaLast!==lit.dataset.i){seq.push(lit.dataset.i);grid.dataset.qaLast=lit.dataset.i;grid.dataset.qaSeq=JSON.stringify(seq);}}else delete grid.dataset.qaLast;
    if(grid.querySelector('.corsi-tile:not(:disabled)')&&!grid.dataset.qaDone){grid.dataset.qaDone='1';let len=s.querySelectorAll('#cpDots i').length;while(seq.length<len)seq.push('0');seq.slice(0,len).forEach(id=>grid.querySelector('[data-i="'+id+'"]')?.click());}return 'cp';}
   return 'transition';
  });seen.add(game);await q.clock.runFor(150);
 }
 ok(await q.evaluate(()=>__brainDebug.state().view==='result'),mode+' game flow reached result');
 for(const g of (mode==='full'?['rt','wm','st','ts','cp']:['rt','wm','st']))ok(seen.has(g),'played '+g);
 await q.clock.runFor(1600);
 ok(await q.locator('#radar-container svg[role="img"]').count()===1,'new radar result');
 const rec=await q.evaluate(()=>__brainDebug.state().result);ok(rec.mode===mode&&(mode==='full'?['r','w','s','t','p']:['r','w','s']).every(k=>typeof rec[k]==='number')&&(mode==='full'||rec.t==null&&rec.p==null),'game metrics intact');
 ok(await q.evaluate(()=>BrainStore.loadHistory().meta.totalRuns===1),'result saved');
 ok(await q.locator('#btnSaveCard').isVisible()&&await q.locator('#btnChallenge').isVisible(),'result card and challenge controls preserved');
 // Existing PNG output (test download, not public share).
 const png=q.waitForEvent('download');await q.locator('#btnSaveCard').click();await q.clock.runFor(1000);const resultCard=await png;
 ok(resultCard.suggestedFilename().endsWith('.png'),'result PNG generated');
 ok(await q.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),gameWidth+' result no overflow');
 if(process.env.BRAIN_QA_SCREENSHOT){await q.locator('#radar-container').scrollIntoViewIfNeeded();await q.screenshot({path:'/tmp/brain-qa-result.png'});}
 ok(!b.errors.length,'no game browser errors: '+b.errors.join('|'));await b.ctx.close();
 console.log('PASS brain integration: '+count+' assertions; 320px records/themes KO/EN/JA; '+mode+' synthetic UI flow, '+gameWidth+'px result; live APIs mocked.');
 } finally {await browser?.close();server.kill();}
})().catch(e=>{console.error(e);process.exitCode=1});
