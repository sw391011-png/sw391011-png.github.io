/* Start a local static server at the repository root, then run with Playwright installed.
 * GRANT_TEST_URL and CHROMIUM_PATH are optional. No third-party requests are sent. */
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const { chromium } = require('playwright');

(async () => {
  const url = process.env.GRANT_TEST_URL || 'http://127.0.0.1:8742/grant-radar/';
  const browser = await chromium.launch({executablePath: process.env.CHROMIUM_PATH || '/usr/bin/chromium', args:['--no-sandbox']});
  try {
    const page = await browser.newPage({ viewport:{width:390,height:844}, isMobile:true, hasTouch:true, acceptDownloads:true });
    const errors=[];
    page.on('pageerror', error => errors.push(error.message));
    await page.route('**/*',route=>route.request().url().startsWith(new URL(url).origin + '/') ? route.continue() : route.abort());
    await page.clock.setFixedTime(new Date('2026-12-20T12:00:00+09:00'));
    await page.goto(url);
    const card = id => page.locator('.card[data-id="' + id + '"]');
    const voucher = card('voucher-2026');
    const yecheon = card('yecheon-2027');
    assert.equal(await page.locator('#noticeList .card').count(),24);
    assert.equal((await card('suncheon-ai-saas').locator('.dday').innerText()), '예산·접수 확인');
    assert.equal((await yecheon.locator('.dday').innerText()),'접수 상태 확인');
    assert.match(await yecheon.innerText(),/마감 시각 원문 확인/);
    assert.doesNotMatch(await page.locator('#resultSummary').innerText(),/상한 합계|한도 합계/);
    assert.equal(await page.locator('#proContact').count(),0);
    await page.locator('#regionChips [data-val="경북"]').click();
    await page.getByText('사업장과 바우처 조건 더 정확히 보기 (선택)',{exact:true}).click();
    await page.locator('#citySelect').selectOption('other');
    assert.equal(await yecheon.count(),0);
    await page.locator('#citySelect').selectOption('예천군');
    assert.equal(await yecheon.count(),1);
    await page.locator('#ageChips [data-val="a1"]').click();
    assert.equal(await voucher.count(),1);
    await page.locator('#openedInput').fill('2025-12-30');
    assert.equal(await voucher.count(),1);
    await page.locator('#openedInput').fill('2026-01-01');
    assert.equal(await voucher.count(),0);
    await page.locator('#openedInput').fill('2025-12-30');
    const revenue = page.locator('#revenue2025Input');
    const setMoney = async v => { await revenue.fill(v); await revenue.press('Tab'); };
    for (const [value,expected] of [['0',0],['104000000',0],['103999999',1]]) {
      await setMoney(value);
      assert.equal(await voucher.count(),expected);
    }
    await voucher.getByRole('button',{name:'자세히 보기'}).click();
    await page.getByRole('button',{name:'관심 공고 저장',exact:true}).click();
    await page.getByRole('button',{name:'신청 완료 체크',exact:true}).click();
    const downloadNext = page.waitForEvent('download');
    await page.getByRole('button',{name:'마감 달력 파일',exact:true}).click();
    const download = await downloadNext;
    const ics = await fs.readFile(await download.path(),'utf8');
    assert.equal(download.suggestedFilename(),'voucher-2026-deadline.ics');
    assert.match(ics,/DTSTART:20261231T090000Z/);
    assert(ics.split('\r\n').every(line=>Buffer.byteLength(line)<=75));
    await page.keyboard.press('Escape');
    await page.reload();
    await page.locator('#savedOnly').check();
    assert.equal(await page.locator('#noticeList .card').count(),1);
    assert.match(await voucher.innerText(),/신청 완료 체크됨/);
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),390);
    await page.clock.setFixedTime(new Date('2026-12-31T18:00:00+09:00'));
    await page.reload();
    assert.equal(await voucher.count(),0);
    await page.locator('#showExpired').check();
    assert.equal((await voucher.locator('.dday').innerText()),'마감');
    await page.clock.setFixedTime(new Date('2026-12-01T12:00:00+09:00'));
    await page.reload();
    assert.equal((await card('detailpage-2026-6').locator('.dday').innerText()),'접수 예정');
    assert.deepEqual(errors,[]);
    console.log('PASS: 390px mobile, municipality filter, voucher date/revenue bounds, future/budget/cutoff states, save/reload, ICS and no JS errors');
  } finally { await browser.close(); }
})().catch(e=>{console.error(e);process.exitCode=1;});
