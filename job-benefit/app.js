'use strict';
(() => {
  const $ = (id) => document.getElementById(id);
  const form = $('form');
  const fmt = new Intl.NumberFormat('ko-KR');
  const won = (n) => fmt.format(n) + '원';
  const manwon = (n) => {
    const man = Math.round(n / 10000);
    return fmt.format(man) + '만 원';
  };
  const YEARS = { '2027': '2027', '2026': '2026', '2025': '2025', working: '2027' };
  const scopeNotice = {
    working: '아직 다니는 중이면 “2027년에 퇴사한다면” 기준으로 계산한 모의 결과예요. 실제 금액은 퇴사일과 그때 시행되는 기준으로 달라져요.',
    other: '2024년 이전 이직자는 이 계산기의 범위가 아니에요. 고용24 모의계산에 실제 이직일을 넣거나 관할 고용센터에 확인해 주세요.'
  };
  const HINTS = {
    empty: '퇴사 시점과 조건을 고르면 적용 기준을 함께 보여드려요.',
    fill: '조건을 모두 고르면 버튼을 누르지 않아도 바로 계산돼요.',
    blocked: '퇴사 시점을 먼저 골라 주세요.'
  };
  const DEFAULT_CMP = { wage: 3500000, periodDays: 91, hours: 8, days: 150 };
  let last = null;

  /* ── 화면 상태 ─────────────────────────────────────────── */
  function scopeStatus() {
    const status = $('year').value;
    return { status, allowed: Object.prototype.hasOwnProperty.call(YEARS, status), year: YEARS[status], message: scopeNotice[status] || '' };
  }

  function capMode() {
    const checked = form.querySelector('input[name="capScenario"]:checked');
    return checked && checked.value === 'revised' ? 'revised' : 'current';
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
    $('stickyTotal').hidden = true;
    $('basis').textContent = hint;
    $('detailBlock').hidden = true;
    $('roundBody').textContent = '';
    $('warning').hidden = true;
    $('capWarn').hidden = true;
    $('scenarioBadge').hidden = true;
    $('cardWrap').hidden = true;
    $('pngStatus').textContent = '';
    hideError();
    clearInvalid();
    last = null;
    renderCompare(null);
  }

  function syncScope() {
    const scope = scopeStatus();
    $('benefitFields').disabled = !scope.allowed;
    $('benefitFields').hidden = !scope.allowed;
    $('yearMessage').textContent = scope.message;
    $('yearNotice').hidden = !scope.message;
    $('capScenarioWrap').hidden = scope.year !== '2027';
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
      capMode: capMode(),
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

  /* ── 결과 그리기 ───────────────────────────────────────── */
  function paint(r) {
    last = r;
    $('total').textContent = won(r.total);
    $('daily').textContent = won(r.daily);
    $('days').textContent = r.days + '일';
    $('monthly').textContent = won(r.monthly);
    $('stickyTotal').hidden = false;
    $('stickyAmount').textContent = won(r.total);
    $('stickyDaily').textContent = `1일 ${won(r.daily)} · ${r.days}일`;
    syncEarly(r);

    const badge = $('scenarioBadge');
    if (r.capPending) {
      badge.hidden = false;
      badge.textContent = r.capMode === 'revised' ? '2027 상한 개정안 70,568원' : '2027 현행 상한 68,100원';
      badge.className = 'badge ' + (r.capMode === 'revised' ? 'badge-pending' : 'badge-current');
    } else {
      badge.hidden = true;
    }

    const ageCol = r.senior ? '50세 이상·장애인' : '50세 미만';
    const hoursNote = r.hours === 8 ? '' : ` · 1일 ${r.hours}시간 기준`;
    const estNote = r.mode === 'wage' ? ` · 3개월 ${won(r.estimate.total3m)} ÷ ${r.estimate.periodDays}일 = 기초일액 ${won(r.baseAmount)}` : (r.mode === 'base' ? ` · 기초일액 ${won(r.baseAmount)}` : '');
    $('basis').textContent = `${ageCol} · ${r.bandLabel} · ${r.reason}${hoursNote}${estNote}`;

    if (r.floorOverCap) {
      $('capWarn').hidden = false;
      $('capWarn').textContent = `2027년 하한 ${won(r.floor)}이 현행 상한 ${won(r.cap)}보다 높아요. 그래서 8시간 근로자는 월급과 관계없이 하한액을 받아요(고용보험법 제46조 제2항). 상한 개정안이 공포되면 상한이 70,568원으로 올라 이 구간도 올라가요.`;
    } else {
      $('capWarn').hidden = true;
    }

    $('roundBody').textContent = '';
    r.rounds.forEach((round) => {
      const tr = document.createElement('tr');
      tr.innerHTML = `<td>${round.index}차</td><td>${round.days}일</td><td>${won(round.amount)}</td><td>${won(round.cumulative)}</td>`;
      $('roundBody').appendChild(tr);
    });

    const cut = Math.round((1 - r.monthly6 / r.monthly) * 100);
    $('round6Text').textContent = `지금 기준은 1차 8일분 뒤 28일분씩 ${r.rounds.length}회예요. 주 6일 지급이 시행되면 1차 7일분·이후 24일분씩 ${r.rounds6.length}회가 되고, 월 입금액은 약 ${won(r.monthly6)}으로 지금(${won(r.monthly)})보다 약 ${cut}% 줄고 받는 기간은 ${r.days}일에서 ${r.periodDays6}일로 늘어나요.`;

    $('earlyText').textContent = `실업 신고 뒤 14일이 지나 바로 재취업해 ${r.days}일이 모두 남아 있었다면, 그 절반인 ${r.early.keepDays}일분 ${won(r.early.amount)}이 최대 참고치예요. 실제로는 재취업 전날 남은 일수로 다시 계산돼요.`;

    if (r.warning) {
      $('warning').textContent = r.warning;
      $('warning').hidden = false;
    } else {
      $('warning').hidden = true;
    }

    $('detailBlock').hidden = false;
    $('pngStatus').textContent = '';
    drawCard(r);
    $('cardWrap').hidden = false;
    renderCompare(r);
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

  /* ── 조기재취업수당 계산기 ─────────────────────────────── */
  function syncEarly(r) {
    if (!r) return;
    if ($('earlyDaily') && !$('earlyDaily').dataset.touched) $('earlyDaily').value = r.daily;
    if ($('earlyTotalDays') && !$('earlyTotalDays').dataset.touched) $('earlyTotalDays').value = r.days;
    updateEarly();
  }

  function addMonthsIso(d, months) {
    const x = new Date(d.getTime());
    x.setMonth(x.getMonth() + months);
    return `${x.getFullYear()}.${String(x.getMonth() + 1).padStart(2, '0')}.${String(x.getDate()).padStart(2, '0')}`;
  }

  function updateEarly() {
    const out = $('earlyOut');
    if (!out) return;
    const daily = Number($('earlyDaily').value) || 0;
    const total = Number($('earlyTotalDays').value) || 0;
    const used = Math.max(0, Number($('earlyUsedDays').value) || 0);
    if (!daily || !total) {
      out.textContent = '1일 구직급여와 소정급여일수를 넣으면 예상 조기재취업수당을 계산해요.';
      return;
    }
    const remaining = Math.max(0, total - used);
    const halfOk = remaining >= total / 2;
    const pay = Math.floor(remaining * daily * 0.5);
    const keep = $('earlyKeep12').checked;
    const retVal = $('earlyReturnDate').value;
    let payDate = '';
    if (retVal) {
      const p = retVal.split('-').map(Number);
      if (p.length === 3 && p[0]) payDate = addMonthsIso(new Date(p[0], p[1] - 1, p[2]), 12);
    }
    out.innerHTML = `<b class="big">${won(pay)}</b>` +
      '<ul>' +
      `<li class="${halfOk ? 'pass' : 'fail'}">${halfOk ? '✓' : '✕'} 남은 소정급여일수 ${fmt.format(remaining)}일 (소정급여일수의 1/2 이상 필요)</li>` +
      `<li>계산: 남은 ${fmt.format(remaining)}일 × 1일 ${won(daily)} × 1/2</li>` +
      `<li class="${keep ? 'pass' : 'fail'}">${keep ? '✓' : '✕'} 재취업 후 12개월 이상 계속 고용 유지</li>` +
      (payDate ? `<li>재취업일 + 12개월 = <b>${payDate}</b> 이후에 신청할 수 있어요.</li>` : '<li>재취업일을 넣으면 지급 가능 시점을 계산해요.</li>') +
      '</ul>';
  }

  /* ── 피보험단위기간 180일 계산기 ───────────────────────── */
  function parseYmd(s) {
    const p = String(s || '').split('-').map(Number);
    return p.length === 3 && p[0] ? new Date(p[0], p[1] - 1, p[2]) : null;
  }

  function updateInsured() {
    const out = $('insuredOut');
    if (!out) return;
    const s = parseYmd($('insStart').value);
    const e = parseYmd($('insEnd').value);
    if (!s || !e || e < s) {
      out.textContent = '입사일과 퇴사일을 순서대로 넣어 주세요.';
      return;
    }
    const calDays = Math.round((e - s) / 86400000) + 1;
    const wd = Number($('insDays').value) || 5;
    const holiday = Number($('insHoliday').value) === 1 ? 1 : 0;
    const paidWeek = Math.min(7, wd + holiday);
    const in18 = Math.min(calDays, 548);
    const insured = Math.round(in18 * paidWeek / 7);
    const ok = insured >= 180;
    const needDays = 180 - insured;
    const weeksNeeded = Math.ceil((180 * 7 / paidWeek) / 7);
    const short = Math.abs(insured - 180);
    out.innerHTML = `<b class="big">약 ${fmt.format(insured)}일 · ${ok ? '추정 180일 이상' : '추정 180일 미만'}</b>` +
      '<ul>' +
      `<li class="${ok ? 'pass' : 'fail'}">${ok ? '✓' : '✕'} ${ok ? '추정상 180일 이상이에요. 실제 유급일수를 확인하세요.' : `${fmt.format(needDays)}일 부족해요(약 ${Math.ceil(needDays / (paidWeek / 7) / 7 * 10) / 10}주 더 필요).`}</li>` +
      `<li>기간 ${fmt.format(calDays)}일(일반 18개월 548일 근사치 적용 ${fmt.format(in18)}일) × 주 유급 ${paidWeek}일 ÷ 7 = 약 ${fmt.format(insured)}일</li>` +
      `<li>180일을 채우려면 주 유급 ${paidWeek}일 기준 약 ${weeksNeeded}주(${(weeksNeeded / 4.345).toFixed(1)}개월)이 필요해요.</li>` +
      (calDays > 548 ? '<li class="fail">일반 18개월을 548일로 근사했어요. 실제 달력 기준기간 및 법정 예외는 확인하세요.</li>' : '') +
      '</ul>';
  }

  /* ── 12월 vs 1월 비교 ─────────────────────────────────── */
  function compareInput(r) {
    if (r) {
      if (r.baseAmount) return { base: r.baseAmount, hours: r.hours, days: r.days };
      return { wage: DEFAULT_CMP.wage, periodDays: DEFAULT_CMP.periodDays, hours: r.hours, days: r.days };
    }
    return { wage: DEFAULT_CMP.wage, periodDays: DEFAULT_CMP.periodDays, hours: DEFAULT_CMP.hours, days: DEFAULT_CMP.days };
  }

  function renderCompare(r) {
    const input = compareInput(r);
    let cmp;
    try {
      cmp = Benefit.compareLeave(input);
    } catch (e) {
      return;
    }
    $('cmpDaysHead').textContent = cmp.days;
    $('cmpBasis').textContent = r && r.baseAmount
      ? `내 조건: 기초일액 ${won(cmp.base)} · 1일 ${cmp.hours}시간 · 소정급여일수 ${cmp.days}일`
      : `예시: 월 ${won(DEFAULT_CMP.wage)} · 1일 ${cmp.hours}시간 · 소정급여일수 ${cmp.days}일`;
    $('cmpHelp').textContent = r && r.baseAmount
      ? '위 계산에 넣은 조건으로 비교했어요.'
      : '위에서 계산하면 내 조건으로 바뀌어요.';

    const rows = [
      { label: '2026년 12월 31일 퇴사', basis: '2026년 기준', d: cmp.december, note: '' },
      { label: '2027년 1월 1일 퇴사', basis: '2027년 · 현행 상한', d: cmp.january, note: '' },
      { label: '2027년 1월 1일 퇴사', basis: '2027년 · 개정안', d: cmp.januaryRevised, note: '공포 전' }
    ];
    const why = { floor: '하한', floorOverCap: '하한(상한보다 높음)', cap: '상한', ratio: '60%', known: '확인 일액' };
    $('cmpBody').textContent = '';
    rows.forEach((row) => {
      const tr = document.createElement('tr');
      tr.innerHTML = `<th scope="row">${row.label}${row.note ? ` <span class="mini-badge">${row.note}</span>` : ''}</th><td>${won(row.d.daily)}</td><td>${row.basis} · ${why[row.d.reasonKey] || ''}</td><td>${won(row.d.total)}</td>`;
      $('cmpBody').appendChild(tr);
    });

    const diffCur = cmp.january.total - cmp.december.total;
    const diffRev = cmp.januaryRevised.total - cmp.december.total;
    const perCur = cmp.january.daily - cmp.december.daily;
    const perRev = cmp.januaryRevised.daily - cmp.december.daily;
    const plus = (n) => `${won(Math.abs(n))} ${n >= 0 ? '더' : '덜'}`;
    let note;
    if (perCur === 0) {
      note = `이 조건에서는 12월과 1월의 1일 금액이 같아요(${won(cmp.december.daily)}).`;
    } else {
      note = `1월 퇴사가 12월 퇴사보다 하루 ${plus(perCur)} 받고, ${cmp.days}일 기준으로 ${plus(diffCur)} 받아요(현행 상한).`;
      if (diffRev !== diffCur) note += ` 상한 개정안이 시행되면 하루 ${plus(perRev)}·총 ${plus(diffRev)} 받아 차이가 커져요.`;
    }
    $('cmpNote').textContent = note + ' 다만 12월 급여·상여, 연말정산, 새 직장 입사 시점이 함께 걸리니 금액만 보고 정하기는 어려워요.';
  }

  /* ── 신청 타임라인 ────────────────────────────────────── */
  function renderTimeline() {
    const value = $('lastDay').value;
    const data = Benefit.timeline(value);
    if (!data) {
      $('timelineList').hidden = true;
      $('timelineNote').hidden = true;
      $('timelineEmpty').hidden = false;
      return;
    }
    const list = $('timelineList');
    list.textContent = '';
    data.rows.forEach((row, i) => {
      const li = document.createElement('li');
      li.className = i === 0 ? 'tl-item tl-first' : 'tl-item';
      li.innerHTML = `<span class="tl-day">${row.date}</span><span class="tl-label">${row.label}</span><span class="tl-note">${row.note}</span>`;
      list.appendChild(li);
    });
    $('timelineEmpty').hidden = true;
    list.hidden = false;
    $('timelineNote').hidden = false;
  }

  /* ── 수급자격 간이 체크 ───────────────────────────────── */
  function buildEligibility() {
    const list = $('eligList');
    Benefit.QUESTIONS.forEach((q, index) => {
      const li = document.createElement('li');
      li.className = 'elig-item';
      const opts = q.options.map(([value, label]) => `<label class="elig-opt"><input type="radio" name="${q.id}" value="${value}"> <span>${label}</span></label>`).join('');
      li.innerHTML = `<p class="elig-q"><span class="elig-no">${index + 1}</span> ${q.title}</p><p class="help">${q.help}</p><div class="elig-opts">${opts}</div>`;
      list.appendChild(li);
    });
    $('eligForm').addEventListener('change', updateEligibility);
    $('eligReset').addEventListener('click', () => {
      $('eligForm').reset();
      $('eligResult').hidden = true;
    });
  }

  function updateEligibility() {
    const answers = {};
    Benefit.QUESTIONS.forEach((q) => {
      const checked = $('eligForm').querySelector(`input[name="${q.id}"]:checked`);
      if (checked) answers[q.id] = checked.value;
    });
    const result = Benefit.checkEligibility(answers);
    if (!result.answered) {
      $('eligResult').hidden = true;
      return;
    }
    $('eligResult').hidden = false;
    const verdict = $('eligVerdict');
    verdict.textContent = result.title;
    verdict.className = 'elig-title tone-' + result.tone;
    const feedback = $('eligFeedback');
    feedback.textContent = '';
    result.results.forEach((item) => {
      const q = Benefit.QUESTIONS.find((x) => x.id === item.id);
      const li = document.createElement('li');
      li.className = 'state-' + item.state;
      li.innerHTML = `<b>${q.title}</b><span>${item.text}</span>`;
      feedback.appendChild(li);
    });
  }

  /* ── 공유용 PNG 카드 ──────────────────────────────────── */
  function drawCard(r) {
    const canvas = $('cardCanvas');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const W = 1080, H = 1350;
    const FONT = '"Noto Sans CJK KR", "Malgun Gothic", "Apple SD Gothic Neo", system-ui, sans-serif';

    ctx.clearRect(0, 0, W, H);
    const bg = ctx.createLinearGradient(0, 0, W, H);
    bg.addColorStop(0, '#101719');
    bg.addColorStop(0.55, '#0f1415');
    bg.addColorStop(1, '#16251f');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    const glow = ctx.createRadialGradient(W - 120, 40, 40, W - 120, 40, 620);
    glow.addColorStop(0, 'rgba(157,234,199,0.16)');
    glow.addColorStop(1, 'rgba(157,234,199,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, W, H);

    ctx.strokeStyle = 'rgba(120,160,145,0.35)';
    ctx.lineWidth = 3;
    roundRect(ctx, 44, 44, W - 88, H - 88, 40);
    ctx.stroke();

    // brand
    ctx.fillStyle = '#9deac7';
    ctx.beginPath();
    ctx.arc(108, 128, 26, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#102e24';
    ctx.font = 'bold 26px ' + FONT;
    ctx.textAlign = 'center';
    ctx.fillText('↗', 108, 138);
    ctx.textAlign = 'left';
    ctx.fillStyle = '#f3f7f4';
    ctx.font = 'bold 34px ' + FONT;
    ctx.fillText('전환의 숫자', 152, 140);

    // kicker
    ctx.fillStyle = '#9deac7';
    ctx.font = 'bold 26px ' + FONT;
    ctx.fillText('실업급여 계산기 · 2027년 기준', 88, 236);

    // main line
    ctx.fillStyle = '#b6c5c1';
    ctx.font = 'bold 46px ' + FONT;
    ctx.fillText('내 실업급여', 88, 356);

    ctx.fillStyle = '#f3f7f4';
    ctx.font = 'bold 92px ' + FONT;
    const totalText = manwon(r.total);
    ctx.fillText('총 ' + totalText + ',', 88, 466);

    let x = 88;
    ctx.fillStyle = '#9deac7';
    ctx.font = 'bold 92px ' + FONT;
    const monthText = r.months + '개월';
    const totalWidth = ctx.measureText('총 ' + totalText + ',').width;
    // 두 번째 줄에 개월 수를 크게
    ctx.fillStyle = '#c1ffe1';
    ctx.fillText(monthText, 88, 580);
    x = 88 + ctx.measureText(monthText).width + 28;
    ctx.fillStyle = '#b6c5c1';
    ctx.font = 'bold 44px ' + FONT;
    ctx.fillText('(' + r.days + '일 지급 기준)', x, 572);

    // metrics
    const cards = [
      { label: '1일 금액', value: won(r.daily) },
      { label: '소정급여일수', value: r.days + '일' },
      { label: '이직 기준', value: r.yearLabel }
    ];
    const cw = (W - 176 - 48) / 3;
    cards.forEach((c, i) => {
      const cx = 88 + i * (cw + 24);
      ctx.fillStyle = 'rgba(255,255,255,0.045)';
      roundRect(ctx, cx, 660, cw, 168, 24);
      ctx.fill();
      ctx.strokeStyle = 'rgba(120,160,145,0.28)';
      ctx.lineWidth = 2;
      roundRect(ctx, cx, 660, cw, 168, 24);
      ctx.stroke();
      ctx.fillStyle = '#b6c5c1';
      ctx.font = '30px ' + FONT;
      ctx.fillText(c.label, cx + 28, 716);
      ctx.fillStyle = '#f3f7f4';
      ctx.font = 'bold 44px ' + FONT;
      ctx.fillText(c.value, cx + 28, 782);
    });

    // basis
    const ageCol = r.senior ? '50세 이상·장애인' : '50세 미만';
    ctx.fillStyle = '#b6c5c1';
    const maxLine = W - 176;
    ctx.font = fitFont(ctx, `${ageCol} · ${r.bandLabel} · 1일 ${r.hours}시간`, maxLine, 32, FONT) + 'px ' + FONT;
    ctx.fillText(`${ageCol} · ${r.bandLabel} · 1일 ${r.hours}시간`, 88, 900);
    ctx.font = fitFont(ctx, r.reason, maxLine, 32, FONT) + 'px ' + FONT;
    ctx.fillText(r.reason, 88, 952);

    if (r.capPending) {
      ctx.fillStyle = 'rgba(157,234,199,0.12)';
      roundRect(ctx, 88, 992, 640, 74, 37);
      ctx.fill();
      ctx.fillStyle = '#9deac7';
      ctx.font = 'bold 28px ' + FONT;
      ctx.fillText('2027 상한 ' + (r.capMode === 'revised' ? '개정안 70,568원' : '현행 68,100원'), 122, 1039);
    }

    // footer
    ctx.fillStyle = 'rgba(182,197,193,0.5)';
    ctx.fillRect(88, 1130, W - 176, 2);
    ctx.fillStyle = '#b6c5c1';
    ctx.font = fitFont(ctx, 'sw391011-png.github.io/job-benefit', maxLine, 30, FONT) + 'px ' + FONT;
    ctx.fillText('sw391011-png.github.io/job-benefit', 88, 1190);
    ctx.fillStyle = 'rgba(182,197,193,0.75)';
    const note = '입력값으로 계산한 추정치예요. 실제 수급자격과 금액은 고용센터가 정해요.';
    ctx.font = fitFont(ctx, note, maxLine, 26, FONT) + 'px ' + FONT;
    ctx.fillText(note, 88, 1240);
  }

  // 긴 문장이 카드 테두리를 넘지 않도록 폰트 크기를 줄여 맞춘다.
  function fitFont(ctx, text, maxWidth, start, family, min) {
    let size = start;
    const floor = min || 18;
    for (;;) {
      ctx.font = size + 'px ' + family;
      if (ctx.measureText(text).width <= maxWidth || size <= floor) return size;
      size -= 2;
    }
  }

  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
  }

  function cardFileName() {
    const man = last ? Math.round(last.total / 10000) : 0;
    return `실업급여-예상-${man}만원.png`;
  }

  function canvasBlob(canvas) {
    return new Promise((resolve) => canvas.toBlob((blob) => resolve(blob), 'image/png'));
  }

  async function saveCard() {
    if (!last) return;
    const canvas = $('cardCanvas');
    const status = $('pngStatus');
    const blob = await canvasBlob(canvas);
    if (!blob) { status.textContent = '카드를 만들지 못했어요. 화면을 새로 고친 뒤 다시 시도해 주세요.'; return; }
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = cardFileName();
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 4000);
    status.textContent = 'PNG 카드를 저장했어요. 다운로드 폴더를 확인해 주세요.';
  }

  async function shareCard() {
    if (!last) return;
    const canvas = $('cardCanvas');
    const status = $('pngStatus');
    const blob = await canvasBlob(canvas);
    if (!blob) { status.textContent = '카드를 만들지 못했어요.'; return; }
    const file = new File([blob], cardFileName(), { type: 'image/png' });
    const text = `내 실업급여 총 ${manwon(last.total)}, ${last.months}개월 (1일 ${won(last.daily)} · ${last.days}일)`;
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      try {
        await navigator.share({ files: [file], title: '내 실업급여 예상', text });
        status.textContent = '공유 창을 열었어요.';
        return;
      } catch (e) {
        if (e.name === 'AbortError') return;
      }
    }
    try {
      await navigator.clipboard.writeText(text + ' — https://sw391011-png.github.io/job-benefit/');
      status.textContent = '이 브라우저는 이미지 공유를 지원하지 않아 문구를 복사했어요. 카드는 PNG 저장으로 받아 주세요.';
    } catch (e) {
      status.textContent = '이 브라우저는 이미지 공유를 지원하지 않아요. PNG 저장으로 받아 주세요.';
    }
  }

  /* ── 복사 ─────────────────────────────────────────────── */
  function buildText() {
    if (!last) return '';
    const r = last;
    const capLine = r.capPending ? `· 2027 상한 시나리오: ${r.capMode === 'revised' ? '개정안 70,568원(공포 전)' : '현행 68,100원'}` : null;
    const lines = [
      '[실업급여(구직급여) 예상 계산]',
      `· 이직 기준: ${r.yearLabel} 이직`,
      `· 조건: 만 ${$('age').value}세 · ${r.senior ? '50세 이상 또는 법령상 장애인' : '50세 미만'} · 피보험기간 ${r.bandLabel}`,
      `· 1일 예상액: ${won(r.daily)} (${r.reason}${r.hours === 8 ? '' : `, 1일 ${r.hours}시간`})`,
      capLine,
      `· 소정급여일수: ${r.days}일`,
      `· 예상 총액: ${won(r.total)}`,
      `· 월(30일) 환산: ${won(r.monthly)}`,
      `· 지급 예상: ${r.rounds.slice(0, 3).map((x) => `${x.index}차 ${x.days}일 ${won(x.amount)}`).join(' → ')}${r.rounds.length > 3 ? ` → … (${r.rounds.length}회)` : ''}`,
      `· 조기재취업수당 참고(전액 남은 경우): ${won(r.early.amount)}`,
      '',
      '※ 실업인정 결과에 따라 실제 금액·입금일은 달라집니다. 정부 공식 서비스가 아닌 참고용 추정치입니다.',
      '※ 계산: https://sw391011-png.github.io/job-benefit/' + shareQuery()
    ];
    return lines.filter((line) => line !== null).join('\n');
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

  /* ── 내 조건 링크 공유 ─────────────────────────────────── */
  function shareQuery() {
    const p = new URLSearchParams();
    const set = (key, id) => {
      const el = $(id);
      if (el && el.value !== '') p.set(key, el.value);
    };
    set('y', 'year');
    set('age', 'age');
    set('g', 'group');
    set('b', 'band');
    set('m', 'mode');
    set('w', 'wage');
    set('p', 'period');
    set('ba', 'baseAmount');
    set('kn', 'knownAmount');
    set('h', 'hours');
    set('d', 'lastDay');
    const cap = form.querySelector('input[name="capScenario"]:checked');
    p.set('cap', cap ? cap.value : 'current');
    return '?' + p.toString();
  }

  function restoreFromUrl() {
    let p;
    try { p = new URLSearchParams(location.search); } catch (e) { return false; }
    if (!p || !p.toString()) return false;
    const map = { y: 'year', age: 'age', g: 'group', b: 'band', m: 'mode', w: 'wage', p: 'period', ba: 'baseAmount', kn: 'knownAmount', h: 'hours', d: 'lastDay' };
    let any = false;
    Object.keys(map).forEach((key) => {
      if (!p.has(key)) return;
      const el = $(map[key]);
      if (el) { el.value = p.get(key); any = true; }
    });
    if (p.has('cap')) {
      const r = form.querySelector(`input[name="capScenario"][value="${p.get('cap')}"]`);
      if (r) r.checked = true;
    }
    return any;
  }

  async function copyShareLink() {
    const button = $('shareLink');
    const url = location.origin + location.pathname + shareQuery();
    let ok = false;
    if (navigator.clipboard && window.isSecureContext) {
      try { await navigator.clipboard.writeText(url); ok = true; } catch (e) { ok = false; }
    }
    if (!ok) ok = copyFallback(url);
    button.textContent = ok ? '링크 복사했어요' : '복사하지 못했어요';
    button.classList.toggle('copied', ok);
    setTimeout(() => { button.textContent = '내 조건 링크 복사'; button.classList.remove('copied'); }, 2200);
  }

  /* ── 예시 채우기 ──────────────────────────────────────── */
  const EXAMPLES = {
    wage2027: { year: '2027', age: '35', group: 'no', band: '1', mode: 'wage', wage: '3500000', period: '91', hours: '8', lastDay: '2027-01-31' },
    base2027: { year: '2027', age: '35', group: 'no', band: '1', mode: 'base', baseAmount: '110000', hours: '8', lastDay: '2027-01-31' },
    known: { year: '2027', age: '52', group: 'no', band: '3', mode: 'known', knownAmount: '67500', hours: '8', lastDay: '2027-01-31' },
    sample: { year: '2027', age: '35', group: 'no', band: '1', mode: 'wage', wage: '3500000', period: '91', hours: '8', lastDay: '2027-01-31' }
  };

  function applyExample(key) {
    const values = EXAMPLES[key] || EXAMPLES.sample;
    for (const [id, value] of Object.entries(values)) {
      const el = $(id);
      if (el) el.value = value;
    }
    const current = form.querySelector('input[name="capScenario"][value="current"]');
    if (current) current.checked = true;
    syncScope();
    syncMode();
    renderTimeline();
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
    if (e.target.id === 'lastDay') renderTimeline();
    if (e.target.name === 'capScenario') { render({ live: true }); return; }
    if (!scopeStatus().allowed) return;
    render({ live: true });
  });

  form.addEventListener('input', (e) => {
    if (e.target.id === 'year' || e.target.id === 'lastDay') return;
    render({ live: true });
  });

  ['earlyDaily', 'earlyTotalDays', 'earlyUsedDays', 'earlyReturnDate'].forEach((id) => {
    const el = $(id);
    if (!el) return;
    el.addEventListener('input', () => {
      if (id !== 'earlyUsedDays' && id !== 'earlyReturnDate') el.dataset.touched = '1';
      updateEarly();
    });
    el.addEventListener('change', () => {
      if (id === 'earlyReturnDate') updateEarly();
    });
  });
  $('earlyKeep12').addEventListener('change', updateEarly);
  ['insStart', 'insEnd', 'insDays', 'insHoliday'].forEach((id) => {
    const el = $(id);
    if (!el) return;
    el.addEventListener('input', updateInsured);
    el.addEventListener('change', updateInsured);
  });
  $('example').addEventListener('click', () => applyExample('sample'));
  document.querySelectorAll('[data-example]').forEach((button) => {
    button.addEventListener('click', () => applyExample(button.dataset.example));
  });
  $('copy').addEventListener('click', copyResult);
  $('shareLink').addEventListener('click', copyShareLink);
  $('savePng').addEventListener('click', saveCard);
  $('sharePng').addEventListener('click', shareCard);
  $('cmpExample').addEventListener('click', () => applyExample('wage2027'));
  $('timelineToday').addEventListener('click', () => {
    const now = new Date();
    const iso = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
    $('lastDay').value = iso;
    renderTimeline();
  });

  /* ── 시작 ─────────────────────────────────────────────── */
  const restoredFromUrl = restoreFromUrl();
  buildEligibility();
  syncMode();
  syncScope();
  reset(HINTS.fill);
  renderTimeline();
  renderCompare(null);
  updateEarly();
  updateInsured();
  if (restoredFromUrl) {
    syncMode();
    syncScope();
    renderTimeline();
    render({ live: false });
  }
})();
