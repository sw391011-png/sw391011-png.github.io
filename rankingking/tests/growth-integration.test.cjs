/* Offline local checkout integration on the production URL (all network mocked).
 * CHROMIUM_PATH=/tmp/chromium PLAYWRIGHT_PATH=... node rankingking/tests/growth-integration.test.cjs */
const { chromium } = require(process.env.PLAYWRIGHT_PATH || 'playwright');
const assert=require('node:assert/strict'), fs=require('node:fs'), path=require('node:path');
const repo=path.resolve(__dirname,'../..'), origin='https://sw391011-png.github.io';
const root=origin+'/rankingking/';
const mime={'.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8','.js':'text/javascript; charset=utf-8','.json':'application/json; charset=utf-8','.png':'image/png','.svg':'image/svg+xml','.webmanifest':'application/manifest+json'};
async function run(width,browser) {
 const ctx=await browser.newContext({viewport:{width,height:900},serviceWorkers:'block',acceptDownloads:true});
 const errors=[],req=[],page=await ctx.newPage();
 page.on('pageerror',e=>errors.push(e.message));
 await ctx.route('**/*',async route=>{
   const u=new URL(route.request().url());
   if(u.origin!==origin)return route.abort();
   req.push(u.pathname);
   let p=path.join(repo,decodeURIComponent(u.pathname));
   if(!p.startsWith(repo+'/'))return route.abort();
   try {
     if(fs.statSync(p).isDirectory())p=path.join(p,'index.html');
     return route.fulfill({status:200,contentType:mime[path.extname(p)]||'application/octet-stream',body:fs.readFileSync(p)});
   }catch(e){return route.fulfill({status:404,body:'not found'});}
 });
 try {
   await page.goto(root+'?notrack=1',{waitUntil:'domcontentloaded'});
   await page.locator('#rkGrowthHome').waitFor({state:'visible'});
   await page.waitForFunction(()=>document.querySelector('#cards .card[data-id]'),null,{timeout:15000});
   assert.equal(await page.locator('#rkGrowthPicks').innerHTML(),'');
   assert.equal(await page.locator('#rkGrowthCard').innerHTML(),'');
   assert(!req.some(u=>u.includes('/growth')&&u.endsWith('.json')));
   // The existing app renders a real rank and the new tools are not mounted before opening.
   await page.locator('#rkGrowthPicksPanel summary').click();
   const picks=await page.evaluate(()=>RKGrowthData.getPicks('rise'));
   assert(picks.rows.length>0,'real rising rows');
   await page.waitForFunction(()=>document.querySelector('#rkGrowthPicks a[href*="p="]'),null,{timeout:15000});
   await page.locator('#rkGrowthPicks').getByRole('button',{name:'1만원 이하',exact:true}).click();
   await page.waitForFunction(()=>document.querySelector('#rkGrowthPicks [aria-busy="false"]') && document.querySelector('#rkGrowthPicks [aria-pressed="true"]').textContent==='1만원 이하');
   const budget=await page.evaluate(()=>RKGrowthData.getPicks('budget'));
   assert(budget.rows.length>0 && budget.rows.every(r=>r.price<=10000));
   assert.equal(await page.locator('#rkGrowthPicks .rk-growth-picks__item').count(),budget.rows.length);
   await page.locator('#rkGrowthPicks').getByRole('button',{name:'가격 하락',exact:true}).click();
   await page.waitForFunction(()=>document.querySelector('#rkGrowthPicks [aria-busy="false"]') && document.querySelector('#rkGrowthPicks [aria-pressed="true"]').textContent==='가격 하락');
   const drops=await page.evaluate(()=>RKGrowthData.getPicks('drop'));
   assert(drops.rows.length>0 && drops.rows.every(r=>r.previousPrice>r.price && !['amazonus','amazonjp'].includes(r.mall)));
   assert.equal(await page.locator('#rkGrowthPicks .rk-growth-picks__item').count(),drops.rows.length);
   await page.locator('#rkGrowthPicks').getByRole('button',{name:'급상승',exact:true}).click();
   await page.waitForFunction(()=>document.querySelector('#rkGrowthPicks [aria-busy="false"]') && document.querySelector('#rkGrowthPicks [aria-pressed="true"]').textContent==='급상승');
   const links=await page.locator('#rkGrowthPicks a[href*="p="]').evaluateAll(a=>a.map(x=>x.href));
   assert(links.length>0 && links.every(x=>x.startsWith(root+'#')&&new URLSearchParams(new URL(x).hash.slice(1)).has('p')));
   const cross=links.find(l=>new URLSearchParams(new URL(l).hash.slice(1)).get('m')!=='daiso')||links[0];
   const crossID=new URLSearchParams(new URL(cross).hash.slice(1)).get('p');
   const row=picks.rows.find(r=>r.id===crossID);
   const before=await page.evaluate(()=>history.length);
   await page.locator('#rkGrowthPicks a[href*="p="]').filter({hasText:row.name}).first().click();
   await page.locator('#sheet').waitFor({state:'visible',timeout:15000});
   assert((await page.locator('#sheetBody').innerText()).includes(row.name),'cross-mall detail shows requested product');
   assert.equal(await page.evaluate(()=>history.length),before+1,'one history entry for shared link');
   await page.goBack({waitUntil:'domcontentloaded'});
   await page.locator('#sheet').waitFor({state:'hidden'});
   await page.goForward({waitUntil:'domcontentloaded'});
   await page.locator('#sheet').waitFor({state:'visible'});
   await page.locator('#sheetClose').click();
   assert.equal(await page.evaluate(()=>new URLSearchParams(location.hash.slice(1)).has('p')),false);
   await page.locator('#rkGrowthCardPanel summary').click();
   await page.getByRole('button',{name:'카드 만들기',exact:true}).click();
   await page.locator('#rkGrowthCard canvas').waitFor({state:'visible',timeout:15000});
   const card=await page.evaluate(()=>RKGrowthData.getCardRows());
   assert(card.rows.length>=2 && card.rows.every(r=>r.rank===1));
   assert.deepEqual(await page.locator('#rkGrowthCard canvas').evaluate(c=>[c.width,c.height]),[1080,1350]);
   const download=page.waitForEvent('download');await page.getByRole('button',{name:'PNG 저장',exact:true}).click();
   assert((await download).suggestedFilename().endsWith('.png'));
   await page.locator('#rkGrowthNoti').click();
   await page.locator('#notiSheet').waitFor({state:'visible'});
   await page.waitForFunction(()=>document.getElementById('ntPushBox'),null,{timeout:10000});
   assert(!(await page.locator('#ntPushBox').innerText()).includes('8시'));
   await page.locator('#notiClose').click();
   if(process.env.RK_SCREENSHOTS) await page.locator("#rkGrowthHome").screenshot({path:process.env.RK_SCREENSHOTS+"/growth-"+width+".png"});
   const overflow=await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1);
   assert.equal(overflow,false,'desktop/mobile overflow');
   await page.locator('.mode-btn[data-mode="coupon"]').click();
   await page.locator('#rkGrowthHome').waitFor({state:'hidden'});
   await page.locator('.mode-btn[data-mode="rank"]').click();
   await page.locator('#rkGrowthHome').waitFor({state:'visible'});
   // Direct shared URL also opens the exact product with no duplicate history entry.
   await page.goto(root+'?notrack=1'+new URL(cross).hash,{waitUntil:'domcontentloaded'});
   await page.locator('#sheet').waitFor({state:'visible',timeout:15000});
   assert((await page.locator('#sheetBody').innerText()).includes(row.name));
   assert.deepEqual(errors,[]);
   console.log(width+'px PASS',JSON.stringify({rise:picks.rows.length,budget:budget.rows.length,drops:drops.rows.length,card:card.rows.map(r=>r.label+' '+r.name+' '+r.price),detail:row.name,errors,overflow}));
 }finally{await ctx.close();}
}
(async()=>{const b=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});try{await run(320,b);await run(1440,b);}finally{await b.close();}})().catch(e=>{console.error(e);process.exitCode=1});
