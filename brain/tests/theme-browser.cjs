/* Run against integrated brain/ or separately staged modules: node tests/theme-browser.cjs */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');
const { chromium } = require('playwright');

const root = path.resolve(process.env.BRAIN_APP_ROOT || path.join(__dirname, '..'));
const stage = path.resolve(process.env.BRAIN_STAGE_ROOT || root);
const read = file => fs.readFileSync(file);
const mimes = { '.css':'text/css; charset=utf-8', '.js':'application/javascript; charset=utf-8', '.html':'text/html; charset=utf-8', '.png':'image/png', '.json':'application/json' };
let checks = 0;
const ok = (condition, detail) => { assert.ok(condition, detail); checks++; };
const fixture = `
<!DOCTYPE html><html lang="en"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="theme-color" content="#070d18"><meta name="color-scheme" content="dark">
<link rel="stylesheet" href="/styles.css">
<link rel="stylesheet" href="/css/brain-theme.css">
<script src="/js/brain-theme.js"></script>
</head><body class="cb big-text lefthand"><main>
<div class="panel"><h1>Theme test</h1><div id="theme-settings"></div></div>
<div class="stage" id="fixture-game">
 <div class="pad wait"><span class="pad-big">Wait</span><span class="pad-small">Wait</span></div>
 <div class="pad go"><span class="pad-big">GO!</span><span class="pad-small">Touch now</span></div>
 <div class="digit show">4</div>
 <div class="stroop-word ink-red pat-solid" style="color:#ff6b4a">GREEN</div>
 <div class="stroop-word ink-blue pat-dashed" style="color:#4d9dff">RED</div>
 <div class="stroop-word ink-green pat-dotted" style="color:#35d69b">YELLOW</div>
 <div class="stroop-word ink-yellow pat-double" style="color:#ffc94d">BLUE</div>
 <button type="button" class="choice right">Right</button><button type="button" class="choice wrong">Wrong</button>
 <button type="button" class="corsi-tile lit">Lit</button><button type="button" class="corsi-tile">Idle</button>
 <button type="button" class="key ok">OK</button><button type="button" class="key">1</button>
</div>
<div class="result-card"><div class="rank-pct"><b>20</b></div><div class="type-body"><b>Type</b></div><div class="age-pill"><b>22</b></div><div class="pomo-time">25:00</div><div class="qr-code">QR</div></div>
</main><script>
window.testThemeEvents = [];
document.addEventListener('brain:theme-changed', e => testThemeEvents.push(e.detail.theme));
const fakeDict={'theme.title':'Display theme','theme.auto':'System','theme.dark':'Dark','theme.light':'Light','theme.highContrast':'High contrast','theme.autoDesc':'Matches your device','theme.darkDesc':'Original dark palette','theme.lightDesc':'Light background','theme.highContrastDesc':'Stronger text and borders'};
BrainTheme.renderSettings(document.getElementById('theme-settings'), {t:k=>fakeDict[k]||k});
</script></body></html>`;
const server = http.createServer((req,res) => {
  const pathname = new URL(req.url,'http://localhost').pathname;
  if(pathname === '/') { res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'});res.end(fixture);return; }
  if(pathname === '/styles.css' || pathname === '/css/brain-theme.css' || pathname === '/js/brain-theme.js') {
    const base=pathname==='/styles.css'?root:stage;
    const target=path.join(base,pathname);
    res.writeHead(200,{'Content-Type':mimes[path.extname(target)]});res.end(read(target));return;
  }
  res.writeHead(404);res.end();
});
function rgb(str){return (str.match(/[\d.]+/g)||[]).slice(0,3).map(Number)}
function lumin(rgb){return rgb.map(v=>{v/=255;return v<=.04045?v/12.92:Math.pow((v+.055)/1.055,2.4)}).reduce((a,v,i)=>a+v*[.2126,.7152,.0722][i],0)}
function ratio(x,y){const a=lumin(rgb(x)),b=lumin(rgb(y));return (Math.max(a,b)+.05)/(Math.min(a,b)+.05)}
(async()=>{
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  const url='http://127.0.0.1:'+server.address().port;
  let browser;
  try {
    browser = await chromium.launch({ executablePath:process.env.CHROMIUM_PATH || undefined, headless:true,args:['--no-sandbox','--disable-dev-shm-usage'] });
    const context=await browser.newContext({viewport:{width:320,height:900},colorScheme:'light',reducedMotion:'reduce'});
    await context.route('**/*',route=>route.request().url().startsWith(url)?route.continue():route.abort());
    const page=await context.newPage();
    const errors=[];page.on('pageerror',error=>errors.push(error.message));
    await page.goto(url);
    const theme = ()=>page.evaluate(()=>document.documentElement.dataset.theme);
    const preference=()=>page.evaluate(()=>BrainTheme.getPreference());
    const active=()=>page.locator('.theme-option[aria-pressed="true"]').getAttribute('data-theme-pref');
    ok(await theme()==='light','auto light');ok(await preference()==='auto','auto preference');ok(await active()==='auto','active option');
    ok(await page.locator('.theme-option').count()===4,'4 choices');
    ok(await page.locator('.theme-setting__title').textContent()==='Display theme','translated heading');
    ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'320px no page overflow');
    ok(await page.evaluate(()=>document.querySelector('meta[name="theme-color"]').content)==='#FFFFFF','theme-color');
    ok(await page.evaluate(()=>getComputedStyle(document.documentElement).colorScheme)==='light','color scheme');
    const light = await page.evaluate(()=> {
      const pick=selector=>{const st=getComputedStyle(document.querySelector(selector));return [st.color,st.backgroundColor,st.backgroundImage]};
      return {body:pick('body'),stage:pick('.stage'),rank:pick('.rank-pct b'),go:pick('.pad.go .pad-big'),wait:pick('.pad.wait .pad-big'),
        inks:[...document.querySelectorAll('.stroop-word')].map(el=>{const st=getComputedStyle(el);return [st.color,st.backgroundColor]}),
        game:document.body.className,qr:pick('.qr-code'),tile:pick('.corsi-tile.lit'),idle:pick('.corsi-tile:not(.lit)')};
    });
    ok(ratio(light.body[0],light.body[1])>=7,'body text high ratio');
    ok(rgb(light.stage[1]).every(v=>v===255),'light stage');
    ok(light.rank[0]==='rgb(31, 35, 40)','legacy rank visible');
    ok(light.go[0]==='rgb(3, 35, 27)','reaction GO uses dark ink');
    ok(ratio(light.wait[0],'rgb(231, 241, 255)')>=4.5,'reaction WAIT contrast');
    ok(light.inks.every(([fg,bg])=>ratio(fg,bg)>=4.5),'all four Stroop inks contrast on fixed dark stimulus');
    ok(light.game.includes('cb')&&light.game.includes('big-text')&&light.game.includes('lefthand'),'legacy accessibility classes preserved');
    ok(light.qr[1]==='rgb(255, 255, 255)','QR always white in light');
    ok(light.tile[2]!==light.idle[2],'Corsi lit vs idle different');
    await page.locator('[data-theme-pref="dark"]').click();
    ok(await theme()==='dark','manual dark');ok(await preference()==='dark','manual saved');ok(await active()==='dark','active dark');
    ok(await page.evaluate(()=>document.activeElement.dataset.themePref)==='dark','keyboard focus retained');
    await page.emulateMedia({colorScheme:'dark'});await page.emulateMedia({colorScheme:'light'});
    ok(await theme()==='dark','manual overrides OS');
    await page.reload();ok(await theme()==='dark','reload persisted');
    await page.locator('[data-theme-pref="high-contrast"]').click();
    ok(await theme()==='high-contrast','high contrast applied');
    ok(await page.evaluate(()=>document.querySelector('meta[name="theme-color"]').content)==='#000000','HC meta');
    const hc=await page.evaluate(()=>{const s=getComputedStyle(document.documentElement),b=getComputedStyle(document.body),p=getComputedStyle(document.activeElement);return {bg:b.backgroundColor,fg:b.color,outline:p.outlineWidth,text:s.getPropertyValue('--text-primary').trim(),duration:p.transitionDuration};});
    ok(ratio(hc.fg,hc.bg)>=20,'HC ratio');
    ok(hc.outline==='3px','HC 3px focus');
    ok(hc.duration==='0s','reduced motion none');
    await page.locator('[data-theme-pref="auto"]').click();
    await page.emulateMedia({colorScheme:'dark'});await page.waitForFunction(()=>document.documentElement.dataset.theme==='dark');
    ok(await preference()==='auto','auto updates with OS');
    await page.emulateMedia({colorScheme:'light'});await page.waitForFunction(()=>document.documentElement.dataset.theme==='light');
    ok(await theme()==='light','auto light after OS switch');
    ok(await page.evaluate(()=>testThemeEvents.includes('light')&&testThemeEvents.includes('dark')),'theme event detail');
    ok(await page.evaluate(()=>BrainTheme.setPreference('unexpected')===false),'invalid preference blocked');
    ok(errors.length===0,'no page errors: '+errors.join(';'));
    console.log('Theme browser PASS:',checks,'checks at 320px.');
    await context.close();
  } finally { if(browser)await browser.close();server.close(); }
})().catch(e=>{console.error(e);server.close();process.exitCode=1;});
