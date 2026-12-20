/* 13월의 월급 — 연말정산 역전 계산기
   2026년 귀속 기준 · 모든 계산은 참고용 추정치입니다. */
'use strict';

const W = 10000;
const STORE_KEY = 'yearend.v1.0.0';

/* ── 세법 상수 (2026년 귀속) ─────────────────────────── */
const TIERS = [
  { up: 14000000,   rate: 0.06, ded: 0 },
  { up: 50000000,   rate: 0.15, ded: 1260000 },
  { up: 88000000,   rate: 0.24, ded: 5760000 },
  { up: 150000000,  rate: 0.35, ded: 15440000 },
  { up: 300000000,  rate: 0.38, ded: 19940000 },
  { up: 500000000,  rate: 0.40, ded: 25940000 },
  { up: 1000000000, rate: 0.42, ded: 35940000 },
  { up: Infinity,   rate: 0.45, ded: 65940000 }
];

const PENSION_LIMIT = 9000000;
const SAVINGS_LIMIT = 6000000;
const RENT_LIMIT = 10000000;
const HOMETOWN_LIMIT = 20000000;
const NPS_CAP_MONTHLY = 6590000; // 2026.7~2027.6 기준소득월액 상한

/* 주택자금·보험료·국민성장펀드 (2026년 귀속) */
const HOUSING_SAVE_CAP = 3000000;   // 주택청약종합저축 공제액 한도 (조특법 §87)
const HOUSING_COMBINED = 4000000;   // 청약 + 주택임차차입금 합산 한도 (소득세법 §52④)
const MORTGAGE_LIMITS = { l10o: 6000000, l15n: 8000000, l15o: 18000000, l15b: 20000000 }; // 장기주택저당차입금 한도
const LTV_CAP = 600000000;          // 취득 당시 기준시가 6억원 이하
const INSURANCE_CAP = 1000000;      // 보장성보험료 납입 한도 (일반·장애인전용 각각)
const COMBINED_DED_CAP = 25000000;  // 소득공제 종합한도 (조특법 §132조의2)

const DEFAULTS = {
  gross: 0, dependents: 0, children: 0, seniors: 0, disabled: 0, childCredit: 0,
  female: false, single: false, married: false, birth: 0,
  credit: 0, debit: 0, cash: 0, market: 0, transit: 0, culture: 0,
  savings: 0, irp: 0, rent: 0, medical: 0, edu: 0, donation: 0, hometown: 0,
  housingSaving: 0, housingOk: false,
  jeonse: 0, jeonseOk: false,
  mortgage: 0, mortgageOk: false, mortgageType: 'l15o',
  growthFund: 0,
  insurance: 0, insuranceDis: 0,
  jobChange: false, prevGross: 0, prevWithheld: 0, prevMonths: 0, curMonths: 12,
  season: 'auto',
  couple: { enabled: false, gross: 0, savings: 0, irp: 0, rent: 0, medical: 0, edu: 0, withheldMode: 'auto', withheld: 0 },
  missed: { rent: 0, medical: 0, edu: 0, savings: 0, irp: 0, donation: 0, insurance: 0, housingSaving: 0, growthFund: 0 },
  withheldMode: 'auto', withheld: 0, ratio: 100,
  sim: { debit: 0, pension: 0, hometown: 0 },
  budget: 50,
  smeEnabled: false, smeAge: 0, smeStart: '2026-01', smeDisabled: false, hometaxExpected: 0,
  checks: {}
};

let state = load();

/* ── 계산 ─────────────────────────────────────────── */
function bracket(base) {
  if (!(base > 0)) return { tax: 0, rate: 0.06, tier: 0 };
  for (let i = 0; i < TIERS.length; i++) {
    if (base <= TIERS[i].up) {
      const t = TIERS[i];
      return { tax: Math.max(0, Math.floor(base * t.rate - t.ded)), rate: t.rate, tier: i };
    }
  }
  return { tax: 0, rate: 0.45, tier: 7 };
}

function laborDeduction(g) {
  let d;
  if (g <= 5000000) d = g * 0.7;
  else if (g <= 15000000) d = 3500000 + (g - 5000000) * 0.4;
  else if (g <= 45000000) d = 7500000 + (g - 15000000) * 0.15;
  else if (g <= 100000000) d = 12000000 + (g - 45000000) * 0.05;
  else d = 14750000 + (g - 100000000) * 0.02;
  return Math.floor(Math.min(d, 20000000));
}

function workCredit(tax, gross) {
  const raw = tax <= 1300000 ? tax * 0.55 : 715000 + (tax - 1300000) * 0.3;
  let limit;
  if (gross <= 33000000) limit = 740000;
  else if (gross <= 70000000) limit = Math.max(660000, 740000 - (gross - 33000000) * 0.008);
  else if (gross <= 120000000) limit = Math.max(500000, 660000 - (gross - 70000000) * 0.5);
  else limit = Math.max(200000, 500000 - (gross - 120000000) * 0.5);
  return Math.max(0, Math.min(Math.floor(raw), Math.floor(limit)));
}

function cardDeduction(gross, c, kids) {
  const minUse = gross * 0.25;
  const cultureOk = gross <= 70000000;
  const credit = Math.max(0, c.credit);
  const debitCash = Math.max(0, c.debit) + Math.max(0, c.cash);
  const culture = cultureOk ? Math.max(0, c.culture) : 0;
  const market = Math.max(0, c.market);
  const transit = Math.max(0, c.transit);
  const total = credit + debitCash + culture + market + transit;

  const A = credit * 0.15 + debitCash * 0.30 + culture * 0.30 + market * 0.40 + transit * 0.40;
  let ded = 0;
  if (total > minUse && minUse > 0) {
    let sub;
    const dc = debitCash + culture;
    if (minUse <= credit) sub = minUse * 0.15;
    else if (minUse <= credit + dc) sub = credit * 0.15 + (minUse - credit) * 0.30;
    else sub = credit * 0.15 + dc * 0.30 + (minUse - credit - dc) * 0.40;
    ded = Math.max(0, A - sub);
  }

  const childBonus = kids >= 2 ? 1000000 : kids === 1 ? 500000 : 0;
  const baseLimit = (gross <= 70000000 ? 3000000 : 2500000) + (gross <= 70000000 ? childBonus : childBonus / 2);
  const addLimit = gross <= 70000000 ? 3000000 : 2000000;
  const special = market * 0.40 + transit * 0.40 + culture * 0.30;

  const baseDed = Math.min(ded, baseLimit);
  const extra = Math.min(Math.max(0, ded - baseDed), special, addLimit);

  return {
    total: Math.floor(total), minUse: Math.floor(minUse), above: total > minUse,
    raw: Math.floor(ded), ded: Math.floor(baseDed + extra),
    baseLimit, addLimit, baseDed: Math.floor(baseDed), extra: Math.floor(extra),
    cultureOk, credit: Math.floor(credit), debitCash: Math.floor(debitCash),
    market: Math.floor(market), transit: Math.floor(transit), culture: Math.floor(culture)
  };
}

function growthFundDeduction(paid) {
  // 조특법 §91조의28 ②: 투자금액 구간별 공제액 (최대 1,800만원)
  if (!(paid > 0)) return 0;
  if (paid <= 30000000) return Math.floor(paid * 0.40);
  if (paid <= 50000000) return Math.floor(12000000 + (paid - 30000000) * 0.20);
  if (paid <= 70000000) return Math.floor(16000000 + (paid - 50000000) * 0.10);
  return 18000000;
}

function withheldEstimate(grossAmt, months, s, ratio) {
  // 간이세액표를 흉내 낸 기납부세액 추정: 연환산 후 기본공제만 반영, 재직 개월수만큼 환산
  const m = Math.max(1, months || 12);
  const annual = (grossAmt / m) * 12;
  if (!(annual > 0)) return 0;
  const labor = Math.max(0, annual - laborDeduction(annual));
  const basic = 1500000 * (1 + (s.dependents || 0));
  const monthly = annual / 12;
  const nps = Math.floor(Math.min(monthly, NPS_CAP_MONTHLY) * 0.0475) * 12;
  const health = Math.floor(monthly * 0.03595);
  const ltc = Math.floor(health * 0.1314);
  const emp = Math.floor(monthly * 0.009);
  const social = (health + ltc + emp) * 12;
  const base = Math.max(0, labor - basic - nps - social);
  const c = bracket(base);
  const wc = workCredit(c.tax, annual);
  const est = Math.max(0, Math.round((c.tax - wc) * ((ratio || 100) / 100)));
  return Math.round((est / 12) * m);
}

function hometownCredit(d) {
  if (!(d > 0)) return 0;
  const cap = Math.min(d, HOMETOWN_LIMIT);
  if (cap <= 100000) return cap * 100 / 110;
  if (cap <= 200000) return 100000 * 100 / 110 + (cap - 100000) * 0.4;
  return 100000 * 100 / 110 + 40000 + (cap - 200000) * 0.15;
}

