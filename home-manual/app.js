'use strict';
(() => {
  const d = document, $ = s => d.querySelector(s);
  const KEY = 'family-home-manual-companion-v2', OLD = 'family-home-manual-v1';
  const types = {water:'수도', power:'전기', device:'가전', contact:'연락처', other:'기타'};
  const sample = [
    {id:'sample-water',type:'water',title:'세대 수도 밸브 위치',place:'현관 안쪽 벽장 하단 (예시)',memo:'벽장 안쪽의 표시를 먼저 확인하세요. 실제 조작은 관리실 안내를 따르세요.',checked:'',sample:true},
    {id:'sample-power',type:'power',title:'차단기함 위치',place:'현관 신발장 상단 (예시)',memo:'차단기함 표기에 방 이름을 구분해 두었어요.',checked:'',sample:true},
    {id:'sample-device',type:'device',title:'세탁기 모델 확인',place:'세탁기 문 안쪽 제품 라벨 (예시)',memo:'서비스 문의 전 라벨의 모델명을 확인하세요.',checked:'',sample:true},
    {id:'sample-contact',type:'contact',title:'아파트 관리실',place:'공동현관 게시판 (예시)',memo:'연락처와 운영시간은 게시판의 최신 안내를 확인하세요.',checked:'',sample:true}
  ];
  let cards = [], homeName = '', filter = 'all', editedId = null, lastDeleted = null;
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
  const isoDate = s => {
    const m = String(s || '').trim().match(/^(\d{4})[.\-\/\s]?(\d{1,2})[.\-\/\s]?(\d{1,2})\.?$/);
    if (!m) return '';
    const y = Number(m[1]), mo = Number(m[2]), da = Number(m[3]);
    if (y < 1900 || y > 2100 || mo < 1 || mo > 12 || da < 1 || da > 31) return '';
    return y + '-' + String(mo).padStart(2, '0') + '-' + String(da).padStart(2, '0');
  };
  const match = (c, term, type) => (type === 'all' || c.type === type) && norm(term).split(/\s+/).every(q => norm([c.title, c.place, c.memo, types[c.type]].join(' ')).includes(q));
  const selection = () => cards.filter(x => selected.has(x.id));
  const name = x => x.title + (x.sample ? ' (예시)' : '');
  const dateKo = iso => iso ? iso.slice(0, 4) + '.' + iso.slice(5, 7) + '.' + iso.slice(8, 10) : '';
  const today = () => { const n = new Date(); return n.getFullYear() + '-' + String(n.getMonth() + 1).padStart(2, '0') + '-' + String(n.getDate()).padStart(2, '0'); };

  function render() {
    const q = $('#search').value, hits = cards.filter(c => match(c, q, filter));
    const list = $('#cards');
    list.replaceChildren();
    $('#count').textContent = q || filter !== 'all' ? '검색 결과 ' + hits.length + '개 / 전체 ' + cards.length + '개' : '카드 ' + cards.length + '개';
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
      badgeRow.append(txt('span', types[x.type] + (x.sample ? ' · 예시' : ''), 'category'));
      if (x.checked) badgeRow.append(txt('span', '확인 ' + dateKo(x.checked), 'checked-on'));
      const edit = txt('button', '수정', 'tertiary edit');
      edit.type = 'button';
      edit.setAttribute('aria-label', x.title + ' 수정');
      edit.addEventListener('click', () => open(x.id));
      row.append(badgeRow, edit);
      li.append(row, txt('h3', x.title));
      if (x.place) li.append(txt('p', x.place));
      if (x.memo) li.append(txt('p', x.memo, 'muted'));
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
    showShare();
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
    for (const k of ['title', 'place', 'memo', 'checked']) $('#' + k).value = x?.[k] || '';
    $('#type').value = x?.type || 'water';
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
    filter = 'all';
    $('#search').value = '';
    d.querySelectorAll('[data-filter]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.filter === filter)));
  }
  function shareText(xs) {
    const head = ['우리집 사용설명서' + (homeName ? ' · ' + homeName : ''), '작성 ' + dateKo(today())];
    return head.join('\n') + '\n\n' + xs.map(x => ['[' + types[x.type] + '] ' + name(x), x.place, x.memo, x.checked ? '확인 ' + dateKo(x.checked) : ''].filter(Boolean).join('\n')).join('\n\n');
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
    if (checkedRaw && !checked) { $('#checked').setCustomValidity('날짜는 2026-12-06처럼 입력해 주세요. 비워 두어도 됩니다.'); $('#checked').reportValidity(); return; }
    const c = clean({
      id: editedId || (globalThis.crypto?.randomUUID?.() || 'card-' + Date.now() + Math.random().toString(36).slice(2, 7)),
      type: $('#type').value, title,
      place: $('#place').value.trim(), memo: $('#memo').value.trim(),
      checked,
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
      a.append(txt('h2', name(x)), txt('p', types[x.type] + (x.checked ? ' · 확인 ' + dateKo(x.checked) : ''), 'print-type'));
      if (x.place) a.append(txt('p', x.place));
      if (x.memo) a.append(txt('p', x.memo));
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
