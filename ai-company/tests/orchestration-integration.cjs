/* Local static app, no live API, no real token, no private data. */
const assert=require('node:assert/strict'), {chromium}=require('playwright'),{spawn}=require('node:child_process'),path=require('node:path');
const root=path.resolve(__dirname,'../..'),url='http://127.0.0.1:8767/ai-company/';
const data={tasks:[{id:'REAL-1',title:'실측 연결 시험',assignee:'claude',status:'in_review',priority:'normal',dueAt:'2026-12-30T09:00:00+09:00',dependsOn:[]},{id:'REAL-2',title:'선행 업무',assignee:'dot',status:'waiting_human',dependsOn:['REAL-1']}]};
const b64=x=>Buffer.from(JSON.stringify(x)).toString('base64');
(async()=>{
 const server=spawn('python',['-m','http.server','8767','--bind','127.0.0.1'],{cwd:root,stdio:'ignore'});
 let browser;
 try{
 browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});
 let checks=0; const ok=(v,msg)=>{assert.ok(v,msg);checks++};
 async function context(viewport,connected=false){
  const ctx=await browser.newContext({viewport,serviceWorkers:'block',acceptDownloads:true,permissions:['clipboard-read','clipboard-write']});
  const errors=[],writes=[],responses=[];ctx.on('page',p=>p.on('pageerror',e=>errors.push(e.message)));
  await ctx.route('**/*',async r=>{const req=r.request(),u=new URL(req.url());
   if(u.hostname==='127.0.0.1'){if(u.pathname==='/visit.js')return r.fulfill({contentType:'application/javascript',body:''});return r.continue();}
   if(u.hostname!=='api.github.com')return r.fulfill({status:200,body:''});
   if(req.method()!=='GET'){writes.push(req.method()+' '+u.pathname);return r.fulfill({status:403,json:{message:'no write from QA'}});}
   const name=u.pathname.split('/').at(-1);
   if(name==='tasks.json')return r.fulfill({json:{path:'tasks.json',encoding:'base64',sha:'mock-tasks',content:b64(data)}});
   if(name==='telemetry.json'||name==='quality.json'){responses.push(name);return r.fulfill({status:404,json:{message:'no measured file'}});}
   if(u.pathname==='/user')return r.fulfill({json:{login:'mock-owner'}});
   if(u.pathname.endsWith('/issues'))return r.fulfill({json:[]});return r.fulfill({status:404,json:{message:'not found'}});
  });
  if(connected)await ctx.addInitScript(()=>{try{localStorage.setItem('aico40_token','fixture-only-not-a-real-token');}catch(_){};});
  const p=await ctx.newPage();p.on('dialog',d=>d.accept());
  return {ctx,p,errors,writes,responses};
 }
 const {ctx,p,errors,writes}=await context({width:390,height:844});
 await p.goto(url+'?tab=orchestration');await p.locator('#agent-grid .aico-agent-card').first().waitFor();
 ok(await p.locator('#agent-grid .aico-agent-card').count()===10,'demo agents');
 ok(await p.locator('#telemetry-kpi .aico-kpi-card').count()===3,'demo kpis');
 ok((await p.locator('#orch-source').innerText()).includes('데모'),'demo label');
 await p.screenshot({path:'/tmp/aico-v82-mobile-telemetry.png'});
 await p.locator('#agent-grid .aico-agent-card').first().click();ok(await p.locator('#agent-mini-charts svg').count()===2,'agent mini charts');await p.keyboard.press('Escape');
 for(const [panel,sel] of [['quality','#quality-table table'],['deps','#dep-graph svg'],['kanban','.aico-kanban-card'],['settings','#orch-backup-settings']]){
  await p.locator('[data-orch-panel="'+panel+'"]').click();await p.locator(sel).first().waitFor();ok(await p.locator(sel).first().isVisible(),panel);
  ok(await p.evaluate(()=>document.documentElement.scrollWidth===innerWidth),'no viewport overflow '+panel);
 }
 await p.locator('[data-orch-panel="kanban"]').click();
 ok(await p.locator('.aico-kanban-card').count()===10,'demo tasks');
 await p.locator('[data-move="T-004"]').selectOption('done');ok(await p.locator('[data-column="done"] [data-task-id="T-004"]').count()===1,'move persisted in UI');
 ok(await p.evaluate(()=>AicoCore.get('aico_kanban_overrides',{})['T-004']==='done'),'storage');
 await p.locator('[data-field="priorities"][data-value="high"]').click();
 await p.locator('.aico-preset-save').click();await p.locator('.aico-modal [data-name]').fill('통합 검수 프리셋');await p.locator('.aico-modal [data-save]').click();
 ok(await p.evaluate(()=>PresetIO.loadPresets().some(x=>x.name==='통합 검수 프리셋')),'preset save');
 await p.locator('#kanban-presets').getByRole('button',{name:'공유',exact:true}).click();
 const shared=await p.locator('.aico-modal textarea').inputValue();ok(shared.includes('preset='),'share link');
 await p.locator('.aico-modal [data-copy]').click();await p.waitForFunction(()=>ShareAnalytics.loadHistory().length===1);ok(true,'copy history');
 await p.locator('.aico-modal [data-qr]').click();await p.locator('.aico-modal').getByText(/QR/).first().waitFor();
 ok(await p.locator('.aico-modal svg,.aico-modal img,.aico-modal canvas').count()>0,'QR preview');
 await p.keyboard.press('Escape');
 const b=await ctx.newPage();await b.goto(shared);await b.locator('.aico-kanban-card').first().waitFor();ok(await b.evaluate(()=>RenderKanbanFilters.loadFilters().priorities.includes('high')&&!location.search.includes('preset=')),'shared URL apply');await b.close();
 await p.evaluate(()=>{const pr=PresetIO.loadPresets()[0], bl=BlacklistPresets.createBlacklist('검수 제외',['T-002']);BlacklistLinking.linkBlacklist(pr.id,bl.id||bl,true);BlacklistPresets.renameBlacklist(bl.id||bl,'검수 제외 변경');});
 ok(await p.evaluate(()=>BlacklistHistory.loadHistory().length===1),'blacklist rename history');
 ok(await p.evaluate(()=>PresetIO.loadPresets().some(x=>x.name.includes('검수 제외 변경'))),'linked name sync');
 await p.evaluate(()=>{ExcludedStats.openStatsModal();});
 ok((await p.locator('.aico-modal').innerText()).includes('카테고리'),'stats modal');
 await p.evaluate(()=>StatsSnapshots.openSnapshotsModal());await p.locator('.aico-modal [data-save]').click();
 ok(await p.evaluate(()=>StatsSnapshots.loadSnapshots().length>=1),'snapshot saved');
 const dl=p.waitForEvent('download');await p.locator('.aico-modal [data-csv]').click();ok((await dl).suggestedFilename().endsWith('.csv'),'snapshot CSV');
 await p.keyboard.press('Escape');
 await p.evaluate(()=>ColorThemes.applyTheme('theme-pastel'));ok(await p.evaluate(()=>ColorThemes.getActiveThemeId()==='theme-pastel'),'theme');
 await p.evaluate(()=>CategoryColors.setColor('permission','#123456'));ok(await p.evaluate(()=>CategoryColors.getColor('permission')==='#123456'),'color');
 const dlt=p.waitForEvent('download');await p.evaluate(()=>ThemesIO.exportJSON());ok((await dlt).suggestedFilename().endsWith('.json'),'theme JSON');
 await p.locator('[data-orch-panel="settings"]').click();
 await p.locator('[data-backup-local]').click();ok((await p.locator('.aico-modal').innerText()).includes('백업'),'backup preview');
 await p.keyboard.press('Escape');
 await p.locator('[data-backup-gist]').click();ok((await p.locator('.aico-modal').innerText()).includes('Gist'),'Gist configuration UI');await p.keyboard.press('Escape');
 ok(await p.evaluate(()=>AicoCore.usage()<AicoCore.limit),'storage budget');
 for(const tab of ['chat','artifacts','work','members','settings','orchestration']){await p.locator('[data-tab="'+tab+'"]').click();ok(await p.locator('.view.active').count()===1,'navigation '+tab);}
 ok(!errors.length,'demo errors '+errors.join('|'));ok(!writes.length,'demo no writes');await ctx.close();
 const real=await context({width:1440,height:900},true);await real.p.goto(url+'?tab=orchestration');await real.p.waitForFunction(()=>AicoCore.getData().tasksAvailable===true);
 ok(await real.p.evaluate(()=>AicoCore.getData().tasks.length===2&&AicoCore.getData().tasks[0].assignee==='claude_code'&&AicoCore.getData().tasks[1].assignee==='dot_chatgpt'),'real normalized tasks');
 ok((await real.p.locator('#orch-source').innerText()).includes('연결'),'connected label');
 ok((await real.p.locator('#telemetry-kpi').innerText()).includes('—'),'measurement missing');
 ok(!(await real.p.locator('#agent-grid').innerText()).includes('$1.65'),'no demo cost');
 await real.p.locator('[data-orch-panel="kanban"]').click();
 ok(await real.p.locator('.aico-kanban-card').count()===2,'only real tasks');
 await real.p.locator('[data-move="REAL-1"]').selectOption('done');
 ok(await real.p.evaluate(()=>AicoCore.getData().tasks[0].status==='in_progress'&&AicoCore.tasks().find(x=>x.id==='REAL-1').status==='done'),'real original unchanged');
 ok(real.responses.includes('telemetry.json')&&real.responses.includes('quality.json'),'read-only metrics fetch');
 ok(!real.writes.length,'no GitHub writes');ok(!real.errors.length,'connected errors '+real.errors.join('|'));
 await real.p.locator('[data-orch-panel="telemetry"]').click();await real.p.screenshot({path:'/tmp/aico-v82-desktop-connected.png'});
 await real.ctx.close();
 console.log('PASS integration '+checks+' checks (390×844 demo, 1440×900 connected fixture; external APIs mocked).');
 }finally{await browser?.close();server.kill();}
})().catch(e=>{console.error(e);process.exitCode=1});
