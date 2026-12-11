/* REFLEX DUEL — game math & judgement engine
   Authored by ChatGPT (GPT-6.2) on 2026-12-11, retrieved from
   chatgpt.com/c/6b1bc185-4ccc-83ec-ae94-41f501902175
   Integrated verbatim by the orchestrator; only trailing hooks were added
   in app.js (UI layer), not inside this class. */
class RoundEngine {
  static CONFIG = Object.freeze({
    rounds: 5,
    waitMin: 1200,
    waitMax: 3500,
    minRT: 80,
    timeout: 5000,
    maxFaults: 5,
    median: 273,
    sigma: 0.23,
    precisionTarget: 1000,
    precisionTolerance: 500
  });

  constructor(onState = () => {}, target = document) {
    this.c = RoundEngine.CONFIG;
    this.onState = onState;
    this.target = target;
    this.state = "idle";
    this.mode = "reaction";
    this.timer = null;
    this.raf = null;
    this.token = 0;
    this.signalAt = 0;
    this.records = [];
    this.inputs = [];
    this.methods = new Set();
    this.flags = new Set();
    this.faults = 0;
    this.falseStarts = 0;

    this.pointerHandler = e => this.input(e);
    this.keyHandler = e => {
      if (e.code !== "Space" || e.repeat) return;
      if (e.target?.closest?.(
        "input,textarea,select,button,[contenteditable]"
      )) return;
      if (["idle", "finished", "aborted"].includes(this.state))
        return;
      e.preventDefault();
      this.input(e);
    };
    this.visibilityHandler = () => {
      if (document.hidden &&
          ["waiting", "signal", "arming", "retry"]
            .includes(this.state)) {
        this.clear();
        this.emit("paused", { reason: "hidden" });
      } else if (!document.hidden && this.state === "paused") {
        this.next();
      }
    };

    target.addEventListener("pointerdown", this.pointerHandler);
    document.addEventListener("keydown", this.keyHandler);
    document.addEventListener(
      "visibilitychange", this.visibilityHandler
    );
  }

  // Publish state without coupling to UI.
  emit(state, extra = {}) {
    this.state = state;
    this.onState({
      state,
      mode: this.mode,
      round: Math.min(this.records.length + 1, this.c.rounds),
      total: this.c.rounds,
      records: [...this.records],
      faults: this.faults,
      falseStarts: this.falseStarts,
      ...extra
    });
  }

  // Cancel pending callbacks and invalidate stale work.
  clear() {
    clearTimeout(this.timer);
    cancelAnimationFrame(this.raf);
    this.token++;
  }

  start(mode = "reaction") {
    if (!["reaction", "precision"].includes(mode))
      throw new Error("Invalid mode");
    this.clear();
    this.mode = mode;
    this.records = [];
    this.inputs = [];
    this.methods.clear();
    this.flags.clear();
    this.faults = 0;
    this.falseStarts = 0;
    this.next();
  }

  // Generate a uniform random delay using browser entropy.
  randomWait() {
    const a = new Uint32Array(1);
    crypto.getRandomValues(a);
    return this.c.waitMin +
      (a[0] / 4294967296) *
      (this.c.waitMax - this.c.waitMin);
  }

  next() {
    this.clear();
    if (this.records.length >= this.c.rounds)
      return this.finish();
    if (document.hidden)
      return this.emit("paused");

    const token = this.token;
    this.emit("waiting");

    this.timer = setTimeout(() => {
      if (token !== this.token || document.hidden) return;
      this.emit("arming");

      // Align signal onset with the rendering cycle.
      this.raf = requestAnimationFrame(() => {
        if (token !== this.token || document.hidden) return;
        this.signalAt = performance.now();
        this.emit("signal", { signalAt: this.signalAt });

        if (token !== this.token) return;
        this.timer = setTimeout(() => {
          if (token === this.token) this.invalid("timeout");
        }, this.c.timeout);
      });
    }, this.randomWait());
  }

