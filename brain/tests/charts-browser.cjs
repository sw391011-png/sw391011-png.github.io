const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {chromium}=require('playwright');
const root=path.resolve(__dirname,'..');
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/tmp/chromium',headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});
  try{
    const ctx=await browser.newContext({viewport:{width:320,height:715},deviceScaleFactor:1});
    const page=await ctx.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
    await page.setContent('<!doctype html><html lang="en"><head><meta name="viewport" content="width=device-width, initial-scale=1"></head><body><main style="max-width:100%;padding:12px"><div id="r"></div><div id="h"></div><button id="after">After</button></main></body></html>');
    await page.addStyleTag({content:'*{box-sizing:border-box}body{margin:0;color:#eaf1f9;background:#070d18;font-family:system-ui,sans-serif}#r,#h{border:1px solid #354963;padding:12px;width:100%;max-width:100%;border-radius:12px}button{font:inherit}'});
    await page.addStyleTag({path:path.join(root,'css/brain-charts.css')});
    await page.addScriptTag({path:path.join(root,'js/brain-radar.js')});
    await page.addScriptTag({path:path.join(root,'js/brain-heatmap.js')});
    const dictPath=path.join(root,'charts-i18n.json');
    if(fs.existsSync(dictPath))await page.evaluate(d=>{window.chartT=(k,v={})=>(d.en[k]||k).replace(/\{(\w+)\}/g,(m,x)=>v[x]??m)},JSON.parse(fs.readFileSync(dictPath,'utf8')));
    else await page.evaluate(()=>{window.chartT=k=>k;});
    const fixture={records:{'2026-12-23':{score:77,grade:'clear',metrics:{reaction:82,memory:91,focus:76}},'2026-12-24':{score:44,grade:'cloudy',metrics:{reaction:70,memory:63,focus:50,time:30,pattern:45}},'2026-12-25':{score:93,grade:'full',metrics:{reaction:92,memory:97,focus:91,time:90,pattern:95}}}};
    await page.evaluate(fixture=>{
      const today=new Date(2026,11,25,12),yesterday=new Date(2026,11,24,12);
      window.clicked=[];
      document.querySelector('#r').innerHTML=BrainRadar.render({current:fixture.records['2026-12-25'],median:BrainRadar.computeMedian(fixture,yesterday),t:chartT});
      window.opts={records:fixture,todayTs:today,colorblind:true,t:chartT,onCellClick:(k,r)=>clicked.push([k,r?.score??null])};
      BrainHeatmap.mount(document.querySelector('#h'),opts);
    },fixture);
    assert.equal(await page.locator('.brain-radar__marker').count(),5);
    assert.equal(await page.locator('.ht-cell').count(),91);
    assert.equal(await page.locator('.ht-cell[tabindex="0"]').count(),1);
    assert.equal(await page.locator('.ht-cell.is-future[data-key]').count(),0);
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),320);
    const over=await page.evaluate(()=>Array.from(document.querySelectorAll('.brain-radar__svg text,.brain-heatmap__svg text')).some(n=>{const b=n.getBoundingClientRect(),svg=n.closest('svg').getBoundingClientRect();return b.left<svg.left-.5||b.right>svg.right+.5||b.top<svg.top-.5||b.bottom>svg.bottom+.5;}));
    assert.equal(over,false,'SVG labels within their viewBox at mobile width');
    await page.locator('.ht-cell.is-today').focus();await page.keyboard.press('ArrowUp');
    assert.equal(await page.evaluate(()=>document.activeElement.dataset.key),'2026-12-24');
    await page.keyboard.press('Enter');assert.deepEqual(await page.evaluate(()=>clicked),[['2026-12-24',44]]);
    await page.keyboard.press('ArrowLeft');await page.keyboard.press('Space');
    assert.deepEqual(await page.evaluate(()=>clicked.at(-1)),['2026-12-17',null]);
    await page.locator('[data-ht-select]').selectOption('2026-12-23');await page.locator('[data-ht-open]').click();
    assert.deepEqual(await page.evaluate(()=>clicked.at(-1)),['2026-12-23',77]);
    await page.evaluate(()=>BrainHeatmap.mount(document.querySelector('#h'),opts));
    const before=await page.evaluate(()=>clicked.length);await page.locator('.ht-cell[data-key="2026-12-25"]').click();
    assert.equal(await page.evaluate(()=>clicked.length),before+1,'no duplicate event listeners on remount');
    assert.equal(errors.length,0,errors.join('; '));
    console.log('Chromium 320px: valid SVG boxes, keyboard, native date select, date callbacks, no overflow, no duplicate listener, page errors 0.');
    if(process.env.SCREENSHOT)await page.screenshot({path:process.env.SCREENSHOT,fullPage:true});
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
