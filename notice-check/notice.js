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
    if(hh!==null && /오후/.test(m[0]) && hh<12)hh+=12;
    if(hh===12 && /오전/.test(m[0]))hh=0;
    if (hh !== null && (hh >= 24 || mi > 59)) { hh = null; mi = 0; }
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

function deadlineCandidate(raw) {
  const candidates=[];
  for(const line of String(raw).slice(0,45000).split(/\r?\n/)){
    if(/발표|심사\s*결과|선정\s*결과/.test(line))continue;
    if(!/(?:신청|접수|모집|공모|제출)\s*(?:기간|일정|마감)|마감일|접수\s*종료/.test(line))continue;
    if(/상시|선착순|예산\s*소진/.test(line))continue;
    const t=tokensIn(line);if(!t.length)continue;
    if(t.length===1&&!/마감|종료|까지/.test(line))continue;
    const end=t[t.length-1];if(!end.y)continue;
    const date=new Date(end.y,end.mo-1,end.da,end.hh??23,end.hh===null?59:end.mi);
    if(date.getFullYear()!==end.y||date.getMonth()!==end.mo-1||date.getDate()!==end.da)continue;
    candidates.push({...end,date});
  }
  const unique=new Map(candidates.map(v=>[+v.date+'|'+v.hh,v]));return unique.size===1?[...unique.values()][0]:null;
}
if(typeof window!=='undefined')window.NoticeExtract={extract,findDeadline,deadlineCandidate};
if (typeof module !== 'undefined') module.exports = {extract, fragmentId, findDeadline, deadlineCandidate};

