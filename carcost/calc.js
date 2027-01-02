/* ==========================================================================
   카체크 — calc.js
   대한민국 2026년 12월 기준 자동차 취득세·자동차세·유류비·할부·TCO 계산.
   모든 세율·감면은 아래 출처에서 확인한 값이며, 계산은 참고용입니다.
   - 지방세법 제12조(취득세율), 시행령 제18조(과세표준에서 부가가치세 제외)
   - 지방세특례제한법 제67조(경차 4%·75만원 한도, 2027.12.31까지)
   - 지방세특례제한법 제66조④(전기차 140만원 한도, 2026.12.31까지)
   - 지방세법 제127조·제151조(자동차세 cc당 80·140·200원, 차령 5%씩 최대 50%, 교육세 30%)
   - 지방세법 제127조①3호(전기·수소 승용 정액 10만원 + 교육세 3만원)
   ========================================================================== */
(function (global) {
  "use strict";

  var RATES = {
    baseYear: 2026,
    checkedAt: "2026-12-06",
    acqGeneral: 0.07,
    acqCompact: 0.04,
    compactCap: 750000,
    compactUntil: "2027-12-31",
    evCap: 1400000,
    evUntil: "2026-12-31",
    eduTax: 0.30,
    evTaxBase: 100000,
    taxBrackets: [
      { max: 1000, per: 80 },
      { max: 1600, per: 140 },
      { max: Infinity, per: 200 }
    ]
  };

  /* 비교용 잔존가치 가정. 실제 시세 또는 세무용 잔가율이 아닙니다. */
  var RESID = [
    1.000, 0.830, 0.760, 0.680, 0.610, 0.550, 0.495, 0.445, 0.400, 0.360,
    0.325, 0.293, 0.264, 0.238, 0.214, 0.193, 0.174, 0.157, 0.141, 0.127, 0.114
  ];

  function round10(n) {
    return Math.round((n + Number.EPSILON) / 10) * 10;
  }

  /* 지방세는 10원 미만을 절사합니다(지방세기본법 제59조). */
  function floor10(n) {
    return Math.floor((n + 1e-6) / 10) * 10;
  }

  function won(n) {
    if (!isFinite(n)) return 0;
    return Math.max(0, Math.round(n));
  }

  function residualRate(age) {
    var t = Math.max(0, Math.min(Number(age) || 0, RESID.length - 1));
    var i = Math.floor(t);
    var f = t - i;
    var a = RESID[i];
    var b = RESID[Math.min(i + 1, RESID.length - 1)];
    return a + (b - a) * f;
  }

  /* 취득세: 과세표준 × 세율 − 감면.
     신차 가격은 부가세 포함 판매가이므로 1.1로 나눈 공급가액이 과세표준.
     개인 간 중고차 거래는 부가세가 없어 입력가를 그대로 쓰되,
     법령상 실거래가와 시가표준액 중 큰 금액이 기준임을 화면에 안내. */
  function acquisition(car) {
    var price = won((Number(car.price) || 0) * 10000);
    var taxable = car.vat ? price / 1.1 : price;
    var rate = car.cls === "compact" ? RATES.acqCompact : RATES.acqGeneral;
    var gross = floor10(taxable * rate);
    var reduction = 0;
    var reason = "";
    var until = "";

    if (car.cls === "compact") {
      var compactRed = Math.min(gross, RATES.compactCap);
      if (compactRed > reduction) {
        reduction = compactRed;
        reason = "경차 취득세 감면 (75만원 한도)";
        until = RATES.compactUntil;
      }
    }
    /* 전기차 취득세 140만원 감면은 2026-12-31 취득분까지.
       2027년 등록(regYear 2027)은 감면 종료를 반영해 감면 0원으로 계산한다. */
    if (car.fuel === "ev" && Number(car.regYear) === 2026) {
      var evRed = Math.min(gross, RATES.evCap);
      if (evRed > reduction) {
        reduction = evRed;
        reason = "전기차 취득세 감면 (140만원 한도)";
        until = RATES.evUntil;
      }
    }

    var payable = Math.max(0, gross - reduction);
    return {
      price: price,
      taxable: won(taxable),
      rate: rate,
      gross: gross,
      reduction: reduction,
      payable: payable,
      reason: reason,
      until: until
    };
  }

  /* 자동차세(소유분) 연간. 전기차는 배기량과 무관하게 10만원 정액 + 교육세 30%. */
  function annualTax(car) {
    if (car.fuel === "ev") {
      return {
        flat: true,
        per: 0,
        base: RATES.evTaxBase,
        discount: 0,
        discounted: RATES.evTaxBase,
        edu: floor10(RATES.evTaxBase * RATES.eduTax),
        total: RATES.evTaxBase + floor10(RATES.evTaxBase * RATES.eduTax)
      };
    }
    var cc = Math.max(0, Math.min(Number(car.cc) || 0, 9999));
    var per = RATES.taxBrackets[RATES.taxBrackets.length - 1].per;
    for (var i = 0; i < RATES.taxBrackets.length; i++) {
      if (cc <= RATES.taxBrackets[i].max) { per = RATES.taxBrackets[i].per; break; }
    }
    var base = cc * per;
    var age = Math.min(12, Math.max(0, Number(car.age) || 0));
    var discount = age >= 3 ? Math.min(0.5, 0.05 * (age - 2)) : 0;
    var discounted = floor10(base * (1 - discount));
    var edu = floor10(discounted * RATES.eduTax);
    return {
      flat: false,
      per: per,
      base: base,
      discount: discount,
      discounted: discounted,
      edu: edu,
      total: discounted + edu
    };
  }

  function fuelAnnual(car) {
    var eff = Number(car.eff) || 0;
    var km = Math.max(0, Number(car.km) || 0);
    var fp = Math.max(0, Number(car.fp) || 0);
    if (eff <= 0) return 0;
    return won(km / eff * fp);
  }

  /* 원리금균등 상환. 선수금은 차량가를 넘지 않게 자른다. */
  function loan(car) {
    var price = won((Number(car.price) || 0) * 10000);
    var down = Math.min(price, won((Number(car.down) || 0) * 10000));
    var principal = Math.max(0, price - down);
    var months = Math.min(120, Math.max(1, Math.round(Number(car.months) || 60)));
    var rate = Math.max(0, Number(car.rate) || 0);
    if (!car.loan || principal <= 0) {
      return { on: false, down: down, principal: 0, months: 0, rate: rate, monthly: 0, total: 0, totalInterest: 0 };
    }
    var r = rate / 100 / 12;
    var exactPayment = r === 0 ? principal / months : principal * r / (-Math.expm1(-months * Math.log1p(r)));
    var monthly = won(exactPayment);
    var schedule = [], balance = principal, total = 0, totalInterest = 0;
    for (var m = 0; m < months; m++) {
      var interest = won(balance * r);
      var payment = m === months - 1 ? balance + interest : Math.min(balance + interest, Math.max(interest, monthly));
      balance -= payment - interest;
      total += payment; totalInterest += interest;
      schedule.push({ payment: payment, interest: interest, balance: balance });
    }
    return {
      on: true,
      down: down,
      principal: principal,
      months: months,
      rate: rate,
      monthly: monthly,
      total: total,
      totalInterest: totalInterest,
      schedule: schedule
    };
  }

  function resaleValue(car, years) {
    var price = won((Number(car.price) || 0) * 10000);
    /* 예상 판매가 직접 입력(만원, 5년 뒤 기준)이 있으면 그 값을 씁니다. */
    var manual = Math.max(0, Number(car.sellPrice) || 0) * 10000;
    if (manual > 0) {
      if (years === 5 || years > 5) return won(manual);
      return won(Math.max(0, price - (price - manual) * (years / 5)));
    }
    var adj = Math.max(30, Math.min(150, Number(car.resadj) || 100)) / 100;
    var startRate = residualRate(car.age);
    var endRate = residualRate((Number(car.age) || 0) + years);
    return won(price * (endRate / startRate) * adj);
  }

  function compute(car, years) {
    years = years || 5;
    var price = won((Number(car.price) || 0) * 10000);
    var acq = acquisition(car);
    var fee = won((Number(car.fee) || 0) * 10000);
    var taxNow = annualTax(car);
    // Full-year estimate using each ownership year separately, not endpoint average.
    var taxTotal = 0;
    for (var y = 0; y < years; y++) {
      taxTotal += annualTax(Object.assign({}, car, { age: Math.max(0, Number(car.age)||0) + y })).total;
    }
    var taxAvg = taxTotal / years;
    var fuel = fuelAnnual(car);
    var ins = won((Number(car.ins) || 0) * 10000);
    var maint = won((Number(car.maint) || 0) * 10000);
    var park = won((Number(car.park) || 0) * 10000) * 12;
    var runYear = fuel + ins + maint + park + taxAvg;
    var L = loan(car);
    var months = years * 12;
    var periodSchedule = L.on ? L.schedule.slice(0, months) : [];
    var interestPeriod = periodSchedule.reduce(function(sum,row){return sum + row.interest;},0);
    var paymentPeriod = periodSchedule.reduce(function(sum,row){return sum + row.payment;},0);
    var remainingLoan = periodSchedule.length ? periodSchedule[periodSchedule.length-1].balance : 0;
    var resale = resaleValue(car, years);
    var acqTotal = acq.payable + fee;
    var tco = price + acqTotal + runYear * years + interestPeriod - resale;
    var depreciation = Math.max(0, price - resale);
    var monthlyRun = runYear / 12 + interestPeriod / months;
    var monthlyCash = runYear / 12 + paymentPeriod / months;
    var monthlyTotal = (tco / months);

    return {
      car: car,
      years: years,
      months: months,
      price: price,
      acq: acq,
      fee: fee,
      acqTotal: acqTotal,
      purchaseCost: price + acqTotal,
      taxNow: taxNow,
      taxAvg: taxAvg,
      fuelYear: fuel,
      fuelMonth: fuel / 12,
      insYear: ins,
      insMonth: ins / 12,
      maintYear: maint,
      maintMonth: maint / 12,
      parkYear: park,
      parkMonth: park / 12,
      taxMonth: taxAvg / 12,
      runYear: runYear,
      monthlyRun: monthlyRun,
      monthlyCash: monthlyCash,
      loan: L,
      monthlyInterest: interestPeriod / months,
      paymentPeriod: paymentPeriod, remainingLoan: remainingLoan, taxTotal: taxTotal,
      interestPeriod: interestPeriod,
      resale: resale,
      resaleManual: (Number(car.sellPrice) || 0) > 0,
      resaleRate: price ? resale / price : 0,
      depreciation: depreciation,
      tco: tco,
      monthlyTotal: monthlyTotal,
      perKm: runYear / Math.max(1, Number(car.km) || 1)
    };
  }

  function compare(a, b) {
    var A = { y3: compute(a, 3), y5: compute(a, 5) };
    var B = { y3: compute(b, 3), y5: compute(b, 5) };
    return { a: A, b: B, diff5: B.y5.tco - A.y5.tco, diff3: B.y3.tco - A.y3.tco };
  }

  global.CarCalc = {
    RATES: RATES,
    RESID: RESID,
    residualRate: residualRate,
    acquisition: acquisition,
    annualTax: annualTax,
    fuelAnnual: fuelAnnual,
    loan: loan,
    resaleValue: resaleValue,
    compute: compute,
    compare: compare,
    round10: round10,
    floor10: floor10
  };
})(window);
