/* Local browser-only fixture. Run with Playwright installed:
 * CHROMIUM_PATH=/path/to/chromium node ai-company/tests/presets-browser.cjs
 * Optional QR_DECODER=/path/to/jsQR.js verifies both logo and plain PNG decode. */
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const {chromium}=require('playwright');
const root=process.env.AICO_TEST_ROOT||path.resolve(__dirname,'..');
const scripts=['vendor/qrcode.js','aico-core.js','demo-data.js','sound-manager.js','notifications.js','render-task-form.js','task-notifications.js','render-kanban-filters.js','filter-diff.js','excluded-categories.js','category-colors.js','color-themes.js','themes-io.js','blacklist-history.js','blacklist-presets.js','blacklist-linking.js','excluded-stats.js','stats-export.js','stats-snapshots.js','snapshots-export.js','preset-io.js','share-analytics.js','qr-share.js','preset-share.js','preset-default.js','shared-preset-save.js','render-telemetry.js','render-quality.js','render-dependency.js','render-agent-charts.js','render-filter-presets.js','render-kanban.js','kanban-excluded-panel.js','render-modals.js','init-kanban.js'];
const styles=['variables','components','modal','kanban','kanban-filters','filter-presets','task-form','notifications','preset-io','preset-share','share-analytics','qr-share','shared-preset-save','shared-preview','excluded-panel'];
const html='<html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">'+styles.map(s=>'<link rel="stylesheet" href="/css/'+s+'.css">').join('')+'<style>body{margin:0;background:#0D1117;color:#E6EDF3;font-family:sans-serif}*{box-sizing:border-box}#aico-orchestration{margin:8px}</style></head><body><main id="aico-orchestration"><div id="kanban-presets"></div><div id="kanban-filters"></div><div id="kanban-board"></div><div id="kanban-excluded-panel"></div></main>'+scripts.map(s=>'<script src="/js/'+s+'"></script>').join('')+'<script>InitKanban.init()</script></body></html>';
const server=http.createServer((req,res)=>{
 const url=new URL(req.url,'http://127.0.0.1');
 if(url.pathname==='/'){res.setHeader('content-type','text/html;charset=utf-8');res.end(html);return;}
 let file=path.resolve(root,'.'+url.pathname);
 if(!file.startsWith(root+path.sep)){res.writeHead(403);res.end();return;}
 if(url.pathname==='/assets/logo.png'&&!fs.existsSync(file))file=path.join(root,'icon-180.png');
 try{
   const ext=path.extname(file);res.setHeader('content-type',({' .js':'application/javascript','.js':'application/javascript','.css':'text/css','.png':'image/png'})[ext]||'text/plain');res.end(fs.readFileSync(file));
 }catch(_){res.writeHead(404);res.end();}
});
(async()=>{
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 const base='http://127.0.0.1:'+server.address().port+'/';
 let browser;
 try{
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});
  let checks=0,errors=[];function ok(v,msg){assert.ok(v,msg);checks++;}
  const context=await browser.newContext({viewport:{width:390,height:844},permissions:['clipboard-read','clipboard-write'],acceptDownloads:true});
  const page=await context.newPage();page.on('pageerror',e=>errors.push(e.message));
  await page.goto(base+'?tab=orchestration&ignore=private');await page.locator('.aico-kanban-card').first().waitFor();
  ok(await page.locator('.aico-kanban-card').count()===10,'demo card count');
  await page.locator('#kanban-filters [data-field="assignees"][data-value="muse"]').click();
  await page.locator('.aico-preset-save').click();
  const modal=page.locator('.aico-modal');
  await modal.locator('[data-name]').fill('공유 제외 검수');
  await modal.getByRole('button',{name:'✕ 제외',exact:true}).first().click();
  await modal.getByRole('textbox',{name:'T-005 제외 사유'}).fill('다음 일정으로 이동');
  await modal.getByRole('combobox',{name:'T-005 제외 분류'}).selectOption('schedule');
  await modal.locator('[data-save]').click();
  const saved=await page.evaluate(()=>PresetIO.loadPresets()[0]);
  ok(saved.name==='공유 제외 검수'&&saved.excluded.includes('T-005')&&saved.excluded_reasons['T-005']==='다음 일정으로 이동'&&saved.excluded_reason_categories['T-005']==='schedule','save preview edits & reasons');
  await page.locator('.aico-preset-chip button').first().click();
  ok(await page.evaluate(()=>PresetDefault.getDefaultId()===PresetIO.loadPresets()[0].id),'default star');
  await page.locator('#kanban-presets').getByRole('button',{name:'공유',exact:true}).click();
  const share=await modal.locator('textarea').inputValue();
  ok(share.includes('preset=')&&!share.includes('ignore='),'share privacy');
  await modal.locator('[data-copy]').click();await page.waitForFunction(()=>ShareAnalytics.loadHistory().length===1);
  ok((await page.evaluate(()=>navigator.clipboard.readText()))===share,'actual clipboard & analytics');
  await modal.locator('[data-qr]').click();await modal.locator('.aico-qr-preview svg').waitFor();
  for(const withLogo of [false,true]){
    if(withLogo){await modal.locator('[data-logo]').check();await modal.locator('.aico-qr-preview image').waitFor();}
    const [download]=await Promise.all([page.waitForEvent('download'),modal.locator('[data-png]').click()]);
    const buffer=fs.readFileSync(await download.path());
    ok(buffer.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])),'PNG signature '+withLogo);
    if(process.env.QR_DECODER){
      const qr=require(process.env.QR_DECODER),{PNG}=require('pngjs'),png=PNG.sync.read(buffer);
      const decoded=qr(new Uint8ClampedArray(png.data),png.width,png.height);
      ok(decoded?.data===share,'scannable PNG '+withLogo);
    }
  }
  const [svgDl]=await Promise.all([page.waitForEvent('download'),modal.locator('[data-svg]').click()]);
  const svg=fs.readFileSync(await svgDl.path(),'utf8');ok(svg.startsWith('<svg')&&svg.includes('data:image/png;base64,'),'embedded logo SVG download');
  ok(await page.evaluate(()=>document.documentElement.scrollWidth===innerWidth),'mobile viewport no overflow');
  await page.keyboard.press('Escape');
  const second=await browser.newContext({viewport:{width:390,height:844}}),received=await second.newPage();received.on('pageerror',e=>errors.push(e.message));
  await received.goto(share);await received.locator('#aico-shared-banner').waitFor();
  const receivedFilters=await received.evaluate(()=>RenderKanbanFilters.loadFilters());
  ok(receivedFilters.assignees.includes('muse')&&receivedFilters.excluded.includes('T-005')&&receivedFilters.excluded_reason_categories['T-005']==='schedule','cross-context filters');
  ok(!new URL(received.url()).searchParams.has('preset'),'query removed');
  await received.locator('#aico-shared-banner').getByRole('button',{name:'미리보기 후 저장'}).click();
  await received.locator('.aico-modal [data-save]').click();
  ok(await received.evaluate(()=>PresetIO.loadPresets().length===1&&!sessionStorage.getItem('aico_from_shared_url')),'share preview saved & dismissed');
  const [ioDl]=await Promise.all([page.waitForEvent('download'),page.locator('#kanban-presets').getByRole('button',{name:'내보내기',exact:true}).click()]);
  const ioText=fs.readFileSync(await ioDl.path(),'utf8');ok(JSON.parse(ioText).schema==='aico-presets','preset JSON file');
  await page.locator('#kanban-presets').getByRole('button',{name:'가져오기',exact:true}).click();
  await modal.locator('input[type=file]').setInputFiles({name:'presets.json',mimeType:'application/json',buffer:Buffer.from(ioText)});
  await modal.locator('select').selectOption('merge');
  await modal.locator('[data-apply]').click();
  ok(await page.evaluate(()=>PresetIO.loadPresets().length===2),'import UI merge');
  ok(errors.length===0,'no browser JS errors: '+errors.join('; '));
  console.log('PASS preset browser:',checks,'assertions');
 }finally{await browser?.close();await new Promise(resolve=>server.close(resolve));}
})().catch(e=>{console.error(e);process.exitCode=1});
