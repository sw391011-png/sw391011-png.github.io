'use strict';
(() => {
  const d = document, $ = s => d.querySelector(s);
  const KEY = 'family-home-manual-companion-v2', OLD = 'family-home-manual-v1';
  const types = {water:'수도', power:'전기', device:'가전', contact:'연락처', other:'기타'};
  const ROOMS = ['현관','거실','주방','욕실','다용도실','베란다','방','벽장','기타'];
  const CYCLES = [0,1,3,6,12,24];
  const NOTIFY_KEY = 'home-manual-notify-v1';
  const sample = [
    {id:'sample-water',type:'water',title:'세대 수도 밸브 위치',place:'현관 안쪽 벽장 하단 (예시)',memo:'벽장 안쪽의 표시를 먼저 확인하세요. 실제 조작은 관리실 안내를 따르세요.',checked:'',room:'벽장',phone:'',cycle:12,warranty:'',sample:true},
    {id:'sample-power',type:'power',title:'차단기함 위치',place:'현관 신발장 상단 (예시)',memo:'차단기함 표기에 방 이름을 구분해 두었어요.',checked:'',room:'현관',phone:'',cycle:12,warranty:'',sample:true},
    {id:'sample-device',type:'device',title:'세탁기 모델 확인',place:'세탁기 문 안쪽 제품 라벨 (예시)',memo:'서비스 문의 전 라벨의 모델명을 확인하세요.',checked:'',room:'다용도실',phone:'',cycle:6,warranty:'',sample:true},
    {id:'sample-contact',type:'contact',title:'아파트 관리실',place:'공동현관 게시판 (예시)',memo:'연락처와 운영시간은 게시판의 최신 안내를 확인하세요.',checked:'',room:'현관',phone:'',cycle:0,warranty:'',sample:true}
  ];
  let cards = [], homeName = '', filter = 'all', space = 'all', editedId = null, lastDeleted = null;
  const selected = new Set();
  const status = (s, error = false) => {
    const n = $('#status');
    n.dataset.error = String(error);
    n.replaceChildren(d.createTextNode(s));
    return n;
  };
  const okCard = x => x && typeof x.id === 'string' && typeof x.title === 'string' && Object.hasOwn(types, x.type);
  const clean = x => ({
    id: x.id, type: x.type, title: String(x.title).slice(0, 76),
    place: String(x.place || '').slice(0, 110), memo: String(x.memo || '').slice(0, 500),
    checked: /^\d{4}-\d{2}-\d{2}$/.test(x.checked || '') ? x.checked : '',
    room: ROOMS.includes(x.room) ? x.room : '',
    phone: String(x.phone || '').replace(/[^0-9+\-() ]/g, '').slice(0, 20),
    cycle: CYCLES.includes(Number(x.cycle)) ? Number(x.cycle) : 0,
    warranty: /^\d{4}-\d{2}-\d{2}$/.test(x.warranty || '') ? x.warranty : '',
    sample: !!x.sample
  });
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const v = JSON.parse(raw);
      if (v && typeof v === 'object' && !Array.isArray(v)) {
        homeName = typeof v.homeName === 'string' ? v.homeName.slice(0, 40) : '';
        if (Array.isArray(v.cards)) cards = v.cards.filter(okCard).map(clean);
      }
    } else {
      const legacy = JSON.parse(localStorage.getItem(OLD) || '[]');
      if (Array.isArray(legacy)) cards = legacy.filter(okCard).map(clean);
    }
  } catch { status('저장된 기록을 불러오지 못했어요. 새 카드는 계속 만들 수 있어요.', true); }

  const txt = (tag, s, cls) => { const x = d.createElement(tag); x.textContent = s; if (cls) x.className = cls; return x; };
  function save() {
    try {
      localStorage.setItem(KEY, JSON.stringify({v:2, homeName, cards}));
      localStorage.removeItem(OLD);
      return true;
    } catch {
      status('이 브라우저에는 카드 내용을 저장할 수 없어요. 백업 파일로 남겨 주세요.', true);
      return false;
    }
  }
  const norm = v => String(v ?? '').normalize('NFKC').toLowerCase().trim();
  // 달력 날짜를 엄격히 검사하고, 없는 날짜를 다음 달로 넘기지 않아요.
  const monthDays = (y, m) => new Date(Date.UTC(y, m, 0)).getUTCDate();
  const validDate = s => {
    const m = String(s || '').match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (!m) return false;
    const [y, mo, da] = m.slice(1).map(Number);
    return y >= 1900 && y <= 9999 && mo >= 1 && mo <= 12 && da >= 1 && da <= monthDays(y, mo);
  };
  const isoDate = s => {
    const m = String(s || '').trim().match(/^(\d{4})[.\-\/\s]?(\d{1,2})[.\-\/\s]?(\d{1,2})\.?$/);
    if (!m) return '';
    const y = Number(m[1]), mo = Number(m[2]), da = Number(m[3]);
    const iso = y + '-' + String(mo).padStart(2, '0') + '-' + String(da).padStart(2, '0');
    return y <= 2100 && validDate(iso) ? iso : '';
  };
  const match = (c, term, type) => (type === 'all' || c.type === type) && (space === 'all' || c.room === space) && norm(term).split(/\s+/).every(q => norm([c.title, c.place, c.memo, c.room, c.phone, types[c.type]].join(' ')).includes(q));
  const addMonths = (iso, m) => {
    if (!validDate(iso) || !Number.isInteger(m) || m < 0) return '';
    const [y, mo, da] = iso.split('-').map(Number);
    const month = mo - 1 + m;
    const nextY = y + Math.floor(month / 12), nextM = month % 12 + 1;
    if (nextY > 9999) return '';
    const nextD = Math.min(da, monthDays(nextY, nextM));
    return nextY + '-' + String(nextM).padStart(2, '0') + '-' + String(nextD).padStart(2, '0');
  };
  const dayNumber = iso => {
    const [y, m, day] = iso.split('-').map(Number);
    return Date.UTC(y, m - 1, day) / 86400000;
  };
  const daysUntil = (iso, reference = today()) => {
    if (!validDate(iso) || !validDate(reference)) return null;
    return dayNumber(iso) - dayNumber(reference);
  };
  const ddayLabel = n => n === null ? '' : n < 0 ? 'D+' + (-n) + ' 지남' : n === 0 ? 'D-day' : 'D-' + n;
  const ddayCls = n => n === null ? '' : n < 0 ? 'over' : n === 0 ? 'today' : n <= 7 ? 'soon' : '';
  const dueDate = x => (x.cycle && x.checked) ? addMonths(x.checked, x.cycle) : '';
  const selection = () => cards.filter(x => selected.has(x.id));
  const name = x => x.title + (x.sample ? ' (예시)' : '');
  const dateKo = iso => iso ? iso.slice(0, 4) + '.' + iso.slice(5, 7) + '.' + iso.slice(8, 10) + (validDate(iso) ? '' : ' (날짜 재확인 필요)') : '';
  const today = () => { const n = new Date(); return n.getFullYear() + '-' + String(n.getMonth() + 1).padStart(2, '0') + '-' + String(n.getDate()).padStart(2, '0'); };

  function render() {
    const q = $('#search').value, hits = cards.filter(c => match(c, q, filter));
    const list = $('#cards');
    list.replaceChildren();
    $('#count').textContent = q || filter !== 'all' || space !== 'all' ? '검색 결과 ' + hits.length + '개 / 전체 ' + cards.length + '개' : '카드 ' + cards.length + '개';
    $('#empty').hidden = Boolean(hits.length);
    $('#empty-text').textContent = cards.length ? '해당하는 카드가 없어요. 다른 검색어를 입력해 보세요.' : '아직 카드가 없어요. 수도, 전기, 가전부터 하나씩 추가해 보세요.';
    $('#sample').hidden = Boolean(cards.length);
    $('#reset-filter').hidden = !cards.length;
    for (const x of hits) {
      const li = d.createElement('li');
      li.className = 'card';
      const row = d.createElement('div');
      row.className = 'card-head';
      const badgeRow = d.createElement('div');
      badgeRow.className = 'badge-row';
      badgeRow.append(txt('span', types[x.type] + (x.sample ? ' · 예시' : ''), 'category'));
      if (x.room) badgeRow.append(txt('span', '📍 ' + x.room, 'category'));
      if (x.checked) badgeRow.append(txt('span', '확인 ' + dateKo(x.checked), 'checked-on'));
      const dd = dueDate(x);
      if (dd) {
        const n = daysUntil(dd);
        badgeRow.append(txt('span', '관리 ' + ddayLabel(n), 'badge-due ' + ddayCls(n)));
      }
      if (x.warranty && validDate(x.warranty)) {
        const wn = daysUntil(x.warranty);
        badgeRow.append(txt('span', '보증 ' + ddayLabel(wn), 'badge-warranty ' + ddayCls(wn)));
      }
      const edit = txt('button', '수정', 'tertiary edit');
      edit.type = 'button';
      edit.setAttribute('aria-label', x.title + ' 수정');
      edit.addEventListener('click', () => open(x.id));
      row.append(badgeRow, edit);
      li.append(row, txt('h3', x.title));
      if (x.place) li.append(txt('p', x.place));
      if (x.memo) li.append(txt('p', x.memo, 'muted'));
      if (dd) li.append(txt('p', '다음 관리일 ' + dateKo(dd) + (x.cycle ? ' (' + (x.cycle === 1 ? '매월' : x.cycle + '개월마다') + ')' : ''), 'muted due-line'));
      if (x.warranty) li.append(txt('p', '보증 만료 ' + dateKo(x.warranty), 'muted warranty-line'));
      const acts = d.createElement('div');
      acts.className = 'card-actions';
      if (x.phone) {
        const tel = txt('a', '📞 ' + x.phone + ' 전화', 'tel');
        tel.href = 'tel:' + x.phone.replace(/[^0-9+]/g, '');
        tel.setAttribute('aria-label', name(x) + ' 전화 걸기');
        acts.append(tel);
      }
      if (x.cycle) {
        const done = txt('button', '✓ 오늘 확인 완료', 'secondary done-btn');
        done.type = 'button';
        done.setAttribute('aria-label', name(x) + ' 오늘 확인 완료 표시');
        done.addEventListener('click', () => {
          x.checked = today();
          if (save()) status(x.title + ' — 오늘(' + dateKo(today()) + ') 확인 완료로 표시했어요.');
          render();
        });
        acts.append(done);
      }
      if (acts.children.length) li.append(acts);
      const label = txt('label', '', 'choose');
      const option = d.createElement('input');
      option.type = 'checkbox';
      option.checked = selected.has(x.id);
      option.setAttribute('aria-label', name(x) + ' 공유 선택');
      option.addEventListener('change', () => { if (option.checked) selected.add(x.id); else selected.delete(x.id); showShare(); });
      label.append(option, d.createTextNode('공유할 카드로 선택'));
      li.append(label);
      list.append(li);
    }
    renderDue();
    showShare();
  }
  function dueItems() {
    const out = [];
    for (const x of cards) {
      const dd = dueDate(x);
      if (dd) { const n = daysUntil(dd); if (n !== null && n <= 7) out.push({x, kind: '관리', date: dd, n}); }
      if (x.warranty) { const wn = daysUntil(x.warranty); if (wn !== null && wn <= 30 && wn >= 0) out.push({x, kind: '보증 만료', date: x.warranty, n: wn}); }
    }
    return out.sort((a, b) => a.n - b.n);
  }
  let lastNotify = '';
  function maybeNotify(items) {
    try {
      if (localStorage.getItem(NOTIFY_KEY) !== '1' || !('Notification' in window) || Notification.permission !== 'granted') return;
      if (!items.length || lastNotify === today()) return;
      lastNotify = today();
      const body = items.slice(0, 4).map(i => i.x.title + ' (' + i.kind + ' ' + ddayLabel(i.n) + ')').join(' / ');
      new Notification('우리집 관리 할 일이 있어요', {body, tag: 'home-manual-due'});
    } catch {}
  }
  function renderDue() {
    const box = $('#dueStrip'); if (!box) return;
    const items = dueItems();
    if (!items.length) {
      box.hidden = true; box.replaceChildren();
      return;
    }
    box.hidden = false;
    box.replaceChildren();
    const head = d.createElement('div');
    const cnt = items.filter(i => i.n < 0 || i.kind === '보증 만료').length;
    head.innerHTML = '<b>⏰ 챙길 일 ' + items.length + '건</b>' + (cnt ? ' <span class="warn">(기한 지남·보증 만료 포함)</span>' : '');
    box.append(head);
    const ul = d.createElement('ul');
    for (const i of items) {
      const li = d.createElement('li');
      const c = i.n < 0 ? 'over' : 'warn';
      li.innerHTML = '<span class="' + c + '">' + i.kind + ' ' + ddayLabel(i.n) + '</span> — ' + i.x.title.replace(/[<>&]/g, '') + ' (' + dateKo(i.date) + ')';
      ul.append(li);
    }
    box.append(ul);
    const btn = d.createElement('button');
    btn.type = 'button'; btn.className = 'secondary';
    let on = false; try { on = localStorage.getItem(NOTIFY_KEY) === '1'; } catch {}
    if ('Notification' in window && Notification.permission === 'granted') {
      btn.textContent = on ? '🔔 브라우저 알림 켜짐 (끄기)' : '🔔 브라우저 알림 켜기';
      btn.addEventListener('click', () => {
        try { localStorage.setItem(NOTIFY_KEY, on ? '0' : '1'); } catch {}
        renderDue();
      });
      box.append(btn);
    } else {
      btn.textContent = '🔔 브라우저 알림 켜기';
      btn.addEventListener('click', async () => {
        if (!('Notification' in window)) { status('이 브라우저는 알림을 지원하지 않아요. 기한은 화면의 D-day로 확인하세요.'); return; }
        try {
          const res = await Notification.requestPermission();
          if (res === 'granted') {
            localStorage.setItem(NOTIFY_KEY, '1');
            status('브라우저 알림을 켰어요. 앱을 열 때 챙길 일이 있으면 알려드려요.');
            lastNotify = '';
            render();
          } else status('브라우저 알림 권한이 꺼져 있어요. 화면의 D-day 배지로 확인해 주세요.', true);
        } catch { status('알림 권한을 요청하지 못했어요.'); }
      });
      box.append(btn);
    }
    maybeNotify(items);
  }
  function showShare() {
    const xs = selection();
    $('#selection-count').textContent = '선택한 카드 ' + xs.length + '개';
    $('#selection-hint').hidden = xs.length > 0;
    $('#selected').replaceChildren(...xs.map(x => txt('li', name(x))));
    for (const k of ['copy', 'print', 'unselect']) $('#' + k).disabled = !xs.length;
  }
  function open(id) {
    const x = cards.find(c => c.id === id);
    editedId = x ? x.id : null;
    $('#edit-title').textContent = x ? '카드 수정' : '새 카드';
    for (const k of ['title', 'place', 'memo', 'checked', 'phone', 'warranty']) $('#' + k).value = x?.[k] || '';
    $('#type').value = x?.type || 'water';
    $('#room').value = x?.room || '';
    $('#cycle').value = String(x?.cycle || 0);
    $('#remove').hidden = !x;
    labels();
    $('#editor').showModal();
    $('#title').focus();
  }
  function labels() {
    const x = $('#type').value;
    $('#place-label').textContent = x === 'contact' ? '공개 문의처 또는 찾는 위치' : x === 'device' ? '모델명 또는 라벨 위치' : '위치';
    $('#place').placeholder = x === 'contact' ? '예: 관리실 게시판' : x === 'device' ? '예: 제품 뒷면 라벨' : '예: 현관 옆 벽장 위쪽';
  }
  function blankFilter() {
    filter = 'all'; space = 'all';
    $('#search').value = '';
    d.querySelectorAll('[data-filter]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.filter === filter)));
    d.querySelectorAll('[data-space]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.space === space)));
  }
  function shareText(xs) {
    const head = ['우리집 사용설명서' + (homeName ? ' · ' + homeName : ''), '작성 ' + dateKo(today())];
    return head.join('\n') + '\n\n' + xs.map(x => ['[' + types[x.type] + (x.room ? ' · ' + x.room : '') + '] ' + name(x), x.place, x.memo, x.phone ? '전화 ' + x.phone : '', x.checked ? '확인 ' + dateKo(x.checked) : '', dueDate(x) ? '다음 관리 ' + dateKo(dueDate(x)) : '', x.warranty ? '보증 만료 ' + dateKo(x.warranty) : ''].filter(Boolean).join('\n')).join('\n\n');
  }
  function fallbackCopy(s) {
    const a = d.createElement('textarea');
    a.value = s;
    a.className = 'copy-fallback';
    a.setAttribute('readonly', '');
    a.setAttribute('aria-label', '선택한 카드 공유 텍스트');
    $('#status').after(a);
    a.focus();
    a.select();
    let done = false;
    try { done = d.execCommand('copy'); } catch {}
    if (done) { status('선택한 카드를 복사했어요.'); setTimeout(() => a.remove(), 600); }
    else status('복사가 막혀 있어요. 아래 상자에서 직접 복사해 주세요.');
  }

  $('#new').addEventListener('click', () => open(null));
  $('#type').addEventListener('change', labels);
  $('#close').addEventListener('click', () => $('#editor').close());
  $('#editor').addEventListener('close', () => $('#new').focus());
  $('#home').value = homeName;
  $('#home').addEventListener('input', () => { homeName = $('#home').value.trim().slice(0, 40); save(); });
  $('#edit-form').addEventListener('submit', e => {
    e.preventDefault();
    const title = $('#title').value.trim();
    if (!title) { $('#title').setCustomValidity('카드 이름을 입력하세요.'); $('#title').reportValidity(); return; }
    const checkedRaw = $('#checked').value.trim();
    const checked = isoDate(checkedRaw);
    if (checkedRaw && !checked) { $('#checked').setCustomValidity('실제로 있는 날짜를 입력해 주세요. 예: 2026-12-06. 비워 두어도 됩니다.'); $('#checked').reportValidity(); return; }
    const warrantyRaw = $('#warranty').value.trim();
    const warranty = isoDate(warrantyRaw);
    if (warrantyRaw && !warranty) { $('#warranty').setCustomValidity('실제로 있는 날짜를 입력해 주세요. 예: 2028-03-31. 비워 두어도 됩니다.'); $('#warranty').reportValidity(); return; }
    const c = clean({
      id: editedId || (globalThis.crypto?.randomUUID?.() || 'card-' + Date.now() + Math.random().toString(36).slice(2, 7)),
      type: $('#type').value, title,
      place: $('#place').value.trim(), memo: $('#memo').value.trim(),
      checked, room: $('#room').value, phone: $('#phone').value.trim(),
      cycle: Number($('#cycle').value) || 0, warranty,
      sample: cards.find(x => x.id === editedId)?.sample ?? false
    });
    if (editedId) cards = cards.map(x => x.id === editedId ? c : x);
    else cards = [c, ...cards];
    if (save()) status('카드를 저장했어요. 저장 내용은 이 기기에만 남아요.');
    blankFilter();
    $('#editor').close();
    render();
  });
  $('#title').addEventListener('input', () => $('#title').setCustomValidity(''));
  $('#checked').addEventListener('input', () => $('#checked').setCustomValidity(''));
  $('#checked').addEventListener('blur', () => { const v = isoDate($('#checked').value); if (v) $('#checked').value = v; });
  $('#warranty').addEventListener('input', () => $('#warranty').setCustomValidity(''));
  $('#warranty').addEventListener('blur', () => { const v = isoDate($('#warranty').value); if (v) $('#warranty').value = v; });
  $('#remove').addEventListener('click', () => {
    if (!editedId) return;
    const ix = cards.findIndex(x => x.id === editedId);
    if (ix < 0 || !confirm('이 카드를 지울까요?')) return;
    lastDeleted = {card: cards[ix], index: ix};
    cards = cards.filter(x => x.id !== editedId);
    selected.delete(editedId);
    if (save()) {
      const n = status('카드를 삭제했어요.');
      const undo = txt('button', '되돌리기', 'secondary');
      undo.type = 'button';
      undo.addEventListener('click', () => {
        if (!lastDeleted) return;
        cards = cards.slice();
        cards.splice(Math.min(lastDeleted.index, cards.length), 0, lastDeleted.card);
        lastDeleted = null;
        if (save()) status('카드를 되돌려 놓았어요.');
        render();
      });
      n.append(undo);
    }
    $('#editor').close();
    render();
  });
  $('#sample').addEventListener('click', () => {
    if (cards.length) return;
    cards = sample.map(x => ({...x}));
    if (save()) status('예시를 담았어요. 실제 집 정보로 바꾸려면 새 카드를 추가하세요.');
    render();
  });
  $('#clear').addEventListener('click', () => {
    if (!cards.length || !confirm('이 기기의 우리집 카드를 모두 지울까요? 되돌릴 수 없어요.')) return;
    cards = [];
    selected.clear();
    lastDeleted = null;
    try { localStorage.removeItem(KEY); status('모든 카드를 지웠어요. 백업 파일이 있다면 다시 불러올 수 있어요.'); }
    catch { status('이 브라우저의 저장 내용을 지우지 못했어요.', true); }
    blankFilter();
    render();
  });
  $('#search').addEventListener('input', render);
  $('#reset-filter').addEventListener('click', () => { blankFilter(); render(); $('#search').focus(); });
  d.querySelectorAll('[data-filter]').forEach(b => b.addEventListener('click', () => {
    filter = b.dataset.filter;
    d.querySelectorAll('[data-filter]').forEach(x => x.setAttribute('aria-pressed', String(x === b)));
    render();
  }));
  d.querySelectorAll('[data-space]').forEach(b => b.addEventListener('click', () => {
    space = b.dataset.space;
    d.querySelectorAll('[data-space]').forEach(x => x.setAttribute('aria-pressed', String(x === b)));
    render();
  }));
  $('#unselect').addEventListener('click', () => { selected.clear(); render(); $('#share-title').tabIndex = -1; $('#share-title').focus(); });
  const safeShare = () => confirm('선택한 카드만 복사하거나 인쇄합니다. 주소나 개인 연락처 등 숨길 정보가 없는지 확인했나요?');
  $('#copy').addEventListener('click', async () => {
    const xs = selection();
    if (!xs.length || !safeShare()) return;
    const s = shareText(xs);
    try {
      await navigator.clipboard.writeText(s);
      status('선택한 ' + xs.length + '개 카드를 복사했어요. 메시지에 붙여넣어 보내세요.');
    } catch { fallbackCopy(s); }
  });
  $('#print').addEventListener('click', () => {
    const xs = selection();
    if (!xs.length || !safeShare()) return;
    const p = $('#print-zone');
    const head = d.createElement('div');
    head.className = 'print-head';
    head.append(txt('h1', '우리집 사용설명서' + (homeName ? ' · ' + homeName : '')));
    head.append(txt('p', '인쇄 ' + dateKo(today()) + ' · 카드 ' + xs.length + '개 · 이 문서는 위치 기록용입니다'));
    p.replaceChildren(head);
    for (const x of xs) {
      const a = txt('article', '', 'print-card');
      a.append(txt('h2', name(x)), txt('p', types[x.type] + (x.room ? ' · ' + x.room : '') + (x.checked ? ' · 확인 ' + dateKo(x.checked) : ''), 'print-type'));
      if (x.place) a.append(txt('p', x.place));
      if (x.phone) a.append(txt('p', '전화 ' + x.phone));
      if (x.memo) a.append(txt('p', x.memo));
      if (dueDate(x)) a.append(txt('p', '다음 관리 ' + dateKo(dueDate(x))));
      if (x.warranty) a.append(txt('p', '보증 만료 ' + dateKo(x.warranty)));
      p.append(a);
    }
    window.print();
  });
  $('#export').addEventListener('click', () => {
    if (!cards.length) { status('내려받을 카드가 없어요. 먼저 카드를 추가해 주세요.', true); return; }
    const data = {app:'home-manual', v:2, exportedAt:new Date().toISOString(), homeName, cards};
    const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], {type:'application/json'}));
    const a = d.createElement('a');
    a.href = url;
    a.download = '우리집-사용설명서-백업-' + today().replace(/-/g, '') + '.json';
    d.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
    status('백업 파일을 내려받았어요. 다른 기기에서 ‘백업 불러오기’로 열 수 있어요.');
  });
  $('#import').addEventListener('change', async e => {
    const f = e.target.files?.[0];
    e.target.value = '';
    if (!f) return;
    if (f.size > 1024 * 1024) { status('백업 파일이 너무 커요(1MB 이하만 가능).', true); return; }
    try {
      const v = JSON.parse(await f.text());
      const list = Array.isArray(v) ? v : (Array.isArray(v?.cards) ? v.cards : null);
      if (!list) throw new Error('cards');
      const incoming = list.filter(okCard).map(clean).slice(0, 500);
      if (!incoming.length) { status('백업 파일에서 카드를 찾지 못했어요.', true); return; }
      if (cards.length && !confirm('지금 이 기기의 카드 ' + cards.length + '개를 백업 파일의 ' + incoming.length + '개로 바꿀까요? (현재 카드는 먼저 백업해 두세요)')) return;
      cards = incoming;
      if (!Array.isArray(v) && typeof v.homeName === 'string') { homeName = v.homeName.slice(0, 40); $('#home').value = homeName; }
      selected.clear();
      lastDeleted = null;
      if (save()) status('백업에서 카드 ' + incoming.length + '개를 불러왔어요.');
      blankFilter();
      render();
    } catch { status('백업 파일을 읽지 못했어요. 이 앱에서 내려받은 JSON 파일인지 확인해 주세요.', true); }
  });
  render();
})();
