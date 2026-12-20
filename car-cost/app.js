/* 월부담 — 중고차 월 실부담 계산기
   2026년 12월 기준 지방세법·지방세특례제한법 반영 */
(function () {
  'use strict';

  var $ = function (s) { return document.querySelector(s); };
  var $$ = function (s) { return Array.prototype.slice.call(document.querySelectorAll(s)); };

  var STORE = 'car-cost-monthly-v1';
  var FUEL_PRICE = 1826;   // 2026-12-17 오피넷 전국 평균 휘발유 1,826원/L 반영
  var CHARGE_PRICE = 295;  // 원/kWh (carcost와 통일 · 공공완속 2026.08 기준)
  var TODAY = new Date(2026, 11, 17);

  var CLASSES = {
    compact: { name: '경차', cc: 998, kmL: 15.5, ins: 700000, ev: false },
    small:   { name: '준중형', cc: 1598, kmL: 13.5, ins: 880000, ev: false },
    mid:     { name: '중형', cc: 1999, kmL: 11.5, ins: 1100000, ev: false },
    large:   { name: '대형·SUV', cc: 2497, kmL: 9.0, ins: 1300000, ev: false },
    hybrid:  { name: '하이브리드', cc: 1598, kmL: 19.0, ins: 980000, ev: false },
    ev:      { name: '전기차', cc: 0, kwhKm: 5.2, ins: 1150000, ev: true }
  };

  var MODELS = {
    avante:   { name: '아반떼 CN7', cls: 'small', cc: 1598, age: 5, price: 18000000, kmL: 15.5, ins: 880000 },
    sonata:   { name: '쏘나타 DN8', cls: 'mid',   cc: 1999, age: 5, price: 24000000, kmL: 12.5, ins: 1100000 },
    tucson:   { name: '투싼 NX4',  cls: 'large', cc: 1598, age: 5, price: 26000000, kmL: 12.0, ins: 1300000 },
    k5:       { name: 'K5 DL3',    cls: 'mid',   cc: 1999, age: 6, price: 20000000, kmL: 12.0, ins: 1100000 },
    sportage: { name: '스포티지 NQ5', cls: 'large', cc: 1598, age: 4, price: 30000000, kmL: 11.5, ins: 1300000 },
    grandeur: { name: '그랜저 IG', cls: 'large', cc: 2497, age: 7, price: 23000000, kmL: 10.0, ins: 1300000 }
  };

  var COLORS = {
    loan: '#e8481b', tax: '#2a63e8', ins: '#0b8a68', fuel: '#b9770a', maint: '#8b8f9b'
  };

  var BANDS = [
    { max: 0.15, key: 'safe', label: '여유', color: '#0b8a68' },
    { max: 0.25, key: 'ok', label: '적정', color: '#2a63e8' },
    { max: 0.35, key: 'warn', label: '빡빡', color: '#b9770a' },
    { max: Infinity, key: 'risk', label: '위험', color: '#cf2727' }
  ];

  var touched = { insurance: false, maint: false, down: false };
  var lastState = null;

  /* ── 숫자·문자 ─────────────────────────── */
  function digits(v) { return String(v == null ? '' : v).replace(/[^\d]/g, ''); }
  function num(v) { var d = digits(v); return d ? parseInt(d, 10) : 0; }
  function won(n) { return Math.round(n).toLocaleString('ko-KR'); }
  function short(n) {
    if (n >= 100000000) return (n / 100000000).toFixed(1).replace(/\.0$/, '') + '억';
    if (n >= 10000) return Math.round(n / 10000).toLocaleString('ko-KR') + '만';
    return won(n);
  }
  function shortWon(n) { return short(n) + '원'; }
  function pct(r) { return (r * 100).toFixed(1) + '%'; }
  function bandOf(r) { for (var i = 0; i < BANDS.length; i++) { if (r <= BANDS[i].max) return BANDS[i]; } return BANDS[3]; }
  function roundTo(n, unit) { return Math.round(n / unit) * unit; }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }

  /* ── 기본값 ────────────────────────────── */
  function insDefault(cls, age) {
    var f = age >= 10 ? 0.72 : age >= 7 ? 0.82 : age >= 4 ? 0.92 : 1;
    return roundTo(CLASSES[cls].ins * f, 10000);
  }
  function maintDefault(age) {
    return age <= 3 ? 300000 : age <= 6 ? 600000 : age <= 9 ? 900000 : 1200000;
  }
  function taxDiscount(age) {
    return age >= 3 ? Math.min(0.5, 0.05 * (age - 2)) : 0;
  }

  /* ── 입력 읽기 ─────────────────────────── */
  function readState() {
    var clsEl = document.querySelector('input[name=carClass]:checked');
    var payEl = document.querySelector('input[name=pay]:checked');
    var mEl = document.querySelector('input[name=months]:checked');
    var yEl = document.querySelector('input[name=regYear]:checked');
    return {
      carClass: clsEl ? clsEl.value : 'small',
      regYear: yEl ? parseInt(yEl.value, 10) : 2026,
      cc: num($('#cc').value),
      age: parseInt($('#age').value, 10) || 1,
      price: num($('#price').value),
      pay: payEl ? payEl.value : 'cash',
      down: num($('#down').value),
      months: mEl ? parseInt(mEl.value, 10) : 36,
      rate: parseFloat($('#rateRange').value) || 0,
      salary: num($('#salary').value),
      mileage: num($('#mileage').value),
      insurance: num($('#insurance').value),
      maintOn: $('#maintOn').checked,
      maint: num($('#maint').value),
      fuelPrice: num($('#fuelPrice').value) || FUEL_PRICE,
      kmL: parseFloat($('#kmL').value) || CLASSES[clsEl ? clsEl.value : 'small'].kmL,
      chargePrice: num($('#chargePrice').value) || CHARGE_PRICE,
      kwhKm: parseFloat($('#kwhKm').value) || CLASSES.ev.kwhKm,
      incidental: num($('#incidental').value),
      dealerVat: $('#dealerVat').checked
    };
  }

  /* ── 계산 ─────────────────────────────── */
  function compute(s) {
    var cls = CLASSES[s.carClass] || CLASSES.small;
    var isEV = s.carClass === 'ev';
    var isCompact = !isEV && (s.carClass === 'compact' || (s.cc > 0 && s.cc < 1000));

    /* 취득세 */
    var base = s.dealerVat ? Math.round(s.price / 1.1 / 1000) * 1000 : s.price;
    var ratePct = isCompact ? 4 : 7;
    var gross = base * ratePct / 100;
    var reduction = 0;
    if (isCompact) reduction = Math.min(gross, 750000);
    /* 전기차 취득세 140만원 감면은 2026-12-31 취득분까지. 2027년 등록은 감면 종료를 반영한다. */
    if (isEV && s.regYear !== 2027) reduction = Math.max(reduction, Math.min(gross, 1400000));
    var acqPay = Math.max(0, Math.floor((gross - reduction) / 10) * 10);

    /* 자동차세 */
    var taxAnnual, perCc = 0, disc = 0;
    if (isEV) {
      taxAnnual = 130000;
    } else {
      perCc = s.cc <= 1000 ? 80 : s.cc <= 1600 ? 140 : 200;
      disc = taxDiscount(s.age);
      taxAnnual = s.cc * perCc * (1 - disc) * 1.3;
    }

    /* 할부 */
    var principal = s.pay === 'installment' ? Math.max(0, s.price - s.down) : 0;
    var loan = 0;
    if (s.pay === 'installment' && s.months > 0) {
      var r = s.rate / 100 / 12;
      loan = r > 0 ? principal * r / (1 - Math.pow(1 + r, -s.months)) : principal / s.months;
    }

    /* 유류비 */
    var fuel = isEV
      ? (s.kwhKm > 0 ? s.mileage / s.kwhKm * s.chargePrice : 0)
      : (s.kmL > 0 ? s.mileage / s.kmL * s.fuelPrice : 0);

    var items = [];
    if (s.pay === 'installment') {
      items.push({
        key: 'loan', label: '할부금', monthly: loan, color: COLORS.loan,
        sub: won(principal) + '원 · ' + s.months + '개월 · 연 ' + s.rate + '%'
      });
    }
    items.push({
      key: 'tax', label: '자동차세', monthly: taxAnnual / 12, color: COLORS.tax,
      sub: isEV ? '전기차 연 130,000원' : won(s.cc) + 'cc · 연 ' + won(taxAnnual) + '원'
    });
    items.push({
      key: 'ins', label: '보험료', monthly: s.insurance / 12, color: COLORS.ins,
      sub: '연 ' + won(s.insurance) + '원 (추정)'
    });
    items.push({
      key: 'fuel', label: isEV ? '충전비' : '기름값', monthly: fuel, color: COLORS.fuel,
      sub: isEV
        ? '월 ' + won(s.mileage) + 'km ÷ ' + s.kwhKm + 'km/kWh'
        : '월 ' + won(s.mileage) + 'km ÷ ' + s.kmL + 'km/L'
    });
    if (s.maintOn) {
      items.push({
        key: 'maint', label: '정비 적립', monthly: s.maint / 12, color: COLORS.maint,
        sub: '연 ' + won(s.maint) + '원 따로 모으기'
      });
    }

    var total = items.reduce(function (a, b) { return a + b.monthly; }, 0);
    var ratio = s.salary > 0 ? total / s.salary : 0;
    var cashCar = s.pay === 'installment' ? s.down : s.price;

    return {
      s: s, cls: cls, isEV: isEV, isCompact: isCompact, items: items,
      total: total, ratio: ratio, band: bandOf(ratio),
      acq: { base: base, ratePct: ratePct, gross: gross, reduction: reduction, pay: acqPay },
      taxAnnual: taxAnnual, perCc: perCc, disc: disc,
      principal: principal, loan: loan, fuel: fuel,
      cash: { car: cashCar, acq: acqPay, incidental: s.incidental, total: cashCar + acqPay + s.incidental }
    };
  }

  /* ── 게이지 ───────────────────────────── */
  function gaugeSVG(ratio) {
    var cx = 180, cy = 166, r = 128;
    var f = clamp(ratio / 0.5, 0, 1);
    var activeColor = bandOf(ratio).color;

    function pt(frac, rad) {
      var a = Math.PI * (1 - frac);
      return [cx + rad * Math.cos(a), cy - rad * Math.sin(a)];
    }
    function arc(f0, f1, rad) {
      var a = pt(f0, rad), b = pt(f1, rad);
      return 'M' + a[0].toFixed(1) + ' ' + a[1].toFixed(1) + ' A' + rad + ' ' + rad + ' 0 0 1 ' + b[0].toFixed(1) + ' ' + b[1].toFixed(1);
    }

    var zones = [[0, 0.3, BANDS[0], '여유'], [0.3, 0.5, BANDS[1], '적정'], [0.5, 0.7, BANDS[2], '빡빡'], [0.7, 1, BANDS[3], '위험']];
    var out = '<svg viewBox="0 0 360 196" role="img" aria-label="월급 대비 부담률 ' + pct(ratio) + '">';
    out += '<path d="' + arc(0, 1, r) + '" fill="none" stroke="#efe9dd" stroke-width="17" stroke-linecap="round"/>';

    zones.forEach(function (z, i) {
      var f0 = z[0] + (i ? 0.014 : 0), f1 = z[1] - (i < 3 ? 0.014 : 0);
      var on = f >= z[0] && (f < z[1] || (i === 3 && f <= 1));
      out += '<path d="' + arc(f0, f1, r) + '" fill="none" stroke="' + z[2].color + '" stroke-width="17" stroke-linecap="round" opacity="' + (on ? 1 : 0.26) + '"/>';
      var mid = (z[0] + z[1]) / 2, p = pt(mid, r - 46);
      out += '<text x="' + p[0].toFixed(1) + '" y="' + (p[1] + 3).toFixed(1) + '" text-anchor="middle" font-size="9.5" font-weight="' + (on ? 800 : 600) + '" fill="' + (on ? z[2].color : '#a49d90') + '">' + z[3] + '</text>';
    });

    var dot = pt(f, r);
    out += '<circle cx="' + dot[0].toFixed(1) + '" cy="' + dot[1].toFixed(1) + '" r="8" fill="#fff" stroke="' + activeColor + '" stroke-width="4"/>';
    out += '<circle cx="' + dot[0].toFixed(1) + '" cy="' + dot[1].toFixed(1) + '" r="3" fill="' + activeColor + '"/>';

    [0, 0.3, 0.5, 0.7, 1].forEach(function (frac) {
      var p = pt(frac, r + 13);
      out += '<text x="' + p[0].toFixed(1) + '" y="' + (p[1] + 4).toFixed(1) + '" text-anchor="middle" font-size="9.5" fill="#a9a294" font-weight="600">' + Math.round(frac * 50) + '%</text>';
    });
    out += '</svg>';
    return out;
  }

  /* ── 결과 렌더 ────────────────────────── */
  function render() {
    var s = readState();
    var r = compute(s);
    lastState = s;

    /* 등록연도 안내 배지 */
    var regBadge = $('#regBadge');
    if (regBadge) {
      if (s.regYear === 2027) {
        regBadge.hidden = false;
        regBadge.textContent = r.isEV ? '2027년 등록 · 전기차 감면 종료 반영' : '2027년 등록 기준';
      } else {
        regBadge.hidden = true;
      }
    }

    /* 모바일 바·부담률 */
    $('#monthlyTotal').textContent = won(r.total);
    $('#ratioText').textContent = pct(r.ratio);
    var badge = $('#verdict');
    badge.className = 'badge ' + r.band.key;
    badge.textContent = r.band.label;
    $('#mbarValue').textContent = won(r.total) + '원';
    var mb = $('#mbarBadge');
    mb.className = 'badge ' + r.band.key;
    mb.textContent = r.band.label;

    /* 게이지 */
    $('#gauge').innerHTML = gaugeSVG(r.ratio);

    /* 구성 바 */
    var stack = $('#stack');
    stack.innerHTML = r.items.map(function (it) {
      var w = r.total > 0 ? (it.monthly / r.total * 100) : 0;
      return '<i style="width:' + w.toFixed(2) + '%;background:' + it.color + '"></i>';
    }).join('');

    /* 항목 */
    $('#rows').innerHTML = r.items.map(function (it) {
      var share = r.total > 0 ? Math.round(it.monthly / r.total * 100) : 0;
      return '<li><span class="sw" style="background:' + it.color + '"></span>' +
        '<span class="nm">' + it.label + '<small>' + it.sub + '</small></span>' +
        '<span class="am">' + won(it.monthly) + '원<em>' + share + '%</em></span></li>';
    }).join('');

    /* 초기 현금 */
    $('#cashTotal').textContent = won(r.cash.total);
    var cashRows = [];
    cashRows.push(row(s.pay === 'installment' ? '선수금' : '차량 가격', won(r.cash.car) + '원'));
    cashRows.push(row(r.isCompact ? '취득세 (경차 4%)' : r.isEV ? (s.regYear === 2027 ? '취득세 (전기차 감면 종료)' : '취득세 (전기차 감면)') : '취득세 7%', won(r.cash.acq) + '원'));
    if (r.acq.reduction > 0) cashRows.push(row('감면 반영', '−' + won(r.acq.reduction) + '원', 'save'));
    cashRows.push(row('이전·등록 부대비용', won(r.cash.incidental) + '원'));
    $('#cashRows').innerHTML = cashRows.join('');

    /* 조언 */
    $('#advice').innerHTML = adviceHTML(s, r);

    /* 감가 포함 TCO 한 줄 */
    var tco = $('#tcoLine');
    if (tco) {
      var residual = 0.368; // 국산 5년 잔존가치 가정(카체크·스미스랩 참고)
      var depMonthly = s.price * (1 - residual) / 60;
      tco.innerHTML = '감가 포함 5년 TCO는 <b>월 약 ' + shortWon(r.total + depMonthly) + '</b> · 차값 ' + shortWon(s.price) + '의 5년 잔존가치 36.8% 가정(월 감가 ' + shortWon(depMonthly) + ') · <a href="/carcost/">카체크에서 3·5년 TCO 자세히 →</a>';
    }

    /* 계산 근거 */
    $('#calcNotes').innerHTML = notesHTML(s, r);

    /* 비교표 */
    renderCompare(s, r);

    /* 라벨·힌트 */
    updateHints(s, r);

    save(s);
  }

  function row(label, value, cls) {
    return '<li' + (cls ? ' class="' + cls + '"' : '') + '><span>' + label + '</span><b>' + value + '</b></li>';
  }

  function adviceHTML(s, r) {
    var tips = [];
    var salaryShort = shortWon(s.salary);

    if (r.ratio > 0.35) {
      tips.push('월 실부담이 월급의 <b>' + pct(r.ratio) + '</b>로 <b>위험 구간</b>입니다. 지금 조건 그대로면 여유 자금이 거의 남지 않아요.');
    } else if (r.ratio > 0.25) {
      tips.push('월 실부담이 월급의 <b>' + pct(r.ratio) + '</b>로 <b>빡빡한 구간</b>입니다. 월급의 20% 선(' + shortWon(s.salary * 0.2) + ')을 목표로 잡아 보세요.');
    } else if (r.ratio > 0.15) {
      tips.push('월 실부담이 월급의 <b>' + pct(r.ratio) + '</b>로 <b>적정 구간</b>입니다. 이 선을 유지하면 저축할 여지가 남아요.');
    } else {
      tips.push('월 실부담이 월급의 <b>' + pct(r.ratio) + '</b>로 <b>여유 구간</b>입니다. 남는 돈은 정비·보험 인상 대비로 3개월치쯤 모아 두세요.');
    }

    if (s.pay === 'installment' && r.ratio > 0.2) {
      var target = targetPrice(s, r, 0.2);
      if (target && target > 0) {
        tips.push('월급의 20% 이내로 맞추려면 차값을 <b>약 ' + short(target) + '원</b> 이하로 낮추거나 선수금을 더 넣어야 합니다.');
      } else if (target === -1) {
        tips.push('할부를 빼도 고정비(세금·보험·기름값)만으로 월급의 20%를 넘습니다. 주행거리나 보험료부터 줄여 보세요.');
      }
    }
    if (s.pay === 'installment' && r.ratio <= 0.2 && s.months <= 24) {
      tips.push('할부를 36~48개월로 늘리면 월 부담은 줄지만 총 이자는 늘어납니다. 이자 총액을 함께 비교해 보세요.');
    }
    if (s.pay === 'cash') {
      tips.push('현금 구매라 월 부담에 차값은 들어가지 않아요. 차값이 5년 뒤 얼마가 되는지(감가)는 <b>TCO 계산기</b>에서 확인할 수 있습니다.');
    }
    if (r.cash.total > 0) {
      tips.push('계약 전에 <b>' + shortWon(r.cash.total) + '</b>의 현금과 별도로 비상금 <b>' + shortWon(r.total * 3) + '</b>(3개월치)을 남겨 두세요.');
    }

    return '<h4>이 조건은?</h4><ul>' + tips.map(function (t) { return '<li>' + t + '</li>'; }).join('') + '</ul>';
  }

  function targetPrice(s, r, targetRatio) {
    var fixed = r.items.filter(function (i) { return i.key !== 'loan'; })
      .reduce(function (a, b) { return a + b.monthly; }, 0);
    var targetLoan = s.salary * targetRatio - fixed;
    if (targetLoan <= 0) return -1;
    if (s.pay !== 'installment') return null;
    var rr = s.rate / 100 / 12;
    var principal = rr > 0 ? targetLoan * (1 - Math.pow(1 + rr, -s.months)) / rr : targetLoan * s.months;
    return roundTo(principal + s.down, 10000);
  }

  function notesHTML(s, r) {
    var out = [];
    out.push('취득세: 과세표준 ' + won(r.acq.base) + '원 × ' + r.acq.ratePct + '% = ' + won(r.acq.gross) + '원');
    if (r.acq.reduction > 0) out.push('　└ 감면 ' + won(r.acq.reduction) + '원 반영 → 납부 ' + won(r.acq.pay) + '원');
    if (r.isEV && s.regYear === 2027) out.push('　└ 2027년 등록분: 전기차 취득세 감면(140만원) 종료 반영 → 감면 0원');
    if (r.isEV) {
      out.push('자동차세: 전기차 정액 100,000원 + 지방교육세 30,000원 = 연 ' + won(r.taxAnnual) + '원');
    } else {
      out.push('자동차세: ' + won(s.cc) + 'cc × ' + r.perCc + '원 × (1 − ' + Math.round(r.disc * 100) + '%) × 1.3 = 연 ' + won(r.taxAnnual) + '원');
    }
    if (s.pay === 'installment') {
      out.push('할부: 원금 ' + won(r.principal) + '원 · ' + s.months + '개월 · 연 ' + s.rate + '% 원리금균등 = 월 ' + won(r.loan) + '원');
    }
    out.push(r.isEV
      ? '충전비: 월 ' + won(s.mileage) + 'km ÷ ' + s.kwhKm + 'km/kWh × ' + won(s.chargePrice) + '원(공공완속 2026.08 기준) = 월 ' + won(r.fuel) + '원'
      : '기름값: 월 ' + won(s.mileage) + 'km ÷ ' + s.kmL + 'km/L × ' + won(s.fuelPrice) + '원 = 월 ' + won(r.fuel) + '원');
    out.push('보험료: 연 ' + won(s.insurance) + '원 ÷ 12 = 월 ' + won(s.insurance / 12) + '원 (추정치)');
    if (s.maintOn) out.push('정비 적립: 연 ' + won(s.maint) + '원 ÷ 12 = 월 ' + won(s.maint / 12) + '원');
    out.push('월 합계: ' + r.items.map(function (i) { return i.label + ' ' + won(i.monthly); }).join(' + ') + ' = ' + won(r.total) + '원');
    return out.map(function (t) { return '<li>' + t + '</li>'; }).join('');
  }

  /* ── 가격대 비교 ──────────────────────── */
  function compareRow(price, clsKey, cc, s, currentPrice) {
    var cls = CLASSES[clsKey];
    var age = s.age;
    var downRatio = s.price > 0 ? Math.min(1, s.down / s.price) : 0.1;
    var fake = {
      carClass: clsKey, cc: cc, age: age, price: price, pay: s.pay, regYear: s.regYear,
      down: roundTo(price * downRatio, 10000), months: s.months, rate: s.rate,
      salary: s.salary, mileage: s.mileage,
      insurance: insDefault(clsKey, age),
      maintOn: s.maintOn, maint: maintDefault(age),
      fuelPrice: s.fuelPrice, kmL: cls.kmL || 13.5,
      chargePrice: s.chargePrice, kwhKm: cls.kwhKm || 5.2,
      incidental: s.incidental, dealerVat: s.dealerVat
    };
    var r = compute(fake);
    return '<tr' + (Math.abs(price - currentPrice) < 1 ? ' class="cur"' : '') + '>' +
      '<td><b>' + short(price) + '원</b><span class="cs">' + cls.name + ' 기준</span></td>' +
      '<td>' + short(r.cash.total) + '원</td>' +
      '<td><b>' + won(r.total) + '원</b></td>' +
      '<td>' + pct(r.ratio) + '</td>' +
      '<td><span class="badge ' + r.band.key + '">' + r.band.label + '</span></td></tr>';
  }

  function renderCompare(s, r) {
    var rows = [
      compareRow(10000000, 'compact', 998, s, s.price),
      compareRow(20000000, 'small', 1598, s, s.price),
      compareRow(30000000, 'mid', 1999, s, s.price)
    ];
    $('#compareTable').querySelector('tbody').innerHTML = rows.join('');
  }

  /* ── 라벨·힌트 ────────────────────────── */
  function updateHints(s, r) {
    $('#ageOut').textContent = s.age + '년차';
    $('#salaryOut').textContent = shortWon(s.salary);
    $('#mileageOut').textContent = won(s.mileage) + 'km';
    if (r.isEV) {
      $('#ageHint').innerHTML = '전기차는 차령과 관계없이 자동차세 <b>연 13만원</b>(지방교육세 포함)이에요.';
    } else if (s.age >= 3) {
      $('#ageHint').innerHTML = '차령 ' + s.age + '년 → 자동차세 <b>' + Math.round(r.disc * 100) + '% 경감</b> 적용 중 (' + won(r.taxAnnual) + '원/년)';
    } else {
      $('#ageHint').innerHTML = '차령 2년 이하 → 자동차세 경감 없음 (' + won(r.taxAnnual) + '원/년)';
    }
    $('#maintHint').innerHTML = '차령 ' + s.age + '년 기준 ' + shortWon(maintDefault(s.age)) + '/년이 평균이에요. 타이어·오일·소모품 교체비입니다.';
    if (s.price > 0) {
      var dp = s.pay === 'installment' ? Math.round((s.down / s.price) * 100) : 0;
      $('#downPct').textContent = '차값의 ' + dp + '%';
    }
    $('#rateOut').textContent = s.rate.toFixed(1).replace(/\.0$/, '') + '%';
  }

  /* ── 상태 저장 ────────────────────────── */
  function save(s) {
    try {
      var payload = {};
      for (var k in s) { if (Object.prototype.hasOwnProperty.call(s, k)) payload[k] = s[k]; }
      payload._t = touched;
      localStorage.setItem(STORE, JSON.stringify(payload));
    } catch (e) {}
  }
  function applyState(s) {
    if (!s || !s.carClass || !CLASSES[s.carClass]) return false;

    var clsRadio = document.querySelector('input[name=carClass][value="' + s.carClass + '"]');
    if (clsRadio) clsRadio.checked = true;
    if (s.cc != null) setVal('#cc', s.cc);
    if (s.price != null) setVal('#price', s.price);
    if (s.down != null) setVal('#down', s.down);
    if (s.salary != null) setVal('#salary', s.salary);
    if (s.mileage != null) setVal('#mileage', s.mileage);
    if (s.insurance != null) setVal('#insurance', s.insurance);
    if (s.maint != null) setVal('#maint', s.maint);
    if (s.fuelPrice != null) setVal('#fuelPrice', s.fuelPrice);
    if (s.kmL != null) setVal('#kmL', s.kmL);
    if (s.chargePrice != null) setVal('#chargePrice', s.chargePrice);
    if (s.kwhKm != null) setVal('#kwhKm', s.kwhKm);
    if (s.incidental != null) setVal('#incidental', s.incidental);
    if (s.age) $('#age').value = clamp(s.age, 1, 12);
    if (s.rate != null) $('#rateRange').value = clamp(s.rate, 0, 15);
    if (s.months) {
      var mR = document.querySelector('input[name=months][value="' + s.months + '"]');
      if (mR) mR.checked = true;
    }
    var payR = document.querySelector('input[name=pay][value="' + (s.pay || 'cash') + '"]');
    if (payR) payR.checked = true;
    var regR = document.querySelector('input[name=regYear][value="' + (s.regYear === 2027 ? '2027' : '2026') + '"]');
    if (regR) regR.checked = true;
    if (s.maintOn != null) $('#maintOn').checked = !!s.maintOn;
    if (s.dealerVat != null) $('#dealerVat').checked = !!s.dealerVat;

    if (s._t) {
      touched.insurance = !!s._t.insurance;
      touched.maint = !!s._t.maint;
      touched.down = !!s._t.down;
    } else {
      touched.insurance = true;
      touched.maint = true;
      touched.down = true;
    }
    return true;
  }

  function load() {
    var raw = null;
    try { raw = localStorage.getItem(STORE); } catch (e) {}
    if (!raw) return false;
    var s;
    try { s = JSON.parse(raw); } catch (e) { return false; }
    return applyState(s);
  }

  function shareQuery() {
    var s = lastState || readState();
    var p = new URLSearchParams();
    p.set('cls', s.carClass);
    p.set('reg', String(s.regYear || 2026));
    p.set('cc', String(s.cc));
    p.set('age', String(s.age));
    p.set('price', String(s.price));
    p.set('pay', s.pay);
    p.set('down', String(s.down));
    p.set('months', String(s.months));
    p.set('rate', String(s.rate));
    p.set('salary', String(s.salary));
    p.set('mileage', String(s.mileage));
    p.set('ins', String(s.insurance));
    p.set('maintOn', s.maintOn ? '1' : '0');
    p.set('maint', String(s.maint));
    p.set('fp', String(s.fuelPrice));
    p.set('kmL', String(s.kmL));
    p.set('cp', String(s.chargePrice));
    p.set('kwhKm', String(s.kwhKm));
    p.set('inc', String(s.incidental));
    if (s.dealerVat) p.set('vat', '1');
    return '?' + p.toString();
  }

  function loadFromUrl() {
    var p;
    try { p = new URLSearchParams(window.location.search); } catch (e) { return false; }
    if (!p || !p.get('cls')) return false;
    var get = function (k, fb) { return p.has(k) ? p.get(k) : fb; };
    var n = function (k, fb) { var v = Number(get(k, fb)); return isFinite(v) ? v : fb; };
    var s = {
      carClass: p.get('cls'),
      regYear: n('reg', 2026),
      cc: n('cc', 0),
      age: n('age', 5),
      price: n('price', 0),
      pay: get('pay', 'cash') === 'installment' ? 'installment' : 'cash',
      down: n('down', 0),
      months: n('months', 36),
      rate: n('rate', 6.5),
      salary: n('salary', 0),
      mileage: n('mileage', 0),
      insurance: n('ins', 0),
      maintOn: get('maintOn', '1') === '1',
      maint: n('maint', 0),
      fuelPrice: n('fp', FUEL_PRICE),
      kmL: n('kmL', 0),
      chargePrice: n('cp', CHARGE_PRICE),
      kwhKm: n('kwhKm', 0),
      incidental: n('inc', 0),
      dealerVat: get('vat', '0') === '1'
    };
    return applyState(s);
  }

  function setVal(sel, v) {
    var el = $(sel);
    if (!el || v == null) return;
    if (/decimal/.test(el.getAttribute('inputmode') || '')) el.value = v;
    else el.value = won(v);
  }

  /* ── 슬라이더 채움 ────────────────────── */
  function fillRange(el) {
    if (!el || el.type !== 'range') return;
    var min = parseFloat(el.min), max = parseFloat(el.max), v = parseFloat(el.value);
    var f = max > min ? (v - min) / (max - min) * 100 : 0;
    el.style.setProperty('--fill', f.toFixed(1) + '%');
  }
  function fillAll() { $$('input[type=range]').forEach(fillRange); }

  /* ── 연동 ─────────────────────────────── */
  function syncPrice(fromRange) {
    var price = fromRange ? num($('#priceRange').value) : num($('#price').value);
    if (price < 0) price = 0;
    $('#price').value = won(price);
    if ($('#priceRange').value != price) $('#priceRange').value = price;
    if (!touched.down && document.querySelector('input[name=pay]:checked').value === 'installment') {
      $('#down').value = won(roundTo(price * 0.1, 10000));
    }
  }
  function syncSalary(fromRange) {
    var v = fromRange ? num($('#salaryRange').value) : num($('#salary').value);
    $('#salary').value = won(v);
    if ($('#salaryRange').value != v) $('#salaryRange').value = v;
  }
  function syncMileage(fromRange) {
    var v = fromRange ? num($('#mileageRange').value) : num($('#mileage').value);
    $('#mileage').value = won(v);
    if ($('#mileageRange').value != v) $('#mileageRange').value = v;
  }

  function applyClass(clsKey, keepValues) {
    var cls = CLASSES[clsKey];
    if (clsKey === 'ev') {
      $('#ccField').hidden = true;
      $('#fuelPriceField').hidden = true;
      $('#kmLField').hidden = true;
      $('#chargePriceField').hidden = false;
      $('#kwhKmField').hidden = false;
    } else {
      $('#ccField').hidden = false;
      $('#fuelPriceField').hidden = false;
      $('#kmLField').hidden = false;
      $('#chargePriceField').hidden = true;
      $('#kwhKmField').hidden = true;
      if (!keepValues) {
        $('#cc').value = won(cls.cc);
        $('#kmL').value = cls.kmL;
      }
    }
    if (!touched.insurance) $('#insurance').value = won(insDefault(clsKey, parseInt($('#age').value, 10)));
  }

  function applyAge(age) {
    if (!touched.insurance) $('#insurance').value = won(insDefault(readState().carClass, age));
    if (!touched.maint) $('#maint').value = won(maintDefault(age));
  }

  /* ── 복사 ─────────────────────────────── */
  function copyText() {
    var s = lastState; if (!s) return '';
    var r = compute(s);
    var lines = [];
    lines.push('[중고차 월 실부담]');
    lines.push('차량: ' + short(s.price) + '원 · ' + r.cls.name + (r.isEV ? '' : ' ' + won(s.cc) + 'cc') + ' · ' + s.age + '년차');
    lines.push('구매: ' + (s.pay === 'installment'
      ? '할부 ' + s.months + '개월 · 선수금 ' + short(s.down) + '원 · 연 ' + s.rate + '%'
      : '전액 현금'));
    lines.push('월급: ' + short(s.salary) + '원');
    lines.push('──────────────');
    lines.push('월 실부담: ' + won(r.total) + '원 (' + pct(r.ratio) + ' · ' + r.band.label + ')');
    r.items.forEach(function (i) { lines.push('· ' + i.label + ' ' + won(i.monthly) + '원'); });
    lines.push('처음 필요 현금: ' + won(r.cash.total) + '원 (취득세 ' + won(r.cash.acq) + '원 포함)');
    lines.push('──────────────');
    lines.push('sw391011-png.github.io/car-cost/');
    return lines.join('\n');
  }

  function toast(msg) {
    var t = $('#toast');
    t.textContent = msg;
    t.classList.add('on');
    clearTimeout(toast._t);
    toast._t = setTimeout(function () { t.classList.remove('on'); }, 2000);
  }

  function copy(str, btn) {
    function done() {
      if (btn) {
        btn.classList.add('done');
        setTimeout(function () { btn.classList.remove('done'); }, 1800);
      }
      toast('복사했어요');
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(str).then(done, function () { fallback(str, done); });
    } else { fallback(str, done); }
  }
  function fallback(str, done) {
    var ta = document.createElement('textarea');
    ta.value = str; ta.setAttribute('readonly', '');
    ta.style.cssText = 'position:fixed;top:0;left:-9999px';
    document.body.appendChild(ta); ta.select();
    try { document.execCommand('copy'); done(); } catch (e) { toast('복사가 안 됐어요'); }
    document.body.removeChild(ta);
  }

  /* ── 이벤트 ───────────────────────────── */
  function applyModel(key) {
    var m = MODELS[key];
    if (!m) return;
    var radio = document.querySelector('input[name=carClass][value="' + m.cls + '"]');
    if (radio) radio.checked = true;
    touched.insurance = true; touched.maint = true; touched.down = false;
    $('#cc').value = won(m.cc);
    $('#kmL').value = m.kmL;
    $('#age').value = String(m.age);
    $('#price').value = won(m.price);
    $('#priceRange').value = String(m.price);
    $('#insurance').value = won(m.ins);
    $('#maint').value = won(maintDefault(m.age));
    if (readState().pay === 'installment') $('#down').value = won(roundTo(m.price * 0.1, 10000));
    applyClass(m.cls, true);
    fillAll();
    render();
  }

  function bind() {
    var form = $('#form');

    form.addEventListener('submit', function (e) { e.preventDefault(); });

    form.addEventListener('input', function (e) {
      var t = e.target;
      if (t.tagName === 'INPUT' && t.getAttribute('inputmode') === 'numeric') {
        var dg = digits(t.value);
        if (dg !== '') {
          var fm = won(parseInt(dg, 10));
          if (t.value !== fm) t.value = fm;
        }
      }
      if (t.id === 'priceRange') { syncPrice(true); }
      else if (t.id === 'salaryRange') { syncSalary(true); }
      else if (t.id === 'mileageRange') { syncMileage(true); }
      else if (t.id === 'price') { syncPrice(false); }
      else if (t.id === 'salary') { syncSalary(false); }
      else if (t.id === 'mileage') { syncMileage(false); }
      else if (t.id === 'insurance') { touched.insurance = true; }
      else if (t.id === 'maint') { touched.maint = true; }
      else if (t.id === 'down') { touched.down = true; }
      else if (t.type === 'radio') {
        if (t.name === 'carClass') applyClass(t.value);
        if (t.name === 'pay') {
          $('#loanFields').hidden = t.value !== 'installment';
          if (t.value === 'installment' && !touched.down) {
            $('#down').value = won(roundTo(num($('#price').value) * 0.1, 10000));
          }
        }
        if (t.name === 'months') { /* 값 갱신만 */ }
      }
      if (t.id === 'age') applyAge(parseInt(t.value, 10));
      if (t.id === 'rateRange') { /* 라벨은 updateHints */ }
      fillAll();
      render();
    });

    form.addEventListener('change', function (e) {
      if (e.target.type === 'checkbox' && e.target.id === 'maintOn') {
        $('#maint').disabled = !e.target.checked;
      }
      fillAll();
      render();
    });

    $$('#modelPresets button[data-model]').forEach(function (b) {
      b.addEventListener('click', function () { applyModel(b.getAttribute('data-model')); });
    });

    $('#insReset').addEventListener('click', function () {
      touched.insurance = false;
      $('#insurance').value = won(insDefault(readState().carClass, parseInt($('#age').value, 10)));
      render();
    });

    $('#resetAll').addEventListener('click', function () {
      try { localStorage.removeItem(STORE); } catch (e) {}
      location.reload();
    });

    $$('.quick button[data-price]').forEach(function (b) {
      b.addEventListener('click', function () {
        $('#price').value = won(num(b.getAttribute('data-price')));
        $('#priceRange').value = num(b.getAttribute('data-price'));
        touched.down = false;
        syncPrice(false);
        fillAll(); render();
      });
    });

    $$('.quick button[data-down]').forEach(function (b) {
      b.addEventListener('click', function () {
        var ratio = parseFloat(b.getAttribute('data-down'));
        touched.down = true;
        $('#down').value = won(roundTo(num($('#price').value) * ratio, 10000));
        fillAll(); render();
      });
    });

    $('#copyBtn').addEventListener('click', function () { copy(copyText(), $('#copyBtn')); });
    $('#shareBtn').addEventListener('click', function () {
      copy(window.location.origin + window.location.pathname + shareQuery(), $('#shareBtn'));
    });

    $('#mbarGo').addEventListener('click', function () {
      $('#resultPanel').scrollIntoView({ behavior: 'smooth', block: 'start' });
    });

    /* 결과가 화면에 보이면 하단 바 숨김 */
    if ('IntersectionObserver' in window) {
      var mbar = $('#mbar');
      var io = new IntersectionObserver(function (entries) {
        entries.forEach(function (en) {
          mbar.style.transform = en.isIntersecting && window.innerWidth <= 980 ? 'translateY(110%)' : '';
          mbar.style.transition = 'transform .2s';
        });
      }, { threshold: 0.25 });
      io.observe($('#resultPanel'));
    }
  }

  /* ── 시작 ─────────────────────────────── */
  function init() {
    var restored = loadFromUrl();
    if (!restored) restored = load();
    var clsKey = (document.querySelector('input[name=carClass]:checked') || {}).value || 'small';
    applyClass(clsKey, restored);
    $('#loanFields').hidden = document.querySelector('input[name=pay]:checked').value !== 'installment';
    $('#maint').disabled = !$('#maintOn').checked;
    fillAll();
    render();
    bind();
    loadAds();
  }

  function loadAds() {
    var ins = document.querySelector('.ad-slot ins');
    if (!ins) return;
    try { (window.adsbygoogle = window.adsbygoogle || []).push({}); } catch (e) {}
    setTimeout(function () {
      var st = ins.getAttribute('data-ad-status');
      if (st !== 'filled') {
        var slot = ins.closest('.ad-slot');
        if (slot) slot.style.display = 'none';
      }
    }, 4500);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
