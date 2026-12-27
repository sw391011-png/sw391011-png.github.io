'use strict';
(() => {
  const d = document, $ = id => d.getElementById(id);
  const KEY = 'visit-note-draft-v1';
  const fields = [
    ['change', '가장 먼저 말할 변화'], ['start', '시작한 때'], ['frequency', '빈도·지속 시간'],
    ['difference', '달라진 점'], ['medicine', '약·영양제·알레르기'], ['questions', '물어볼 질문'],
    ['after', '진료 후 메모'], ['nexttodo', '다음 진료 전 할 일']
  ];
  const example = {
    hospital: '동네 내과 (예시)',
    visit: '',
    change: '며칠 전부터 밤에 기침 때문에 두세 번 깨요.',
    start: '지난주 월요일 저녁',
    frequency: '자는 동안 주로 발생',
    difference: '처음엔 낮에도 있었지만 최근에는 밤에 더 신경 쓰여요.',
    medicine: '약 봉투를 가져갈 예정이에요. 구체적인 이름은 확인 필요.',
    questions: '어떤 변화가 있으면 다시 방문해야 하나요?\n다음 진료 전에 따로 기록해 둘 내용이 있나요?',
    after: '', nextvisit: '', nexttodo: ''
  };
  let exampleActive = false, pending = null, savedAt = '';
  let checks = {m:{}, q:{}};
  let previousLines = {m:[], q:[]};
  const values = () => fields.map(([id, label]) => [label, $(id).value.trim()]).filter(([, val]) => val);
  const isoDate = s => {
    const m = String(s || '').trim().match(/^(\d{4})[.\-\/\s]?(\d{1,2})[.\-\/\s]?(\d{1,2})\.?$/);
    if (!m) return '';
    const y = Number(m[1]), mo = Number(m[2]), da = Number(m[3]);
    if (y < 1900 || y > 2100 || mo < 1 || mo > 12 || da < 1 || da > new Date(Date.UTC(y, mo, 0)).getUTCDate()) return '';
    return y + '-' + String(mo).padStart(2, '0') + '-' + String(da).padStart(2, '0');
  };
  const dateKo = v => { const [y, m, d] = v.split('-'); return y + '년 ' + Number(m) + '월 ' + Number(d) + '일'; };
  const visitLabel = () => {
    const v = isoDate($('visit').value);
    return v ? '진료 예정 ' + dateKo(v) : ($('visit').value.trim() ? '진료 예정일 재확인 필요' : '');
  };
  const nextLabel = () => {
    const v = isoDate($('nextvisit').value);
    return v ? '다음 진료 ' + dateKo(v) : ($('nextvisit').value.trim() ? '다음 진료일 재확인 필요' : '');
  };
  const daysUntil = (v, t = new Date()) => {
    if (!isoDate(v)) return null;
    const [y,m,day] = isoDate(v).split('-').map(Number);
    return (Date.UTC(y,m-1,day) - Date.UTC(t.getFullYear(),t.getMonth(),t.getDate())) / 86400000;
  };
  const ddayInfo = n => n === null ? null : n < 0 ? {cls:'over', txt:'D+' + (-n) + ' 지남'} : n === 0 ? {cls:'today', txt:'D-day 오늘'} : {cls: n <= 3 ? 'soon' : '', txt:'D-' + n};
  const lines = id => String($(id).value || '').split(/\n/).map(s => s.trim()).filter(Boolean).slice(0, 15);
  // 줄 삭제·삽입·재정렬이 다른 약/질문의 확인 상태를 대신하지 않도록 내용으로 대조.
  function remapChecks(before, after, old) {
    if (before.length === after.length && before.every((v,i) => v === after[i])) return {...old};
    const out = {};
    after.forEach((v,i) => {
      const j = before.indexOf(v);
      if (j >= 0 && before.lastIndexOf(v) === j && after.indexOf(v) === after.lastIndexOf(v) && old[j]) out[i] = true;
    });
    return out;
  }
  function syncChecks() {
    for (const [kind,id] of [['m','medicine'],['q','questions']]) {
      const next = lines(id);
      checks[kind] = remapChecks(previousLines[kind],next,checks[kind]);
      previousLines[kind] = next;
    }
  }
  const chkList = kind => { const out = []; lines(kind === 'm' ? 'medicine' : 'questions').forEach((t, i) => out.push({i, t, on: !!checks[kind][i]})); return out; };
  const chkText = kind => chkList(kind).map(x => (x.on ? '☑ ' : '☐ ') + x.t).join('\n');
  const fullText = () => {
    const meta = [$('hospital').value.trim(), visitLabel(), nextLabel()].filter(Boolean).join(' · ');
    const parts = ['진료 준비 메모', meta, exampleActive ? '[연습용 예시 · 실제 기록 아님]' : ''];
    values().forEach(([label, text]) => {
      parts.push(label + '\n' + text);
      if (label.indexOf('약') === 0 && chkList('m').length) parts.push('약 정보 확인\n' + chkText('m'));
      if (label.indexOf('물어볼') >= 0 && chkList('q').length) parts.push('질문 체크\n' + chkText('q'));
    });
    return parts.filter(Boolean).join('\n\n');
  };
  function renderChecks() {
    const build = (kind, hostId, cntId) => {
      const host = $(hostId); if (!host) return;
      const list = chkList(kind);
      if ($(cntId)) $(cntId).textContent = list.length ? '(' + list.filter(x => x.on).length + '/' + list.length + ')' : '';
      host.replaceChildren();
      if (!list.length) {
        host.append(Object.assign(d.createElement('p'), {className:'chk-empty', textContent: kind === 'm' ? '위 ‘약·영양제·알레르기 메모’에 약 이름을 한 줄에 하나씩 적으면 체크 목록이 만들어져요.' : '위 ‘꼭 물어볼 질문’에 질문을 한 줄에 하나씩 적으면 체크 목록이 만들어져요.'}));
        return;
      }
      list.forEach(x => {
        const lab = d.createElement('label'); lab.className = 'chk-item' + (x.on ? ' done' : '');
        const inp = d.createElement('input'); inp.type = 'checkbox'; inp.checked = x.on;
        inp.setAttribute('aria-label', (kind === 'm' ? '약 정보 확인: ' : '질문 체크: ') + x.t);
        inp.addEventListener('change', () => { checks[kind][x.i] = inp.checked; render(); });
        lab.append(inp, Object.assign(d.createElement('span'), {textContent:x.t}));
        host.append(lab);
      });
    };
    build('m', 'medChecks', 'medCount');
    build('q', 'qChecks', 'qCount');
  }
  function renderSteps() {
    const step = $('stepper'); if (!step) return;
    const pre = ['change','start','frequency','difference','medicine','questions','hospital','visit'].some(id => $(id).value.trim());
    const post = $('after').value.trim() || $('nextvisit').value.trim() || $('nexttodo').value.trim() || chkList('m').some(x => x.on) || chkList('q').some(x => x.on);
    const next = !!isoDate($('nextvisit').value) || !!$('nexttodo').value.trim();
    const active = next ? 3 : post ? 3 : pre ? 2 : 1;
    const state = {1: pre ? 'is-done' : '', 2: post ? 'is-done' : '', 3: next ? 'is-done' : ''};
    step.querySelectorAll('.step').forEach(b => {
      const n = Number(b.dataset.step);
      b.classList.toggle('is-on', n === active);
      b.classList.toggle('is-done', !!state[n] && n !== active);
    });
  }
  function updateDday() {
    const set = (id, val, badgeId) => {
      const el = $(badgeId); if (!el) return;
      const invalid = !!$(id).value.trim() && !val;
      $(id).setAttribute('aria-invalid', String(invalid));
      const info = invalid ? {cls:'over',txt:'날짜 재확인'} : ddayInfo(daysUntil(val));
      if (!info) { el.hidden = true; el.textContent = ''; return; }
      el.hidden = false; el.className = 'dday ' + info.cls; el.textContent = info.txt;
    };
    set('visit', isoDate($('visit').value), 'dday');
    set('nextvisit', isoDate($('nextvisit').value), 'nextdd');
    $('ics').disabled = !isoDate($('visit').value);
    $('next-ics').disabled = !isoDate($('nextvisit').value);
  }
  function buildIcs(v, label) {
    const pad = n => String(n).padStart(2, '0');
    if (!isoDate(v)) throw new Error('invalid date');
    const d0 = new Date(v + 'T12:00:00Z'), d1 = new Date(d0); d1.setUTCDate(d1.getUTCDate() + 1);
    const f = x => x.getUTCFullYear() + pad(x.getUTCMonth() + 1) + pad(x.getUTCDate());
    const stamp = new Date().toISOString().replace(/[-:]/g, '').slice(0, 15) + 'Z';
    const escI = s => String(s || '').replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\n/g, '\\n');
    const hosp = $('hospital').value.trim() || '병원';
    const desc = [fullText()].join('').slice(0, 1200);
    return ['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//visit-note//appointment//KO','CALSCALE:GREGORIAN','BEGIN:VEVENT',
      'UID:visit-' + (label === '다음 진료' ? 'next-' : '') + v + '@visit-note', 'DTSTAMP:' + stamp, 'DTSTART;VALUE=DATE:' + f(d0), 'DTEND;VALUE=DATE:' + f(d1),
      'SUMMARY:' + escI('[' + label + '] ' + hosp), 'DESCRIPTION:' + escI(desc),
      'BEGIN:VALARM', 'TRIGGER:-P1D', 'ACTION:DISPLAY', 'DESCRIPTION:' + escI(label + ' 하루 전'), 'END:VALARM',
      'BEGIN:VALARM', 'TRIGGER:-PT2H', 'ACTION:DISPLAY', 'DESCRIPTION:' + escI(label + ' 2시간 전'), 'END:VALARM',
      'END:VEVENT', 'END:VCALENDAR'].join('\r\n');
  }
  function downloadIcs(id) {
    const v = isoDate($(id).value);
    const label = id === 'nextvisit' ? '다음 진료' : '진료';
    if (!v) { $('status').textContent = label + '일을 실제 날짜로 입력해 주세요.'; return; }
    const blob = new Blob([buildIcs(v, label)], {type:'text/calendar;charset=utf-8'});
    const a = d.createElement('a'); a.href = URL.createObjectURL(blob); a.download = (id === 'nextvisit' ? '다음-진료일정-' : '진료일정-') + v + '.ics';
    d.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 1500);
    $('status').textContent = '진료일 ' + v + '을 .ics 캘린더 파일로 내려받았어요. 기본 알림은 하루 전·2시간 전이에요.';
  }
  function render() {
    syncChecks();
    const rows = values(), target = $('summary');
    const meta = [$('hospital').value.trim(), visitLabel(), nextLabel()].filter(Boolean).join(' · ');
    $('paper-meta').hidden = !meta;
    $('paper-meta').textContent = meta;
    target.replaceChildren();
    $('sample-tag').hidden = !exampleActive;
    $('empty').hidden = !!rows.length;
    for (const [label, val] of rows) {
      const row = d.createElement('article'), h = d.createElement('h3'), p = d.createElement('p');
      h.textContent = label;
      p.textContent = val;
      row.append(h, p);
      if (label.indexOf('약') === 0 && chkList('m').length) {
        const ul = d.createElement('ul'); ul.className = 'pv-checks';
        chkList('m').forEach(x => { const li = d.createElement('li'); li.className = x.on ? '' : 'off'; li.textContent = (x.on ? '☑ ' : '☐ ') + x.t; ul.append(li); });
        row.append(ul);
      }
      if (label.indexOf('물어볼') >= 0 && chkList('q').length) {
        const ul = d.createElement('ul'); ul.className = 'pv-checks';
        chkList('q').forEach(x => { const li = d.createElement('li'); li.className = x.on ? '' : 'off'; li.textContent = (x.on ? '☑ ' : '☐ ') + x.t; ul.append(li); });
        row.append(ul);
      }
      target.append(row);
    }
    const none = !rows.length && !meta;
    for (const id of ['copy', 'share', 'print']) $(id).disabled = none;
    renderChecks(); renderSteps(); updateDday();
  }
  function apply(action) {
    if (!values().length && !['hospital','visit','nextvisit'].some(id=>$(id).value.trim())) { action(); return; }
    pending = action;
    $('confirm-text').textContent = '현재 작성 중인 내용은 이 탭에서 지워져요.';
    const c = $('confirm');
    if (typeof c.showModal === 'function') { c.returnValue = 'cancel'; c.showModal(); }
    else if (window.confirm($('confirm-text').textContent)) { pending = null; action(); }
  }
  function clearInputs() {
    for (const [id] of fields) $(id).value = '';
    $('hospital').value = '';
    $('visit').value = '';
    if ($('nextvisit')) $('nextvisit').value = '';
    checks = {m:{}, q:{}};
    exampleActive = false;
    $('copy-fallback')?.remove();
  }
  function storedDraft() {
    try {
      const v = JSON.parse(localStorage.getItem(KEY) || 'null');
      if (!v || typeof v !== 'object') return null;
      const data = v.fields;
      if (!data || typeof data !== 'object') return null;
      return v;
    } catch { return null; }
  }
  function fillDraft(v) {
    for (const [id] of fields) $(id).value = typeof v.fields[id] === 'string' ? v.fields[id].slice(0, 800) : '';
    $('hospital').value = typeof v.hospital === 'string' ? v.hospital.slice(0, 60) : '';
    $('visit').value = typeof v.visit === 'string' ? (isoDate(v.visit) || v.visit.slice(0,14)) : '';
    if ($('nextvisit')) $('nextvisit').value = typeof v.nextvisit === 'string' ? (isoDate(v.nextvisit) || v.nextvisit.slice(0,14)) : '';
    checks = {m:{}, q:{}};
    if (v.checks && typeof v.checks === 'object') {
      for (const k of ['m','q']) if (v.checks[k] && typeof v.checks[k] === 'object') Object.keys(v.checks[k]).forEach(i => { if (v.checks[k][i]) checks[k][i] = true; });
    }
    previousLines = {m:lines('medicine'), q:lines('questions')};
    exampleActive = false;
    savedAt = typeof v.savedAt === 'string' ? v.savedAt : '';
    render();
  }
  $('form').addEventListener('submit', e => e.preventDefault());
  $('visit').addEventListener('blur', () => { const v = isoDate($('visit').value); if (v) $('visit').value = v; render(); });
  $('nextvisit').addEventListener('blur', () => { const v = isoDate($('nextvisit').value); if (v) $('nextvisit').value = v; render(); });
  $('ics').addEventListener('click', () => downloadIcs('visit'));
  $('next-ics').addEventListener('click', () => downloadIcs('nextvisit'));
  $('stepper').addEventListener('click', e => {
    const b = e.target.closest('.step'); if (!b) return;
    const n = Number(b.dataset.step);
    if (n === 1) { $('form').scrollIntoView({behavior:'smooth', block:'start'}); $('change').focus({preventScroll:true}); }
    else if (n === 2) { $('after-fieldset').scrollIntoView({behavior:'smooth', block:'start'}); $('after').focus({preventScroll:true}); }
    else { $('nextvisit').scrollIntoView({behavior:'smooth', block:'center'}); $('nextvisit').focus({preventScroll:true}); }
  });
  $('form').addEventListener('input', () => { $('status').textContent = ''; render(); });
  $('review').addEventListener('click', () => { $('preview').focus(); $('status').textContent = '오른쪽 한 장 메모를 확인하세요.'; });
  $('sample').addEventListener('click', () => apply(() => {
    for (const [id] of fields) $(id).value = example[id] || '';
    $('hospital').value = example.hospital;
    $('visit').value = '';
    $('nextvisit').value = '';
    checks = {m:{}, q:{}};
    exampleActive = true;
    render();
    $('change').focus();
    $('status').textContent = '연습용 예시를 표시했어요. 실제 기록이 아닙니다.';
  }));
  $('clear').addEventListener('click', () => apply(() => {
    clearInputs();
    try { localStorage.removeItem(KEY); } catch {}
    $('restore').hidden = true;
    render();
    $('change').focus();
    $('status').textContent = '입력한 내용과 임시 저장을 지웠어요.';
  }));
  $('save').addEventListener('click', () => {
    if (!values().length && !['hospital','visit','nextvisit'].some(id=>$(id).value.trim())) { $('change').focus(); $('status').textContent = '저장할 내용을 먼저 적어 주세요.'; return; }
    const data = {fields:{}, hospital:$('hospital').value.trim().slice(0, 60), visit:isoDate($('visit').value) || $('visit').value.trim().slice(0,14), nextvisit:isoDate($('nextvisit').value) || $('nextvisit').value.trim().slice(0,14), checks:checks, savedAt:new Date().toISOString()};
    for (const [id] of fields) data.fields[id] = $(id).value.slice(0, 800);
    try {
      localStorage.setItem(KEY, JSON.stringify(data));
      savedAt = data.savedAt;
      $('status').textContent = '이 기기의 브라우저에 임시 저장했어요. 같은 기기에서 다시 열면 불러옵니다.';
    } catch {
      $('status').textContent = '이 브라우저에는 저장할 수 없어요. ‘메모 복사’로 남겨 주세요.';
    }
  });
  $('restore-clear').addEventListener('click', () => {
    try { localStorage.removeItem(KEY); } catch {}
    $('restore').hidden = true;
    $('status').textContent = '이 기기에 저장돼 있던 메모를 지웠어요. 화면의 글은 그대로예요.';
  });
  $('confirm').addEventListener('close', () => {
    const fn = pending;
    pending = null;
    if ($('confirm').returnValue === 'yes' && fn) fn();
  });
  d.querySelectorAll('[data-q]').forEach(b => b.addEventListener('click', () => {
    const q = b.dataset.q, box = $('questions');
    if (box.value.includes(q)) { box.focus(); $('status').textContent = '이미 들어 있는 질문이에요.'; return; }
    box.value = box.value.trim() ? box.value.trimEnd() + '\n' + q : q;
    render();
    box.focus();
    $('status').textContent = '질문을 더했어요. 필요 없는 질문은 지워도 돼요.';
  }));
  $('copy').addEventListener('click', async () => {
    const text = fullText();
    try {
      await navigator.clipboard.writeText(text);
      $('status').textContent = '메모를 복사했어요. 메모 앱이나 메시지에 붙여넣으세요.';
    } catch {
      let node = $('copy-fallback');
      if (!node) {
        node = d.createElement('textarea');
        node.id = 'copy-fallback';
        node.className = 'copy-fallback';
        node.readOnly = true;
        node.setAttribute('aria-label', '직접 복사할 진료 메모');
        $('preview').append(node);
      }
      node.value = text;
      node.focus();
      node.select();
      $('status').textContent = '선택된 글을 직접 복사하세요.';
    }
  });
  $('share').addEventListener('click', async () => {
    const text = fullText();
    if (navigator.share) {
      try { await navigator.share({title:'진료 준비 메모', text}); $('status').textContent = '공유 창을 열었어요.'; return; }
      catch (e) { if (e && e.name === 'AbortError') return; }
    }
    try { await navigator.clipboard.writeText(text); $('status').textContent = '이 브라우저는 공유 창을 지원하지 않아 메모를 복사했어요.'; }
    catch { $('status').textContent = '공유를 열지 못했어요. ‘메모 복사’를 이용해 주세요.'; }
  });
  $('print').addEventListener('click', () => window.print());

  const draft = storedDraft();
  if (draft) {
    fillDraft(draft);
    $('restore').hidden = false;
    $('status').textContent = '이 기기에 저장해 둔 메모를 불러왔어요.';
  } else {
    render();
  }
})();
