/* ==========================================================================
   집체크 — calc.js
   화면과 분리된 순수 계산 엔진. 모든 법정 기준은 LEGAL_CONFIG 한 곳에서 관리합니다.
   기준일: 2026-12-05
   ========================================================================== */
(function (root) {
  "use strict";

  // 기준금리·법정 상한은 이 두 상수에서만 파생합니다 (2026.11.26 기준금리 3.25%)
  var BASELINE_RATE = 3.25;      // 한국은행 기준금리
  var CONVERSION_CAP_LEGAL_MAX = 10; // 시행령상 절대 상한 (연 10%)
  var CONVERSION_CAP_RATE = Math.min(CONVERSION_CAP_LEGAL_MAX, BASELINE_RATE + 2);

  var LEGAL_CONFIG = {
    asOf: "2026-12-05",
    baseRate: BASELINE_RATE,
    baseRateChangedAt: "2026-11-26",
    conversionCapRate: CONVERSION_CAP_RATE, // min(연 10%, 기준금리 + 2%p) = 5.25%
    conversionCapLegalMax: CONVERSION_CAP_LEGAL_MAX,
    rentTaxCredit: { limit: 10000000, lowRate: 0.17, midRate: 0.15, lowSalary: 55000000, midSalary: 80000000 },
    hugPremiumRates: { aptMin: 0.097, aptMax: 0.164, officetel: 0.143, house: 0.154, loanCoverRatio: 0.8 },
    vatRate: 0.1,
    brokerage: {
      // 공인중개사법 시행규칙 별표1 (2021.10.19 시행) — 주택
      lease: [
        { min: 0,          max: 50000000,   rate: 0.005, cap: 200000, label: "5천만 원 미만" },
        { min: 50000000,   max: 100000000,  rate: 0.004, cap: 300000, label: "5천만 ~ 1억 원" },
        { min: 100000000,  max: 600000000,  rate: 0.003, cap: null,   label: "1억 ~ 6억 원" },
        { min: 600000000,  max: 1200000000, rate: 0.004, cap: null,   label: "6억 ~ 12억 원" },
        { min: 1200000000, max: 1500000000, rate: 0.005, cap: null,   label: "12억 ~ 15억 원" },
        { min: 1500000000, max: Infinity,   rate: 0.006, cap: null,   label: "15억 원 이상" }
      ],
      sale: [
        { min: 0,          max: 50000000,   rate: 0.006, cap: 250000, label: "5천만 원 미만" },
        { min: 50000000,   max: 200000000,  rate: 0.005, cap: 800000, label: "5천만 ~ 2억 원" },
        { min: 200000000,  max: 900000000,  rate: 0.004, cap: null,   label: "2억 ~ 9억 원" },
        { min: 900000000,  max: 1200000000, rate: 0.005, cap: null,   label: "9억 ~ 12억 원" },
        { min: 1200000000, max: 1500000000, rate: 0.006, cap: null,   label: "12억 ~ 15억 원" },
        { min: 1500000000, max: Infinity,   rate: 0.007, cap: null,   label: "15억 원 이상" }
      ]
    },
    hug: {
      coverRatio: 0.9,          // 담보인정비율
      publicPriceRatio: 1.4,    // 공시가격 × 140%를 주택가격으로 인정
      seniorLimitRatio: 0.6,    // 선순위채권 ≤ 주택가격의 60%
      depositCapMetro: 700000000,
      depositCapOther: 500000000,
      monthlyConversionRate: 6.5, nextMonthlyConversionRate: 6.7 // 반전세 환산 시 HUG 적용 전월세전환율 (2026.7.1 이후 신청)
    },
    smallTenant: {
      maxHalfOfHouseValue: true // 최우선변제금은 주택가액의 1/2 한도
    }
  };

  function clamp(n, min, max) {
    return Math.min(Math.max(n, min), max);
  }

  function safeNumber(v) {
    var n = typeof v === "number" ? v : parseFloat(String(v == null ? "" : v).replace(/[^0-9.\-]/g, ""));
    return isFinite(n) ? n : 0;
  }

  /* ---------- 중개보수 ---------- */

  // 월세 계약의 거래금액(환산보증금). 5천만 원 미만이면 월세 × 70으로 다시 계산합니다.
  function convertedDeposit(deposit, monthly) {
    var d = Math.max(0, safeNumber(deposit));
    var m = Math.max(0, safeNumber(monthly));
    if (m === 0) return d;
    var value = d + m * 100;
    if (value < 50000000) value = d + m * 70;
    return value;
  }

  function findBracket(table, value) {
    for (var i = 0; i < table.length; i++) {
      if (value >= table[i].min && value < table[i].max) return table[i];
    }
    return table[table.length - 1];
  }

  /**
   * @param {Object} o
   *   kind: 'lease' | 'sale'
   *   property: 'house' | 'officetel' | 'other'
   *   price: 매매가 (sale)
   *   deposit, monthly: 임대차
   */
  function brokerage(o) {
    o = o || {};
    var kind = o.kind === "sale" ? "sale" : "lease";
    var property = o.property || "house";
    var deposit = Math.max(0, safeNumber(o.deposit));
    var monthly = Math.max(0, safeNumber(o.monthly));
    var price = Math.max(0, safeNumber(o.price));

    if (kind === "sale") {
      var value = price;
      if (property === "officetel") {
        var ofee = value * 0.005;
        return result(value, 0.005, ofee, null, false, "오피스텔 매매·교환 상한요율 0.5%", property);
      }
      if (property === "other") {
        var nfee = value * 0.009;
        return result(value, 0.009, nfee, null, false, "주택 외(상가·토지 등)는 0.9% 이내에서 협의", property);
      }
      var b = findBracket(LEGAL_CONFIG.brokerage.sale, value);
      return result(value, b.rate, value * b.rate, b.cap, b.cap != null && value * b.rate > b.cap, b.label, property);
    }

    var tradeValue = convertedDeposit(deposit, monthly);
    if (property === "officetel") {
      var oRate = 0.004;
      return result(tradeValue, oRate, tradeValue * oRate, null, false, "오피스텔 임대차 상한요율 0.4% (전용 85㎡ 이하 등 요건)", property);
    }
    if (property === "other") {
      var nRate = 0.009;
      return result(tradeValue, nRate, tradeValue * nRate, null, false, "주택 외(상가·토지 등)는 0.9% 이내에서 협의", property);
    }
    var lb = findBracket(LEGAL_CONFIG.brokerage.lease, tradeValue);
    return result(tradeValue, lb.rate, tradeValue * lb.rate, lb.cap, lb.cap != null && tradeValue * lb.rate > lb.cap, lb.label, property);

    function result(value, rate, raw, cap, capped, label, prop) {
      var fee = capped ? cap : raw;
      // 한도액은 상한요율을 곱한 금액이 한도액을 넘을 때만 적용됩니다.
      var vat = Math.round(fee * LEGAL_CONFIG.vatRate);
      return {
        tradeValue: Math.round(value),
        rate: rate,
        rawFee: Math.round(raw),
        cap: cap,
        fee: Math.round(fee),
        capped: !!capped,
        vat: vat,
        total: Math.round(fee) + vat,
        label: label,
        property: prop,
        kind: kind
      };
    }
  }

  /* ---------- 전세 vs 월세 ---------- */

  function compare(input) {
    var i = input || {};
    var j = i.jeonse || {};
    var w = i.wolse || {};
    var saveRate = safeNumber(i.saveRate);          // 예금금리(연 %)
    var includeBrokerage = i.includeBrokerage !== false;

    var jDeposit = Math.max(0, safeNumber(j.deposit));
    var jLoan = clamp(safeNumber(j.loan), 0, jDeposit);
    var jLoanRate = Math.max(0, safeNumber(j.loanRate));
    var jMaint = Math.max(0, safeNumber(j.maint));

    var wDeposit = Math.max(0, safeNumber(w.deposit));
    var wRent = Math.max(0, safeNumber(w.rent));
    var wMaint = Math.max(0, safeNumber(w.maint));

    var jCash = jLoan * (jLoanRate / 100) / 12;
    var jOpp = (jDeposit - jLoan) * (saveRate / 100) / 12;
    var jMonthly = jCash + jOpp + jMaint;

    var wCash = wRent + wMaint;
    var wOpp = wDeposit * (saveRate / 100) / 12;

    /* 월세 세액공제: 총급여 5,500만 이하 17% / 8,000만 이하 15%, 연 월세 1,000만원 한도 */
    var taxRate = i.wolseTaxCredit ? clamp(safeNumber(i.taxCreditRate), 0, LEGAL_CONFIG.rentTaxCredit.lowRate) : 0;
    var taxAnnual = taxRate > 0 ? Math.min(wRent * 12, LEGAL_CONFIG.rentTaxCredit.limit) * taxRate : 0;
    var taxMonthly = taxAnnual / 12;
    var wMonthly = wCash + wOpp - taxMonthly;

    var jBroker = brokerage({ kind: "lease", property: "house", deposit: jDeposit, monthly: 0 });
    var wBroker = brokerage({ kind: "lease", property: "house", deposit: wDeposit, monthly: wRent });
    var jOneTime = includeBrokerage ? jBroker.fee : 0;
    var wOneTime = includeBrokerage ? wBroker.fee : 0;

    var jTwoYear = jMonthly * 24 + jOneTime;
    var wTwoYear = wMonthly * 24 + wOneTime;

    var diffMonthly = jMonthly - wMonthly;   // > 0 이면 전세가 더 비쌈
    var diffTwoYear = jTwoYear - wTwoYear;
    var cheaperTwoYear = Math.abs(diffTwoYear) < 1000 ? "same" : (diffTwoYear > 0 ? "wolse" : "jeonse");

    var jCapital = jDeposit - jLoan;         // 필요 자기자금(보증금 기준)
    var wCapital = wDeposit;
    var capitalDiff = jCapital - wCapital;

    var breakEven = null;
    if (jLoan > 0) {
      // 전세 월비용 = 월세 월비용이 되는 전세대출 금리
      var rate = (wMonthly - jOpp - jMaint) * 12 / jLoan * 100;
      breakEven = isFinite(rate) ? rate : null;
    }

    return {
      jeonse: {
        deposit: jDeposit, loan: jLoan, loanRate: jLoanRate, maint: jMaint,
        cash: jCash, opportunity: jOpp, monthly: jMonthly,
        brokerage: jBroker, twoYear: jTwoYear, capital: jCapital
      },
      wolse: {
        deposit: wDeposit, rent: wRent, maint: wMaint,
        cash: wCash, opportunity: wOpp, monthly: wMonthly,
        brokerage: wBroker, twoYear: wTwoYear, capital: wCapital,
        taxCredit: { rate: taxRate, annual: taxAnnual, monthly: taxMonthly, base: Math.min(wRent * 12, LEGAL_CONFIG.rentTaxCredit.limit) }
      },
      saveRate: saveRate,
      includeBrokerage: includeBrokerage,
      diffMonthly: diffMonthly,
      diffTwoYear: diffTwoYear,
      cheaperTwoYear: cheaperTwoYear,
      capitalDiff: capitalDiff,
      breakEven: breakEven,
      cheaper: Math.abs(diffMonthly) < 1000 ? "same" : (diffMonthly > 0 ? "wolse" : "jeonse"),
      verdict: buildVerdict(diffMonthly, diffTwoYear, capitalDiff, breakEven, jLoan)
    };
  }

  function buildVerdict(diffMonthly, diffTwoYear, capitalDiff, breakEven, loan) {
    var absM = Math.abs(diffMonthly);
    var side = diffMonthly > 0 ? "wolse" : "jeonse";
    var level = absM < 30000 ? "similar" : (absM < 100000 ? "small" : "clear");
    var text;
    if (absM < 1000) {
      text = "두 조건의 월 실질 주거비가 거의 같아요. 보증금 안전성과 자금 여유로 결정하세요.";
    } else if (level === "similar") {
      text = (side === "jeonse" ? "전세" : "월세") + "가 월 " + wonShort(absM) + " 정도 저렴해요. 차이가 크지 않아 안전성과 자금 사정을 함께 보세요.";
    } else {
      text = (side === "jeonse" ? "전세" : "월세") + "가 월 " + wonShort(absM) + " 더 저렴해요. 중개보수 포함 2년 비용은 별도로 비교하세요.";
    }
    return {
      side: side,
      level: level,
      text: text,
      absMonthly: absM,
      absTwoYear: Math.abs(diffTwoYear)
    };
  }

  function stressTest(input) {
    var base = compare(input);
    var rate = base.jeonse.loanRate;
    var steps = [0, 0.5, 1, 2];
    return steps.map(function (d) {
      var next = JSON.parse(JSON.stringify(input));
      next.jeonse.loanRate = rate + d;
      var r = compare(next);
      return {
        delta: d,
        rate: rate + d,
        jeonseMonthly: r.jeonse.monthly,
        wolseMonthly: r.wolse.monthly,
        diffMonthly: r.diffMonthly,
        cheaper: r.cheaper
      };
    });
  }

  function sensitivity(input, from, to, step) {
    var start = from == null ? 1 : from;
    var end = to == null ? 10 : to;
    var inc = step == null ? 0.25 : step;
    var points = [];
    for (var r = start; r <= end + 1e-9; r += inc) {
      var next = JSON.parse(JSON.stringify(input));
      next.jeonse.loanRate = Math.round(r * 100) / 100;
      var res = compare(next);
      points.push({
        rate: Math.round(r * 100) / 100,
        jeonse: res.jeonse.monthly,
        wolse: res.wolse.monthly,
        diff: res.diffMonthly
      });
    }
    return points;
  }

  /* ---------- 보증금 ↔ 월세 전환 ---------- */

  function conversion(input) {
    var i = input || {};
    var mode = i.mode === "toDeposit" ? "toDeposit" : "toMonthly";
    var deposit = Math.max(0, safeNumber(i.deposit));
    var rent = Math.max(0, safeNumber(i.rent));
    var amount = Math.max(0, safeNumber(i.amount));
    var cap = LEGAL_CONFIG.conversionCapRate;

    if (mode === "toMonthly") {
      amount = Math.min(amount, deposit);
      var capIncrease = amount * (cap / 100) / 12;
      var legalRent = rent + capIncrease;
      var increase = 0;
      var impliedRate = 0;

      if (i.targetMode === "rate") {
        impliedRate = Math.max(0, safeNumber(i.targetRate));
        increase = amount * (impliedRate / 100) / 12;
      } else {
        var targetRent = Math.max(0, safeNumber(i.targetRent));
        increase = Math.max(0, targetRent - rent);
        impliedRate = amount > 0 ? increase * 12 / amount * 100 : 0;
      }

      var over = impliedRate > cap + 1e-9;
      var excess = Math.max(0, increase - capIncrease);
      return {
        mode: mode,
        deposit: deposit,
        rent: rent,
        amount: amount,
        newDeposit: deposit - amount,
        capRate: cap,
        capIncrease: capIncrease,
        legalRent: legalRent,
        increase: increase,
        newRent: rent + increase,
        impliedRate: impliedRate,
        over: over,
        excess: excess,
        valid: amount > 0
      };
    }

    // 월세 → 보증금 (법정 상한 없음, 참고 계산)
    amount = Math.min(amount, rent);
    var refDeposit = amount * 12 / (cap / 100);
    return {
      mode: mode,
      deposit: deposit,
      rent: rent,
      amount: amount,
      newRent: rent - amount,
      newDeposit: deposit + refDeposit,
      capRate: cap,
      refDeposit: refDeposit,
      valid: amount > 0
    };
  }

  /* ---------- HUG 전세보증금반환보증 진단 ---------- */

  function hug(input) {
    var i = input || {};
    var type = i.type === "apartment" ? "apartment" : "other";
    var official = Math.max(0, safeNumber(i.official));
    var market = Math.max(0, safeNumber(i.market));
    var deposit = Math.max(0, safeNumber(i.deposit));
    var monthly = Math.max(0, safeNumber(i.monthly));
    var senior = Math.max(0, safeNumber(i.senior));
    var metro = i.metro !== false;

    var price;
    var priceBasis;
    var usesOfficial = true;
    if (type === "apartment" && market > 0) {
      price = market;
      priceBasis = "KB시세 등 시세";
      usesOfficial = false;
    } else {
      price = official * LEGAL_CONFIG.hug.publicPriceRatio;
      priceBasis = "공시가격 × 140%";
    }

    var conversionRate = i.conversionRate === "2027" ? LEGAL_CONFIG.hug.nextMonthlyConversionRate : LEGAL_CONFIG.hug.monthlyConversionRate;
    var convDeposit = deposit;
    if (monthly > 0) {
      convDeposit = deposit + (monthly * 12) / (conversionRate / 100);
    }
    // 월세 환산액은 지역별 보증금 한도 확인용이다. 담보 한도는 계약서상 보증금 기준.
    var total = deposit + senior;
    var ready = price > 0 && deposit > 0;
    var coverLimit = price * LEGAL_CONFIG.hug.coverRatio;
    var maxDeposit = Math.max(0, coverLimit - senior);
    var ratio = price > 0 ? (total / price) * 100 : 0;
    var seniorRatio = price > 0 ? (senior / price) * 100 : 0;
    var depositCap = metro ? LEGAL_CONFIG.hug.depositCapMetro : LEGAL_CONFIG.hug.depositCapOther;

    var checks = [
      {
        id: "cap",
        label: "보증금 한도",
        ok: convDeposit <= depositCap,
        value: convDeposit,
        limit: depositCap,
        detail: (metro ? "수도권" : "그 외 지역") + " " + wonShort(depositCap) + " 이하"
      },
      {
        id: "ratio",
        label: "전세가율 90%",
        ok: total <= coverLimit + 1e-6,
        value: total,
        limit: coverLimit,
        detail: "보증금 + 선순위채권 ≤ 주택가격의 90%"
      },
      {
        id: "senior",
        label: "선순위채권 60%",
        ok: seniorRatio <= LEGAL_CONFIG.hug.seniorLimitRatio * 100 + 1e-9,
        value: senior,
        limit: price * LEGAL_CONFIG.hug.seniorLimitRatio,
        detail: "근저당 채권최고액 등 ≤ 주택가격의 60%"
      }
    ];

    if (usesOfficial && official > 0) {
      checks.push({
        id: "official",
        label: "공시가격 126%",
        ok: total <= official * LEGAL_CONFIG.hug.publicPriceRatio * LEGAL_CONFIG.hug.coverRatio + 1e-6,
        value: total,
        limit: official * LEGAL_CONFIG.hug.publicPriceRatio * LEGAL_CONFIG.hug.coverRatio,
        detail: "공시가격 × 140% × 90% = 공시가격 × 126%"
      });
    }

    var failed = checks.filter(function (c) { return !c.ok; });
    var pass = ready && failed.length === 0;

    return {
      type: type,
      price: price,
      priceBasis: priceBasis,
      official: official,
      market: market,
      deposit: deposit,
      monthly: monthly,
      convDeposit: convDeposit,
      conversionRate: conversionRate,
      senior: senior,
      total: total,
      coverLimit: coverLimit,
      maxDeposit: maxDeposit,
      ratio: ratio,
      seniorRatio: seniorRatio,
      depositCap: depositCap,
      checks: checks,
      failed: failed,
      pass: pass,
      ready: ready,
      usesOfficial: usesOfficial,
      // 90% 기준 대비 위치를 게이지로 표현 (0~120%)
      gauge: price > 0 ? clamp((total / coverLimit) * 100, 0, 130) : 0
    };
  }

  /* ---------- 소액임차인 최우선변제 ---------- */

  function smallTenant(regionId, deposit) {
    var list = {
      seoul: { limit: 165000000, protect: 55000000, label: "서울특별시" },
      metro: { limit: 145000000, protect: 48000000, label: "과밀억제권역(서울 제외)·세종·용인·화성·김포" },
      city: { limit: 85000000, protect: 28000000, label: "광역시·안산·광주·파주·이천·평택" },
      other: { limit: 75000000, protect: 25000000, label: "그 밖의 지역" }
    };
    var r = list[regionId] || list.seoul;
    var d = Math.max(0, safeNumber(deposit));
    var eligible = d > 0 && d <= r.limit;
    return {
      region: r.label,
      deposit: d,
      limit: r.limit,
      protect: eligible ? Math.min(r.protect, d) : 0,
      eligible: eligible,
      gap: Math.max(0, d - r.limit)
    };
  }

  /* ---------- 포맷 ---------- */

  function wonShort(n) {
    var v = Math.round(Math.abs(n));
    if (v >= 100000000) {
      var eok = Math.floor(v / 100000000);
      var man = Math.round((v % 100000000) / 10000);
      return eok + "억" + (man > 0 ? " " + man.toLocaleString("ko-KR") + "만" : "") + " 원";
    }
    if (v >= 10000) {
      var m2 = Math.floor(v / 10000);
      var w2 = v % 10000;
      return m2.toLocaleString("ko-KR") + "만" + (w2 > 0 ? " " + w2.toLocaleString("ko-KR") + "원" : " 원");
    }
    return v.toLocaleString("ko-KR") + "원";
  }

  function won(n) {
    return Math.round(n).toLocaleString("ko-KR") + "원";
  }

  /* ---------- HUG 전세보증보험료 추정 ---------- */
  function hugPremium(deposit, annualRatePct) {
    var d = Math.max(0, safeNumber(deposit));
    var rate = clamp(safeNumber(annualRatePct), 0, 5);
    var annual = d * rate / 100;
    return {
      deposit: d, rate: rate, annual: annual, monthly: annual / 12,
      twoYear: annual * 2,
      loanLimit: d * LEGAL_CONFIG.hugPremiumRates.loanCoverRatio,
      rates: LEGAL_CONFIG.hugPremiumRates
    };
  }

  var api = {
    LEGAL_CONFIG: LEGAL_CONFIG,
    hugPremium: hugPremium,
    convertedDeposit: convertedDeposit,
    brokerage: brokerage,
    compare: compare,
    stressTest: stressTest,
    sensitivity: sensitivity,
    conversion: conversion,
    hug: hug,
    smallTenant: smallTenant,
    won: won,
    wonShort: wonShort,
    safeNumber: safeNumber,
    clamp: clamp
  };

  root.JC_CALC = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
