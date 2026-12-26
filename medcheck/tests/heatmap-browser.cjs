const assert=require('node:assert/strict'),path=require('node:path');
const {chromium}=require('playwright'),root=path.resolve(__dirname,'..');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/tmp/chromium',headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});
 try{
  const ctx=await browser.newContext({viewport:{width:320,height:844},deviceScaleFactor:1});
  const page=await ctx.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.setContent('<!doctype html><html lang="en"><head><meta name="viewport" content="width=device-width, initial-scale=1"></head><body><main style="padding:10px"><div id="heatmap"></div><button id="after">After</button></main></body></html>');
  await page.addStyleTag({path:path.join(root,'styles.css')});
  await page.addStyleTag({path:path.join(root,'css/medcheck-heatmap.css')});
  await page.addScriptTag({path:path.join(root,'js/medcheck-heatmap.js')});
  await page.evaluate(()=>{
    const at=(d,h=9)=>+new Date(2026,11,d,h),now=at(25,12);
    const doses=[{scheduledAt:at(21),status:'taken'},{scheduledAt:at(22),status:'late'},{scheduledAt:at(23),status:'taken'},{scheduledAt:at(23,10),status:'missed'},{scheduledAt:at(24),status:'missed'},{scheduledAt:at(25,10),status:'skipped'},{scheduledAt:at(25,11),status:'pending'},{scheduledAt:at(25,15),status:'missed'}];
    window.calls=[];window.opts={doses,days:7,now,colorblind:true,onCellClick:c=>calls.push({key:c.key,status:c.status,eligible:c.eligible})};
    MedcheckHeatmap.mount(document.querySelector('#heatmap'),opts);
  });
  assert.equal(await page.locator('.medcheck-heatmap__cell').count(),7);
  assert.equal(await page.locator('.medcheck-heatmap__cell[tabindex="0"]').count(),1);
  assert.equal(await page.locator('.medcheck-heatmap__cell.is-today').getAttribute('data-status'),'empty');
  await page.locator('.medcheck-heatmap__cell.is-today').focus();await page.keyboard.press('ArrowLeft');
  assert.equal(await page.evaluate(()=>document.activeElement.dataset.key),'2026-12-24');await page.keyboard.press('Enter');
  assert.deepEqual(await page.evaluate(()=>calls.at(-1)),{key:'2026-12-24',status:'missed',eligible:1});
  await page.keyboard.press('ArrowLeft');await page.keyboard.press('Space');
  assert.deepEqual(await page.evaluate(()=>calls.at(-1)),{key:'2026-12-23',status:'partial',eligible:2});
  await page.locator('[data-mh-select]').selectOption('2026-12-22');await page.locator('[data-mh-open]').click();
  assert.deepEqual(await page.evaluate(()=>calls.at(-1)),{key:'2026-12-22',status:'late',eligible:1});
  const h=await page.locator('[data-mh-open]').boundingBox();assert.ok(h.height>=44,'large alternative touch target');
  await page.evaluate(()=>MedcheckHeatmap.mount(document.querySelector('#heatmap'),{...opts,days:30}));
  assert.equal(await page.locator('.medcheck-heatmap__cell').count(),30);
  const before=await page.evaluate(()=>calls.length);await page.locator('.medcheck-heatmap__cell.is-today').click();
  assert.equal(await page.evaluate(()=>calls.length),before+1,'one callback after remount');
  const over=await page.evaluate(()=>Array.from(document.querySelectorAll('.medcheck-heatmap__svg text')).some(e=>{const b=e.getBoundingClientRect(),s=e.closest('svg').getBoundingClientRect();return b.left<s.left-.5||b.right>s.right+.5||b.top<s.top-.5||b.bottom>s.bottom+.5}));
  assert.equal(over,false);
  const bounds=await page.locator('.medcheck-heatmap').boundingBox();assert.ok(bounds.x+bounds.width<=320);
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),320);
  await page.evaluate(()=>document.documentElement.dataset.theme='dark');
  if(process.env.SCREENSHOT)await page.screenshot({path:process.env.SCREENSHOT,fullPage:true});
  assert.equal(errors.length,0,errors.join(';'));
  console.log('PASS 320px browser: 7/30 responsive SVG, dark theme, keyboard/native date picker, callback, no overflows or JS errors.');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
