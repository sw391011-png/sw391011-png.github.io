/* 겨울 전기요금 계산기 — 화면 로직 */
(function () {
  'use strict';

  var T = window.KWH;
  if (!T) return;

  var $ = function (id) { return document.getElementById(id); };
  var fmt = function (n) { return Math.round(Number(n) || 0).toLocaleString('ko-KR'); };
  var fmt1 = function (n) {
    var v = Math.round((Number(n) || 0) * 10) / 10;
    return v.toLocaleString('ko-KR', { maximumFractionDigits: 1 });
  };
  var won = function (n) { return fmt(n) + '원'; };
  var signed = function (n) { return (n > 0 ? '+' : n < 0 ? '−' : '') + fmt(Math.abs(n)) + '원'; };

  var STORE_KEY = 'kwh.calc.v1';
  var SITE = 'https://sw391011-png.github.io/kwh/';

  /* ---------------- 데이터 ---------------- */

  var ICONS = {
    mat: '<svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="6" width="18" height="12" rx="2.5"/><path d="M7 10c1.2 1 2.3-1 3.5 0s2.3-1 3.5 0 2.3-1 3 0"/><path d="M7 14h10"/></svg>',
    heater: '<svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3.5" y="8" width="17" height="9" rx="2.5"/><path d="M6.5 12.5h1.8M10.5 12.5h1.8M14.5 12.5h1.8"/><path d="M8 5.2c.9-.9.2-1.7 0-2.2M12 5.2c.9-.9.2-1.7 0-2.2M16 5.2c.9-.9.2-1.7 0-2.2"/></svg>',
    convector: '<svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="M7.5 8.5v7M12 8.5v7M16.5 8.5v7"/></svg>',
    humidifier: '<svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3.5c2.6 3 4.5 5.3 4.5 8a4.5 4.5 0 0 1-9 0c0-2.7 1.9-5 4.5-8Z"/><path d="M6 20.5h12"/></svg>',
    dryer: '<svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3.5" y="4" width="17" height="16" rx="2.5"/><circle cx="12" cy="12" r="4.4"/><path d="M12 9.6a2.4 2.4 0 0 1 2.4 2.4"/></svg>',
    ac: '<svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="2.8" y="5" width="18.4" height="8" rx="2.4"/><path d="M6.5 9.8h11"/><path d="M7 16.5c1 .8 2.5.8 3.5 0M13.5 16.5c1 .8 2.5.8 3.5 0M10 19.5c1 .8 2.5.8 3.5 0"/></svg>'
  };

  var DEVICES = [
    { id: 'mat', name: '전기장판', short: '장판', icon: ICONS.mat, mode: 'hours', w: 150, hours: 8, presetUnit: '시간', presets: [4, 8, 10], note: '2인용은 200~250W, 취침모드는 절반 정도예요.' },
    { id: 'heater', name: '온풍기', short: '온풍기', icon: ICONS.heater, mode: 'hours', w: 1500, hours: 3, presets: [1, 2, 3, 4], note: 'PTC·카본 온풍기는 보통 1,000~2,000W예요.' },
    { id: 'convector', name: '컨벡터', short: '컨벡터', icon: ICONS.convector, mode: 'hours', w: 1000, hours: 4, presets: [2, 4, 6, 8], note: '라디에이터·컨벡터는 1,000~2,000W 제품이 많아요.' },
    { id: 'humidifier', name: '가습기', short: '가습기', icon: ICONS.humidifier, mode: 'hours', w: 40, hours: 8, presets: [4, 8, 12, 24], note: '초음파는 30~50W, 물을 끓이는 가열식은 300W 안팎이에요.' },
    { id: 'dryer', name: '건조기', short: '건조기', icon: ICONS.dryer, mode: 'cycles', perCycle: 2.5, cycles: 3, presets: [2, 3, 5, 7], note: '히터식은 1회 3kWh, 히트펌프식은 1.5kWh 정도예요.' },
    { id: 'ac', name: '에어컨 난방', short: '에어컨', icon: ICONS.ac, mode: 'hours', w: 1000, hours: 4, presets: [2, 4, 6, 8], note: '인버터 평균 소비전력이에요. 정격은 2,000W를 넘기도 해요.' }
  ];

  var defaultState = function () {
    var m = new Date().getMonth() + 1;
    return { contract: 'low', month: m, base: 350, discount: 'none', days: 30, fuel: T.TARIFF.fuelAdjustDefault, on: [], cfg: {} };
  };

  var state = defaultState();
  DEVICES.forEach(function (d) {
    state.cfg[d.id] = d.mode === 'cycles'
      ? { perCycle: d.perCycle, cycles: d.cycles }
      : { w: d.w, hours: d.hours };
  });

  function loadState() {
    try {
      var raw = localStorage.getItem(STORE_KEY);
      if (!raw) return;
      var s = JSON.parse(raw);
      if (!s || typeof s !== 'object') return;
      if (s.contract === 'high' || s.contract === 'low') state.contract = s.contract;
      if (s.month >= 1 && s.month <= 12) state.month = s.month;
      if (isFinite(s.base) && s.base >= 0) state.base = Math.min(3000, Number(s.base));
      if (s.discount && T.DISCOUNTS[s.discount]) state.discount = s.discount;
      if (isFinite(s.days) && s.days >= 1) state.days = Math.min(31, Math.round(s.days));
      if (isFinite(s.fuel) && s.fuel >= -5 && s.fuel <= 5) state.fuel = Number(s.fuel);
      if (Array.isArray(s.on)) state.on = s.on.filter(function (id) { return DEVICES.some(function (d) { return d.id === id; }); });
      if (s.cfg && typeof s.cfg === 'object') {
        DEVICES.forEach(function (d) {
          var c = s.cfg[d.id];
          if (!c) return;
          if (d.mode === 'cycles') {
            if (isFinite(c.perCycle) && c.perCycle >= 0) state.cfg[d.id].perCycle = Math.min(20, Number(c.perCycle));
            if (isFinite(c.cycles) && c.cycles >= 0) state.cfg[d.id].cycles = Math.min(21, Number(c.cycles));
          } else {
            if (isFinite(c.w) && c.w >= 0) state.cfg[d.id].w = Math.min(6000, Number(c.w));
            if (isFinite(c.hours) && c.hours >= 0) state.cfg[d.id].hours = Math.min(24, Number(c.hours));
          }
        });
      }
    } catch (e) { /* 저장된 값이 깨졌으면 기본값으로 */ }
  }

  function saveState() {
    try { localStorage.setItem(STORE_KEY, JSON.stringify(state)); } catch (e) { /* 저장 불가 환경 무시 */ }
  }

  /* URL 쿼리로 내 조건 그대로 공유 */
  function shareQuery() {
    var p = new URLSearchParams();
    p.set('c', state.contract);
    p.set('m', String(state.month));
    p.set('u', String(state.base));
    p.set('d', state.discount);
    p.set('days', String(state.days));
    p.set('f', String(state.fuel));
    if (state.on.length) {
      p.set('dev', state.on.map(function (id) {
        var c = state.cfg[id];
        var d = deviceById(id);
        return d.mode === 'cycles' ? id + ':' + c.perCycle + ':' + c.cycles : id + ':' + c.w + ':' + c.hours;
      }).join(','));
    }
    return '?' + p.toString();
  }

  function loadFromUrl() {
    var p;
    try { p = new URLSearchParams(window.location.search); } catch (e) { return false; }
    if (!p || !p.toString()) return false;
    var any = false;
    var num = function (key, lo, hi, fallback) {
      if (!p.has(key)) return fallback;
      var v = Number(p.get(key));
      return isFinite(v) ? clamp(v, lo, hi) : fallback;
    };
    if (p.has('c') && (p.get('c') === 'high' || p.get('c') === 'low')) { state.contract = p.get('c'); any = true; }
    if (p.has('m')) { state.month = Math.round(num('m', 1, 12, state.month)); any = true; }
    if (p.has('u')) { state.base = Math.round(num('u', 0, 3000, state.base)); any = true; }
    if (p.has('d') && T.DISCOUNTS[p.get('d')]) { state.discount = p.get('d'); any = true; }
    if (p.has('days')) { state.days = Math.round(num('days', 1, 31, state.days)); any = true; }
    if (p.has('f')) { state.fuel = num('f', -5, 5, state.fuel); any = true; }
    if (p.has('dev')) {
      state.on = [];
      p.get('dev').split(',').forEach(function (part) {
        var bits = part.split(':');
        var d = deviceById(bits[0]);
        if (!d) return;
        var a = Number(bits[1]);
        var b = Number(bits[2]);
        state.on.push(d.id);
        if (isNaN(a) || isNaN(b)) return;
        if (d.mode === 'cycles') {
          state.cfg[d.id].perCycle = clamp(a, 0, 20);
          state.cfg[d.id].cycles = clamp(b, 0, 21);
        } else {
          state.cfg[d.id].w = clamp(a, 0, 6000);
          state.cfg[d.id].hours = clamp(b, 0, 24);
        }
        any = true;
      });
      any = true;
    }
    return any;
  }

  /* ---------------- 계산 ---------------- */

  function billOpts() {
    return { contract: state.contract, month: state.month, discount: state.discount, fuelAdjust: state.fuel };
  }

  function deviceKwh(id) {
    var d = DEVICES.find(function (x) { return x.id === id; });
    var c = state.cfg[id];
    if (!d || !c) return 0;
    if (d.mode === 'cycles') {
      var weeks = state.days / 7;
      return (c.perCycle || 0) * (c.cycles || 0) * weeks;
    }
    return (c.w || 0) / 1000 * (c.hours || 0) * state.days;
  }

  function totalDeviceKwh() {
    return state.on.reduce(function (sum, id) { return sum + deviceKwh(id); }, 0);
  }

  var deviceById = function (id) { return DEVICES.find(function (d) { return d.id === id; }); };

  /* ---------------- 공통 DOM ---------------- */

  function setText(id, text) {
    var el = $(id);
    if (el && el.textContent !== text) el.textContent = text;
  }
  function setClass(el, name, on) { if (el) el.classList.toggle(name, !!on); }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }

  /* ---------------- 초기화 ---------------- */

  function init() {
    var hadUrl = loadFromUrl();
    if (!hadUrl) loadState();
    buildMonthSelect();
    buildDiscountSelect();
    buildUsageChips();
    buildDeviceGrid();
    syncInputs();
    bindEvents();
    rebuildCards();
    renderTariffTable();
    render();
  }

  function syncInputs() {
    $('baseInput').value = state.base;
    var range = $('baseRange');
    range.value = clamp(state.base, 0, 900);
    setRangeFill(range);
    document.querySelectorAll('[data-contract]').forEach(function (b) {
      var on = b.getAttribute('data-contract') === state.contract;
      b.classList.toggle('is-active', on);
      b.setAttribute('aria-checked', on ? 'true' : 'false');
    });
    $('monthSelect').value = String(state.month);
    $('discountSelect').value = state.discount;
    $('daysInput').value = state.days;
    $('fuelInput').value = state.fuel;
  }

  function setRangeFill(el) {
    var min = Number(el.min) || 0, max = Number(el.max) || 100;
    var p = ((Number(el.value) - min) / (max - min)) * 100;
    el.style.setProperty('--p', p + '%');
  }

  function buildMonthSelect() {
    var sel = $('monthSelect');
    var html = '';
    for (var m = 1; m <= 12; m++) {
      var s = T.seasonOf(m);
      html += '<option value="' + m + '">' + m + '월 · ' + T.SEASON_LABEL[s] + '</option>';
    }
    sel.innerHTML = html;
  }

  function buildDiscountSelect() {
    var sel = $('discountSelect');
    sel.innerHTML = Object.keys(T.DISCOUNTS).map(function (k) {
      return '<option value="' + k + '">' + T.DISCOUNTS[k].label + '</option>';
    }).join('');
  }

  function buildUsageChips() {
    var box = $('usageChips');
    box.querySelectorAll('button').forEach(function (b) {
      b.addEventListener('click', function () {
        setBase(Number(b.getAttribute('data-usage')));
      });
    });
  }

  function setBase(v) {
    state.base = clamp(Math.round(v), 0, 3000);
    $('baseInput').value = state.base;
    var range = $('baseRange');
    range.value = clamp(state.base, 0, 900);
    setRangeFill(range);
    render();
  }

  /* ---------------- 기기 그리드 / 카드 ---------------- */

  function buildDeviceGrid() {
    var grid = $('deviceGrid');
    grid.innerHTML = DEVICES.map(function (d) {
      return '<button type="button" class="device-btn" data-device="' + d.id + '" aria-pressed="false">' +
        '<span class="d-icon" aria-hidden="true">' + d.icon + '</span>' +
        '<span class="d-body"><span class="d-name">' + d.name + '</span>' +
        '<span class="d-watt" data-watt="' + d.id + '">' + (d.mode === 'cycles' ? '1회 ' + d.perCycle + 'kWh' : d.w + 'W') + '</span></span>' +
        '<span class="d-check" aria-hidden="true"><svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"><path d="m5 12.5 4.5 4.5L19 7"/></svg></span>' +
        '</button>';
    }).join('');

    grid.querySelectorAll('[data-device]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var id = btn.getAttribute('data-device');
        toggleDevice(id);
      });
    });
  }

  function toggleDevice(id) {
    var i = state.on.indexOf(id);
    if (i >= 0) state.on.splice(i, 1); else state.on.push(id);
    syncDeviceButtons();
    rebuildCards();
    render();
  }

  function syncDeviceButtons() {
    document.querySelectorAll('[data-device]').forEach(function (btn) {
      var on = state.on.indexOf(btn.getAttribute('data-device')) >= 0;
      btn.classList.toggle('is-on', on);
      btn.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    document.querySelectorAll('[data-watt]').forEach(function (el) {
      var d = deviceById(el.getAttribute('data-watt'));
      if (!d) return;
      el.textContent = d.mode === 'cycles'
        ? '1회 ' + fmt1(state.cfg[d.id].perCycle) + 'kWh'
        : fmt(state.cfg[d.id].w) + 'W';
    });
  }

  function rebuildCards() {
    var box = $('deviceCards');
    $('deviceEmpty').hidden = state.on.length > 0;
    box.innerHTML = state.on.map(cardHtml).join('');
    bindCards();
    updateCardTexts();
  }

  function cardHtml(id) {
    var d = deviceById(id);
    var c = state.cfg[id];
    var isHours = d.mode === 'hours';
    var head = '<div class="dcard-head">' +
      '<span class="dcard-icon" aria-hidden="true">' + d.icon + '</span>' +
      '<span class="dcard-title">' + d.name + '<small>' + (isHours ? '하루 몇 시간 켜나요?' : '일주일에 몇 번 돌리나요?') + '</small></span>' +
      '<button type="button" class="dcard-remove" data-act="remove" aria-label="' + d.name + ' 빼기">' +
      '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M6 6l12 12M18 6 6 18"/></svg></button></div>';

    var timeRow = '<div class="dcard-time">' +
      '<span class="t-val" data-out="val">' + (isHours ? c.hours + '<small>시간/일</small>' : c.cycles + '<small>회/주</small>') + '</span>' +
      '<span class="t-cost"><i>이 기기만</i> <span data-out="cost">+0원</span></span></div>';

    var presets = '<div class="dcard-presets">' + d.presets.map(function (p) {
      return '<button type="button" data-act="preset" data-v="' + p + '"' + (Number(isHours ? c.hours : c.cycles) === p ? ' class="is-active"' : '') + '>' + p + (isHours ? '시간' : '회') + '</button>';
    }).join('') + '</div>';

    var slider = '<div class="dcard-slider-row">' +
      '<div class="dcard-adjust"><button type="button" class="mini-step" data-act="step" data-d="-1" aria-label="줄이기">−</button></div>' +
      '<input class="range" type="range" data-act="range" min="0" max="' + (isHours ? 24 : 14) + '" step="' + (isHours ? '0.5' : '1') + '" value="' + (isHours ? c.hours : c.cycles) + '" aria-label="' + d.name + ' 사용량" />' +
      '<div class="dcard-adjust"><button type="button" class="mini-step" data-act="step" data-d="1" aria-label="늘리기">+</button></div>' +
      '</div>';

    var foot = '<div class="dcard-foot">' +
      '<span class="dcard-kwh" data-out="kwh">월 +0kWh</span>' +
      (isHours
        ? '<label class="dcard-watt">소비전력 <input type="number" min="0" max="6000" step="10" data-act="w" value="' + c.w + '" aria-label="' + d.name + ' 소비전력" /> W</label>'
        : '<label class="dcard-watt">1회 <input type="number" min="0" max="20" step="0.1" data-act="perCycle" value="' + c.perCycle + '" aria-label="' + d.name + ' 1회 소비전력량" /> kWh</label>') +
      '<span class="dcard-note">' + d.note + '</span></div>';

    return '<article class="dcard" data-card="' + id + '">' + head + timeRow + presets + slider + foot + '</article>';
  }

  function bindCards() {
    var box = $('deviceCards');
    box.querySelectorAll('.dcard').forEach(function (card) {
      var id = card.getAttribute('data-card');
      if (!id) return;
      var d = deviceById(id);
      card.addEventListener('click', function (e) {
        var t = e.target.closest('[data-act]');
        if (!t) return;
        var act = t.getAttribute('data-act');
        var c = state.cfg[id];
        if (act === 'remove') { toggleDevice(id); return; }
        if (act === 'preset') { setDeviceValue(id, Number(t.getAttribute('data-v'))); return; }
        if (act === 'step') { setDeviceValue(id, Number(isHoursMode(d) ? c.hours : c.cycles) + Number(t.getAttribute('data-d')) * (isHoursMode(d) ? 0.5 : 1)); return; }
        if (t.tagName === 'BUTTON') return;
      });
      card.addEventListener('input', function (e) {
        var t = e.target.closest('[data-act]');
        if (!t) return;
        var act = t.getAttribute('data-act');
        var c = state.cfg[id];
        if (act === 'range') {
          var v = Number(t.value);
          setRangeFill(t);
          if (isHoursMode(d)) c.hours = clamp(v, 0, 24); else c.cycles = clamp(v, 0, 21);
          updateCardTexts(); renderSummaryOnly(); saveState();
        } else if (act === 'w') {
          c.w = clamp(Number(t.value) || 0, 0, 6000);
          updateCardTexts(); renderSummaryOnly(); saveState();
        } else if (act === 'perCycle') {
          c.perCycle = clamp(Number(t.value) || 0, 0, 20);
          updateCardTexts(); renderSummaryOnly(); saveState();
        }
      });
      card.addEventListener('change', function (e) {
        var t = e.target.closest('[data-act]');
        if (!t) return;
        if (['w', 'perCycle'].indexOf(t.getAttribute('data-act')) >= 0) syncDeviceButtons();
      });
    });
  }

  function isHoursMode(d) { return d.mode === 'hours'; }

  function setDeviceValue(id, v) {
    var d = deviceById(id);
    var c = state.cfg[id];
    if (isHoursMode(d)) c.hours = clamp(Math.round(v * 2) / 2, 0, 24);
    else c.cycles = clamp(Math.round(v), 0, 21);
    updateCardTexts();
    render();
  }

  function updateCardTexts() {
    var baseBill = T.calcBill(state.base, billOpts());
    state.on.forEach(function (id) {
      var card = document.querySelector('[data-card="' + id + '"]');
      if (!card) return;
      var d = deviceById(id);
      var c = state.cfg[id];
      var valEl = card.querySelector('[data-out="val"]');
      var costEl = card.querySelector('[data-out="cost"]');
      var kwhEl = card.querySelector('[data-out="kwh"]');
      var rangeEl = card.querySelector('[data-act="range"]');
      var kwh = deviceKwh(id);
      var cost = T.calcBill(state.base + kwh, billOpts()).total - baseBill.total;

      if (valEl) {
        if (isHoursMode(d)) valEl.innerHTML = fmt1(c.hours).replace('.0', '') + '<small>시간/일</small>';
        else valEl.innerHTML = Math.round(c.cycles) + '<small>회/주</small>';
      }
      if (costEl) costEl.textContent = signed(cost);      if (kwhEl) kwhEl.innerHTML = '월 <b>+' + fmt1(kwh) + 'kWh</b>';
      if (rangeEl) {
        var want = isHoursMode(d) ? c.hours : c.cycles;
        if (Number(rangeEl.value) !== want) rangeEl.value = want;
        setRangeFill(rangeEl);
      }
      card.querySelectorAll('[data-act="preset"]').forEach(function (b) {
        var p = Number(b.getAttribute('data-v'));
        b.classList.toggle('is-active', Number(isHoursMode(d) ? c.hours : c.cycles) === p);
      });
      card.querySelectorAll('[data-act="w"], [data-act="perCycle"]').forEach(function (inp) {
        if (document.activeElement !== inp) {
          var v = inp.getAttribute('data-act') === 'w' ? c.w : c.perCycle;
          if (Number(inp.value) !== Number(v)) inp.value = v;
        }
      });
    });
  }

  /* ---------------- 렌더 ---------------- */

  function renderSummaryOnly() {
    var baseBill = T.calcBill(state.base, billOpts());
    var added = totalDeviceKwh();
    var bill = T.calcBill(state.base + added, billOpts());
    updateResult(baseBill, bill, added);
    updateChart(baseBill, bill);
    updateDetails(bill);
    updateTips(baseBill, bill, added);
    updateDeviceSummary(added, bill, baseBill);
  }

  function render() {
    var baseBill = T.calcBill(state.base, billOpts());
    var added = totalDeviceKwh();
    var bill = T.calcBill(state.base + added, billOpts());

    // 헤더/시즌
    var season = T.seasonOf(state.month);
    setText('seasonPill', state.month + '월 · ' + T.SEASON_LABEL[season]);
    setText('monthHint', monthHint(state.month, season));

    // 사용량 칩 활성
    document.querySelectorAll('#usageChips button').forEach(function (b) {
      b.classList.toggle('is-active', Number(b.getAttribute('data-usage')) === state.base);
    });

    // 할인 요약
    var disc = T.DISCOUNTS[state.discount] || T.DISCOUNTS.none;
    setText('moreNote', state.discount === 'none' ? '해당 없음' : disc.label.split(' ')[0] + ' 적용');

    // 세부 입력 동기화 (사용자가 입력 중이 아닐 때)
    if (document.activeElement !== $('daysInput')) $('daysInput').value = state.days;
    if (document.activeElement !== $('fuelInput')) $('fuelInput').value = state.fuel;
    setText('fuelNote', fmt1(state.fuel) + '원/kWh');

    updateResult(baseBill, bill, added);
    updateChart(baseBill, bill);
    updateDetails(bill);
    updateTips(baseBill, bill, added);
    updateDeviceSummary(added, bill, baseBill);
    updateCardTexts();
    saveState();
  }

  function monthHint(month, season) {
    if (season === 'summer') return '7~8월은 구간이 300·450kWh로 넓어져요. 1,000kWh 초과분에는 슈퍼유저 요금이 붙어요.';
    if (season === 'winter') return month + '월은 동계예요. 구간은 200·400kWh, 1,000kWh를 넘으면 슈퍼유저 요금이 붙어요.';
    return '기타계절은 구간이 200·400kWh예요. 슈퍼유저 요금은 없어요.';
  }

  function updateResult(baseBill, bill, added) {
    var contractLabel = T.TARIFF[state.contract].label;
    setText('totalAmount', fmt(bill.total));
    setText('tierBadge', bill.tier + '단계');
    var badge = $('tierBadge');
    setClass(badge, 'is-3', bill.tier === 3 && bill.superKwh === 0);
    setClass(badge, 'is-4', bill.superKwh > 0);
    setText('resultMeta', contractLabel + ' · ' + state.month + '월 ' + bill.seasonLabel + ' · ' + fmt1(bill.usage) + 'kWh');

    var deltaBox = $('resultDelta');
    if (added > 0.05) {
      deltaBox.hidden = false;
      setText('deltaBefore', won(baseBill.total));
      setText('deltaAdd', signed(bill.total - baseBill.total));
    } else {
      deltaBox.hidden = true;
    }

    setText('avgUnit', won(bill.unitAverage));
    setText('energyAmount', won(bill.energy.total));
    setText('taxAmount', won(bill.vat + bill.fund));
    setText('mbTotal', won(bill.total));
    var mbDelta = $('mbDelta');
    if (mbDelta) {
      if (added > 0.05) {
        mbDelta.hidden = false;
        mbDelta.textContent = signed(bill.total - baseBill.total);
      } else {
        mbDelta.hidden = true;
      }
    }

    renderGauge(baseBill, bill, added);

    var change = $('gaugeChange');
    if (added > 0.05 && bill.tier !== baseBill.tier) {
      change.textContent = baseBill.tier + '단계 → ' + bill.tier + '단계';
      setClass(change, 'is-up', true);
    } else if (bill.superKwh > 0) {
      change.textContent = '슈퍼유저 구간';
      setClass(change, 'is-up', true);
    } else {
      change.textContent = bill.tier + '단계';
      setClass(change, 'is-up', false);
    }

    renderHint(baseBill, bill, added);
    renderSaveLine(bill);
  }

  function renderSaveLine(bill) {
    var el = $('saveLine');
    if (!el) return;
    if (!(bill.usage > 0)) { el.hidden = true; return; }
    el.hidden = false;
    var cut = 0, basis = '';
    if (state.on.length) {
      state.on.forEach(function (id) {
        var d = deviceById(id), c = state.cfg[id];
        if (!d || !c) return;
        if (d.mode === 'hours') cut += (c.w || 0) / 1000 * 1 * state.days;
        else cut += deviceKwh(id) / Math.max(1, c.cycles || 1);
      });
      basis = '켜 둔 기기 하루 1시간 기준';
    }
    if (!(cut > 0)) { cut = bill.usage / 24; basis = '전체 사용량 하루 1시간(24시간) 기준'; }
    cut = Math.min(cut, bill.usage);
    var next = T.calcBill(Math.max(0, bill.usage - cut), billOpts());
    var save = Math.max(0, bill.total - next.total);
    el.innerHTML = '하루 1시간 덜 쓰면 한 달 <b>−' + fmt(save) + '원</b> · ' + fmt1(cut) + 'kWh 절약 (' + basis + ')';
  }

  function renderHint(baseBill, bill, added) {
    var el = $('boundaryHint');
    var rate = T.TARIFF[state.contract].superRate;
    var info = T.boundaryInfo(bill);
    var msg = '', kind = '';

    if (bill.superKwh > 0.05) {
      msg = '1,000kWh를 넘은 ' + fmt1(bill.superKwh) + 'kWh에 ' + (bill.season === 'winter' ? '동계' : '하계') + ' 슈퍼유저 단가 ' + rate + '원이 적용됐어요.';
      kind = 'is-danger';
    } else if (bill.minApplied) {
      msg = '사용량이 적어 월 최저요금 1,000원이 적용됐어요.';
      kind = 'is-calm';
    } else if (added > 0.05 && bill.tier > baseBill.tier) {
      msg = '난방가전을 더하면 ' + bill.tier + '단계로 올라가요. 기본요금이 ' + won(baseBill.basic) + ' → ' + won(bill.basic) + '으로 바뀌어요.';
      kind = 'is-warn';
    } else if (info.kind === 'next' && info.nextTier === 3) {
      if (info.remain <= 0.5) {
        msg = '3단계 경계(' + fmt(info.at) + 'kWh)에 딱 걸쳐 있어요. 1kWh만 더 쓰면 기본요금이 올라요.';
      } else if (info.remain <= 30) {
        msg = '3단계 진입까지 ' + fmt1(info.remain) + 'kWh 남았어요. 여기서 1kWh만 넘어도 기본요금이 ' + won(T.TARIFF[state.contract].basic[2] - T.TARIFF[state.contract].basic[1]) + ' 올라요.';
        kind = 'is-warn';
      } else {
        msg = '지금 ' + bill.tier + '단계예요. 3단계까지 ' + fmt1(info.remain) + 'kWh 남았어요.';
      }
    } else if (info.kind === 'next') {
      if (info.remain <= 30) {
        msg = '2단계 진입까지 ' + fmt1(info.remain) + 'kWh 남았어요.';
        kind = 'is-warn';
      } else {
        msg = '지금 1단계예요. 2단계까지 ' + fmt1(info.remain) + 'kWh 남았어요.';
      }
    } else if (info.kind === 'super') {
      if (info.remain <= 30) {
        msg = '슈퍼유저 구간까지 ' + fmt1(info.remain) + 'kWh 남았어요. 넘는 순간 kWh당 ' + rate + '원이 붙어요.';
        kind = 'is-warn';
      } else {
        msg = '1,000kWh까지 ' + fmt1(info.remain) + 'kWh 남았어요. 넘으면 kWh당 ' + rate + '원이 적용돼요.';
      }
    } else {
      msg = bill.season === 'winter' || bill.season === 'summer'
        ? '3단계 구간이에요. 1,000kWh를 넘으면 슈퍼유저 요금이 붙어요.'
        : '3단계 구간이에요. 지금 계절엔 슈퍼유저 요금이 없어요.';
      kind = 'is-calm';
    }

    el.textContent = msg;
    el.className = 'hint' + (kind ? ' ' + kind : '');
  }

  function renderGauge(baseBill, bill, added) {
    var th = bill.thresholds;
    var superSeason = bill.season === 'winter' || bill.season === 'summer';
    var maxUse = Math.max(baseBill.usage, bill.usage);
    var range;
    if (maxUse <= 600) range = 600;
    else if (superSeason) range = Math.max(1100, Math.ceil(maxUse * 1.08 / 100) * 100);
    else range = Math.ceil(maxUse * 1.08 / 100) * 100;

    var bands = [];
    bands.push({ cls: 'b1', from: 0, to: th[0] });
    bands.push({ cls: 'b2', from: th[0], to: th[1] });
    if (superSeason && range > 1000) {
      bands.push({ cls: 'b3', from: th[1], to: 1000 });
      bands.push({ cls: 'bsuper', from: 1000, to: range });
    } else {
      bands.push({ cls: 'b3', from: th[1], to: range });
    }
    $('gaugeBands').innerHTML = bands.map(function (b) {
      var w = (b.to - b.from) / range * 100;
      return '<div class="gauge-band ' + b.cls + '" style="width:' + w.toFixed(3) + '%"></div>';
    }).join('');

    var pct = function (v) { return clamp(v / range * 100, 0, 100); };
    var fill = $('gaugeFill');
    var delta = $('gaugeDelta');
    if (added > 0.05) {
      fill.style.width = pct(baseBill.usage) + '%';
      delta.style.left = pct(baseBill.usage) + '%';
      delta.style.width = Math.max(0, pct(bill.usage) - pct(baseBill.usage)) + '%';
      delta.hidden = false;
    } else {
      fill.style.width = pct(bill.usage) + '%';
      delta.style.width = '0%';
      delta.hidden = true;
    }
    // fill 은 난방 전까지만, 난방 후는 delta 가 이어서 채운다
    var after = $('markerAfter'), before = $('markerBefore');
    after.style.left = pct(bill.usage) + '%';
    before.style.left = pct(baseBill.usage) + '%';
    before.classList.toggle('is-hidden', added <= 0.05);
    after.classList.toggle('is-current', added <= 0.05);
    var close = (pct(bill.usage) - pct(baseBill.usage)) < 7;
    before.classList.toggle('is-close', added > 0.05 && close);
    after.classList.toggle('is-close', added > 0.05 && close);
    var afterLabel = after.querySelector('span');
    var beforeLabel = before.querySelector('span');
    if (afterLabel) afterLabel.textContent = added > 0.05 ? '후' : '지금';
    if (beforeLabel) beforeLabel.textContent = '전';
    if (added <= 0.05) {
      after.style.setProperty('--marker-color', 'var(--main-deep)');
    }

    // 눈금
    var ticks = [{ v: 0, label: '0' }, { v: th[0], label: fmt(th[0]) }, { v: th[1], label: fmt(th[1]) }];
    if (superSeason && range > 1000) ticks.push({ v: 1000, label: '1,000' });
    ticks.push({ v: range, label: range >= 900 ? fmt(range) + (superSeason && range > 1100 ? '+' : '') : fmt(range) });
    // 중복 제거
    var seen = {};
    ticks = ticks.filter(function (t) { if (seen[t.v]) return false; seen[t.v] = 1; return true; });
    $('gaugeScale').innerHTML = ticks.map(function (t) {
      return '<span style="left:' + pct(t.v).toFixed(3) + '%">' + t.label + '</span>';
    }).join('');

    setText('legendBefore', fmt1(baseBill.usage));
    setText('legendAfter', fmt1(bill.usage));
  }

  /* ---------------- 요금 구성 차트 ---------------- */

  var CHART_COLORS = {
    basic: '#315D85',
    energy: '#5C87AB',
    climate: '#80B5B1',
    fuel: '#AFCFCB',
    vat: '#C3CDD9',
    fund: '#DFE6EE'
  };

  function chartParts(bill) {
    var share = bill.gross > 0 && bill.discount > 0 ? bill.subtotal / bill.gross : 1;
    return [
      { key: 'basic', label: '기본요금', v: bill.basic * share },
      { key: 'energy', label: '전력량요금', v: bill.energy.total * share },
      { key: 'climate', label: '기후환경요금', v: bill.climate * share },
      { key: 'fuel', label: '연료비조정요금', v: bill.fuel * share },
      { key: 'vat', label: '부가가치세', v: bill.vat },
      { key: 'fund', label: '전력산업기반기금', v: bill.fund }
    ];
  }

  function updateChart(baseBill, bill) {
    var rows = [];
    var added = bill.usage - baseBill.usage;
    if (added > 0.05) {
      rows.push({ label: '난방 전 · ' + fmt1(baseBill.usage) + 'kWh', bill: baseBill });
      rows.push({ label: '난방 후 · ' + fmt1(bill.usage) + 'kWh', bill: bill });
    } else {
      rows.push({ label: bill.usage === 0 ? '사용량 없음' : '이번 달 예상', bill: bill });
    }

    $('chartStack').innerHTML = rows.map(function (row) {
      var parts = chartParts(row.bill);
      var sum = parts.reduce(function (s, p) { return s + p.v; }, 0) || 1;
      var scale = Math.max(baseBill.total, bill.total) || 1;
      var width = Math.max(3, row.bill.total / scale * 100);
      return '<div class="stack-row">' +
        '<div class="stack-top"><span>' + row.label + '</span><b>' + won(row.bill.total) + '</b></div>' +
        '<div class="stack-bar"><div class="stack-fill" style="width:' + width.toFixed(2) + '%">' + parts.map(function (p) {
          if (p.v <= 0) return '';
          return '<div class="stack-seg" style="width:' + (p.v / sum * 100).toFixed(3) + '%;background:' + CHART_COLORS[p.key] + '" title="' + p.label + ' ' + won(p.v) + '"></div>';
        }).join('') + '</div></div></div>';
    }).join('');

    var parts = chartParts(bill);
    $('chartLegend').innerHTML = parts.map(function (p) {
      return '<li><i style="background:' + CHART_COLORS[p.key] + '"></i>' + p.label + '<b>' + won(p.v) + '</b></li>';
    }).join('') + (bill.discount > 0
      ? '<li style="grid-column:1/-1;color:#2F5E5A"><i style="background:#CFE6E2"></i>복지할인 반영<b>−' + fmt(bill.discount) + '원</b></li>'
      : '');

    var taxShare = bill.total > 0 ? Math.round((bill.vat + bill.fund) / bill.total * 100) : 0;
    $('chartStats').innerHTML =
      '<div><dt>전기요금계</dt><dd>' + won(bill.subtotal) + '</dd></div>' +
      '<div><dt>세금·기금</dt><dd>' + won(bill.vat + bill.fund) + ' <em>' + taxShare + '%</em></dd></div>' +
      '<div><dt>1kWh 평균</dt><dd>' + won(bill.unitAverage) + '</dd></div>';
  }

  /* ---------------- 계산 내역 ---------------- */

  function updateDetails(bill) {
    var rows = [];
    rows.push('<tr><td>기본요금 <span class="muted">(' + bill.tier + '단계)</span></td><td>' + won(bill.basic) + '</td></tr>');
    rows.push('<tr><td>전력량요금</td><td>' + won(bill.energy.total) + '</td></tr>');
    bill.energy.rows.forEach(function (r) {
      var label = r.superUser
        ? '슈퍼유저 ' + fmt1(r.kwh) + 'kWh × ' + r.rate + '원'
        : r.tier + '단계 ' + fmt1(r.kwh) + 'kWh × ' + r.rate + '원';
      rows.push('<tr class="sub"><td>' + label + '</td><td>' + won(r.amount) + '</td></tr>');
    });
    rows.push('<tr><td>기후환경요금 <span class="muted">(' + fmt1(bill.usage) + 'kWh × 9원)</span></td><td>' + won(bill.climate) + '</td></tr>');
    rows.push('<tr><td>연료비조정요금 <span class="muted">(' + fmt1(bill.usage) + 'kWh × ' + fmt1(bill.fuelRate) + '원)</span></td><td>' + won(bill.fuel) + '</td></tr>');
    if (bill.discount > 0) {
      rows.push('<tr class="discount"><td>복지할인</td><td>−' + fmt(bill.discount) + '원</td></tr>');
    }
    rows.push('<tr class="line"><td>전기요금계</td><td>' + won(bill.subtotal) + '</td></tr>');
    rows.push('<tr><td>부가가치세 <span class="muted">(10%)</span></td><td>' + won(bill.vat) + '</td></tr>');
    rows.push('<tr><td>전력산업기반기금 <span class="muted">(2.7%)</span></td><td>' + won(bill.fund) + '</td></tr>');
    rows.push('<tr class="total"><td>청구 예상액</td><td>' + won(bill.total) + '</td></tr>');
    if (bill.minApplied) {
      rows.push('<tr class="sub"><td>월 최저요금 1,000원 적용</td><td></td></tr>');
    }
    $('detailBody').innerHTML = rows.join('');
  }

  /* ---------------- 기기 합계 ---------------- */

  function updateDeviceSummary(added, bill, baseBill) {
    var summary = $('deviceSummary');
    var total = $('deviceTotal');
    if (added > 0.05) {
      summary.hidden = false;
      summary.textContent = state.on.length + '개 기기 · +' + fmt1(added) + 'kWh';
      total.hidden = false;
      setText('deviceTotalKwh', '+' + fmt1(added) + 'kWh');
      setText('deviceTotalCost', signed(bill.total - baseBill.total));
    } else {
      summary.hidden = true;
      summary.textContent = '선택한 기기 없음';
      total.hidden = true;
    }
    syncDeviceButtons();
  }

  /* ---------------- 절약 팁 ---------------- */

  function updateTips(baseBill, bill, added) {
    var tips = [];
    var days = state.days;
    var opts = billOpts();
    var th = bill.thresholds;
    var info = T.boundaryInfo(bill);

    // 1) 가장 비중 큰 기기 1시간 줄이기
    if (state.on.length) {
      var best = null;
      state.on.forEach(function (id) {
        var d = deviceById(id);
        if (d.mode !== 'hours') return;
        var c = state.cfg[id];
        if (c.hours < 1) return;
        var kwh = deviceKwh(id);
        var before = T.calcBill(state.base + kwh, opts).total;
        var afterKwh = (c.w / 1000) * (c.hours - 1) * days;
        var after = T.calcBill(state.base + afterKwh, opts).total;
        var save = before - after;
        if (!best || save > best.save) best = { d: d, save: save, hours: c.hours };
      });
      if (best && best.save > 0) {
        tips.push({
          mark: '↓',
          title: best.d.name + ' 하루 1시간 줄이면',
          body: '한 달 <b>' + won(best.save) + '</b> 아껴요. 지금 하루 ' + fmt1(best.hours) + '시간이니 ' + fmt1(Math.max(0, best.hours - 1)) + '시간으로만 바꿔도 체감이 커요.'
        });
      }
    }

    // 2) 경계 살리기
    if (info.kind === 'next' && info.remain > 0 && info.remain <= 60) {
      var rescue = state.on.map(function (id) {
        var d = deviceById(id);
        if (d.mode !== 'hours') return null;
        var c = state.cfg[id];
        var perHour = (c.w / 1000) * days;
        if (perHour <= 0) return null;
        var need = (info.at - bill.usage) + 0.1;
        var cut = need / perHour;
        if (cut > c.hours) return null;
        var afterTotal = T.calcBill(bill.usage - need, opts).total;
        return { d: d, cut: cut, save: bill.total - afterTotal };
      }).filter(Boolean).sort(function (a, b) { return a.cut - b.cut; })[0];

      if (rescue) {
        var target = info.nextTier === 2 ? '1단계' : info.nextTier === 3 ? '2단계' : '슈퍼유저 전';
        tips.push({
          mark: '!',
          warn: true,
          title: fmt(info.at) + 'kWh 경계가 ' + fmt1(info.remain) + 'kWh 앞이에요',
          body: rescue.d.name + '를 하루 <b>' + fmt1(rescue.cut) + '시간</b>만 줄이면 ' + target + ' 아래로 내려와요. 약 <b>' + won(rescue.save) + '</b> 차이예요.'
        });
      }
    }

    // 3) 400kWh 1kWh의 무게
    if (th[1] && bill.usage <= th[1] + 200) {
      var b400 = T.calcBill(th[1], opts).total;
      var b401 = T.calcBill(th[1] + 1, opts).total;
      tips.push({
        mark: '#',
        title: th[1] + 'kWh 바로 위가 가장 비싸요',
        body: th[1] + 'kWh에서 1kWh만 넘으면 기본요금이 ' + won(T.TARIFF[state.contract].basic[1]) + ' → ' + won(T.TARIFF[state.contract].basic[2]) + ', 청구액은 <b>' + won(b401 - b400) + '</b> 늘어요.'
      });
    }

    // 4) 기기별 비교 (선택이 있으면) 또는 기본 안내
    if (state.on.length < 2) {
      tips.push({
        mark: '◎',
        title: '몸에 닿는 난방이 먼저예요',
        body: '전기장판 150W는 8시간 켜도 하루 1.2kWh, 온풍기 1,500W는 3시간이면 4.5kWh예요. 방 전체를 데우는 기기일수록 사용량이 빠르게 늘어요.'
      });
    } else {
      var indiv = state.on.reduce(function (s, id) { return s + (T.calcBill(state.base + deviceKwh(id), opts).total - baseBill.total); }, 0);
      var actual = bill.total - baseBill.total;
      if (actual > 0) {
        tips.push({
          mark: '◎',
          title: actual > indiv ? '함께 켜면 따로 계산한 것보다 비싸요' : '기본요금 인상은 한 번만 붙어요',
          body: actual > indiv
            ? '기기별 추가 요금을 더하면 ' + won(indiv) + '인데, 실제로는 누진 구간이 올라 <b>' + won(actual) + '</b>이에요. 겹쳐 켤수록 1kWh가 비싸져요.'
            : '기기별로 따로 계산하면 기본요금 인상이 각각 붙어 합계가 부풀려져요. 실제로 함께 켤 때는 <b>' + won(actual) + '</b>이에요.'
        });
      }
    }

    // 5) 계절별 마지막 안내
    if (bill.season === 'winter') {
      tips.push({
        mark: '❄',
        title: '동계 슈퍼유저 선, 1,000kWh',
        body: '1,000kWh를 넘은 사용분에는 kWh당 ' + T.TARIFF[state.contract].superRate + '원이 붙어요. 전기로만 난방하는 집이라면 이 선을 넘지 않는 게 가장 중요해요.'
      });
    }

    $('tipGrid').innerHTML = tips.slice(0, 4).map(function (t) {
      return '<article class="tip' + (t.warn ? ' is-warn' : '') + '">' +
        '<span class="tip-mark" aria-hidden="true">' + t.mark + '</span>' +
        '<div class="tip-body"><h3>' + t.title + '</h3><p>' + t.body + '</p></div></article>';
    }).join('');
  }

  /* ---------------- 요금표 ---------------- */

  var tableContract = 'low';

  function renderTariffTable() {
    var t = T.TARIFF[tableContract];
    var season = T.seasonOf(state.month);
    var rows = [];

    function group(label, sub, thresholds, isSummer) {
      var active = isSummer ? season === 'summer' : season !== 'summer';
      var lines = [
        { range: '1구간 ' + thresholds[0] + 'kWh 이하', basic: t.basic[0], rate: t.rates[0] },
        { range: '2구간 ' + (thresholds[0] + 1) + '~' + thresholds[1] + 'kWh', basic: t.basic[1], rate: t.rates[1] },
        { range: '3구간 ' + thresholds[1] + 'kWh 초과', basic: t.basic[2], rate: t.rates[2] }
      ];
      lines.forEach(function (l, i) {
        rows.push('<tr' + (active ? ' class="is-current"' : '') + '>' +
          (i === 0 ? '<td class="season-cell" rowspan="3">' + label + '<br><span style="font-weight:600;font-size:10.5px;color:var(--muted)">' + sub + '</span></td>' : '') +
          '<td>' + l.range + '</td><td>' + fmt(l.basic) + '원</td><td>' + l.rate.toFixed(1) + '원</td></tr>');
      });
    }

    group('기타계절·동계', '3~6월 · 9~11월 / 12~2월', T.TARIFF.thresholds.other, false);
    group('하계', '7~8월', T.TARIFF.thresholds.summer, true);
    rows.push('<tr class="super-row"><td>슈퍼유저</td><td>동계·하계 1,000kWh 초과분</td><td>—</td><td>' + t.superRate.toFixed(1) + '원</td></tr>');

    $('tariffBody').innerHTML = rows.join('');
  }

  /* ---------------- 이벤트 ---------------- */

  function bindEvents() {
    document.querySelectorAll('[data-contract]').forEach(function (b) {
      b.addEventListener('click', function () {
        state.contract = b.getAttribute('data-contract');
        syncInputs();
        renderTariffTable();
        render();
      });
    });

    $('monthSelect').addEventListener('change', function (e) {
      state.month = Number(e.target.value);
      renderTariffTable();
      render();
    });

    var baseInput = $('baseInput');
    baseInput.addEventListener('input', function () {
      var v = Number(baseInput.value);
      if (!isFinite(v)) return;
      state.base = clamp(v, 0, 3000);
      var range = $('baseRange');
      range.value = clamp(state.base, 0, 900);
      setRangeFill(range);
      render();
    });
    baseInput.addEventListener('blur', function () {
      baseInput.value = state.base;
    });

    $('baseRange').addEventListener('input', function (e) {
      setRangeFill(e.target);
      state.base = Number(e.target.value);
      baseInput.value = state.base;
      render();
    });

    document.querySelectorAll('[data-step]').forEach(function (b) {
      b.addEventListener('click', function () {
        setBase(state.base + Number(b.getAttribute('data-step')));
      });
    });

    $('discountSelect').addEventListener('change', function (e) {
      state.discount = e.target.value;
      render();
    });

    $('daysInput').addEventListener('change', function (e) {
      var v = Number(e.target.value);
      if (!isFinite(v)) { e.target.value = state.days; return; }
      state.days = clamp(Math.round(v), 1, 31);
      e.target.value = state.days;
      rebuildCards();
      render();
    });

    $('fuelInput').addEventListener('change', function (e) {
      var v = Number(e.target.value);
      if (!isFinite(v)) { e.target.value = state.fuel; return; }
      state.fuel = clamp(v, -5, 5);
      e.target.value = state.fuel;
      render();
    });

    $('resetBtn').addEventListener('click', function () {
      state = defaultState();
      DEVICES.forEach(function (d) {
        state.cfg[d.id] = d.mode === 'cycles'
          ? { perCycle: d.perCycle, cycles: d.cycles }
          : { w: d.w, hours: d.hours };
      });
      syncInputs();
      syncDeviceButtons();
      rebuildCards();
      render();
      toast('처음 상태로 돌아왔어요');
    });

    document.querySelectorAll('[data-table]').forEach(function (b) {
      b.addEventListener('click', function () {
        tableContract = b.getAttribute('data-table');
        document.querySelectorAll('[data-table]').forEach(function (x) {
          var on = x === b;
          x.classList.toggle('is-active', on);
          x.setAttribute('aria-checked', on ? 'true' : 'false');
        });
        renderTariffTable();
      });
    });

    $('shareBtn').addEventListener('click', shareResult);
    $('copyBtn').addEventListener('click', copyResult);
    setupMobileBar();
  }

  function setupMobileBar() {
    var bar = $('mobileBar');
    var panel = $('resultPanel');
    if (!bar || !panel) return;
    document.body.classList.add('has-mbar');
    if ('IntersectionObserver' in window) {
      var io = new IntersectionObserver(function (entries) {
        var e = entries[0];
        var past = !e.isIntersecting && e.boundingClientRect.top < 0;
        bar.classList.toggle('is-on', past);
      }, { threshold: 0, rootMargin: '-60px 0px 0px 0px' });
      io.observe(panel);
    }
    $('mbBtn').addEventListener('click', function () {
      var target = state.on.length ? panel : $('devices');
      if (target) target.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
    $('mbTotal').parentNode.addEventListener('click', function () {
      panel.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  }

  function summaryText() {
    var baseBill = T.calcBill(state.base, billOpts());
    var added = totalDeviceKwh();
    var bill = T.calcBill(state.base + added, billOpts());
    var lines = [];
    lines.push('[겨울 전기요금 계산기]');
    lines.push(T.TARIFF[state.contract].label + ' · ' + state.month + '월 ' + bill.seasonLabel);
    if (added > 0.05) {
      lines.push('평소 ' + fmt1(state.base) + 'kWh → 난방 후 ' + fmt1(bill.usage) + 'kWh (' + bill.tier + '단계)');
      lines.push('예상 청구액 ' + won(bill.total) + ' (난방 전 ' + won(baseBill.total) + ', ' + signed(bill.total - baseBill.total) + ')');
    } else {
      lines.push('사용량 ' + fmt1(bill.usage) + 'kWh (' + bill.tier + '단계)');
      lines.push('예상 청구액 ' + won(bill.total));
    }
    lines.push(location.origin + location.pathname + shareQuery());
    return lines.join('\n');
  }

  function copyText(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(text);
    }
    return new Promise(function (resolve, reject) {
      try {
        var ta = document.createElement('textarea');
        ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
        document.body.appendChild(ta); ta.select(); document.execCommand('copy'); document.body.removeChild(ta);
        resolve();
      } catch (e) { reject(e); }
    });
  }

  function shareResult() {
    var url = location.origin + location.pathname + shareQuery();
    var text = summaryText();
    if (navigator.share) {
      navigator.share({ title: '겨울 전기요금 계산기', text: text, url: url }).catch(function () { });
      return;
    }
    copyText(url).then(function () { toast('내 조건이 담긴 링크를 복사했어요'); }).catch(function () { toast('복사하지 못했어요'); });
  }

  function copyResult() {
    copyText(summaryText()).then(function () { toast('계산 결과를 복사했어요'); }).catch(function () { toast('복사하지 못했어요'); });
  }

  var toastTimer = null;
  function toast(msg) {
    var el = document.querySelector('.toast');
    if (!el) {
      el = document.createElement('div');
      el.className = 'toast';
      el.setAttribute('role', 'status');
      document.body.appendChild(el);
    }
    el.textContent = msg;
    el.classList.add('is-on');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.classList.remove('is-on'); }, 2200);
  }

  /* ---------------- 시작 ---------------- */

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();

  if ('serviceWorker' in navigator && location.protocol === 'https:') {
    window.addEventListener('load', function () {
      navigator.serviceWorker.register('./sw.js').catch(function () { });
    });
  }
})();
