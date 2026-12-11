/* BREATHE CHECK — burnout & sleep risk scoring engine
   Score model, item weights, truncated-normal percentile and tier logic authored by
   ChatGPT (GPT-6.2) on 2026-12-11, chatgpt.com/c/6b1bf672-d4b4-83ee-9c10-0a17fdd20a7c.
   The orchestrator adapted the 7-item / 5-tier draft to the 5-item / 15-point flow and
   the 4 risk tiers fixed by the Muse AI design spec (2026-12-11), which is the latest
   design revision. Weights, reverse scoring, axis split, flags and the percentile maths
   are ChatGPT's; item count and tier bands follow the design spec.
   Not a clinical instrument. Percentiles come from an unvalidated reference distribution. */
class BurnoutEngine {
  static VERSION = "1.1.0";

  static DISCLAIMER_KEYS = ["disclaimer"];

  static CONFIG = {
    maxPerItem: 3,
    driverThreshold: 66,
    highRiskThreshold: 75,
    percentileFloor: 0.1,
    decimals: 0
  };

  /* Reference distribution for the displayed percentile. Anchors are (risk index 0-100 -> top %)
     pairs. ChatGPT's truncated-normal model was the starting point, but the four tier labels in the
     design spec each carry a share (안정 하위 20%, 주의 상위 38%, 고위험 상위 18%, 긴급 상위 7%),
     so the anchors were fitted to those labels and interpolated inside each band.
     Unvalidated: this is a service reference, not a measured population survey. */
  static DISTRIBUTIONS = {
    KR: {
      mu: 45, sigma: 24, min: 0, max: 100, validated: false, source: "design-anchors-v1",
      anchors: [[0, 99], [26.7, 79], [33.3, 38], [46.7, 19], [53.3, 18], [73.3, 8], [80, 7], [100, 2]]
    },
    GLOBAL: {
      mu: 45, sigma: 24, min: 0, max: 100, validated: false, source: "design-anchors-v1",
      anchors: [[0, 99], [26.7, 79], [33.3, 38], [46.7, 19], [53.3, 18], [73.3, 8], [80, 7], [100, 2]]
    }
  };

  /* Tiers follow the Muse AI design spec: total 0-15, four bands. */
  static TIERS = [
    { level: 1, key: "tier1", min: 0, max: 4, color: "#34D399" },
    { level: 2, key: "tier2", min: 5, max: 7, color: "#FBBF24" },
    { level: 3, key: "tier3", min: 8, max: 11, color: "#FB923C" },
    { level: 4, key: "tier4", min: 12, max: 15, color: "#F87171" }
  ];

  /* Five items. answers are option indexes 0-3.
     burnout axis: q1 + q2 + q5(reversed) -> 0-9;  sleep axis: q3 + q4 -> 0-6.
     q3 is an interval item: its option index already is the risk points (0-3). */
  static QUESTIONS = [
    { id: "q1", axis: "burnout", reverse: false, points: [0, 1, 2, 3] },
    { id: "q2", axis: "burnout", reverse: false, points: [0, 1, 2, 3] },
    { id: "q3", axis: "sleep",   reverse: false, points: [0, 1, 2, 3] },
    { id: "q4", axis: "sleep",   reverse: false, points: [0, 1, 2, 3] },
    { id: "q5", axis: "burnout", reverse: true,  points: [0, 1, 2, 3] }
  ];

  constructor({ questions = BurnoutEngine.QUESTIONS, distributions = {}, config = {} } = {}) {
    this.questions = questions.map(q => ({ ...q, points: [...q.points] }));
    this.config = { ...BurnoutEngine.CONFIG, ...config };
    this.distributions = {
      KR: { ...BurnoutEngine.DISTRIBUTIONS.KR, ...(distributions.KR || {}) },
      GLOBAL: { ...BurnoutEngine.DISTRIBUTIONS.GLOBAL, ...(distributions.GLOBAL || {}) }
    };
    this.validateConfig();
  }

