'use strict';
const { chromium } = require('playwright');
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.join(__dirname,'..');
const modules=['excluded-categories','category-colors','color-themes','themes-io','blacklist-history','blacklist-presets','blacklist-linking','excluded-stats','stats-export','stats-snapshots','snapshots-export','render-modals'];
const css=['variables','modal','blacklist-presets','blacklist-history','excluded-stats','stats-snapshots','category-colors','color-themes','themes-io'];
(async()=>{
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||'/tmp/chromium',headless:true,args:['--no-sandbox']});
try{
const page=await browser.newPage({viewport:{width:390,height:844}});
const errors=[];page.on('pageerror',e=>errors.push(e.message));
await page.setContent('<style>body{background:#0d1117;color:#E6EDF3;font:16px sans-serif}'+css.map(f=>fs.readFileSync(path.join(root,'css',f+'.css'),'utf8')).join('\n')+'</style><main id="aico-orchestration"><button id="origin">Open</button></main>');
await page.evaluate(()=>{
const data={},downloads=[];let counter=0;window._d=data;window._downloads=downloads;
window.AicoCore={esc:s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])),get:(k,d)=>data[k]??d,set:(k,v)=>(data[k]=JSON.parse(JSON.stringify(v)),true),remove:k=>delete data[k],emit:(name,detail)=>document.dispatchEvent(new CustomEvent(name,{detail})),uid:()=>String(++counter),getData:()=>({agents_meta:{muse:{name:'뮤즈'}}}),tasks:()=>[{id:'T-1',assignee:'muse',title:'<img src=x onerror="window.BAD=true">'}],download:(...args)=>downloads.push(args),confirm:()=>true};
window.Toast={show:()=>{}};window.RenderKanbanFilters={loadFilters:()=>data.filters||{excluded:[]},saveFilters:f=>(data.filters=f,true)};
data.aico_filter_presets=[{id:'p1',name:'프리셋',excluded:['T-1'],excluded_reasons:{'T-1':'권한'},excluded_reason_categories:{'T-1':'permission'}}];
});
for(const m of modules)await page.addScriptTag({content:fs.readFileSync(path.join(root,'js',m+'.js'),'utf8')});
await page.evaluate(()=>BlacklistPresets.openSaveBlacklistModal(['T-1'],'블랙 목록'));
await page.getByRole('button',{name:'저장',exact:true}).click();
assert.equal(await page.evaluate(()=>BlacklistPresets.loadBlacklists().length),1);
await page.evaluate(()=>{const b=BlacklistPresets.loadBlacklists()[0];BlacklistLinking.linkBlacklist('p1',b.id,true);BlacklistPresets.openManageModal();});
const name=page.locator('[data-bl-rename]');await name.fill('검토 제외');await name.press('Tab');
assert.equal(await page.evaluate(()=>_d.aico_filter_presets[0].name),'프리셋 · 검토 제외');
await page.getByRole('button',{name:'이력',exact:true}).click();await page.getByText('검토 제외',{exact:true}).waitFor();
await page.getByRole('button',{name:'관리로 돌아가기'}).click();await page.getByRole('button',{name:'적용',exact:true}).click();
assert.equal(await page.evaluate(()=>_d.filters.excluded[0]),'T-1');
await page.evaluate(()=>ExcludedStats.openStatsModal());
assert.equal(await page.locator('.aico-stat-kpis article').count(),3);
assert.equal(await page.evaluate(()=>window.BAD),undefined);
await page.getByRole('button',{name:'주간 스냅샷'}).click();await page.getByRole('button',{name:'지금 저장'}).click();
assert.equal(await page.locator('.aico-snapshot-list article').count(),1);
await page.getByRole('button',{name:'CSV 내보내기'}).click();assert.ok(await page.evaluate(()=>_downloads.at(-1)[1].charCodeAt(0)===65279));
await page.evaluate(()=>ColorThemes.openThemesModal());
assert.equal(await page.locator('.aico-theme-grid article').count(),5);
await page.locator('[data-theme="theme-neon"]').click();assert.equal(await page.evaluate(()=>ColorThemes.getActiveThemeId()),'theme-neon');
await page.getByRole('button',{name:'색상 조정'}).click();
await page.locator('[data-color="permission"]').evaluate(input=>{input.value='#123456';input.dispatchEvent(new Event('change',{bubbles:true}));});
assert.equal(await page.evaluate(()=>CategoryColors.getColor('permission')),'#123456');
await page.getByRole('button',{name:'테마 선택'}).click();
await page.locator('[data-theme-name]').fill('테스트 테마');await page.getByRole('button',{name:'저장',exact:true}).click();
assert.equal(await page.locator('.aico-theme-grid article').count(),6);
await page.getByRole('button',{name:'내보내기',exact:true}).click();assert.equal(await page.evaluate(()=>JSON.parse(_downloads.at(-1)[1]).schema),'aico-color-themes');
assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
await page.keyboard.press('Escape');assert.equal(await page.locator('[role=dialog]').count(),0);
assert.deepEqual(errors,[]);console.log('Chromium mobile stats UI PASS: blacklist save/link/rename/history/apply, statistics/snapshot/CSV, theme/hex/custom/JSON, XSS escape, ESC, overflow.');
}finally{await browser.close();}
})().catch(e=>{console.error(e);process.exit(1)});
