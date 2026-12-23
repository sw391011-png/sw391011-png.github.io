'use strict';
(() => {
  const rooms = [
    ['entry', '현관', ['현관문·도어록', '신발장·바닥', '문틀·벽면 균열', '인터폰·초인종']],
    ['living', '거실·침실', ['벽·바닥·천장', '창문·방충망', '조명·콘센트 표시', '콘센트 접지·과열 흔적', '바닥 들뜸·걷는 소리', '커튼·블라인드', '벽걸이 TV 자리', '등기구 점멸·소음']],
    ['kitchen', '주방', ['싱크대·수전', '수납장·상판', '포함된 가전 상태', '배수구·트랩 냄새', '가스 밸브·배관 연결', '후드·환풍기', '타일·코킹 오염']],
    ['bath', '욕실', ['수전·변기·세면대', '바닥·배수 상태', '환풍기·거울', '타일 줄눈·곰팡이', '세면대·욕조 하부 누수 흔적', '문 잠금·손잡이']],
    ['utility', '베란다·다용도실', ['창문·결로 흔적', '세탁기 자리·배수', '분전함·차단기 표시', '보일러·가스 배관 누설 흔적', '베란다 외벽·난간']]
  ];
  const DANGER_WORDS = ['가스', '누설', '누수', '배관', '전기', '차단기', '분전함', '콘센트', '보일러'];
  const AFTER = [
    { id: 'jeonip', label: '전입신고 (주민센터·정부24)', due: 14, note: '입주한 날부터 14일 이내 · 신분증·임대차계약서 지참' },
    { id: 'hwak', label: '확정일자 받기 (주민센터·인터넷등기소)', due: 0, note: '임대차 계약서 지참 · 받는 날 바로' },
    { id: 'lease-report', label: '주택 임대차계약 신고 (대상인 경우)', due: 30, note: '신고 대상 계약은 체결일 기준 30일 이내 · 공동 신고 원칙. 지역·금액·예외는 공식 안내 확인' },
    { id: 'meter', label: '전기·수도·가스 계량기 지침 사진·문자 전달', due: 1, note: '입주 당일~다음 날 · 이사 전후 사용량 구분' },
    { id: 'apt', label: '관리사무소 입주 신고 · 주차 등록', due: 1, note: '관리규약·주차 스티커·출입카드 안내' },
    { id: 'key', label: '열쇠·카드·출입 비밀번호 변경 확인', due: 0, note: '이전 입주자·중개인 열쇠 회수 확인' },
    { id: 'address', label: '주소 변경 (배송·은행·카드·휴대폰)', due: 7, note: '전입신고 후 주소 이전' },
    { id: 'insure', label: '화재·누수 보험(보증금 보험 포함) 확인', due: 7, note: '계약서·특약 내용과 함께 확인' }
  ];
  const flat = rooms.flatMap(([id, room, items]) => items.map((name, i) => [id + '-' + i, room, name]));
  const fields = ['inspection-date', 'keys', 'electric', 'water', 'gas'];
  const label = { 'inspection-date': '점검일', keys: '열쇠·카드', electric: '전기 계량기', water: '수도 계량기', gas: '가스 계량기' };
  const textBy = { ok: '정상', issue: '이상 있음', na: '해당 없음', '': '미확인' };
  const blank = () => ({ fields: {}, items: {}, after: { done: {}, moveDate: '', contractDate: '' }, sample: false });
  const isoDate = (s) => {
    const v = String(s || '');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(v) || v.startsWith('0000')) return '';
    const d = new Date(v + 'T00:00:00Z');
    return Number.isFinite(d.getTime()) && d.toISOString().slice(0, 10) === v ? v : '';
  };
  const normAfter = (a) => ({
    done: (a && typeof a.done === 'object' && a.done) || {},
    moveDate: isoDate(a && a.moveDate),
    contractDate: isoDate(a && a.contractDate)
  });
  const key = 'move-day-check:v1';

  let data;
  try { data = JSON.parse(localStorage.getItem(key) || 'null') || blank(); } catch { data = blank(); }
  if (!data.fields || !data.items) data = blank();
  data.after = normAfter(data.after);
  data.sample = !!data.sample;

  const objectURLs = new Set();
  let pics = [];
  let db = null;
  let busy = false;
  let dbError = false;
  let filter = 'all';

  const $ = (id) => document.getElementById(id);
  const status = (text) => { const n = $('status'); if (n) n.textContent = text; };
  const today = () => {
    const n = new Date();
    return [n.getFullYear(), String(n.getMonth() + 1).padStart(2, '0'), String(n.getDate()).padStart(2, '0')].join('-');
  };
  const clock = () => {
    const n = new Date();
    return String(n.getHours()).padStart(2, '0') + ':' + String(n.getMinutes()).padStart(2, '0');
  };
  function setSaveState(ok = true) {
    const n = $('save-state');
    if (!n) return;
    n.dataset.error = String(!ok);
    n.textContent = ok ? '저장됨 · ' + clock() : '저장 실패';
  }
  function store() {
    try {
      localStorage.setItem(key, JSON.stringify(data));
      setSaveState(true);
    } catch {
      status('이 기기에 메모를 저장하지 못했어요. 현재 탭에서 문구를 만들어 복사해 두세요.');
      setSaveState(false);
    }
  }

  function open() {
    return new Promise((resolve, reject) => {
      const req = indexedDB.open('move-day-photos:v1', 1);
      req.onupgradeneeded = () => req.result.createObjectStore('photos', { keyPath: 'id' });
      req.onerror = () => reject(req.error);
      req.onsuccess = () => resolve(req.result);
    });
  }
  function tx(mode, command) {
    return new Promise((resolve, reject) => {
      if (!db) { reject(new Error('no-photo-storage')); return; }
      const t = db.transaction('photos', mode);
      const s = t.objectStore('photos');
      const req = command(s);
      t.oncomplete = () => resolve(req.result);
      t.onerror = () => reject(t.error);
      t.onabort = () => reject(t.error);
    });
  }
  function part(id) {
    if (!data.items[id]) data.items[id] = { status: '', note: '' };
    return data.items[id];
  }

  const itemNodes = new Map();
  const picBoxes = new Map();
  function photoNumbers() {
    const map = new Map();
    let n = 0;
    for (const [id] of flat) for (const p of pics) if (p.item === id) map.set(p.id, ++n);
    return map;
  }
  function itemLabelOf(id) {
    const row = flat.find(([fid]) => fid === id);
    return row ? row[1] + ' / ' + row[2] : id;
  }

  let photoRefsChanged = false;
  function refreshPhotoRefs() {
    // The numbering is across rooms, not per room. Refresh every displayed caption.
    for (const [id, box] of picBoxes) picUI(id, box);
    if ($('message').value.trim()) {
      photoRefsChanged = true;
      $('report-status').textContent = '사진 목록이 바뀌어 기존 문구의 사진 번호가 달라질 수 있어요. 문구를 다시 만들거나 번호를 직접 확인하세요.';
    }
  }

  function picUI(id, box) {
    for (const img of box.querySelectorAll('img')) {
      URL.revokeObjectURL(img.src);
      objectURLs.delete(img.src);
    }
    box.replaceChildren();
    const list = pics.filter((p) => p.item === id);
    const nums = photoNumbers();
    list.forEach((pic, i) => {
      const no = nums.get(pic.id) || (i + 1);
      const fig = document.createElement('figure');
      const img = document.createElement('img');
      const del = document.createElement('button');
      const dl = document.createElement('a');
      img.alt = '점검 사진 #' + no + ' (' + itemLabelOf(id) + ')';
      img.src = URL.createObjectURL(pic.blob);
      objectURLs.add(img.src);
      dl.href = img.src;
      dl.download = '입주점검-사진' + no + '-' + id + '-' + (i + 1) + '.jpg';
      dl.className = 'outline';
      dl.textContent = '사진 #' + no + ' 저장';
      del.type = 'button';
      del.className = 'outline';
      del.textContent = '사진 #' + no + ' 삭제';
      const cap = document.createElement('figcaption');
      cap.textContent = '사진 #' + no + ' · ' + itemLabelOf(id);
      del.addEventListener('click', async () => {
        if (busy) return;
        busy = true;
        try {
          await tx('readwrite', (s) => s.delete(pic.id));
          pics = pics.filter((p) => p.id !== pic.id);
          refreshPhotoRefs();
          update();
          status('사진을 삭제했어요.');
        } catch { status('사진을 삭제하지 못했어요.'); }
        finally { busy = false; }
      });
      fig.append(img, cap, dl, del);
      box.append(fig);
    });
  }

  async function imageFile(file) {
    if (file.size > 20 * 1024 * 1024) throw new Error('too-large');
    const src = URL.createObjectURL(file);
    try {
      const img = new Image();
      img.src = src;
      await img.decode();
      const ratio = Math.min(1, 1280 / Math.max(img.naturalWidth, img.naturalHeight));
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(img.naturalWidth * ratio));
      canvas.height = Math.max(1, Math.round(img.naturalHeight * ratio));
      const c = canvas.getContext('2d');
      c.fillStyle = '#fff';
      c.fillRect(0, 0, canvas.width, canvas.height);
      c.drawImage(img, 0, 0, canvas.width, canvas.height);
      return await new Promise((yes, no) => canvas.toBlob((blob) => (blob ? yes(blob) : no(new Error('conversion'))), 'image/jpeg', 0.78));
    } finally {
      URL.revokeObjectURL(src);
    }
  }

  function applyFilter() {
    for (const [rid, , names] of rooms) {
      const roomEl = document.querySelector('.room[data-room="' + rid + '"]');
      if (!roomEl) continue;
      let visible = 0;
      names.forEach((_, n) => {
        const id = rid + '-' + n;
        const node = itemNodes.get(id);
        if (!node) return;
        const st = part(id).status;
        const match = filter === 'all'
          || (filter === 'unknown' && !st)
          || (filter === 'issue' && st === 'issue');
        node.hidden = !match;
        if (match) visible++;
      });
      roomEl.hidden = visible === 0;
      if (filter !== 'all') roomEl.open = true;
    }
  }

  const addDays = (iso, n) => {
    if (!iso) return '';
    const d = new Date(iso + 'T00:00:00Z');
    d.setUTCDate(d.getUTCDate() + n);
    return Number.isFinite(d.getTime()) ? isoDate(d.toISOString().slice(0, 10)) : '';
  };
  const afterDue = (it, md, cd) => addDays(it.id === 'lease-report' ? isoDate(cd) : isoDate(md), it.due);
  const ddayOf = (iso) => {
    if (!iso) return null;
    const t = new Date(); t.setHours(0, 0, 0, 0);
    const d = new Date(iso + 'T00:00:00');
    return Math.round((d - t) / 86400000);
  };
  const ddayText = (n) => n === null ? '' : n < 0 ? 'D+' + (-n) + ' 지남' : n === 0 ? 'D-day 오늘' : 'D-' + n;
  const ddayCls = (n) => n === null ? '' : n < 0 ? 'over' : n === 0 ? 'today' : n <= 3 ? 'soon' : '';
  const moveDate = () => isoDate($('move-date') ? $('move-date').value : '') || isoDate(data.fields['inspection-date']) || today();
  function renderAfter() {
    const list = $('after-list'); if (!list) return;
    const md = moveDate();
    if ($('move-date') && document.activeElement !== $('move-date')) $('move-date').value = data.after.moveDate || md;
    if ($('contract-date') && document.activeElement !== $('contract-date')) $('contract-date').value = data.after.contractDate;
    list.replaceChildren();
    let done = 0;
    AFTER.forEach((it) => {
      const due = afterDue(it, data.after.moveDate || md, data.after.contractDate);
      const n = ddayOf(due);
      const isDone = !!data.after.done[it.id];
      if (isDone) done++;
      const li = document.createElement('li');
      li.className = 'after-item' + (isDone ? ' done' : '');
      const lab = document.createElement('label');
      const cb = document.createElement('input'); cb.type = 'checkbox'; cb.checked = isDone;
      cb.setAttribute('aria-label', it.label + ' 완료 체크');
      cb.addEventListener('change', () => { data.after.done[it.id] = cb.checked; if (!cb.checked) delete data.after.done[it.id]; store(); renderAfter(); });
      const main = document.createElement('span'); main.className = 'ai-main';
      const tt = document.createElement('span'); tt.className = 'ai-title'; tt.textContent = it.label;
      const sm = document.createElement('small');
      const basis = it.id === 'lease-report' ? '계약일+' + it.due + '일' : it.due === 0 ? '입주일' : '입주일+' + it.due + '일';
      sm.textContent = it.note + (due ? ' · 확인 목표일 ' + due + ' (' + basis + ')' : ' · 계약일 미입력: 날짜 계산·달력 내보내기 보류');
      main.append(tt, sm);
      lab.append(cb, main);
      const badge = document.createElement('span'); badge.className = 'after-badge ' + ddayCls(n); badge.textContent = isDone ? '완료' : ddayText(n);
      li.append(lab, badge);
      list.append(li);
    });
    $('after-sum').textContent = '입주일 ' + (data.after.moveDate || md) + ' 기준 · ' + done + ' / ' + AFTER.length + '개 완료';
    if ($('after-status')) $('after-status').textContent = '';
  }
  function icsAfter() {
    const md = data.after.moveDate || moveDate();
    const dstr = (iso) => iso.replace(/-/g, '');
    const next = (iso) => dstr(addDays(iso, 1));
    const stamp = new Date().toISOString().replace(/[-:]/g, '').slice(0, 15) + 'Z';
    const escI = (s) => String(s || '').replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\n/g, '\\n');
    const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//move-check//after-move//KO', 'CALSCALE:GREGORIAN'];
    let count = 0;
    AFTER.forEach((it) => {
      const due = afterDue(it, md, data.after.contractDate);
      if (!due || !next(due)) return;
      count++;
      lines.push('BEGIN:VEVENT');
      lines.push('UID:move-after-' + it.id + '-' + dstr(due) + '@move-check');
      lines.push('DTSTAMP:' + stamp);
      lines.push('DTSTART;VALUE=DATE:' + dstr(due));
      lines.push('DTEND;VALUE=DATE:' + next(due));
      lines.push('SUMMARY:' + escI('[입주] ' + it.label + (data.after.done[it.id] ? ' (완료)' : '')));
      lines.push('DESCRIPTION:' + escI(it.note + (it.id === 'lease-report' ? ' · 계약일 ' + data.after.contractDate + ' · 참고 날짜(공식 기한 확인)' : ' · 입주일 ' + md)));
      lines.push('BEGIN:VALARM', 'TRIGGER:-P1D', 'ACTION:DISPLAY', 'DESCRIPTION:' + escI(it.label + ' 하루 전'), 'END:VALARM');
      lines.push('END:VEVENT');
    });
    lines.push('END:VCALENDAR');
    const blob = new Blob([lines.join('\r\n')], { type: 'text/calendar;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = '입주후-할일-' + md.replace(/-/g, '') + '.ics';
    document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 1500);
    if ($('after-status')) $('after-status').textContent = '입주 후 할 일 ' + count + '개를 .ics 파일로 저장했어요. (하루 전 알림 포함)' + (count < AFTER.length ? ' 계약일 미입력으로 임대차 신고 일정은 제외했어요.' : '');
  }
  if ($('move-date')) $('move-date').addEventListener('change', () => { data.after.moveDate = isoDate($('move-date').value) || today(); store(); renderAfter(); });
  if ($('contract-date')) $('contract-date').addEventListener('change', () => { data.after.contractDate = isoDate($('contract-date').value); store(); renderAfter(); });
  if ($('after-ics')) $('after-ics').addEventListener('click', icsAfter);

  function update() {
    const checked = flat.filter(([id]) => part(id).status).length;
    const issues = flat.filter(([id]) => part(id).status === 'issue').length;
    const unknown = flat.length - checked;
    $('ratio').textContent = checked + ' / ' + flat.length + '개';
    $('progress').max = flat.length;
    $('progress').value = checked;
    $('defects').textContent = '이상 있음 ' + issues + '개';
    $('photos').textContent = '사진 ' + pics.length + '장';
    $('unknown').textContent = '미확인 ' + unknown + '개';
    $('m-progress').textContent = checked + ' / ' + flat.length + '개 확인';
    for (const [rid, , names] of rooms) {
      const n = names.filter((_, i) => part(rid + '-' + i).status).length;
      const c = $('count-' + rid);
      if (c) c.textContent = n + ' / ' + names.length;
    }
    applyFilter();
  }

  function render() {
    for (const u of objectURLs) URL.revokeObjectURL(u);
    objectURLs.clear();
    itemNodes.clear();
    picBoxes.clear();
    const list = $('room-list');
    list.replaceChildren();

    rooms.forEach(([rid, room, names], ri) => {
      const det = document.createElement('details');
      const sum = document.createElement('summary');
      const count = document.createElement('span');
      const box = document.createElement('div');
      det.className = 'room';
      det.dataset.room = rid;
      det.open = ri === 0;
      sum.textContent = room;
      count.id = 'count-' + rid;
      count.className = 'room-count';
      sum.append(count);
      box.className = 'items';
      det.append(sum, box);

      names.forEach((name, n) => {
        const id = rid + '-' + n;
        const x = part(id);
        const node = $('item-template').content.firstElementChild.cloneNode(true);
        const title = node.querySelector('.item-label');
        const select = node.querySelector('select');
        const note = node.querySelector('.item-notes');
        const detail = node.querySelector('.item-detail');
        const toggle = node.querySelector('.detail-toggle');
        const photo = node.querySelector('.photo-input');
        const pbox = node.querySelector('.photo-list');
        const pStatus = node.querySelector('.photo-status');
        title.textContent = name;
        if (DANGER_WORDS.some((w) => name.includes(w))) {
          const tip = document.createElement('span');
          tip.className = 'item-stop';
          tip.textContent = '⚠ 위험 징후(냄새·스파크·물샘)가 보이면 점검을 멈추고 전문 기관에 연락하세요.';
          title.append(tip);
        }
        title.htmlFor = 'state-' + id;
        select.id = 'state-' + id;
        select.setAttribute('aria-label', name + ' 상태');
        select.value = x.status || '';
        node.dataset.state = select.value;
        note.value = x.note || '';
        detail.id = 'detail-' + id;
        toggle.setAttribute('aria-controls', detail.id);
        itemNodes.set(id, node);
        picBoxes.set(id, pbox);
        const show = (open) => {
          detail.hidden = !open;
          toggle.setAttribute('aria-expanded', String(open));
        };
        show(x.status === 'issue' || Boolean(x.note) || pics.some((p) => p.item === id));

        select.addEventListener('change', () => {
          x.status = select.value;
          node.dataset.state = x.status;
          if (x.status === 'issue') show(true);
          store(); update();
        });
        note.addEventListener('input', () => { x.note = note.value; store(); });
        toggle.addEventListener('click', () => show(detail.hidden));
        photo.addEventListener('change', async () => {
          const file = photo.files && photo.files[0];
          photo.value = '';
          if (!file || busy) return;
          if (dbError || !db) {
            pStatus.textContent = dbError ? '이 브라우저에서 사진 저장을 사용할 수 없어요. 메모에 별도로 남겨주세요.' : '사진 저장을 준비 중이에요. 잠시 후 다시 선택하세요.';
            return;
          }
          if (pics.length >= 25) { pStatus.textContent = '사진은 최대 25장까지 저장할 수 있어요.'; return; }
          busy = true;
          photo.disabled = true;
          pStatus.textContent = '사진을 준비하는 중이에요.';
          try {
            const blob = await imageFile(file);
            const p = { id: crypto.randomUUID ? crypto.randomUUID() : String(Date.now()) + '-' + Math.random(), item: id, blob };
            await tx('readwrite', (s) => s.put(p));
            pics.push(p);
            refreshPhotoRefs();
            update();
            pStatus.textContent = '사진을 이 기기에 저장했어요.';
          } catch {
            pStatus.textContent = '사진을 저장하지 못했어요. 20MB 이하의 JPG·PNG 등 일반 이미지인지 확인해 주세요.';
          } finally {
            busy = false;
            photo.disabled = false;
          }
        });
        picUI(id, pbox);
        box.append(node);
      });
      list.append(det);
    });

    fields.forEach((id) => { $(id).value = data.fields[id] || ''; });
    if (!data.fields['inspection-date']) {
      data.fields['inspection-date'] = today();
      $('inspection-date').value = today();
      store();
    }
    renderAfter();
    update();
  }

  fields.forEach((id) => $(id).addEventListener('input', () => {
    data.fields[id] = $(id).value;
    store();
  }));

  function issueLine(id, room, name) {
    const nums = photoNumbers();
    const ns = pics.filter((p) => p.item === id).map((p) => '#' + (nums.get(p.id) || '?'));
    return '• ' + room + ' / ' + name + ': ' + (part(id).note.trim() || '세부 내용 미기재') + (ns.length ? ' (사진 ' + ns.join(', ') + ')' : '');
  }

  function make() {
    const issues = flat.filter(([id]) => part(id).status === 'issue');
    const unknown = flat.filter(([id]) => !part(id).status);
    const recorded = fields.filter((id) => (data.fields[id] || '').trim()).map((id) => label[id] + ': ' + data.fields[id].trim());
    const lines = [
      data.sample ? '[연습용 예시 · 실제 기록 아님]' : '',
      '안녕하세요. 입주 시점에 확인한 내용을 공유드립니다.',
      '',
      ...recorded
    ];
    lines.push('', '[이상 항목]', ...(!issues.length
      ? ['기록된 이상 항목 없음 (미확인 항목은 아래를 참고해 주세요).']
      : issues.map(([id, room, name]) => issueLine(id, room, name))));
    if (unknown.length) {
      lines.push('', '[미확인 ' + unknown.length + '개]', unknown.map(([, r, n]) => r + ' / ' + n).join(', '));
    }
    if (pics.length) {
      const nums = photoNumbers();
      lines.push('', '[사진 번호 매핑]');
      flat.forEach(([id, room, nm]) => {
        const list = pics.filter((p) => p.item === id);
        if (list.length) lines.push('사진 ' + list.map((p) => '#' + (nums.get(p.id) || '?')).join(', ') + ' → ' + room + ' / ' + nm);
      });
    }
    lines.push('', '이상 항목의 확인과 조치 가능 일정을 알려주시면 감사하겠습니다.');
    return lines.join('\n').replace(/\n{3,}/g, '\n\n').trim();
  }

  const message = $('message');
  function actions() {
    const disabled = !message.value.trim();
    $('copy').disabled = disabled;
    $('print').disabled = disabled;
  }
  message.addEventListener('input', actions);
  $('make').addEventListener('click', () => {
    const next = make();
    if (message.value.trim() && message.value !== next && !window.confirm('직접 편집한 문구가 있다면 새 문구로 바뀌어요. 계속할까요?')) return;
    message.value = next;
    photoRefsChanged = false;
    actions();
    message.focus();
    $('report-status').textContent = '문구를 만들었어요. 보내기 전에 직접 확인하세요.';
  });
  $('copy').addEventListener('click', async () => {
    if (photoRefsChanged && !window.confirm('사진 목록 변경 후 작성한 문구의 사진 번호를 모두 확인했나요?')) return;
    try {
      await navigator.clipboard.writeText(message.value);
      $('report-status').textContent = '문구를 복사했어요.';
    } catch {
      message.focus();
      message.select();
      $('report-status').textContent = '선택된 문구를 직접 복사하세요.';
    }
  });

  function checklistText() {
    const lines = ['입주 첫날 점검표'];
    if (data.fields['inspection-date']) lines.push('점검일: ' + data.fields['inspection-date']);
    lines.push('');
    for (const [rid, room, names] of rooms) {
      lines.push('[' + room + ']');
      names.forEach((name, i) => {
        const id = rid + '-' + i;
        const x = part(id);
        const n = pics.filter((p) => p.item === id).length;
        lines.push('- ' + name + ': ' + (textBy[x.status] || '미확인')
          + (x.note.trim() ? ' — ' + x.note.trim() : '')
          + (n ? ' (사진 ' + n + '장)' : ''));
      });
      lines.push('');
    }
    lines.push('[계량기·열쇠]');
    for (const id of fields.slice(1)) if ((data.fields[id] || '').trim()) lines.push('- ' + label[id] + ': ' + data.fields[id].trim());
    lines.push('', '[전달 문구]', message.value.trim() || '(문구를 만들지 않았어요)');
    return lines.join('\n');
  }
  $('print').addEventListener('click', () => {
    if (photoRefsChanged && !window.confirm('사진 목록 변경 후 작성한 문구의 사진 번호를 모두 확인했나요?')) return;
    $('print-text').textContent = checklistText();
    window.print();
  });

  function anything() {
    return fields.some((id) => data.fields[id]) || flat.some(([id]) => part(id).status || part(id).note) || pics.length > 0 || !!data.after.moveDate || !!data.after.contractDate || Object.keys(data.after.done).length > 0;
  }

  $('example').addEventListener('click', () => {
    if (busy || pics.length) {
      status('저장된 사진이나 진행 중인 작업이 있으면 예시를 넣을 수 없어요.');
      return;
    }
    if (anything() && !window.confirm('현재 점검 내용이 연습용 예시로 바뀝니다. 계속할까요?')) return;
    data = blank();
    data.sample = true;
    data.fields = { 'inspection-date': today(), keys: '현관 카드 2장', electric: '00129 kWh' };
    data.items = { 'entry-0': { status: 'ok', note: '' }, 'living-0': { status: 'issue', note: '거실 창가 아래 벽지에 기존 긁힘이 있음' } };
    message.value = '';
    photoRefsChanged = false;
    actions();
    store();
    render();
    status('연습용 예시를 넣었어요. 실제 점검 전에 기록을 지워주세요.');
  });

  $('clear').addEventListener('click', async () => {
    if (busy || !window.confirm('이 브라우저에 저장한 기록과 사진을 전부 지울까요?')) return;
    try {
      if (db) await tx('readwrite', (s) => s.clear());
      localStorage.removeItem(key);
      data = blank();
      pics = [];
      message.value = '';
      photoRefsChanged = false;
      actions();
      render();
      status('이 기기의 기록을 지웠어요.');
      setSaveState(true);
    } catch {
      status('일부 기록을 지우지 못했어요. 이 사이트의 브라우저 데이터 설정을 확인하세요.');
    }
  });

  $('today').addEventListener('click', () => {
    $('inspection-date').value = today();
    data.fields['inspection-date'] = today();
    store();
  });

  let expanded = false;
  $('expand').addEventListener('click', () => {
    expanded = !expanded;
    document.querySelectorAll('.room').forEach((r) => { if (!r.hidden) r.open = expanded; });
    $('expand').textContent = expanded ? '모두 접기' : '모두 펼치기';
  });

  document.querySelectorAll('[data-filter]').forEach((b) => b.addEventListener('click', () => {
    filter = b.dataset.filter;
    document.querySelectorAll('[data-filter]').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    update();
    if (filter !== 'all') $('rooms').scrollIntoView({ behavior: 'smooth', block: 'start' });
  }));
  document.querySelectorAll('[data-jump]').forEach((b) => b.addEventListener('click', () => {
    filter = b.dataset.jump;
    document.querySelectorAll('[data-filter]').forEach((x) => x.setAttribute('aria-pressed', String(x.dataset.filter === filter)));
    update();
    $('rooms').scrollIntoView({ behavior: 'smooth', block: 'start' });
  }));

  $('m-make').addEventListener('click', () => {
    $('make').click();
    $('report').scrollIntoView({ behavior: 'smooth', block: 'start' });
  });

  $('mobilebar').hidden = false;
  render();
  if (localStorage.getItem(key)) $('save-state').textContent = '이 기기에 저장됨';
  actions();
  (async () => {
    try {
      db = await open();
      pics = await tx('readonly', (s) => s.getAll());
      render();
    } catch {
      dbError = true;
      document.querySelectorAll('.photo-input').forEach((i) => { i.disabled = true; });
      document.querySelectorAll('.photo-status').forEach((p) => { p.textContent = '이 브라우저에서는 사진 저장을 사용할 수 없어요. 메모로 남겨주세요.'; });
    }
  })();
})();
