'use strict';
/*
 * 실업급여(구직급여) 계산 로직 — DOM과 분리된 순수 함수.
 * 근거: 고용보험법 제14조(자격 상실), 제40·44·45·46·50조, 같은 법 시행령 제68조(급여기초임금일액 상한),
 *       같은 법 별표 1(소정급여일수), 2027년 적용 최저임금 고시(고용노동부고시 제2026-60호, 2026.8.5.)
 *
 *   이직일 = 피보험자격을 잃은 날의 전날, 곧 마지막 근무일 (고용보험법 제14조 제1항 제3호: 이직한 날의 다음 날 상실)
 *   2027.1.1. 이후 이직자 : 하한 시급 10,700원×80% = 8,560원, 8시간 68,480원 / 상한은 미확정
 *       - 시나리오 A(현행 시행령 유지) : 상한 68,100원 (기초일액 상한 113,500원) → 8시간 근로자는 하한이 더 높아 하한 적용
 *       - 시나리오 B(시행령 개정안, 2026.9.22. 입법예고·공포 전) : 기초일액 상한 117,614원, 상한 70,568원
 *   2026.1.1.~12.31. 이직자 : 하한 시급 10,320원×80% = 8,256원, 8시간 66,048원 / 상한 68,100원 (기초일액 113,500원)
 *   2025.12.31. 이전 이직자    : 하한 시급 10,030원×80% = 8,024원, 8시간 64,192원 / 상한 66,000원 (기초일액 110,000원)
 */