function compute(s, sim) {
  sim = sim || { debit: 0, pension: 0, hometown: 0 };
  const grossCur = Math.max(0, (s.gross || 0) * W);
  const prevGross = s.jobChange ? Math.max(0, (s.prevGross || 0) * W) : 0;
  const gross = grossCur + prevGross;
  const monthsTotal = s.jobChange ? Math.max(1, (s.curMonths || 0) + (s.prevMonths || 0)) : 12;
  const cfg = {
    credit: (s.credit || 0) * W,
    debit: (s.debit || 0) * W + (sim.debit || 0),
    cash: (s.cash || 0) * W,
    market: (s.market || 0) * W,
    transit: (s.transit || 0) * W,
    culture: (s.culture || 0) * W
  };

  const lod = laborDeduction(gross);
  const laborIncome = Math.max(0, gross - lod);

  const basic = 1500000 * (1 + (s.dependents || 0));
  const seniorDed = 1000000 * (s.seniors || 0);
  const disabledDed = 2000000 * (s.disabled || 0);
  const femaleDed = s.female && gross <= 30000000 ? 500000 : 0;
  const singleDed = s.single && gross <= 30000000 ? 1000000 : 0;
  const personal = basic + seniorDed + disabledDed + femaleDed + singleDed;

  const monthly = gross / monthsTotal;
  const nps = monthly > 0 ? Math.floor(Math.min(monthly, NPS_CAP_MONTHLY) * 0.0475) * monthsTotal : 0;
  const healthM = Math.floor(monthly * 0.03595);
  const ltcM = Math.floor(healthM * 0.1314);
  const empM = Math.floor(monthly * 0.009);
  const social = monthly > 0 ? (healthM + ltcM + empM) * monthsTotal : 0;

  const card = cardDeduction(gross, cfg, s.children || 0);

  /* 주택자금 공제: 청약 40%(300만 한도) + 임차차입금 40% + 장기주택저당 이자 */
  const housingSavingOk = !!s.housingOk && gross > 0 && gross <= 70000000;
  const housingSavingDed = housingSavingOk
    ? Math.min(Math.floor((s.housingSaving || 0) * W * 0.40), HOUSING_SAVE_CAP) : 0;
  const jeonseDed = s.jeonseOk
    ? Math.min(Math.floor((s.jeonse || 0) * W * 0.40), Math.max(0, HOUSING_COMBINED - housingSavingDed)) : 0;
  const mortgageLimit = MORTGAGE_LIMITS[s.mortgageType] || MORTGAGE_LIMITS.l15o;
  const mortgageDed = s.mortgageOk ? Math.min(Math.floor((s.mortgage || 0) * W), mortgageLimit) : 0;
  const housingCap = mortgageDed > 0 ? mortgageLimit : HOUSING_COMBINED;
  const housingRaw = housingSavingDed + jeonseDed + mortgageDed;
  const housingDed = Math.min(housingRaw, housingCap);

  /* 국민성장펀드 소득공제 */
  const growthPaid = Math.max(0, (s.growthFund || 0) * W);
  const growthRaw = Math.min(growthFundDeduction(growthPaid), laborIncome);

  /* 소득공제 종합한도 2,500만원: 초과분은 국민성장펀드 → 주택자금 → 카드 순으로 잘라요 */
  let growthDed = growthRaw, housingDed2 = housingDed, cardDed = card.ded;
  let over = Math.max(0, cardDed + housingDed2 + growthDed - COMBINED_DED_CAP);
  if (over > 0) { const cut = Math.min(growthDed, over); growthDed -= cut; over -= cut; }
  if (over > 0) { const cut = Math.min(housingDed2, over); housingDed2 -= cut; over -= cut; }
  if (over > 0) { const cut = Math.min(cardDed, over); cardDed -= cut; over -= cut; }
  const combinedTrimmed = (card.ded - cardDed) + (housingDed - housingDed2) + (growthRaw - growthDed);

  const taxBase = Math.max(0, laborIncome - personal - nps - social - cardDed - housingDed2 - growthDed);
  const calc = bracket(taxBase);
  const wc = workCredit(calc.tax, gross);

  const savings = (s.savings || 0) * W;
  const irp = (s.irp || 0) * W + (sim.pension || 0);
  const pensionEligible = Math.min(savings, SAVINGS_LIMIT) + Math.min(irp, Math.max(0, PENSION_LIMIT - Math.min(savings, SAVINGS_LIMIT)));
  const pensionRate = gross > 0 && gross <= 55000000 ? 0.15 : 0.12;
  const pensionCredit = Math.floor(pensionEligible * pensionRate);

  const rentPaid = (s.rent || 0) * W;
  const rentOk = gross > 0 && gross <= 80000000;
  const rentRate = gross <= 55000000 ? 0.17 : 0.15;
  const rentCredit = rentOk ? Math.floor(Math.min(rentPaid, RENT_LIMIT) * rentRate) : 0;

  const medicalPaid = (s.medical || 0) * W;
  const medicalCredit = Math.floor(Math.max(0, medicalPaid - gross * 0.03) * 0.15);
  const eduCredit = Math.floor((s.edu || 0) * W * 0.15);

  const donationPaid = (s.donation || 0) * W;
  const donationCredit = Math.floor(donationPaid <= 10000000
    ? donationPaid * 0.15
    : 10000000 * 0.15 + (donationPaid - 10000000) * 0.30);

  const hometownPaid = (s.hometown || 0) * W + (sim.hometown || 0);
  const hometownDed = Math.floor(hometownCredit(hometownPaid));

  const nKids = s.childCredit || 0;
  let childCredit = 0;
  if (nKids === 1) childCredit = 250000;
  else if (nKids === 2) childCredit = 550000;
  else if (nKids >= 3) childCredit = 550000 + (nKids - 2) * 400000;
  const marriageCredit = s.married ? 500000 : 0;
  const birthCredit = s.birth || 0;

  /* 보장성보험료 세액공제: 일반 12%, 장애인전용 15% (각 100만원 한도) */
  const insCredit = Math.floor(Math.min((s.insurance || 0) * W, INSURANCE_CAP) * 0.12);
  const insDisCredit = Math.floor(Math.min((s.insuranceDis || 0) * W, INSURANCE_CAP) * 0.15);
  const insuranceCredit = insCredit + insDisCredit;

  const taxAfterWork = Math.max(0, calc.tax - wc);
  const otherCredits = pensionCredit + rentCredit + medicalCredit + eduCredit + donationCredit + hometownDed + childCredit + marriageCredit + birthCredit + insuranceCredit;
  const appliedCredits = Math.min(otherCredits, taxAfterWork);
  const baseDetermined = taxAfterWork - appliedCredits;

  /* 중소기업 취업자 소득세 감면(조특법 §30): 청년 90%·5년, 60세 이상·장애인 70%·3년, 연 200만원 한도 */
  const sme = { on: !!s.smeEnabled, eligible: false, rate: 0, years: 0, elapsed: -1, remainYears: 0,
    annualCap: 2000000, credit: 0, label: '', totalCap: 0, reason: '' };
  if (s.smeEnabled) {
    const age = Number(s.smeAge) || 0;
    if (age > 0 && age <= 34) { sme.rate = 0.9; sme.years = 5; sme.label = '청년 90% · 5년'; }
    else if (age >= 60 || s.smeDisabled) { sme.rate = 0.7; sme.years = 3; sme.label = (age >= 60 ? '60세 이상' : '장애인') + ' 70% · 3년'; }
    const m = /^(\d{4})-(\d{2})$/.exec(String(s.smeStart || ''));
    if (sme.rate > 0 && m) {
      const startIdx = Number(m[1]) * 12 + (Number(m[2]) - 1);
      const curIdx = 2026 * 12;
      if (startIdx > curIdx) sme.reason = '취업일이 2026년 뒤예요';
      else {
        sme.elapsed = Math.floor((curIdx - startIdx) / 12);
        if (sme.elapsed < sme.years) {
          sme.eligible = true;
          sme.remainYears = sme.years - sme.elapsed;
          sme.credit = Math.min(sme.annualCap, Math.floor(baseDetermined * sme.rate));
          sme.totalCap = sme.annualCap * sme.remainYears;
        } else sme.reason = `감면 기간(${sme.years}년)이 지났어요`;
      }
    } else if (sme.rate === 0) sme.reason = '청년(15~34세)·60세 이상·장애인만 대상이에요';
  }
  const determined = Math.max(0, baseDetermined - sme.credit);

  /* 연금저축·IRP 유효 상한 — 남은 결정세액(국세)을 0원으로 만드는 납입액.
     세액공제는 남은 세액까지만 적용되므로 이 금액을 넘겨 넣으면 공제가 사라지고 현금만 55세까지 묶인다. */
  const pensionRoom = Math.max(0, PENSION_LIMIT - pensionEligible);
  const nonPensionCredits = Math.max(0, otherCredits - pensionCredit);
  const pensionTaxRoom = Math.max(0, taxAfterWork - nonPensionCredits);
  const pensionCapRaw = pensionRate > 0 ? Math.min(pensionRoom, pensionTaxRoom / pensionRate) : 0;
  const pensionCap = Math.round(pensionCapRaw / 10000) * 10000;

  // 기납부세액 (기본공제만 반영한 추정 / 이직 시 전·현 직장 합산)
  const prevWithheld = s.jobChange ? Math.max(0, (s.prevWithheld || 0) * W) : 0;
  const autoCur = s.jobChange
    ? withheldEstimate(grossCur, s.curMonths || 12, s, s.ratio)
    : withheldEstimate(grossCur, 12, s, s.ratio);
  const autoWithheld = autoCur + prevWithheld;
  const withheld = s.withheldMode === 'manual'
    ? Math.max(0, (s.withheld || 0) * W) + prevWithheld
    : autoWithheld;

  const refundTax = withheld - determined;
  const total = Math.round(refundTax * 1.1);

  return {
    gross, grossCur, prevGross, monthsTotal, lod, laborIncome,
    personal: { basic, senior: seniorDed, disabled: disabledDed, female: femaleDed, single: singleDed, total: personal },
    nps, social, card,
    housing: {
      savingDed: housingSavingDed, jeonseDed, mortgageDed, mortgageLimit,
      ded: housingDed2, raw: housingRaw, cap: housingCap, trimmed: housingDed - housingDed2,
      savingOk: housingSavingOk
    },
    growth: { paid: growthPaid, raw: growthRaw, ded: growthDed, trimmed: growthRaw - growthDed },
    combined: { cap: COMBINED_DED_CAP, raw: card.ded + housingDed + growthRaw, trimmed: combinedTrimmed },
    cardDed,
    insurance: { credit: insuranceCredit, general: insCredit, disabled: insDisCredit },
    taxBase, calcTax: calc.tax, marginal: calc.rate,
    workCredit: wc,
    pension: { eligible: pensionEligible, rate: pensionRate, credit: pensionCredit, room: pensionRoom,
      cap: pensionCap, capExact: Math.floor(pensionCapRaw), taxRoom: pensionTaxRoom,
      cappedByTax: pensionCap < pensionRoom },
    rent: { ok: rentOk, paid: rentPaid, credit: rentCredit, rate: rentRate },
    medicalCredit, eduCredit, donationCredit, hometownDed, hometownPaid,
    childCredit, marriageCredit, birthCredit,
    otherCredits, appliedCredits,
    taxAfterWork, baseDetermined, determined, sme,
    autoWithheld, withheld, refundTax, total,
    refund: total
  };
}

