/* BREATHE CHECK — app layer
   Flow, 20-second quiz, result render, 1080x1350 card, share link and the 1-minute
   recovery runner. Engine math: engine.js (ChatGPT). Copy: i18n.js (Claude).
   Design tokens/layout: Muse AI spec. Orchestrated and integrated 2026-12-11. */
(function () {
  "use strict";

  var I18N = window.BC_I18N || {};
  var engine = new BurnoutEngine();
  var $ = function (id) { return document.getElementById(id); };
  var KEY = { lang: "bc_lang", theme: "bc_theme", prog: "bc_progress", res: "bc_result", done: "bc_recovered" };

  var state = {
    lang: "ko",
    answers: {},
    step: 0,
    startAt: 0,
    quizMs: 0,
    result: null,
    recovered: false,
    rival: null,
    timerId: null,
    breath: null,
    eye: null
  };

  var QUESTIONS = ["q1", "q2", "q3", "q4", "q5"];
  var isQ3 = function (i) { return i === 2; };

  /* ---------------- storage (device only) ---------------- */
  function store(kind, key, val) {
    try {
      var s = window[kind];
      if (val === undefined) return s.getItem(key);
      s.setItem(key, val);
    } catch (e) { return null; }
  }
  function drop(kind, key) { try { window[kind].removeItem(key); } catch (e) {} }

  /* ---------------- i18n ---------------- */
  function pack() { return I18N[state.lang] || I18N.ko || {}; }
  function t(key, vars) {
    var s = pack()[key];
    if (s === undefined) s = (I18N.en && I18N.en[key]) || (I18N.ko && I18N.ko[key]) || key;
    if (vars) {
      Object.keys(vars).forEach(function (k) {
        s = s.replace(new RegExp("\\{" + k + "\\}", "g"), vars[k]);
      });
    }
    return s;
  }
  function applyI18n() {
    document.documentElement.lang = state.lang === "zh" ? "zh-Hans" : state.lang;
    var nodes = document.querySelectorAll("[data-i18n]");
    for (var i = 0; i < nodes.length; i++) {
      var key = nodes[i].getAttribute("data-i18n");
      nodes[i].textContent = t(key);
    }
    document.title = t("metaTitle");
    var md = document.querySelector('meta[name="description"]');
    if (md) md.setAttribute("content", t("metaDesc"));
    $("lang").value = state.lang;
    renderQuiz();
    if (state.rival) renderRivalBanner();
    if (state.result) renderResult();
    if (!$("recoverScreen").hidden) syncRecoverCopy();
  }

  function pickLang() {
    var q = new URLSearchParams(location.search).get("lang");
    var saved = store("localStorage", KEY.lang);
    var cand = (q || saved || "ko").toLowerCase();
    if (!I18N[cand]) cand = "ko";
    return cand;
  }

  /* ---------------- theme ---------------- */
  function pickTheme() {
    var saved = store("localStorage", KEY.theme);
    if (saved === "dark" || saved === "light") return saved;
    var h = new Date().getHours();
    return (h >= 21 || h < 7) ? "dark" : "light";
  }
  function setTheme(mode) {
    document.documentElement.setAttribute("data-theme", mode);
    $("themeBtn").textContent = mode === "dark" ? "☀️" : "🌙";
    $("themeBtn").setAttribute("aria-pressed", mode === "dark" ? "true" : "false");
    store("localStorage", KEY.theme, mode);
    var m = document.querySelector('meta[name="theme-color"]');
    if (m) m.setAttribute("content", mode === "dark" ? "#0A0F1E" : "#F6F7FB");
  }

  /* ---------------- screens ---------------- */
  function show(id) {
    ["startScreen", "quizScreen", "resultScreen"].forEach(function (s) {
      $(s).hidden = (s !== id);
    });
    if (id !== "startScreen") window.scrollTo({ top: 0, behavior: "auto" });
  }

  /* ---------------- rival (comparison link) ---------------- */
  function readRival() {
    var p = new URLSearchParams(location.search);
    if (!p.has("score")) return null;
    var score = Number(p.get("score"));
    if (!isFinite(score)) return null;
    score = Math.max(0, Math.min(15, Math.round(score)));
    var lvl = Number(p.get("tier"));
    var tier = BurnoutEngine.TIERS.filter(function (x) { return x.level === lvl; })[0] ||
      engine.getTier(score);
    var b = Number(p.get("b")), s = Number(p.get("s"));
    return {
      score: score,
      tier: tier,
      burnout: isFinite(b) ? Math.max(0, Math.min(100, Math.round(b))) : null,
      sleep: isFinite(s) ? Math.max(0, Math.min(100, Math.round(s))) : null
    };
  }
  function renderRivalBanner() {
    if (!state.rival) return;
    var el = $("challengeBanner");
    var pct = engine.getPercentile(Math.round(state.rival.score / 15 * 100), "KR");
    if (state.rival.tier.level === 1) pct = Math.max(1, Math.round(100 - pct));
    el.innerHTML = "";
    var txt = document.createElement("span");
    txt.innerHTML = t("rivalBanner", {
      score: state.rival.score, tier: t(state.rival.tier.key + "Name"), pct: fmtPct(pct)
    }) + ' <small class="est-inline">(' + t("estNote") + ")</small>";
    var btn = document.createElement("button");
    btn.type = "button";
    btn.className = "prev-btn";
    btn.style.marginLeft = "auto";
    btn.textContent = t("rivalGo");
    btn.addEventListener("click", startQuiz);
    el.appendChild(txt);
    el.appendChild(btn);
    el.hidden = false;
  }
  function fmtPct(p) {
    if (p >= 10) return String(Math.round(p));
    if (p >= 1) return p.toFixed(1);
    return p.toFixed(1);
  }

  /* ---------------- quiz ---------------- */
  function optionLabel(i, idx) {
    if (isQ3(i)) return t("q3opt" + idx);
    return t("opt" + idx);
  }
  function renderQuiz() {
    if ($("quizScreen").hidden) return;
    var i = state.step;
    $("stepNow").textContent = String(i + 1);
    $("qText").textContent = t(QUESTIONS[i]);
    var box = $("opts");
    box.innerHTML = "";
    for (var k = 0; k < 4; k++) {
      (function (idx) {
        var b = document.createElement("button");
        b.type = "button";
        b.className = "opt" + (state.answers[QUESTIONS[i]] === idx ? " sel" : "");
        b.setAttribute("role", "radio");
        b.setAttribute("aria-checked", state.answers[QUESTIONS[i]] === idx ? "true" : "false");
        var span = document.createElement("span");
        span.textContent = optionLabel(i, idx);
        var key = document.createElement("span");
        key.className = "key";
        key.textContent = String(idx + 1);
        b.appendChild(span);
        b.appendChild(key);
        b.addEventListener("click", function () { answer(i, idx); });
        box.appendChild(b);
      })(k);
    }
    $("prevBtn").disabled = i === 0;
    var segs = $("segBar").children;
    for (var s = 0; s < segs.length; s++) {
      segs[s].className = s < i ? "done" : (s === i ? "on" : "");
    }
  }

  function startQuiz(resume) {
    if (!resume) {
      state.step = 0;
      state.answers = {};
      drop("localStorage", KEY.prog);
      drop("localStorage", KEY.res);
      state.recovered = false;
      store("localStorage", KEY.done, "0");
      store("localStorage", KEY.prog, JSON.stringify({ answers: {}, step: 0, at: Date.now() }));
    }
    state.requestedAt = Date.now();
    show("quizScreen");
    renderQuiz();
    tickRing();
    $("recoverScreen").hidden = true;
    document.body.style.overflow = "";
  }

  function answer(i, idx) {
    state.answers[QUESTIONS[i]] = idx;
    store("localStorage", KEY.prog, JSON.stringify({ answers: state.answers, step: i + 1, at: Date.now() }));
    var btn = $("opts").children[idx];
    if (btn) btn.classList.add("sel");
    setTimeout(function () {
      if (i + 1 < QUESTIONS.length) {
        state.step = i + 1;
        renderQuiz();
      } else {
        finishQuiz();
      }
    }, 250);
  }

  function prev() {
    if (state.step > 0) { state.step--; renderQuiz(); }
  }

  function tickRing() {
    clearInterval(state.timerId);
    var total = 20000;
    var started = Date.now();
    var C = 2 * Math.PI * 18;
    state.timerId = setInterval(function () {
      var left = Math.max(0, total - (Date.now() - started));
      var frac = left / total;
      $("ringProg").setAttribute("stroke-dashoffset", String(C * (1 - frac)));
      $("ringVal").textContent = String(Math.ceil(left / 1000));
      $("quizTimerLbl").textContent = Math.ceil(left / 1000) + "″";
      if (left <= 0) {
        clearInterval(state.timerId);
        $("ringProg").style.stroke = "var(--muted)";
      }
    }, 120);
  }

  function finishQuiz() {
    clearInterval(state.timerId);
    state.quizMs = Date.now() - (state.requestedAt || Date.now());
    show("resultScreen");
    $("quizScreen").hidden = true;
    $("analyzing").hidden = false;
    setTimeout(function () {
      try {
        state.result = engine.compute(state.answers);
      } catch (e) {
        $("analyzing").hidden = true;
        show("quizScreen");
        return;
      }
      store("localStorage", KEY.res, JSON.stringify({
        answers: state.answers, quizMs: state.quizMs, at: Date.now()
      }));
      drop("localStorage", KEY.prog);
      $("analyzing").hidden = true;
      show("resultScreen");
      renderResult();
      animateResult();
    }, 650);
  }

  /* ---------------- result ---------------- */
  function renderResult() {
    var r = state.result;
    if (!r) return;
    var tier = r.tier;
    var colorVar = { 1: "--stable", 2: "--caution", 3: "--high", 4: "--critical" }[tier.level];
    var pill = $("tierPill");
    pill.style.color = "var(" + colorVar + ")";
    pill.style.background = "color-mix(in srgb, var(" + colorVar + ") 14%, transparent)";
    $("tierName").textContent = t(tier.key + "Name");
    var pct = r.percentileKR;
    var lowPct = Math.max(1, Math.round(100 - pct));
    $("tierTop").textContent = r.tier.level === 1
      ? t("resBottom", { pct: lowPct })
      : t("resTop", { pct: fmtPct(pct) });

    $("scoreNum").textContent = String(r.total);
    $("scoreMax").textContent = String(r.totalMax);
    $("burnVal").textContent = r.burnoutRaw + " / " + r.burnoutMax;
    $("sleepVal").textContent = r.sleepRaw + " / " + r.sleepMax;
    $("tierLine").textContent = t(tier.key + "Line");
    $("tierWhy").textContent = t(tier.key + "Why");
    $("tierDo").textContent = t(tier.key + "Do");
    $("disclaimer").textContent = t("disclaimer");

    var secs = Math.max(6, Math.round(state.quizMs / 1000));
    $("metaLine").textContent = t("metaLine", { n: secs });

    var vs = $("resultScreen").querySelector(".vs");
    if (vs) vs.remove();
    if (state.rival) {
      var box = document.createElement("div");
      box.className = "vs";
      box.innerHTML = "<div><b class='num'>" + r.total + "</b><span></span></div>" +
        "<div class='v'>VS</div>" +
        "<div><b class='num'>" + state.rival.score + "</b><span></span></div>";
      box.children[0].lastChild.textContent = t("you");
      box.children[2].lastChild.textContent = t("friend");
      var note = $("resultScreen").querySelector(".tier-note");
      if (note && note.nextSibling) note.parentNode.insertBefore(box, note.nextSibling);
      else $("tierDo").closest(".tier-note").after(box);
    }
    $("recoverBtn").textContent = state.recovered ? t("recoverAgain") : t("ctaRecover");
  }

  function animateResult() {
    var r = state.result;
    if (!r) return;
    var C = 251.3;
    var off = C * (1 - r.total / r.totalMax);
    var fill = $("gaugeFill");
    fill.style.strokeDashoffset = String(C);
    requestAnimationFrame(function () {
      requestAnimationFrame(function () { fill.style.strokeDashoffset = String(off); });
    });
    $("burnBar").style.width = "0%";
    $("sleepBar").style.width = "0%";
    requestAnimationFrame(function () {
      $("burnBar").style.width = r.burnout + "%";
      $("sleepBar").style.width = r.sleep + "%";
    });
  }

  /* ---------------- card PNG (1080x1350) ---------------- */
  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }
  function hexA(hex, a) {
    var n = hex.replace("#", "");
    var r = parseInt(n.substr(0, 2), 16), g = parseInt(n.substr(2, 2), 16), b = parseInt(n.substr(4, 2), 16);
    return "rgba(" + r + "," + g + "," + b + "," + a + ")";
  }
  function drawCard() {
    var r = state.result;
    if (!r) return null;
    var c = $("cardCanvas"), x = c.getContext("2d");
    var W = 1080, H = 1350, M = 72;
    var g = x.createLinearGradient(0, 0, W, H);
    g.addColorStop(0, "#0A0F1E"); g.addColorStop(.55, "#111A30"); g.addColorStop(1, "#0B1224");
    x.fillStyle = g; x.fillRect(0, 0, W, H);
    var glow = x.createRadialGradient(W * .5, 190, 40, W * .5, 190, 620);
    glow.addColorStop(0, "rgba(45,212,191,.30)"); glow.addColorStop(1, "rgba(45,212,191,0)");
    x.fillStyle = glow; x.fillRect(0, 0, W, 700);

    x.fillStyle = "#F2F5FF";
    x.font = "800 34px Inter, Pretendard, sans-serif";
    x.fillText("BREATHE CHECK", M, M + 26);
    x.fillStyle = "#9AA6C0";
    x.font = "600 24px Inter, Pretendard, sans-serif";
    x.textAlign = "right";
    x.fillText(cardDate(), W - M, M + 24);
    x.textAlign = "left";

    var tierColor = { 1: "#34D399", 2: "#FBBF24", 3: "#FB923C", 4: "#F87171" }[r.tier.level];
    var pillW = 360, pillH = 66;
    x.fillStyle = hexA(tierColor, .16);
    roundRect(x, M, 190, pillW, pillH, 33); x.fill();
    x.fillStyle = tierColor;
    x.beginPath(); x.arc(M + 40, 223, 8, 0, Math.PI * 2); x.fill();
    x.font = "800 28px Inter, Pretendard, sans-serif";
    x.fillText(t(r.tier.key + "Name"), M + 62, 233);

    x.fillStyle = "#F2F5FF";
    x.font = "900 132px Inter, Pretendard, sans-serif";
    var pctTxt = (r.tier.level === 1 ? "BOTTOM " : "TOP ") +
      fmtPct(r.tier.level === 1 ? Math.max(1, 100 - r.percentileKR) : r.percentileKR) + "%";
    x.fillText(pctTxt, M, 420);
    x.fillStyle = "#9AA6C0";
    x.font = "700 30px Inter, Pretendard, sans-serif";
    x.fillText(t("cardSub") + " · " + t("estNote"), M, 470);

    x.fillStyle = "#F2F5FF";
    x.font = "700 34px Inter, Pretendard, sans-serif";
    x.fillText(t("resTotal") + " " + r.total + " / " + r.totalMax, M, 560);
    x.fillStyle = "#9AA6C0";
    x.font = "500 26px Pretendard, Inter, sans-serif";
    wrapText(x, t(r.tier.key + "Line"), M, 610, W - M * 2, 38, 3);

    // bars
    var by = 720;
    drawBar(x, M, by, W - M * 2, t("resBurnout"), r.burnoutRaw, r.burnoutMax, ["#6366F1", "#C084FC"]);
    drawBar(x, M, by + 130, W - M * 2, t("resSleep"), r.sleepRaw, r.sleepMax, ["#2DD4BF", "#38BDF8"]);

    if (state.recovered) {
      x.fillStyle = "rgba(45,212,191,.14)";
      roundRect(x, M, 960, 470, 62, 31); x.fill();
      x.fillStyle = "#5EEAD4";
      x.font = "800 26px Pretendard, Inter, sans-serif";
      x.fillText("✓ " + t("finishedBadge"), M + 26, 1000);
    }

    x.strokeStyle = "rgba(255,255,255,.10)";
    x.beginPath(); x.moveTo(M, 1120); x.lineTo(W - M, 1120); x.stroke();
    x.fillStyle = "#8B97B2";
    x.font = "500 21px Pretendard, Inter, sans-serif";
    wrapText(x, t("disclaimer"), M, 1160, W - M * 2, 30, 2);
    x.textAlign = "right";
    x.fillText("sw391011-png.github.io/burnout", W - M, 1318);
    x.textAlign = "left";
    return c;
  }
  function cardDate() {
    var d = new Date();
    var p = function (n) { return (n < 10 ? "0" : "") + n; };
    return d.getFullYear() + "." + p(d.getMonth() + 1) + "." + p(d.getDate());
  }
  function drawBar(ctx, x0, y0, w, label, raw, max, colors) {
    ctx.fillStyle = "#DCE3F5";
    ctx.font = "700 26px Pretendard, Inter, sans-serif";
    ctx.fillText(label, x0, y0);
    ctx.textAlign = "right";
    ctx.fillStyle = "#F2F5FF";
    ctx.font = "800 28px Inter, Pretendard, sans-serif";
    ctx.fillText(raw + " / " + max, x0 + w, y0);
    ctx.textAlign = "left";
    ctx.fillStyle = "rgba(255,255,255,.10)";
    roundRect(ctx, x0, y0 + 22, w, 26, 13); ctx.fill();
    var gg = ctx.createLinearGradient(x0, 0, x0 + w, 0);
    gg.addColorStop(0, colors[0]); gg.addColorStop(1, colors[1]);
    ctx.fillStyle = gg;
    roundRect(ctx, x0, y0 + 22, Math.max(26, w * (max ? raw / max : 0)), 26, 13); ctx.fill();
  }
  function wrapText(ctx, text, x0, y0, maxW, lh, maxLines) {
    var words = String(text).split(" ");
    var line = "", lines = [];
    for (var i = 0; i < words.length; i++) {
      var test = line ? line + " " + words[i] : words[i];
      if (ctx.measureText(test).width > maxW && line) { lines.push(line); line = words[i]; }
      else line = test;
    }
    if (line) lines.push(line);
    lines.slice(0, maxLines).forEach(function (l, i) { ctx.fillText(l, x0, y0 + i * lh); });
  }

  function saveCard() {
    var go = function () {
      var canvas = drawCard();
      if (!canvas) return;
      try {
        var url = canvas.toDataURL("image/png");
        var a = document.createElement("a");
        a.href = url;
        a.download = "breathe-check-" + state.result.total + "-" + state.result.tier.level + ".png";
        document.body.appendChild(a); a.click(); a.remove();
        toast(t("saved"));
      } catch (e) { toast(t("saveFail")); }
    };
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(go);
    else go();
  }

  /* ---------------- share ---------------- */
  function shareUrl() {
    var r = state.result;
    var base = location.origin + location.pathname;
    return base + "?score=" + r.total + "&tier=" + r.tier.level +
      "&b=" + r.burnout + "&s=" + r.sleep + "&lang=" + state.lang;
  }
  function share() {
    if (!state.result) return;
    var text = t("share" + state.result.tier.level, {
      score: state.result.total, pct: fmtPct(state.result.percentileKR)
    }) + " (" + t("estNote") + ")";
    var url = shareUrl();
    if (navigator.share) {
      navigator.share({ title: document.title, text: text, url: url }).catch(function () {});
      return;
    }
    copy(url).then(function () { toast(t("copied")); }, function () { toast(url); });
  }
  function copy(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) return navigator.clipboard.writeText(text);
    return new Promise(function (res, rej) {
      try {
        var ta = document.createElement("textarea");
        ta.value = text; document.body.appendChild(ta); ta.select();
        document.execCommand("copy"); ta.remove(); res();
      } catch (e) { rej(e); }
    });
  }
  function toast(msg) {
    var el = $("toast");
    el.textContent = msg;
    el.classList.add("on");
    clearTimeout(el._t);
    el._t = setTimeout(function () { el.classList.remove("on"); }, 2200);
  }

  /* ---------------- sound (default off) ---------------- */
  var sound = { on: false, ctx: null };
  function toggleSound() {
    sound.on = !sound.on;
    $("soundBtn").textContent = sound.on ? "🔊" : "🔇";
    $("soundBtn").setAttribute("aria-pressed", sound.on ? "true" : "false");
    if (sound.on && !sound.ctx) {
      try { sound.ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { sound.ctx = null; }
    }
    if (sound.on && sound.ctx && sound.ctx.state === "suspended") sound.ctx.resume();
    beep();
  }
  function beep() {
    if (!sound.on || !sound.ctx) return;
    var o = sound.ctx.createOscillator(), g = sound.ctx.createGain();
    o.frequency.value = 528; o.type = "sine";
    g.gain.value = 0.05;
    o.connect(g); g.connect(sound.ctx.destination);
    o.start(); o.stop(sound.ctx.currentTime + 0.16);
  }

  /* ---------------- recovery: breathing ---------------- */
  var PHASES = [
    { key: "in", secs: 4, word: "breatheInShort", copy: "breatheIn" },
    { key: "hold", secs: 7, word: "breatheHoldShort", copy: "breatheHold" },
    { key: "out", secs: 8, word: "breatheOutShort", copy: "breatheOut" }
  ];

  function openRecover() {
    $("recoverScreen").hidden = false;
    document.body.style.overflow = "hidden";
    setTab("breath");
    resetBreath();
  }
  function closeRecover() {
    $("recoverScreen").hidden = true;
    document.body.style.overflow = "";
    stopBreath(); stopEye();
  }
  function setTab(tab) {
    ["breath", "eye", "off"].forEach(function (k) {
      $("pane" + k.charAt(0).toUpperCase() + k.slice(1)).hidden = k !== tab;
    });
    $("breathControls").hidden = tab !== "breath";
    $("eyeControls").hidden = tab !== "eye";
    $("offControls").hidden = tab !== "off";
    $("fbControls").hidden = true;
    $("paneFeedback").hidden = true;
    var tabs = document.querySelectorAll(".rtab");
    for (var i = 0; i < tabs.length; i++) {
      tabs[i].classList.toggle("on", tabs[i].getAttribute("data-tab") === tab);
    }
    if (tab === "eye") { stopBreath(); resetEye(); }
    if (tab === "off") stopBreath();
    if (tab === "breath") { if (!state.breath || !state.breath.running) resetBreath(); }
  }
  function syncRecoverCopy() { /* copy is applied by applyI18n; nothing extra for now */ }

  function resetBreath() {
    stopBreath();
    state.breath = { cycle: 0, phase: 0, running: false, paused: false, left: PHASES[0].secs, timer: null };
    $("breath").setAttribute("data-phase", "idle");
    $("breathCount").textContent = "4";
    $("breathSub").textContent = "1/3";
    $("bStage").textContent = t("readyBreath");
    $("bHint").textContent = t("breatheHint");
    $("bStart").hidden = false;
    $("bPause").hidden = true;
    $("bRestart").hidden = true;
    $("bSkip").hidden = false;
    setDots(0);
  }
  function setDots(n) {
    var d = $("dots").children;
    for (var i = 0; i < d.length; i++) d[i].className = i < n ? "done" : (i === n ? "on" : "");
  }
  function startBreath() {
    var b = state.breath;
    if (!b) resetBreath();
    b = state.breath;
    b.running = true; b.paused = false;
    b.cycle = 0; b.phase = 0; b.left = PHASES[0].secs;
    $("bStart").hidden = true;
    $("bPause").hidden = false;
    $("bPause").textContent = t("pause");
    $("bRestart").hidden = true;
    $("bSkip").hidden = false;
    runPhase();
  }
  function runPhase() {
    var b = state.breath;
    if (!b) return;
    var ph = PHASES[b.phase];
    beep();
    $("breath").setAttribute("data-phase", ph.key);
    $("bStage").textContent = t(ph.word);
    $("bHint").textContent = t(ph.copy);
    $("breathSub").textContent = (b.cycle + 1) + "/3";
    setDots(b.cycle);
    b.left = ph.secs;
    $("breathCount").textContent = String(b.left);
    clearInterval(b.timer);
    b.timer = setInterval(function () {
      if (b.paused) return;
      b.left -= 1;
      if (b.left > 0) { $("breathCount").textContent = String(b.left); return; }
      clearInterval(b.timer);
      nextPhase();
    }, 1000);
  }
  function nextPhase() {
    var b = state.breath;
    if (!b) return;
    b.phase += 1;
    if (b.phase >= PHASES.length) {
      b.phase = 0;
      b.cycle += 1;
      if (b.cycle >= 3) return finishBreath();
      setDots(b.cycle);
    }
    runPhase();
  }
  function finishBreath() {
    stopBreath();
    $("breath").setAttribute("data-phase", "idle");
    $("bStage").textContent = t("breathDone");
    $("bHint").textContent = t("breatheHint");
    $("breathCount").textContent = "0";
    setDots(3);
    $("bPause").hidden = true;
    $("bRestart").hidden = false;
    $("bSkip").hidden = true;
    $("bStart").hidden = true;
    setTimeout(function () {
      if (!$("recoverScreen").hidden) setTab("eye");
    }, 1200);
  }
  function stopBreath() {
    if (state.breath) { clearInterval(state.breath.timer); state.breath.running = false; }
  }
  function pauseBreath() {
    var b = state.breath;
    if (!b) return;
    b.paused = !b.paused;
    $("bPause").textContent = b.paused ? t("resume") : t("pause");
  }

  /* ---------------- recovery: eye / neck ---------------- */
  function resetEye() {
    stopEye();
    state.eye = { left: 60, timer: null, running: false };
    $("eyeTimer").textContent = "0:60";
    ["eyeStep1", "eyeStep2", "eyeStep3"].forEach(function (id, i) {
      $(id).classList.toggle("cur", i === 0);
    });
    $("eyeStart").textContent = t("startEye");
    $("eyeStart").disabled = false;
  }
  function startEye() {
    var e = state.eye || (resetEye(), state.eye);
    if (e.running) return;
    e.running = true;
    $("eyeStart").textContent = t("running");
    e.timer = setInterval(function () {
      e.left -= 1;
      var m = Math.floor(Math.max(0, e.left) / 60), s = Math.max(0, e.left) % 60;
      $("eyeTimer").textContent = m + ":" + (s < 10 ? "0" : "") + s;
      var idx = e.left > 40 ? 0 : e.left > 20 ? 1 : 2;
      ["eyeStep1", "eyeStep2", "eyeStep3"].forEach(function (id, i) {
        $(id).classList.toggle("cur", i === idx && e.left > 0);
      });
      if (e.left <= 0) { stopEye(); showFeedback(); }
    }, 1000);
  }
  function stopEye() {
    if (state.eye) { clearInterval(state.eye.timer); state.eye.running = false; }
  }

  /* ---------------- recovery: feedback ---------------- */
  function showFeedback() {
    $("paneBreath").hidden = true;
    $("paneEye").hidden = true;
    $("paneOff").hidden = true;
    $("paneFeedback").hidden = false;
    $("breathControls").hidden = true;
    $("eyeControls").hidden = true;
    $("offControls").hidden = true;
    $("fbControls").hidden = false;
    state.recovered = true;
    store("localStorage", KEY.done, "1");
    if (state.result) $("recoverBtn").textContent = t("recoverAgain");
  }

  /* ---------------- wiring ---------------- */
  function init() {
    state.lang = pickLang();
    setTheme(pickTheme());
    state.rival = readRival();

    // restore unfinished quiz
    try {
      var prog = JSON.parse(store("localStorage", KEY.prog) || "null");
      if (prog && prog.answers && Object.keys(prog.answers).length > 0 && Object.keys(prog.answers).length < 5) {
        state.answers = prog.answers;
        state.step = Math.min(4, Object.keys(prog.answers).length);
        $("resumeBanner").hidden = false;
      }
      var last = JSON.parse(store("localStorage", KEY.res) || "null");
      if (last && last.answers) {
        // keep the last answers so a returning visitor can re-render instantly
        state.lastAnswers = last.answers;
      }
      state.recovered = store("localStorage", KEY.done) === "1";
    } catch (e) {}

    applyI18n();
    renderRivalBanner();

    $("lang").addEventListener("change", function (e) {
      state.lang = e.target.value;
      store("localStorage", KEY.lang, state.lang);
      applyI18n();
      var u = new URL(location.href);
      u.searchParams.set("lang", state.lang);
      history.replaceState(null, "", u);
    });
    $("themeBtn").addEventListener("click", function () {
      var next = document.documentElement.getAttribute("data-theme") === "dark" ? "light" : "dark";
      setTheme(next);
    });

    $("startBtn").addEventListener("click", function () { startQuiz(false); });
    $("resumeBtn").addEventListener("click", function () { startQuiz(true); });
    $("prevBtn").addEventListener("click", prev);
    $("againBtn").addEventListener("click", function () { startQuiz(false); });
    $("backBtn").addEventListener("click", function () { show("startScreen"); });
    $("saveBtn").addEventListener("click", saveCard);
    $("shareBtn").addEventListener("click", share);
    $("recoverBtn").addEventListener("click", openRecover);
    $("recoverClose").addEventListener("click", closeRecover);

    $("bStart").addEventListener("click", startBreath);
    $("soundBtn").addEventListener("click", toggleSound);
    $("bPause").addEventListener("click", pauseBreath);
    $("bRestart").addEventListener("click", function () { resetBreath(); startBreath(); });
    $("bSkip").addEventListener("click", function () { stopBreath(); setTab("eye"); });
    $("eyeStart").addEventListener("click", startEye);
    $("eyeSkip").addEventListener("click", function () { stopEye(); setTab("off"); });
    $("offDone").addEventListener("click", showFeedback);
    $("fbHome").addEventListener("click", function () {
      $("recoverScreen").hidden = true;
      document.body.style.overflow = "";
      show("resultScreen");
      renderResult();
      animateResult();
    });

    document.querySelectorAll(".rtab").forEach(function (b) {
      b.addEventListener("click", function () { setTab(b.getAttribute("data-tab")); });
    });
    document.querySelectorAll("#offList .off-item").forEach(function (b) {
      b.addEventListener("click", function () {
        document.querySelectorAll("#offList .off-item").forEach(function (x) { x.classList.remove("on"); });
        b.classList.add("on");
      });
    });
    document.querySelectorAll("[data-fb]").forEach(function (b) {
      b.addEventListener("click", function () {
        toast(t(b.getAttribute("data-fb") === "good" ? "fbGoodLine" :
          b.getAttribute("data-fb") === "same" ? "fbSameLine" : "fbMoreLine"));
      });
    });

    document.addEventListener("keydown", function (e) {
      if (!$("quizScreen").hidden && /^[1-4]$/.test(e.key)) {
        var idx = Number(e.key) - 1;
        var btns = $("opts").children;
        if (btns[idx]) btns[idx].click();
      }
      if (e.key === "Escape" && !$("recoverScreen").hidden) closeRecover();
    });

    // deep link straight to a finished result (shared card link with score only) stays on start
    document.fonts && document.fonts.ready && document.fonts.ready.then(function () {});
  }

  document.addEventListener("DOMContentLoaded", init);
})();
