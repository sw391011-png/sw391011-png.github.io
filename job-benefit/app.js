'use strict';
(() => {
  const $ = (id) => document.getElementById(id);
  const form = $('form');
  const fmt = new Intl.NumberFormat('ko-KR');
  const won = (n) => fmt.format(n) + '원';
  const YEARS = { '2026': '2026', '2025': '2025', working: '2026' };
  const scopeNotice = {
    working: '아직 다니는 중이면 “지금 퇴사한다면” 기준으로 계산한 2026년 모의 결과예요. 실제 금액은 퇴사일과 그때 시행되는 기준으로 달라져요.',
    other: '2024년 이전 이직자는 이 계산기의 범위가 아니에요. 고용24 모의계산에 실제 이직일을 넣거나 관할 고용센터에 확인해 주세요.'
  };
  const HINTS = {
    empty: '퇴사 시점과 조건을 고르면 적용 기준을 함께 보여드려요.',
    fill: '조건을 모두 고르면 버튼을 누르지 않아도 바로 계산돼요.',
    blocked: '퇴사 시점을 먼저 골라 주세요.'
  };
  let last = null;

  /* ── 화면 상태 ─────────────────────────────────────────── */
  function scopeStatus() {
    const status = $('year').value;
    return { status, allowed: Object.prototype.hasOwnProperty.call(YEARS, status), year: YEARS[status], message: scopeNotice[status] || '' };
  }

  function clearInvalid() {
    form.querySelectorAll('[aria-invalid]').forEach((el) => el.removeAttribute('aria-invalid'));
  }

  function hideError() {
    $('error').hidden = true;
    $('error').textContent = '';
  }

  function showError(e) {
    $('error').textContent = e.message;
    $('error').hidden = false;
    if (e.field) {
      const field = $(e.field);
      if (field) field.setAttribute('aria-invalid', 'true');
    }
  }

  function reset(hint) {
    for (const id of ['total', 'daily', 'days', 'monthly']) $(id).textContent = '—';
    $('basis').textContent = hint;
    $('detailBlock').hidden = true;
    $('roundBody').textContent = '';
    $('warning').hidden = true;
    hideError();
    clearInvalid();
    last = null;
  }

  function syncScope() {
    const scope = scopeStatus();
    $('benefitFields').disabled = !scope.allowed;
    $('benefitFields').hidden = !scope.allowed;
    $('yearMessage').textContent = scope.message;
    $('yearNotice').hidden = !scope.message;
    if (!scope.allowed) reset(scope.message ? HINTS.blocked : HINTS.empty);
    return scope;
  }

  function syncMode() {
    const mode = $('mode').value;
    form.querySelectorAll('.fieldgroup').forEach((group) => {
      const mine = group.dataset.mode === mode;
      group.hidden = !mine;
      group.querySelectorAll('input').forEach((input) => { input.disabled = !mine; });
    });
    $('hoursWrap').hidden = mode === 'known';
  }

  /* ── 값 모으기 ─────────────────────────────────────────── */
  const num = (id) => {
    const v = $(id).valueAsNumber;
    return Number.isFinite(v) ? v : undefined;
  };

  function collect() {
    const mode = $('mode').value;
    const data = {
      year: YEARS[$('year').value],
      age: num('age'),
      disabled: ({ yes: true, no: false })[$('group').value],
      band: $('band').value === '' ? undefined : Number($('band').value),
      mode,
      hours: $('hours').value === '' ? undefined : Number($('hours').value)
    };
    if (mode === 'wage') {
      data.wage = num('wage');
      data.periodDays = $('period').value === '' ? 91 : num('period');
    } else if (mode === 'base') {
      data.base = num('baseAmount');
    } else if (mode === 'known') {
      data.known = num('knownAmount');
    }
    return data;
  }

  function profileFilled() {
    return Number.isFinite(num('age')) && $('group').value !== '' && $('band').value !== '';
  }

  function amountFilled() {
    const mode = $('mode').value;
    if (mode === 'wage') return Number.isFinite(num('wage'));
    if (mode === 'base') return Number.isFinite(num('baseAmount'));
    return Number.isFinite(num('knownAmount'));
  }

  /* ── 그리기 ───────────────────────────────────────────── */
  function paint(r) {
    last = r;
    $('total').textContent = won(r.total);
    $('daily').textContent = won(r.daily);
    $('days').textContent = r.days + '일';
    $('monthly').textContent = won(r.monthly);

    const ageCol = r.senior ? '50세 이상·장애인' : '50세 미만';
    const hoursNote = r.hours === 8 ? '' : ` · 1일 ${r.hours}시간 기준`;
    const estNote = r.mode === 'wage' ? ` · 3개월 ${won(r.estimate.total3m)} ÷ ${r.estimate.periodDays}일 = 기초일액 ${won(r.baseAmount)}` : '';
    $('basis').textContent = `${ageCol} · ${r.bandLabel} · ${r.reason}${hoursNote}${estNote}`;

    $('roundBody').textContent = '';
    r.rounds.forEach((round) => {
      const tr = document.createElement('tr');
      tr.innerHTML = `<td>${round.index}차</td><td>${round.days}일</td><td>${won(round.amount)}</td><td>${won(round.cumulative)}</td>`;
      $('roundBody').appendChild(tr);
    });

    $('earlyText').textContent = `실업 신고 뒤 14일이 지나 바로 재취업해 ${r.days}일이 모두 남아 있었다면, 그 절반인 ${r.early.keepDays}일분 ${won(r.early.amount)}이 최대 참고치예요. 실제로는 재취업 전날 남은 일수로 다시 계산돼요.`;

    if (r.warning) {
      $('warning').textContent = r.warning;
      $('warning').hidden = false;
    } else {
      $('warning').hidden = true;
    }

    $('detailBlock').hidden = false;
    hideError();
    clearInvalid();
  }

  function render(opts = {}) {
    const scope = scopeStatus();
    if (!scope.allowed) {
      reset(scope.message ? HINTS.blocked : HINTS.empty);
      return false;
    }
    try {
      const result = Benefit.calculate(collect());
      paint(result);
      return true;
    } catch (e) {
      if (opts.live && !(profileFilled() && amountFilled())) {
        reset(HINTS.fill);
        return false;
      }
      reset('입력값을 확인한 뒤 다시 계산해 주세요.');
      showError(e);
      if (opts.focus && e.field && $(e.field)) $(e.field).focus();
      return false;
    }
  }

  /* ── 복사 ─────────────────────────────────────────────── */
  function buildText() {
    if (!last) return '';
    const r = last;
    const lines = [
      '[실업급여(구직급여) 예상 계산]',
      `· 이직 기준: ${r.yearLabel} 이직`,
      `· 조건: 만 ${$('age').value}세 · ${r.senior ? '50세 이상 또는 법령상 장애인' : '50세 미만'} · 피보험기간 ${r.bandLabel}`,
      `· 1일 예상액: ${won(r.daily)} (${r.reason}${r.hours === 8 ? '' : `, 1일 ${r.hours}시간`})`,
      `· 소정급여일수: ${r.days}일`,
      `· 예상 총액: ${won(r.total)}`,
      `· 월(30일) 환산: ${won(r.monthly)}`,
      `· 지급 예상: ${r.rounds.slice(0, 3).map((x) => `${x.index}차 ${x.days}일 ${won(x.amount)}`).join(' → ')}${r.rounds.length > 3 ? ` → … (${r.rounds.length}회)` : ''}`,
      `· 조기재취업수당 참고(전액 남은 경우): ${won(r.early.amount)}`,
      '',
      '※ 실업인정 결과에 따라 실제 금액·입금일은 달라집니다. 정부 공식 서비스가 아닌 참고용 추정치입니다.'
    ];
    return lines.join('\n');
  }

  function copyFallback(text) {
    const area = document.createElement('textarea');
    area.value = text;
    area.setAttribute('readonly', '');
    area.style.position = 'fixed';
    area.style.top = '-1000px';
    document.body.appendChild(area);
    area.select();
    let ok = false;
    try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
    document.body.removeChild(area);
    return ok;
  }

  async function copyResult() {
    const button = $('copy');
    const text = buildText();
    if (!text) return;
    let ok = false;
    if (navigator.clipboard && window.isSecureContext) {
      try { await navigator.clipboard.writeText(text); ok = true; } catch (e) { ok = false; }
    }
    if (!ok) ok = copyFallback(text);
    button.textContent = ok ? '복사했어요' : '복사하지 못했어요';
    button.classList.toggle('copied', ok);
    setTimeout(() => { button.textContent = '결과 복사하기'; button.classList.remove('copied'); }, 2200);
  }

  /* ── 예시 채우기 ──────────────────────────────────────── */
  const EXAMPLES = {
    wage: { year: '2026', age: '35', group: 'no', band: '1', mode: 'wage', wage: '3500000', period: '91', hours: '8' },
    base: { year: '2026', age: '35', group: 'no', band: '1', mode: 'base', baseAmount: '110000', hours: '8' },
    known: { year: '2026', age: '52', group: 'no', band: '3', mode: 'known', knownAmount: '67500', hours: '8' },
    sample: { year: '2026', age: '35', group: 'no', band: '1', mode: 'wage', wage: '3500000', period: '91', hours: '8' }
  };

  function applyExample(key) {
    const values = EXAMPLES[key] || EXAMPLES.sample;
    for (const [id, value] of Object.entries(values)) {
      const el = $(id);
      if (el) el.value = value;
    }
    syncScope();
    syncMode();
    if (render({ focus: false })) {
      $('result').focus();
      $('result').scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }

  /* ── 이벤트 ───────────────────────────────────────────── */
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    if (render({ focus: true })) $('result').focus();
  });

  form.addEventListener('change', (e) => {
    if (e.target.id === 'year') syncScope();
    if (e.target.id === 'mode') syncMode();
    if (!scopeStatus().allowed) return;
    render({ live: true });
  });

  form.addEventListener('input', (e) => {
    if (e.target.id === 'year') return;
    render({ live: true });
  });

  $('example').addEventListener('click', () => applyExample('sample'));
  document.querySelectorAll('[data-example]').forEach((button) => {
    button.addEventListener('click', () => applyExample(button.dataset.example));
  });
  $('copy').addEventListener('click', copyResult);

  /* ── 시작 ─────────────────────────────────────────────── */
  syncMode();
  syncScope();
  reset(HINTS.fill);
})();