/* ── 포맷 ─────────────────────────────────────────── */
const nf = new Intl.NumberFormat('ko-KR');
function won(n) { return nf.format(Math.round(n)) + '원'; }
function wonSigned(n) {
  const v = Math.round(n);
  return (v > 0 ? '+' : v < 0 ? '−' : '') + nf.format(Math.abs(v)) + '원';
}
function compact(n) {
  const v = Math.round(n);
  const a = Math.abs(v);
  if (a >= 1000000) return (v / 10000).toFixed(1).replace(/\.0$/, '') + '만원';
  if (a >= 10000) return (v / 10000).toFixed(1).replace(/\.0$/, '') + '만원';
  return nf.format(v) + '원';
}
function man(n) { return nf.format(Math.round(n / W)) + '만원'; }
function pct(v) { return (v * 100).toFixed(1).replace(/\.0$/, '') + '%'; }

/* ── 저장 ─────────────────────────────────────────── */
function load() {
  try {
    const raw = localStorage.getItem(STORE_KEY);
    if (!raw) return structuredClone(DEFAULTS);
    const saved = JSON.parse(raw);
    const merged = Object.assign(structuredClone(DEFAULTS), saved);
    merged.sim = Object.assign({ debit: 0, pension: 0, hometown: 0 }, saved.sim || {});
    merged.couple = Object.assign(structuredClone(DEFAULTS.couple), saved.couple || {});
    merged.missed = Object.assign(structuredClone(DEFAULTS.missed), saved.missed || {});
    merged.checks = saved.checks || {};
    return merged;
  } catch (e) {
    return structuredClone(DEFAULTS);
  }
}
let saveTimer = null;
function save() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    try { localStorage.setItem(STORE_KEY, JSON.stringify(state)); } catch (e) {}
  }, 250);
}

/* ── DOM ─────────────────────────────────────────── */
const $ = (id) => document.getElementById(id);

const MONEY_FIELDS = ['gross', 'credit', 'debit', 'cash', 'market', 'transit', 'culture',
  'savings', 'irp', 'rent', 'medical', 'edu', 'donation', 'hometown', 'withheld', 'budget',
  'housingSaving', 'jeonse', 'mortgage', 'growthFund', 'insurance', 'insuranceDis',
  'prevGross', 'prevWithheld'];
const STEP_MAX = { dependents: 10, children: 6, seniors: 4, disabled: 4, childCredit: 6 };

