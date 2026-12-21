/* REACTION ARENA — UI integration layer
   Engine: ChatGPT · Design system: Muse AI (으악이) · Structure/copy: Claude · Viral/SEO: Gemini */
(function () {
  "use strict";

  var D = window.RD_I18N || { en: {} };
  var SUPPORTED = ["en", "ko", "ja", "zh", "es", "fr", "de", "pt"];
  var LS = { name: "rfx_name", best: "rfx_best", streak: "rfx_streak", duels: "rfx_duels",
             log: "rfx_log", theme: "rfx_theme", lang: "rfx_lang", sound: "rfx_sound", cvd: "rfx_cvd" };

  /* Muse AI tier table: id, name, maxMs (exclusive), icon, tagline index */
  var TIERS = [
    { id: 1, name: "MYTHIC",      top: 170, icon: "♛", tag: 1 },
    { id: 2, name: "CHALLENGER",  top: 190, icon: "⚡", tag: 2 },
    { id: 3, name: "GRANDMASTER", top: 210, icon: "◆", tag: 3 },
    { id: 4, name: "MASTER",      top: 230, icon: "★", tag: 2 },
    { id: 5, name: "DIAMOND",     top: 250, icon: "◈", tag: 4 },
    { id: 6, name: "PLATINUM",    top: 280, icon: "⬟", tag: 4 },
    { id: 7, name: "GOLD",        top: 320, icon: "●", tag: 5 },
    { id: 8, name: "SILVER",      top: 370, icon: "▲", tag: 6 },
    { id: 9, name: "BRONZE",      top: Infinity, icon: "■", tag: 7 }
  ];
  var COUNTRIES = [
    { code: "KR", flag: "🇰🇷", ms: 258, color: "#FF2E7E" },
    { code: "JP", flag: "🇯🇵", ms: 262, color: "#FF3B30" },
    { code: "DE", flag: "🇩🇪", ms: 268, color: "#FFC700" },
    { code: "US", flag: "🇺🇸", ms: 273, color: "#3B82F6" },
    { code: "BR", flag: "🇧🇷", ms: 281, color: "#00C853" },
    { code: "IN", flag: "🇮🇳", ms: 287, color: "#FF9933" }
  ];

  var $ = function (id) { return document.getElementById(id); };
  var store = {
    get: function (k, d) { try { var v = localStorage.getItem(k); return v === null ? d : v; } catch (e) { return d; } },
    set: function (k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
  };

  /* ---------- i18n ---------- */
  var lang = "en";
  function t(key, vars) {
    var dict = D[lang] || {};
    var s = dict[key] != null ? dict[key] : (D.en || {})[key];
    if (s == null) return key;
    if (vars) s = String(s).replace(/\{(\w+)\}/g, function (m, k) { return vars[k] != null ? vars[k] : m; });
    return s;
  }
  function tagline(i) {
    var arr = String(t("taglines")).split("|");
    return arr[(i - 1) % arr.length] || "";
  }
  function tauntOf(i, vars) {
    var arr = String(t("taunts")).split("|");
    var s = arr[i] || arr[0];
    if (vars) s = s.replace(/\{(\w+)\}/g, function (m, k) { return vars[k] != null ? vars[k] : m; });
    return s;
  }
  function pctStr(top) { return top < 0.1 ? "<0.1%" : top.toFixed(1) + "%"; }
  function tierOf(avg) {
    for (var i = 0; i < TIERS.length; i++) if (avg < TIERS[i].top) return TIERS[i];
    return TIERS[TIERS.length - 1];
  }
  function detectLang() {
    var q = new URLSearchParams(location.search).get("lang");
    if (q && SUPPORTED.indexOf(q) >= 0) return q;
    var saved = store.get(LS.lang, "");
    if (saved && SUPPORTED.indexOf(saved) >= 0) return saved;
    var nav = (navigator.languages || [navigator.language || "en"]).join(",").toLowerCase();
    var map = { ko: "ko", ja: "ja", zh: "zh", es: "es", fr: "fr", de: "de", pt: "pt" };
    var m = nav.match(/\b(ko|ja|zh|es|fr|de|pt)\b/);
    return m ? map[m[1]] : "en";
  }
  function applyLang(next) {
    lang = next;
    store.set(LS.lang, lang);
    document.documentElement.lang = lang === "zh" ? "zh-Hans" : lang;
    $("lang").value = lang;
    document.querySelectorAll("[data-i18n]").forEach(function (el) {
      var v = D[lang] && D[lang][el.getAttribute("data-i18n")];
      if (v != null) el.textContent = v;
    });
    if (stage.hidden === false && stage.getAttribute("data-state") === "ready") $("orbLabel").textContent = t("ready");
    renderLadder(lastTier ? lastTier.id : null);
    renderCountryBars(lastAvg);
    renderLog();
    renderMini();
    if (lastResult) renderResult(lastResult, lastResult.verdict);
  }

  /* ---------- sound ---------- */
  var soundOn = store.get(LS.sound, "1") === "1";
  var actx = null;
  function audio() {
    if (!soundOn) return null;
    try {
      if (!actx) actx = new (window.AudioContext || window.webkitAudioContext)();
      if (actx.state === "suspended") actx.resume();
      return actx;
    } catch (e) { return null; }
  }
  function beep(freq, dur, type, gain, delay) {
    var ac = audio(); if (!ac) return;
    var t0 = ac.currentTime + (delay || 0);
    var o = ac.createOscillator(), g = ac.createGain();
    o.type = type || "sine"; o.frequency.value = freq;
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(gain || 0.16, t0 + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g); g.connect(ac.destination);
    o.start(t0); o.stop(t0 + dur + 0.02);
  }
  function applySound() {
    $("soundBtn").textContent = soundOn ? "🔊" : "🔇";
    $("soundBtn").setAttribute("aria-pressed", soundOn ? "true" : "false");
    store.set(LS.sound, soundOn ? "1" : "0");
  }
  function buzz(ms) { try { if (navigator.vibrate) navigator.vibrate(ms); } catch (e) {} }

  /* ---------- theme ---------- */
  /* ---------- color-blind mode (shape + brightness instead of red→green) ---------- */
  var cvdOn = store.get(LS.cvd, "0") === "1";
  function applyCvd(on, quiet) {
    cvdOn = !!on;
    document.documentElement.setAttribute("data-cvd", cvdOn ? "1" : "0");
    var b = $("cvdBtn");
    if (b) {
      b.setAttribute("aria-pressed", cvdOn ? "true" : "false");
      b.textContent = cvdOn ? "👁\uFE0F" : "👁";
      b.setAttribute("aria-label", t(cvdOn ? "cvdOnLabel" : "cvdOffLabel"));
      b.title = t(cvdOn ? "cvdOnLabel" : "cvdOffLabel");
    }
    store.set(LS.cvd, cvdOn ? "1" : "0");
    if (!quiet) toast(t(cvdOn ? "cvdOnToast" : "cvdOffToast"));
  }

  function applyTheme(mode) {
    document.documentElement.setAttribute("data-theme", mode);
    store.set(LS.theme, mode);
    $("themeBtn").textContent = mode === "light" ? "☀️" : "🌙";
    $("themeBtn").setAttribute("aria-pressed", mode === "light" ? "true" : "false");
  }

  /* ---------- toast ---------- */
  var toastTimer = null;
  function toast(msg) {
    var el = $("toast");
    el.textContent = msg; el.classList.add("on");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.classList.remove("on"); }, 2200);
  }

  /* ---------- state ---------- */
  var rival = null, lastResult = null, lastTier = null, lastAvg = null;

  function readRival() {
    var p = new URLSearchParams(location.search);
    var r = parseInt(p.get("rival"), 10);
    if (!r || r < 40 || r > 5000) return null;
    return { ms: r, name: (p.get("name") || "RIVAL").slice(0, 18), tier: (p.get("tier") || "").slice(0, 18) };
  }

  function renderRivalBanner() {
    var box = $("rivalBanner");
    if (!rival) { box.hidden = true; return; }
    box.hidden = false;
    $("rivalBannerText").innerHTML = "<strong>" + esc(rival.name) + "</strong> · " +
      esc(t("rivalBanner", { ms: rival.ms }));
  }
  function fmtDate(ts) {
    try { return new Date(ts).toLocaleDateString(document.documentElement.lang, { month: "short", day: "numeric" }); }
    catch (e) { return ""; }
  }
  function renderMini() {
    var best = parseInt(store.get(LS.best, "0"), 10);
    $("miniBest").textContent = best ? best + "ms" : "—";
    $("miniStreak").textContent = store.get(LS.streak, "0");
    $("miniDuels").textContent = store.get(LS.duels, "0");
  }
  function renderLadder(nowId) {
    var ol = $("ladder"); ol.innerHTML = "";
    TIERS.forEach(function (tr) {
      var li = document.createElement("li");
      li.style.setProperty("--tc", "var(--tier-" + tr.id + ")");
      var range = tr.id === 1 ? "<170ms" : tr.id === 9 ? "370ms+" :
        Math.round(TIERS[tr.id - 2].top) + "–" + (tr.top - 1) + "ms";
      li.innerHTML = '<i aria-hidden="true"></i><b>' + tr.name + "</b><span>" + range + "</span>";
      if (nowId === tr.id) li.className = "is-now";
      ol.appendChild(li);
    });
  }
  function renderLog() {
    var list = [];
    try { list = JSON.parse(store.get(LS.log, "[]")); } catch (e) { list = []; }
    var ol = $("logList"); ol.innerHTML = "";
    $("logEmpty").hidden = list.length > 0;
    list.slice(0, 8).forEach(function (it) {
      var li = document.createElement("li");
      var tail = it.v ? '<em class="' + (it.v === "w" ? "w" : "l") + '">' + (it.v === "w" ? "WIN" : "LOSS") +
        " " + (it.d > 0 ? "+" : "") + it.d + "ms</em>" : "<em>" + esc(it.m || "5R") + "</em>";
      li.innerHTML = "<b>" + it.ms + "ms</b><span>" + esc(it.tier || "") + " · " + fmtDate(it.ts) + "</span>" + tail;
      if (it.v) li.querySelector("b").style.color = it.v === "w" ? "var(--win)" : "var(--lose)";
      ol.appendChild(li);
    });
  }

  /* ---------- engine ---------- */
  var stage = $("stage");
  var engine = new RoundEngine(onEngine, stage);
  var pips = $("pips");
  for (var i = 0; i < 5; i++) pips.appendChild(document.createElement("i"));

  function orb(state, label, hint, ms) {
    stage.hidden = false;
    stage.setAttribute("data-state", state);
    $("orbLabel").textContent = label;
    $("orbHint").textContent = hint || "";
    $("orbHint").hidden = !hint;
    if (ms != null) { $("orbLabel").textContent = Math.round(ms) + " ms"; $("orbLabel").style.fontSize = ""; }
  }
  function updatePips(n) {
    Array.prototype.forEach.call(pips.children, function (c, idx) { c.className = idx < n ? "on" : ""; });
  }

  function onEngine(s) {
    switch (s.state) {
      case "waiting":
      case "arming":
        orb("wait", t("wait"), "");
        $("stageRound").textContent = t("round", { n: s.round, total: s.total });
        updatePips(s.records.length);
        break;
      case "signal":
        orb("go", t("go"), "");
        beep(880, 0.06, "square", 0.14);
        break;
      case "round_result":
        orb("done", Math.round(s.ms) + " ms", "");
        $("stageRound").textContent = t("round", { n: s.records.length, total: s.total });
        updatePips(s.records.length);
        beep(1200, 0.045, "triangle", 0.1);
        buzz(15);
        break;
      case "retry":
        orb("fail", t("falseStart"), t("falseStartHint"));
        beep(170, 0.16, "sawtooth", 0.12);
        buzz([18, 40, 18]);
        break;
      case "paused":
        stage.hidden = true; toast("⏸ PAUSED");
        break;
      case "aborted":
        stage.hidden = true; toast(t("falseStart"));
        break;
      case "finished":
        stage.hidden = true; finish(s);
        break;
      case "idle":
        stage.hidden = true;
        break;
    }
  }

  /* ---------- finish ---------- */
  function finish(s) {
    var precision = s.mode === "precision";
    var tier = precision ? null : tierOf(s.average);
    var res = {
      mode: s.mode, avg: s.average, best: s.best, sd: s.sd, top: s.top,
      tier: tier, topLabel: s.topLabel, flags: s.flags,
      precisionScore: s.precisionScore, precisionError: s.precisionError
    };
    lastResult = res; lastTier = tier; lastAvg = precision ? null : s.average;

    store.set(LS.duels, String(parseInt(store.get(LS.duels, "0"), 10) + 1));
    if (!precision) {
      var prevBest = parseInt(store.get(LS.best, "0"), 10);
      if (!prevBest || res.avg < prevBest) {
        store.set(LS.best, String(Math.round(res.avg)));
        if (prevBest) toast("🏆 " + t("record") + " · " + Math.round(res.avg) + "ms");
      }
    }
    var verdict = null;
    if (rival) {
      var d = Math.round(rival.ms - res.avg);
      verdict = d > 0 ? "w" : "l";
      var streak = parseInt(store.get(LS.streak, "0"), 10);
      store.set(LS.streak, String(verdict === "w" ? streak + 1 : 0));
      pushLog(res, verdict, d);
    } else if (!precision) pushLog(res, null, 0);

    res.verdict = verdict;
    renderResult(res, verdict);
    renderMini(); renderLadder(tier ? tier.id : null);
    showScreen("result");
    if (verdict === "w") { beep(660, 0.1, "sine", 0.16); beep(990, 0.16, "sine", 0.16, 0.11); buzz([30, 50, 30]); }
    else if (verdict === "l") { beep(320, 0.14, "square", 0.1); beep(220, 0.2, "square", 0.1, 0.14); }
    else { beep(560, 0.09, "sine", 0.14); beep(760, 0.12, "sine", 0.14, 0.1); }
  }

  function pushLog(res, verdict, d) {
    var list = [];
    try { list = JSON.parse(store.get(LS.log, "[]")); } catch (e) { list = []; }
    list.unshift({ ms: Math.round(res.avg), tier: res.tier ? res.tier.name : "PRECISION", ts: Date.now(), v: verdict, d: d });
    store.set(LS.log, JSON.stringify(list.slice(0, 20)));
    renderLog();
  }

  /* ---------- result rendering ---------- */
  var countRaf = null;
  function countUp(el, to, suffix) {
    cancelAnimationFrame(countRaf);
    var start = performance.now(), dur = 420;
    function step(now) {
      var p = Math.min(1, (now - start) / dur);
      var v = Math.round(to * (p < 1 ? 1 - Math.pow(1 - p, 3) : 1));
      el.innerHTML = v + (suffix || "<small>ms</small>");
      if (p < 1) countRaf = requestAnimationFrame(step);
    }
    countRaf = requestAnimationFrame(step);
  }

  function renderResult(r, verdict) {
    var card = $("card");
    $("resTag").textContent = r.tier ? tagline(r.tier.tag) : t("precisionSub");
    var pctTxt = r.tier ? t("globalTop", { pct: pctStr(r.top) }) : t("accuracy") + " " + r.precisionScore + "%";

    if (r.tier) {
      card.setAttribute("data-tier", String(r.tier.id));
      $("hexIcon").textContent = r.tier.icon;
      $("hexName").textContent = r.tier.name;
      $("hexMeta").textContent = Math.round(r.avg) + "ms · " + pctStr(r.top);
      $("resPct").textContent = pctTxt;
      countUp($("resMs"), Math.round(r.avg));
      $("resMeta").innerHTML = "<span>" + t("average") + " " + Math.round(r.avg) + "</span><span>" +
        t("best") + " " + Math.round(r.best) + "</span><span>" + t("spread") + " " + Math.round(r.sd) + "</span>";
      var cut = $("cutline");
      if (r.tier.id > 1) {
        var bound = Math.round(TIERS[r.tier.id - 2].top) - 1;
        var gap = Math.max(1, Math.round(r.avg - bound));
        var pct = Math.max(8, Math.min(100, 100 - (gap / 40) * 100));
        cut.innerHTML = esc(gap + " ms → " + TIERS[r.tier.id - 2].name) + '<div class="bar"><i style="width:' + pct.toFixed(0) + '%"></i></div>';
      } else {
        cut.innerHTML = esc("TOP 1% · " + TIERS[0].name) + '<div class="bar"><i style="width:100%"></i></div>';
      }
    } else {
      card.removeAttribute("data-tier");
      $("hexIcon").textContent = "⏱";
      $("hexName").textContent = t("precisionTitle");
      $("hexMeta").textContent = r.precisionScore + "%";
      $("resPct").textContent = pctTxt;
      countUp($("resMs"), Math.round(r.avg));
      $("resMeta").innerHTML = "<span>" + esc(t("offBy", { ms: r.precisionError.toFixed(0) })) + "</span>";
      $("cutline").textContent = r.precisionScore >= 90 ? t("perfect") : "";
    }

    var vsRow = $("vsRow"), vd = $("verdict");
    if (rival && verdict) {
      var diff = Math.round(rival.ms - r.avg);
      vsRow.hidden = false; vd.hidden = false;
      $("vsMe").className = "vs-row__side " + (verdict === "w" ? "is-win" : "is-lose");
      $("vsMe").innerHTML = Math.round(r.avg) + "<small>YOU</small>";
      $("vsRival").innerHTML = rival.ms + "<small>" + esc(rival.name) + "</small>";
      vd.className = "verdict" + (verdict === "w" ? "" : " lose");
      vd.innerHTML = (verdict === "w" ? t("won") : t("lost")) + "<small>" +
        (diff > 0 ? t("faster", { d: diff }) : t("slower", { d: Math.abs(diff) })) +
        " · " + (diff / 1000).toFixed(2) + "s</small>";
      $("taunt").textContent = tauntOf(diff > 0 ? 2 : 4, { ms: Math.round(rival.ms), d: Math.abs(diff), tier: r.tier ? r.tier.name : "" });
    } else {
      vsRow.hidden = true; vd.hidden = true;
      $("taunt").textContent = r.tier ? tauntOf(r.tier.id <= 3 ? 1 : 6, { ms: Math.round(r.avg), d: 0, tier: r.tier.name }) : tauntOf(7, { ms: Math.round(r.avg), d: 0, tier: "PRECISION" });
    }
    renderCountryBars(r.avg);
  }

  function renderCountryBars(my) {
    var box = $("countryBars"); box.innerHTML = "";
    var rows = COUNTRIES.slice();
    if (my) rows.push({ code: (store.get(LS.name, "") || "YOU").slice(0, 6), flag: "🧍", ms: Math.round(my), me: true });
    rows.sort(function (a, b) { return a.ms - b.ms; });
    rows.forEach(function (c) {
      var el = document.createElement("div");
      el.className = "bar-row" + (c.me ? " me" : "");
      el.style.setProperty("--cc", c.color || "var(--muted)");
      var w = Math.max(8, Math.min(100, (c.ms / 320) * 100));
      el.innerHTML = "<span>" + c.flag + " " + esc(c.code.toUpperCase()) + '</span><span class="track"><i style="width:' +
        w.toFixed(0) + '%"></i></span><b>' + c.ms + "</b>";
      box.appendChild(el);
    });
  }

  function showScreen(which) {
    $("startScreen").hidden = which !== "start";
    $("resultScreen").hidden = which !== "result";
    window.scrollTo(0, 0);
  }

  function startRun(mode) {
    var name = ($("nameInput").value || "").trim().slice(0, 16);
    store.set(LS.name, name);
    showScreen("start");
    engine.start(mode);
  }

  /* ---------- PNG card (1080x1350) ---------- */
  function tierHexColor(id) {
    return getComputedStyle(document.documentElement).getPropertyValue("--tier-" + id).trim() || "#C8FF00";
  }
  function drawCard() {
    var r = lastResult; if (!r) return;
    var c = $("cardCanvas"), x = c.getContext("2d");
    var W = 1080, H = 1350;
    var light = document.documentElement.getAttribute("data-theme") === "light";
    var bg = light ? "#F4F5FB" : "#07070F";
    var fg = light ? "#101223" : "#F5F6FF";
    var muted = light ? "#5B5E73" : "#9A9AB3";
    var accent = r.tier ? tierHexColor(r.tier.id) : "#C8FF00";

    x.clearRect(0, 0, W, H);
    x.fillStyle = bg; x.fillRect(0, 0, W, H);
    var g = x.createRadialGradient(W / 2, 60, 40, W / 2, 60, 900);
    g.addColorStop(0, hexA(accent, light ? 0.28 : 0.5));
    g.addColorStop(0.55, hexA(accent, 0.08));
    g.addColorStop(1, hexA(accent, 0));
    x.fillStyle = g; x.fillRect(0, 0, W, H);

    var mono = '"JetBrains Mono", ui-monospace, Menlo, Consolas, monospace';
    var display = '"Archivo Black", "Arial Black", "Noto Sans KR", "Malgun Gothic", sans-serif';
    var ui = '"Space Grotesk", "Noto Sans KR", "Malgun Gothic", "Yu Gothic", "Microsoft YaHei", sans-serif';
    x.textAlign = "center";

    x.fillStyle = muted; x.font = "800 28px " + display;
    x.fillText("R E A C T I O N   A R E N A", W / 2, 96);
    x.font = "700 22px " + ui;
    x.fillText("OFFICIAL REFLEX VERDICT", W / 2, 146);

    /* hex badge */
    var hcx = W / 2, hcy = 300, hr = 118;
    x.beginPath();
    for (var i = 0; i < 6; i++) {
      var ang = Math.PI / 180 * (60 * i - 90);
      var px = hcx + hr * Math.cos(ang), py = hcy + hr * Math.sin(ang);
      i ? x.lineTo(px, py) : x.moveTo(px, py);
    }
    x.closePath();
    var hg = x.createLinearGradient(hcx - hr, hcy - hr, hcx + hr, hcy + hr);
    hg.addColorStop(0, accent); hg.addColorStop(1, shade(accent, -0.55));
    x.fillStyle = hg; x.fill();
    x.fillStyle = "rgba(7,7,15,.9)";
    x.font = "900 40px " + ui;
    x.fillText(r.tier ? r.tier.icon : "⏱", hcx, hcy - 18);
    x.fillStyle = "#07070F";
    x.font = "900 27px " + display;
    x.fillText(r.tier ? r.tier.name : "PRECISION", hcx, hcy + 26);
    x.font = "700 15px " + mono;
    x.fillText(r.tier ? Math.round(r.avg) + "ms · " + pctStr(r.top) : r.precisionScore + "%", hcx, hcy + 52);

    /* big ms */
    x.fillStyle = fg;
    var msTxt = String(Math.round(r.avg));
    var numSize = msTxt.length >= 4 ? 200 : 250;
    x.font = "900 " + numSize + "px " + mono;
    var numW = x.measureText(msTxt).width;
    x.fillText(msTxt, W / 2 - 30, 690);
    x.fillStyle = muted; x.font = "700 54px " + mono;
    x.textAlign = "left";
    x.fillText("ms", W / 2 - 30 + numW / 2 + 16, 690);
    x.textAlign = "center";

    x.fillStyle = accent; x.font = "700 38px " + mono;
    x.fillText(r.tier ? t("globalTop", { pct: pctStr(r.top) })
      : t("accuracy") + " " + r.precisionScore + "%", W / 2, 782);

    x.fillStyle = muted; x.font = "600 32px " + ui;
    wrap(x, r.tier ? tagline(r.tier.tag) : t("precisionSub"), W / 2, 866, 800, 44);

    if (rival && r.verdict) {
      var d = Math.round(rival.ms - r.avg);
      x.fillStyle = r.verdict === "w" ? "#00E676" : "#FF3B5C";
      x.font = "900 52px " + ui + ", " + display;
      x.fillText(r.verdict === "w" ? t("won") : t("lost"), W / 2, 1000);
      x.fillStyle = muted; x.font = "700 30px " + mono;
      x.fillText((d > 0 ? t("faster", { d: d }) : t("slower", { d: Math.abs(d) })) + " · " + esc(rival.name), W / 2, 1048);
    }

    x.fillStyle = muted; x.font = "600 24px " + mono;
    x.fillText(t("average") + " " + Math.round(r.avg) + "   ·   " + t("best") + " " + Math.round(r.best) +
      "   ·   " + t("spread") + " " + Math.round(r.sd), W / 2, 1178);
    x.fillStyle = hexA(fg, 0.45); x.font = "700 22px " + mono;
    x.fillText("sw391011-png.github.io/reflex", W / 2, 1272);
  }
  function hexA(hex, a) {
    var h = hex.replace("#", "").trim();
    if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
    var n = parseInt(h, 16);
    if (isNaN(n)) return "rgba(200,255,0," + a + ")";
    return "rgba(" + ((n >> 16) & 255) + "," + ((n >> 8) & 255) + "," + (n & 255) + "," + a + ")";
  }
  function shade(hex, amt) {
    var h = hex.replace("#", "");
    if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
    var n = parseInt(h, 16);
    if (isNaN(n)) return hex;
    var r = Math.max(0, Math.min(255, ((n >> 16) & 255) + 255 * amt));
    var gg = Math.max(0, Math.min(255, ((n >> 8) & 255) + 255 * amt));
    var b = Math.max(0, Math.min(255, (n & 255) + 255 * amt));
    return "rgb(" + Math.round(r) + "," + Math.round(gg) + "," + Math.round(b) + ")";
  }
  function wrap(x, text, cx, y, maxW, lh) {
    var words = String(text).split(" "), line = "", lines = [];
    words.forEach(function (w) {
      var test = line ? line + " " + w : w;
      if (x.measureText(test).width > maxW && line) { lines.push(line); line = w; }
      else line = test;
    });
    if (line) lines.push(line);
    lines.slice(0, 3).forEach(function (l, i) { x.fillText(l, cx, y + i * lh); });
  }
  function saveCard() {
    if (!lastResult) return;
    drawCard();
    var c = $("cardCanvas");
    c.toBlob(function (blob) {
      if (!blob) { toast("SAVE FAILED"); return; }
      var a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = "reaction-arena-" + Math.round(lastResult.avg) + "ms.png";
      document.body.appendChild(a); a.click();
      setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1500);
      toast("✓ " + t("saved"));
      window.__LAST_CARD = blob;
      window.__CARD_READY = true;
    }, "image/png");
  }

  /* ---------- challenge ---------- */
  function challengeUrl() {
    var avg = Math.round(lastResult.avg);
    var name = (store.get(LS.name, "") || "PLAYER").slice(0, 16);
    var tn = lastResult.tier ? lastResult.tier.name : "PRECISION";
    return location.origin + "/reflex/?rival=" + avg + "&tier=" + encodeURIComponent(tn) + "&name=" + encodeURIComponent(name);
  }
  function sendChallenge() {
    if (!lastResult) return;
    var url = challengeUrl();
    var head = (lastResult.tier ? lastResult.tier.name + " · " : "") + Math.round(lastResult.avg) + "ms";
    if (lastResult.tier) head += " · " + t("globalTop", { pct: pctStr(lastResult.top) });
    var text = head + " — REACTION ARENA " + url;
    var done = function () { toast("✓ " + t("copyLink")); };
    if (navigator.share) {
      navigator.share({ title: "REACTION ARENA", text: text, url: url }).catch(function () { copy(text, done); });
    } else copy(text, done);
  }
  function copy(text, done) {
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(done, function () { fallbackCopy(text, done); });
    else fallbackCopy(text, done);
  }
  function fallbackCopy(text, done) {
    var ta = document.createElement("textarea");
    ta.value = text; ta.style.position = "fixed"; ta.style.opacity = "0";
    document.body.appendChild(ta); ta.select();
    try { document.execCommand("copy"); done(); } catch (e) { toast(text.slice(0, 60)); }
    ta.remove();
  }
  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c];
    });
  }

  /* ---------- init ---------- */
  function init() {
    lang = detectLang();
    var theme = store.get(LS.theme, "dark");
    applyTheme(theme); applySound();
    rival = readRival();
    $("nameInput").value = store.get(LS.name, "");
    applyCvd(cvdOn, true);
    renderRivalBanner(); applyLang(lang); renderMini();

    $("lang").addEventListener("change", function (e) { applyLang(e.target.value); applyCvd(cvdOn, true); renderRivalBanner(); });
    if ($("cvdBtn")) $("cvdBtn").addEventListener("click", function () { applyCvd(!cvdOn); });
    $("themeBtn").addEventListener("click", function () {
      applyTheme(document.documentElement.getAttribute("data-theme") === "light" ? "dark" : "light");
    });
    $("soundBtn").addEventListener("click", function () { soundOn = !soundOn; applySound(); if (soundOn) beep(700, 0.08, "sine", 0.12); });
    $("startBtn").addEventListener("click", function () { startRun("reaction"); });
    $("precisionBtn").addEventListener("click", function () { startRun("precision"); });
    $("retryBtn").addEventListener("click", function () { startRun(lastResult && lastResult.mode === "precision" ? "precision" : "reaction"); });
    $("backBtn").addEventListener("click", function () { showScreen("start"); });
    $("saveBtn").addEventListener("click", saveCard);
    $("challengeBtn").addEventListener("click", sendChallenge);
    $("stageClose").addEventListener("pointerdown", function (e) { e.stopPropagation(); });
    $("stageClose").addEventListener("click", function (e) {
      e.stopPropagation(); engine.stop(); stage.hidden = true; showScreen("start");
    });
    document.addEventListener("keydown", function (e) {
      if (e.code !== "Space" || e.repeat) return;
      if (e.defaultPrevented) return;                  /* engine already consumed this press */
      if (!stage.hidden) return;                       /* arena active: engine handles Space */
      if (/^(INPUT|TEXTAREA|SELECT|BUTTON)$/.test(document.activeElement.tagName)) return;
      if (e.target && e.target.closest && e.target.closest("#stage")) return;
      if (!$("resultScreen").hidden) { e.preventDefault(); startRun(lastResult && lastResult.mode === "precision" ? "precision" : "reaction"); }
      else if (!$("startScreen").hidden && stage.hidden) { e.preventDefault(); startRun("reaction"); }
    });

    window.__reflex = {
      engine: engine, result: function () { return lastResult; }, rival: rival,
      setLang: applyLang, tierOf: function (ms) { return tierOf(ms).name; }, state: function () { return engine.state; },
      card: drawCard, save: saveCard
    };
  }
  document.addEventListener("DOMContentLoaded", init);
})();
