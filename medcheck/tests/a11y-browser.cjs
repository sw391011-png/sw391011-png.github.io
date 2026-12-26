/* Offline browser regression: node tests/a11y-browser.cjs (Playwright & Chromium) */
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const {chromium}=require('playwright');
const root=path.resolve(__dirname,'..');
const fixture=`<!doctype html><html lang="ko" data-theme="light"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="theme-color" content="#fff">
<link rel="stylesheet" href="/styles.css"><link rel="stylesheet" href="/css/medcheck-accessibility.css">
<script src="/i18n.js"></script><script src="/js/medcheck-a11y.js"></script></head><body>
<header class="topbar"><div class="topbar-in"><a class="logo" href="#"><span class="pill">+</span><span>약체크<small>MEDCHECK</small></span></a>
<div class="top-actions"><select class="select fam"><option>가족 프로필</option></select><button class="icon-btn big" id="bigBtn">가</button><button class="icon-btn" id="themeBtn">🌙</button><select class="select" id="langSelect"><option>KO 한국어</option><option>EN English</option></select></div></div></header>
<main class="wrap"><section id="guide" class="guide"><div class="guide-head"><b>약체크</b></div></section><section id="a11y-settings" class="card"></section><section class="card" id="picker"><div class="searchbar"><input type="search"><button class="clr">✕</button></div><div class="chips"><button class="chip" aria-pressed="true"><span class="ic">+</span><span class="tx"><b>긴 제품 이름: 종합 비타민 테스트</b><span>테스트 성분 이름</span></span><span class="tick">✓</span></button></div></section>
<section id="checkCard" class="card"><h2>Important warning</h2><div id="warnList" class="wlist"><div class="witem lv3"><b class="wt">상담 필요</b><p class="wd">경고 설명</p><a href="#test">근거</a></div></div></section>
<section id="totalCard" class="card"><h2>함량 확인</h2><div class="dose-row"><span class="dn">긴 약 제품 이름</span><label class="dose-f">1회<input type="number"></label><label class="dose-f">하루<input type="number"></label></div></section>
<section id="rxCard" class="card"><p>처방약은 임의로 중단하지 말아요.</p></section>
<section id="timeline" class="timeline"><div class="trow"><div class="tl"><b>08</b><span>시</span></div><div class="tcard">복용 예정</div></div></section>
<section id="checks" class="checks"><div class="chk" data-done="1"><button class="box">✓</button><div class="ci"><b>복용 기록</b></div><span class="tm">08:00</span></div></section>
<div id="streakBox">선택적 스트릭</div><section id="analytics" data-simple-optional>선택적 통계</section><footer class="footer"><div class="fnote">참고용 정보입니다. 약사·의사와 상담하세요.</div><p class="rk-crosslink"><a href="#">다른 서비스</a></p></footer></main>
<div class="tray" id="tray"><div class="tray-in"><div class="meta"><div class="cnt">선택한 약 3개</div></div><button class="btn-ghost" id="trayClear">비우기</button><button class="btn-primary" id="trayGo">확인하기</button></div></div>
<script>window.events=[];document.addEventListener('medcheck:a11y-changed',e=>events.push(e.detail));MedcheckA11y.init({container:document.getElementById('a11y-settings')});</script></body></html>`;
const server=http.createServer((req,res)=>{
 const p=new URL(req.url,'http://localhost').pathname;
 if(p==='/'){res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'});res.end(fixture);return;}
 if(!['/styles.css','/css/medcheck-accessibility.css','/js/medcheck-a11y.js','/i18n.js'].includes(p)){res.writeHead(404);res.end();return;}
 res.writeHead(200,{'Content-Type':p.endsWith('.css')?'text/css; charset=utf-8':'application/javascript; charset=utf-8'});res.end(fs.readFileSync(path.join(root,p)));
});
let n=0;
function ok(cond,label){assert.ok(cond,label);n++}
function lum(s){return (s.match(/[\d.]+/g)||[]).slice(0,3).map(Number).map(x=>{x/=255;return x<=.04045?x/12.92:Math.pow((x+.055)/1.055,2.4)}).reduce((a,v,i)=>a+v*[.2126,.7152,.0722][i],0)}
function ratio(a,b){const x=lum(a),y=lum(b);return(Math.max(x,y)+.05)/(Math.min(x,y)+.05)}
(async()=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const url='http://127.0.0.1:'+server.address().port;
 let browser;
 try {
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});
  const context=await browser.newContext({viewport:{width:320,height:900},colorScheme:'dark',reducedMotion:'reduce'});
  await context.route('**/*',r=>r.request().url().startsWith(url)?r.continue():r.abort());
  const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto(url);
  const pick=(field,value)=>page.locator('[data-a11y-field="'+field+'"][data-a11y-value="'+value+'"]');
  const theme=()=>page.evaluate(()=>document.documentElement.dataset.theme);
  const rootSize=()=>page.evaluate(()=>getComputedStyle(document.documentElement).fontSize);
  const bodySize=()=>page.evaluate(()=>getComputedStyle(document.body).fontSize);
  ok(await theme()==='dark','first visit native OS dark');
  ok(await rootSize()==='16px'&&await bodySize()==='16px','normal root/body 16px');
  ok(await page.locator('.medcheck-a11y-row').count()===3,'3 settings rows');
  ok(await page.locator('#a11y-banner').isVisible(),'initial suggestion visible');
  ok(await page.locator('#a11y-banner').innerText().then(v=>v.includes('글씨가 작다고 느끼시나요?')),'Korean banner');
  await page.locator('#a11y-banner').getByRole('button',{name:'큰 글씨 켜기'}).click();
  ok(await rootSize()==='20px'&&await bodySize()==='20px','banner large root & body');
  ok(!(await page.locator('#a11y-banner').isVisible()),'banner dismissed');
  ok(await page.evaluate(()=>localStorage.getItem('medcheck_a11y_suggested'))==='1','suggestion persisted');
  await pick('fontsize','xlarge').click();
  ok(await rootSize()==='24px'&&await bodySize()==='24px','extra large root & body');
  ok(await pick('fontsize','xlarge').getAttribute('aria-pressed')==='true','font choice aria state');
  ok(await page.evaluate(()=>document.documentElement.scrollWidth===innerWidth),'320px xlarge no viewport overflow');
  ok(await page.evaluate(()=>{const s=[...document.querySelectorAll('button,input,select')].filter(e=>e.offsetWidth&&e.offsetHeight);return s.every(e=>{const r=e.getBoundingClientRect();return r.width>=48&&r.height>=48})}),'48px visible form/button targets');
  await page.reload();ok(await rootSize()==='24px'&&!(await page.locator('#a11y-banner').isVisible()),'persist xlarge & dismissed banner');
  await pick('theme','high-contrast').click();
  ok(await theme()==='high-contrast','HC applied');
  const hc=await page.evaluate(()=>{const b=getComputedStyle(document.body),a=getComputedStyle(document.getElementById('trayGo'));return {body:[b.color,b.backgroundColor],button:[a.color,a.backgroundColor],meta:document.querySelector('meta[name="theme-color"]').content}});
  ok(ratio(...hc.body)>=7,'body high contrast 7:1');
  ok(ratio(...hc.button)>=7,'primary action high contrast 7:1');
  ok(hc.meta==='#000000','theme-color changed');
  await pick('theme','high-contrast').focus();await page.keyboard.press('Tab');await page.keyboard.press('Shift+Tab');
  ok(await page.evaluate(()=>getComputedStyle(document.activeElement).outlineWidth)==='3px','keyboard focus outline 3px');
  ok(await page.evaluate(()=>getComputedStyle(document.activeElement).transitionDuration)==='0s','reduced motion');
  await page.reload();ok(await theme()==='high-contrast','persist HC on reload');
  await pick('theme','default').click();ok(await theme()==='dark','restore previous native dark');
  await page.locator('#themeBtn').click();ok(await theme()==='light','existing native theme toggle');
  await pick('theme','high-contrast').click();await page.locator('#themeBtn').click();
  ok(await theme()==='light','native button escapes HC to previous light');
  await pick('simple','true').click();
  ok(!(await page.locator('#analytics').isVisible())&&!(await page.locator('#streakBox').isVisible()),'optional analytics hidden');
  for(const id of ['#a11y-settings','#checkCard','#warnList','#totalCard','#rxCard','#timeline','#checks','.footer .fnote'])ok(await page.locator(id).isVisible(),'safety and essential preserved '+id);
  await page.reload();ok(!(await page.locator('#analytics').isVisible()),'persist simple');
  await pick('simple','false').click();ok(await page.locator('#analytics').isVisible(),'restore analytics');
  await page.evaluate(()=>document.documentElement.lang='en');await page.waitForFunction(()=>document.querySelector('.medcheck-a11y-title').textContent==='Display accessibility settings');
  ok(await pick('fontsize','xlarge').innerText().then(t=>t.includes('Extra large')),'English dynamic text');
  await pick('fontsize','normal').click();ok(await rootSize()==='16px','normal restored');
  await page.locator('#bigBtn').click();ok(await rootSize()==='20px','existing big text toggle');
  ok(await page.evaluate(()=>events.some(e=>e.key==='fontsize'&&e.value==='large')&&events.some(e=>e.key==='simple'&&e.value===false)),'specified change events');
  ok(await page.evaluate(()=>document.documentElement.scrollWidth===innerWidth),'320px still no overflow');
  ok(errors.length===0,'no page errors '+errors.join(';'));
  await context.close();
  const auto=await browser.newContext({viewport:{width:320,height:900},colorScheme:'light',contrast:'more'});
  await auto.route('**/*',r=>r.request().url().startsWith(url)?r.continue():r.abort());
  const p=await auto.newPage();await p.goto(url);
  ok(await p.evaluate(()=>document.documentElement.dataset.theme)==='high-contrast','auto system contrast when unset');
  ok(await p.evaluate(()=>localStorage.getItem('medcheck_theme'))===null,'auto contrast not written as manual');
  await p.locator('[data-a11y-field="theme"][data-a11y-value="default"]').click();
  ok(await p.evaluate(()=>document.documentElement.dataset.theme)==='light','manual standard overrides auto HC');
  await p.emulateMedia({contrast:'no-preference'});await p.emulateMedia({contrast:'more'});
  ok(await p.evaluate(()=>document.documentElement.dataset.theme)==='light','manual theme preserved on system contrast changes');
  await auto.close();
  const legacy=await browser.newContext({viewport:{width:320,height:900}});
  await legacy.addInitScript(()=>{localStorage.setItem('medcheck_big','1');localStorage.setItem('medcheck_theme','dark')});
  const q=await legacy.newPage();await q.goto(url);
  ok(await q.evaluate(()=>document.documentElement.dataset.fontsize)==='large','legacy big preserved');
  ok(await q.evaluate(()=>document.documentElement.dataset.theme)==='dark','legacy native theme preserved');
  await legacy.close();
  const blocked=await browser.newContext({viewport:{width:320,height:900}});
  await blocked.addInitScript(()=>{Storage.prototype.setItem=function(){throw new Error('Storage unavailable')}});
  const z=await blocked.newPage();await z.goto(url);await z.locator('[data-a11y-field="fontsize"][data-a11y-value="xlarge"]').click();
  ok(await z.evaluate(()=>document.documentElement.dataset.fontsize)==='xlarge','storage write denied keeps current setting');
  await blocked.close();
  console.log('MEDCHECK a11y browser PASS:',n,'checks at 320px (isolated HTML using actual legacy styles plus new CSS/JS)');
 }finally{if(browser)await browser.close();server.close();}
})().catch(e=>{console.error(e);server.close();process.exitCode=1});