function initInputs() {
  MONEY_FIELDS.forEach((key) => {
    const el = $(key);
    if (!el) return;
    el.value = state[key] ? nf.format(state[key]) : (key === 'budget' ? '50' : '');
    el.addEventListener('input', () => {
      const digits = el.value.replace(/[^\d]/g, '').slice(0, 6);
      el.value = digits ? nf.format(Number(digits)) : '';
      state[key] = digits ? Number(digits) : 0;
      onChange();
    });
    el.addEventListener('blur', () => {
      if (el.value === '' && key === 'budget') { el.value = '50'; state.budget = 50; onChange(); }
    });
  });

  ['dependents', 'children', 'seniors', 'disabled', 'childCredit'].forEach((key) => {
    const out = $(key + 'Out');
    if (out) out.textContent = (state[key] || 0) + '명';
  });

  $('female').checked = !!state.female;
  $('single').checked = !!state.single;
  $('married').checked = !!state.married;
  $('birth').value = String(state.birth || 0);
  $('ratio').value = String(state.ratio || 100);
  $('withheld').value = state.withheld ? nf.format(state.withheld) : '';
  const modeEl = document.querySelector(`input[name="withheldMode"][value="${state.withheldMode}"]`);
  if (modeEl) modeEl.checked = true;
  toggleWithheld();

  document.querySelectorAll('[data-step]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const key = btn.dataset.step;
      const delta = Number(btn.dataset.delta);
      const max = STEP_MAX[key] || 10;
      state[key] = Math.min(max, Math.max(0, (state[key] || 0) + delta));
      $(key + 'Out').textContent = state[key] + '명';
      onChange();
    });
  });

  ['female', 'single', 'married'].forEach((key) => {
    $(key).addEventListener('change', (e) => { state[key] = e.target.checked; onChange(); });
  });

  ['housingOk', 'jeonseOk', 'mortgageOk', 'jobChange', 'smeEnabled', 'smeDisabled'].forEach((key) => {
    const el = $(key);
    if (!el) return;
    el.checked = !!state[key];
    el.addEventListener('change', (e) => {
      state[key] = e.target.checked;
      if (key === 'jobChange' && $('jobChangeFields')) $('jobChangeFields').hidden = !e.target.checked;
      onChange();
    });
  });
  if ($('jobChangeFields')) $('jobChangeFields').hidden = !state.jobChange;
  ['smeEnabled', 'smeDisabled'].forEach((key) => { if ($(key)) $(key).checked = !!state[key]; });
  if ($('smeFields')) $('smeFields').hidden = !state.smeEnabled;
  if ($('smeEnabled')) $('smeEnabled').addEventListener('change', (e) => {
    state.smeEnabled = e.target.checked;
    if ($('smeFields')) $('smeFields').hidden = !e.target.checked;
  });
  if ($('smeAge')) {
    $('smeAge').value = state.smeAge ? String(state.smeAge) : '';
    $('smeAge').addEventListener('input', (e) => {
      const d = e.target.value.replace(/[^\d]/g, '').slice(0, 3);
      e.target.value = d;
      state.smeAge = d ? Number(d) : 0;
      onChange();
    });
  }
  if ($('smeStart')) {
    $('smeStart').value = state.smeStart || '2026-01';
    $('smeStart').addEventListener('change', (e) => { state.smeStart = e.target.value || '2026-01'; onChange(); });
  }
  if ($('hometaxExpected')) {
    const fmtExp = (v) => v ? nf.format(v) : '';
    $('hometaxExpected').value = fmtExp(state.hometaxExpected || 0);
    $('hometaxExpected').addEventListener('input', (e) => {
      let raw = e.target.value.replace(/[^\d-]/g, '');
      const neg = raw.startsWith('-');
      const digits = raw.replace(/[^\d]/g, '').slice(0, 6);
      e.target.value = digits ? (neg ? '−' : '') + nf.format(Number(digits)) : (neg ? '−' : '');
      state.hometaxExpected = digits ? (neg ? -1 : 1) * Number(digits) : 0;
      onChange();
    });
  }
  ['curMonths', 'prevMonths'].forEach((key) => {
    const el = $(key);
    if (!el || el.options.length) return;
    const start = key === 'curMonths' ? 1 : 0;
    for (let i = start; i <= 12; i++) {
      const o = document.createElement('option');
      o.value = String(i);
      o.textContent = i === 0 ? '해당 없음' : i + '개월';
      el.appendChild(o);
    }
  });
  ['mortgageType', 'curMonths', 'prevMonths'].forEach((key) => {
    const el = $(key);
    if (!el) return;
    el.value = key === 'mortgageType' ? String(state.mortgageType || 'l15o')
      : String(key === 'prevMonths' ? (state.prevMonths || 0) : (state.curMonths || 12));
    el.addEventListener('change', (e) => {
      state[key] = key === 'mortgageType' ? e.target.value : Number(e.target.value);
      onChange();
    });
  });
  $('birth').addEventListener('change', (e) => { state.birth = Number(e.target.value); onChange(); });
  $('ratio').addEventListener('change', (e) => { state.ratio = Number(e.target.value); onChange(); });

  document.querySelectorAll('input[name="withheldMode"]').forEach((r) => {
    r.addEventListener('change', (e) => {
      if (e.target.checked) { state.withheldMode = e.target.value; toggleWithheld(); onChange(); }
    });
  });

  [['simDebit', 'debit'], ['simPension', 'pension'], ['simHometown', 'hometown']].forEach(([id, key]) => {
    const el = $(id);
    el.addEventListener('input', () => {
      state.sim[key] = Number(el.value);
      paintRange(el);
      onChange();
    });
  });
  $('resetSim').addEventListener('click', () => {
    state.sim = { debit: 0, pension: 0, hometown: 0 };
    syncSimSliders();
    onChange();
    toast('시뮬레이터를 초기화했어요');
  });

  $('ctaStart').addEventListener('click', () => {
    $('secBasic').scrollIntoView({ behavior: 'smooth', block: 'start' });
    setTimeout(() => $('gross').focus({ preventScroll: true }), 420);
  });
  $('barGo').addEventListener('click', () => $('secSim').scrollIntoView({ behavior: 'smooth', block: 'start' }));

  $('applyPlan').addEventListener('click', applyPlan);
  $('openSettings').addEventListener('click', () => { $('settingsDialog').hidden = false; });
  $('closeSettings').addEventListener('click', () => { $('settingsDialog').hidden = true; });
  $('settingsDialog').addEventListener('click', (e) => {
    if (e.target === $('settingsDialog')) $('settingsDialog').hidden = true;
  });
  $('resetAll').addEventListener('click', () => {
    if (!confirm('입력한 정보를 모두 지울까요?')) return;
    localStorage.removeItem(STORE_KEY);
    state = structuredClone(DEFAULTS);
    MONEY_FIELDS.forEach((k) => { const el = $(k); if (el) el.value = k === 'budget' ? '50' : ''; });
    ['dependents', 'children', 'seniors', 'disabled', 'childCredit'].forEach((k) => { if ($(k + 'Out')) $(k + 'Out').textContent = '0명'; });
    $('female').checked = false; $('single').checked = false; $('married').checked = false;
    $('smeEnabled').checked = false; $('smeDisabled').checked = false; $('smeAge').value = ''; $('smeStart').value = '2026-01'; $('smeFields').hidden = true; $('hometaxExpected').value = '';
    $('birth').value = '0'; $('ratio').value = '100';
    document.querySelector('input[name="withheldMode"][value="auto"]').checked = true;
    toggleWithheld();
    state.sim = { debit: 0, pension: 0, hometown: 0 };
    syncSimSliders();
    $('settingsDialog').hidden = true;
    onChange();
    toast('모든 정보를 지웠어요');
  });

  document.querySelectorAll('a[href^="#sec"]').forEach((a) => {
    a.addEventListener('click', (e) => {
      const target = document.querySelector(a.getAttribute('href'));
      if (target) { e.preventDefault(); target.scrollIntoView({ behavior: 'smooth', block: 'start' }); }
    });
  });

  syncSimSliders();
  renderChecklist();
}

function toggleWithheld() {
  const auto = state.withheldMode !== 'manual';
  $('autoWithheld').hidden = !auto;
  $('manualWithheld').hidden = auto;
}

/* ── 렌더 ─────────────────────────────────────────── */
function onChange() {
  save();
  render();
}

function render() {
  const hasInput = (state.gross || 0) > 0;
  const base = compute(state, { debit: 0, pension: 0, hometown: 0 });
  const sim = state.sim;
  const withSim = compute(state, sim);

  renderHero(base, withSim, hasInput);
  renderGauge(base, hasInput);
  renderCardMini(base);
  renderTags(base);
  renderResult(base, withSim, hasInput);
  renderSme(base, hasInput);
  renderSim(base, withSim, hasInput);
  renderPlan(base, hasInput);
  renderSticky(withSim, hasInput);
  renderHousing(base);
  document.dispatchEvent(new CustomEvent('ye:change', { detail: { base, withSim, hasInput } }));
}

function renderHero(base, withSim, hasInput) {
  const delta = withSim.total - base.total;
  const heroDelta = $('heroDelta');
  const spent = state.sim.debit + state.sim.pension + state.sim.hometown;
  const hasPlan = spent > 0;

  if (!hasInput) {
    heroDelta.innerHTML = '—<small>원</small>';
    heroDelta.className = 'hero-number is-empty';
    $('heroCaption').textContent = '총급여를 입력하면 계산이 시작돼요.';
  } else if (!hasPlan) {
    heroDelta.textContent = won(0);
    heroDelta.className = 'hero-number';
    $('heroCaption').textContent = '아래에서 12월 계획을 세우면 얼마나 더 아끼는지 알려드려요.';
  } else {
    heroDelta.textContent = wonSigned(delta);
    heroDelta.className = 'hero-number' + (delta < 0 ? ' is-negative' : '');
    if (delta > 0) $('heroCaption').textContent = `${won(spent)}을 움직이면 ${won(delta)}을 더 돌려받아요.`;
    else if (delta < 0) $('heroCaption').textContent = `${won(spent)}을 움직이면 오히려 ${won(-delta)}을 더 내요.`;
    else $('heroCaption').textContent = '지금은 더 써도 환급이 늘지 않아요. 문턱과 한도를 확인해 보세요.';
  }

  const chipRefund = $('chipRefund');
  if (!hasInput) {
    chipRefund.textContent = '예상 환급 —';
    chipRefund.className = 'chip';
  } else if (withSim.total > 0) {
    chipRefund.textContent = '예상 환급 ' + compact(withSim.total);
    chipRefund.className = 'chip good';
  } else if (withSim.total < 0) {
    chipRefund.textContent = '예상 추납 ' + compact(Math.abs(withSim.total));
    chipRefund.className = 'chip warn';
  } else {
    chipRefund.textContent = '환급·추납 없음';
    chipRefund.className = 'chip';
  }

  const chipGauge = $('chipGauge');
  if (!hasInput || base.card.total === 0) {
    chipGauge.textContent = '카드 문턱 —';
    chipGauge.className = 'chip';
  } else if (base.card.above) {
    chipGauge.textContent = '카드 문턱 넘음';
    chipGauge.className = 'chip good';
  } else {
    chipGauge.textContent = '문턱 ' + compact(base.card.minUse - base.card.total) + ' 남음';
    chipGauge.className = 'chip warn';
  }

  const chipRate = $('chipRate');
  if (!hasInput) {
    chipRate.textContent = '내 한계세율 —';
    chipRate.className = 'chip';
  } else {
    chipRate.textContent = '내 한계세율 ' + pct(base.marginal);
    chipRate.className = 'chip';
  }
}

