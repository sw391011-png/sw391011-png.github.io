/* MEDCHECK / 약체크 — UI 통합(4사 산출물 조립: 데이터=ChatGPT, 엔진=ChatGPT, 번역=Claude, 메타·카피=Gemini, 디자인=Muse) */
(function () {
  "use strict";

  var DB = window.MEDCHECK_DB || { items: [], ingredients: {}, conflicts: [], foodRules: [], synergies: [], slotDefs: [] };
  var I18N = window.MEDCHECK_I18N || {};
  var ENG = window.MedEngine || null;

  var LANGS = ["ko", "en", "ja", "zh", "es", "fr", "de", "vi"];
  var CATS = ["all", "vitamin", "mineral", "omega", "probiotic", "otc", "herb", "rx", "custom"];
  var SLOT_KEYS = ["emptyAM", "morning", "lunch", "dinner", "bed"];
  var DEFAULT_TIMES = { emptyAM: "07:00", morning: "08:30", lunch: "13:00", dinner: "19:00", bed: "22:30" };

  /* 웹 푸시 — 랭킹킹과 같은 Supabase·VAPID 공개키를 쓴다. 개인키는 저장소에 없다(발송은 GitHub Actions). */
  var VAPID_PUBLIC = "BIlMIsYhidvdvKsOifRRdZHU-nYyg6dhDDFypev13SxOeqogMPWwFvPXHvMTseKVaNpcb11pMnKB31k7fnafwI0";
  var SB_URL = "https://tzhbjhojehlomjwqyufi.supabase.co";
  var SB_PUB_KEY = "sb_publishable_pirg3EnA1JhTNSN9CVRE7g_MhNz2Niu";
  var PUSH_SYNC_MS = 30 * 60 * 1000;
  var ALARM_GRACE_SEC = 900;   // 시간이 지난 뒤 앱을 열었을 때도 15분 안이면 한 번 울린다

  var state = {
    lang: "ko",
    cat: "all",
    q: "",
    sel: {},                 // itemId -> {amt, freq, food}
    custom: [],              // 사용자 직접 추가
    times: Object.assign({}, DEFAULT_TIMES),
    alarmMin: 0,
    hideNames: false,
    plan: null,
    done: {},                // "YYYY-MM-DD|slotId" -> 1
    notified: {},
    fired: {},               // "YYYY-MM-DD|slotId" -> 시각(복용 알람 1회 보장)
    calSig: "",
    hintDyn: false,
    push: { sub: null, reg: null, syncTimer: null, busy: false }
  };

  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  function el(tag, cls, html) { var d = document.createElement(tag); if (cls) d.className = cls; if (html != null) d.innerHTML = html; return d; }
  function store(k, v) { try { if (v === undefined) return localStorage.getItem("medcheck_" + k); localStorage.setItem("medcheck_" + k, v); } catch (e) { return null; } }
  function storeJSON(k, v) { try { if (v === undefined) return JSON.parse(localStorage.getItem("medcheck_" + k) || "null"); localStorage.setItem("medcheck_" + k, JSON.stringify(v)); } catch (e) { return null; } }

  /* ── i18n ── */
  function t(key, vars) {
    var pack = I18N[state.lang] || {};
    var s = pack[key];
    if (s == null) s = (I18N.ko && I18N.ko[key]) || key;
    if (vars) Object.keys(vars).forEach(function (k) { s = s.split("{" + k + "}").join(vars[k]); });
    return s;
  }
  function tr(obj) { if (!obj) return ""; return obj[state.lang] || obj.ko || obj.en || ""; }
  function applyI18n() {
    document.documentElement.lang = state.lang;
    $$("[data-i18n]").forEach(function (n) { n.textContent = t(n.getAttribute("data-i18n")); });
    $$("[data-i18n-ph]").forEach(function (n) { n.setAttribute("placeholder", t(n.getAttribute("data-i18n-ph"))); });
    $$("[data-i18n-title]").forEach(function (n) { n.setAttribute("title", t(n.getAttribute("data-i18n-title"))); });
    $$("[data-i18n-aria]").forEach(function (n) { n.setAttribute("aria-label", t(n.getAttribute("data-i18n-aria"))); });
  }

  /* ── theme / big text ── */
  function applyTheme(dark) {
    document.documentElement.setAttribute("data-theme", dark ? "dark" : "light");
    $("#themeBtn").setAttribute("aria-pressed", dark ? "true" : "false");
    $("#themeBtn").textContent = dark ? "☀️" : "🌙";
  }
  function initTheme() {
    var saved = store("theme");
    var dark = saved ? saved === "dark" : window.matchMedia("(prefers-color-scheme: dark)").matches;
    applyTheme(dark);
    $("#themeBtn").addEventListener("click", function () {
      var next = document.documentElement.getAttribute("data-theme") !== "dark";
      applyTheme(next); store("theme", next ? "dark" : "light");
    });
    var big = store("big") === "1";
    document.body.classList.toggle("bigtext", big);
    $("#bigBtn").setAttribute("aria-pressed", big ? "true" : "false");
    $("#bigBtn").addEventListener("click", function () {
      var on = !document.body.classList.contains("bigtext");
      document.body.classList.toggle("bigtext", on);
      $("#bigBtn").setAttribute("aria-pressed", on ? "true" : "false");
      store("big", on ? "1" : "0");
    });
  }

  /* ── data helpers ── */
  function allItems() { return (DB.items || []).concat(state.custom); }
  function itemById(id) { return allItems().filter(function (i) { return i.id === id; })[0] || null; }
  function ingName(id) { var g = (DB.ingredients || {})[id]; return g ? tr(g.name) : id; }
  function itemIngredientText(it) {
    return (it.ingredients || []).map(function (x) { return ingName(x.id); }).slice(0, 3).join(" · ");
  }
  function catOf(it) {
    var id = it.id;
    if (it.custom) return "custom";
    if (id === "omega3") return "omega";
    if (id === "probiotic") return "probiotic";
    if (["redginseng", "milkthistle", "propolis", "lutein", "ginsenoside"].indexOf(id) >= 0) return "herb";
    return it.cat === "supplement" ? "mineral" : (it.cat || "otc");
  }
  function matchCat(it) {
    if (state.cat === "all") return true;
    var c = catOf(it);
    if (state.cat === "omega") return c === "omega";
    return c === state.cat;
  }
  function matchQ(it) {
    if (!state.q) return true;
    if (it.custom) { return (it.name || "").toLowerCase().indexOf(state.q) >= 0; }
    var hay = [it.name.ko, it.name.en].join(" ");
    (it.ingredients || []).forEach(function (x) { hay += " " + ingName(x.id) + " " + (x.id || ""); });
    return hay.toLowerCase().indexOf(state.q) >= 0;
  }

  /* ── picker render ── */
  function renderCats() {
    var host = $("#cats"); host.innerHTML = "";
    CATS.forEach(function (c) {
      var b = el("button", "cat-tab");
      b.type = "button"; b.setAttribute("role", "tab");
      b.setAttribute("aria-selected", state.cat === c ? "true" : "false");
      b.textContent = t("cat." + c);
      b.addEventListener("click", function () { state.cat = c; renderCats(); renderChips(); });
      host.appendChild(b);
    });
  }

  function renderChips() {
    var host = $("#chips"); host.innerHTML = "";
    var list = allItems().filter(function (it) { return matchCat(it) && matchQ(it); });
    if (state.cat === "custom" && !state.q) {
      var add = el("button", "chip");
      add.type = "button";
      add.innerHTML = '<span class="ic">＋</span><span class="tx"><b>' + t("add.title") + "</b><span>&nbsp;</span></span>";
      add.addEventListener("click", openSheet);
      host.appendChild(add);
    }
    list.forEach(function (it) {
      var on = !!state.sel[it.id];
      var b = el("button", "chip");
      b.type = "button";
      b.setAttribute("aria-pressed", on ? "true" : "false");
      b.dataset.id = it.id;
      var title = it.custom ? it.name : tr(it.name);
      b.innerHTML = '<span class="ic">' + (it.icon || "💊") + '</span><span class="tx"><b>' + esc(title) + "</b><span>" + esc(itemIngredientText(it) || (it.dose ? tr(it.dose) : "")) + '</span></span><span class="tick">✓</span>';
      b.addEventListener("click", function () { toggle(it.id); });
      host.appendChild(b);
    });
    $("#noResult").classList.toggle("hidden", list.length > 0 || state.cat === "custom");
    if (!list.length) $("#noResult").textContent = state.q ? t("search") + " · " + state.q : "—";
    $("#rxNotice").classList.toggle("hidden", !Object.keys(state.sel).some(function (id) { var it = itemById(id); return it && catOf(it) === "rx"; }));
  }

  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]; }); }

  function toggle(id) {
    if (state.sel[id]) delete state.sel[id]; else state.sel[id] = { amt: null, freq: 1, food: null };
    storeJSON("sel", state.sel);
    syncUrl();
    renderChips(); renderTray();
    if (state.plan) compute(true);
  }

  function renderTray() {
    var ids = Object.keys(state.sel);
    $("#trayCount").textContent = t("tray.count", { n: ids.length });
    var host = $("#trayMinis"); host.innerHTML = "";
    ids.slice(0, 6).forEach(function (id) {
      var it = itemById(id); if (!it) return;
      var s = el("span", "mini", esc(it.custom ? it.name : tr(it.name)));
      host.appendChild(s);
    });
    if (ids.length > 6) host.appendChild(el("span", "mini", "+" + (ids.length - 6)));
    $("#trayGo").disabled = ids.length === 0;
  }

  /* ── custom add sheet ── */
  var sheetCtx = { freq: 1, food: "after" };
  function openSheet() {
    $("#sheetBg").classList.remove("hidden");
    $("#sName").value = ""; $("#sDose").value = "";
    var sel = $("#sIng"); sel.innerHTML = '<option value="">—</option>';
    Object.keys(DB.ingredients || {}).forEach(function (k) {
      var o = document.createElement("option"); o.value = k; o.textContent = ingName(k); sel.appendChild(o);
    });
    sheetCtx = { freq: 1, food: "after" };
    syncSeg("#sFreq", "1"); syncSeg("#sFood", "after");
    setTimeout(function () { $("#sName").focus(); }, 30);
  }
  function closeSheet() { $("#sheetBg").classList.add("hidden"); }
  function syncSeg(sel, v) { $$(sel + " button").forEach(function (b) { b.setAttribute("aria-pressed", b.dataset.v === String(v) ? "true" : "false"); }); }

  /* ── compute ── */
  function selectionArray() {
    return Object.keys(state.sel).map(function (id) {
      var it = itemById(id), s = state.sel[id] || {};
      return { id: id, amt: s.amt, freq: s.freq || 1, food: s.food || null, item: it };
    }).filter(function (x) { return !!x.item; });
  }

  function compute(silent) {
    var sel = selectionArray();
    if (!sel.length) { state.plan = null; $("#results").classList.add("hidden"); return; }
    var plan;
    if (ENG && typeof ENG.analyze === "function") {
      plan = ENG.analyze({ db: DB, selection: sel, times: state.times, now: new Date() });
    } else {
      plan = { score: 0, warnings: [], schedule: {}, moves: [], unscheduled: [] };
    }
    state.plan = plan;
    $("#results").classList.remove("hidden");
    renderScore(plan);
    renderWarnings(plan);
    renderSchedule(plan);
    renderChecks(plan);
    renderCalendar();
    renderAlarmCard();
    pushScheduleSync();
    tick();
    if (!silent) $("#results").scrollIntoView({ behavior: "smooth", block: "start" });
  }

  /* ── score ── */
  function renderScore(plan) {
    var score = Math.max(0, Math.min(100, Math.round(plan.score || 0)));
    var C = 2 * Math.PI * 44;
    var ring = $("#gaugeRing");
    ring.setAttribute("stroke-dasharray", C.toFixed(1));
    ring.setAttribute("stroke-dashoffset", (C * (1 - score / 100)).toFixed(1));
    ring.setAttribute("stroke", score >= 80 ? "var(--safe)" : score >= 60 ? "var(--caution)" : score >= 40 ? "var(--high)" : "var(--critical)");
    $("#gaugeVal").textContent = score;
    var w = (plan.warnings || []).filter(function (x) { return x.kind !== "scheduleReview"; });
    var cnt = { dup: 0, absorb: 0, pharm: 0, syn: 0, food: 0 };
    w.forEach(function (x) {
      if (x.kind === "duplicate" || x.kind === "over") cnt.dup++;
      else if (x.kind === "food") cnt.food++;
      else if (x.kind === "rx") cnt.pharm++;
      else if (x.kind === "synergy") cnt.syn++;
      else cnt.absorb++;
    });
    var host = $("#gaugeBadges"); host.innerHTML = "";
    if (!w.length) host.appendChild(badge("safe", "✓", t("warn.none")));
    if (cnt.dup) host.appendChild(badge("caution", "◎", t("warn.duplicate") + " " + cnt.dup));
    if (cnt.absorb) host.appendChild(badge("high", "⏱", t("warn.absorb") + " " + cnt.absorb));
    if (cnt.pharm) host.appendChild(badge("critical", "☎", t("warn.pharmacist") + " " + cnt.pharm));
    if (cnt.syn) host.appendChild(badge("synergy", "＋", t("warn.synergy") + " " + cnt.syn));
    if (cnt.food) host.appendChild(badge("muted", "·", t("warn.food") + " " + cnt.food));
    $("#warnHint").textContent = Object.keys(state.sel).length < 2 ? t("warn.empty") : "";
  }
  function badge(cls, icon, text) { return el("span", "badge " + cls, icon + " " + esc(text)); }

  function renderWarnings(plan) {
    var host = $("#warnList"); host.innerHTML = "";
    (plan.warnings || []).filter(function (w) { return w.kind !== "scheduleReview"; }).forEach(function (w) {
      var lvl = w.kind === "synergy" ? "syn" : "lv" + Math.min(3, Math.max(1, w.level || 1));
      var node = el("div", "witem " + lvl);
      node.innerHTML = '<div class="wt">' + (w.kind === "synergy" ? "＋" : "⚠") + " " + esc(tr(w.title)) + "</div>" +
        '<div class="wd">' + esc(tr(w.detail)) + "</div>" +
        (w.fix ? '<div class="fix">' + esc(tr(w.fix)) + "</div>" : "");
      host.appendChild(node);
    });
  }

  /* ── schedule ── */
  function timeToMin(hhmm) { var p = String(hhmm || "00:00").split(":"); return (+p[0]) * 60 + (+(p[1] || 0)); }
  function minToHHMM(m) { m = ((m % 1440) + 1440) % 1440; return ("0" + Math.floor(m / 60)).slice(-2) + ":" + ("0" + (m % 60)).slice(-2); }
  function nowMin() { var d = new Date(); return d.getHours() * 60 + d.getMinutes(); }
  function todayKey() { var d = new Date(); return d.getFullYear() + "-" + (d.getMonth() + 1) + "-" + d.getDate(); }

  function renderSchedule(plan) {
    var host = $("#timeline"); host.innerHTML = "";
    var sched = plan.schedule || {};
    var moves = plan.moves || [];
    var total = 0;
    SLOT_KEYS.forEach(function (k) { total += (sched[k] || []).length; });
    $("#schedSub").textContent = t("sched.sub", { n: total });
    var cur = nowMin();
    var nearest = null;
    SLOT_KEYS.forEach(function (k) {
      var ids = sched[k] || [];
      var tm = timeToMin(state.times[k]);
      var row = el("div", "trow" + (ids.length ? "" : " empty"));
      if (ids.length && tm <= cur) row.classList.add("past");
      var left = el("div", "tl", "<b class='num'>" + state.times[k] + "</b><span>" + esc(t("slot." + k)) + "</span>");
      var card = el("div", "tcard");
      if (!ids.length) {
        card.textContent = "—";
      } else {
        var pills = el("div", "tpills");
        ids.forEach(function (id) {
          var it = itemById(id); if (!it) return;
          var p = el("span", "tpill", (it.icon || "💊") + " " + esc(it.custom ? it.name : tr(it.name)));
          pills.appendChild(p);
        });
        card.appendChild(pills);
        moves.filter(function (m) { return m.to === k; }).forEach(function (m) {
          var it = itemById(m.itemId);
          var note = el("span", "tmove", "↕ " + esc(tr(m.reason) || t("sched.reason", { name: it ? (it.custom ? it.name : tr(it.name)) : "", gap: 2 })));
          card.appendChild(note);
        });
      }
      row.appendChild(left); row.appendChild(card);
      host.appendChild(row);
    });
    // 다음 슬롯 표시
    SLOT_KEYS.forEach(function (k) {
      var ids = sched[k] || []; if (!ids.length) return;
      var tm = timeToMin(state.times[k]);
      var diff = tm - cur; if (diff < 0) diff += 1440;
      if (!nearest || diff < nearest.diff) nearest = { k: k, diff: diff, tm: tm, ids: ids };
    });
    state.nearest = nearest;
    if ((plan.warnings || []).some(function (w) { return w.kind === "scheduleReview"; })) {
      host.appendChild(el("p", "hint", "⚠️ " + esc(t("sched.note"))));
    }
  }

  /* ── countdown ── */
  function tick() {
    if (!state.plan) return;
    var n = state.nearest;
    if (!n) {
      $("#cdTime").textContent = "--:--:--"; $("#cdWhere").textContent = "—"; $("#cdSlot").textContent = t("count.none");
      $("#cdWhere2").textContent = ""; return;
    }
    var key = todayKey() + "|" + n.k;
    var done = !!state.done[key];
    var now = new Date();
    var target = new Date(now.getFullYear(), now.getMonth(), now.getDate(), Math.floor(n.tm / 60), n.tm % 60, 0, 0);
    var secs = Math.round((target - now) / 1000);
    var label = t("slot." + n.k);
    $("#cdWhere").textContent = state.times[n.k];
    $("#cdSlot").textContent = label;
    $("#cdWhere2").textContent = state.times[n.k] + " · " + label + " · " + n.ids.length + "✓";
    var big = $("#cdTime"), ring = $("#cdRing");
    if (done) {
      big.textContent = "✓"; big.classList.remove("late");
      $("#cdWhere2").textContent = t("check.all");
      ring.setAttribute("stroke-dashoffset", "0");
      $("#cdTaken").disabled = true;
      return;
    }
    $("#cdTaken").disabled = false;
    if (!done && secs <= 0 && secs > -ALARM_GRACE_SEC) maybeFireAlarm(n, key);
    if (secs <= 0) {
      var late = Math.floor(-secs / 60);
      big.textContent = minToHHMM(n.tm); big.classList.add("late");
      if (late >= 1) $("#cdWhere2").textContent = t("count.late", { m: late }) + " · " + label;
      ring.setAttribute("stroke-dashoffset", "0");
    } else {
      var hh = Math.floor(secs / 3600), mm = Math.floor((secs % 3600) / 60), ss = secs % 60;
      big.textContent = ("0" + hh).slice(-2) + ":" + ("0" + mm).slice(-2) + ":" + ("0" + ss).slice(-2);
      big.classList.remove("late");
      var C = 2 * Math.PI * 52;
      var frac = Math.min(1, secs / (12 * 3600));
      ring.setAttribute("stroke-dasharray", C.toFixed(1));
      ring.setAttribute("stroke-dashoffset", (C * (1 - frac)).toFixed(1));
    }
  }

  /* ── checklist ── */
  function renderChecks(plan) {
    var host = $("#checks"); host.innerHTML = "";
    var sched = plan.schedule || {};
    var total = 0, doneCount = 0;
    SLOT_KEYS.forEach(function (k) {
      var ids = sched[k] || []; if (!ids.length) return;
      total++;
      var key = todayKey() + "|" + k;
      var done = !!state.done[key];
      if (done) doneCount++;
      var row = el("div", "chk"); row.dataset.done = done ? "1" : "0";
      var btn = el("button", "box", "✓"); btn.type = "button";
      btn.setAttribute("aria-label", t("count.taken"));
      btn.addEventListener("click", function () {
        if (state.done[key]) delete state.done[key]; else state.done[key] = 1;
        storeJSON("done", state.done);
        renderChecks(state.plan); tick();
        if (state.nearest && todayKey() + "|" + state.nearest.k === key) renderChecks(state.plan);
      });
      var names = ids.map(function (id) { var it = itemById(id); return it ? (it.custom ? it.name : tr(it.name)) : ""; }).filter(Boolean);
      var info = el("div", "ci", "<b>" + esc(t("slot." + k)) + "</b><span>" + esc(names.join(", ")) + "</span>");
      var tm = el("div", "tm num", state.times[k]);
      row.appendChild(btn); row.appendChild(info); row.appendChild(tm);
      host.appendChild(row);
    });
    var pct = total ? Math.round(doneCount / total * 100) : 0;
    $("#progBar").style.width = pct + "%";
    $("#progText").textContent = t("check.progress", { done: doneCount, total: total });
    $("#allDone").innerHTML = (total && doneCount === total) ? '<div class="badge-done">✓ ' + esc(t("check.all")) + "</div>" : "";
  }

  /* ── ICS ── */
  function download(name, text, mime) {
    var blob = new Blob([text], { type: mime || "text/plain;charset=utf-8" });
    var url = URL.createObjectURL(blob);
    var a = document.createElement("a");
    a.href = url; a.download = name;
    document.body.appendChild(a); a.click();
    setTimeout(function () { URL.revokeObjectURL(url); a.remove(); }, 800);
  }

  function icsText() {
    if (!state.plan) return "";
    if (ENG && typeof ENG.buildICS === "function") {
      var d = new Date();
      var ymd = d.getFullYear() + "-" + ("0" + (d.getMonth() + 1)).slice(-2) + "-" + ("0" + d.getDate()).slice(-2);
      return ENG.buildICS({
        db: DB, plan: state.plan, times: state.times, lang: state.lang,
        alarmMin: state.alarmMin, start: ymd,
        title: (I18N[state.lang] && I18N[state.lang]["app.title"]) || "약체크",
        namesFor: function (id) { var it = itemById(id); return it ? (it.custom ? it.name : tr(it.name)) : id; }
      });
    }
    return "";
  }

  /* ══ 알람: 소리 · 진동 ══════════════════════════════════════ */
  var AudioKit = (function () {
    var ctx = null;
    function ac() {
      if (ctx) return ctx;
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      try { ctx = new AC(); } catch (e) { ctx = null; }
      return ctx;
    }
    function unlock() {
      var c = ac(); if (!c) return false;
      if (c.state === "suspended") { try { c.resume(); } catch (e) {} }
      return true;
    }
    function chime(rounds) {
      var c = ac(); if (!c) return false;
      if (c.state === "suspended") { try { c.resume(); } catch (e) {} }
      var notes = [880, 1174.66, 880], t0 = c.currentTime + 0.04;
      for (var r = 0; r < (rounds || 2); r++) {
        for (var i = 0; i < notes.length; i++) {
          var t = t0 + r * 0.95 + i * 0.19;
          var o = c.createOscillator(), g = c.createGain();
          o.type = "sine"; o.frequency.value = notes[i];
          g.gain.setValueAtTime(0.0001, t);
          g.gain.exponentialRampToValueAtTime(0.3, t + 0.04);
          g.gain.exponentialRampToValueAtTime(0.0008, t + 0.62);
          o.connect(g); g.connect(c.destination);
          o.start(t); o.stop(t + 0.66);
        }
      }
      return true;
    }
    return { unlock: unlock, chime: chime };
  })();
  function buzz(pattern) {
    try { if (navigator.vibrate) navigator.vibrate(pattern || [220, 120, 220, 120, 320]); } catch (e) {}
  }

  /* ══ 알림 권한 · 시스템 알림 ════════════════════════════════ */
  function askPermission() {
    if (!("Notification" in window)) return Promise.resolve("unsupported");
    var p = Notification.permission;
    if (p === "granted" || p === "denied") return Promise.resolve(p);
    try {
      var r = Notification.requestPermission();
      if (r && typeof r.then === "function") return r.catch(function () { return "denied"; });
      return new Promise(function (res) { Notification.requestPermission(function (q) { res(q); }); });
    } catch (e) { return Promise.resolve("denied"); }
  }
  function swRegister() {
    if (!("serviceWorker" in navigator)) return Promise.reject(new Error("nosw"));
    return navigator.serviceWorker.getRegistration("./").then(function (reg) {
      return reg || navigator.serviceWorker.register("./sw.js", { scope: "./" });
    });
  }
  /* 시스템 알림은 Service Worker 로 보낸다(안드로이드 Chrome 은 new Notification() 이 막힌다). */
  function notifyNow(title, body, tag) {
    var opts = {
      body: body || "", icon: "./og.png", badge: "./og.png",
      tag: tag || "medcheck", renotify: true, lang: state.lang,
      vibrate: [220, 120, 220, 120, 320],
      data: { url: location.origin + location.pathname }
    };
    if (!("Notification" in window) || Notification.permission !== "granted") return Promise.resolve("none");
    return swRegister()
      .then(function (reg) { return reg.showNotification(title, opts); })
      .then(function () { return "sw"; })
      .catch(function () {
        try { new Notification(title, opts); return "native"; } catch (e) { return "none"; }
      });
  }

  /* ══ 웹 푸시 구독 (앱을 닫아도 오는 알림) ═══════════════════ */
  function b64uToBytes(s) {
    s = String(s || "").replace(/-/g, "+").replace(/_/g, "/");
    while (s.length % 4) s += "=";
    var bin = atob(s), out = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  }
  function bytesToB64u(buf) {
    var b = new Uint8Array(buf), s = "";
    for (var i = 0; i < b.length; i++) s += String.fromCharCode(b[i]);
    return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  }
  function pushSupported() {
    return ("serviceWorker" in navigator) && ("PushManager" in window) &&
      ("Notification" in window) && window.isSecureContext !== false;
  }
  function tzName() {
    try { return Intl.DateTimeFormat().resolvedOptions().timeZone || "Asia/Seoul"; } catch (e) { return "Asia/Seoul"; }
  }
  function activeSlotKeys() {
    var sched = (state.plan && state.plan.schedule) || {};
    return SLOT_KEYS.filter(function (k) { return (sched[k] || []).length; });
  }
  function slotNames(k) {
    var sched = (state.plan && state.plan.schedule) || {};
    return (sched[k] || []).map(function (id) {
      var it = itemById(id);
      return it ? (it.custom ? it.name : tr(it.name)) : "";
    }).filter(Boolean);
  }
  /* 서버(발송 스크립트)에 넘기는 복용 일정 */
  function schedulePayload() {
    return {
      v: 1, lang: state.lang, tz: tzName(), ts: Date.now(),
      slots: activeSlotKeys().map(function (k) {
        return { k: k, t: state.times[k], l: t("slot." + k), n: slotNames(k).slice(0, 8) };
      })
    };
  }
  function sbPost(fn, body) {
    return fetch(SB_URL + "/rest/v1/rpc/" + fn, {
      method: "POST", cache: "no-store",
      headers: {
        "apikey": SB_PUB_KEY, "Authorization": "Bearer " + SB_PUB_KEY,
        "Content-Type": "application/json", "Accept": "application/json"
      },
      body: JSON.stringify(body)
    });
  }
  function pushSync(sub) {
    sub = sub || state.push.sub;
    if (!sub) return Promise.resolve(false);
    var body = {
      p_endpoint: sub.endpoint,
      p_p256dh: bytesToB64u(sub.getKey("p256dh")),
      p_auth: bytesToB64u(sub.getKey("auth")),
      p_targets: { __medcheck: schedulePayload() },
      p_keywords: [],
      p_ua: String(navigator.userAgent || "").slice(0, 180)
    };
    return sbPost("push_upsert", body).then(function (r) {
      if (!r.ok) return false;
      store("pushSyncAt", String(Date.now()));
      return true;
    }).catch(function () { return false; });
  }
  function pushScheduleSync(delay) {
    if (!state.push.sub) return;
    clearTimeout(state.push.syncTimer);
    state.push.syncTimer = setTimeout(function () { pushSync(); }, typeof delay === "number" ? delay : 1500);
  }
  function pushEnable() {
    if (!pushSupported()) return Promise.resolve({ ok: false, reason: "unsupported" });
    if (!state.plan || !Object.keys(state.sel).length) return Promise.resolve({ ok: false, reason: "noschedule" });
    return askPermission().then(function (perm) {
      if (perm !== "granted") return { ok: false, reason: perm };
      return swRegister().then(function (reg) {
        state.push.reg = reg;
        return reg.pushManager.getSubscription().then(function (s) {
          if (s) return s;
          return reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64uToBytes(VAPID_PUBLIC) });
        });
      }).then(function (sub) {
        state.push.sub = sub;
        return pushSync(sub).then(function (ok) { return { ok: !!ok, reason: ok ? "" : "save" }; });
      });
    }).catch(function (e) {
      return { ok: false, reason: String((e && (e.name || e.message)) || "error") };
    });
  }
  function pushDisable() {
    var get = state.push.sub ? Promise.resolve(state.push.sub)
      : swRegister().then(function (reg) { return reg.pushManager.getSubscription(); }).catch(function () { return null; });
    return Promise.resolve(get).catch(function () { return null; }).then(function (s) {
      if (!s) { state.push.sub = null; return true; }
      var del = sbPost("push_delete", { p_endpoint: s.endpoint }).catch(function () {});
      return del.then(function () { return s.unsubscribe().catch(function () { return false; }); })
        .then(function () { state.push.sub = null; return true; });
    });
  }
  function pushRefresh() {
    if (!pushSupported() || !navigator.serviceWorker.getRegistration) { renderAlarmCard(); return Promise.resolve(null); }
    return navigator.serviceWorker.getRegistration("./").then(function (reg) {
      state.push.reg = reg || null;
      return reg ? reg.pushManager.getSubscription() : null;
    }).then(function (sub) {
      state.push.sub = sub || null;
      renderAlarmCard();
      if (state.push.sub) {
        var last = 0;
        try { last = parseInt(store("pushSyncAt") || "0", 10) || 0; } catch (e) {}
        if (!last || Date.now() - last > PUSH_SYNC_MS) pushScheduleSync(0);
      }
      return state.push.sub;
    }).catch(function () { state.push.sub = null; renderAlarmCard(); return null; });
  }
  function effectivePushState() {
    if (!pushSupported()) return "unsupported";
    if (Notification.permission === "denied") return "denied";
    if (state.push.sub) return "on";
    return "off";
  }
  function renderAlarmCard() {
    var btn = $("#alarmToggle"); if (!btn) return;
    var st = effectivePushState();
    var txt = t(st === "on" ? "notify.state.on" : st === "denied" ? "notify.state.blocked" : st === "unsupported" ? "notify.state.unsupported" : "notify.state.off");
    if (st === "on") {
      var times = activeSlotKeys().map(function (k) { return state.times[k]; });
      if (times.length) txt += " · " + times.join(" · ");
    }
    $("#alarmStateText").textContent = txt;
    $("#alarmDot").setAttribute("data-state", st);
    btn.textContent = st === "on" ? t("notify.off") : t("notify.enable");
    btn.classList.toggle("is-on", st === "on");
    btn.disabled = (st === "unsupported");
  }
  function setHint(msg, ok, dyn) {
    var h = $("#notifyHint"); if (!h) return;
    h.textContent = msg || "";
    h.classList.toggle("ok", !!msg && ok !== false);
    h.classList.toggle("warn", !!msg && ok === false);
    state.hintDyn = !!dyn;
  }
  function isIOS() {
    var ua = navigator.userAgent || "";
    return /iP(hone|ad|od)/.test(ua) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  }
  function isStandalone() {
    return (window.navigator.standalone === true) || (window.matchMedia && window.matchMedia("(display-mode: standalone)").matches);
  }
  function autoHint() {
    if (state.hintDyn) return;
    var st = effectivePushState();
    if (st === "denied") { setHint(t("notify.hint.blocked"), false); return; }
    if (st === "unsupported") { setHint(t("notify.state.unsupported"), false); return; }
    if (st === "off" && isIOS() && !isStandalone()) { setHint(t("notify.hint.ios"), false); return; }
    setHint("", true);
  }

  /* ══ 인앱 알람 배너 ════════════════════════════════════════ */
  var alarmSlot = null, alarmTimer = null;
  function showAlarmBar(title, desc, slotKey) {
    alarmSlot = slotKey || null;
    $("#alarmTitle").textContent = title;
    $("#alarmDesc").textContent = desc || "";
    $("#alarmBar").classList.remove("hidden");
    clearTimeout(alarmTimer);
    alarmTimer = setTimeout(hideAlarmBar, 5 * 60 * 1000);
  }
  function hideAlarmBar() { clearTimeout(alarmTimer); $("#alarmBar").classList.add("hidden"); }
  function fireDoseAlarm(n, key) {
    var title = t("alarm.title");
    var body = t("alarm.body", { time: state.times[n.k], slot: t("slot." + n.k), names: slotNames(n.k).join(", ") });
    state.fired[key] = Date.now();
    storeJSON("fired", state.fired);
    showAlarmBar(title, body, n.k);
    AudioKit.chime(2);
    buzz();
    notifyNow(title, body, "medcheck-" + key);
  }
  function maybeFireAlarm(n, key) {
    if (!n || !state.times[n.k] || state.done[key] || state.fired[key]) return;
    fireDoseAlarm(n, key);
  }

  /* ══ 테스트 알림 ════════════════════════════════════════ */
  function testNotification() {
    var n = state.nearest;
    var body = n
      ? t("alarm.body", { time: state.times[n.k], slot: t("slot." + n.k), names: slotNames(n.k).join(", ") })
      : t("notify.sub");
    var title = t("notify.testTitle");
    showAlarmBar(title, body, n ? n.k : null);
    AudioKit.chime(1);
    buzz([120, 80, 120]);
    askPermission().then(function (p) {
      if (p !== "granted") {
        setHint(p === "denied" ? t("notify.test.inapp") + " " + t("notify.hint.blocked")
          : p === "unsupported" ? t("notify.state.unsupported") + " " + t("notify.test.inapp")
            : t("notify.test.inapp"), false, true);
        renderAlarmCard();
        return;
      }
      return notifyNow(title, body, "medcheck-test").then(function (kind) {
        setHint(kind === "none" ? t("notify.test.inapp") : t("notify.test.ok"), kind !== "none", true);
        renderAlarmCard();
      });
    });
  }

  /* ══ 구글 캘린더 원탭(보조) ════════════════════════════════ */
  function pad2(n) { return ("0" + n).slice(-2); }
  function gcalDates(hhmm) {
    var d = new Date(), p = String(hhmm || "08:00").split(":");
    var st = new Date(d.getFullYear(), d.getMonth(), d.getDate(), (+p[0]) || 0, (+p[1]) || 0, 0, 0);
    var en = new Date(st.getTime() + 15 * 60000);
    function f(x) {
      return "" + x.getFullYear() + pad2(x.getMonth() + 1) + pad2(x.getDate()) +
        "T" + pad2(x.getHours()) + pad2(x.getMinutes()) + "00";
    }
    return f(st) + "/" + f(en);
  }
  function gcalUrl(k) {
    var names = slotNames(k);
    var q = [
      "action=TEMPLATE",
      "text=" + encodeURIComponent(t("app.title") + " · " + t("slot." + k) + " (" + names.length + ") · " + t("cal.review")),
      "dates=" + gcalDates(state.times[k]),
      "ctz=" + encodeURIComponent(tzName()),
      "details=" + encodeURIComponent(names.join(", ") + "\n" + t("cal.notice")),
      "recur=" + encodeURIComponent("RRULE:FREQ=DAILY"),
      "trp=true"
    ];
    return "https://calendar.google.com/calendar/render?" + q.join("&");
  }
  function renderCalendar() {
    var host = $("#gcalList"); if (!host) return;
    var keys = activeSlotKeys();
    var sig = keys.map(function (k) { return k + state.times[k]; }).join("|") + "#" + state.lang;
    if (sig === state.calSig) return;
    state.calSig = sig;
    host.innerHTML = "";
    keys.forEach(function (k) {
      var names = slotNames(k);
      var a = document.createElement("a");
      a.className = "btn-gcal";
      a.href = gcalUrl(k);
      a.target = "_blank";
      a.rel = "noopener";
      a.setAttribute("aria-label", t("cal.gcal") + " · " + state.times[k] + " " + t("slot." + k));
      a.innerHTML = '<span class="gi" aria-hidden="true">📅</span><span class="gt"><b class="num">' +
        esc(state.times[k]) + " · " + esc(t("slot." + k)) + "</b><span>" +
        esc(names.join(", ").slice(0, 46)) + '</span></span><span class="ga" aria-hidden="true">＋</span>';
      host.appendChild(a);
    });
  }

  /* ── PNG 카드 ── */
  function drawCard() {
    var W = 1080, H = 1350, pad = 72;
    var c = document.createElement("canvas"); c.width = W; c.height = H;
    var g = c.getContext("2d");
    var dark = false;
    g.fillStyle = "#F5F8FC"; g.fillRect(0, 0, W, H);
    var grd = g.createLinearGradient(0, 0, W, 260);
    grd.addColorStop(0, "#0D9488"); grd.addColorStop(1, "#1D6FF2");
    g.fillStyle = grd; g.fillRect(0, 0, W, 200);
    g.fillStyle = "#fff"; g.textBaseline = "top";
    g.font = "800 62px Inter, 'Noto Sans KR', sans-serif";
    g.fillText(t("app.title") + " MEDCHECK", pad, 54);
    g.font = "600 30px Inter, 'Noto Sans KR', sans-serif";
    g.fillStyle = "rgba(255,255,255,.92)";
    g.fillText(t("app.tagline"), pad, 132);

    var y = 250;
    var score = Math.max(0, Math.min(100, Math.round((state.plan && state.plan.score) || 0)));
    g.fillStyle = "#122033";
    g.font = "800 40px Inter, 'Noto Sans KR', sans-serif";
    g.fillText(t("gauge.label"), pad, y);
    g.fillStyle = "#0D9488";
    g.font = "850 92px Inter, sans-serif";
    g.fillText(String(score), pad + 360, y - 24);
    g.fillStyle = "#5A6B80"; g.font = "600 26px Inter, 'Noto Sans KR', sans-serif";
    g.fillText(t("gauge.note"), pad, y + 58);

    y = 400;
    var sched = (state.plan && state.plan.schedule) || {};
    SLOT_KEYS.forEach(function (k) {
      var ids = sched[k] || [];
      g.fillStyle = "#EEF4FA"; g.beginPath();
      if (g.roundRect) g.roundRect(pad, y, W - pad * 2, 118, 20); else g.rect(pad, y, W - pad * 2, 118);
      g.fill();
      g.fillStyle = "#0D9488"; g.font = "850 44px Inter, sans-serif";
      g.fillText(state.times[k], pad + 26, y + 18);
      g.fillStyle = "#5A6B80"; g.font = "700 22px Inter, 'Noto Sans KR', sans-serif";
      g.fillText(t("slot." + k), pad + 26, y + 72);
      g.fillStyle = "#122033"; g.font = "700 30px Inter, 'Noto Sans KR', sans-serif";
      var txt = ids.length ? (state.hideNames ? ids.length + " · " + t("slot." + k) : ids.map(function (id) {
        var it = itemById(id); return it ? (it.custom ? it.name : tr(it.name)) : "";
      }).filter(Boolean).join(", ")) : "—";
      wrapText(g, txt, pad + 210, y + 26, W - pad * 2 - 240, 40, 2);
      y += 132;
    });

    var wcount = ((state.plan && state.plan.warnings) || []).filter(function (x) { return x.kind !== "scheduleReview"; }).length;
    y += 6;
    g.fillStyle = "#5A6B80"; g.font = "600 26px Inter, 'Noto Sans KR', sans-serif";
    g.fillText("• " + t("warn.title") + " " + wcount, pad, y);
    g.fillStyle = "#122033"; g.font = "600 28px Inter, 'Noto Sans KR', sans-serif";
    wrapText(g, t("disclaim"), pad, y + 46, W - pad * 2, 38, 3);

    g.fillStyle = "#94A3B8"; g.font = "600 24px Inter, sans-serif";
    g.fillText("sw391011-png.github.io/medcheck/", pad, H - 96);
    g.fillText(new Date().toLocaleDateString(), W - pad - 170, H - 96);

    waitFonts().then(function () {
      c.toBlob(function (b) {
        var url = URL.createObjectURL(b);
        var a = document.createElement("a"); a.href = url; a.download = "medcheck-card.png";
        document.body.appendChild(a); a.click();
        setTimeout(function () { URL.revokeObjectURL(url); a.remove(); }, 800);
        toast(t("share.cta"));
      }, "image/png");
    });
  }
  function wrapText(g, text, x, y, maxW, lh, maxLines) {
    var words = String(text).split(/(\s|,)/), line = "", lines = [];
    for (var i = 0; i < words.length; i++) {
      var test = line + words[i];
      if (g.measureText(test).width > maxW && line) { lines.push(line); line = words[i]; }
      else line = test;
    }
    if (line) lines.push(line);
    lines.slice(0, maxLines).forEach(function (l, i) { g.fillText(l, x, y + i * lh); });
  }
  function waitFonts() { return (document.fonts && document.fonts.ready) ? document.fonts.ready : Promise.resolve(); }

  /* ── toast ── */
  var toastTimer = null;
  function toast(msg) {
    var n = $("#toast"); n.textContent = msg; n.classList.remove("hidden");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { n.classList.add("hidden"); }, 2400);
  }

  /* ── URL ── */
  function syncUrl() {
    var ids = Object.keys(state.sel);
    var url = location.pathname + (ids.length ? "?items=" + ids.join(",") + (state.lang !== "ko" ? "&lang=" + state.lang : "") : (state.lang !== "ko" ? "?lang=" + state.lang : ""));
    try { history.replaceState(null, "", url); } catch (e) {}
  }
  function readUrl() {
    var p = new URLSearchParams(location.search);
    var lang = p.get("lang");
    if (lang && LANGS.indexOf(lang) >= 0) state.lang = lang;
    else {
      var nav = (navigator.language || "ko").slice(0, 2);
      state.lang = LANGS.indexOf(nav) >= 0 ? nav : "ko";
    }
    var items = p.get("items");
    if (items) items.split(",").forEach(function (id) { if (itemById(id)) state.sel[id] = { amt: null, freq: 1, food: null }; });
  }

  /* ── events ── */
  function bind() {
    $("#q").addEventListener("input", function (e) {
      state.q = e.target.value.trim().toLowerCase();
      $("#qclear").hidden = !state.q;
      renderChips();
    });
    $("#qclear").addEventListener("click", function () { $("#q").value = ""; state.q = ""; $("#qclear").hidden = true; renderChips(); });
    $("#trayGo").addEventListener("click", function () { compute(false); });
    $("#trayClear").addEventListener("click", function () {
      state.sel = {}; storeJSON("sel", {}); state.plan = null;
      $("#results").classList.add("hidden"); syncUrl(); renderChips(); renderTray();
    });
    $("#langSelect").addEventListener("change", function (e) {
      state.lang = e.target.value;
      store("lang", state.lang);
      applyI18n(); renderCats(); renderChips(); renderTray(); renderFaq(); renderTimeFields();
      if (state.plan) { renderScore(state.plan); renderWarnings(state.plan); renderSchedule(state.plan); renderChecks(state.plan); renderCalendar(); }
      renderAlarmCard();
      autoHint();
      if (state.push.sub) pushScheduleSync();
      syncUrl();
    });
    $$("#icsChips .pill-choice").forEach(function (b) {
      b.addEventListener("click", function () {
        state.alarmMin = +b.dataset.min;
        $$("#icsChips .pill-choice").forEach(function (x) { x.setAttribute("aria-pressed", x === b ? "true" : "false"); });
      });
    });
    $("#icsBtn").addEventListener("click", function () {
      var txt = "";
      try { txt = icsText(); } catch (e) { txt = ""; }
      if (!txt) { toast("ICS error"); return; }
      download("medcheck-alarms.ics", txt, "text/calendar;charset=utf-8");
      toast("medcheck-alarms.ics");
    });
    $("#cdTaken").addEventListener("click", function () {
      if (!state.nearest) return;
      state.done[todayKey() + "|" + state.nearest.k] = 1;
      storeJSON("done", state.done);
      renderChecks(state.plan); tick();
    });
    $("#notifyBtn").addEventListener("click", testNotification);
    $("#alarmToggle").addEventListener("click", function () {
      var btn = this;
      if (btn.disabled || state.push.busy) return;
      AudioKit.unlock();
      state.push.busy = true;
      var turningOff = !!state.push.sub;
      var task = turningOff ? pushDisable() : pushEnable();
      task.then(function (res) {
        state.push.busy = false;
        renderAlarmCard();
        if (turningOff) {
          if (state.push.sub) { setHint(t("notify.fail"), false, true); return; }
          setHint(t("notify.off.ok"), true, true);
          return;
        }
        if (state.push.sub) {
          setHint(t("notify.on.ok"), true, true);
          notifyNow(t("app.title"), t("notify.on.ok"), "medcheck-on");
          return;
        }
        var reason = (res && res.reason) || "";
        if (reason === "denied") setHint(t("notify.hint.blocked"), false, true);
        else if (reason === "unsupported") setHint(t("notify.state.unsupported"), false, true);
        else setHint(t("notify.fail"), false, true);
      });
    });
    $("#toCalBtn").addEventListener("click", function () {
      var fold = $("#calFold"); if (fold) fold.open = true;
      var card = $("#calCard");
      if (card) card.scrollIntoView({ behavior: "smooth", block: "start" });
    });
    $("#alarmTaken").addEventListener("click", function () {
      var k = alarmSlot || (state.nearest && state.nearest.k);
      if (k && state.plan) {
        state.done[todayKey() + "|" + k] = 1;
        storeJSON("done", state.done);
        renderChecks(state.plan);
        tick();
      }
      hideAlarmBar();
    });
    $("#alarmClose").addEventListener("click", hideAlarmBar);
    document.addEventListener("pointerdown", function () { AudioKit.unlock(); }, { once: true });
    document.addEventListener("keydown", function () { AudioKit.unlock(); }, { once: true });
    $("#pngBtn").addEventListener("click", drawCard);
    $("#hideNames").addEventListener("click", function () {
      state.hideNames = !state.hideNames;
      $("#hideNames").setAttribute("aria-pressed", state.hideNames ? "true" : "false");
    });
    $("#linkBtn").addEventListener("click", function () {
      var ids = Object.keys(state.sel);
      var url = location.origin + location.pathname + "?items=" + ids.join(",") + "&lang=" + state.lang;
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(url).then(function () { toast(t("share.copied")); }, function () { toast(url); });
      } else { toast(url); }
    });
    $("#timeEditBtn").addEventListener("click", function () {
      $("#timeEditor").classList.toggle("hidden");
    });
    $("#timeResetBtn").addEventListener("click", function () {
      state.times = Object.assign({}, DEFAULT_TIMES);
      storeJSON("times", state.times);
      renderTimeFields(); renderSchedule(state.plan); tick(); renderChecks(state.plan);
    });
    // sheet
    $("#sCancel").addEventListener("click", closeSheet);
    $("#sheetBg").addEventListener("click", function (e) { if (e.target === $("#sheetBg")) closeSheet(); });
    $$("#sFreq button").forEach(function (b) { b.addEventListener("click", function () { sheetCtx.freq = +b.dataset.v; syncSeg("#sFreq", b.dataset.v); }); });
    $$("#sFood button").forEach(function (b) { b.addEventListener("click", function () { sheetCtx.food = b.dataset.v; syncSeg("#sFood", b.dataset.v); }); });
    $("#sSave").addEventListener("click", function () {
      var name = $("#sName").value.trim();
      if (!name) { $("#sName").focus(); return; }
      var ing = $("#sIng").value;
      var dose = $("#sDose").value.trim();
      var id = "custom_" + Date.now().toString(36);
      var it = {
        id: id, custom: true, name: name, icon: "💊", cat: "custom",
        dose: { ko: dose || t("add.unknown"), en: dose || t("add.unknown") },
        slots: sheetCtx.food === "before" ? ["emptyAM"] : (sheetCtx.food === "after" ? ["morning"] : []),
        withFood: sheetCtx.food === "after",
        est: !dose,
        ingredients: ing ? [{ id: ing, amt: dose ? parseFloat(dose) || null : null }] : [],
        cautions: []
      };
      state.custom.push(it);
      storeJSON("custom", state.custom);
      state.sel[id] = { amt: dose || null, freq: sheetCtx.freq, food: sheetCtx.food, doseUnknown: !dose };
      storeJSON("sel", state.sel);
      closeSheet(); renderChips(); renderTray(); compute(true);
    });
    document.addEventListener("keydown", function (e) { if (e.key === "Escape") closeSheet(); });
  }

  function renderTimeFields() {
    var host = $("#slotTimeFields"); host.innerHTML = "";
    SLOT_KEYS.forEach(function (k) {
      var wrap = el("div", "field");
      var lab = el("label", null, esc(t("slot." + k)));
      var inp = document.createElement("input"); inp.type = "time"; inp.value = state.times[k];
      inp.addEventListener("change", function () {
        state.times[k] = inp.value || DEFAULT_TIMES[k];
        storeJSON("times", state.times);
        if (state.plan) { renderSchedule(state.plan); renderChecks(state.plan); renderCalendar(); renderAlarmCard(); pushScheduleSync(); tick(); }
      });
      wrap.appendChild(lab); wrap.appendChild(inp); host.appendChild(wrap);
    });
  }

  function renderFaq() {
    var host = $("#faq");
    if (!window.MEDCHECK_FAQ) { host.innerHTML = ""; return; }
    var list = window.MEDCHECK_FAQ[state.lang] || window.MEDCHECK_FAQ.ko || window.MEDCHECK_FAQ.en;
    if (!list) { host.innerHTML = ""; return; }
    host.innerHTML = "<h3 style='font-size:.95rem;margin:12px 0 0'>" + esc(t("faq.title")) + "</h3>" +
      list.map(function (f) {
        return "<details><summary>" + esc(f.q) + "</summary><p>" + esc(f.a) + "</p></details>";
      }).join("");
  }

  /* ── boot ── */
  function boot() {
    readUrl();
    var savedSel = storeJSON("sel"); if (savedSel && !Object.keys(state.sel).length) state.sel = savedSel;
    state.custom = storeJSON("custom") || [];
    var times = storeJSON("times"); if (times) state.times = Object.assign({}, DEFAULT_TIMES, times);
    state.done = storeJSON("done") || {};
    state.fired = storeJSON("fired") || {};
    var tk0 = todayKey();
    Object.keys(state.fired).forEach(function (k) { if (k.indexOf(tk0 + "|") !== 0) delete state.fired[k]; });
    var savedLang = new URLSearchParams(location.search).get("lang") ? null : store("lang");
    if (savedLang && LANGS.indexOf(savedLang) >= 0) state.lang = savedLang;
    $("#langSelect").value = state.lang;

    initTheme();
    applyI18n();
    renderCats(); renderChips(); renderTray(); renderTimeFields(); renderFaq();
    bind();
    renderAlarmCard();
    autoHint();
    pushRefresh();
    if (Object.keys(state.sel).length) compute(true);
    setInterval(function () { if (state.plan) tick(); }, 1000);
    setInterval(function () { if (state.plan) { renderSchedule(state.plan); } }, 60000);
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
})();
