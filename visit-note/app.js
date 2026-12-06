'use strict';
(() => {
  const d = document, $ = id => d.getElementById(id);
  const KEY = 'visit-note-draft-v1';
  const fields = [
    ['change', '가장 먼저 말할 변화'], ['start', '시작한 때'], ['frequency', '빈도·지속 시간'],
    ['difference', '달라진 점'], ['medicine', '약·영양제·알레르기'], ['questions', '물어볼 질문']
  ];
  const example = {
    hospital: '동네 내과 (예시)',
    visit: '',
    change: '며칠 전부터 밤에 기침 때문에 두세 번 깨요.',
    start: '지난주 월요일 저녁',
    frequency: '자는 동안 주로 발생',
    difference: '처음엔 낮에도 있었지만 최근에는 밤에 더 신경 쓰여요.',
    medicine: '약 봉투를 가져갈 예정이에요. 구체적인 이름은 확인 필요.',
    questions: '어떤 변화가 있으면 다시 방문해야 하나요?\n다음 진료 전에 따로 기록해 둘 내용이 있나요?'
  };
  let exampleActive = false, pending = null, savedAt = '';
  const values = () => fields.map(([id, label]) => [label, $(id).value.trim()]).filter(([, val]) => val);
  const isoDate = s => {
    const m = String(s || '').trim().match(/^(\d{4})[.\-\/\s]?(\d{1,2})[.\-\/\s]?(\d{1,2})\.?$/);
    if (!m) return '';
    const y = Number(m[1]), mo = Number(m[2]), da = Number(m[3]);
    if (y < 1900 || y > 2100 || mo < 1 || mo > 12 || da < 1 || da > 31) return '';
    return y + '-' + String(mo).padStart(2, '0') + '-' + String(da).padStart(2, '0');
  };
  const visitLabel = () => {
    const v = isoDate($('visit').value);
    if (!v) return '';
    const [y, m, d] = v.split('-');
    return '진료 예정 ' + y + '년 ' + Number(m) + '월 ' + Number(d) + '일';
  };
  const fullText = () => {
    const meta = [$('hospital').value.trim(), visitLabel()].filter(Boolean).join(' · ');
    return ['진료 준비 메모', meta, exampleActive ? '[연습용 예시 · 실제 기록 아님]' : '', ...values().map(([label, text]) => label + '\n' + text)].filter(Boolean).join('\n\n');
  };
  function render() {
    const rows = values(), target = $('summary');
    const meta = [$('hospital').value.trim(), visitLabel()].filter(Boolean).join(' · ');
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
      target.append(row);
    }
    const none = !rows.length;
    for (const id of ['copy', 'share', 'print']) $(id).disabled = none;
  }
  function apply(action) {
    if (!values().length) { action(); return; }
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
    for (const [id] of fields) $(id).value = typeof v.fields[id] === 'string' ? v.fields[id].slice(0, 700) : '';
    $('hospital').value = typeof v.hospital === 'string' ? v.hospital.slice(0, 60) : '';
    $('visit').value = isoDate(v.visit) || '';
    exampleActive = false;
    savedAt = typeof v.savedAt === 'string' ? v.savedAt : '';
    render();
  }
  $('form').addEventListener('submit', e => e.preventDefault());
  $('visit').addEventListener('blur', () => { const v = isoDate($('visit').value); if (v) $('visit').value = v; render(); });
  $('form').addEventListener('input', () => { $('status').textContent = ''; render(); });
  $('review').addEventListener('click', () => { $('preview').focus(); $('status').textContent = '오른쪽 한 장 메모를 확인하세요.'; });
  $('sample').addEventListener('click', () => apply(() => {
    for (const [id] of fields) $(id).value = example[id];
    $('hospital').value = example.hospital;
    $('visit').value = '';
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
    if (!values().length && !$('hospital').value.trim()) { $('change').focus(); $('status').textContent = '저장할 내용을 먼저 적어 주세요.'; return; }
    const data = {fields:{}, hospital:$('hospital').value.trim().slice(0, 60), visit:isoDate($('visit').value), savedAt:new Date().toISOString()};
    for (const [id] of fields) data.fields[id] = $(id).value.slice(0, 700);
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