  validateConfig() {
    const ids = new Set();
    const axes = { burnout: 0, sleep: 0 };
    for (const q of this.questions) {
      if (!q.id || ids.has(q.id)) throw new Error("duplicate item id");
      ids.add(q.id);
      if (!["burnout", "sleep"].includes(q.axis)) throw new Error("bad axis: " + q.id);
      if (!Array.isArray(q.points) || q.points.length !== 4 ||
          q.points.some(p => !Number.isFinite(p) || p < 0 || p > this.config.maxPerItem)) {
        throw new Error("bad points: " + q.id);
      }
      axes[q.axis] += 1;
    }
    if (!axes.burnout || !axes.sleep) throw new Error("both axes need items");
    for (const d of Object.values(this.distributions)) {
      if (!Number.isFinite(d.mu) || !Number.isFinite(d.sigma) || d.sigma <= 0) {
        throw new Error("bad distribution");
      }
    }
  }

  clamp(v, min = 0, max = 100) { return Math.max(min, Math.min(max, v)); }

  /* Abramowitz-Stegun erf approximation (ChatGPT). */
  erf(x) {
    const sign = x < 0 ? -1 : 1;
    x = Math.abs(x);
    const a1 = 0.254829592, a2 = -0.284496736, a3 = 1.421413741,
          a4 = -1.453152027, a5 = 1.061405429, p = 0.3275911;
    const t = 1 / (1 + p * x);
    const y = 1 - (((((a5 * t + a4) * t) + a3) * t + a2) * t + a1) * t * Math.exp(-x * x);
    return sign * y;
  }

  normalCDF(z) { return this.clamp(0.5 * (1 + this.erf(z / Math.SQRT2)), 0, 1); }

  /* Percentile of risk: share of the reference group below this risk index. */
  getPercentile(score, region = "KR") {
    const d = this.distributions[region] || this.distributions.KR;
    const x = this.clamp(score, d.min, d.max);
    const a = d.anchors;
    if (!Array.isArray(a) || a.length < 2) {
      const lower = this.normalCDF((d.min - d.mu) / d.sigma);
      const upper = this.normalCDF((d.max - d.mu) / d.sigma);
      const current = this.normalCDF((x - d.mu) / d.sigma);
      return Math.round(this.clamp((1 - (current - lower) / (upper - lower)) * 100, this.config.percentileFloor, 100) * 10) / 10;
    }
    let top = a[a.length - 1][1];
    for (let i = 0; i < a.length - 1; i++) {
      const [x0, y0] = a[i], [x1, y1] = a[i + 1];
      if (x <= x1) {
        const t = x1 === x0 ? 1 : (x - x0) / (x1 - x0);
        top = y0 + (y1 - y0) * this.clamp(t, 0, 1);
        break;
      }
    }
    return Math.round(this.clamp(top, this.config.percentileFloor, 100) * 10) / 10;
  }

  getTier(total) {
    const tier = [...BurnoutEngine.TIERS].reverse().find(t => total >= t.min) || BurnoutEngine.TIERS[0];
    return { ...tier };
  }

