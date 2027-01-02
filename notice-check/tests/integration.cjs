const assert=require('node:assert/strict');
const {chromium}=require(process.env.PLAYWRIGHT_PATH||'playwright');
const base=process.env.NOTICE_TEST_URL||'http://127.0.0.1:8765/notice-check/';
(async()=>{
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',headless:true,args:['--no-sandbox']});
let count=0; const check=(v,m)=>{assert.ok(v,m);count++};
const context=await browser.newContext({viewport:{width:320,height:900},acceptDownloads:true});
await context.route('**/*',r=>r.request().url().startsWith(base)||r.request().url().startsWith('blob:')?r.continue():r.abort());
const page=await context.newPage(), errors=[];page.on('pageerror',e=>errors.push(e.message));page.on('dialog',d=>d.accept());
await page.goto(base);await page.locator('#new-notice').waitFor();
check(await page.locator('#dashboard-kpi .kpi').count()===4,'KPI');check(await page.getByText('첫 공고를 추가해보세요').isVisible(),'empty state');
await page.locator('#new-notice').click();await page.locator('#title').fill('검수용 공고');await page.locator('#source').fill('https://example.org/notice?utm_source=test');await page.locator('#cleanUrl').click();check(await page.locator('#source').inputValue()==='https://example.org/notice','URL cleaning');
const days=await page.evaluate(()=>{const d=n=>{const x=new Date();x.setDate(x.getDate()+n);return NoticeStore.dayKey(+x)};return[d(0),d(3)]});
await page.locator('#notice').fill('신청기간: '+days[0]+' 09:00 ~ '+days[1]+' 18:00\n지원자격: 만 19세 이상\n제출서류: 신청서 1부\n문의처: 기관 문의');
await page.locator('#extract').click();check(await page.locator('#items .card').count()>=3,'extract');check(await page.locator('#eligTable .elig-row').count()>=1,'qualification');check(await page.locator('#editor-day').inputValue()===days[1],'deadline candidate');check(!await page.locator('#editor-confirm').isChecked(),'confirmation required');
await page.locator('#editor-confirm').check();await page.locator('#editor-org').fill('검수 기관');await page.locator('#items input[data-done]').first().check();await page.locator('#items input[data-memo]').first().fill('기존 메모');await page.locator('#store-notice').click();
check(await page.locator('#notice-dashboard').isVisible(),'saved -> dashboard');check(await page.locator('.notice-card').count()===1,'one card');
check(await page.locator('#dashboard-due-banner').isVisible(),'due banner');check(await page.locator('#dashboard-due-banner').evaluate(e=>e.classList.contains('is-urgent')),'urgent');
const stored=await page.evaluate(()=>NoticeStore.loadNotices());const id=stored.notices[0].id, item=stored.notices[0].items[0];check(item.checked&&item.note==='기존 메모'&&item.source==='extracted','original checklist preserved');
await page.locator('.notice-card button[data-action=open]').last().click();check(await page.locator('#notice-detail').isVisible(),'detail');
await page.locator('#d-title').fill('수정 공고');await page.locator('#detail-items [data-f=note]').first().fill('수정 메모');await page.locator('#detail-items [data-f=category]').first().selectOption('other');
await page.locator('[data-act=add-item]').click();await page.locator('#detail-items [data-f=text]').last().fill('직접 항목');await page.locator('[data-act=add-qual]').click();await page.locator('#detail-quals [data-q=label]').last().fill('추가 자격');await page.locator('#detail-quals [data-q=evidence]').last().fill('공고 근거');await page.locator('#detail-quals [data-q=myCondition]').last().fill('내 조건');await page.locator('#detail-quals .detail-row').last().locator('[data-verdict=met]').click();await page.locator('[data-act=save]').click();
check(await page.locator('#notice-detail').isVisible(),'save remains detail');const edit=await page.evaluate(i=>NoticeStore.getNotice(i),id);check(edit.title==='수정 공고','title saved');check(edit.items[0].id===item.id&&edit.items[0].source===item.source&&edit.items[0].note==='수정 메모','id source preserve');check(edit.items.at(-1).source==='manual'&&edit.qualifications.at(-1).verdict==='met','new items');
const dlP=page.waitForEvent('download');await page.locator('[data-act=ics]').click();const dl=await dlP;const fs=require('fs');const ics=fs.readFileSync(await dl.path(),'utf8');check(ics.includes('TRIGGER:-P3D')&&ics.includes('TRIGGER:-P1D')&&ics.includes('DTSTART:'),'ICS alarms');
await page.locator('[data-act=back]').click();await page.locator('[data-action=duplicate]').click();check(await page.locator('.notice-card').count()===2,'duplicate');await page.locator('#notice-search').fill('nothing-not-found');await page.waitForTimeout(250);check(await page.getByText('검색 결과가 없습니다').isVisible(),'search no result');await page.locator('[data-action=reset]').click();check(await page.locator('.notice-card').count()===2,'reset search');
await page.locator('[data-filter=due]').click();check(await page.locator('.notice-card').count()===2,'due filter');await page.locator('[data-filter=all]').click();await page.locator('#notice-sort').selectOption('title');
await page.locator('#theme-toggle').click();const theme=await page.locator('html').getAttribute('data-theme');check(['dark','light'].includes(theme),'theme');
await page.locator('#backup-toggle').click();const expP=page.waitForEvent('download');await page.locator('#backup-export').click();const backup=fs.readFileSync(await(await expP).path(),'utf8');const parsed=JSON.parse(backup);check(parsed.schema==='notice-check-backup'&&Object.keys(parsed.data).includes('notice_check_notices'),'export backup');
check(await page.evaluate(b=>{const x=NoticeBackup.parseImport(b);NoticeBackup.applyImport(x,'merge');return NoticeStore.loadNotices().notices.length},backup)===2,'merge no duplicates');
await page.locator('dialog [data-close]').click();
const backupCheck=await page.evaluate(async b=>{
 const original=NoticeStore.loadNotices();const parsed=NoticeBackup.parseImport(b);const before=original.notices.length;
 NoticeStore.createNotice({title:'외부 주입 아님',rawText:'테스트'});NoticeBackup.applyImport(parsed,'overwrite');
 const ok=NoticeStore.loadNotices().notices.length===before;const malicious=JSON.parse(b);malicious.data.notice_check_notified='{}';malicious.data.notice_check_notices_backup='{}';malicious.data['unrelated']='x';const cleaned=NoticeBackup.parseImport(JSON.stringify(malicious));return ok&&!('notice_check_notified'in cleaned)&&!('notice_check_notices_backup'in cleaned)&&!('unrelated'in cleaned);
},backup);check(backupCheck,'overwrite and exclude');
await page.locator('#notif-toggle').click();check(await page.getByText(/앱을 완전히 종료하면 알림을 보장하지/).isVisible(),'browser limits');await page.locator('dialog [data-close]').click();
check(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'320px no overflow');
check(await page.evaluate(()=>[...document.querySelectorAll('#notice-dashboard button,.app-header button')].filter(e=>e.getClientRects().length).every(e=>e.getBoundingClientRect().height>=44)),'44px targets');
await page.evaluate(()=>{document.querySelectorAll('.toast').forEach(x=>x.remove());scrollTo(0,0)});await page.screenshot({path:'/tmp/notice-dashboard.png',fullPage:true});
await page.reload();check(await page.locator('.notice-card').count()===2,'reload persistence');
await page.evaluate(async()=>{await navigator.serviceWorker.ready;});await page.waitForFunction(()=>!!navigator.serviceWorker.controller,{timeout:10000});
await context.setOffline(true);await page.reload({waitUntil:'domcontentloaded'});await page.locator('#notice-list .notice-card').first().waitFor();check(await page.locator('.notice-card').count()===2,'offline reload');check(await page.locator('#online-status').textContent()==='오프라인 · 기기 저장','offline status');await context.setOffline(false);
await page.setViewportSize({width:1440,height:900});check(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'desktop no overflow');await page.evaluate(()=>scrollTo(0,0));await page.screenshot({path:'/tmp/notice-desktop.png'});
check(errors.length===0,'console errors '+errors.join(';'));
await context.close();
// Actual legacy key fixture; no user data.
const old=await browser.newContext({viewport:{width:390,height:844}});await old.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
await old.addInitScript(()=>{if(!sessionStorage.seed){sessionStorage.seed='1';localStorage.setItem('notice-checklist-browser-v1',JSON.stringify({title:'기존 공고',source:'https://example.org',notice:'마감일: 2027-01-05 18:00',rows:[{id:'old-1',tag:'docs',excerpt:'신청서',done:true,memo:'메모',manual:false,line:3}],elig:[{id:'old-q',item:'나이',mine:'30세',basis:'만 19세',result:'ok'}],submittedAt:'2026-12-20T00:00:00Z'}));}});
const lp=await old.newPage();lp.on('dialog',d=>d.accept());await lp.goto(base);await lp.locator('.notice-card').waitFor();check(await lp.evaluate(()=>{const n=NoticeStore.loadNotices().notices[0];return n.items[0].id==='old-1'&&n.items[0].checked&&n.qualifications[0].verdict==='met'&&n.status==='submitted'&&n.deadline!==null&&!n.deadlineConfirmed&&!!localStorage.getItem(NoticeStore.B)&&!!localStorage.getItem('notice-checklist-browser-v1')}),'legacy migration');
await lp.reload();check(await lp.locator('.notice-card').count()===1,'migration idempotent');
await old.grantPermissions(['notifications'],{origin:new URL(base).origin});
await lp.evaluate(()=>navigator.serviceWorker.ready);
const notif=await lp.evaluate(async()=>{
 const calls=[];const desc=Object.getOwnPropertyDescriptor(Notification,'permission'),old=navigator.serviceWorker.getRegistration;
 Object.defineProperty(Notification,'permission',{configurable:true,value:'granted'});
 navigator.serviceWorker.getRegistration=async()=>({active:true,showNotification:async(title,opts)=>{calls.push({title,opts})}});
 try{
  for(const d of [0,1,2,3]){const dt=new Date();dt.setDate(dt.getDate()+d);dt.setHours(23,59,59,999);NoticeStore.createNotice({title:'민감 정보 미표시 '+d,deadline:+dt,deadlineTime:'23:59',deadlineConfirmed:true});}
  const dt=new Date();dt.setDate(dt.getDate()+3);NoticeStore.createNotice({title:'미확정',deadline:+dt,deadlineConfirmed:false});NoticeStore.createNotice({title:'가상 예시',sample:true,deadline:+dt,deadlineConfirmed:true});
  NoticeStore.writeMany({[NoticeDeadline.EN]:'true'});
  await NoticeDeadline.checkAndNotify();const first=calls.length;await NoticeDeadline.checkAndNotify();
  return {first,permission:NoticeDeadline.getNotifPermission(),supported:NoticeDeadline.isNotifSupported(),enabled:NoticeDeadline.isNotifEnabled(),controller:!!navigator.serviceWorker.controller,second:calls.length,private:calls.every(x=>!x.opts.body.includes('민감')&&new URL(x.opts.data.url).searchParams.has('notice'))};
 }finally{Object.defineProperty(Notification,'permission',desc);navigator.serviceWorker.getRegistration=old}
});
check(notif.first===3&&notif.second===3&&notif.private,'notifications D0 D1 D3 dedup and private '+JSON.stringify(notif));
await lp.evaluate(()=>localStorage.setItem('unrelated-test','keep'));
await lp.locator('#backup-toggle').click();await lp.locator('#backup-reset').click();await lp.locator('#reset-word').fill('초기화');await lp.locator('#reset-final').click();await lp.locator('#new-notice').waitFor();check(await lp.evaluate(()=>NoticeStore.loadNotices().notices.length===0&&localStorage.getItem('unrelated-test')==='keep'&&!localStorage.getItem('notice-checklist-browser-v1')),'two-step reset preserves unrelated');
await old.close();
await browser.close();console.log('PASS '+count+' integration assertions');
})().catch(e=>{console.error(e);process.exit(1)});
