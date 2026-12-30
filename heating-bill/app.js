/* 겨울 전기요금·난방비 계산기 — 화면 동작 */
(function () {
  'use strict';

  var C = window.HeatingCalc;
  if (!C) return;

  var APPLIANCES = [
    { id: 'mat', name: '전기장판', icon: '🛏️', watts: 150, hours: 8, maxHours: 24, on: false },
    { id: 'heater', name: '온풍기', icon: '🔥', watts: 2000, hours: 3, maxHours: 12, on: false },
    { id: 'radiator', name: '라디에이터·히터', icon: '♨️', watts: 1000, hours: 5, maxHours: 24, on: false },
    { id: 'ac', name: '에어컨 난방', icon: '❄️', watts: 1000, hours: 4, maxHours: 12, on: false },
    { id: 'induction', name: '인덕션', icon: '🍳', watts: 1800, hours: 0.5, maxHours: 6, on: false },
    { id: 'dryer', name: '건조기', icon: '🧺', watts: 2500, hours: 1, maxHours: 6, on: false }
  ];

  var RESIDENCES = {
    studio: { label: '원룸·오피스텔', contract: 'high' },
    house: { label: '일반 주택·빌라', contract: 'low' },
    apartment: { label: '아파트', contract: 'high' }
  };

  var RESIDENCE_HINT = {
    studio: '원룸·오피스텔은 주택용 고압으로 계산해요. 고지서의 계약종별이 \'주택용 저압\'이면 위에서 저압으로 바꿔 주세요.',
    house: '단독주택·빌라·다세대는 대부분 주택용 저압이에요. 아파트도 세대별 계약이면 저압이에요.',
    apartment: '아파트 단지 전체가 한전과 고압으로 계약(단일계약)하면 주택용 고압이에요. 세대별 계약이면 저압으로 바꿔 주세요.'
  };

  var MONTH_HINT = {
    winter: '12월은 동계예요. 구간은 200·400kWh이고 1,000kWh를 넘으면 슈퍼유저 요금이 붙어요.',
    summer: '7~8월 하계는 구간이 300·450kWh로 넓어져요. 1,000kWh를 넘으면 슈퍼유저 요금이 붙어요.',
    other: '3~6월·9~11월은 기타계절이에요. 구간은 200·400kWh이고 1,000kWh를 넘어도 슈퍼유저 요금은 없어요.'
  };

  var QUARTERS = {
    '2026Q4': { label: '2026년 4분기 (10~12월)', fuel: 5.0, note: '한전 2026-09-21 공지 기준 +5.0원/kWh' },
    '2027Q1': { label: '2027년 1분기 (1~3월)', fuel: 5.0, note: '2026-12-21 02시 확인 기준 2027년 1분기 연료비조정단가는 아직 한전 공식 공지 전이에요(12-21 공지 예정). 12-14 보도 기준 +5.0원 19분기 연속 유지 전망을 적용했으니, 한전 공지 확인 후 직접 입력으로 바꿔 주세요.' },
    custom: { label: '직접 입력', fuel: null, note: '한전 공지·고지서의 연료비조정단가를 직접 넣어 주세요. 범위는 ±5원입니다.' }
  };
  var STORE_KEY = 'heating-bill.v1';

  var DEFAULTS = {
    residence: 'house',
    contract: 'low',
    mode: 'usual',
    usage: 350,
    meterDays: 20,
    household: 3,
    discount: 'none',
    month: new Date().getMonth() + 1,
    quarter: '2026Q4',
    fuel: 5.0,
    target: 0
  };

  var state = {
    residence: DEFAULTS.residence,
    contract: DEFAULTS.contract,
    mode: DEFAULTS.mode,
    usage: DEFAULTS.usage,
    meterDays: DEFAULTS.meterDays,
    household: DEFAULTS.household,
    discount: DEFAULTS.discount,
    month: DEFAULTS.month,
    quarter: DEFAULTS.quarter,
    fuel: DEFAULTS.fuel,
    target: DEFAULTS.target,
    appliances: APPLIANCES.map(function (a) {
      return { id: a.id, watts: a.watts, hours: a.hours, on: a.on };
    })
  };

  var $ = function (id) { return document.getElementById(id); };

  var el = {
    residenceGroup: $('residenceGroup'),
    contractGroup: $('contractGroup'),
    residenceHint: $('residenceHint'),
    modeGroup: $('modeGroup'),
    usageLabel: $('usageLabel'),
    usageInput: $('usageInput'),
    usageRange: $('usageRange'),
    usageHint: $('usageHint'),
    usageChips: $('usageChips'),
    usageMinus: $('usageMinus'),
    usagePlus: $('usagePlus'),
    meterRow: $('meterRow'),
    meterDays: $('meterDays'),
    meterOut: $('meterOut'),
    meterApply: $('meterApply'),
    household: $('household'),
    month: $('month'),
    monthHint: $('monthHint'),
    quarterSelect: $('quarterSelect'),
    fuelInput: $('fuelInput'),
    quarterHint: $('quarterHint'),
    targetInput: $('targetInput'),
    targetWarn: $('targetWarn'),
    discount: $('discount'),
    familyHint: $('familyHint'),
    familyApply: $('familyApply'),
    applianceList: $('applianceList'),
    totalBill: $('totalBill'),
    deltaLine: $('deltaLine'),
    perPerson: $('perPerson'),
    tierBadge: $('tierBadge'),
    gaugeRemain: $('gaugeRemain'),
    gaugeTrack: $('gaugeTrack'),
    gaugeThumb: $('gaugeThumb'),
    gaugeNote: $('gaugeNote'),
    gScale1: $('gScale1'),
    gScale2: $('gScale2'),
    gScale3: $('gScale3'),
    breakdown: $('breakdown'),
    breakdownToggle: $('breakdownToggle'),
    copyBtn: $('copyBtn'),
    shareBtn: $('shareBtn'),
    nativeShareBtn: $('nativeShareBtn'),
    resetBtn: $('resetBtn'),
    contribSub: $('contribSub'),
    contribSummary: $('contribSummary'),
    contribList: $('contribList'),
    contribNote: $('contribNote'),
    mobarBill: $('mobarBill'),
    toast: $('toast')
  };

  var appNodes = {};
  var lastResult = null;
  var lastCopyText = '';
  var toastTimer = null;

  /* ── 유틸 ── */
  function fmt(n) {
    var v = Math.round(Number(n) || 0);
    return v.toLocaleString('ko-KR');
  }
  function fmtKwh(v) {
    var r = Math.round((Number(v) || 0) * 10) / 10;
    if (Math.abs(r - Math.round(r)) < 0.05) return fmt(Math.round(r));
    return r.toFixed(1);
  }
  function fmtRate(v) {
    return (Math.round(v * 10) / 10).toFixed(1) + '원';
  }
  function fmtHours(h) {
    var r = Math.round(h * 2) / 2;
    return Math.abs(r - Math.round(r)) < 0.01 ? String(Math.round(r)) : r.toFixed(1);
  }
  function clamp(v, lo, hi) { return Math.min(hi, Math.max(lo, v)); }
  /* 받침 유무로 조사 고르기: josa('전기장판','이','가') → '이' */
  function josa(word, withFinal, withoutFinal) {
    var s = String(word || '');
    var ch = s.charCodeAt(s.length - 1);
    if (ch < 0xac00 || ch > 0xd7a3) return withFinal;
    return ((ch - 0xac00) % 28) > 0 ? withFinal : withoutFinal;
  }

  /* ── 저장/복원 (localStorage) ── */
  function saveState() {
    try { localStorage.setItem(STORE_KEY, JSON.stringify(state)); } catch (e) { /* 저장 불가 환경 무시 */ }
  }
  function loadState() {
    try {
      var raw = localStorage.getItem(STORE_KEY);
      if (!raw) return false;
      var s = JSON.parse(raw);
      if (!s || typeof s !== 'object') return false;
      if (s.residence && RESIDENCES[s.residence]) state.residence = s.residence;
      if (s.contract === 'low' || s.contract === 'high') state.contract = s.contract;
      if (s.mode === 'usual' || s.mode === 'meter') state.mode = s.mode;
      if (isFinite(s.usage)) state.usage = clamp(Math.round(Number(s.usage)), 0, 3000);
      if (isFinite(s.meterDays)) state.meterDays = clamp(Math.round(Number(s.meterDays)), 1, 62);
      if (isFinite(s.household)) state.household = clamp(Math.round(Number(s.household)), 1, 6);
      if (typeof s.discount === 'string' && C.DISCOUNTS[s.discount]) state.discount = s.discount;
      if (isFinite(s.month) && s.month >= 1 && s.month <= 12) state.month = Math.round(Number(s.month));
      if (typeof s.quarter === 'string' && QUARTERS[s.quarter]) state.quarter = s.quarter;
      if (isFinite(s.fuel)) state.fuel = clamp(Number(s.fuel), -5, 5);
      if (isFinite(s.target)) state.target = clamp(Math.round(Number(s.target)), 0, 3000);
      if (Array.isArray(s.appliances)) {
        s.appliances.forEach(function (a) {
          var t = state.appliances.filter(function (x) { return x.id === a.id; })[0];
          if (!t) return;
          if (isFinite(a.watts)) t.watts = clamp(Number(a.watts), 10, 10000);
          if (isFinite(a.hours)) t.hours = clamp(Number(a.hours), 0, 24);
          t.on = !!a.on;
        });
      }
      return true;
    } catch (e) { return false; }
  }

  function showToast(msg) {
    el.toast.textContent = msg;
    el.toast.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.toast.classList.remove('show'); }, 1900);
  }

  function copyText(text, okMsg) {
    var done = function () { showToast(okMsg); };
    var fallback = function () {
      try {
        var ta = document.createElement('textarea');
        ta.value = text;
        ta.setAttribute('readonly', '');
        ta.style.position = 'fixed';
        ta.style.left = '-9999px';
        document.body.appendChild(ta);
        ta.select();
        var ok = document.execCommand('copy');
        document.body.removeChild(ta);
        if (ok) done(); else showToast('복사가 안 됐어요. 직접 선택해서 복사해 주세요.');
      } catch (e) {
        showToast('복사가 안 됐어요. 직접 선택해서 복사해 주세요.');
      }
    };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(done, fallback);
    } else {
      fallback();
    }
  }

  /* ── 기기 카드 만들기 ── */
  function buildAppliances() {
    var frag = document.createDocumentFragment();
    APPLIANCES.forEach(function (meta) {
      var st = state.appliances.filter(function (a) { return a.id === meta.id; })[0];

      var card = document.createElement('div');
      card.className = 'app';
      card.dataset.id = meta.id;

      var head = document.createElement('div');
      head.className = 'app-head';

      var check = document.createElement('label');
      check.className = 'app-check';
      var cb = document.createElement('input');
      cb.type = 'checkbox';
      cb.className = 'app-on';
      cb.id = 'app-on-' + meta.id;
      cb.checked = !!st.on;
      var icon = document.createElement('span');
      icon.className = 'app-icon';
      icon.setAttribute('aria-hidden', 'true');
      icon.textContent = meta.icon;
      var name = document.createElement('span');
      name.className = 'app-name';
      name.textContent = meta.name;
      check.appendChild(cb); check.appendChild(icon); check.appendChild(name);

      var watt = document.createElement('span');
      watt.className = 'app-watt';
      watt.appendChild(document.createTextNode('평균 '));
      var wi = document.createElement('input');
      wi.type = 'number';
      wi.className = 'app-w';
      wi.inputMode = 'numeric';
      wi.min = '10'; wi.max = '10000'; wi.step = '10';
      wi.value = String(st.watts);
      wi.setAttribute('aria-label', meta.name + ' 평균 소비전력 (와트)');
      watt.appendChild(wi);
      watt.appendChild(document.createTextNode(' W'));

      head.appendChild(check); head.appendChild(watt);

      var body = document.createElement('div');
      body.className = 'app-body';
      var hrow = document.createElement('div');
      hrow.className = 'app-hours-row';
      var hlab = document.createElement('span');
      hlab.className = 'app-hours-label';
      hlab.appendChild(document.createTextNode('하루 '));
      var hout = document.createElement('output');
      hout.className = 'app-hours-out';
      hout.textContent = fmtHours(st.hours);
      hlab.appendChild(hout);
      hlab.appendChild(document.createTextNode('시간'));

      var range = document.createElement('input');
      range.type = 'range';
      range.className = 'app-range';
      range.min = '0'; range.max = String(meta.maxHours); range.step = '0.5';
      range.value = String(st.hours);
      range.setAttribute('aria-label', meta.name + ' 하루 사용 시간');

      hrow.appendChild(hlab); hrow.appendChild(range);

      var est = document.createElement('p');
      est.className = 'app-est';

      body.appendChild(hrow); body.appendChild(est);
      card.appendChild(head); card.appendChild(body);
      frag.appendChild(card);

      appNodes[meta.id] = { meta: meta, card: card, cb: cb, wi: wi, range: range, hout: hout, est: est };

      cb.addEventListener('change', function () {
        st.on = cb.checked;
        update();
      });
      wi.addEventListener('input', function () {
        var v = Number(wi.value);
        if (!isFinite(v)) return;
        st.watts = clamp(v, 0, 10000);
        update();
      });
      wi.addEventListener('blur', function () {
        if (st.watts < 10) st.watts = 10;
        wi.value = String(st.watts);
        update();
      });
      range.addEventListener('input', function () {
        st.hours = clamp(Number(range.value) || 0, 0, meta.maxHours);
        update();
      });
    });
    el.applianceList.appendChild(frag);
  }

  /* ── 입력 상태를 화면 컨트롤에 반영 ── */
  function syncControls() {
    // 주거 형태
    Array.prototype.forEach.call(el.residenceGroup.querySelectorAll('[data-residence]'), function (b) {
      var on = b.dataset.residence === state.residence;
      b.classList.toggle('is-active', on);
      b.setAttribute('aria-checked', on ? 'true' : 'false');
    });
    Array.prototype.forEach.call(el.contractGroup.querySelectorAll('[data-contract]'), function (b) {
      var on = b.dataset.contract === state.contract;
      b.classList.toggle('is-active', on);
      b.setAttribute('aria-checked', on ? 'true' : 'false');
    });
    el.residenceHint.textContent = RESIDENCE_HINT[state.residence] || RESIDENCE_HINT.house;

    // 사용량 모드
    Array.prototype.forEach.call(el.modeGroup.querySelectorAll('[data-mode]'), function (b) {
      var on = b.dataset.mode === state.mode;
      b.classList.toggle('is-active', on);
      b.setAttribute('aria-checked', on ? 'true' : 'false');
    });
    if (state.mode === 'meter') {
      el.usageLabel.textContent = '이번 달 계량기 사용량';
      el.usageHint.textContent = '검침일부터 오늘까지의 사용량을 넣고, 아래에서 한 달(30일)치로 환산해 보세요.';
      el.meterRow.hidden = false;
    } else {
      el.usageLabel.textContent = '평소 한 달 사용량';
      el.usageHint.textContent = '고지서나 한전ON 앱의 \'사용량\'을 넣으면 가장 정확해요.';
      el.meterRow.hidden = true;
    }
    el.meterDays.value = String(state.meterDays);
    var days = clamp(Number(state.meterDays) || 30, 1, 62);
    el.meterOut.textContent = fmt(Math.round(state.usage * 30 / days)) + ' kWh';

    el.usageInput.value = String(state.usage);
    el.usageRange.value = String(Math.min(900, state.usage));
    Array.prototype.forEach.call(el.usageChips.querySelectorAll('[data-usage]'), function (b) {
      b.classList.toggle('is-active', Number(b.dataset.usage) === state.usage);
    });

    el.household.value = String(state.household);
    el.month.value = String(state.month);
    el.discount.value = state.discount;
    el.monthHint.textContent = MONTH_HINT[C.seasonOf(state.month)];
    el.quarterSelect.value = state.quarter;
    if (el.targetInput && document.activeElement !== el.targetInput) el.targetInput.value = String(state.target || 0);
    el.fuelInput.value = String(state.fuel);
    el.fuelInput.disabled = state.quarter !== 'custom';
    el.quarterHint.textContent = QUARTERS[state.quarter].note;

    var famHint = state.household >= 5 && state.discount === 'none';
    el.familyHint.hidden = !famHint;

    // 기기 컨트롤
    state.appliances.forEach(function (st) {
      var n = appNodes[st.id];
      if (!n) return;
      n.cb.checked = !!st.on;
      n.wi.value = String(st.watts);
      n.range.value = String(st.hours);
      n.hout.textContent = fmtHours(st.hours);
      n.range.disabled = !st.on;
      n.card.classList.toggle('is-on', !!st.on);
      n.card.classList.toggle('is-off', !st.on);
    });
  }

  /* ── 결과 렌더 ── */
  function update() {
    var res = C.analyze({
      baseUsage: state.usage,
      contract: state.contract,
      month: state.month,
      discount: state.discount,
      fuel: state.fuel,
      appliances: state.appliances
    });
    lastResult = res;
    var bill = res.total;
    var c = C.TARIFF.contracts[bill.contract];
    var th = bill.thresholds;

    // 큰 숫자
    el.totalBill.textContent = fmt(bill.total);
    el.mobarBill.textContent = fmt(bill.total) + '원';

    if (res.extraKwh > 0.0001) {
      el.deltaLine.innerHTML = '난방기기 빼면 ' + fmt(res.base.total) + '원 → <b>+' + fmt(res.addedCost) + '원</b> (' + fmtKwh(res.extraKwh) + 'kWh 추가)';
    } else {
      el.deltaLine.innerHTML = '아래 <b>3번</b>에서 난방기기를 체크하면 오르는 요금이 보여요.';
    }

    var hhLabel = state.household >= 6 ? '6인 이상' : state.household + '인';
    el.perPerson.textContent = hhLabel + ' 가구 · 1인당 ' + fmt(bill.total / state.household) + '원 · kWh당 평균 ' + (bill.usage > 0 ? bill.perKwh.toFixed(1) : '0.0') + '원';

    // ── 누진 게이지 ──
    var isSuper = bill.superKwh > 0;
    var tierForBadge = isSuper ? '4' : String(bill.tier);
    el.tierBadge.dataset.tier = tierForBadge;
    el.tierBadge.textContent = isSuper ? '슈퍼유저 구간' : '누진 ' + bill.tier + '단계';
    el.gaugeRemain.textContent = '사용량 ' + fmt(bill.usage) + 'kWh';

    var b = res.boundary;
    var note = '';
    var warn = false;
    if (bill.tier === 1 && b.kind === 'tier') {
      note = '1단계예요. <b>' + fmt(b.remain) + 'kWh</b>를 더 쓰면 2단계 — ' + (th[0] + 1) + 'kWh부터는 kWh당 ' + fmtRate(c.rates[0]) + ' → ' + fmtRate(c.rates[1]) + ', 기본요금은 ' + fmt(c.basic[0]) + '원 → ' + fmt(c.basic[1]) + '원이 돼요.';
      if (b.remain <= 30) { warn = true; }
    } else if (bill.tier === 2) {
      var jump2 = c.basic[2] - c.basic[1];
      note = '2단계예요. <b>' + fmt(b.remain) + 'kWh</b>를 더 쓰면 3단계 — ' + (th[1] + 1) + 'kWh부터 기본요금이 ' + fmt(c.basic[1]) + '원 → ' + fmt(c.basic[2]) + '원(+' + fmt(jump2) + '원)으로 오르고, ' + th[1] + 'kWh를 넘는 사용량에는 kWh당 ' + fmtRate(c.rates[2]) + '이 붙어요.';
      if (b.remain <= 30) { warn = true; }
    } else if (bill.tier === 3 && !bill.superSeason) {
      note = '3단계예요. 이 달은 기타계절이라 1,000kWh를 넘어도 슈퍼유저 요금이 없어요. ' + th[1] + 'kWh를 넘는 사용량에는 kWh당 ' + fmtRate(c.rates[2]) + '이 붙어요.';
    } else if (bill.tier === 3 && bill.superSeason && !isSuper) {
      note = '3단계예요. 1,000kWh를 넘으면 ' + bill.seasonLabel + ' 슈퍼유저 — <b>' + fmt(b.remain) + 'kWh</b> 남았어요. 넘는 부분에만 kWh당 ' + fmtRate(c.superRate) + '이 붙어요.';
      if (b.remain <= 50) { warn = true; }
    } else if (isSuper) {
      note = '슈퍼유저 구간이에요. 1,000kWh를 넘은 <b>' + fmt(bill.superKwh) + 'kWh</b>에 kWh당 ' + fmtRate(c.superRate) + '이 붙었어요(3단계 단가 ' + fmtRate(c.rates[2]) + '의 ' + (c.superRate / c.rates[2]).toFixed(1) + '배).';
    } else {
      note = '3단계 상단 구간이에요. 더 써도 기본요금은 그대로고 전력량 단가만 붙어요.';
    }
    if (warn) {
      var nearTxt = b.kind === 'super'
        ? '⚠ 슈퍼유저까지 ' + fmt(b.remain) + 'kWh! 조금만 더 쓰면 넘는 부분에 kWh당 ' + fmtRate(c.superRate) + '이 붙어요. '
        : (b.kind === 'tier' && b.nextTier === 3
          ? '⚠ 3단계까지 ' + fmt(b.remain) + 'kWh! 조금만 더 쓰면 기본요금이 ' + fmt(c.basic[2] - c.basic[1]) + '원 올라요. '
          : '⚠ 다음 구간까지 ' + fmt(b.remain) + 'kWh! ');
      note = nearTxt + note;
      el.gaugeNote.classList.add('is-warn');
    } else {
      el.gaugeNote.classList.remove('is-warn');
    }
    el.gaugeNote.innerHTML = note;

    // ── 목표 사용량 경고 ──
    var target = Math.max(0, Number(state.target) || 0);
    if (el.targetWarn) {
      if (target > 0 && bill.usage > 0) {
        var optsT = { contract: state.contract, month: state.month, discount: state.discount, fuelAdjust: state.fuel };
        var tBill = C.calcBill(target, optsT);
        var overKwh = bill.usage - target;
        el.targetWarn.hidden = false;
        if (overKwh > 0) {
          el.targetWarn.classList.add('is-over');
          el.targetWarn.innerHTML = '⚠ 목표 ' + fmt(target) + 'kWh를 <b>' + fmt(overKwh) + 'kWh 초과</b> 예상 — 약 <b>+' + fmt(bill.total - tBill.total) + '원</b> 더 나가요.';
        } else {
          el.targetWarn.classList.remove('is-over');
          el.targetWarn.innerHTML = '✓ 목표 ' + fmt(target) + 'kWh까지 <b>' + fmt(-overKwh) + 'kWh</b> 남았어요 · 목표 사용 시보다 약 ' + fmt(tBill.total - bill.total) + '원 적어요.';
        }
      } else {
        el.targetWarn.hidden = true;
      }
    }

    renderGuide(bill);

    // 0~1,200kWh 선형 눈금: 구간과 현재 위치에 동일한 축을 사용.
    // 1,200 이상은 오른쪽 끝에 표시하되 실제 사용량은 상단에 그대로 표시한다.
    var axisMax = 1200;
    var superAt = C.TARIFF.superFrom;
    var stops = [0, th[0], th[1], bill.superSeason ? superAt : axisMax, axisMax];
    var segments = el.gaugeTrack.querySelectorAll('.gseg');
    for (var i = 0; i < segments.length; i++) {
      var span = stops[i + 1] - stops[i];
      segments[i].style.flexBasis = (span / axisMax * 100) + '%';
      var progress = span > 0 ? clamp((bill.usage - stops[i]) / span, 0, 1) : 0;
      segments[i].querySelector('i').style.width = (progress * 100).toFixed(2) + '%';
    }
    var superOff = !bill.superSeason;
    el.gaugeTrack.classList.toggle('no-super', superOff);
    el.gaugeTrack.parentNode.querySelector('.gauge-scale').classList.toggle('no-super', superOff);
    el.gScale1.textContent = fmt(th[0]);
    el.gScale2.textContent = fmt(th[1]);
    el.gScale3.textContent = fmt(superAt);
    el.gScale1.style.left = th[0] / axisMax * 100 + '%';
    el.gScale2.style.left = th[1] / axisMax * 100 + '%';
    el.gScale3.style.left = superAt / axisMax * 100 + '%';
    el.gaugeThumb.style.left = 'clamp(9px, ' + (clamp(bill.usage / axisMax, 0, 1) * 100) + '%, calc(100% - 9px))';
    el.gaugeTrack.setAttribute('aria-label', '사용량 ' + fmtKwh(bill.usage) + 'kWh, ' + el.tierBadge.textContent + (bill.usage > axisMax ? ', 눈금 상한 초과' : ''));

    // ── 요금 내역 ──
    var rows = [];
    function row(label, value, cls, detail) {
      rows.push('<div class="brow' + (cls ? ' ' + cls : '') + '"><dt>' + label + (detail ? '<span class="sub-detail">' + detail + '</span>' : '') + '</dt><dd>' + value + '</dd></div>');
    }
    row('기본요금', fmt(bill.basic) + '원', '', bill.tier + '단계');
    if (bill.segments.t1.kwh > 0) row('1단계 ' + fmt(bill.segments.t1.kwh) + 'kWh', fmt(bill.segments.t1.amount) + '원', '', '× ' + fmtRate(bill.segments.t1.rate));
    if (bill.segments.t2.kwh > 0) row('2단계 ' + fmt(bill.segments.t2.kwh) + 'kWh', fmt(bill.segments.t2.amount) + '원', '', '× ' + fmtRate(bill.segments.t2.rate));
    if (bill.segments.t3.kwh > 0) row('3단계 ' + fmt(bill.segments.t3.kwh) + 'kWh', fmt(bill.segments.t3.amount) + '원', '', '× ' + fmtRate(bill.segments.t3.rate));
    if (bill.segments.super.kwh > 0) row('슈퍼유저 ' + fmt(bill.segments.super.kwh) + 'kWh', fmt(bill.segments.super.amount) + '원', '', '× ' + fmtRate(bill.segments.super.rate));
    row('기후환경요금', fmt(bill.climate) + '원', '', fmtRate(bill.climateRate) + ' × ' + fmt(bill.usage) + 'kWh');
    row('연료비조정요금', fmt(bill.fuel) + '원', '', '+' + fmtRate(bill.fuelRate) + ' × ' + fmt(bill.usage) + 'kWh');
    if (bill.discount > 0) row(bill.discountLabel, '−' + fmt(bill.discount) + '원', 'discount');
    row('전기요금계', fmt(bill.subtotal) + '원', 'subtotal');
    row('부가가치세', fmt(bill.vat) + '원', '', '10%');
    row('전력산업기반기금', fmt(bill.fund) + '원', '', '2.7%');
    row('청구 예상액', fmt(bill.total) + '원', 'total');
    el.breakdown.innerHTML = rows.join('');

    // ── 기기 카드 옆 예상 ──
    var itemById = {};
    res.items.forEach(function (it) { itemById[it.id] = it; });
    state.appliances.forEach(function (st) {
      var n = appNodes[st.id];
      if (!n) return;
      var it = itemById[st.id];
      if (st.on) {
        n.est.innerHTML = '월 <b>' + fmtKwh(it.kwh) + '</b>kWh · 월 약 <b>' + fmt(it.contribution) + '</b>원';
      } else {
        var possible = C.applianceKwh(st.watts, st.hours);
        n.est.innerHTML = '체크하면 월 <b>' + fmtKwh(possible) + '</b>kWh가 더해져요';
        if (n.hout) n.hout.textContent = fmtHours(st.hours);
      }
    });

    // ── 기여도 ──
    var active = res.items.filter(function (it) { return it.on && it.kwh > 0; })
      .sort(function (a, b2) { return b2.contribution - a.contribution; });
    if (!active.length) {
      el.contribSummary.hidden = true;
      el.contribNote.hidden = true;
      el.contribList.innerHTML = '<li class="contrib-empty">위 계산기 <b>3번</b>에서 난방기기를 체크하면 기기별 한 달 기여도와 절약액이 여기에 나타나요.</li>';
    } else {
      var top = active.reduce(function (a, b3) { return b3.save1h > a.save1h ? b3 : a; }, active[0]);
      var topMeta = APPLIANCES.filter(function (m) { return m.id === top.id; })[0];
      var sumHtml = '<b>' + topMeta.icon + ' ' + topMeta.name + '</b>' + josa(topMeta.name, '이', '가') + ' 이번 달 요금을 가장 많이 올렸어요 — ';
      if (top.hours >= 3) {
        sumHtml += '하루 3시간 줄이면 <span class="sum-amount">월 ' + fmt(top.save3h) + '원</span> 절약';
      } else {
        sumHtml += '하루 1시간 줄이면 <span class="sum-amount">월 ' + fmt(top.save1h) + '원</span> 절약';
      }
      sumHtml += ' · 난방기기를 모두 빼면 월 <span class="sum-amount">' + fmt(res.addedCost) + '원</span> 아껴요.';
      el.contribSummary.innerHTML = sumHtml;
      el.contribSummary.hidden = false;
      el.contribNote.hidden = false;

      var html = active.map(function (it) {
        var meta = APPLIANCES.filter(function (m) { return m.id === it.id; })[0];
        var chips = '';
        if (it.hours <= 1) {
          chips += '<span class="save-chip">끄면 월 ' + fmt(it.contribution) + '원 절약</span>';
        } else {
          chips += '<span class="save-chip">하루 1시간 ↓ 월 ' + fmt(it.save1h) + '원 절약</span>';
          if (it.hours >= 3) chips += '<span class="save-chip">하루 3시간 ↓ 월 ' + fmt(it.save3h) + '원 절약</span>';
        }
        var pct = Math.round(it.billShare * 1000) / 10;
        return '<li class="citem">' +
          '<div class="citem-top">' +
            '<span class="citem-name">' + meta.icon + ' ' + meta.name + '<small>하루 ' + fmtHours(it.hours) + '시간 · ' + fmtKwh(it.kwh) + 'kWh · ' + fmt(it.watts) + 'W</small></span>' +
            '<span class="citem-cost">' + fmt(it.contribution) + '원<small>전체의 ' + pct + '%</small></span>' +
          '</div>' +
          '<div class="cbar"><i style="width:' + Math.max(4, Math.round(it.share * 100)) + '%"></i></div>' +
          '<p class="citem-tip">' + chips + '</p>' +
        '</li>';
      }).join('');
      el.contribList.innerHTML = html;
    }

    lastCopyText = buildCopyText(res);
    saveState();
  }

  function renderGuide(bill) {
    var c = C.TARIFF.contracts[bill.contract];
    var th = bill.thresholds;
    var opts = { contract: bill.contract, month: bill.month, discount: 'none', fuelAdjust: bill.fuelRate };
    var b1 = C.calcBill(th[1], opts), b2 = C.calcBill(th[1] + 1, opts);
    var jump = b2.total - b1.total;
    var g = function (id) { return document.getElementById(id); };
    if (g('guideBoundaryTag')) {
      g('guideBoundaryTag').textContent = th[1] + 'kWh 경계';
      g('guideBoundaryTitle').textContent = '1kWh 더 썼을 뿐인데 +' + fmt(jump) + '원';
      g('guideBoundaryBody').innerHTML = '전력량요금은 구간별로 나눠 계산하지만 <b>기본요금은 도달한 구간 금액 하나</b>만 붙어요. ' + c.label + ' 기준 ' + th[1] + 'kWh는 ' + fmt(b1.total) + '원, ' + (th[1] + 1) + 'kWh는 ' + fmt(b2.total) + '원이에요. 기본요금이 ' + fmt(c.basic[1]) + '원에서 ' + fmt(c.basic[2]) + '원으로 오르고 넘는 1kWh에는 ' + fmtRate(c.rates[2]) + '이 붙기 때문이에요.';
    }
    if (g('guideSuperTitle')) {
      g('guideSuperTag').textContent = bill.superSeason ? bill.seasonLabel + ' 슈퍼유저' : '슈퍼유저 안내';
      g('guideSuperTitle').textContent = '1,000kWh 넘으면 kWh당 ' + fmtRate(c.superRate);
      var superEx = C.calcBill(1200, opts);
      g('guideSuperBody').innerHTML = '12~2월과 7~8월에는 월 1,000kWh를 넘는 부분에 슈퍼유저 단가가 붙어요. ' + c.label + ' ' + fmtRate(c.superRate) + '(3단계 ' + fmtRate(c.rates[2]) + '의 약 ' + (c.superRate / c.rates[2]).toFixed(1) + '배)이에요. ' + c.label + '으로 1,200kWh를 쓰는 ' + (bill.superSeason ? bill.month + '월' : '동계·하계') + '이면 청구액이 약 ' + fmt(superEx.total) + '원까지 올라가요.';
    }
    if (g('guideHeaterTitle')) {
      var kwh3 = C.applianceKwh(2000, 3), kwh1 = C.applianceKwh(2000, 1);
      var baseU = 350;
      var b0 = C.calcBill(baseU, opts), b3 = C.calcBill(baseU + kwh3, opts), b1h = C.calcBill(baseU + kwh3 - kwh1, opts);
      g('guideHeaterTitle').textContent = '온풍기 하루 3시간 = 한 달 ' + fmtKwh(kwh3) + 'kWh';
      g('guideHeaterBody').innerHTML = '2,000W 온풍기를 하루 3시간 켜면 한 달 ' + fmtKwh(kwh3) + 'kWh를 더 써요. ' + baseU + 'kWh를 쓰던 집이 ' + fmt(baseU + kwh3) + 'kWh가 되어 ' + th[1] + 'kWh 경계를 넘고, 전기요금은 ' + fmt(b0.total) + '원에서 약 ' + fmt(b3.total) + '원으로 뛰어요. 하루 1시간만 줄여도 ' + fmt(baseU + kwh3 - kwh1) + 'kWh가 되어 약 ' + fmt(b1h.total) + '원으로 내려가요. (' + c.label + ' · ' + bill.month + '월 기준)';
    }
  }

  function buildCopyText(res) {
    var bill = res.total;
    var c = C.TARIFF.contracts[bill.contract];
    var lines = [];
    lines.push('⚡ 겨울 전기요금 예상 (' + bill.month + '월 · ' + bill.seasonLabel + ', ' + c.label + ')');
    lines.push('· 주거 형태: ' + (RESIDENCES[state.residence] ? RESIDENCES[state.residence].label : '') + ' (' + c.label + ')');
    lines.push('· 사용량: ' + fmt(bill.usage) + 'kWh' + (res.extraKwh > 0 ? ' (평소 ' + fmt(res.baseUsage) + ' + 난방기기 ' + fmtKwh(res.extraKwh) + ')' : ''));
    lines.push('· 이번 달 예상 전기요금: ' + fmt(bill.total) + '원 (부가세·전력기금 포함)');
    lines.push('· 연료비조정단가: +' + fmtRate(bill.fuelRate) + '/kWh' + (state.quarter === '2027Q1' ? ' (2027년 1분기 · 공식 발표 전 전망)' : state.quarter === '2026Q4' ? ' (2026년 4분기)' : ' (직접 입력)'));
    lines.push('· 누진 단계: ' + (bill.superKwh > 0 ? '3단계 + 슈퍼유저' : bill.tier + '단계') + ' · 기본요금 ' + fmt(bill.basic) + '원 · kWh당 평균 ' + (bill.usage > 0 ? bill.perKwh.toFixed(1) : '0.0') + '원');
    if (bill.discount > 0) lines.push('· 할인: ' + bill.discountLabel + ' −' + fmt(bill.discount) + '원');
    if (res.extraKwh > 0) {
      lines.push('· 난방기기 추가 요금: +' + fmt(res.addedCost) + '원');
      var active = res.items.filter(function (it) { return it.on && it.kwh > 0; })
        .sort(function (a, b2) { return b2.contribution - a.contribution; });
      active.forEach(function (it) {
        var meta = APPLIANCES.filter(function (m) { return m.id === it.id; })[0];
        var tip = it.hours > 1 ? ' · 하루 1시간 줄이면 월 ' + fmt(it.save1h) + '원 절약' : '';
        lines.push('  - ' + meta.name + ' 하루 ' + fmtHours(it.hours) + '시간(' + fmtKwh(it.kwh) + 'kWh): 월 ' + fmt(it.contribution) + '원' + tip);
      });
    }
    lines.push('→ 내 값으로 다시 계산: https://sw391011-png.github.io/heating-bill/' + shareQuery());
    return lines.join('\n');
  }

  /* ── 링크 공유 ── */
  function shareQuery() {
    var p = new URLSearchParams();
    p.set('r', state.residence);
    p.set('c', state.contract);
    p.set('m', String(state.month));
    p.set('u', String(state.usage));
    p.set('mode', state.mode);
    p.set('md', String(state.meterDays));
    p.set('target', String(state.target || 0));
    p.set('hh', String(state.household));
    p.set('d', state.discount);
    p.set('q', state.quarter);
    p.set('f', String(state.fuel));
    var acts = state.appliances.filter(function (a) { return a.on; }).map(function (a) {
      return a.id + ':' + a.watts + ':' + a.hours;
    });
    // 빈 목록도 포함해 수신자 기기에 저장된 기기가 결과에 섞이지 않게 한다.
    p.set('a', acts.join(','));
    return '?' + p.toString();
  }

  function loadFromUrl() {
    var p;
    try { p = new URLSearchParams(window.location.search); } catch (e) { return; }
    if (!p || !p.toString()) return;

    var num = function (key, lo, hi, fallback) {
      if (!p.has(key)) return fallback;
      var v = Number(p.get(key));
      if (!isFinite(v)) return fallback;
      return clamp(v, lo, hi);
    };

    if (p.has('r') && RESIDENCES[p.get('r')]) state.residence = p.get('r');
    if (p.has('c') && (p.get('c') === 'low' || p.get('c') === 'high')) {
      state.contract = p.get('c');
    } else if (RESIDENCES[state.residence]) {
      state.contract = RESIDENCES[state.residence].contract;
    }
    if (p.has('m')) state.month = Math.round(num('m', 1, 12, state.month));
    if (p.has('u')) state.usage = Math.round(num('u', 0, 3000, state.usage));
    if (p.has('hh')) state.household = Math.round(num('hh', 1, 6, state.household));
    if (p.has('d') && C.DISCOUNTS[p.get('d')]) state.discount = p.get('d');
    if (p.has('q') && QUARTERS[p.get('q')]) state.quarter = p.get('q');
    if (p.has('f')) state.fuel = clamp(num('f', -5, 5, state.fuel), -5, 5);
    if (p.get('mode') === 'meter' || p.get('mode') === 'usual') state.mode = p.get('mode');
    else if (p.has('u')) state.mode = 'usual';
    if (p.has('md')) state.meterDays = Math.round(num('md', 1, 62, state.meterDays));
    if (p.has('target')) state.target = Math.round(num('target', 0, 3000, state.target));

    if (p.has('a')) {
      state.appliances.forEach(function (a) { a.on = false; });
      p.get('a').split(',').forEach(function (part) {
        var bits = part.split(':');
        var target = state.appliances.filter(function (a) { return a.id === bits[0]; })[0];
        if (!target) return;
        var w = Number(bits[1]);
        var h = Number(bits[2]);
        if (isFinite(w)) target.watts = clamp(w, 10, 10000);
        if (isFinite(h)) target.hours = clamp(h, 0, 24);
        target.on = true;
      });
    }
  }

  /* ── 이벤트 연결 ── */
  function bindEvents() {
    el.residenceGroup.addEventListener('click', function (e) {
      var btn = e.target.closest('[data-residence]');
      if (!btn) return;
      state.residence = btn.dataset.residence;
      state.contract = RESIDENCES[state.residence] ? RESIDENCES[state.residence].contract : state.contract;
      syncControls();
      update();
    });

    el.contractGroup.addEventListener('click', function (e) {
      var btn = e.target.closest('[data-contract]');
      if (!btn) return;
      state.contract = btn.dataset.contract;
      syncControls();
      update();
    });

    el.modeGroup.addEventListener('click', function (e) {
      var btn = e.target.closest('[data-mode]');
      if (!btn) return;
      state.mode = btn.dataset.mode;
      syncControls();
      update();
    });

    el.usageInput.addEventListener('input', function () {
      var v = Number(el.usageInput.value);
      if (!isFinite(v)) return;
      state.usage = clamp(Math.round(v), 0, 3000);
      syncUsageBits();
      update();
    });
    el.usageInput.addEventListener('blur', function () {
      el.usageInput.value = String(state.usage);
      syncControls();
    });
    el.usageRange.addEventListener('input', function () {
      state.usage = clamp(Number(el.usageRange.value) || 0, 0, 3000);
      el.usageInput.value = String(state.usage);
      syncUsageBits();
      update();
    });
    el.usageMinus.addEventListener('click', function () { stepUsage(-10); });
    el.usagePlus.addEventListener('click', function () { stepUsage(10); });
    el.usageChips.addEventListener('click', function (e) {
      var btn = e.target.closest('[data-usage]');
      if (!btn) return;
      state.usage = clamp(Number(btn.dataset.usage) || 0, 0, 3000);
      el.usageInput.value = String(state.usage);
      el.usageRange.value = String(Math.min(900, state.usage));
      syncUsageBits();
      update();
    });

    if (el.targetInput) {
      el.targetInput.addEventListener('input', function () {
        var v = Number(el.targetInput.value);
        if (!isFinite(v)) return;
        state.target = clamp(Math.round(v), 0, 3000);
        update();
      });
      el.targetInput.addEventListener('blur', function () {
        el.targetInput.value = String(state.target || 0);
      });
    }

    el.meterDays.addEventListener('input', function () {
      var d = Number(el.meterDays.value);
      if (!isFinite(d)) return;
      state.meterDays = clamp(Math.round(d), 1, 62);
      var days = state.meterDays;
      el.meterOut.textContent = fmt(Math.round(state.usage * 30 / days)) + ' kWh';
    });
    el.meterApply.addEventListener('click', function () {
      var d = clamp(Number(el.meterDays.value) || 30, 1, 62);
      state.meterDays = Math.round(d);
      state.usage = clamp(Math.round(state.usage * 30 / state.meterDays), 0, 3000);
      state.mode = 'usual';
      syncControls();
      update();
      showToast('한 달(30일) 환산값 ' + fmt(state.usage) + 'kWh를 넣었어요');
    });

    el.household.addEventListener('change', function () {
      state.household = clamp(Number(el.household.value) || 1, 1, 6);
      syncControls();
      update();
    });

    el.month.addEventListener('change', function () {
      state.month = clamp(Number(el.month.value) || 12, 1, 12);
      syncControls();
      update();
    });

    el.quarterSelect.addEventListener('change', function () {
      state.quarter = QUARTERS[el.quarterSelect.value] ? el.quarterSelect.value : '2026Q4';
      if (state.quarter !== 'custom' && QUARTERS[state.quarter].fuel != null) {
        state.fuel = QUARTERS[state.quarter].fuel;
      }
      syncControls();
      update();
    });

    el.fuelInput.addEventListener('change', function () {
      var v = Number(el.fuelInput.value);
      if (!isFinite(v)) { el.fuelInput.value = String(state.fuel); return; }
      state.fuel = clamp(v, -5, 5);
      el.fuelInput.value = String(state.fuel);
      update();
    });

    el.discount.addEventListener('change', function () {
      state.discount = C.DISCOUNTS[el.discount.value] ? el.discount.value : 'none';
      syncControls();
      update();
    });

    el.familyApply.addEventListener('click', function () {
      state.discount = 'family';
      syncControls();
      update();
      showToast('대가족·다자녀·출산가구 30% 할인을 적용했어요');
    });

    el.copyBtn.addEventListener('click', function () {
      if (!lastCopyText) return;
      copyText(lastCopyText, '결과를 복사했어요');
      if (typeof window.gtag === 'function') window.gtag('event', 'copy_result', { event_category: 'heating_bill' });
    });

    el.nativeShareBtn.addEventListener('click', function () {
      if (!lastResult) return;
      var url = window.location.origin + window.location.pathname + shareQuery();
      var data = {
        title: '겨울 전기요금·난방비 계산기',
        text: fmtKwh(lastResult.total.usage) + 'kWh · 예상 전기요금 ' + fmt(lastResult.total.total) + '원 (참고용 예상치)',
        url: url
      };
      var fallback = function () { copyText(url, '공유 링크를 복사했어요'); };
      try {
        if (typeof navigator.share !== 'function' || (typeof navigator.canShare === 'function' && !navigator.canShare(data))) { fallback(); return; }
        navigator.share(data).catch(function (e) {
          if (!e || e.name !== 'AbortError') fallback();
        });
      } catch (e) { if (!e || e.name !== 'AbortError') fallback(); }
    });

    el.shareBtn.addEventListener('click', function () {
      var url = window.location.origin + window.location.pathname + shareQuery();
      copyText(url, '내 설정이 담긴 링크를 복사했어요');
    });

    el.resetBtn.addEventListener('click', function () {
      state.residence = DEFAULTS.residence;
      state.contract = DEFAULTS.contract;
      state.mode = DEFAULTS.mode;
      state.usage = DEFAULTS.usage;
      state.meterDays = DEFAULTS.meterDays;
      state.household = DEFAULTS.household;
      state.discount = DEFAULTS.discount;
      state.month = new Date().getMonth() + 1;
      state.quarter = DEFAULTS.quarter;
      state.fuel = DEFAULTS.fuel;
      state.appliances = APPLIANCES.map(function (a) {
        return { id: a.id, watts: a.watts, hours: a.hours, on: a.on };
      });
      syncControls();
      update();
      showToast('처음 상태로 돌렸어요');
    });

    el.breakdownToggle.addEventListener('click', function () {
      var collapsed = el.breakdown.classList.toggle('is-collapsed');
      el.breakdownToggle.setAttribute('aria-expanded', collapsed ? 'false' : 'true');
      el.breakdownToggle.textContent = collapsed ? '펼치기' : '접기';
    });
  }

  function syncUsageBits() {
    el.usageRange.value = String(Math.min(900, state.usage));
    Array.prototype.forEach.call(el.usageChips.querySelectorAll('[data-usage]'), function (b) {
      b.classList.toggle('is-active', Number(b.dataset.usage) === state.usage);
    });
    if (state.mode === 'meter') {
      var days = clamp(Number(state.meterDays) || 30, 1, 62);
      el.meterOut.textContent = fmt(Math.round(state.usage * 30 / days)) + ' kWh';
    }
  }

  function stepUsage(delta) {
    state.usage = clamp(state.usage + delta, 0, 3000);
    el.usageInput.value = String(state.usage);
    syncUsageBits();
    update();
  }

  /* ── 시작 ── */
  buildAppliances();
  loadState();
  loadFromUrl();
  syncControls();
  update();
  bindEvents();
})();