  /* answers: { q1:0..3, q2:.., q3:.., q4:.., q5:.. } — a missing answer throws, never 0. */
  compute(answers) {
    if (!answers || typeof answers !== "object" || Array.isArray(answers)) {
      throw new TypeError("answers object required");
    }
    const sums = { burnout: 0, sleep: 0 };
    const maxes = { burnout: 0, sleep: 0 };
    const details = [];

    for (const q of this.questions) {
      if (!Object.prototype.hasOwnProperty.call(answers, q.id)) {
        throw new RangeError("missing answer: " + q.id);
      }
      const raw = answers[q.id];
      const index = Number(raw);
      if (!Number.isInteger(index) || index < 0 || index >= q.points.length) {
        throw new RangeError("bad answer: " + q.id);
      }
      let points = q.points[index];
      if (q.reverse) points = this.config.maxPerItem - points;
      sums[q.axis] += points;
      maxes[q.axis] += this.config.maxPerItem;
      details.push({ id: q.id, axis: q.axis, answer: index, points });
    }

    const burnoutRaw = sums.burnout;
    const sleepRaw = sums.sleep;
    const total = burnoutRaw + sleepRaw;
    const totalMax = maxes.burnout + maxes.sleep;

    const burnout = Math.round((burnoutRaw / maxes.burnout) * 100);
    const sleep = Math.round((sleepRaw / maxes.sleep) * 100);
    const overall = Math.round((total / totalMax) * 100);

    const tier = this.getTier(total);

    /* Drivers: items that are most responsible for the risk, in axis-weighted share. */
    const drivers = details
      .filter(d => d.points >= 2)
      .map(d => ({
        id: d.id,
        axis: d.axis,
        points: d.points,
        share: Math.round((d.points / (maxes[d.axis] || 1)) * 100)
      }))
      .sort((a, b) => b.points - a.points || a.id.localeCompare(b.id))
      .slice(0, 2);

    const flags = [];
    const byId = id => details.find(d => d.id === id);
    if (burnout >= this.config.highRiskThreshold) flags.push({ code: "HIGH_BURNOUT", severity: "high" });
    if (sleep >= this.config.highRiskThreshold) flags.push({ code: "HIGH_SLEEP_RISK", severity: "high" });
    if (byId("q3") && byId("q3").points === 3) flags.push({ code: "SHORT_SLEEP", severity: "high" });
    if (byId("q1") && byId("q1").points === 3 && byId("q2") && byId("q2").points === 3) {
      flags.push({ code: "EXHAUSTION_AND_CYNICISM", severity: "warning" });
    }
    if (byId("q4") && byId("q4").points === 3) flags.push({ code: "SLEEP_ONSET", severity: "warning" });
    if (!this.distributions.KR.validated) flags.push({ code: "UNVALIDATED_PERCENTILE", severity: "info" });

    return {
      burnout,
      sleep,
      overall,
      total,
      totalMax,
      burnoutRaw,
      burnoutMax: maxes.burnout,
      sleepRaw,
      sleepMax: maxes.sleep,
      tier,
      percentileKR: this.getPercentile(overall, "KR"),
      percentileGlobal: this.getPercentile(overall, "GLOBAL"),
      drivers,
      flags,
      details
    };
  }

  static selfTest() {
    const e = new BurnoutEngine();
    const best = { q1: 0, q2: 0, q3: 0, q4: 0, q5: 3 };
    const worst = { q1: 3, q2: 3, q3: 3, q4: 3, q5: 0 };
    const mid = { q1: 2, q2: 1, q3: 2, q4: 2, q5: 2 };
    const a = e.compute(best), b = e.compute(worst), c = e.compute(mid);
    const ok = (cond, msg) => { if (!cond) throw new Error(msg); };
    ok(a.total === 0 && a.tier.level === 1, "best case");
    ok(a.percentileKR >= 95 && a.percentileKR <= 100, "best percentile");
    ok(b.total === 15 && b.tier.level === 4, "worst case");
    ok(b.overall === 100, "worst overall");
    ok(c.total === 2 + 1 + 2 + 2 + 1, "mid total");
    ok(c.burnoutRaw === 4 && c.sleepRaw === 4, "mid axes");
    let threw = false;
    try { e.compute({ q1: 1 }); } catch (_) { threw = true; }
    ok(threw, "missing answer must throw");
    let prev = 101;
    for (let s = 0; s <= 100; s++) {
      const p = e.getPercentile(s, "KR");
      ok(p <= prev, "monotonic percentile");
      prev = p;
    }
    return { passed: true, best: a, worst: b, mid: c };
  }
}

if (typeof globalThis !== "undefined") globalThis.BurnoutEngine = BurnoutEngine;