if (typeof document !== 'undefined') {
  const K = 'notice_check_draft', $ = id => document.getElementById(id);
  const E = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  let rows = [], cat = 'all', sample = false, generated = false, dirty = false, onlyOpen = false;
  let dismissed = new Set();
  let elig = [], submittedAt = '', urlMeta = null;
  try {
    const v = JSON.parse(localStorage.getItem(K));
    if (v) {
      for (const n of ['title', 'source', 'notice']) $(n).value = v[n] ?? '';
      rows = Array.isArray(v.rows) ? v.rows.filter(i => i && Object.hasOwn(tags,i.tag) && typeof i.id==='string').slice(0,180).map(i=>({id:i.id.slice(0,180),tag:i.tag,excerpt:String(i.excerpt??'').slice(0,45000),line:Number.isInteger(i.line)?i.line:0,done:i.done===true,memo:String(i.memo??'').slice(0,300),manual:i.manual===true})) : [];
      sample = !!v.sample; generated = !!v.generated; dirty = !!v.dirty;
      dismissed = new Set(Array.isArray(v.dismissed) ? v.dismissed : []);
      elig = Array.isArray(v.elig) ? v.elig.filter(x => x && x.id).slice(0, 40).map(x => ({id:String(x.id), item:String(x.item||'').slice(0,40), mine:String(x.mine||'').slice(0,80), basis:String(x.basis||'').slice(0,300), result:['ok','check','no'].includes(x.result)?x.result:'check'})) : [];
      submittedAt = typeof v.submittedAt === 'string' ? v.submittedAt : '';
      urlMeta = v.urlMeta && typeof v.urlMeta === 'object' ? v.urlMeta : null;
      $('editor-org').value = v.org || ''; $('editor-priority').value = v.priority || 'normal'; $('editor-day').value = v.day || ''; $('editor-time').value = v.time || ''; $('editor-confirm').checked = !!v.confirmed;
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
    clearTimeout(timer); timer=null;
    try {
      const value=JSON.stringify({org:$('editor-org').value, priority:$('editor-priority').value,day:$('editor-day').value,time:$('editor-time').value,confirmed:$('editor-confirm').checked,rows, elig, submittedAt, urlMeta, sample, generated, dirty, dismissed:[...dismissed], title:$('title').value, source:$('source').value, notice:$('notice').value});
      NoticeStore.writeMany({[K]:value}); updateResume();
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
    box.hidden = false; box.replaceChildren();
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
    box.append(head, p);
    const timeP = document.createElement('p');
    if (end.hh !== null && end.hh !== undefined) {
      timeP.innerHTML = '마감 시각 <span class="dl-time">' + String(end.hh).padStart(2, '0') + ':' + String(end.mi).padStart(2, '0') + '</span> 기준이에요.' +
        (diff === 0 ? ' 오늘 마감이니 오늘 안에 접수·제출을 끝내세요.' : '');
    } else {
      timeP.textContent = '마감 시각은 본문에서 따로 확인하세요. (시각이 적혀 있으면 위 일정에 함께 표시돼요)';
    }
    box.append(timeP);
    const subLabel = document.createElement('label');
    subLabel.className = 'check dl-check';
    const subInput = document.createElement('input');
    subInput.type = 'checkbox'; subInput.id = 'dl-submitted'; subInput.checked = !!submittedAt;
    subLabel.append(subInput, document.createTextNode(' 제출 완료로 표시'));
    if (submittedAt) {
      const tm = document.createElement('span');
      tm.className = 'dl-sub-time';
      const d2 = new Date(submittedAt);
      tm.textContent = d2.toLocaleString('ko-KR', {month:'numeric', day:'numeric', hour:'2-digit', minute:'2-digit'}) + ' 완료';
      subLabel.append(tm);
    }
    subInput.addEventListener('change', () => {
      submittedAt = subInput.checked ? new Date().toISOString() : '';
      save(); drawDeadline(); meta2();
    });
    box.append(subLabel);
    const note = document.createElement('p');
    note.className = 'dl-note';
    note.textContent = '본문에서 날짜를 읽어 추정한 값이에요. 변경 공고·추가 접수는 원문에서 다시 확인하세요.';
    box.append(note);
  }
  /* ── 자격 대조표 ── */
  const RES_LABEL = {ok:'충족', check:'확인 필요', no:'해당 없음'};
  function guessItem(text) {
    const t = String(text || '');
    if (/나이|연령|만\s*\d+세|미성년|청소년|성인/.test(t)) return '나이';
    if (/거주|주민|거주지|관할|지역/.test(t)) return '거주지';
    if (/소득|건강보험|기초생활|차상위|중위/.test(t)) return '소득·가구';
    if (/사업자|예비창업|업력|폐업/.test(t)) return '사업자 여부';
    if (/재학|학생|대학|휴학/.test(t)) return '재학 여부';
    if (/수료|이전|기수|재참여|중복|제외|불가/.test(t)) return '중복·제한';
    if (/농지|경작|스마트팜|귀농/.test(t)) return '농지·경작 여부';
    return t.replace(/^[○●\-•※\s]+/, '').slice(0, 18) || '자격 항목';
  }
  function drawElig() {
    const host = $('eligTable'); if (!host) return;
    if (!elig.length) { host.innerHTML = '<p class="elig-empty">아직 자격 대조 항목이 없어요. 「공고 자격 문장 불러오기」를 누르거나 「+ 대조 항목 직접 추가」를 눌러보세요.</p>'; return; }
    host.innerHTML = elig.map(r => `<div class="elig-row" data-eid="${E(r.id)}">
      <label class="elig-cell">항목<input data-ef="item" maxlength="40" value="${E(r.item)}" aria-label="자격 항목"></label>
      <label class="elig-cell">내 조건<input data-ef="mine" maxlength="80" value="${E(r.mine)}" placeholder="예: 만 31세, 부산 거주" aria-label="내 조건"></label>
      <label class="elig-cell basis">근거 문장(공고 원문)<textarea data-ef="basis" maxlength="300" rows="2" aria-label="근거 문장">${E(r.basis)}</textarea></label>
      <label class="elig-cell">대조 결과<select data-ef="result" aria-label="대조 결과">${['ok','check','no'].map(v => `<option value="${v}"${r.result === v ? ' selected' : ''}>${RES_LABEL[v]}</option>`).join('')}</select></label>
      <button type="button" data-e-remove aria-label="${E(r.item || '대조')} 행 삭제">✕</button>
    </div>`).join("");
  }
  function syncElig() {
    const src = rows.filter(r => r.tag === 'eligibility');
    if (!src.length && !elig.length) {
      elig.push({id:'el-' + Date.now().toString(36) + Math.random().toString(36).slice(2,6), item:'', mine:'', basis:'', result:'check'});
      $('input-status').textContent = '공고에서 자격 문장을 찾지 못해 빈 대조 행을 추가했어요. 직접 적어 보세요.';
    }
    for (const r of src) {
      if (elig.some(x => normBasis(x.basis) === normBasis(r.excerpt))) continue;
      elig.push({id:'el-' + Date.now().toString(36) + Math.random().toString(36).slice(2,6), item:guessItem(r.excerpt), mine:'', basis:r.excerpt, result:'check'});
    }
    if (src.length) $('input-status').textContent = '자격 문장 ' + src.length + '개를 대조표에 넣었어요. 내 조건을 적고 결과를 골라 보세요.';
    drawElig(); save();
  }
  const normBasis = s => String(s || '').replace(/\s+/g, ' ').trim();
  /* ── URL 정리·메타 ── */
  const TRACK = /^(utm_|fbclid$|gclid$|igshid$|mc_cid$|mc_eid$|naver_|smi$|spm$|ref$|referrer$|from$|share$)/i;
  function cleanSourceUrl(raw) {
    let s = String(raw || '').trim();
    if (!s) return '';
    if (!/^https?:\/\//i.test(s)) s = 'https://' + s.replace(/^\/+/, '');
    try {
      const u = new URL(s);
      [...u.searchParams.keys()].forEach(k => { if (TRACK.test(k)) u.searchParams.delete(k); });
      u.hash = '';
      return u.href;
    } catch { return s; }
  }
  function drawUrlMeta() {
    const box = $('url-meta'); if (!box) return;
    const u = validSource();
    if (!urlMeta && !u) { box.hidden = true; box.replaceChildren(); return; }
    box.hidden = false;
    let html = '';
    if (urlMeta) html += '<b>' + E(urlMeta.title || '제목 없음') + '</b>' + (urlMeta.desc ? '<p class="um-desc">' + E(urlMeta.desc) + '</p>' : '') +
      '<p class="um-host">' + E((urlMeta.site || '') + (urlMeta.at ? ' · 가져온 시각 ' + new Date(urlMeta.at).toLocaleString('ko-KR') : '')) + '</p>';
    if (u) {
      const x = new URL(u);
      html += '<p class="um-host">정리된 주소: <b>' + E(x.hostname + x.pathname) + '</b>' + (x.search ? E(x.search) : '') + '</p>';
    }
    box.innerHTML = html;
  }
  function meta2() { drawUrlMeta(); }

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
    drawUrlMeta();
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
    if (n === 'notice') { if (generated) dirty = true; $('editor-confirm').checked=false; drawDeadline(); }
    meta();
    clearTimeout(timer);
    timer = setTimeout(save, 200);
  });
  window.addEventListener('pagehide', () => { if (timer) save(); });
  document.addEventListener('notice:before-reload',()=>{clearTimeout(timer);timer=null;});
  function run() {
    const raw = $('notice').value.trim();
    if (!raw) { $('input-status').textContent = '먼저 공고 본문을 붙여넣어 주세요.'; $('notice').focus(); return; }
    const previous = new Map(rows.map(r => [r.id, r]));
    const next = extract($('notice').value).filter(r => !dismissed.has(r.id)).map(r => previous.has(r.id) ? {...r, done:previous.get(r.id).done, memo:previous.get(r.id).memo} : r);
    rows = [...next, ...rows.filter(r => r.manual)];
    cat = 'all'; onlyOpen = false; $('only-open').checked = false;
    generated = true; dirty = false;
    const end=deadlineCandidate(raw);
    if(!end&&!$('editor-confirm').checked){$('editor-day').value='';$('editor-time').value='';}
    if(end && end.date.getMonth()===end.mo-1 && end.date.getDate()===end.da && end.y<2090 && !$('editor-confirm').checked){
      $('editor-day').value=NoticeStore.dayKey(+end.date);
      $('editor-time').value=end.hh===null?'':String(end.hh).padStart(2,'0')+':'+String(end.mi).padStart(2,'0');
    }
    draw(); syncElig(); save();
    $('input-status').textContent = '원문에서 ' + next.length + '개 후보를 찾았어요. 마감일 후보도 함께 확인하세요.';
    $('results').scrollIntoView({block:'start', behavior:'auto'});
  }
  $('extract').onclick = run;
  document.querySelector('.tabs').onclick = e => {
    const t = e.target.closest('[data-cat]');
    if (t) { cat = t.dataset.cat; draw(); }
  };
  $('only-open').onchange = () => { onlyOpen = $('only-open').checked; draw(); };
  $('eligSync').onclick = syncElig;
  $('eligAdd').onclick = () => {
    if (elig.length >= 40) { $('input-status').textContent = '대조 항목은 40개까지 넣을 수 있어요.'; return; }
    elig.push({id:'el-' + Date.now().toString(36) + Math.random().toString(36).slice(2,6), item:'', mine:'', basis:'', result:'check'});
    drawElig(); elig[elig.length-1] && $('eligTable').querySelector('.elig-row:last-child input')?.focus(); save();
  };
  $('eligTable').addEventListener('input', e => {
    const t = e.target, row = t.closest('.elig-row'); if (!row) return;
    const r = elig.find(x => x.id === row.dataset.eid); if (!r) return;
    const f = t.dataset.ef;
    if (f === 'item' || f === 'mine' || f === 'basis') { r[f] = t.value; save(); }
  });
  $('eligTable').addEventListener('change', e => {
    const t = e.target, row = t.closest('.elig-row'); if (!row) return;
    const r = elig.find(x => x.id === row.dataset.eid); if (!r) return;
    if (t.dataset.ef === 'result') { r.result = t.value; save(); }
  });
  $('eligTable').addEventListener('click', e => {
    const b = e.target.closest('[data-e-remove]'); if (!b) return;
    const row = b.closest('.elig-row'); elig = elig.filter(x => x.id !== row.dataset.eid);
    drawElig(); save();
  });
  $('cleanUrl').onclick = () => {
    const clean = cleanSourceUrl($('source').value);
    if (!clean) { $('url-status').textContent = '먼저 공고 URL을 붙여넣어 주세요.'; return; }
    $('source').value = clean;
    $('url-status').textContent = 'utm 등 추적 파라미터와 #해시를 정리했어요.';
    meta(); save();
  };
  $('fetchMeta').onclick = () => {
    const u=validSource();
    if(!u){$('url-status').textContent='올바른 공고 URL을 입력해 주세요.';return;}
    $('url-status').textContent='공고 주소의 호스트를 확인했어요. 외부 서버로 주소를 전송하지 않습니다. 기관명과 제목은 원문에서 직접 입력하세요.';
    urlMeta={title:'주소 정보 (페이지 본문 미조회)',site:new URL(u).hostname,desc:'',at:new Date().toISOString()};
    if(!$('editor-org').value)$('editor-org').value=new URL(u).hostname;
    meta();save();
  };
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
    elig = []; submittedAt = ''; urlMeta = null; drawElig();
    onlyOpen = false; $('only-open').checked = false;
    for (const n of ['title', 'source', 'notice','editor-org','editor-day','editor-time']) $(n).value = '';
    $('editor-priority').value='normal';$('editor-confirm').checked=false;
    if ($('url-status')) $('url-status').textContent = '';
  }
  $('clear').onclick = () => {
    if (($('notice').value || rows.length) && !confirm('작성 중인 공고만 지울까요? 이미 저장한 공고는 유지됩니다.')) return;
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
  const listText = () => {
    const dl = findDeadline($('notice').value);
    const end = dl && (dl.end || dl.start);
    const out = [sample ? '가상 예시 · 실제 공고 아님' : '공고 체크리스트', $('title').value.trim(), validSource() || ''];
    if (end) out.push('마감 후보: ' + fmtDate(end) + (end.hh !== null ? ' (시각 기준)' : ' (시각 미확인)'));
    out.push('제출 완료: ' + (submittedAt ? new Date(submittedAt).toLocaleString('ko-KR') + ' 완료' : '미완료'));
    out.push('체크는 지원 자격 충족을 의미하지 않습니다.', '');
    rows.forEach(r => out.push([r.done ? '[x]' : '[ ]', tags[r.tag], r.manual ? '직접 추가' : '원문 ' + r.line + '번째 줄', r.excerpt, r.memo ? ' / 메모: ' + r.memo : ''].join(' ')));
    if (elig.length) {
      out.push('', '[자격 대조표]');
      elig.forEach(x => out.push('- ' + (x.item || '항목') + ': 내 조건 ' + (x.mine || '(미입력)') + ' → ' + RES_LABEL[x.result] + (x.basis ? ' / 근거: ' + x.basis : '')));
    }
    return out.join('\n');
  };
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
  function hasDraft(){return !!($('notice').value.trim()||$('title').value.trim()||$('source').value.trim()||rows.length||elig.length);}
  function updateResume(){$('resume-draft').hidden=!hasDraft();}
  $('resume-draft').onclick=()=>NoticeDashboard.showSection('editor');
  $('editor-back').onclick=()=>{if(hasDraft())save();NoticeUI.fire('notice:back-to-dashboard');};
  document.addEventListener('notice:new-request',()=>{if(hasDraft()) {Toast.show('작성 중인 공고를 이어서 열었어요. 새로 시작하려면 새 공고 준비를 눌러주세요.');return;}wipe();draw();drawElig();});
  for(const n of ['editor-org','editor-priority','editor-day','editor-time','editor-confirm'])$(n).addEventListener('change',()=>{if(n==='editor-day'||n==='editor-time')$('editor-confirm').checked=false;save();});
  $('store-notice').onclick=()=>{
    if(!hasDraft()){Toast.show('공고문을 붙여넣거나 항목을 추가해 주세요.','warning');return;}
    if(dirty){Toast.show('원문이 바뀌었어요. 다시 체크 항목을 찾아 주세요.','warning');return;}
    const day=$('editor-day').value,time=$('editor-time').value;
    const dt=day?new Date(day+'T'+(time||'23:59')+':00'):null;
    if(day&&(!dt||!Number.isFinite(+dt)||NoticeStore.dayKey(+dt)!==day)){Toast.show('마감 날짜를 확인해 주세요.','warning');return;}
    const saved=NoticeUI.tryRun(()=>NoticeStore.createNotice({title:$('title').value,source:$('editor-org').value||$('source').value,sourceUrl:validSource()||'',rawText:$('notice').value,priority:$('editor-priority').value,deadline:dt?+dt:null,deadlineTime:time||null,deadlineConfirmed:!!dt&&$('editor-confirm').checked,status:submittedAt?'submitted':'preparing',sample,items:rows.map(r=>({id:r.id,category:({dates:'schedule',eligibility:'qualification',docs:'document',process:'other'})[r.tag],text:r.excerpt,checked:r.done,source:r.manual?'manual':'extracted',note:r.memo,line:r.line})),qualifications:elig.map(q=>({id:q.id,label:q.item,evidence:q.basis,myCondition:q.mine,verdict:({ok:'met',check:'check',no:'na'})[q.result]}))}));
    if(saved){clearTimeout(timer);timer=null;try{localStorage.removeItem(K)}catch{}wipe();draw();drawElig();updateResume();NoticeUI.fire('notice:saved',{id:saved.id});Toast.show('공고를 저장했어요.','success');}
  };
  draw();
  drawElig();updateResume();
}