function renderGauge(base, hasInput) {
  const mark = $('gaugeMark');
  const total = base.card.total;
  const minUse = base.card.minUse || 1;
  const maxScale = minUse * 2;
  const fillPct = hasInput ? Math.min(100, (total / maxScale) * 100) : 0;

  $('gaugeFill').style.width = fillPct.toFixed(1) + '%';
  $('gaugeFill').className = 'gauge-fill' + (base.card.above ? ' ok' : '');
  mark.style.left = '50%';
  $('gaugeScaleMax').textContent = hasInput ? man(maxScale) + ' (총급여 50%)' : '—';

  const chip = $('cardStateChip');
  if (!hasInput) {
    $('gaugeLeft').textContent = '—';
    $('gaugeLeft').className = 'gauge-left';
    $('gaugeMsg').textContent = '올해 카드 사용액을 입력하면 문턱까지 얼마 남았는지 알려드려요.';
    chip.textContent = '—'; chip.className = 'card-hint';
    return;
  }

  if (!base.card.above) {
    const left = base.card.minUse - base.card.total;
    $('gaugeLeft').textContent = won(left) + ' 남았어요';
    $('gaugeLeft').className = 'gauge-left';
    $('gaugeMsg').innerHTML = `지금 ${won(base.card.total)}을 썼어요. 총급여의 25%(<strong>${won(base.card.minUse)}</strong>)를 넘어야 그 초과분부터 공제돼요. 문턱을 넘기 전까지는 카드를 더 써도 공제가 <strong>0원</strong>이에요.`;
    chip.textContent = '문턱 미달'; chip.className = 'card-hint warn';
  } else if (base.card.ded >= base.card.baseLimit + base.card.addLimit) {
    $('gaugeLeft').textContent = '한도 도달';
    $('gaugeLeft').className = 'gauge-left ok';
    $('gaugeMsg').innerHTML = `공제 한도(<strong>${man(base.card.baseLimit + base.card.addLimit)}</strong>)까지 다 채웠어요. 더 써도 카드 공제는 늘지 않아요. 이제 연금저축·IRP나 고향사랑기부를 보세요.`;
    chip.textContent = '한도 초과'; chip.className = 'card-hint cap';
  } else {
    $('gaugeLeft').textContent = '문턱 통과';
    $('gaugeLeft').className = 'gauge-left ok';
    $('gaugeMsg').innerHTML = `문턱을 <strong>${won(Math.max(0, base.card.total - base.card.minUse))}</strong> 넘었어요. 초과분의 15%(신용)·30%(체크·현금)가 소득공제 되고 있어요.`;
    chip.textContent = '공제 중'; chip.className = 'card-hint ok';
  }
}

function renderCardMini(base) {
  const c = base.card;
  $('cardTotal').textContent = won(c.total);
  $('cardDed').textContent = won(c.ded);
  $('cardLimit').textContent = man(c.baseLimit) + ' + 추가 ' + man(c.addLimit);
}

function renderTags(base) {
  const p = base.pension;
  const pTag = $('pensionTag');
  if (p.eligible <= 0) {
    pTag.textContent = base.gross > 0 ? `한도 ${man(PENSION_LIMIT)} 남음` : '최대 900만원';
    pTag.className = 'group-tag';
  } else if (p.room <= 0) {
    pTag.textContent = '한도 다 채움';
    pTag.className = 'group-tag ok';
  } else {
    pTag.textContent = `${man(PENSION_LIMIT - p.room)} / ${man(PENSION_LIMIT)}`;
    pTag.className = 'group-tag';
  }

  const rTag = $('rentTag');
  if (base.gross <= 0) { rTag.textContent = '최대 170만원'; rTag.className = 'group-tag'; }
  else if (!base.rent.ok) { rTag.textContent = '총급여 초과'; rTag.className = 'group-tag warn'; }
  else if (base.rent.credit > 0) { rTag.textContent = pct(base.rent.rate) + ' 적용'; rTag.className = 'group-tag ok'; }
  else { rTag.textContent = pct(base.rent.rate) + ' 대상'; rTag.className = 'group-tag'; }
}

function renderResult(base, withSim, hasInput) {
  const box = $('refundBox');
  if (!hasInput) {
    $('refundLabel').textContent = '예상 환급액';
    $('refundNumber').textContent = '—';
    $('refundSub').textContent = '총급여를 입력해 주세요';
    box.classList.remove('is-negative');
  } else {
    const v = withSim.total;
    if (v > 0) {
      $('refundLabel').textContent = '예상 환급액';
      $('refundNumber').textContent = won(v);
      box.classList.remove('is-negative');
    } else if (v < 0) {
      $('refundLabel').textContent = '예상 추납액 (역전)';
      $('refundNumber').textContent = won(Math.abs(v));
      box.classList.add('is-negative');
    } else {
      $('refundLabel').textContent = '예상 정산액';
      $('refundNumber').textContent = '0원';
      box.classList.remove('is-negative');
    }
    const diff = withSim.total - base.total;
    $('refundSub').textContent = diff !== 0
      ? `12월 계획 전 ${compact(base.total)} → 계획 후 ${compact(withSim.total)}`
      : '12월 계획을 세우면 여기서 바로 바뀌어요';
  }

  $('outDetermined').textContent = hasInput ? won(withSim.determined) : '—';
  $('outWithheld').textContent = hasInput ? won(withSim.withheld) : '—';
  $('withheldTag').textContent = state.withheldMode === 'manual' ? '직접 입력' : '추정';
  $('outLocal').textContent = hasInput ? won(Math.round((withSim.withheld - withSim.determined) * 0.1)) : '—';

  $('bGross').textContent = hasInput ? won(withSim.gross) : '—';
  $('bLod').textContent = hasInput ? '−' + won(withSim.lod) : '—';
  $('bLabor').textContent = hasInput ? won(withSim.laborIncome) : '—';
  $('bPersonal').textContent = hasInput ? '−' + won(withSim.personal.total) : '—';
  $('bNps').textContent = hasInput ? '−' + won(withSim.nps) : '—';
  $('bSocial').textContent = hasInput ? '−' + won(withSim.social) : '—';
  $('bCard').textContent = hasInput ? '−' + won(withSim.cardDed) : '—';
  $('bHousing').textContent = hasInput ? '−' + won(withSim.housing.ded) : '—';
  $('bGrowth').textContent = hasInput ? '−' + won(withSim.growth.ded) : '—';
  $('bBase').textContent = hasInput ? won(withSim.taxBase) : '—';
  $('bCalc').textContent = hasInput ? won(withSim.calcTax) : '—';
  $('bWork').textContent = hasInput ? '−' + won(withSim.workCredit) : '—';
  $('bChild').textContent = hasInput ? '−' + won(withSim.childCredit) : '—';
  $('bPension').textContent = hasInput ? '−' + won(withSim.pension.credit) : '—';
  $('bRent').textContent = hasInput ? '−' + won(withSim.rent.credit) : '—';
  $('bIns').textContent = hasInput ? '−' + won(withSim.insurance.credit) : '—';
  $('bEtc').textContent = hasInput ? '−' + won(withSim.medicalCredit + withSim.eduCredit + withSim.donationCredit) : '—';
  $('bHometown').textContent = hasInput ? '−' + won(withSim.hometownDed) : '—';
  $('bDetermined').textContent = hasInput ? won(withSim.determined) : '—';

  const pl = $('paycheckLine');
  if (pl) {
    if (!hasInput) { pl.textContent = '총급여를 입력하면 2027년 2월 급여 변화가 여기에 나와요'; pl.classList.remove('is-neg'); }
    else {
      const v = withSim.total;
      if (v > 0) { pl.innerHTML = `2027년 2월 급여에 <strong>+${won(v)}</strong> 더 받아요`; pl.classList.remove('is-neg'); }
      else if (v < 0) { pl.innerHTML = `2027년 2월 급여에서 <strong>−${won(Math.abs(v))}</strong> 떼어요 (추납)`; pl.classList.add('is-neg'); }
      else { pl.innerHTML = `2027년 2월 급여 변화 <strong>0원</strong>`; pl.classList.remove('is-neg'); }
    }
  }

  const hd = $('hometaxDiff');
  if (hd) {
    const exp10k = Number(state.hometaxExpected) || 0;
    if (hasInput && exp10k !== 0) {
      const exp = exp10k * W, mine = withSim.total, diff = mine - exp;
      hd.hidden = false;
      hd.innerHTML = diff === 0
        ? '홈택스 미리보기와 <strong>0원 차이</strong>로 같아요.'
        : `홈택스 미리보기 ${wonSigned(exp)}보다 <strong>${diff > 0 ? '+' : '−'}${won(Math.abs(diff))}</strong> ${diff > 0 ? '많아요' : '적어요'}. 차이 원인 후보: 기납부세액 추정값(실제 원천징수영수증), 건보료·연금 실제 납부액, 홈택스에만 있는 공제·감면.`;
    } else { hd.hidden = true; hd.textContent = ''; }
  }
}

function renderSme(base, hasInput) {
  const sme = base.sme;
  const chip = $('smeStateChip');
  const box = $('smeResult');
  const note = $('smeNote');
  if (!chip || !box || !note) return;
  if (!state.smeEnabled) {
    chip.textContent = '선택'; chip.className = 'card-hint';
    note.textContent = '나이와 취업일을 넣으면 예상 감면세액을 계산해요.';
    box.innerHTML = '';
    return;
  }
  if (!sme.eligible) {
    chip.textContent = '대상 아님'; chip.className = 'card-hint warn';
    box.innerHTML = '';
    note.textContent = sme.reason || '나이와 취업일을 확인해 주세요.';
    return;
  }
  chip.textContent = '감면 적용'; chip.className = 'card-hint ok';
  box.innerHTML = `
    <div><span>올해 감면세액 (${sme.label})</span><strong id="smeCreditOut">${won(sme.credit)}</strong></div>
    <div><span>남은 감면 ${sme.remainYears}년 한도</span><strong id="smeTotalCapOut">${won(sme.totalCap)}</strong></div>
    <div><span>연 한도</span><strong>${man(sme.annualCap)}</strong></div>`;
  note.textContent = sme.credit > 0
    ? `결정세액의 ${pct(sme.rate)}(연 최대 200만원)을 감면했어요. 2026년 귀속은 취업 ${sme.elapsed + 1}년 차예요.`
    : '남은 결정세액이 없어 감면될 세금이 없어요.';
}

