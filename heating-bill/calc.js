/* 겨울 전기요금·난방비 계산기 — 계산 엔진
 *
 * 근거 (2026-12-17 확인)
 *  · 한국전력 주택용 전기요금표 — 저압 2023-05-16 적용분 / 고압 2023-11-09 적용분, 이후 동결
 *      저압: 기본 910 / 1,600 / 7,300원, 전력량 120.0 / 214.6 / 307.3원/kWh, 슈퍼유저 736.2원/kWh
 *      고압: 기본 730 / 1,260 / 6,060원, 전력량 105.0 / 174.0 / 242.3원/kWh, 슈퍼유저 601.3원/kWh
 *  · 누진 구간: 기타계절·동계 200 / 400kWh, 하계(7~8월) 300 / 450kWh
 *  · 슈퍼유저: 동계(12~2월)·하계(7~8월)에 월 1,000kWh 초과분에만 적용 (3~6월·9~11월 없음)
 *  · 기후환경요금 9.0원/kWh (2023-01-01 시행)
 *  · 연료비조정요금 +5.0원/kWh (2026년 4분기 10~12월, 한국전력 2026-09-21 공지 · 상한 ±5원)
 *  · 부가가치세 10% (원 미만 반올림), 전력산업기반기금 2.7% (2025-07-01 시행, 10원 미만 절사)
 *  · 계산 순서: 전기요금계 = 기본요금 + 전력량요금 + 기후환경요금 + 연료비조정요금 − 할인
 *              청구금액 = 전기요금계 + 부가가치세 + 전력산업기반기금 (10원 미만 절사)
 *  · 복지할인(정부24 보조금24 · 한전 기본공급약관): 신청한 고객만 적용, 신청일이 속한 달부터
 */
