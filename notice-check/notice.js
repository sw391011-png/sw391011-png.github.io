'use strict';
const tags = {dates:'일정', eligibility:'자격', docs:'서류', process:'신청·문의'};
const sDate = /(?:(?:20\d{2}년\s*)?\d{1,2}월\s*\d{1,2}일|20\d{2}\s*[.\/-]\s*\d{1,2}\s*[.\/-]\s*\d{1,2}|\b\d{1,2}\s*[.\/-]\s*\d{1,2}\b|\d{1,2}:\d{2}|상시모집|선착순|예산\s*소진|마감일까지)/;
const patterns = {
  dates: /신청기간|접수기간|모집기간|제출기간|접수\s*일정|모집\s*일정|마감|발표|접수일|신청일|심사일|일정/,
  eligibility: /신청자격|지원자격|지원대상|신청대상|모집대상|대상자|자격조건|거주자|주민등록|소득|만\s*\d{1,2}\s*세|제외대상|신청\s*불가/,
  docs: /제출서류|구비서류|필수서류|준비서류|신청서|증명서|등본|초본|신분증|동의서|증빙|사본|확인서|명세서/,
  process: /신청방법|접수방법|제출방법|온라인\s*신청|방문\s*접수|접수처|문의처|담당부서|이메일|전화\s*문의|문의\s*:/
};
function fragmentId(tag, line) {
  let h = 2166136261;
  for (const char of tag + '\n' + line) { h ^= char.codePointAt(0); h = Math.imul(h, 16777619); }
  return tag + '-' + (h >>> 0).toString(36);
}
function extract(raw) {
  const found = [], seen = new Set();
  let scope = null;
  for (const [i, line] of String(raw).slice(0, 45000).split(/\r?\n/).entries()) {
    const excerpt = line.trim();
    if (!excerpt) continue;
    const title = excerpt.replace(/[\s\[\]【】<>:·•※\-–—]/g, '').replace(/^\d+[.)]?/, '');
    const heading = {지원자격:'eligibility', 지원대상:'eligibility', 신청자격:'eligibility', 신청대상:'eligibility', 모집대상:'eligibility', 제출서류:'docs', 구비서류:'docs', 필수서류:'docs', 신청기간:'dates', 접수기간:'dates', 모집기간:'dates', 모집일정:'dates', 접수일정:'dates', 신청방법:'process', 접수방법:'process', 문의처:'process'}[title];
    if (heading) { scope = {tag:heading, left:8}; continue; }
    if (/^(?:\[[^\]]+\]|【[^】]+】|\d+[.)]\s*[가-힣\s]{2,16})$/.test(excerpt)) scope = null;
    const cats = [];
    if (sDate.test(excerpt) && (patterns.dates.test(excerpt) || scope?.tag === 'dates' || excerpt.length < 110)) cats.push('dates');
    if (patterns.eligibility.test(excerpt) && !(scope?.tag === 'docs' && patterns.docs.test(excerpt))) cats.push('eligibility');
    if (patterns.docs.test(excerpt)) cats.push('docs');
    if (patterns.process.test(excerpt)) cats.push('process');
    if (!cats.length && scope?.left && (/^[\s•·○●※\-–—\d]/.test(excerpt) || excerpt.length <= 150)) cats.push(scope.tag);
    if (scope && --scope.left <= 0) scope = null;
    for (const tag of new Set(cats)) {
      const id = fragmentId(tag, excerpt);
      if (seen.has(id)) continue;
      seen.add(id);
      found.push({id, tag, excerpt, line:i + 1, done:false, memo:'', manual:false});
      if (found.length >= 100) return found;
    }
  }
  return found;
}