function renderSim(base, withSim, hasInput) {
  const sim = state.sim;
  const dDebit = compute(state, { debit: sim.debit, pension: 0, hometown: 0 }).total - base.total;
  const dPension = compute(state, { debit: 0, pension: sim.pension, hometown: 0 }).total - base.total;
  const dHome = compute(state, { debit: 0, pension: 0, hometown: sim.hometown }).total - base.total;

  setSimRow('Debit', sim.debit, dDebit);
  setSimRow('Pension', sim.pension, dPension);
  setSimRow('Hometown', sim.hometown, dHome);

  const pensionMax = Math.min(
    Math.floor(base.pension.room / 100000) * 100000,
    Math.floor(base.pension.cap / 100000) * 100000
  );
  const pSim = $('simPension');
  pSim.max = Math.max(0, pensionMax);
  if (sim.pension > pensionMax) { state.sim.pension = pensionMax; pSim.value = pensionMax; }
  const noTaxLeft = hasInput && base.determined <= 0;

  const pHint = $('simPensionHint');
  if (!hasInput) pHint.textContent = '총급여를 먼저 입력해 주세요.';
  else if (noTaxLeft) pHint.textContent = '이미 결정세액이 0원이라 더 넣어도 환급이 늘지 않아요.';
  else if (base.pension.room <= 0) pHint.textContent = '올해 900만원을 이미 다 채웠어요. 더 넣어도 공제는 늘지 않아요.';
  else if (base.pension.cappedByTax) pHint.innerHTML = `권장 상한 <strong>${man(base.pension.cap)}</strong> · 이 금액 이상 넣으면 남은 세금이 없어 공제가 사라져요 (55세까지 묶임)`;
  else pHint.textContent = `남은 공제 한도 ${man(pensionMax)} · 만 55세까지 묶여요.`;
  pHint.classList.toggle('is-warn', hasInput && !noTaxLeft && base.pension.cappedByTax);
  pSim.disabled = pensionMax <= 0;

  const dHint = $('simDebitHint');
  if (!hasInput) dHint.textContent = '총급여를 먼저 입력해 주세요.';
  else if (noTaxLeft) dHint.textContent = '이미 결정세액이 0원이라 더 써도 환급이 늘지 않아요.';
  else if (base.card.ded >= base.card.baseLimit + base.card.addLimit) dHint.textContent = '카드 공제 한도를 이미 다 채웠어요.';
  else if (!base.card.above) dHint.textContent = `문턱까지 ${man(Math.max(0, base.card.minUse - base.card.total))} 남았어요. 그 전엔 공제 0원.`;
  else dHint.textContent = `지금 초과분에 30% 적용 중 · 남은 한도 ${man(Math.max(0, base.card.baseLimit + base.card.addLimit - base.card.ded))}`;

  const hHint = $('simHometownHint');
  if (!hasInput) hHint.textContent = '총급여를 먼저 입력해 주세요.';
  else if (noTaxLeft) hHint.textContent = '이미 결정세액이 0원이라 더 기부해도 환급이 늘지 않아요.';
  else hHint.textContent = base.hometownPaid >= 200000
    ? '20만원을 넘으면 그 위는 16.5%로 줄어요.'
    : '10만원까지 전액, 20만원까지 44% 공제.';

  const totalDelta = withSim.total - base.total;
  $('simTotal').textContent = wonSigned(totalDelta);
  $('simTotal').style.color = totalDelta < 0 ? '#F2A99A' : '';
  $('simSpend').textContent = won(sim.debit + sim.pension + sim.hometown);

  renderChart({ debit: dDebit, pension: dPension, hometown: dHome }, totalDelta, hasInput);
}

function setSimRow(key, amount, delta) {
  const out = $('sim' + key + 'Out');
  const eff = $('sim' + key + 'Effect');
  if (out) out.textContent = amount > 0 ? man(amount) : '0만원';
  if (eff) {
    eff.textContent = wonSigned(delta);
    eff.className = 'sim-effect' + (delta <= 0 ? ' zero' : '');
  }
}

function renderChart(items, total, hasInput) {
  const svg = $('simChart');
  const rows = [
    { label: '체크카드·현금', value: Math.max(0, items.debit), color: '#2E7D68' },
    { label: '연금저축·IRP', value: Math.max(0, items.pension), color: '#3E8E7A' },
    { label: '고향사랑기부', value: Math.max(0, items.hometown), color: '#C9A55C' },
    { label: '합계', value: Math.max(0, total), color: '#173B35', bold: true }
  ];
  const maxVal = Math.max(...rows.map((r) => r.value), 1);
  const VBW = 420, VBH = 240;
  const x0 = 108, maxW = 220;
  const parts = [];

  if (!hasInput) {
    svg.setAttribute('aria-label', '항목별 예상 절세액 비교 막대 차트');
    svg.innerHTML = `<desc id="chartDesc">총급여를 입력하면 항목별 절세액이 표시됩니다.</desc><text x="${VBW / 2}" y="${VBH / 2}" text-anchor="middle" font-size="13" fill="#94A3B8">총급여를 입력하면 차트가 그려져요</text>`;
    return;
  }

  rows.forEach((row, i) => {
    const barY = 14 + i * 56 + (i === 3 ? 12 : 0);
    const w = row.value <= 0 ? 0 : Math.max(3, (row.value / maxVal) * maxW);
    const label = i === 3 ? '합계' : row.label;
    const valText = row.value > 0 ? compact(row.value) : '—';
    const inside = w > maxW - 58;
    const tx = inside ? x0 + w - 7 : x0 + (w > 0 ? w + 7 : 7);
    const fill = inside ? '#FFFFFF' : row.bold ? '#173B35' : '#334155';
    parts.push(`<text x="0" y="${barY + 15}" font-size="12" font-weight="${row.bold ? 700 : 500}" fill="#334155">${label}</text>`);
    parts.push(`<rect x="${x0}" y="${barY}" width="${maxW}" height="22" rx="6" fill="#EDF1F6"/>`);
    if (w > 0) parts.push(`<rect x="${x0}" y="${barY}" width="${w.toFixed(1)}" height="22" rx="6" fill="${row.color}"/>`);
    parts.push(`<text x="${tx.toFixed(1)}" y="${barY + 15}" font-size="11.5" font-weight="${row.bold ? 700 : 600}" fill="${fill}" text-anchor="${inside ? 'end' : 'start'}">${valText}</text>`);
  });

  parts.push(`<line x1="${x0}" y1="8" x2="${x0}" y2="${VBH - 8}" stroke="#E3E8EF" stroke-width="1"/>`);
  parts.push(`<line x1="${x0}" y1="${VBH - 14}" x2="${x0 + maxW}" y2="${VBH - 14}" stroke="#E3E8EF" stroke-width="1"/>`);
  parts.push(`<text x="${x0}" y="${VBH - 2}" font-size="9.5" fill="#94A3B8">0원</text>`);
  parts.push(`<text x="${x0 + maxW}" y="${VBH - 2}" font-size="9.5" fill="#94A3B8" text-anchor="end">${rows.some((r) => r.value > 0) ? compact(maxVal) : '0원'}</text>`);

  svg.setAttribute('viewBox', `0 0 ${VBW} ${VBH}`);
  svg.setAttribute('aria-label', '항목별 예상 절세액 비교 막대 차트');
  svg.innerHTML = `<desc id="chartDesc">체크카드·현금영수증, 연금저축·IRP, 고향사랑기부 순으로 절세액과 합계를 비교합니다.</desc>` + parts.join('');
}

/* ── 주택자금·보험료·국민성장펀드 렌더 ───────────── */
function renderHousing(base) {
  const h = base.housing;
  const g = base.growth;
  if ($('housingMini')) {
    $('housingMini').innerHTML = `
      <div><span>주택청약 공제</span><strong>${won(h.savingDed)}</strong></div>
      <div><span>전세대출 공제</span><strong>${won(h.jeonseDed)}</strong></div>
      <div><span>주담대 이자 공제</span><strong>${won(h.mortgageDed)}</strong></div>
      <div><span>합산 한도</span><strong>${man(h.cap)}</strong></div>`;
  }
  if ($('housingNote')) {
    const notes = [];
    if ((state.housingSaving || 0) > 0 && !h.savingOk && (state.gross || 0) > 0) notes.push('주택청약은 총급여 7,000만원 이하 무주택 세대주만 받을 수 있어 0원으로 계산했어요.');
    if (h.trimmed > 0) notes.push(`합산 한도(${man(h.cap)})를 넘는 ${won(h.trimmed)}은 공제되지 않았어요.`);
    if (g.trimmed > 0) notes.push(`국민성장펀드는 종합한도에 걸려 ${won(g.trimmed)}이 잘렸어요.`);
    if (base.combined.trimmed > 0) notes.push(`소득공제 종합한도 ${man(COMBINED_DED_CAP)}을 넘어 ${won(base.combined.trimmed)}이 빠졌어요.`);
    if (g.paid > 0) notes.push(`국민성장펀드 ${man(g.paid)} 투자 → 공제액 ${won(g.ded)} (투자금 3,000만원까지 40%, 최대 1,800만원)`);
    $('housingNote').innerHTML = notes.length ? notes.map((n) => '· ' + n).join('<br>') : '해당하는 칸만 채우면 소득공제에 바로 반영돼요.';
  }
  if ($('growthOut')) $('growthOut').textContent = won(g.ded);
}

