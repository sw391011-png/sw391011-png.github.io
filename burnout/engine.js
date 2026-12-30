/* BREATHE CHECK — unvalidated 5-item reflection score, not clinical screening. */
class BurnoutEngine {
  static VERSION = "1.2.0";

  static DISCLAIMER_KEYS = ["disclaimer"];

  static CONFIG = {
    maxPerItem: 3,
    driverThreshold: 66,
    highRiskThreshold: 75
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

  constructor({ questions = BurnoutEngine.QUESTIONS, config = {} } = {}) {
    this.questions = questions.map(q => ({ ...q, points: [...q.points] }));
    this.config = { ...BurnoutEngine.CONFIG, ...config };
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
      const index = raw;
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
    ok(b.total === 15 && b.tier.level === 4, "worst case");
    ok(b.overall === 100, "worst overall");
    ok(c.total === 2 + 1 + 2 + 2 + 1, "mid total");
    ok(c.burnoutRaw === 4 && c.sleepRaw === 4, "mid axes");
    let threw = false;
    try { e.compute({ q1: 1 }); } catch (_) { threw = true; }
    ok(threw, "missing answer must throw");
    return { passed: true, best: a, worst: b, mid: c };
  }
}

if (typeof globalThis !== "undefined") globalThis.BurnoutEngine = BurnoutEngine;