const DATE_TOKEN = /(?:(20\d{2})\s*[년.\/-]\s*)?(\d{1,2})\s*[월.\/-]\s*(\d{1,2})\s*일?(?:\s*\([^)]{0,8}\))?\s*(?:(?:오전|오후)?\s*(\d{1,2})\s*(?::|시)\s*(\d{1,2})?\s*분?)?/g;
function tokensIn(line) {
  const out = [];
  DATE_TOKEN.lastIndex = 0;
  let m;
  while ((m = DATE_TOKEN.exec(line))) {
    if (!m[2] || !m[3]) continue;
    const mo = Number(m[2]), da = Number(m[3]);
    if (mo < 1 || mo > 12 || da < 1 || da > 31) continue;
    let hh = m[4] ? Number(m[4]) : null, mi = m[5] ? Number(m[5]) : 0;
    if (hh !== null && (hh > 24 || mi > 59)) { hh = null; mi = 0; }
    out.push({y:m[1] ? Number(m[1]) : null, mo, da, hh, mi, idx:m.index, raw:m[0]});
  }
  return out;
}
function findDeadline(raw) {
  const now = new Date();
  const lines = String(raw).slice(0, 45000).split(/\r?\n/).map(s => s.trim()).filter(Boolean);
  const picked = [];
  for (const line of lines) {
    if (/발표|심사\s*결과|선정\s*결과/.test(line) && !/접수|신청/.test(line)) continue;
    if (!/(신청|접수|모집|공모|제출)[^.\n]{0,20}(기간|일정|마감)|마감일|접수일|까지/.test(line)) continue;
    const tk = tokensIn(line);
    if (tk.length) picked.push(...tk);
    if (picked.length >= 6) break;
  }
  if (!picked.length) return null;
  const withYear = picked.map(t => {
    if (t.y) return t;
    let y = now.getFullYear();
    const guess = new Date(y, t.mo - 1, t.da);
    if (guess.getTime() < now.getTime() - 1000 * 60 * 60 * 24 * 45) y += 1;
    return {...t, y};
  });
  const start = withYear[0], end = withYear.length > 1 ? withYear[withYear.length - 1] : null;
  const at = t => new Date(t.y, t.mo - 1, t.da, t.hh ?? 23, t.hh === null ? 59 : t.mi);
  return {start:{...start, date:at(start)}, end:end ? {...end, date:at(end)} : null};
}

if (typeof module !== 'undefined') module.exports = {extract, fragmentId, findDeadline};