function renderSticky(withSim, hasInput) {
  const bar = $('stickyBar');
  if (!bar) return;
  bar.hidden = false;
  if (!hasInput) {
    $('barDelta').textContent = '—';
    $('barRefund').textContent = '—';
    return;
  }
  const delta = withSim.total - compute(state, { debit: 0, pension: 0, hometown: 0 }).total;
  $('barDelta').textContent = wonSigned(delta);
  $('barRefund').textContent = withSim.total < 0 ? '−' + compact(Math.abs(withSim.total)) : compact(withSim.total);
}

/* ── 12월 배분안 ─────────────────────────────────── */
function buildPlan(base, s) {
  s = s || state;
  const budget = Math.max(0, (s.budget || 0) * W);
  const plan = { items: [], note: '' };
  if (!(base.gross > 0) || budget <= 0) return plan;

  const usedHome = (s.hometown || 0) * W;
  const segs = [];

  // 이 연봉·공제 조건에서 남은 결정세액(국세)을 0원으로 만드는 연금 상한
  const pensionCap = Math.max(0, base.pension.cap);
  const capLimited = pensionCap < base.pension.room;

  // 고향사랑기부 구간 (rate = 환급 기준, taxRate = 국세 결정세액 기준 — 첫 10만원은 지방세 포함 100%라 국세분은 100/110)
  const hBrackets = [
    { from: 0, to: 100000, rate: 1.0, taxRate: 100 / 110, label: '첫 10만원은 전액 환급' },
    { from: 100000, to: 200000, rate: 0.44, taxRate: 0.40, label: '10~20만원 구간 44%' },
    { from: 200000, to: HOMETOWN_LIMIT, rate: 0.165, taxRate: 0.15, label: '20만원 초과 16.5%' }
  ];
  hBrackets.forEach((b) => {
    const start = Math.max(b.from, usedHome);
    const room = Math.max(0, b.to - start);
    if (room > 0) segs.push({ key: 'hometown', type: '기부', name: '고향사랑기부', rate: b.rate, taxRate: b.taxRate, room, note: b.label, order: b.from });
  });

  // 연금저축·IRP
  const pensionRate = base.gross <= 55000000 ? 0.165 : 0.132;
  if (pensionCap > 0) {
    segs.push({
      key: 'pension', type: '납입', name: '연금저축·IRP', rate: pensionRate, taxRate: base.pension.rate,
      room: pensionCap,
      note: capLimited ? `${man(pensionCap)}까지만 · 그 위는 남은 세금이 없어 공제가 사라져요` : '노후 계좌로 이동',
      order: 3
    });
  }

  // 카드 (이미 문턱을 넘었고 한도가 남았을 때만)
  const cardRoom = Math.max(0, base.card.baseLimit + base.card.addLimit - base.card.ded);
  if (base.card.above && cardRoom > 0) {
    const eps = 100000;
    const gain = compute(s, { debit: eps, pension: 0, hometown: 0 }).total - base.total;
    const rate = gain / eps;
    if (rate > 0.001) {
      segs.push({ key: 'debit', type: '소비', name: '체크카드·현금영수증', rate, taxRate: rate / 1.1, room: Math.min(cardRoom / 0.30, 3000000), note: '결제수단만 바꿔도', order: 4 });
    }
  }

  segs.sort((a, b) => b.rate - a.rate || a.order - b.order);

  let left = budget;
  let taxLeft = Math.max(0, base.determined); // 남은 결정세액(국세) — 이걸 0으로 만드는 데까지만 넣기
  const alloc = { debit: 0, pension: 0, hometown: 0 };
  segs.forEach((seg) => {
    if (left <= 0 || taxLeft < 10000) return;
    const usableRoom = seg.taxRate > 0 ? taxLeft / seg.taxRate : 0;
    let amt = Math.floor(Math.min(left, seg.room, usableRoom) / 10000) * 10000;
    if (amt <= 0) return;
    alloc[seg.key] += amt;
    left -= amt;
    taxLeft = Math.max(0, taxLeft - amt * seg.taxRate);
    plan.items.push({ key: seg.key, name: seg.name, type: seg.type, amount: amt, rate: seg.rate, note: seg.note });
  });

  // 연금 항목 안내는 실제 배분액에 맞춰 — 남은 세금이 먼저 바닥났는지, 900만 한도가 먼저인지
  const pensionItem = plan.items.find((it) => it.key === 'pension');
  if (pensionItem) {
    const endedByTax = taxLeft < 10000 && pensionItem.amount < pensionCap;
    if (endedByTax) pensionItem.note = `${man(pensionItem.amount)}에서 남은 세금이 0원 · 그 위는 공제가 사라져요`;
    else if (capLimited) pensionItem.note = `${man(pensionCap)}까지만 · 그 위는 남은 세금이 없어 공제가 사라져요`;
  }

  plan.alloc = alloc;
  plan.capLimited = capLimited;
  plan.pensionCap = pensionCap;
  plan.taxLeft = taxLeft;
  plan.pensionAllocated = alloc.pension;
  // 단계별 실제 절세액을 순서대로 측정 (세액공제 한도에 걸리면 0원이 될 수 있어요)
  const acc = { debit: 0, pension: 0, hometown: 0 };
  let prev = base.total;
  plan.items.forEach((it) => {
    acc[it.key] += it.amount;
    const now = compute(s, acc).total;
    it.save = now - prev;
    prev = now;
  });
  plan.actual = prev - base.total;

  const notes = [];
  if (base.determined <= 0) {
    notes.push('이미 결정세액이 0원이라 더 넣어도 환급은 늘지 않아요.');
  } else {
    if (capLimited) notes.push(`연금저축·IRP는 이 조건에서 <strong>${man(pensionCap)}</strong>이 상한이에요. 이 금액 이상 넣으면 남은 세금이 없어 공제가 사라져요 (55세까지 묶임).`);
    if (taxLeft < 10000) notes.push('배분한 금액으로 남은 결정세액이 사실상 0원이 돼요. 더 넣어도 환급은 늘지 않아요.');
    else if (left > 0) notes.push(`${won(left)}은 더 넣을 곳이 없어 남았어요.`);
    if (!base.card.above && base.card.minUse > 0) notes.push(`카드는 문턱까지 ${man(base.card.minUse - base.card.total)} 남아서, 지금은 더 써도 공제가 0원이에요.`);
  }
  plan.note = notes.join('<br>');
  return plan;
}

let lastPlan = null;
function renderPlan(base, hasInput) {
  const list = $('planList');
  const btn = $('applyPlan');
  if (!hasInput) {
    list.innerHTML = '<li class="plan-empty">총급여를 입력하면 12월 배분안을 만들어 드려요.</li>';
    btn.disabled = true; lastPlan = null;
    return;
  }
  const plan = buildPlan(base, state);
  lastPlan = plan;
  if (!plan.items.length) {
    const noTax = base.determined <= 0;
    list.innerHTML = '<li class="plan-empty">' + (noTax
      ? '이미 결정세액이 0원이라 더 넣어도 환급은 늘지 않아요.'
      : '넣을 수 있는 한도를 이미 다 채웠어요. 올해는 여기까지!') + '</li>';
    btn.disabled = true;
    btn.textContent = '지금은 더 줄일 세금이 없어요';
    return;
  }
  const rows = [];
  plan.items.forEach((it) => {
    const prev = rows[rows.length - 1];
    if (prev && prev.name === it.name) {
      prev.amount += it.amount;
      prev.save += it.save;
    } else {
      rows.push({ name: it.name, type: it.type, note: it.note, amount: it.amount, save: it.save });
    }
  });
  list.innerHTML = rows.map((it, i) => `
    <li>
      <span class="plan-rank">${i + 1}</span>
      <span class="plan-body"><strong>${it.name}</strong> ${man(it.amount)} ${it.type}<br><span style="color:var(--muted-2);font-size:11px">${it.note}</span></span>
      <span class="plan-save">+${won(Math.max(0, it.save))}</span>
    </li>`).join('') + (plan.note ? `<li class="plan-empty" style="font-size:11.5px">${plan.note}</li>` : '');
  btn.disabled = plan.actual <= 0;
  btn.textContent = plan.actual > 0 ? `이 배분안 적용하면 +${won(plan.actual)}` : '지금은 더 줄일 세금이 없어요';
}

