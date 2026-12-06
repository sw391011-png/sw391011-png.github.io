'use strict';
/*
 * 실업급여(구직급여) 계산 로직 — DOM과 분리된 순수 함수.
 * 근거: 고용보험법 제45·46·50조, 같은 법 시행령 제68조(급여기초임금일액 상한), 별표 1(소정급여일수)
 *   2026.1.1. 이후 이직자 : 하한 시급 10,320원×80% = 8,256원, 8시간 66,048원 / 상한 68,100원 (기초일액 113,500원)
 *   2025.12.31. 이전 이직자: 하한 시급 10,030원×80% = 8,024원, 8시간 64,192원 / 상한 66,000원 (기초일액 110,000원)
 */
((root) => {
  const RULES = Object.freeze({
    2026: Object.freeze({ key: 2026, label: '2026년', minWage: 10320, floorHour: 8256, floor8: 66048, cap: 68100, baseCap: 113500, minWageYear: '2026' }),
    2025: Object.freeze({ key: 2025, label: '2025년', minWage: 10030, floorHour: 8024, floor8: 64192, cap: 66000, baseCap: 110000, minWageYear: '2025' })
  });

  // 고용보험법 별표 1 — [50세 미만, 50세 이상 또는 법령상 장애인]
  const TABLE = Object.freeze([[120, 150, 180, 210, 240], [120, 180, 210, 240, 270]].map(Object.freeze));
  const BAND_LABELS = Object.freeze(['1년 미만', '1년 이상 ~ 3년 미만', '3년 이상 ~ 5년 미만', '5년 이상 ~ 10년 미만', '10년 이상']);
  const MODES = Object.freeze(['wage', 'base', 'known']);
  const MAX_MONEY = 100000000;

  function fail(field, message) { throw Object.assign(new Error(message), { field }); }
  const isInt = (v) => Number.isInteger(v);
  const round = (v) => Math.floor((v * 3 + 2) / 5); // 기초일액 × 60% 원 단위 반올림

  function rulesFor(year) {
    const key = String(year);
    const rules = RULES[key];
    if (!rules) fail('year', '이직 연도는 2025년 또는 2026년만 계산할 수 있어요. 그 밖의 해는 고용24 모의계산을 이용해 주세요.');
    return rules;
  }

  function daysFor({ age, disabled, band }) {
    if (!isInt(age) || age < 0 || age > 120) fail('age', '이직일 기준 만 나이를 0~120세 사이 정수로 입력해 주세요.');
    if (typeof disabled !== 'boolean') fail('group', '법령상 장애인 해당 여부를 골라 주세요.');
    if (!isInt(band) || band < 0 || band > 4) fail('band', '확인한 고용보험 피보험기간 구간을 골라 주세요.');
    const senior = age >= 50 || disabled;
    return { days: TABLE[senior ? 1 : 0][band], senior, bandLabel: BAND_LABELS[band] };
  }

  function hoursFor(hours) {
    if (!isInt(hours) || hours < 1 || hours > 8) fail('hours', '1일 소정근로시간을 1~8시간 사이에서 골라 주세요.');
    return hours;
  }

  // 기초일액과 소정근로시간으로 1일 구직급여액을 구한다(하한·상한 적용).
  function dailyFromBase(rules, base, hours) {
    hoursFor(hours);
    const cappedBase = Math.min(rules.baseCap, Math.floor(base));
    const floor = rules.floorHour * hours;
    const ratio = round(cappedBase);
    let daily, reason, reasonKey;
    if (ratio <= floor) { daily = floor; reason = `${rules.label} 하한액 적용 (${floor.toLocaleString('ko-KR')}원)`; reasonKey = 'floor'; }
    else if (ratio >= rules.cap) { daily = rules.cap; reason = `${rules.label} 상한액 적용 (${rules.cap.toLocaleString('ko-KR')}원)`; reasonKey = 'cap'; }
    else { daily = ratio; reason = '급여기초임금일액의 60%'; reasonKey = 'ratio'; }
    return { daily, floor, cap: rules.cap, base: cappedBase, baseCapped: base > rules.baseCap, reason, reasonKey };
  }

  // 회차별 입금 예상: 1차 8일분, 2차 이후 28일분(실업인정 주기)
  function roundsFor(days, daily) {
    const rounds = [];
    let remaining = days, index = 1, cumulative = 0;
    while (remaining > 0) {
      const span = index === 1 ? Math.min(8, remaining) : Math.min(28, remaining);
      const amount = span * daily;
      cumulative += amount;
      rounds.push({ index, days: span, amount, cumulative });
      remaining -= span;
      index += 1;
    }
    return rounds;
  }

  function calculate({ year, age, disabled, band, mode, wage, periodDays, base, known, hours }) {
    const rules = rulesFor(year);
    const profile = daysFor({ age, disabled, band });
    if (!MODES.includes(mode)) fail('mode', '계산 방법을 골라 주세요.');
    const h = hoursFor(hours === undefined || hours === null || hours === '' ? 8 : hours);

    let daily, detail, warning = '', baseAmount = null, estimate = null;
    if (mode === 'wage') {
      if (!isInt(wage) || wage <= 0 || wage > MAX_MONEY) fail('wage', '월평균 세전 급여를 원 단위 양의 정수로 입력해 주세요.');
      const pd = periodDays === undefined || periodDays === null || periodDays === '' ? 91 : periodDays;
      if (!isInt(pd) || pd < 84 || pd > 92) fail('period', '3개월 일수는 84~92일 사이로 입력해 주세요. 보통 89~92일이에요.');
      baseAmount = Math.max(1, Math.round((wage * 3) / pd));
      estimate = { wage, periodDays: pd, total3m: wage * 3 };
      const r = dailyFromBase(rules, baseAmount, h);
      daily = r.daily; detail = r;
    } else if (mode === 'base') {
      if (!isInt(base) || base <= 0 || base > MAX_MONEY) fail('baseAmount', '급여기초임금일액을 원 단위 양의 정수로 입력해 주세요.');
      baseAmount = base;
      const r = dailyFromBase(rules, base, h);
      daily = r.daily; detail = r;
    } else {
      if (!isInt(known) || known <= 0 || known > MAX_MONEY) fail('knownAmount', '확인한 1일 금액을 원 단위 양의 정수로 입력해 주세요.');
      if (known > rules.cap) fail('knownAmount', `${rules.label} 구직급여 1일 상한은 ${rules.cap.toLocaleString('ko-KR')}원이에요. 금액과 이직 연도를 확인해 주세요.`);
      daily = known;
      detail = { floor: rules.floorHour * h, cap: rules.cap, base: null, baseCapped: false, reason: '확인한 일액을 그대로 적용', reasonKey: 'known' };
      if (known < detail.floor) warning = `1일 ${h}시간 기준 하한액 ${detail.floor.toLocaleString('ko-KR')}원보다 낮아요. 소정근로시간과 이직 연도를 확인해 주세요.`;
    }

    const total = daily * profile.days;
    const monthly = daily * 30;
    return {
      year: rules.key,
      yearLabel: rules.label,
      rules,
      hours: h,
      days: profile.days,
      senior: profile.senior,
      band: band,
      bandLabel: profile.bandLabel,
      mode,
      daily,
      baseAmount,
      total,
      monthly,
      floor: detail.floor,
      cap: detail.cap,
      reason: detail.reason,
      reasonKey: detail.reasonKey,
      baseCapped: detail.baseCapped,
      estimate,
      rounds: roundsFor(profile.days, daily),
      early: { keepDays: Math.floor(profile.days / 2), amount: daily * Math.floor(profile.days / 2) },
      warning
    };
  }

  const api = { calculate, dailyFromBase, daysFor, roundsFor, RULES, TABLE, BAND_LABELS, MODES };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Benefit = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