if (typeof document !== 'undefined') {
  const K = 'notice-checklist-browser-v1', $ = id => document.getElementById(id);
  const E = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  let rows = [], cat = 'all', sample = false, generated = false, dirty = false, onlyOpen = false;
  let dismissed = new Set();
  try {
    const v = JSON.parse(localStorage.getItem(K));
    if (v) {
      for (const n of ['title', 'source', 'notice']) $(n).value = v[n] ?? '';
      rows = Array.isArray(v.rows) ? v.rows.filter(i => i && tags[i.tag] && i.id).slice(0, 180) : [];
      sample = !!v.sample; generated = !!v.generated; dirty = !!v.dirty;
      dismissed = new Set(Array.isArray(v.dismissed) ? v.dismissed : []);
    }
  } catch {}
  const validSource = () => {
    try {
      const x = new URL($('source').value.trim());
      return ['https:', 'http:'].includes(x.protocol) && !x.username && !x.password ? x.href : null;
    } catch { return null; }
  };
  let timer;
  function save() {
    clearTimeout(timer);
    try {
      localStorage.setItem(K, JSON.stringify({rows, sample, generated, dirty, dismissed:[...dismissed], title:$('title').value, source:$('source').value, notice:$('notice').value}));
      $('saved').textContent = '이 브라우저에 저장됨';
    } catch { $('saved').textContent = '이 브라우저에서 저장하지 못했어요. 내려받기로 남길 수 있어요.'; }
  }
  function fmtDate(t) {
    if (!t) return '';
    const w = ['일', '월', '화', '수', '목', '금', '토'][t.date.getDay()];
    const pad = n => String(n).padStart(2, '0');
    return t.y + '.' + pad(t.mo) + '.' + pad(t.da) + '(' + w + ')' + (t.hh === null ? '' : ' ' + pad(t.hh) + ':' + pad(t.mi));
  }
  function drawDeadline() {
    const box = $('deadline');
    const dl = findDeadline($('notice').value);
    if (!dl || (!dl.start && !dl.end)) { box.hidden = true; box.replaceChildren(); return; }
    box.hidden = false;
    const head = document.createElement('div');
    head.className = 'dl-head';
    head.append(Object.assign(document.createElement('b'), {textContent:'접수 일정 후보'}));
    const end = dl.end || dl.start;
    const now = new Date();
    const dayMs = 86400000;
    const diff = Math.round((new Date(end.date.getFullYear(), end.date.getMonth(), end.date.getDate()).getTime() - new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime()) / dayMs);
    let label = '', cls = 'dday';
    if (end.y >= 2090) { label = '예시 날짜'; }
    else if (diff < 0) { label = '마감일이 지났어요'; cls += ' over'; }
    else if (diff === 0) { label = '오늘 마감'; cls += ' soon'; }
    else if (diff <= 7) { label = '마감까지 ' + diff + '일'; cls += ' soon'; }
    else label = '마감까지 ' + diff + '일';
    head.append(Object.assign(document.createElement('span'), {className:cls, textContent:label}));
    const p = document.createElement('p');
    p.textContent = (dl.start ? '시작 ' + fmtDate(dl.start) : '') + (dl.end ? (dl.start ? ' ~ ' : '') + '마감 ' + fmtDate(dl.end) : '');
    const note = document.createElement('p');
    note.className = 'dl-note';
    note.textContent = '본문에서 날짜를 읽어 추정한 값이에요. 변경 공고·추가 접수는 원문에서 다시 확인하세요.';
    box.replaceChildren(head, p, note);
  }
  function counts() {
    const c = {all:rows.length, dates:0, eligibility:0, docs:0, process:0};
    for (const r of rows) c[r.tag]++;
    return c;
  }
  function meta() {
    const done = rows.filter(i => i.done).length;
    $('progress').textContent = rows.length ? done + ' / ' + rows.length + ' 확인' : '항목 없음';
    $('result-note').textContent = (sample ? '가상 예시 · 실제 공고가 아닙니다. ' : '') + (dirty ? '원문이 바뀌었어요. 이전 항목을 확인한 뒤 다시 찾아보세요.' : generated ? (rows.length ? '뽑힌 문장을 원문과 비교하고, 필요한 항목을 직접 추가하세요.' : '뽑힌 항목이 없어요. 다른 줄을 붙여넣거나 직접 추가하세요.') : '공고를 붙여넣고 ‘체크 항목 찾기’를 눌러보세요. 직접 추가할 수도 있어요.');
    $('download').disabled = $('copy-list').disabled = !rows.length;
    $('original').innerHTML = validSource() ? '<p class="orig"><a target="_blank" rel="noopener noreferrer" href="' + E(validSource()) + '">공고 원문 열기</a></p>' : '';
    drawDeadline();
  }
  function draw() {
    meta();
    const c = counts();
    document.querySelectorAll('[data-cat]').forEach(t => {
      t.setAttribute('aria-pressed', String(t.dataset.cat === cat));
      const n = c[t.dataset.cat];
      t.textContent = (t.dataset.cat === 'all' ? '전체' : tags[t.dataset.cat]);
      const badge = document.createElement('span');
      badge.className = 'n';
      badge.textContent = String(n);
      t.append(badge);
    });
    const shown = rows.filter(r => (cat === 'all' || r.tag === cat) && (!onlyOpen || !r.done));
    $('list-status').textContent = onlyOpen ? '확인 안 한 ' + shown.length + '개만 보는 중' : '';
    $('items').innerHTML = shown.length ? shown.map(r => `<article class="card ${r.done ? 'checked' : ''}" data-id="${E(r.id)}"><p class="meta">${tags[r.tag]} · ${r.manual ? '직접 추가' : '원문 ' + r.line + '번째 줄'}</p><div class="row"><label class="check"><input type="checkbox" data-done ${r.done ? 'checked' : ''}> 확인했어요</label><button type="button" data-remove aria-label="항목 제외">빼기</button></div><p class="excerpt">${E(r.excerpt)}</p><label class="meta">내 확인 메모<input class="memo" maxlength="300" data-memo value="${E(r.memo)}" placeholder="예: 담당자에게 발급일 확인"></label></article>`).join('') : '<p class="no-rows">' + (rows.length ? '이 분류에서 확인할 항목이 없어요.' : '아직 항목이 없어요. 공고를 붙여넣고 찾아보세요.') + '</p>';
  }
  for (const n of ['title', 'source', 'notice']) $(n).addEventListener('input', () => {
    if (n === 'notice') { if (generated) dirty = true; drawDeadline(); }
    meta();
    clearTimeout(timer);
    timer = setTimeout(save, 200);
  });
  window.addEventListener('pagehide', () => { if (timer) save(); });
  function run() {
    const raw = $('notice').value.trim();
    if (!raw) { $('input-status').textContent = '먼저 공고 본문을 붙여넣어 주세요.'; $('notice').focus(); return; }
    const previous = new Map(rows.map(r => [r.id, r]));
    const next = extract($('notice').value).filter(r => !dismissed.has(r.id)).map(r => previous.has(r.id) ? {...r, done:previous.get(r.id).done, memo:previous.get(r.id).memo} : r);
    rows = [...next, ...rows.filter(r => r.manual)];
    cat = 'all'; onlyOpen = false; $('only-open').checked = false;
    generated = true; dirty = false;
    draw(); save();
    $('input-status').textContent = '원문에서 ' + next.length + '개 후보를 찾았어요. 마감일 후보도 함께 확인하세요.';
    $('results').scrollIntoView({block:'start', behavior:'auto'});
  }
  $('extract').onclick = run;
  document.querySelector('.tabs').onclick = e => {
    const t = e.target.closest('[data-cat]');
    if (t) { cat = t.dataset.cat; draw(); }
  };
  $('only-open').onchange = () => { onlyOpen = $('only-open').checked; draw(); };
  $('items').onclick = e => {
    if (!e.target.matches('[data-remove]')) return;
    const id = e.target.closest('.card').dataset.id;
    const ix = rows.findIndex(r => r.id === id);
    if (ix < 0) return;
    if (!rows[ix].manual) dismissed.add(id);
    rows.splice(ix, 1);
    draw(); save();
    $('progress').setAttribute('tabindex', '-1');
    $('progress').focus();
  };
  $('items').addEventListener('input', e => {
    const t = e.target, r = rows.find(x => x.id === t.closest('.card')?.dataset.id);
    if (!r) return;
    if (t.matches('[data-done]')) { r.done = t.checked; t.closest('.card').classList.toggle('checked', r.done); meta(); if (onlyOpen) draw(); }
    else if (t.matches('[data-memo]')) r.memo = t.value;
    else return;
    save();
  });
  $('add').onclick = () => {
    const text = $('add-text').value.trim();
    if (!text) { $('add-text').focus(); return; }
    if (rows.length >= 180) { $('saved').textContent = '직접 추가 항목 한도에 도달했어요.'; return; }
    const tag = $('add-cat').value;
    rows.push({id:'manual-' + Date.now() + Math.random().toString(36).slice(2), tag, excerpt:text, line:0, done:false, memo:'', manual:true});
    $('add-text').value = '';
    cat = 'all'; draw(); save();
  };
  function wipe() {
    rows = []; sample = false; generated = false; dirty = false; dismissed.clear(); cat = 'all';
    onlyOpen = false; $('only-open').checked = false;
    for (const n of ['title', 'source', 'notice']) $(n).value = '';
  }
  $('clear').onclick = () => {
    if (($('notice').value || rows.length) && !confirm('이 브라우저의 공고와 체크리스트를 지울까요?')) return;
    wipe(); draw(); save();
    $('input-status').textContent = '새 공고를 붙여넣을 수 있어요.';
    $('notice').focus();
  };
  function sampleText() {
    const base = new Date();
    const at = n => new Date(base.getFullYear(), base.getMonth(), base.getDate() + n);
    const f = x => x.getFullYear() + '년 ' + (x.getMonth() + 1) + '월 ' + x.getDate() + '일';
    return '[가상 예시입니다. 실제 모집 공고가 아닙니다.]\n'
      + '신청기간: ' + f(at(2)) + ' 09:00 ~ ' + f(at(8)) + ' 18:00\n'
      + '선정 발표: ' + f(at(15)) + ' 예정\n'
      + '[지원자격]\n○ 예시동 거주자 중 만 19세 이상\n○ 이전 기수 수료자는 신청 불가\n'
      + '[제출서류]\n- 참가 신청서 1부\n- 개인정보 동의서 1부\n- 거주 확인서 1부 (발급 기준일은 별도 안내)\n'
      + '[신청방법]\n온라인 신청: 예시 공고의 신청 양식으로 접수\n문의처: 실제 운영 기관 없는 가상 예시';
  }
  $('sample').onclick = () => {
    if (!sample && ($('notice').value || rows.length) && !confirm('현재 입력을 지우고 가상 예시를 불러올까요?')) return;
    wipe(); sample = true;
    $('title').value = '가상 예시 · 동네 기록학교 1기';
    $('notice').value = sampleText();
    run();
  };
  const listText = () => [sample ? '가상 예시 · 실제 공고 아님' : '공고 체크리스트', $('title').value.trim(), validSource() || '', '체크는 지원 자격 충족을 의미하지 않습니다.', '', ...rows.map(r => [r.done ? '[x]' : '[ ]', tags[r.tag], r.manual ? '직접 추가' : '원문 ' + r.line + '번째 줄', r.excerpt, r.memo ? ' / 메모: ' + r.memo : ''].join(' '))].join('\n');
  $('copy-list').onclick = async () => {
    const text = listText();
    clearTimeout(timer);
    try { await navigator.clipboard.writeText(text); clearTimeout(timer); $('saved').textContent = '체크리스트를 복사했어요. 메모장에 붙여넣으세요.'; }
    catch {
      const a = document.createElement('textarea');
      a.value = text; a.setAttribute('readonly', ''); a.setAttribute('aria-label', '복사할 체크리스트');
      a.style.width = '100%'; a.style.minHeight = '140px'; a.style.marginTop = '8px'; a.style.fontSize = '.92rem';
      $('saved').after(a); a.focus(); a.select();
      clearTimeout(timer);
      $('saved').textContent = '아래 상자에서 직접 복사해 주세요.';
    }
  };
  $('download').onclick = () => {
    const url = URL.createObjectURL(new Blob([listText()], {type:'text/plain;charset=utf-8'}));
    const a = document.createElement('a');
    a.href = url; a.download = '공고-체크리스트.txt';
    document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  $('print').onclick = () => {
    const prev = onlyOpen;
    if (prev) { onlyOpen = false; draw(); }
    window.print();
    if (prev) setTimeout(() => { onlyOpen = true; $('only-open').checked = true; draw(); }, 300);
  };
  draw();
}