function applyPlan() {
  if (!lastPlan || !lastPlan.alloc) return;
  const base = compute(state, { debit: 0, pension: 0, hometown: 0 });
  const pMax = Math.floor(Math.min(base.pension.room, base.pension.cap) / 100000) * 100000;
  state.sim = {
    debit: Math.min(lastPlan.alloc.debit, 5000000),
    pension: Math.min(lastPlan.alloc.pension, pMax),
    hometown: Math.min(lastPlan.alloc.hometown, 2000000)
  };
  syncSimSliders();
  onChange();
  toast('배분안을 시뮬레이터에 적용했어요');
  $('secSim').scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function syncSimSliders() {
  const map = { simDebit: 'debit', simPension: 'pension', simHometown: 'hometown' };
  Object.entries(map).forEach(([id, key]) => {
    const el = $(id);
    if (!el) return;
    el.value = state.sim[key] || 0;
    paintRange(el);
  });
}

function paintRange(el) {
  const min = Number(el.min || 0), max = Number(el.max || 100);
  const p = max > min ? ((Number(el.value) - min) / (max - min)) * 100 : 0;
  el.style.setProperty('--p', p.toFixed(1) + '%');
}

/* ── 체크리스트 ─────────────────────────────────── */
const CHECKS = [
  { id: 'rent', title: '월세를 내고 있어요', tag: '최대 170만원', link: '#secDeduct', desc: '총급여 8,000만원 이하 무주택 세대주(요건 충족 시 세대원·배우자)라면 월세의 15~17%. 계약서 주소와 주민등록 주소가 같아야 해요.' },
  { id: 'family', title: '부양가족이 있어요', tag: '1인 150만원', link: '#secBasic', desc: '부모·배우자·자녀를 기본공제에 올리면 1명당 150만원이 과세표준에서 빠져요. 70세 이상은 +100만원, 장애인은 +200만원.' },
  { id: 'pension', title: '연금저축·IRP에 넣었어요', tag: '최대 148.5만원', link: '#secDeduct', desc: '연금저축 600만원, IRP 합산 900만원까지. 총급여 5,500만원 이하면 16.5%, 넘으면 13.2%를 돌려받아요.' },
  { id: 'hometown', title: '고향사랑기부를 했어요', tag: '10만원 100%', link: '#secDeduct', desc: '10만원까지는 낸 만큼 전액, 20만원까지는 44%, 그 위는 16.5% 세액공제. 답례품 30%까지 받아요.' },
  { id: 'medical', title: '병원비를 많이 냈어요', tag: '3% 초과분 15%', link: '#secDeduct', desc: '총급여의 3%를 넘는 의료비는 15% 세액공제. 안경·보청기, 산후조리원, 난임 시술(30%)도 포함돼요.' },
  { id: 'edu', title: '자녀 학원·학교 비용이 있어요', tag: '15%', link: '#secDeduct', desc: '초·중·고 교육비와 대학 등록금은 15%. 2026년부터 초등 1·2학년 예체능 학원비도 포함돼요.' },
  { id: 'donation', title: '기부를 했어요', tag: '15%', link: '#secDeduct', desc: '일반 기부금은 1,000만원까지 15%, 넘는 금액은 30% 세액공제. 정치자금·종교단체는 별도 한도가 있어요.' },
  { id: 'housing', title: '주택청약저축에 넣고 있어요', tag: '납입액 40%', link: '#secHousing', desc: '총급여 7,000만원 이하 무주택 세대주는 연 납입액의 40%(공제액 최대 300만원)를 소득공제 받아요. 전세대출 이자·주담대 이자와 합쳐 400만원까지예요.' },
  { id: 'jeonse', title: '전세자금대출·주담대 이자를 내고 있어요', tag: '최대 2,000만원', link: '#secHousing', desc: '전세대출 원리금은 40%(청약과 합쳐 400만원), 주담대 이자는 조건에 따라 최대 2,000만원까지 소득공제돼요. 12월 31일 현재 2주택이면 주담대는 0원이에요.' },
  { id: 'fund', title: '국민성장펀드에 투자했어요', tag: '최대 1,800만원', link: '#secHousing', desc: '전용계좌로 3년 이상 투자하면 투자금 3,000만원까지 40%, 최대 1,800만원을 소득공제해요. 납입증명서를 회사에 내야 해요.' },
  { id: 'insurance', title: '보장성 보험료를 내고 있어요', tag: '최대 12만원', link: '#secHousing', desc: '보장성보험료는 연 100만원까지 12%, 장애인전용은 15% 세액공제돼요. 저축성·만기환급형 보험은 빠져요.' },
  { id: 'married', title: '올해 결혼했어요', tag: '50만원', link: '#secBasic', desc: '2026년 12월 31일까지 혼인신고하면 평생 1회 50만원 세액공제. 올해가 마지막이에요.' },
  { id: 'birth', title: '아이가 태어났어요', tag: '30~70만원', link: '#secBasic', desc: '출산·입양 세액공제는 첫째 30만원, 둘째 50만원, 셋째 이상 70만원이에요.' },
  { id: 'card', title: '카드 문턱을 못 넘었어요', tag: '0원 vs 30%', link: '#secCard', desc: '총급여의 25%를 넘지 못하면 카드 소득공제는 0원이에요. 남은 12월은 체크카드·현금영수증으로 쓰는 게 유리해요.' },
  { id: 'docs', title: '회사에 낼 서류를 챙겼어요', tag: '필수', link: '#secGuide', desc: '월세는 계약서 사본·주민등록등본·이체 내역, 의료비·교육비는 결제 내역. 1월 중순 제출 기한을 놓치지 마세요.' }
];

function renderChecklist() {
  const box = $('checklist');
  box.innerHTML = CHECKS.map((c) => `
    <label class="check-item">
      <input type="checkbox" data-check="${c.id}" ${state.checks[c.id] ? 'checked' : ''} />
      <span class="ci-body">
        <h3>${c.title} <span class="ci-tag">${c.tag}</span></h3>
        <p>${c.desc}</p>
        <a class="ci-link" href="${c.link}">입력하러 가기 ›</a>
      </span>
    </label>`).join('');
  box.querySelectorAll('input[data-check]').forEach((el) => {
    el.addEventListener('change', () => {
      state.checks[el.dataset.check] = el.checked;
      save();
    });
  });
  box.querySelectorAll('a.ci-link').forEach((a) => {
    a.addEventListener('click', (e) => {
      e.preventDefault();
      const t = document.querySelector(a.getAttribute('href'));
      if (t) t.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  });
}

/* ── 기타 ─────────────────────────────────────────── */
let toastTimer = null;
function toast(msg) {
  const el = $('toast');
  el.textContent = msg;
  el.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { el.hidden = true; }, 2200);
}

function renderDday() {
  const el = $('dday');
  if (!el) return;
  const today = nowKST();
  if (today.getMonth() === 11) {
    const end = new Date(today.getFullYear(), 11, 31);
    const days = Math.round((end - today) / 86400000);
    el.textContent = days > 1 ? `12월 31일까지 ${days}일` : days === 1 ? '12월 31일까지 1일' : days === 0 ? '오늘이 연말정산 마지막 날' : '연말정산 마감';
  }
}

function nowKST() {
  // 기기 시계가 달라도 한국 시간 기준 날짜를 써요
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Seoul', year: 'numeric', month: '2-digit', day: '2-digit'
  }).format(new Date());
  const [y, m, d] = parts.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

window.YE = {
  compute: (sim) => compute(state, sim || { debit: 0, pension: 0, hometown: 0 }),
  computeOn: (s, sim) => compute(s, sim || null),
  getState: () => state,
  setState: (patch) => { Object.assign(state, patch); save(); },
  render: () => render(),
  notify: () => { save(); render(); },
  nowKST,
  won, wonSigned, compact, man, pct,
  constants: { PENSION_LIMIT, SAVINGS_LIMIT, RENT_LIMIT, HOMETOWN_LIMIT, HOUSING_SAVE_CAP, HOUSING_COMBINED, MORTGAGE_LIMITS, INSURANCE_CAP, COMBINED_DED_CAP, NPS_CAP_MONTHLY },
  withheldEstimate,
  toast
};

/* ── 시작 ─────────────────────────────────────────── */
document.addEventListener('DOMContentLoaded', () => {
  initInputs();
  renderDday();
  render();
  // 폰트 로드 후 숫자 폭 재계산
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => render());
  document.dispatchEvent(new CustomEvent('ye:ready'));

  // 오프라인에서도 열리도록 앱 껍데기 캐시
  if ('serviceWorker' in navigator && location.protocol === 'https:') {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('./sw.js').catch(() => {});
    });
  }
});