((root) => {
  const RULES = Object.freeze({
    2027: Object.freeze({
      key: 2027, label: '2027년', minWage: 10700, floorHour: 8560, floor8: 68480,
      scenarios: Object.freeze({
        current: Object.freeze({ key: 'current', cap: 68100, baseCap: 113500, label: '현행 상한 68,100원', short: '현행 상한' }),
        revised: Object.freeze({ key: 'revised', cap: 70568, baseCap: 117614, label: '개정안 상한 70,568원', short: '개정안' })
      })
    }),
    2026: Object.freeze({ key: 2026, label: '2026년', minWage: 10320, floorHour: 8256, floor8: 66048, cap: 68100, baseCap: 113500 }),
    2025: Object.freeze({ key: 2025, label: '2025년', minWage: 10030, floorHour: 8024, floor8: 64192, cap: 66000, baseCap: 110000 })
  });

  // 고용보험법 별표 1 — [50세 미만, 50세 이상 또는 법령상 장애인]
  const TABLE = Object.freeze([[120, 150, 180, 210, 240], [120, 180, 210, 240, 270]].map(Object.freeze));
  const BAND_LABELS = Object.freeze(['1년 미만', '1년 이상 ~ 3년 미만', '3년 이상 ~ 5년 미만', '5년 이상 ~ 10년 미만', '10년 이상']);
  const MODES = Object.freeze(['wage', 'base', 'known']);
  const MAX_MONEY = 100000000;

  function fail(field, message) { throw Object.assign(new Error(message), { field }); }
  const isInt = (v) => Number.isInteger(v);
  const round = (v) => Math.floor((v * 3 + 2) / 5); // 기초일액 × 60% 원 단위 반올림

  // 연도와 (2027년 한정) 상한 시나리오를 합쳐 실제 적용 규칙을 돌려준다.
  function rulesFor(year, capMode) {
    const rules = RULES[String(year)];
    if (!rules) fail('year', '이직 연도는 2025년·2026년·2027년만 계산할 수 있어요. 그 밖의 해는 고용24 모의계산을 이용해 주세요.');
    if (!rules.scenarios) return Object.assign({}, rules, { capMode: null, capLabel: '', capPending: false });
    const scenario = rules.scenarios[capMode === 'revised' ? 'revised' : 'current'];
    return Object.assign({}, rules, {
      cap: scenario.cap, baseCap: scenario.baseCap,
      capMode: scenario.key, capLabel: scenario.label, capPending: true
    });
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

  // 기초일액과 소정근로시간으로 1일 구직급여액을 구한다(상한 적용 → 하한 보정).
  function dailyFromBase(rules, base, hours) {
    hoursFor(hours);
    const cappedBase = Math.min(rules.baseCap, Math.floor(base));
    const floor = rules.floorHour * hours;
    const ratio = round(cappedBase);
    let daily, reason, reasonKey;
    if (ratio <= floor) {
      daily = floor;
      reasonKey = floor > rules.cap ? 'floorOverCap' : 'floor';
      reason = floor > rules.cap
        ? `${rules.label} 하한액 적용 (${floor.toLocaleString('ko-KR')}원) — 하한이 상한 ${rules.cap.toLocaleString('ko-KR')}원보다 높아요`
        : `${rules.label} 하한액 적용 (${floor.toLocaleString('ko-KR')}원)`;
    } else if (ratio >= rules.cap) {
      daily = rules.cap;
      reason = `${rules.label} 상한액 적용 (${rules.cap.toLocaleString('ko-KR')}원)`;
      reasonKey = 'cap';
    } else {
      daily = ratio;
      reason = '급여기초임금일액의 60%';
      reasonKey = 'ratio';
    }
    return { daily, floor, cap: rules.cap, base: cappedBase, baseCapped: base > rules.baseCap, reason, reasonKey, ratio, floorOverCap: floor > rules.cap };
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

  // 주 6일 지급(국회 심사 중)이 시행되면 회차별 지급일수는 6/7로 줄고 기간은 길어진다.
  function rounds6For(days, daily) {
    const rounds = [];
    let remaining = days, index = 1, cumulative = 0;
    while (remaining > 0) {
      const span = index === 1 ? Math.min(7, remaining) : Math.min(24, remaining);
      const amount = span * daily;
      cumulative += amount;
      rounds.push({ index, days: span, amount, cumulative });
      remaining -= span;
      index += 1;
    }
    return rounds;
  }

  function calculate({ year, capMode, age, disabled, band, mode, wage, periodDays, base, known, hours }) {
    const rules = rulesFor(year, capMode);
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
      const floor = rules.floorHour * h;
      const maxKnown = Math.max(rules.cap, floor);
      if (known > maxKnown) fail('knownAmount', `${rules.label} · 1일 ${h}시간 기준 입력 가능한 최대 금액은 ${maxKnown.toLocaleString('ko-KR')}원이에요. 금액과 선택한 조건을 확인해 주세요.`);
      daily = known;
      detail = { floor, cap: rules.cap, base: null, baseCapped: false, reason: '확인한 일액을 그대로 적용', reasonKey: 'known', floorOverCap: false };
      if (known < detail.floor) warning = `1일 ${h}시간 기준 하한액 ${detail.floor.toLocaleString('ko-KR')}원보다 낮아요. 소정근로시간과 이직 연도를 확인해 주세요.`;
    }

    const total = daily * profile.days;
    const monthly = daily * 30;
    return {
      year: rules.key,
      yearLabel: rules.label,
      rules,
      capMode: rules.capMode,
      capLabel: rules.capLabel,
      capPending: rules.capPending,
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
      monthly6: rules.scenarios ? Math.floor(daily * 6 * 30 / 7) : monthly,
      floor: detail.floor,
      cap: detail.cap,
      reason: detail.reason,
      reasonKey: detail.reasonKey,
      floorOverCap: detail.floorOverCap,
      baseCapped: detail.baseCapped,
      estimate,
      rounds: roundsFor(profile.days, daily),
      rounds6: rounds6For(profile.days, daily),
      early: { keepDays: Math.floor(profile.days / 2), amount: daily * Math.floor(profile.days / 2) },
      months: Math.round((profile.days / 30) * 10) / 10,
      periodDays6: Math.ceil(profile.days * 7 / 6),
      warning
    };
  }

  /* ── 12월 퇴사 vs 1월 퇴사 비교 ─────────────────────────────
   * 같은 기초일액이라도 이직일이 12월 31일이면 그 해 기준, 1월 1일이면 다음 해 기준이 적용된다.
   * 2027년 이직은 상한이 미확정이므로 현행·개정안 두 시나리오를 함께 보여준다. */
  function compareLeave({ base, wage, periodDays, hours, days, age, disabled, band }) {
    const h = hoursFor(hours === undefined || hours === null || hours === '' ? 8 : hours);
    let baseAmount = base;
    if ((baseAmount === undefined || baseAmount === null) && isInt(wage) && wage > 0) {
      const pd = periodDays || 91;
      baseAmount = Math.max(1, Math.round((wage * 3) / pd));
    }
    if (!isInt(baseAmount) || baseAmount <= 0) fail('baseAmount', '비교하려면 급여기초임금일액이 필요해요.');
    const count = isInt(days) && days > 0 ? days : daysFor({ age: isInt(age) ? age : 35, disabled: disabled === true, band: isInt(band) ? band : 1 }).days;
    const dec = dailyFromBase(rulesFor(2026), baseAmount, h);
    const janCurrent = dailyFromBase(rulesFor(2027, 'current'), baseAmount, h);
    const janRevised = dailyFromBase(rulesFor(2027, 'revised'), baseAmount, h);
    return {
      base: baseAmount,
      hours: h,
      days: count,
      december: { key: 'dec', label: '2026년 12월 31일 퇴사', year: 2026, daily: dec.daily, reasonKey: dec.reasonKey, cap: dec.cap, floor: dec.floor, total: dec.daily * count },
      january: { key: 'jan', label: '2027년 1월 1일 퇴사', year: 2027, daily: janCurrent.daily, reasonKey: janCurrent.reasonKey, cap: janCurrent.cap, floor: janCurrent.floor, total: janCurrent.daily * count },
      januaryRevised: { key: 'janR', label: '2027년 1월 1일 퇴사 (개정안)', year: 2027, daily: janRevised.daily, reasonKey: janRevised.reasonKey, cap: janRevised.cap, floor: janRevised.floor, total: janRevised.daily * count }
    };
  }

  /* ── 신청 타임라인 ─────────────────────────────────────────
   * 마지막 근무일(이직일)을 넣으면 상실일·구직등록·수급자격 신청·1차 실업인정 예상일을 계산한다.
   * 근거: 고용보험법 제14조(이직한 날의 다음 날 상실), 이직확인서 발급·제출(요청받은 날부터 10일 이내),
   *       실업 신고 후 7일 대기기간, 4주 단위 실업인정. 실제 인정일은 관할 고용센터가 지정한다. */
  function parseDay(text) {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(text || ''));
    if (!m) return null;
    const date = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])));
    if (date.getUTCFullYear() !== Number(m[1]) || date.getUTCMonth() !== Number(m[2]) - 1 || date.getUTCDate() !== Number(m[3])) return null;
    return date;
  }
  const addDays = (date, n) => new Date(date.getTime() + n * 86400000);
  const WEEKDAY = ['일', '월', '화', '수', '목', '금', '토'];
  const formatDay = (date) => `${date.getUTCFullYear()}년 ${date.getUTCMonth() + 1}월 ${date.getUTCDate()}일 (${WEEKDAY[date.getUTCDay()]})`;
  const isoDay = (date) => `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, '0')}-${String(date.getUTCDate()).padStart(2, '0')}`;

  function timeline(text, options = {}) {
    const day = parseDay(text);
    if (!day) return null;
    const reportOffset = isInt(options.reportOffset) ? options.reportOffset : 3; // 실업 신고를 이직일 +3일에 한다고 가정
    const report = addDays(day, reportOffset);
    const apply = addDays(report, 1);
    const waitEnd = addDays(report, 7);
    const firstCheck = addDays(apply, 14);
    const rows = [
      { key: 'leave', label: '이직일 (마지막 근무일)', date: formatDay(day), iso: isoDay(day), note: '상·하한액과 소정급여일수를 가르는 기준일이에요. 이 날짜의 연도 기준이 적용돼요.' },
      { key: 'lost', label: '피보험자격 상실일', date: formatDay(addDays(day, 1)), iso: isoDay(addDays(day, 1)), note: '이직한 날의 다음 날에 자격을 잃어요(고용보험법 제14조). 회사가 신고하는 상실일이에요.' },
      { key: 'confirm', label: '회사 이직확인서 제출 마감', date: '요청받은 날부터 10일 이내', iso: null, note: '퇴직자가 발급을 요청하거나 고용센터가 제출을 요청한 날을 기준으로 해요. 마지막 근무일만으로는 마감일을 계산할 수 없어요.' },
      { key: 'register', label: '워크넷 구직등록·실업 신고', date: `${formatDay(report)} 전후`, iso: isoDay(report), note: '고용24에서 구직등록을 하고 실업을 신고해요. 이 신고일부터 대기기간 7일이 시작돼요.' },
      { key: 'apply', label: '수급자격 인정 신청', date: `${formatDay(apply)} 전후`, iso: isoDay(apply), note: '실업 신고 뒤 관할 고용센터(또는 고용24)에 수급자격 인정을 신청해요. 이직 후 12개월이 지나면 신청할 수 없어요.' },
      { key: 'first', label: '1차 실업인정일 (예상)', date: `${formatDay(firstCheck)} 전후`, iso: isoDay(firstCheck), note: '대기기간 7일이 지난 뒤 첫 실업인정일이 지정돼요. 보통 신청 후 1~2주이고, 실제 날짜는 고용센터가 정해요.' },
      { key: 'pay', label: '1차 입금 (예상)', date: `${formatDay(addDays(firstCheck, 3))} 전후`, iso: isoDay(addDays(firstCheck, 3)), note: '1차는 인정대상 15일에서 대기기간 7일을 뺀 8일분이 지급돼요(회차표와 같아요).' }
    ];
    return {
      leave: isoDay(day),
      waitEnd: formatDay(waitEnd),
      rows: rows.sort((a, b) => (a.iso < b.iso ? -1 : a.iso > b.iso ? 1 : 0))
    };
  }

  /* ── 수급자격 간이 체크(5문항) ───────────────────────────── */
  const QUESTIONS = Object.freeze([
    Object.freeze({
      id: 'insured', title: '이직 전 18개월 동안 고용보험 피보험단위기간이 180일 이상인가요?',
      help: '임금을 받은 날(유급휴일 포함)을 합쳐 180일이에요. 달력 6개월과 같지 않아요.',
      options: [['yes', '예'], ['no', '아니요'], ['unknown', '모르겠어요']]
    }),
    Object.freeze({
      id: 'involuntary', title: '퇴사 사유가 권고사직·계약만료·정년·폐업처럼 회사 쪽 사정인가요?',
      help: '해고·권고사직·계약기간 만료·정년·사업장 이전·폐업은 대표적인 비자발적 사유예요.',
      options: [['yes', '예'], ['no', '아니요'], ['unknown', '모르겠어요']]
    }),
    Object.freeze({
      id: 'justCause', title: '내가 그만뒀다면 임금체불·통근 곤란·질병·간병 같은 정당한 사유가 있었나요?',
      help: '임금체불, 최저임금 미달, 통근 3시간 이상, 본인·가족 질병·간병, 성희롱·괴롭힘 등은 인정될 수 있어요.',
      options: [['yes', '예'], ['no', '아니요'], ['na', '해당 없어요(회사 사정으로 그만둠)'], ['unknown', '모르겠어요']]
    }),
    Object.freeze({
      id: 'able', title: '지금 일할 의사와 능력이 있고 구직활동을 할 수 있는 상태인가요?',
      help: '취업할 의사와 능력이 있어야 하고, 재취업 활동(구직·교육·면접)을 해야 해요.',
      options: [['yes', '예'], ['no', '아니요(당분간 일할 수 없어요)'], ['unknown', '모르겠어요']]
    }),
    Object.freeze({
      id: 'deadline', title: '이직한 지 12개월이 지나지 않았나요?',
      help: '수급자격 신청은 이직 후 12개월 이내에 해야 해요.',
      options: [['yes', '예'], ['no', '아니요(1년 넘었어요)'], ['unknown', '모르겠어요']]
    })
  ]);

  function checkEligibility(answers) {
    const map = answers || {};
    const results = QUESTIONS.map((q) => {
      const answer = map[q.id];
      if (q.id === 'insured') {
        if (answer === 'yes') return { id: q.id, state: 'pass', text: '피보험단위기간 180일 요건을 채웠어요.' };
        if (answer === 'no') return { id: q.id, state: 'fail', text: '180일이 안 되면 원칙적으로 수급자격이 없어요. 이전 사업장 기간을 합산할 수 있는지 확인이 필요해요.' };
      }
      if (q.id === 'involuntary') {
        if (answer === 'yes') return { id: q.id, state: 'pass', text: '비자발적 이직으로 인정될 가능성이 높은 사유예요.' };
        if (answer === 'no') return { id: q.id, state: 'check', text: '자발적 퇴사는 원칙적으로 수급이 어려워요. 다만 정당한 사유가 있으면 인정될 수 있어요.' };
      }
      if (q.id === 'justCause') {
        if (answer === 'yes') return { id: q.id, state: 'pass', text: '정당한 사유가 있으면 자발적 퇴사도 인정될 수 있어요. 사유를 증빙할 자료를 준비하세요.' };
        if (answer === 'na') return { id: q.id, state: 'pass', text: '회사 사정으로 그만뒀다면 이 문항은 상관없어요.' };
        if (answer === 'no') return { id: q.id, state: 'check', text: '자발적 퇴사이면서 정당한 사유도 없다면 수급이 어려울 수 있어요.' };
      }
      if (q.id === 'able') {
        if (answer === 'yes') return { id: q.id, state: 'pass', text: '실업 상태와 재취업 의사 요건을 채웠어요.' };
        if (answer === 'no') return { id: q.id, state: 'fail', text: '일할 의사·능력이 없으면 구직급여를 받을 수 없어요.' };
      }
      if (q.id === 'deadline') {
        if (answer === 'yes') return { id: q.id, state: 'pass', text: '신청 기한(이직 후 12개월) 안에 있어요.' };
        if (answer === 'no') return { id: q.id, state: 'fail', text: '이직 후 12개월이 지나면 원칙적으로 신청할 수 없어요.' };
      }
      return { id: q.id, state: 'unknown', text: '확인되지 않았어요. 고용24나 고용센터에서 확인해 보세요.' };
    });
    const fails = results.filter((r) => r.state === 'fail');
    const checks = results.filter((r) => r.state === 'check');
    const unknowns = results.filter((r) => r.state === 'unknown');
    let level = 'high', title = '수급 가능성이 높아 보여요', tone = 'good';
    if (fails.length) { level = 'low'; title = '지금 답으로는 수급이 어려워 보여요'; tone = 'bad'; }
    else if (checks.length || unknowns.length >= 2) { level = 'mid'; title = '확인이 더 필요해요'; tone = 'mid'; }
    else if (unknowns.length) { level = 'mid'; title = '거의 채웠어요 — 한 항목만 확인하면 돼요'; tone = 'mid'; }
    return { level, title, tone, results, fails: fails.length, checks: checks.length, unknowns: unknowns.length, answered: Object.keys(map).filter((k) => QUESTIONS.some((q) => q.id === k)).length };
  }

  const api = { calculate, compareLeave, timeline, checkEligibility, dailyFromBase, daysFor, roundsFor, rounds6For, rulesFor, RULES, TABLE, BAND_LABELS, MODES, QUESTIONS, parseDay, formatDay, addDays };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Benefit = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