  input(e) {
    if (!["waiting", "arming", "signal"]
          .includes(this.state)) return;
    if (document.hidden || e.repeat) return;
    if (e.type === "pointerdown" &&
        (!e.isPrimary || e.button !== 0)) return;

    if (!e.isTrusted) {
      this.flags.add("synthetic_event");
      return;
    }

    // Use event time to reduce handler scheduling bias.
    const now = performance.now();
    let t = e.timeStamp;
    if (!Number.isFinite(t) || t <= 0 ||
        t > now + 1 || now - t > 10000) t = now;

    this.inputs.push(t);

    if (this.state !== "signal" || t < this.signalAt) {
      this.falseStarts++;
      return this.invalid("false_start");
    }

    const ms = t - this.signalAt;
    if (ms < this.c.minRT) return this.invalid("too_fast");
    if (ms > this.c.timeout) return this.invalid("timeout");

    this.methods.add(
      e.type === "keydown" ? "keyboard" :
      e.pointerType || "mouse"
    );

    this.clear();
    this.records.push(ms);
    const token = this.token;
    this.emit("round_result", {
      ms,
      error: this.mode === "precision"
        ? ms - this.c.precisionTarget : null
    });

    if (token !== this.token) return;
    if (this.records.length === this.c.rounds)
      return this.finish();

    this.timer = setTimeout(() => {
      if (token === this.token) this.next();
    }, 700);
  }

  // Invalid attempts do not consume a valid round.
  invalid(reason) {
    this.clear();
    this.faults++;
    if (this.faults >= this.c.maxFaults)
      return this.emit("aborted", { reason });

    const token = this.token;
    this.emit("retry", { reason });
    this.timer = setTimeout(() => {
      if (token === this.token) this.next();
    }, 900);
  }

  static mean(a) {
    return a.reduce((s, x) => s + x, 0) / a.length;
  }

  static sd(a) {
    const m = this.mean(a);
    return Math.sqrt(this.mean(a.map(x => (x - m) ** 2)));
  }

  // Standard normal CDF approximation.
  static cdf(z) {
    const x = Math.abs(z);
    const t = 1 / (1 + 0.2316419 * x);
    const d = Math.exp(-x * x / 2) / Math.sqrt(2 * Math.PI);
    const p = 1 - d * t * (
      0.319381530 + t * (-0.356563782 +
      t * (1.781477937 + t * (-1.821255978 +
      t * 1.330274429)))
    );
    return z >= 0 ? p : 1 - p;
  }

  static percentile(ms) {
    if (!Number.isFinite(ms) || ms <= 0) return null;
    const { median, sigma } = this.CONFIG;
    return 100 * this.cdf(Math.log(ms / median) / sigma);
  }

  static tier(p) {
    const limits = [1, 5, 15, 35, 60, 85, 100];
    return 7 - limits.findIndex(x => p <= x);
  }

  // Heuristics indicate suspicion, not proof of cheating.
  audit() {
    const r = this.records;
    if (RoundEngine.sd(r) < 3)
      this.flags.add("low_variance");
    if (r.filter(x => x < 100).length >= 2)
      this.flags.add("repeated_ultrafast");

    const counts = {};
    for (const x of r) {
      const k = Math.round(x);
      counts[k] = (counts[k] || 0) + 1;
      if (counts[k] >= 4) this.flags.add("identical_rt");
    }

    const gaps = this.inputs.slice(1)
      .map((x, i) => x - this.inputs[i]);
    for (let i = 0; i <= gaps.length - 4; i++) {
      const g = gaps.slice(i, i + 4);
      if (Math.min(...g) > 0 &&
          Math.max(...g) - Math.min(...g) <= 2)
        this.flags.add("regular_intervals");
    }
    if (this.methods.size > 1)
      this.flags.add("mixed_input");
  }

  finish() {
    this.clear();
    this.audit();
    const r = this.records;
    const average = RoundEngine.mean(r);
    const precision = this.mode === "precision";
    const errors = r.map(x => Math.abs(
      x - this.c.precisionTarget
    ));
    const mae = RoundEngine.mean(errors);
    const top = precision ? null :
      RoundEngine.percentile(average);

    // Precision score is linear in mean absolute error.
    const score = Math.max(0, Math.min(100,
      100 * (1 - mae / this.c.precisionTolerance)
    ));

    this.emit("finished", {
      average,
      best: precision ? r[errors.indexOf(Math.min(...errors))]
                      : Math.min(...r),
      sd: RoundEngine.sd(r),
      top,
      topLabel: top === null ? null :
        top < 0.1 ? "<0.1%" : `${top.toFixed(1)}%`,
      tier: top === null ? null : RoundEngine.tier(top),
      precisionError: precision ? mae : null,
      precisionScore: precision ? Math.round(score * 10) / 10 : null,
      inputMethod: [...this.methods].join("+"),
      flags: [...this.flags],
      rankedEligible: this.flags.size === 0
    });
  }

  stop() {
    this.clear();
    this.emit("idle");
  }

  destroy() {
    this.stop();
    this.target.removeEventListener("pointerdown", this.pointerHandler);
    document.removeEventListener("keydown", this.keyHandler);
    document.removeEventListener(
      "visibilitychange", this.visibilityHandler
    );
  }
}
