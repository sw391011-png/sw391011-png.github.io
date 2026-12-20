/* 겨울 전기요금 — 한국전력 주택용 전력 요금표 & 계산 엔진
 * 요금표 적용일: 2023-05-16 (이후 주택용 기본요금·전력량요금 동결)
 * 확인일: 2026-12-21 / 전력산업기반기금 2.7% (2025-07-01 시행, 전기사업법 시행령 §36)
 * 연료비조정단가: 2026년 4분기(10~12월) +5.0원/kWh (한전 2026-09-21 공지, 상한 ±5원)
 *   2027년 1분기(1~3월): 2026-12-21 공지 예정. 2026-12-21 02시 확인 기준 공식 공지 전,
 *   12/14 보도상 +5.0원(상한) 19분기 연속 유지 전망 → 기본값을 동일하게 +5.0원으로 둠.
 */
(function (global) {
  'use strict';

  var TARIFF = {
    effectiveFrom: '2023-05-16',
    checkedAt: '2026-12-21',
    fuelAdjustQuarter: '2026년 4분기 (2027년 1분기 +5.0원 유지 전망)',
    climateRate: 9.0,        // 기후환경요금 원/kWh (2023-01-01 시행)
    fuelAdjustDefault: 5.0,  // 연료비조정단가 원/kWh (2026년 4분기)
    vatRate: 0.10,           // 부가가치세
    fundRate: 0.027,         // 전력산업기반기금 (2025-07-01부터 3.7% → 2.7%)
    minCharge: 1000,         // 주택용 월 최저요금(전기요금계, 세금·기금 전)
    superThreshold: 1000,    // 동계·하계 1,000kWh 초과분
    low: {
      label: '주택용 저압',
      basic: [910, 1600, 7300],
      rates: [120.0, 214.6, 307.3],
      superRate: 736.2
    },
    high: {
      label: '주택용 고압',
      basic: [730, 1260, 6060],
      rates: [105.0, 174.0, 242.3],
      superRate: 601.3
    },
    // 누진 구간 경계 (kWh). 동계(12~2월)는 기타계절과 같은 200·400kWh, 하계만 완화.
    thresholds: {
      winter: [200, 400],
      other: [200, 400],
      summer: [300, 450]
    }
  };

  // 복지할인 — 한전 주택용(일반용 일부). 신청한 고객에게만 적용된다.
  var DISCOUNTS = {
    none: { label: '해당 없음', kind: 'none' },
    family: { label: '대가족·다자녀·출산가구 (30%)', kind: 'rate', rate: 0.3, cap: 16000, capSummer: 16000 },
    welfare: { label: '장애인·국가유공자·생계·의료급여', kind: 'fixed', cap: 16000, capSummer: 20000 },
    housing: { label: '주거·교육급여 수급자', kind: 'fixed', cap: 10000, capSummer: 12000 },
    near: { label: '차상위계층', kind: 'fixed', cap: 8000, capSummer: 10000 },
    life: { label: '생명유지장치 사용 가구 (30%)', kind: 'rate', rate: 0.3, cap: null, capSummer: null }
  };

  function seasonOf(month) {
    if (month === 12 || month === 1 || month === 2) return 'winter';
    if (month === 7 || month === 8) return 'summer';
    return 'other';
  }
  var SEASON_LABEL = { winter: '동계', summer: '하계', other: '기타계절' };
  var SEASON_MONTHS = { winter: '12~2월', summer: '7~8월', other: '3~6월 · 9~11월' };

  function isSuperSeason(month) {
    var s = seasonOf(month);
    return s === 'winter' || s === 'summer';
  }

  function tierOf(usage, thresholds) {
    if (usage <= thresholds[0]) return 1;
    if (usage <= thresholds[1]) return 2;
    return 3;
  }

  function tierBounds(thresholds) {
    return [0, thresholds[0], thresholds[1], Infinity];
  }

  // 전력량요금 — 구간별로 나눠 곱하고, 동계·하계 1,000kWh 초과분은 슈퍼유저 단가
  function energyBreakdown(usage, contract, month) {
    var t = TARIFF[contract] || TARIFF.low;
    var th = TARIFF.thresholds[seasonOf(month)];
    var superSeason = isSuperSeason(month);
    var cap = superSeason ? TARIFF.superThreshold : Infinity;
    var bounds = tierBounds(th);
    var rows = [];
    var total = 0;
    for (var i = 0; i < 3; i++) {
      var from = bounds[i];
      var to = Math.min(bounds[i + 1], usage, cap);
      var kwh = Math.max(0, to - from);
      if (kwh > 0) {
        var amount = kwh * t.rates[i];
        rows.push({ tier: i + 1, from: from, to: to, kwh: kwh, rate: t.rates[i], amount: amount });
        total += amount;
      }
    }
    var superKwh = superSeason ? Math.max(0, usage - TARIFF.superThreshold) : 0;
    if (superKwh > 0) {
      rows.push({ tier: 4, from: TARIFF.superThreshold, to: usage, kwh: superKwh, rate: t.superRate, amount: superKwh * t.superRate, superUser: true });
      total += superKwh * t.superRate;
    }
    return { rows: rows, total: total, superKwh: superKwh, thresholds: th };
  }

  /* 정액 복지할인의 '여름철' 확대 한도는 6~8월 기준으로 안내된다(heating-bill과 동일). */
  function isSummerDiscountMonth(month) {
    return month >= 6 && month <= 8;
  }

  function discountAmount(gross, discountKey, month) {
    var d = DISCOUNTS[discountKey] || DISCOUNTS.none;
    if (!gross || gross <= 0 || d.kind === 'none') return { amount: 0, label: d.label };
    var summer = isSummerDiscountMonth(month);
    var cap = d.kind === 'rate' ? d.capSummer && summer ? d.capSummer : d.cap
      : (summer ? d.capSummer : d.cap);
    var raw = d.kind === 'rate' ? gross * d.rate : gross;
    var amount = cap == null ? raw : Math.min(raw, cap);
    return { amount: Math.max(0, Math.round(amount)), label: d.label };
  }

  /**
   * 한 달 청구액 계산
   * @param {number} usage 월 사용량 kWh
   * @param {object} opts {contract, month, discount, fuelAdjust}
   */
  function calcBill(usage, opts) {
    opts = opts || {};
    var contract = opts.contract === 'high' ? 'high' : 'low';
    var month = opts.month || 12;
    var t = TARIFF[contract];
    var season = seasonOf(month);
    var th = TARIFF.thresholds[season];
    var fuelRate = (typeof opts.fuelAdjust === 'number' && isFinite(opts.fuelAdjust)) ? opts.fuelAdjust : TARIFF.fuelAdjustDefault;
    var u = Math.max(0, Number(usage) || 0);

    var tier = u > 0 ? tierOf(u, th) : 1;
    var basic = t.basic[tier - 1];
    var energy = energyBreakdown(u, contract, month);
    var climate = u * TARIFF.climateRate;
    var fuel = u * fuelRate;
    var gross = basic + energy.total + climate + fuel;

    var disc = discountAmount(gross, opts.discount || 'none', month);
    var subtotal = gross - disc.amount;
    var minApplied = false;
    // 월 최저요금 1,000원은 주택용(저압) 기준. 고압은 하한을 두지 않는다.
    if (contract === 'low' && subtotal < TARIFF.minCharge) { subtotal = TARIFF.minCharge; minApplied = true; }
    subtotal = Math.round(subtotal);

    var vat = Math.round(subtotal * TARIFF.vatRate);
    var fund = Math.floor(subtotal * TARIFF.fundRate / 10) * 10;
    var total = Math.floor((subtotal + vat + fund) / 10) * 10;

    return {
      usage: u,
      contract: contract,
      month: month,
      season: season,
      seasonLabel: SEASON_LABEL[season],
      tier: tier,
      thresholds: th,
      basic: basic,
      energy: energy,
      superKwh: energy.superKwh,
      superRate: t.superRate,
      climate: Math.round(climate),
      fuelRate: fuelRate,
      fuel: Math.round(fuel),
      gross: Math.round(gross),
      discount: disc.amount,
      discountKey: opts.discount || 'none',
      discountLabel: disc.label,
      subtotal: subtotal,
      minApplied: minApplied,
      vat: vat,
      fund: fund,
      total: total,
      unitAverage: u > 0 ? total / u : 0
    };
  }

  // 다음 경계까지 남은 양 / 초과분
  function boundaryInfo(bill) {
    var th = bill.thresholds;
    var u = bill.usage;
    if (bill.tier < 3) {
      var next = th[bill.tier - 1];
      return { kind: 'next', nextTier: bill.tier + 1, at: next, remain: next - u };
    }
    if (isSuperSeason(bill.month) && u <= TARIFF.superThreshold) {
      return { kind: 'super', nextTier: 4, at: TARIFF.superThreshold, remain: TARIFF.superThreshold - u };
    }
    return { kind: 'top', tier: bill.tier, at: null, remain: null };
  }

  var api = {
    TARIFF: TARIFF,
    DISCOUNTS: DISCOUNTS,
    seasonOf: seasonOf,
    isSummerDiscountMonth: isSummerDiscountMonth,
    SEASON_LABEL: SEASON_LABEL,
    SEASON_MONTHS: SEASON_MONTHS,
    isSuperSeason: isSuperSeason,
    tierOf: tierOf,
    calcBill: calcBill,
    boundaryInfo: boundaryInfo
  };

  global.KWH = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