(function (global) {
  'use strict';

  var TARIFF = {
    checkedAt: '2026-12-17',
    quarter: '2026년 4분기 (10~12월)',
    climate: 9.0,
    fuelAdjust: 5.0,
    vat: 0.10,
    fund: 0.027,
    superFrom: 1000,
    minLow: 1000,
    days: 30,
    contracts: {
      low: {
        key: 'low',
        label: '주택용 저압',
        appliedFrom: '2023-05-16',
        basic: [910, 1600, 7300],
        rates: [120.0, 214.6, 307.3],
        superRate: 736.2
      },
      high: {
        key: 'high',
        label: '주택용 고압',
        appliedFrom: '2023-11-09',
        basic: [730, 1260, 6060],
        rates: [105.0, 174.0, 242.3],
        superRate: 601.3
      }
    },
    thresholds: {
      normal: [200, 400],
      summer: [300, 450]
    }
  };

  /* 복지할인 — 한전에 신청한 가구에만 적용된다. 가족 유형(대가족·다자녀·출산)은 서로 중복되지 않는다. */
  var DISCOUNTS = {
    none: { label: '해당 없음', kind: 'none' },
    family: { label: '대가족·다자녀·출산가구 (30%)', kind: 'rate', rate: 0.30, cap: 16000 },
    basic_medical: { label: '기초생활수급 (생계·의료급여)', kind: 'fixed', cap: 16000, capSummer: 20000 },
    basic_housing: { label: '기초생활수급 (주거·교육급여)', kind: 'fixed', cap: 10000, capSummer: 12000 },
    near_poor: { label: '차상위계층', kind: 'fixed', cap: 8000, capSummer: 10000 },
    disabled: { label: '장애인·국가유공자 (1~3급 상이자)', kind: 'fixed', cap: 16000, capSummer: 20000 },
    life_support: { label: '생명유지장치 사용 가구 (30%, 한도 없음)', kind: 'rate', rate: 0.30, cap: null }
  };

  function seasonOf(month) {
    if (month === 12 || month === 1 || month === 2) return 'winter';
    if (month === 7 || month === 8) return 'summer';
    return 'other';
  }

  var SEASON_LABEL = { winter: '동계', summer: '하계', other: '기타계절' };
  var SEASON_MONTHS = { winter: '12~2월', summer: '7~8월', other: '3~6월·9~11월' };

  function isSuperSeason(month) {
    return seasonOf(month) !== 'other';
  }

  /* 정액 복지할인의 '여름철' 확대 한도는 6~8월 기준으로 안내된다. */
  function isSummerDiscountMonth(month) {
    return month >= 6 && month <= 8;
  }

  function thresholdsFor(month) {
    return seasonOf(month) === 'summer' ? TARIFF.thresholds.summer : TARIFF.thresholds.normal;
  }

  function tierOf(usage, thresholds) {
    if (usage <= thresholds[0]) return 1;
    if (usage <= thresholds[1]) return 2;
    return 3;
  }

  function roundDown10(value) {
    return Math.floor(value / 10) * 10;
  }

  function discountFor(gross, key, month) {
    var d = DISCOUNTS[key] || DISCOUNTS.none;
    if (d.kind === 'none' || gross <= 0) {
      return { key: key || 'none', label: d.label, amount: 0 };
    }
    if (d.kind === 'rate') {
      var raw = gross * d.rate;
      var amount = d.cap == null ? raw : Math.min(raw, d.cap);
      return { key: key, label: d.label, amount: Math.max(0, Math.round(amount)) };
    }
    var cap = isSummerDiscountMonth(month) ? d.capSummer : d.cap;
    return { key: key, label: d.label, amount: Math.max(0, Math.round(Math.min(gross, cap))) };
  }

  /**
   * 한 달 주택용 전기요금 계산 (한전 고지서 순서)
   * @param {number} usage 월 사용량 kWh
   * @param {object} opts {contract:'low'|'high', month:1~12, discount:key}
   */
  function calcBill(usage, opts) {
    opts = opts || {};
    var contractKey = opts.contract === 'high' ? 'high' : 'low';
    var c = TARIFF.contracts[contractKey];
    var month = (opts.month >= 1 && opts.month <= 12) ? Math.round(opts.month) : 12;
    var season = seasonOf(month);
    var th = thresholdsFor(month);
    var superSeason = isSuperSeason(month);
    var u = Number(usage);
    if (!isFinite(u) || u < 0) u = 0;
    if (u > 20000) u = 20000;

    var tier = tierOf(u, th);
    var basic = c.basic[tier - 1];

    var limitForThird = superSeason ? TARIFF.superFrom : Infinity;
    var seg1 = Math.min(u, th[0]);
    var seg2 = Math.max(0, Math.min(u, th[1]) - th[0]);
    var seg3 = Math.max(0, Math.min(u, limitForThird) - th[1]);
    var segSuper = superSeason ? Math.max(0, u - TARIFF.superFrom) : 0;

    var amount1 = seg1 * c.rates[0];
    var amount2 = seg2 * c.rates[1];
    var amount3 = seg3 * c.rates[2];
    var amountSuper = segSuper * c.superRate;
    var energy = Math.floor(amount1 + amount2 + amount3 + amountSuper);

    var fuelRate = (typeof opts.fuelAdjust === 'number' && isFinite(opts.fuelAdjust)) ? opts.fuelAdjust : TARIFF.fuelAdjust;
    var climate = Math.floor(u * TARIFF.climate);
    var fuel = Math.floor(u * fuelRate);
    var gross = basic + energy + climate + fuel;

    var discount = discountFor(gross, opts.discount, month);
    var subtotal = gross - discount.amount;
    var minApplied = false;
    if (contractKey === 'low' && u > 0 && subtotal < TARIFF.minLow) {
      subtotal = TARIFF.minLow;
      minApplied = true;
    }

    var vat = Math.round(subtotal * TARIFF.vat);
    var fund = roundDown10(subtotal * TARIFF.fund);
    var total = roundDown10(subtotal + vat + fund);

    return {
      usage: u,
      contract: contractKey,
      contractLabel: c.label,
      month: month,
      season: season,
      seasonLabel: SEASON_LABEL[season],
      superSeason: superSeason,
      thresholds: th,
      tier: tier,
      basic: basic,
      segments: {
        t1: { kwh: seg1, rate: c.rates[0], amount: Math.floor(amount1) },
        t2: { kwh: seg2, rate: c.rates[1], amount: Math.floor(amount2) },
        t3: { kwh: seg3, rate: c.rates[2], amount: Math.floor(amount3) },
        super: { kwh: segSuper, rate: c.superRate, amount: Math.floor(amountSuper) }
      },
      energy: energy,
      superKwh: segSuper,
      superRate: c.superRate,
      climate: climate,
      climateRate: TARIFF.climate,
      fuelRate: fuelRate,
      fuel: fuel,
      gross: gross,
      discountKey: discount.key,
      discountLabel: discount.label,
      discount: discount.amount,
      subtotal: subtotal,
      minApplied: minApplied,
      vat: vat,
      fund: fund,
      total: total,
      perKwh: u > 0 ? total / u : 0
    };
  }

  /* 다음 누진 경계까지 남은 사용량 */
  function nextBoundary(usage, month) {
    var th = thresholdsFor(month);
    var u = Math.max(0, Number(usage) || 0);
    if (u <= th[0]) {
      return { kind: 'tier', nextTier: 2, at: th[0], remain: th[0] - u };
    }
    if (u <= th[1]) {
      return { kind: 'tier', nextTier: 3, at: th[1], remain: th[1] - u };
    }
    if (isSuperSeason(month) && u <= TARIFF.superFrom) {
      return { kind: 'super', nextTier: 4, at: TARIFF.superFrom, remain: TARIFF.superFrom - u };
    }
    return { kind: 'top', nextTier: null, at: null, remain: null };
  }

  function normalizeUsageDays(value) {
    if (value === undefined || value === null || value === '' || !isFinite(Number(value))) return TARIFF.days;
    return Math.max(1, Math.min(31, Math.round(Number(value))));
  }

  function applianceKwh(watts, hoursPerDay, usageDays) {
    var w = Math.max(0, Number(watts) || 0);
    var h = Math.max(0, Number(hoursPerDay) || 0);
    var days = normalizeUsageDays(usageDays);
    return (w / 1000) * h * days;
  }

  /**
   * 기본 사용량 + 추가 기기 목록 분석
   * @param {object} input {baseUsage, contract, month, discount, appliances:[{id,watts,hours,days,on}]}
   */
  function analyze(input) {
    input = input || {};
    var opts = { contract: input.contract, month: input.month, discount: input.discount, fuelAdjust: input.fuel };
    var baseUsage = Math.max(0, Number(input.baseUsage) || 0);
    var list = (input.appliances || []).map(function (a) {
      var on = !!a.on;
      var hours = on ? Math.max(0, Number(a.hours) || 0) : 0;
      var watts = Math.max(0, Number(a.watts) || 0);
      var days = normalizeUsageDays(a.days);
      return { id: a.id, watts: watts, hours: hours, days: days, on: on, kwh: on ? applianceKwh(watts, hours, days) : 0 };
    });
    var extraKwh = list.reduce(function (s, a) { return s + a.kwh; }, 0);
    var usage = baseUsage + extraKwh;

    var base = calcBill(baseUsage, opts);
    var full = calcBill(usage, opts);

    var maxContribution = 0;
    var items = list.map(function (a) {
      if (!a.on || a.kwh <= 0) {
        return { id: a.id, on: a.on, kwh: a.kwh, watts: a.watts, hours: a.hours, days: a.days, contribution: 0, save1h: 0, save3h: 0, share: 0 };
      }
      var without = calcBill(Math.max(0, usage - a.kwh), opts);
      var contribution = full.total - without.total;
      var hourKwh = (a.watts / 1000) * a.days;
      var minus1 = Math.min(a.hours, 1) * hourKwh;
      var minus3 = Math.min(a.hours, 3) * hourKwh;
      var save1h = full.total - calcBill(Math.max(0, usage - minus1), opts).total;
      var save3h = full.total - calcBill(Math.max(0, usage - minus3), opts).total;
      if (contribution > maxContribution) maxContribution = contribution;
      return {
        id: a.id, on: a.on, kwh: a.kwh, watts: a.watts, hours: a.hours, days: a.days,
        contribution: contribution, save1h: save1h, save3h: save3h
      };
    });

    items.forEach(function (it) {
      it.share = maxContribution > 0 ? it.contribution / maxContribution : 0;
      it.billShare = full.total > 0 ? it.contribution / full.total : 0;
    });

    return {
      baseUsage: baseUsage,
      extraKwh: extraKwh,
      usage: usage,
      base: base,
      total: full,
      addedCost: full.total - base.total,
      items: items,
      boundary: nextBoundary(usage, full.month),
      baseBoundary: nextBoundary(baseUsage, full.month)
    };
  }

  var api = {
    TARIFF: TARIFF,
    DISCOUNTS: DISCOUNTS,
    SEASON_LABEL: SEASON_LABEL,
    SEASON_MONTHS: SEASON_MONTHS,
    seasonOf: seasonOf,
    isSuperSeason: isSuperSeason,
    isSummerDiscountMonth: isSummerDiscountMonth,
    thresholdsFor: thresholdsFor,
    tierOf: tierOf,
    discountFor: discountFor,
    calcBill: calcBill,
    nextBoundary: nextBoundary,
    applianceKwh: applianceKwh,
    analyze: analyze
  };

  global.HeatingCalc = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
