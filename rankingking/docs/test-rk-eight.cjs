/* Run from repository root: RK_CHROMIUM_PACKAGE=/path/to/@sparticuz/chromium node rankingking/docs/test-rk-eight.cjs */
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const {chromium}=require('playwright');
const root=path.resolve(__dirname,'../..');
const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript','.css':'text/css','.json':'application/json','.webmanifest':'application/manifest+json','.png':'image/png','.svg':'image/svg+xml'};
let assertions=0;function check(v,msg){assert.ok(v,msg);assertions++;console.log('PASS',msg)}
let server=http.createServer((req,res)=>{
 const u=new URL(req.url,'http://localhost');let p=path.resolve(root,'.'+decodeURIComponent(u.pathname));
 if(!p.startsWith(root+path.sep)){res.writeHead(403);return res.end()}
 try{if(fs.statSync(p).isDirectory())p=path.join(p,'index.html');const b=fs.readFileSync(p);res.writeHead(200,{'Content-Type':mime[path.extname(p)]||'application/octet-stream'});res.end(b)}catch(e){res.writeHead(404);res.end('not found')}
});
async function run(){
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;
 const pkg=process.env.RK_CHROMIUM_PACKAGE?require(process.env.RK_CHROMIUM_PACKAGE):null;
 const browser=await chromium.launch(pkg?{executablePath:await pkg.executablePath(),args:pkg.args,headless:true}:{headless:true});
 let context;
 try{
  context=await browser.newContext({viewport:{width:320,height:780},serviceWorkers:'block'});
  await context.route('**/*',route=>route.request().url().startsWith(origin)?route.continue():route.abort());
  const page=await context.newPage();const errors=[];page.on('pageerror',e=>errors.push(e.message));page.on('dialog',d=>d.accept());
  await page.goto(origin+'/rankingking/',{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>document.querySelector('.rk-tool-actions')&&window.RKData.getProducts().length>3000,{timeout:60000});
  check(await page.evaluate(()=>RKData.getProducts().length) >= 3000,'actual compact ranked catalog');
  check(await page.locator('#rk-tools-nav button').count()===6,'6 new toolbox tabs');
  check(await page.locator('#homeHero').count()===1 && await page.locator('#homeRising').count()===1,'old hero and top five retained');
  check(await page.locator('#cards .card[data-mall]').count()>0,'old dynamic rank cards');
  check(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'320px landing no overflow');
  const key='daiso:1029303';
  check(await page.evaluate(async key=>{let p=await RKData.getDetails(key);return p?.url.includes('daisomall.co.kr')&&p.name.includes('티슈')},key),'official product detail bridge');
  const panels=['compare','history','wishlist','reviews','recommend','community'];
  for(const id of panels){
   await page.locator('[data-rk-panel="'+id+'"]').click();
   check(await page.locator('#'+id+'-section').isVisible(),id+' panel visible');
   check(await page.locator('#'+id+'-section').innerText()!=='',id+' panel rendered');
   check(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),id+' mobile width');
  }
  await page.evaluate(key=>RKHistory.open(key),key);
  await page.locator('#rk-tools-dialog svg').waitFor({timeout:15000});
  check(await page.locator('#rk-tools-dialog').innerText().then(x=>x.includes('최저 관측가')&&x.includes('평균 관측가')),'actual historical chart & stats');
  await page.keyboard.press('Escape');
  check(!(await page.locator('#rk-tools-dialog').isVisible()),'modal ESC closes');
  await page.evaluate(key=>RKCompare.open(key),key);
  check(await page.locator('#rk-tools-dialog').isVisible(),'compare modal opens');await page.keyboard.press('Escape');
  check(await page.evaluate(()=>{let g=RKCompare.matchProducts([{key:'a:1',mall:'a',name:'브랜드 세럼 100ml',brand:'브랜드',price:15000,date:RKData.today(),currency:'KRW'},{key:'b:2',mall:'b',name:'브랜드 세럼 100ml',brand:'브랜드',price:18900,date:RKData.today(),currency:'KRW'},{key:'c:3',mall:'c',name:'브랜드 세럼 200ml',brand:'브랜드',price:9000,date:RKData.today(),currency:'KRW'}]);return g.length===1&&g[0].items.length===2&&RKCompare.lowestInfo(g[0].items)===15000}),'same-size price comparison; variant excluded');
  await page.evaluate(key=>RKWishlist.open(key),key);
  await page.locator('#rk-tools-dialog input[name=target]').fill('1000');
  await page.locator('#rk-tools-dialog textarea').fill('테스트 메모');
  await page.locator('#rk-tools-dialog button[type=submit]').click();
  await page.waitForFunction(key=>RKWishlist.has(key),key);
  check(await page.evaluate(key=>RKWishlist.list().some(x=>x.key===key&&x.note==='테스트 메모'&&x.targetPrice===1000),key),'wishlist + target + note saved');
  await page.evaluate(key=>RKReviews.open(key),key);
  await page.locator('#rk-tools-dialog [data-write]').click();
  await page.locator('#rk-tools-dialog [data-rate="4"]').click();
  await page.locator('#rk-tools-dialog textarea').fill('테스트 후기');
  await page.locator('#rk-tools-dialog button[type=submit]').click();
  check(await page.locator('#rk-tools-dialog').innerText().then(x=>x.includes('4.0')&&x.includes('테스트 후기')),'local review and average');
  await page.keyboard.press('Escape');
  await page.evaluate(()=>RKRecommend.setEnabled(true));await page.evaluate(key=>RKRecommend.recordView(key),key);
  check(await page.evaluate(()=>RKRecommend.getProfile().enabled===true),'recommend explicit opt-in');
  check(await page.evaluate(()=>RKRecommend.getProfile().viewedMalls.daiso===1),'local product view');
  await page.evaluate(()=>RKCommunity.openForm());
  await page.locator('#rk-tools-dialog select[name=type]').selectOption('poll');
  await page.locator('#rk-tools-dialog input[name=title]').fill('사야 할까요');
  await page.locator('#rk-tools-dialog textarea[name=body]').fill('기기 테스트');
  await page.locator('#rk-tools-dialog input[name=option]').nth(0).fill('살래');
  await page.locator('#rk-tools-dialog input[name=option]').nth(1).fill('안 살래');
  await page.locator('#rk-tools-dialog button[type=submit]').click();
  await page.locator('#rk-tools-dialog [data-vote="0"]').click();
  check(await page.locator('#rk-tools-dialog [data-vote="0"]').isDisabled(),'poll one vote only');
  check(await page.locator('#rk-tools-dialog').innerText().then(x=>x.includes('1표')&&x.includes('100%')),'poll actual vote result');
  await page.locator('#rk-tools-dialog [data-like]').click();
  check(await page.locator('#rk-tools-dialog [data-like]').getAttribute('aria-pressed')==='true','local liked');
  await page.locator('#rk-tools-dialog input[name=text]').fill('댓글 테스트');
  await page.locator('#rk-tools-dialog button[type=submit]').click();
  check(await page.locator('#rk-tools-dialog').innerText().then(x=>x.includes('댓글 테스트')),'local comment');
  await page.keyboard.press('Escape');
  await page.reload({waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>document.querySelector('.rk-tool-actions'),{timeout:60000});
  check(await page.evaluate(key=>RKWishlist.has(key)&&RKReviews.forProduct(key).length===1&&RKCommunity.list().length===1,key),'reload preserves wishlist/review/poll');
  check(await page.evaluate(()=>Object.keys(localStorage).reduce((n,k)=>n+2*(k.length+localStorage.getItem(k).length),0)<5*1024*1024),'localStorage below 5MiB');
  // Legacy tabs still operate independently of toolbox.
  await page.locator('[data-mode=rising]').click();
  await page.waitForFunction(()=>document.querySelector('#feedPanel:not([hidden]) #feedList .card'));
  check(await page.locator('#feedList .card').count()>0,'legacy rising feed');
  if(await page.locator('[data-mode=coupon]').isVisible()){await page.locator('[data-mode=coupon]').click();check(await page.locator('#couponPanel').isVisible(),'legacy coupon panel')}
  if(await page.locator('[data-mode=event]').isVisible()){await page.locator('[data-mode=event]').click();check(await page.locator('#eventPanel').isVisible(),'legacy event panel')}
  await page.locator('[data-mode=rank]').click();
  check(await page.locator('#cards').isVisible(),'legacy rank mode restored');
  await page.setViewportSize({width:1440,height:900});await page.goto(origin+'/rankingking/total.html',{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>document.querySelector('.lb-row .rk-tool-actions'),{timeout:60000});
  check(await page.locator('.lb-row').count()>0,'total ranking and tool buttons');
  check(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'desktop width');
  check(await page.evaluate(()=>RKData.getProducts().length>=3000),'total catalog same data');
  check(errors.length===0,'uncaught JS errors: '+JSON.stringify(errors));
  console.log('TOTAL',assertions);
 }finally{await context?.close();await browser.close();server.close()}
}
run().catch(e=>{console.error(e);server.close();process.exitCode=1});
