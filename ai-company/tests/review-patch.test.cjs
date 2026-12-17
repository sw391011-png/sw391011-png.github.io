'use strict';
const assert = require('node:assert/strict');
const { readFileSync, writeFileSync } = require('node:fs');
const { resolve } = require('node:path');
const { execFileSync } = require('node:child_process');
const { runInNewContext } = require('node:vm');
const action = require('../review-patch.js');
const ROOT = resolve(__dirname, '../..');
const sha = 'a'.repeat(40);
const pr = 'https://github.com/sw391011-png/sw391011-png.github.io/pull/25';
const exact = { mine: true, login: 'sw391011-png', text: '[검수 요청] @제미나이 ' + pr };
const room = { number: 1, title: '랭킹킹방' };

async function main() {
  assert.equal(action.supports(room, exact), true);
  assert.equal(action.supports(room, { ...exact, text: '[검수 요청] @제미나이 sw391011-png/sw391011-png.github.io#25' }), true);
  for (const message of [{...exact, mine:false}, {...exact, login:'not-owner'}, {...exact, text:exact.text.replace('github.com','github.com.evil.test')}, {...exact, text:exact.text.replace('/25','/26')}, {...exact, text:exact.text+'\n임의 명령'}]) {
    assert.equal(action.supports(room, message), false);
  }
  assert.equal(action.supports({number:2,title:'동화방'}, exact), false);

  const known = { 'rankingking/widget/daiso-top5.html': "        var href = SITE + '#m=daiso&t=' + tabKey;\n",
    'rankingking/tools/build_static.py': "        '<h2>산타 — 예산별 오늘 1등 (1만 / 3만 / 7만)</h2>'\n",
    'rankingking/season/christmas.html': '    <h2>산타 — 예산별 오늘 1등 (1만 / 3만 / 7만)</h2>\n' };
  async function fetchFixture(url, opts) {
    assert.deepEqual(opts, {method:'GET',credentials:'omit',cache:'no-store'});
    if (url.includes('api.github.com')) return {ok:true,json:async()=>({object:{sha}})};
    const prefix = 'https://raw.githubusercontent.com/sw391011-png/sw391011-png.github.io/' + sha + '/';
    assert.ok(url.startsWith(prefix));
    assert.ok(Object.hasOwn(known, url.slice(prefix.length)));
    return {ok:true,text:async()=>known[url.slice(prefix.length)]};
  }
  const first = await action.build(fetchFixture);
  assert.equal(first.base, sha);
  assert.equal(first.patch.match(/^diff --git/gm).length, 3);
  assert.match(first.patch, /SITE \+ utm \+ '#m/);

  for (const path of Object.keys(known)) known[path] = known[path].replace("SITE + '#m", "SITE + utm + '#m").replace('(1만 / 3만 / 7만)', '(1만 원 이하 / 3만 원대 / 7만 원대)');
  assert.equal((await action.build(fetchFixture)).patch, '');
  known['rankingking/tools/build_static.py'] = 'unexpected\n';
  await assert.rejects(action.build(fetchFixture), /예상과 달라서/);
  await assert.rejects(action.build(async () => ({ ok: false, status: 403 })), /HTTP 403/);

  // 실제 앱과 같은 렌더러에서 본인 글에만 버튼이 나타나는지 확인합니다.
  const window = { RankingKingReviewPatch: action };
  const context = { window, navigator: {}, document: { readyState:'loading', addEventListener(){} },
    localStorage: { getItem(){ return null; }, setItem(){} } };
  runInNewContext(readFileSync(resolve(ROOT,'ai-company/app.js'),'utf8'), context);
  window.__aico.S.room = room;
  assert.match(window.__aico.messageHtml(exact), /검토용 수정안 받기/);
  assert.doesNotMatch(window.__aico.messageHtml({...exact,mine:false}), /검토용 수정안 받기/);

  if (process.argv.includes('--real-source')) {
    for (const path of Object.keys(known)) known[path] = readFileSync(resolve(ROOT,path),'utf8');
    const actual = await action.build(fetchFixture);
    const patch = resolve(ROOT, '.git/review-patch-test-output.patch');
    writeFileSync(patch, actual.patch);
    if (actual.patch) execFileSync('git', ['apply', '--check', patch], {cwd:ROOT});
    console.log('Real repository source: valid git patch, or already fully applied.');
  }
  console.log('Review patch tests passed.');
}
main().catch(e => {console.error(e); process.exitCode = 1;});
