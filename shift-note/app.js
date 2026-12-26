'use strict';
(() => {
  const d = document;
  const $ = (s) => d.querySelector(s);
  const items = $('#issues');
  const tpl = $('#issue-template');
  const KEY = 'shift-note-v1';
  const HIST_KEY = 'shift-note-history-v1';
  const HO_LABELS = { keys: '🔑 열쇠', radio: '📻 무전기', tools: '🔧 공구', card: '💳 출입카드', log: '📒 운전일지·인수표' };
  const blankHandover = () => ({ keys: false, radio: false, tools: false, card: false, log: false, other: '' });
  const blankEquip = () => ({ id: 'eq-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), name: '', status: '가동', value: '', unit: '', memo: '' });

  const blank = () => ({ state: '확인 필요', title: '', priority: false, symptom: '', action: '', trigger: '', next: '', owner: '', due: '' });
  const today = () => {
    const n = new Date();
    return [n.getFullYear(), String(n.getMonth() + 1).padStart(2, '0'), String(n.getDate()).padStart(2, '0')].join('-');
  };
  const clock = () => {
    const n = new Date();
    return String(n.getHours()).padStart(2, '0') + ':' + String(n.getMinutes()).padStart(2, '0');
  };
  const status = (msg, error = false) => {
    const n = $('#status');
    n.dataset.error = String(error);
    n.textContent = msg;
  };

  let model = { day: today(), shift: '', area: '', issues: [blank()], equipment: [], handover: blankHandover(), sample: false };
  let history = [];
  const normalizeModel = (m) => ({
    day: typeof m.day === 'string' ? m.day : today(), shift: m.shift || '', area: m.area || '', sample: !!m.sample,
    issues: (Array.isArray(m.issues) ? m.issues : [blank()]).map((x) => ({ ...blank(), ...x })),
    equipment: (Array.isArray(m.equipment) ? m.equipment : []).map((e) => ({ ...blankEquip(), ...e, id: e.id || blankEquip().id })),
    handover: { ...blankHandover(), ...(m.handover && typeof m.handover === 'object' ? m.handover : {}) }
  });
  try {
    const data = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (data && Array.isArray(data.issues)) model = normalizeModel({ ...model, ...data });
  } catch { status('저장된 기록을 불러오지 못했어요. 새 기록으로 시작합니다.', true); }
  try {
    const hdata = JSON.parse(localStorage.getItem(HIST_KEY) || '[]');
    if (Array.isArray(hdata)) history = hdata.filter((x) => x && Array.isArray(x.issues)).slice(0, 30);
  } catch {}

  const hasText = (x) => Boolean(
    [x.title, x.symptom, x.action, x.trigger, x.next, x.owner, x.due].some((v) => String(v).trim())
      || x.priority || x.state !== '확인 필요'
  );
  const active = () => model.issues.filter(hasText);
  const sortIssues = (xs) => xs.filter(hasText)
    .map((x, i) => ({ x, i }))
    .sort((a, b) => (a.x.state === '완료') - (b.x.state === '완료')
      || Number(b.x.priority) - Number(a.x.priority)
      || (a.x.due || 'z').localeCompare(b.x.due || 'z')
      || a.i - b.i)
    .map((q) => q.x);

  function setSaveState(ok = true) {
    const n = $('#save-state');
    n.dataset.error = String(!ok);
    n.textContent = ok ? '저장됨 · ' + clock() : '저장 실패 · 복사해 두세요';
  }
  function save() {
    try {
      localStorage.setItem(KEY, JSON.stringify(model));
      setSaveState(true);
      return true;
    } catch {
      status('이 기기에 기록을 저장할 수 없어요. 필요한 경우 먼저 복사해 주세요.', true);
      setSaveState(false);
      return false;
    }
  }
  function syncMeta() {
    for (const k of ['day', 'shift', 'area']) $('#' + k).value = model[k];
    renderHandover(); listEquip();
  }
  function renderHandover() {
    const ho = model.handover || blankHandover();
    d.querySelectorAll('#handover [data-ho]').forEach((c) => { c.checked = !!ho[c.dataset.ho]; });
    if ($('#ho-other')) $('#ho-other').value = ho.other || '';
    const done = Object.keys(HO_LABELS).filter((k) => ho[k]).length;
    if ($('#handover-count')) $('#handover-count').textContent = done + '/5' + (ho.other && ho.other.trim() ? ' + 기타' : '');
  }
  const EQ_ST_CLASS = (s) => s === '가동' ? 'run' : s === '정지' ? 'stop' : s === '점검' ? 'chk' : '';
  function updateEquipCount() { if ($('#equip-count')) $('#equip-count').textContent = (model.equipment || []).filter((e) => (e.name || '').trim()).length + '대'; }
  function listEquip() {
    const host = $('#equipment'); if (!host) return;
    host.replaceChildren();
    model.equipment.forEach((e, i) => {
      const row = d.createElement('div'); row.className = 'equip-row';
      const mk = (labelText, field, tag, opts) => {
        const lab = d.createElement('label'); lab.textContent = labelText;
        const inp = d.createElement(tag);
        if (tag === 'select') { (opts || ['가동', '정지', '점검', '대기']).forEach((o) => { const op = d.createElement('option'); op.textContent = o; op.value = o; inp.append(op); }); inp.value = e[field] || '가동'; inp.addEventListener('change', () => { e[field] = inp.value; save(); report(); }); }
        else { inp.value = e[field] || ''; inp.maxLength = field === 'memo' ? 60 : field === 'unit' ? 10 : 60; if (field === 'name') inp.setAttribute('list', 'equip-names'); if (field === 'name') inp.placeholder = '예: 공조기 AHU-1'; inp.addEventListener('input', updateEquipCount); if (field === 'value') inp.inputMode = 'decimal'; if (field === 'value') inp.placeholder = '예: 24.5'; if (field === 'unit') inp.placeholder = '℃·bar·A'; inp.addEventListener('input', () => { e[field] = inp.value; save(); report(); }); }
        lab.append(inp); return lab;
      };
      row.append(mk('설비명', 'name', 'input'), mk('상태', 'status', 'select'), mk('계측값', 'value', 'input'), mk('단위', 'unit', 'input'), mk('비고', 'memo', 'input'));
      const rm = d.createElement('button'); rm.type = 'button'; rm.textContent = '✕'; rm.setAttribute('aria-label', (e.name || '설비 ' + (i + 1)) + ' 삭제');
      rm.addEventListener('click', () => { model.equipment.splice(i, 1); save(); listEquip(); report(); });
      row.append(rm);
      host.append(row);
    });
    $('#equip-empty').hidden = model.equipment.length > 0;
    updateEquipCount();
  }
  const text = (el, txt) => { el.textContent = txt; return el; };

  function list() {
    items.replaceChildren();
    model.issues.forEach((x, i) => {
      const card = tpl.content.firstElementChild.cloneNode(true);
      text(card.querySelector('legend'), '인계 항목 ' + (i + 1));
      card.dataset.state = x.state;
      card.querySelectorAll('[data-key]').forEach((e) => {
        const key = e.dataset.key;
        if (e.type === 'checkbox') e.checked = Boolean(x[key]);
        else e.value = x[key] ?? '';
        const ev = e.tagName === 'SELECT' ? 'change' : 'input';
        e.addEventListener(ev, () => {
          x[key] = e.type === 'checkbox' ? e.checked : e.value;
          if (key === 'state') card.dataset.state = x.state;
          save(); report();
        });
      });
      card.querySelector('.remove').addEventListener('click', () => {
        if (hasText(x) && !confirm('이 인계 항목을 지울까요?')) return;
        model.issues.splice(i, 1);
        save(); list(); report();
        $('#add').focus();
      });
      items.append(card);
    });
    $('#item-count').textContent = model.issues.length + '개';
    $('#empty').hidden = model.issues.length > 0;
  }

  const labels = {
    symptom: '관찰',
    action: '조치 및 현재 상태',
    trigger: '재발 조건·관찰 기준',
    next: '다음 조 확인',
    owner: '다음 담당',
    due: '확인 기한'
  };
  const fmt = (k, v) => (k === 'due' ? String(v).replace('T', ' ') : v);

  function report() {
    const sorted = sortIssues(model.issues);
    const open = sorted.filter((x) => x.state !== '완료');
    const urgent = open.filter((x) => x.priority).length;
    text($('#pending'), String(open.length));
    text($('#urgent'), String(urgent));
    text($('#done'), String(sorted.length - open.length));
    text($('#m-pending'), String(open.length));
    text($('#m-urgent'), String(urgent));
    text($('#report-meta'), [model.sample ? '예시 기록' : '', model.day || '날짜 미입력', model.shift || '교대 미선택', model.area || '구역 미입력'].filter(Boolean).join(' · '));

    const target = $('#report-list');
    target.replaceChildren();
    if (!sorted.length) {
      target.append(text(d.createElement('p'), '기록을 작성하면 다음 조에 전달할 내용이 여기에 표시돼요.'));
    }
    for (const x of sorted) {
      const c = d.createElement('article');
      c.className = 'card';
      c.dataset.state = x.state;
      const badge = text(d.createElement('span'), x.state);
      badge.className = 'badge' + (x.state === '완료' ? '' : ' warn');
      c.append(badge);
      if (x.priority && x.state !== '완료') {
        const tag = text(d.createElement('span'), '우선 확인');
        tag.className = 'priority';
        c.append(tag);
      }
      c.append(text(d.createElement('h3'), x.title.trim() || '제목 미입력'));
      for (const [k, l] of Object.entries(labels)) {
        if (!x[k]) continue;
        const line = d.createElement('p');
        line.append(text(d.createElement('strong'), l + ': '), d.createTextNode(fmt(k, x[k])));
        c.append(line);
      }
      if (x.state !== '완료' && !x.next) {
        const p = text(d.createElement('p'), '다음 조 확인 사항 미입력');
        p.className = 'muted';
        c.append(p);
      }
      target.append(c);
    }
    const eqs = (model.equipment || []).filter((e) => (e.name || '').trim());
    if (eqs.length) {
      const sec = d.createElement('section'); sec.className = 'rep-equip';
      const h3 = text(d.createElement('h3'), '설비 운전 상태 (' + eqs.length + '대)');
      const tb = d.createElement('table');
      tb.innerHTML = '<thead><tr><th>설비</th><th>상태</th><th>계측값</th><th>비고</th></tr></thead>';
      const tbody = d.createElement('tbody');
      eqs.forEach((e) => {
        const tr = d.createElement('tr');
        const st = text(d.createElement('span'), e.status || '가동'); st.className = 'st ' + EQ_ST_CLASS(e.status || '가동');
        const v = (e.value || '').trim() ? (e.value + ' ' + (e.unit || '')).trim() : '—';
        tr.append(text(d.createElement('td'), e.name.trim()));
        const td2 = d.createElement('td'); td2.append(st); tr.append(td2);
        tr.append(text(d.createElement('td'), v), text(d.createElement('td'), e.memo || ''));
        tbody.append(tr);
      });
      tb.append(tbody); sec.append(h3, tb); target.append(sec);
    }
    const ho = model.handover || blankHandover();
    const hoAny = Object.keys(HO_LABELS).some((k) => ho[k]) || (ho.other || '').trim();
    if (hoAny) {
      const p2 = d.createElement('p'); p2.className = 'rep-handover';
      const items = Object.keys(HO_LABELS).map((k) => '<span class="' + (ho[k] ? '' : 'off') + '">' + HO_LABELS[k] + (ho[k] ? ' ✓' : ' ✗') + '</span>');
      if ((ho.other || '').trim()) items.push('기타: ' + ho.other.trim().replace(/[<>&]/g, ''));
      p2.innerHTML = '<b>인수 품목</b> — ' + items.join(' · ');
      target.append(p2);
    }
    const has = sorted.length > 0 || eqs.length > 0 || hoAny;
    $('#copy').disabled = !has;
    $('#copy-brief').disabled = !has;
    $('#print').disabled = !has;
    $('#m-copy').disabled = !has;
  }

  const metaLine = () => [model.day || '날짜 미입력', model.shift || '교대 미선택', model.area || '구역 미입력'].join(' · ');

  function reportText() {
    const sorted = sortIssues(model.issues);
    const head = ['교대 인수인계', metaLine()];
    if (model.sample) head.push('※ 예시 기록입니다. 실제 인계 내용으로 바꿔 주세요.');
    const parts = [head.join('\n'), ...sorted.map((x) => [
      '[' + x.state + (x.priority && x.state !== '완료' ? ' / 우선 확인' : '') + '] ' + (x.title || '제목 미입력'),
      ...Object.entries(labels).filter(([k]) => x[k]).map(([k, l]) => l + ': ' + fmt(k, x[k])),
      ...(x.state !== '완료' && !x.next ? ['다음 조 확인: 미입력'] : [])
    ].join('\n'))];
    const eqs = (model.equipment || []).filter((e) => (e.name || '').trim());
    if (eqs.length) parts.push('[설비 운전 상태]\n' + eqs.map((e) => '- ' + e.name.trim() + ' · ' + (e.status || '가동') + ' · ' + ((e.value || '').trim() ? (e.value + ' ' + (e.unit || '')).trim() : '계측값 없음') + (e.memo ? ' · ' + e.memo : '')).join('\n'));
    const ho = model.handover || blankHandover();
    const hoItems = Object.keys(HO_LABELS).map((k) => HO_LABELS[k].split(' ')[1] + (ho[k] ? ' ✓' : ' ✗'));
    if (Object.keys(HO_LABELS).some((k) => ho[k]) || (ho.other || '').trim()) parts.push('[인수 품목]\n- ' + hoItems.join(' · ') + ((ho.other || '').trim() ? '\n- 기타: ' + ho.other.trim() : ''));
    return parts.join('\n\n');
  }

  function briefText() {
    const sorted = sortIssues(model.issues).filter((x) => x.state !== '완료');
    const lines = ['[교대 인수인계] ' + metaLine()];
    if (model.sample) lines.push('※ 예시 기록입니다. 실제 인계 내용으로 바꿔 주세요.');
    if (!sorted.length) {
      lines.push('미완료 인계 항목 없음');
    } else {
      for (const x of sorted) {
        lines.push('• ' + (x.title.trim() || '제목 미입력') + ' [' + x.state + (x.priority ? '·우선' : '') + ']');
        const oneLine = (value) => String(value ?? '').trim().replace(/\s+/g, ' ');
        const next = oneLine(x.next);
        const action = oneLine(x.action);
        const owner = oneLine(x.owner);
        const due = oneLine(fmt('due', x.due ?? ''));
        if (action) lines.push('  조치 및 현재 상태: ' + action);
        lines.push('  다음 조 확인: ' + (next || '미입력'));
        if (owner || due) {
          lines.push('  ' + [owner && ('다음 담당: ' + owner), due && ('확인 기한: ' + due)].filter(Boolean).join(' · '));
        }
      }
      lines.push('', '미완료 ' + sorted.length + '건 · 우선 확인 ' + sorted.filter((x) => x.priority).length + '건');
    }
    return lines.join('\n');
  }

  async function copyText(value, okMsg) {
    try {
      await navigator.clipboard.writeText(value);
      status(okMsg);
      return true;
    } catch {
      return fallback(value);
    }
  }
  function fallback(val) {
    const n = d.createElement('textarea');
    n.value = val;
    n.setAttribute('aria-label', '복사할 텍스트');
    n.className = 'copy-fallback';
    $('#status').after(n);
    n.select();
    try {
      if (d.execCommand('copy')) {
        n.remove();
        status('보고서를 복사했어요. 보내기 전에 민감정보를 확인하세요.');
        return true;
      }
    } catch {}
    status('자동 복사되지 않았어요. 아래 텍스트를 선택해 직접 복사하세요.');
    return false;
  }

  $('#copy').addEventListener('click', () => copyText(reportText(), '보고서를 복사했어요. 보내기 전에 민감정보를 확인하세요.'));
  $('#m-copy').addEventListener('click', () => copyText(reportText(), '보고서를 복사했어요. 보내기 전에 민감정보를 확인하세요.'));
  $('#copy-brief').addEventListener('click', () => copyText(briefText(), '미완료 항목만 짧게 복사했어요. 카톡·문자에 붙여 넣으세요.'));
  $('#print').addEventListener('click', () => window.print());

  ['day', 'shift', 'area'].forEach((k) => $('#' + k).addEventListener('input', (e) => {
    model[k] = e.target.value;
    save(); report();
  }));

  $('#add').addEventListener('click', () => {
    model.issues.push(blank());
    save(); list(); report();
    const last = items.lastElementChild;
    if (last) last.querySelector('[data-key=title]').focus();
  });

  $('#tidy').addEventListener('click', () => {
    const before = model.issues.length;
    const kept = model.issues.filter(hasText);
    if (!kept.length) kept.push(blank());
    model.issues = kept;
    save(); list(); report();
    status(before === kept.length ? '정리할 빈 항목이 없어요.' : '빈 항목 ' + (before - kept.length) + '개를 정리했어요.');
  });

  $('#clear').addEventListener('click', () => {
    if (!confirm('이 브라우저에 저장한 인수인계 기록을 모두 지울까요?')) return;
    model = { day: today(), shift: '', area: '', issues: [blank()], equipment: [], handover: blankHandover(), sample: false };
    try {
      localStorage.removeItem(KEY);
      setSaveState(true);
      status('기록을 지웠어요.');
    } catch { status('저장 기록을 지우지 못했어요.', true); }
    syncMeta(); list(); report();
  });

  $('#example').addEventListener('click', () => {
    if ((model.issues.some(hasText) || model.area || model.shift) && !confirm('현재 기록을 예시 내용으로 바꿀까요?')) return;
    model = {
      day: today(), shift: '야간', area: '포장 구역 (예시)', sample: true,
      equipment: [
        { ...blankEquip(), name: '공조기 AHU-1', status: '가동', value: '24.5', unit: '℃', memo: '이상 없음' },
        { ...blankEquip(), name: '컴프레서 1호기', status: '점검', value: '6.8', unit: 'bar', memo: '압력 하락, 조장에게 보고함' }
      ],
      handover: { ...blankHandover(), keys: true, radio: true, tools: false, card: true, log: true, other: '마스터키 2개' },
      issues: [
        { ...blank(), state: '완료', title: '작업대 표시지 교체', symptom: '이전 표시지가 잘 보이지 않았어요.', action: '표시지를 교체했고 교대 전 확인을 마쳤어요.' },
        {
          ...blank(), state: '임시조치', priority: true, title: '라벨 출력 지연',
          symptom: '포장 시작 직후 두 차례 출력이 늦었어요.',
          action: '조장에게 알렸고 현재 정상 출력 중이에요. 재발 여부는 미확인 상태예요.',
          trigger: '같은 메시지가 나오면 시간과 문구를 기록',
          next: '교대 시작 시 표시 상태와 최근 기록을 확인해 조장에게 알리기',
          owner: '야간 조장', due: today() + 'T21:00'
        }
      ]
    };
    syncMeta(); list(); report();
    if (save()) status('예시 기록을 넣었어요. 원하는 내용으로 수정할 수 있어요.');
  });

  /* ── 이전 기록 목록·JSON 백업 ── */
  function saveHistory() { try { localStorage.setItem(HIST_KEY, JSON.stringify(history.slice(0, 30))); } catch {} }
  function renderHistory() {
    const host = $('#history-list'); if (!host) return;
    host.replaceChildren();
    if (!history.length) { host.append(Object.assign(d.createElement('li'), { className: 'history-empty', textContent: '저장된 이전 기록이 없어요.' })); return; }
    history.forEach((h, i) => {
      const li = d.createElement('li'); li.className = 'history-item';
      const main = d.createElement('div'); main.className = 'hi-main';
      const open = (h.issues || []).filter((x) => x.state !== '완료');
      const eqN = (h.equipment || []).filter((e) => (e.name || '').trim()).length;
      const when = h.savedAt ? new Date(h.savedAt).toLocaleString('ko-KR', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' }) : '';
      main.innerHTML = '<b>' + [h.day || '날짜 없음', h.shift || '교대 없음', h.area || '구역 없음'].join(' · ').replace(/[<>&]/g, '') + '</b>' +
        '<small>저장 ' + when + ' · 미완료 ' + open.length + '건 · 우선 ' + open.filter((x) => x.priority).length + '건 · 설비 ' + eqN + '대 · 인수 품목 ' + Object.keys(HO_LABELS).filter((k) => h.handover && h.handover[k]).length + '/5</small>';
      const load = d.createElement('button'); load.type = 'button'; load.textContent = '불러오기';
      load.addEventListener('click', () => {
        if ((active().length || model.area || model.shift) && !confirm('지금 화면의 기록을 이 이전 기록으로 바꿀까요?')) return;
        model = normalizeModel(JSON.parse(JSON.stringify(h)));
        model.sample = !!h.sample;
        save(); syncMeta(); list(); report();
        status('이전 기록(' + (h.day || '') + ' ' + (h.shift || '') + ')을 불러왔어요.');
      });
      const del = d.createElement('button'); del.type = 'button'; del.textContent = '삭제';
      del.addEventListener('click', () => {
        if (!confirm('이 이전 기록을 목록에서 지울까요?')) return;
        history.splice(i, 1); saveHistory(); renderHistory(); status('이전 기록을 지웠어요.');
      });
      li.append(main, load, del); host.append(li);
    });
  }
  $('#archive').addEventListener('click', () => {
    const snap = JSON.parse(JSON.stringify({ id: 'h-' + Date.now().toString(36), savedAt: new Date().toISOString(), day: model.day, shift: model.shift, area: model.area, sample: model.sample, issues: active(), equipment: (model.equipment || []).filter((e) => (e.name || '').trim()), handover: { ...blankHandover(), ...model.handover } }));
    if (!snap.issues.length && !snap.equipment.length && !model.area && !model.shift) { status('저장할 내용이 없어요. 인계 항목이나 설비 상태를 먼저 적어 주세요.', true); return; }
    history.unshift(snap); history = history.slice(0, 30); saveHistory(); renderHistory();
    status('이번 기록을 이전 기록 목록에 저장했어요. (' + (snap.day || '') + ' ' + (snap.shift || '') + ')');
  });
  $('#backup').addEventListener('click', () => {
    const data = { app: 'shift-note', v: 1, exportedAt: new Date().toISOString(), current: model, history };
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const a = d.createElement('a'); a.href = URL.createObjectURL(blob); a.download = '교대인수인계-백업-' + today().replace(/-/g, '') + '.json';
    d.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 1500);
    status('JSON 백업 파일을 내려받았어요. 기기가 바뀌면 「JSON 복원」으로 불러오세요.');
  });
  $('#restoreFile').addEventListener('change', async (e) => {
    const f = e.target.files && e.target.files[0]; e.target.value = '';
    if (!f) return;
    if (f.size > 2 * 1024 * 1024) { status('백업 파일이 너무 커요(2MB 이하).', true); return; }
    try {
      const v = JSON.parse(await f.text());
      const cur = v && v.current ? v.current : (Array.isArray(v && v.issues) ? v : null);
      if (!cur || !Array.isArray(cur.issues)) throw new Error('format');
      if (!confirm('지금 화면의 기록을 백업 파일 내용으로 바꿀까요?')) return;
      model = normalizeModel(cur);
      if (Array.isArray(v.history)) { history = v.history.filter((x) => x && Array.isArray(x.issues)).slice(0, 30); saveHistory(); }
      save(); syncMeta(); list(); report(); renderHistory();
      status('JSON 백업에서 기록을 불러왔어요.' + (v.history ? ' (이전 기록 ' + history.length + '건)' : ''));
    } catch { status('백업 파일을 읽지 못했어요. 교대노트에서 내려받은 JSON인지 확인해 주세요.', true); }
  });
  d.querySelectorAll('#handover [data-ho]').forEach((c) => c.addEventListener('change', () => {
    model.handover = { ...blankHandover(), ...model.handover }; model.handover[c.dataset.ho] = c.checked; save(); renderHandover(); report();
  }));
  if ($('#ho-other')) $('#ho-other').addEventListener('input', (e) => {
    model.handover = { ...blankHandover(), ...model.handover }; model.handover.other = e.target.value; save(); renderHandover(); report();
  });
  if ($('#equip-add')) $('#equip-add').addEventListener('click', () => {
    model.equipment = model.equipment || []; model.equipment.push(blankEquip()); save(); listEquip(); report();
    const rows = $('#equipment').querySelectorAll('.equip-row');
    const last = rows[rows.length - 1]; if (last) last.querySelector('input').focus();
  });

  $('#mobilebar').hidden = false;
  syncMeta();
  list();
  report();
  renderHistory();
  if (localStorage.getItem(KEY)) setSaveState(true);
  else $('#save-state').textContent = '이 기기에 자동 저장';
})();
