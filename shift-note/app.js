'use strict';
(() => {
  const d = document;
  const $ = (s) => d.querySelector(s);
  const items = $('#issues');
  const tpl = $('#issue-template');
  const KEY = 'shift-note-v1';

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

  let model = { day: today(), shift: '', area: '', issues: [blank()], sample: false };
  try {
    const data = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (data && Array.isArray(data.issues)) {
      model = { ...model, ...data, issues: data.issues.map((x) => ({ ...blank(), ...x })) };
    }
  } catch { status('저장된 기록을 불러오지 못했어요. 새 기록으로 시작합니다.', true); }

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
    const has = sorted.length > 0;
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
    return [head.join('\n'), ...sorted.map((x) => [
      '[' + x.state + (x.priority && x.state !== '완료' ? ' / 우선 확인' : '') + '] ' + (x.title || '제목 미입력'),
      ...Object.entries(labels).filter(([k]) => x[k]).map(([k, l]) => l + ': ' + fmt(k, x[k])),
      ...(x.state !== '완료' && !x.next ? ['다음 조 확인: 미입력'] : [])
    ].join('\n'))].join('\n\n');
  }

  function briefText() {
    const sorted = sortIssues(model.issues).filter((x) => x.state !== '완료');
    const lines = ['[교대 인수인계] ' + metaLine()];
    if (!sorted.length) {
      lines.push('미완료 인계 항목 없음');
    } else {
      for (const x of sorted) {
        lines.push('• ' + (x.title.trim() || '제목 미입력') + ' [' + x.state + (x.priority ? '·우선' : '') + ']');
        if (x.next) lines.push('  → ' + x.next.replace(/\n+/g, ' '));
        else if (x.action) lines.push('  → ' + x.action.replace(/\n+/g, ' '));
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
    model = { day: today(), shift: '', area: '', issues: [blank()], sample: false };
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

  $('#mobilebar').hidden = false;
  syncMeta();
  list();
  report();
  if (localStorage.getItem(KEY)) setSaveState(true);
  else $('#save-state').textContent = '이 기기에 자동 저장';
})();
