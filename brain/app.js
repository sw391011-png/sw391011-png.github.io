/* ============================================================
   오늘 내 뇌 상태 v3
   - 5종 미니게임 (반응 / 작업기억 / 스트룹 / 시간감각 / 패턴기억)
   - 날짜 시드 오늘의 공통 챌린지 + 실시간 상위 % (익명 점수 구간 집계)
   - 두뇌 유형 캐릭터 · 오늘의 뇌 나이 · 결과 카드 PNG (4:5 / 9:16)
   - 원탭 컨디션 태그 · 개인 인사이트 · 연속 출석
   - KO / EN / JA
   Vanilla JS · localStorage only · no dependencies
   ============================================================ */
(function () {
  'use strict';

  var LANG_KEY = 'brain_lang';
  var TAG_KEY = 'brain_tags';
  var NICK_KEY = 'brain_nick';
  var SCORING_VERSION = 3;
  var ABORT = { aborted: true };
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var clamp = function (v, a, b) { a = a == null ? 0 : a; b = b == null ? 100 : b; return Math.max(a, Math.min(b, v)); };
  var wait = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
  var pad2 = function (n) { return (n < 10 ? '0' : '') + n; };
  var reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ============================================================
     i18n
     ============================================================ */
  var DICT = window.BRAIN_I18N || { ko: {} };
  var LANG_KEY_SET = ['ko', 'en', 'ja'];
  var lang = (function () {
    try {
      var q = new URLSearchParams(location.search).get('lang');
      if (q && LANG_KEY_SET.indexOf(q) > -1) return q;
      var saved = localStorage.getItem(LANG_KEY);
      if (saved && LANG_KEY_SET.indexOf(saved) > -1) return saved;
      var nav = (navigator.language || 'ko').slice(0, 2).toLowerCase();
      if (nav === 'en') return 'en';
      if (nav === 'ja') return 'ja';
    } catch (e) {}
    return 'ko';
  })();

  function t(key, vars) {
    var pack = DICT[lang] || DICT.ko || {};
    var s = pack[key];
    if (s == null) s = (DICT.ko || {})[key];
    if (s == null) return key;
    if (vars) {
      s = s.replace(/\{(\w+)\}/g, function (m, k) {
        return vars[k] != null ? String(vars[k]) : m;
      });
    }
    return s;
  }

  function applyI18n() {
    document.documentElement.lang = lang === 'ko' ? 'ko' : lang;
    $$('[data-i18n]').forEach(function (el) { el.innerHTML = t(el.getAttribute('data-i18n')); });
    $$('[data-i18n-html]').forEach(function (el) { el.innerHTML = t(el.getAttribute('data-i18n-html')); });
    $$('[data-i18n-aria]').forEach(function (el) { el.setAttribute('aria-label', t(el.getAttribute('data-i18n-aria'))); });
    var ph = $('#challengeName');
    if (ph) ph.placeholder = t('result.cbPlaceholder');
    $$('.lang-switch button').forEach(function (b) {
      b.classList.toggle('on', b.getAttribute('data-lang') === lang);
    });
  }

  function syncFoldLabels() {
    $$('.fold-toggle').forEach(function (b) {
      var sec = b.closest('.panel');
      var open = sec && !sec.classList.contains('is-collapsed');
      b.setAttribute('aria-expanded', String(!!open));
      b.textContent = t(open ? 'fold.less' : 'fold.more');
    });
  }
  function initFolds() {
    $$('.fold-toggle').forEach(function (b) {
      b.addEventListener('click', function () {
        var sec = b.closest('.panel');
        if (!sec) return;
        var collapsed = sec.classList.toggle('is-collapsed');
        b.setAttribute('aria-expanded', String(!collapsed));
        syncFoldLabels();
      });
    });
    syncFoldLabels();
  }

  function setLang(next) {
    if (LANG_KEY_SET.indexOf(next) < 0 || next === lang) return;
    lang = next;
    try { localStorage.setItem(LANG_KEY, next); } catch (e) {}
    applyI18n();
    syncFoldLabels();
    renderHome();
    if (lastResult && !els.result.hidden) renderResult(lastResult);
    renderPomo();
    toast(t('toast.langChanged'));
  }

  function locale() { return lang === 'ko' ? 'ko-KR' : lang === 'ja' ? 'ja-JP' : 'en-US'; }

  /* ============================================================
     config
     ============================================================ */
  var CFG = {
    rt: { practice: 1, trials: 4, maxAttempts: 8, waitMin: 900, waitMax: 2000, window: 1500, gap: 620 },
    wm: { showMs: 1200, answerMs: 10000, items: [4, 5], practice: 3 },
    stroop: { trials: 8, practice: 2, perItemMs: 2000 },
    ts: { targets: [5, 7], readyMs: 700 },
    cp: { items: [4, 5], flashMs: 520, gapMs: 170 }
  };

  var MODES = {
    quick: { games: ['rt', 'wm', 'st'], weights: { r: 25, w: 35, s: 40 }, clock: 'test.clockQuick', label: 'result.modeQuick' },
    full: { games: ['rt', 'wm', 'st', 'ts', 'cp'], weights: { r: 20, w: 25, s: 25, t: 15, p: 15 }, clock: 'test.clockFull', label: 'result.modeFull' }
  };
  var EXTRA_WEIGHT = { go: 10, nb: 10 };

  var GAME_META = {
    rt: { name: 'g.rt.name', sec: 10 },
    wm: { name: 'g.wm.name', sec: 14 },
    st: { name: 'g.st.name', sec: 12 },
    ts: { name: 'g.ts.name', sec: 14 },
    cp: { name: 'g.cp.name', sec: 14 },
    go: { name: 'g.go.name', sec: 25 },
    nb: { name: 'g.nb.name', sec: 25 }
  };

  /* ============================================================
     grade / type / tier / tag data
     ============================================================ */
  var GRADES = [
    {
      min: 90, key: 'full', nameKey: 'grade.full.name', icon: '🔋', accent: '#6fe7c1',
      summaryKey: 'grade.full.summary', shortKey: 'grade.full.short', defKey: 'grade.full.def',
      cardLineKey: 'grade.full.cardline',
      plan: [
        { when: 'plan.when.now', what: 'grade.full.p1t', note: 'grade.full.p1n' },
        { when: 'plan.when.afternoon', what: 'grade.full.p2t', note: 'grade.full.p2n' },
        { when: 'plan.when.evening', what: 'grade.full.p3t', note: 'grade.full.p3n' }
      ],
      cardPlan: ['grade.full.cp1', 'grade.full.cp2']
    },
    {
      min: 75, key: 'clear', nameKey: 'grade.clear.name', icon: '☀️', accent: '#59a4f7',
      summaryKey: 'grade.clear.summary', shortKey: 'grade.clear.short', defKey: 'grade.clear.def',
      cardLineKey: 'grade.clear.cardline',
      plan: [
        { when: 'plan.when.now', what: 'grade.clear.p1t', note: 'grade.clear.p1n' },
        { when: 'plan.when.afternoon', what: 'grade.clear.p2t', note: 'grade.clear.p2n' },
        { when: 'plan.when.evening', what: 'grade.clear.p3t', note: 'grade.clear.p3n' }
      ],
      cardPlan: ['grade.clear.cp1', 'grade.clear.cp2']
    },
    {
      min: 55, key: 'normal', nameKey: 'grade.normal.name', icon: '⛅', accent: '#f4c15d',
      summaryKey: 'grade.normal.summary', shortKey: 'grade.normal.short', defKey: 'grade.normal.def',
      cardLineKey: 'grade.normal.cardline',
      plan: [
        { when: 'plan.when.now', what: 'grade.normal.p1t', note: 'grade.normal.p1n' },
        { when: 'plan.when.afternoon', what: 'grade.normal.p2t', note: 'grade.normal.p2n' },
        { when: 'plan.when.evening', what: 'grade.normal.p3t', note: 'grade.normal.p3n' }
      ],
      cardPlan: ['grade.normal.cp1', 'grade.normal.cp2']
    },
    {
      min: 35, key: 'cloudy', nameKey: 'grade.cloudy.name', icon: '☁️', accent: '#f2a35f',
      summaryKey: 'grade.cloudy.summary', shortKey: 'grade.cloudy.short', defKey: 'grade.cloudy.def',
      cardLineKey: 'grade.cloudy.cardline',
      plan: [
        { when: 'plan.when.now', what: 'grade.cloudy.p1t', note: 'grade.cloudy.p1n' },
        { when: 'plan.when.afternoon', what: 'grade.cloudy.p2t', note: 'grade.cloudy.p2n' },
        { when: 'plan.when.evening', what: 'grade.cloudy.p3t', note: 'grade.cloudy.p3n' }
      ],
      cardPlan: ['grade.cloudy.cp1', 'grade.cloudy.cp2']
    },
    {
      min: 0, key: 'drain', nameKey: 'grade.drain.name', icon: '🪫', accent: '#f2795f',
      summaryKey: 'grade.drain.summary', shortKey: 'grade.drain.short', defKey: 'grade.drain.def',
      cardLineKey: 'grade.drain.cardline',
      plan: [
        { when: 'plan.when.now', what: 'grade.drain.p1t', note: 'grade.drain.p1n' },
        { when: 'plan.when.afternoon', what: 'grade.drain.p2t', note: 'grade.drain.p2n' },
        { when: 'plan.when.evening', what: 'grade.drain.p3t', note: 'grade.drain.p3n' }
      ],
      cardPlan: ['grade.drain.cp1', 'grade.drain.cp2']
    }
  ];

  var TYPE_BY_METRIC = {
    r: { key: 'lightning', icon: '⚡' },
    w: { key: 'memo', icon: '🧩' },
    s: { key: 'blade', icon: '🎯' },
    t: { key: 'time', icon: '⏱️' },
    p: { key: 'light', icon: '🔦' },
    go: { key: 'brake', icon: '🛑' },
    nb: { key: 'archive', icon: '📚' },
    balance: { key: 'balance', icon: '⚖️' }
  };

  var STROOP_CUES = {
    red: { shape: '●', pattern: 'solid' },
    blue: { shape: '■', pattern: 'dashed' },
    green: { shape: '▲', pattern: 'dotted' },
    yellow: { shape: '★', pattern: 'double' }
  };

  var TIERS = [
    { max: 1, key: 'master', icon: '👑', color: '#ffd76a' },
    { max: 3, key: 'diamond', icon: '💎', color: '#8fd6ff' },
    { max: 8, key: 'gold', icon: '🥇', color: '#f4c15d' },
    { max: 20, key: 'silver', icon: '🥈', color: '#c9d6e6' },
    { max: 40, key: 'bronze', icon: '🥉', color: '#e3a06a' },
    { max: 100, key: 'rookie', icon: '🌱', color: '#8ae2b6' }
  ];

  var TAGS = [
    { k: 'sleep', i: '😴' },
    { k: 'coffee', i: '☕' },
    { k: 'exercise', i: '🏃' },
    { k: 'hangover', i: '🍺' },
    { k: 'good', i: '🌿' }
  ];

  var STROOP_COLORS = [
    { key: 'red', nameKey: 'color.red', hex: '#ff6b4a' },
    { key: 'blue', nameKey: 'color.blue', hex: '#4d9dff' },
    { key: 'green', nameKey: 'color.green', hex: '#35d69b' },
    { key: 'yellow', nameKey: 'color.yellow', hex: '#ffc94d' }
  ];

  var HOUR_BANDS = [
    { from: 0, to: 6, key: 'hour.0' },
    { from: 6, to: 9, key: 'hour.1' },
    { from: 9, to: 12, key: 'hour.2' },
    { from: 12, to: 15, key: 'hour.3' },
    { from: 15, to: 18, key: 'hour.4' },
    { from: 18, to: 21, key: 'hour.5' },
    { from: 21, to: 24, key: 'hour.6' }
  ];

  /* ============================================================
     dom
     ============================================================ */
  var els = {
    home: $('#view-home'), test: $('#view-test'), result: $('#view-result'),
    stage: $('#stage'), step: $('#testStep'), clock: $('#testClock'),
    progWrap: $('#progWrap'), progFill: $('#progFill'), hint: $('#testHint'),
    quit: $('#btnQuit'),
    todayNote: $('#todayNote'), recordPanel: $('#recordPanel'),
    heroScore: $('#heroScore'), heroGrade: $('#heroGrade'), heroFoot: $('#heroFoot'),
    heroTier: $('#heroTier'),
    heroR: $('#heroR'), heroW: $('#heroW'), heroS: $('#heroS'), heroT: $('#heroT'), heroP: $('#heroP'),
    recTodayScore: $('#recTodayScore'), recTodayGrade: $('#recTodayGrade'), recTodayUnit: $('#recTodayUnit'),
    recTodayLabel: $('#recTodayLabel'),
    recDelta: $('#recDelta'), recStats: $('#recStats'),
    chart: $('#chart'), chartEmpty: $('#chartEmpty'),
    chart2: $('#chart2'), chart2Empty: $('#chart2Empty'),
    toast: $('#toast')
  };

  var store = loadStore();
  var chartDaysHome = 7;
  var chartDaysResult = 7;
  var testToken = 0;
  var running = false;
  var lastResult = null;
  var retestReadyAt = 0;
  var selectedTags = loadTags();
  var selectedExtras = loadExtras();
  var liveInfo = null;

  /* ---------------- display / accessibility preferences ---------------- */
  var PREFS = loadPrefs();
  function loadPrefs() {
    try {
      var d = JSON.parse(localStorage.getItem('brain_prefs') || '{}');
      var direct = localStorage.getItem('brain_colorblind');
      return { cb: typeof d.cb === 'boolean' ? d.cb : direct === 'true' || direct === '1', big: !!d.big, sound: !!d.sound, left: !!d.left };
    } catch (e) { return { cb: false, big: false, sound: false, left: false }; }
  }
  function savePrefs() {
    try { localStorage.setItem('brain_prefs', JSON.stringify(PREFS)); } catch (e) {}
  }
  function applyPrefs() {
    document.body.classList.toggle('cb', !!PREFS.cb);
    document.body.classList.toggle('big-text', !!PREFS.big);
    document.body.classList.toggle('lefthand', !!PREFS.left);
    var map = { prefCb: 'cb', prefBig: 'big', prefSound: 'sound', prefLeft: 'left' };
    Object.keys(map).forEach(function (id) {
      var el = $('#' + id);
      if (el) el.checked = !!PREFS[map[id]];
    });
    if(window.BrainUI)window.BrainUI.renderHeatmap();
  }

  /* ---------------- sound cues ---------------- */
  var actx = null;
  function beep(freq, dur, type, gain) {
    if (!PREFS.sound) return;
    try {
      if (!actx) actx = new (window.AudioContext || window.webkitAudioContext)();
      if (actx.state === 'suspended') actx.resume();
      var o = actx.createOscillator();
      var g = actx.createGain();
      var vol = gain || 0.06;
      o.type = type || 'sine';
      o.frequency.value = freq;
      var now = actx.currentTime;
      g.gain.setValueAtTime(vol, now);
      g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
      o.connect(g); g.connect(actx.destination);
      o.start(now); o.stop(now + dur + 0.02);
    } catch (e) {}
  }
  function cue(name) {
    if (!PREFS.sound) return;
    if (name === 'go') beep(880, 0.08);
    else if (name === 'ok') beep(1046, 0.09);
    else if (name === 'bad') beep(220, 0.16, 'square', 0.05);
    else if (name === 'tap') beep(620, 0.04, 'triangle', 0.04);
    else if (name === 'end') beep(523, 0.12);
  }

  /* ============================================================
     storage
     ============================================================ */
  // A flat, read-only compatibility view for existing mini-games, result cards,
  // and charts; BrainStore is the only persistence layer for measurements.
  function loadStore() {
    return { v: 1, runs: window.BrainStore.getRuns().map(window.BrainStore.toLegacy) };
  }
  function loadTags() {
    try {
      var d = JSON.parse(localStorage.getItem(TAG_KEY) || 'null');
      if (d && d.date === todayISO() && Array.isArray(d.tags)) return d.tags.slice();
    } catch (e) {}
    return [];
  }
  function saveTags() {
    try { localStorage.setItem(TAG_KEY, JSON.stringify({ date: todayISO(), tags: selectedTags.slice() })); } catch (e) {}
  }

  /* ============================================================
     date helpers
     ============================================================ */
  function isoOf(d) { return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate()); }
  function todayISO() { return isoOf(new Date()); }
  function shiftISO(days) {
    var d = new Date();
    return isoOf(new Date(d.getFullYear(), d.getMonth(), d.getDate() + days));
  }
  function daySeed() {
    var d = new Date();
    return d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate();
  }
  function challengeNo() {
    var start = new Date(2026, 0, 1);
    var now = new Date();
    var a = Date.UTC(start.getFullYear(), start.getMonth(), start.getDate());
    var b = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
    return Math.max(1, Math.round((b - a) / 86400000) + 1);
  }
  function timeLabel(ts, timeUnknown) {
    if (timeUnknown) return '—';
    try {
      return new Intl.DateTimeFormat(locale(), { hour: 'numeric', minute: '2-digit' }).format(new Date(ts));
    } catch (e) {
      var d = new Date(ts);
      return d.getHours() + ':' + pad2(d.getMinutes());
    }
  }
  function shortDate(iso) { return iso ? String(iso).slice(5).replace('-', '/') : ''; }
  function dateLabel(ts) {
    var d = new Date(ts || Date.now());
    try {
      var ds = new Intl.DateTimeFormat(locale(), { year: 'numeric', month: 'long', day: 'numeric', weekday: 'short' }).format(d);
      return ds + ' · ' + timeLabel(d.getTime());
    } catch (e) {
      return isoOf(d) + ' · ' + timeLabel(d.getTime());
    }
  }

  /* ============================================================
     rng (date seeded → everybody gets the same problems today)
     ============================================================ */
  function mulberry32(a) {
    return function () {
      a |= 0; a = a + 0x6D2B79F5 | 0;
      var t = Math.imul(a ^ a >>> 15, 1 | a);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }
  var rnd = mulberry32(daySeed());
  function randInt(n) { return Math.floor(rnd() * n); }
  function shuffleSeeded(a) {
    for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(rnd() * (i + 1)); var tmp = a[i]; a[i] = a[j]; a[j] = tmp; }
    return a;
  }

  /* ============================================================
     stats helpers
     ============================================================ */
  function medianExact(arr) {
    if (!arr.length) return null;
    var a = arr.slice().sort(function (x, y) { return x - y; });
    var m = Math.floor(a.length / 2);
    return a.length % 2 ? a[m] : (a[m - 1] + a[m]) / 2;
  }
  function median(arr) {
    var m = medianExact(arr);
    return m == null ? null : Math.round(m);
  }
  function mad(arr, med) {
    if (arr.length < 2) return 0;
    return medianExact(arr.map(function (v) { return Math.abs(v - med); }));
  }
  function avg(arr) {
    if (!arr.length) return null;
    return arr.reduce(function (s, v) { return s + v; }, 0) / arr.length;
  }
  function sortedRuns() { return store.runs.slice().sort(function (a, b) { return a.ts - b.ts; }); }
  function runsOn(date) { return sortedRuns().filter(function (r) { return r.date === date; }); }
  function dayReps() {
    var byDate = {};
    sortedRuns().forEach(function (r) { if (!byDate[r.date]) byDate[r.date] = r; });
    return Object.keys(byDate).sort().map(function (k) { return byDate[k]; });
  }
  function gradeOf(score) {
    for (var i = 0; i < GRADES.length; i++) if (score >= GRADES[i].min) return GRADES[i];
    return GRADES[GRADES.length - 1];
  }
  function tierOf(pct) {
    for (var i = 0; i < TIERS.length; i++) if (pct <= TIERS[i].max) return TIERS[i];
    return TIERS[TIERS.length - 1];
  }
  function metricKeys(rec) {
    var keys = ['r', 'w', 's'];
    if (typeof rec.t === 'number') keys.push('t');
    if (typeof rec.p === 'number') keys.push('p');
    if (typeof rec.go === 'number') keys.push('go');
    if (typeof rec.nb === 'number') keys.push('nb');
    return keys;
  }
  function loadExtras() {
    try {
      var d = JSON.parse(localStorage.getItem('brain_extras') || '[]');
      if (Array.isArray(d)) return d.filter(function (k) { return k === 'go' || k === 'nb'; });
    } catch (e) {}
    return [];
  }
  function saveExtras() {
    try { localStorage.setItem('brain_extras', JSON.stringify(selectedExtras)); } catch (e) {}
  }

  /* ============================================================
     baselines / streak / badges
     ============================================================ */
  function baselines(dateIso, scoreVal, mode) {
    var reps = dayReps().filter(function (r) { return r.date < dateIso; });
    var same = mode ? reps.filter(function (r) { return (r.mode || 'quick') === mode; }) : reps;
    if (same.length >= 2) reps = same;
    var yRep = reps.filter(function (r) { return r.date === shiftISO(-1); })[0] || null;
    var recent = reps.slice(-7).map(function (r) { return r.score; });
    var out = {
      yesterday: yRep ? yRep.score : null,
      median7: recent.length >= 3 ? median(recent) : null,
      best: reps.length ? Math.max.apply(null, reps.map(function (r) { return r.score; })) : null
    };
    if (scoreVal != null) {
      out.dYesterday = out.yesterday != null ? scoreVal - out.yesterday : null;
      out.dMedian = out.median7 != null ? scoreVal - out.median7 : null;
      out.dBest = out.best != null ? scoreVal - out.best : null;
    }
    return out;
  }

  function streakDays() {
    return window.BrainStore.loadHistory().meta.streakCurrent;
  }

  function badges() {
    var reps = dayReps();
    var streak = streakDays();
    var best = reps.length ? Math.max.apply(null, reps.map(function (r) { return r.score; })) : 0;
    var today = reps.filter(function (r) { return r.date === todayISO(); })[0] || null;
    var out = [
      { key: 'first', name: t('badge.first'), icon: '🌱', got: reps.length >= 1 },
      { key: 's3', name: t('badge.s3'), icon: '🔥', got: streak >= 3 },
      { key: 's7', name: t('badge.s7'), icon: '⚡', got: streak >= 7 },
      { key: 's14', name: t('badge.s14'), icon: '🏅', got: streak >= 14 },
      { key: 's30', name: t('badge.s30'), icon: '👑', got: streak >= 30 },
      { key: 'best', name: t('badge.best'), icon: '📈', got: !!(today && today.score >= best) }
    ];
    var next = [3, 7, 14, 30].filter(function (n) { return streak < n; })[0];
    return { list: out, streak: streak, next: next || null };
  }

  /* ============================================================
     challenge link (v2 compatible)
     ============================================================ */
  function b64url(str) {
    return btoa(unescape(encodeURIComponent(str))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }
  function unb64url(str) {
    var s = str.replace(/-/g, '+').replace(/_/g, '/');
    while (s.length % 4) s += '=';
    return decodeURIComponent(escape(atob(s)));
  }
  function cleanName(name) {
    return String(name || '').replace(/[<>"'&]/g, '').replace(/\s+/g, ' ').trim().slice(0, 12);
  }
  function defaultName() { return lang === 'en' ? 'Friend' : lang === 'ja' ? '友達' : '친구'; }
  function normPlayer(o) {
    if (!o) return null;
    var s = Number(o.s);
    if (!(s >= 0 && s <= 100)) return null;
    return { n: cleanName(o.n) || defaultName(), s: Math.round(s), m: o.m === 'full' ? 'full' : 'quick', me: !!o.me };
  }
  var challengePlayers = [];
  function challengeURL(rec, name, list) {
    var players = (list || challengePlayers || []).filter(function (p) { return p && typeof p.s === 'number'; }).slice(0, 8);
    if (!players.length && rec) {
      players = [{ n: cleanName(name) || defaultName(), s: rec.score, m: rec.mode || 'quick' }];
    }
    var payload = {
      v: 4,
      d: rec ? rec.date : todayISO(),
      l: players.map(function (p) { return { n: p.n, s: p.s, m: p.m || 'quick' }; })
    };
    return location.origin + location.pathname + '?c=' + b64url(JSON.stringify(payload));
  }
  function readChallenge() {
    var raw = new URLSearchParams(location.search).get('c');
    if (!raw) return null;
    try {
      var d = JSON.parse(unb64url(raw));
      if (!d) return null;
      var players = [];
      if (Array.isArray(d.l)) {
        players = d.l.map(normPlayer).filter(Boolean).slice(0, 8);
      } else if (typeof d.s === 'number') {
        players = [normPlayer({ n: d.n, s: d.s, m: d.m })].filter(Boolean);
      }
      if (!players.length) return null;
      players.sort(function (a, b) { return b.s - a.s; });
      var top = players[0];
      return {
        players: players,
        name: top.n, score: top.s, grade: gradeOf(top.s),
        date: String(d.d || '').slice(0, 10), mode: top.m,
        r: 0, w: 0, s: 0
      };
    } catch (e) { return null; }
  }
  var pendingChallenge = readChallenge();
  if (pendingChallenge) challengePlayers = pendingChallenge.players.slice();

  function renderChallengeBanner() {
    var box = $('#challengeBanner');
    if (!box) return;
    if (!pendingChallenge || pendingChallenge.done) { box.hidden = true; return; }
    var c = pendingChallenge;
    var many = c.players.length > 1;
    box.hidden = false;
    box.innerHTML =
      '<div class="cb-text">' +
      '<p class="cb-eyebrow">' + t('cb.eyebrow') + '</p>' +
      '<p class="cb-title">' + (many
        ? t('cb.multiTitle', { name: c.name, n: c.players.length - 1, score: c.score })
        : t('cb.title', { name: c.name, score: c.score, icon: c.grade.icon, grade: t(c.grade.nameKey) })) + '</p>' +
      '<p class="cb-sub">' + (many ? t('cb.multiSub') : t('cb.sub')) + '</p>' +
      '</div>' +
      '<button class="btn primary" id="cbStart" type="button">' + t('cb.btn', { mode: t(MODES[c.mode].label) }) + '</button>';
    $('#cbStart').addEventListener('click', function () { startTest(c.mode); });
  }

  /* ============================================================
     live percentile (anonymous score bands on the shared backend)
     ============================================================ */
  var LIVE = {
    url: 'https://tzhbjhojehlomjwqyufi.supabase.co/rest/v1/rpc/',
    key: 'sb_publishable_pirg3EnA1JhTNSN9CVRE7g_MhNz2Niu',
    site: 'brain-challenge'
  };
  function visitorId() {
    try {
      var v = localStorage.getItem('rk_vid');
      if (!v || v.length < 8) {
        v = 'b-' + Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
        localStorage.setItem('rk_vid', v);
      }
      return v;
    } catch (e) { return 'b-anon'; }
  }
  function scoreBand(score) { return Math.max(0, Math.min(20, Math.round(score / 5))); }
  function bandPage(mode, band) { return (mode === 'full' ? 'f' : 'q') + pad2(band); }

  function rpc(fn, body) {
    return fetch(LIVE.url + fn, {
      method: 'POST',
      cache: 'no-store',
      headers: { apikey: LIVE.key, Authorization: 'Bearer ' + LIVE.key, 'Content-Type': 'application/json' },
      body: JSON.stringify(body)
    }).then(function (res) {
      if (!res.ok) throw new Error('HTTP ' + res.status);
      return res.json();
    });
  }

  function recordBand(mode, score) {
    try {
      if (navigator.webdriver) return; /* 자동화 브라우저는 집계하지 않습니다 */
      rpc('record_visit', {
        p_site: LIVE.site,
        p_page: bandPage(mode, scoreBand(score)),
        p_visitor_id: visitorId()
      }).catch(function () {});
    } catch (e) {}
  }

  function normalCdf(z) {
    var t = 1 / (1 + 0.2316419 * Math.abs(z));
    var d = 0.3989423 * Math.exp(-z * z / 2);
    var p = d * t * (0.3193815 + t * (-0.3565638 + t * (1.781478 + t * (-1.821256 + t * 1.330274))));
    return z > 0 ? 1 - p : p;
  }
  function priorTop(score, mode) {
    var mean = mode === 'full' ? 58 : 60;
    var sd = mode === 'full' ? 14 : 15;
    return clamp(100 * (1 - normalCdf((score - mean) / sd)), 0.5, 99);
  }
  function priorHistogram(mode) {
    var mean = mode === 'full' ? 58 : 60;
    var sd = mode === 'full' ? 14 : 15;
    var out = [];
    for (var b = 0; b <= 20; b++) {
      var x = b * 5;
      var y = Math.exp(-Math.pow((x - mean) / sd, 2) / 2);
      out.push(y);
    }
    return out;
  }
  function blendTop(buckets, total, myBand, prior, weight) {
    var above = 0, tie = 0;
    for (var b = 0; b <= 20; b++) {
      var c = buckets[b] || 0;
      if (b > myBand) above += c;
      else if (b === myBand) tie += c;
    }
    return clamp((above + tie * 0.5 + weight * prior / 100) / (total + weight) * 100, 0.5, 99);
  }

  function rankInfoFor(rec) {
    var info = {
      pct: priorTop(rec.score, rec.mode || 'quick'),
      live: false,
      people: 0,
      buckets: priorHistogram(rec.mode || 'quick'),
      myBand: scoreBand(rec.score),
      weight: 0.996
    };
    return info;
  }

  function fetchLiveRank(rec, cb) {
    var mode = rec.mode || 'quick';
    var band = scoreBand(rec.score);
    rpc('get_hub_visit_stats', { p_sites: [LIVE.site] }).then(function (d) {
      var pages = (d && Array.isArray(d.pages)) ? d.pages : [];
      var same = {}, all = {}, nSame = 0, nAll = 0, maxSame = 1, maxAll = 1;
      pages.forEach(function (p) {
        if (!p || !p.page) return;
        var mFirst = String(p.page).charAt(0);
        var m = mFirst === 'q' ? 'quick' : mFirst === 'f' ? 'full' : null;
        if (!m) return;
        var b = Number(String(p.page).slice(1));
        if (!(b >= 0 && b <= 20)) return;
        var c = Number(p.today_pv) || 0;
        all[b] = (all[b] || 0) + c; nAll += c;
        if (m === mode) { same[b] = (same[b] || 0) + c; nSame += c; }
      });
      var useLive = nSame >= 6;
      var buckets = useLive ? same : all;
      var total = useLive ? nSame : nAll;
      var pct;
      if (useLive) {
        pct = blendTop(buckets, total, band, priorTop(rec.score, mode), 12);
      } else {
        pct = priorTop(rec.score, mode);
        buckets = priorHistogram(mode);
      }
      Object.keys(buckets).forEach(function (k) { maxSame = Math.max(maxSame, buckets[k]); });
      cb({
        pct: pct,
        live: useLive,
        people: nAll,
        buckets: buckets,
        myBand: band,
        max: maxSame
      });
    }).catch(function () {
      /* RPC 실패(오프라인·차단) → 표준 분포로 계산하고 화면에 오프라인이라고 알린다 */
      cb({
        pct: priorTop(rec.score, mode),
        live: false,
        offline: true,
        people: 0,
        buckets: priorHistogram(mode),
        myBand: band,
        max: 1
      });
    });
  }

  /* ============================================================
     ui helpers
     ============================================================ */
  var toastTimer = null;
  function toast(msg) {
    if (!els.toast) return;
    els.toast.textContent = msg;
    els.toast.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { els.toast.classList.remove('show'); }, 2800);
  }
  function showView(name) {
    els.home.hidden = name !== 'home';
    els.test.hidden = name !== 'test';
    els.result.hidden = name !== 'result';
    window.scrollTo({ top: 0, behavior: reduceMotion ? 'auto' : 'smooth' });
  }

  /* ============================================================
     home
     ============================================================ */
  function renderTags() {
    var row = $('#tagRow');
    if (!row) return;
    row.innerHTML = '';
    TAGS.forEach(function (tag) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'tag-chip' + (selectedTags.indexOf(tag.k) > -1 ? ' on' : '');
      b.setAttribute('data-tag', tag.k);
      b.setAttribute('aria-pressed', selectedTags.indexOf(tag.k) > -1 ? 'true' : 'false');
      b.innerHTML = '<span aria-hidden="true">' + tag.i + '</span>' + t('tag.' + tag.k);
      b.addEventListener('click', function () {
        var at = selectedTags.indexOf(tag.k);
        if (at > -1) selectedTags.splice(at, 1); else selectedTags.push(tag.k);
        saveTags();
        renderTags();
      });
      row.appendChild(b);
    });
  }

  function renderStreak() {
    var top = $('#topStreak');
    var b = badges();
    if (top) {
      if (b.streak > 0) {
        top.hidden = false;
        top.textContent = t('streak.chip', { n: b.streak });
      } else {
        top.hidden = true;
      }
    }
    var box = $('#streakRow');
    if (!box) return;
    if (!b.list.some(function (x) { return x.got; })) { box.hidden = true; return; }
    box.hidden = false;
    var nextTxt = b.next ? t('badge.next', { n: b.next, d: b.next - b.streak }) : t('badge.all');
    if (b.streak === 0) nextTxt = t('badge.start');
    box.innerHTML =
      '<div class="streak-main"><b>' + (b.streak > 0 ? t('streak.chip', { n: b.streak }) : t('streak.none')) + '</b><span>' + nextTxt + '</span></div>' +
      '<ul class="badge-list">' +
      b.list.map(function (x) {
        return '<li class="' + (x.got ? 'got' : '') + '" title="' + x.name + '"><span>' + x.icon + '</span><small>' + x.name + '</small></li>';
      }).join('') +
      '</ul>';
  }

  function renderHome() {
    var eyebrow = $('#heroEyebrow');
    if (eyebrow) eyebrow.textContent = t('hero.eyebrow', { n: challengeNo() });

    var reps = dayReps();
    var today = reps.filter(function (r) { return r.date === todayISO(); })[0];
    var show = today || reps[reps.length - 1];
    var grade = show ? gradeOf(show.score) : null;

    if (show) {
      els.heroScore.textContent = show.score;
      els.heroGrade.textContent = t(grade.nameKey);
      els.heroR.style.width = (show.r || 0) + '%';
      els.heroW.style.width = (show.w || 0) + '%';
      els.heroS.style.width = (show.s || 0) + '%';
      els.heroT.style.width = (typeof show.t === 'number' ? show.t : 0) + '%';
      els.heroP.style.width = (typeof show.p === 'number' ? show.p : 0) + '%';
      els.heroFoot.textContent = today
        ? timeLabel(show.ts, show.timeUnknown) + ' · ' + t(MODES[show.mode || 'quick'].label)
        : shortDate(show.date) + ' · ' + timeLabel(show.ts, show.timeUnknown);
      els.todayNote.hidden = false;
      els.todayNote.textContent = today
        ? (lang === 'en' ? "You already tested today — " + show.score + " · " + t(grade.nameKey) + '.'
          : lang === 'ja' ? '今日はもう測定済み — ' + show.score + '点 · ' + t(grade.nameKey) + '。'
            : '오늘 이미 재셨어요 — ' + show.score + '점 · ' + t(grade.nameKey) + '. 밑에서 기록을 볼 수 있어요.')
        : (lang === 'en' ? "Not measured today. 30 seconds and we compare with your past records."
          : lang === 'ja' ? '今日はまだ未測定です。30秒で過去の記録と比べられます。'
            : '오늘은 아직 안 쟀어요. 30초면 지난 기록과 비교해 드려요.');

      var pct = priorTop(show.score, show.mode || 'quick');
      var tier = tierOf(pct);
      if (els.heroTier) {
        els.heroTier.hidden = false;
        els.heroTier.innerHTML = '<span aria-hidden="true">' + tier.icon + '</span>' + t(tier.key === 'master' ? 'tier.master' : 'tier.' + tier.key) + ' · ' + Math.max(1, Math.round(pct)) + '%';
      }
    } else {
      els.heroScore.textContent = '--';
      [els.heroR, els.heroW, els.heroS, els.heroT, els.heroP].forEach(function (el) { if (el) el.style.width = '0%'; });
      els.heroGrade.textContent = t('mini.untested');
      els.heroFoot.textContent = t('mini.foot');
      els.todayNote.hidden = true;
      if (els.heroTier) els.heroTier.hidden = true;
    }

    els.recordPanel.hidden = false;
    var empty = reps.length === 0;
    ['#recordPanel .record-top','#recordPanel .chart-wrap','#recordPanel .seg'].forEach(function(sel){var box=$(sel);if(box)box.hidden=empty;});
    var emptyNote=$('#brain-record-empty');if(emptyNote)emptyNote.hidden=!empty;
    var reset=$('#btnReset');if(reset)reset.disabled=empty;
    if (reps.length) {
      var showRec = today || reps[reps.length - 1];
      els.recTodayLabel.textContent = today ? t('record.todayLabel') : t('record.lastLabel', { d: shortDate(showRec.date) });
      els.recTodayScore.textContent = showRec.score;
      els.recTodayUnit.hidden = false;
      els.recTodayUnit.textContent = t('record.unit');
      els.recTodayGrade.textContent = t(gradeOf(showRec.score).nameKey);
      els.recTodayGrade.style.display = '';

      var bl = baselines(showRec.date, showRec.score, showRec.mode);
      var diff = today ? (bl.dYesterday != null ? bl.dYesterday : bl.dMedian) : null;
      if (diff != null) {
        els.recDelta.hidden = false;
        els.recDelta.className = 'record-delta ' + (diff > 2 ? 'up' : diff < -2 ? 'down' : '');
        els.recDelta.textContent = bl.dYesterday != null
          ? t('record.deltaY', { v: (diff > 0 ? '+' : '') + diff })
          : t('record.deltaM', { v: (diff > 0 ? '+' : '') + diff });
      } else {
        els.recDelta.hidden = true;
      }

      renderStreak();

      var all = sortedRuns();
      var lastRun = all[all.length - 1];
      els.recStats.innerHTML =
        '<div><span>' + t('record.days') + '</span><b>' + reps.length + '</b></div>' +
        '<div><span>' + t('record.avg') + '</span><b>' + Math.round(reps.slice(-7).reduce(function (s, r) { return s + r.score; }, 0) / Math.min(7, reps.length)) + '</b></div>' +
        '<div><span>' + t('record.best') + '</span><b>' + Math.max.apply(null, reps.map(function (r) { return r.score; })) + '</b></div>' +
        '<div><span>' + t('record.last') + '</span><b>' + timeLabel(lastRun.ts, lastRun.timeUnknown) + '</b></div>';

      els.chartEmpty.hidden = reps.length > 1;
      drawChart(els.chart, chartDaysHome);
    } else {
      renderStreak();
    }

    renderInsights();
    renderTags();
    if(window.BrainUI)window.BrainUI.refresh();
  }

  /* ============================================================
     insights
     ============================================================ */
  function renderInsights() {
    var panel = $('#insightPanel');
    var list = $('#insightList');
    var note = $('#insightNote');
    if (!panel || !list) return;
    var reps = dayReps();
    if (reps.length < 3) { panel.hidden = true; return; }

    var runs = store.runs.slice();
    var overall = avg(runs.map(function (r) { return r.score; })) || 0;
    var lines = [];

    TAGS.forEach(function (tag) {
      var withTag = runs.filter(function (r) { return Array.isArray(r.tags) && r.tags.indexOf(tag.k) > -1; });
      if (withTag.length < 2) return;
      var without = runs.filter(function (r) { return !(Array.isArray(r.tags) && r.tags.indexOf(tag.k) > -1); });
      var a = avg(withTag.map(function (r) { return r.score; }));
      var b = without.length ? avg(without.map(function (r) { return r.score; })) : overall;
      var d = Math.round(a - b);
      var sign = d > 0 ? '+' : '';
      lines.push({
        icon: tag.i,
        html: t('insight.tagLine', { tag: t('tag.' + tag.k), sign: sign, d: d, avg: Math.round(a), n: withTag.length }),
        tone: d > 0 ? 'up' : d < -2 ? 'down' : 'flat'
      });
    });

    var bands = HOUR_BANDS.map(function (b) {
      var inBand = runs.filter(function (r) {
        if (r.timeUnknown) return false;
        var h = new Date(r.ts).getHours();
        return h >= b.from && h < b.to;
      });
      return { key: b.key, n: inBand.length, a: inBand.length ? avg(inBand.map(function (r) { return r.score; })) : null };
    }).filter(function (b) { return b.n >= 2; }).sort(function (x, y) { return y.a - x.a; });

    if (bands.length) {
      lines.unshift({
        icon: '🕒',
        html: t('insight.hourLine', { range: t(bands[0].key), avg: Math.round(bands[0].a) }),
        tone: 'hour'
      });
    }

    if (!lines.length) {
      lines.push({ icon: '🧪', html: t('insight.tagNone'), tone: 'flat' });
      lines.push({ icon: '⏳', html: t('insight.hourNone'), tone: 'flat' });
    }

    panel.hidden = false;
    list.innerHTML = lines.slice(0, 4).map(function (l) {
      return '<li class="' + l.tone + '"><span class="il-icon" aria-hidden="true">' + l.icon + '</span><span>' + l.html + '</span></li>';
    }).join('');

    if (note) {
      var need = Math.max(0, 5 - reps.length);
      note.textContent = need > 0 ? t('insight.need', { n: need }) + ' · ' + t('insight.samples', { n: reps.length }) : t('insight.samples', { n: reps.length });
    }
  }

  /* ============================================================
     chart
     ============================================================ */
  function drawChart(svg, days) {
    if (!svg) return;
    var rect = svg.getBoundingClientRect();
    var w = Math.max(260, Math.round(rect.width || 640));
    var h = Math.round(rect.height || 200);
    var reps = dayReps();
    var map = {};
    reps.forEach(function (r) { map[r.date] = r; });

    var items = [];
    var base = new Date();
    for (var i = days - 1; i >= 0; i--) {
      var d = new Date(base.getFullYear(), base.getMonth(), base.getDate() - i);
      var k = isoOf(d);
      items.push({ iso: k, label: (d.getMonth() + 1) + '/' + d.getDate(), score: map[k] ? map[k].score : null, today: i === 0 });
    }

    var L = 34, R = 14, T = 14, B = 26;
    var x = function (i) { return days === 1 ? (L + (w - L - R) / 2) : L + (w - L - R) * (i / (days - 1)); };
    var y = function (v) { return T + (h - T - B) * (1 - v / 100); };
    var out = [];
    out.push('<defs><linearGradient id="cg' + days + '" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#6fe7c1" stop-opacity=".28"/><stop offset="100%" stop-color="#6fe7c1" stop-opacity="0"/></linearGradient></defs>');

    [0, 50, 100].forEach(function (v) {
      out.push('<line x1="' + L + '" y1="' + y(v) + '" x2="' + (w - R) + '" y2="' + y(v) + '" stroke="rgba(160,190,225,' + (v === 0 ? '.2' : '.1') + ')" stroke-width="1" vector-effect="non-scaling-stroke"/>');
      out.push('<text x="' + (L - 8) + '" y="' + (y(v) + 4) + '" text-anchor="end" font-size="10" fill="#7d8fa6">' + v + '</text>');
    });

    var segs = [], cur = [];
    items.forEach(function (it, i) {
      if (it.score == null) { if (cur.length) { segs.push(cur); cur = []; } }
      else cur.push({ i: i, v: it.score });
    });
    if (cur.length) segs.push(cur);

    segs.forEach(function (seg) {
      if (seg.length > 1) {
        var dLine = seg.map(function (p, j) { return (j ? 'L' : 'M') + x(p.i).toFixed(1) + ' ' + y(p.v).toFixed(1); }).join(' ');
        var area = dLine + ' L' + x(seg[seg.length - 1].i).toFixed(1) + ' ' + y(0) + ' L' + x(seg[0].i).toFixed(1) + ' ' + y(0) + ' Z';
        out.push('<path d="' + area + '" fill="url(#cg' + days + ')"/>');
        out.push('<path d="' + dLine + '" fill="none" stroke="#6fe7c1" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" vector-effect="non-scaling-stroke"/>');
      }
    });

    items.forEach(function (it, i) {
      if (it.score == null) return;
      var isLast = items.slice(i + 1).every(function (o) { return o.score == null; });
      out.push('<circle cx="' + x(i) + '" cy="' + y(it.score) + '" r="' + (isLast ? 4.6 : 3.2) + '" fill="' + (isLast ? '#6fe7c1' : '#0f1a2b') + '" stroke="#6fe7c1" stroke-width="2"/>');
      if (isLast) {
        var tx = Math.min(w - R - 18, Math.max(L + 18, x(i)));
        out.push('<text x="' + tx + '" y="' + (y(it.score) - 12) + '" text-anchor="middle" font-size="11.5" font-weight="700" fill="#dff9f0">' + it.score + '</text>');
      }
    });

    var step = Math.max(1, Math.ceil(days / 6));
    items.forEach(function (it, i) {
      if (i % step !== 0 && i !== items.length - 1) return;
      out.push('<text x="' + x(i) + '" y="' + (h - 6) + '" text-anchor="middle" font-size="10" fill="' + (it.today ? '#6fe7c1' : '#7d8fa6') + '">' + (it.today ? t('date.today') : it.label) + '</text>');
    });

    svg.setAttribute('viewBox', '0 0 ' + w + ' ' + h);
    svg.innerHTML = out.join('');
  }

  /* ============================================================
     radar
     ============================================================ */
  function radarAxes(rec) {
    return metricKeys(rec).map(function (k) {
      return { key: k, label: t('metric.' + k) };
    });
  }
  function drawRadar(svg, rec) {
    if (!svg || !rec) return;
    var W = 320, H = 268, cx = 160, cy = 128, R = 90;
    var axes = radarAxes(rec);
    var n = axes.length;
    var pt = function (i, val) {
      var ang = -Math.PI / 2 + (Math.PI * 2 * i) / n;
      var rr = R * (Math.max(0, Math.min(100, val)) / 100);
      return [cx + Math.cos(ang) * rr, cy + Math.sin(ang) * rr];
    };
    var out = [];
    out.push('<defs><linearGradient id="rfill" x1="0" y1="0" x2="1" y2="1">' +
      '<stop offset="0%" stop-color="#6fe7c1" stop-opacity=".42"/>' +
      '<stop offset="100%" stop-color="#59a4f7" stop-opacity=".28"/></linearGradient></defs>');

    [0.25, 0.5, 0.75, 1].forEach(function (k) {
      var pts = [];
      for (var i = 0; i < n; i++) {
        var ang = -Math.PI / 2 + (Math.PI * 2 * i) / n;
        pts.push((cx + Math.cos(ang) * R * k).toFixed(1) + ',' + (cy + Math.sin(ang) * R * k).toFixed(1));
      }
      out.push('<polygon points="' + pts.join(' ') + '" fill="none" stroke="rgba(160,190,225,' + (k === 1 ? '.28' : '.13') + ')" stroke-width="1"/>');
    });
    axes.forEach(function (a, i) {
      var p = pt(i, 100);
      out.push('<line x1="' + cx + '" y1="' + cy + '" x2="' + p[0].toFixed(1) + '" y2="' + p[1].toFixed(1) + '" stroke="rgba(160,190,225,.12)" stroke-width="1"/>');
    });

    var poly = [], dots = [];
    axes.forEach(function (a, i) {
      var v = rec[a.key] == null ? 0 : rec[a.key];
      var p = pt(i, v);
      poly.push(p[0].toFixed(1) + ',' + p[1].toFixed(1));
      dots.push('<circle cx="' + p[0].toFixed(1) + '" cy="' + p[1].toFixed(1) + '" r="3.1" fill="#6fe7c1"/>');
    });
    out.push('<polygon points="' + poly.join(' ') + '" fill="url(#rfill)" stroke="#6fe7c1" stroke-width="2" stroke-linejoin="round"/>');
    out.push(dots.join(''));

    axes.forEach(function (a, i) {
      var ang = -Math.PI / 2 + (Math.PI * 2 * i) / n;
      var lx = cx + Math.cos(ang) * (R + 30);
      var ly = cy + Math.sin(ang) * (R + 26);
      var v = rec[a.key];
      out.push('<text x="' + lx.toFixed(1) + '" y="' + ly.toFixed(1) + '" text-anchor="middle" dominant-baseline="middle" font-size="11" font-weight="700" fill="#b8c6d8">' + a.label + '</text>');
      out.push('<text x="' + lx.toFixed(1) + '" y="' + (ly + 14).toFixed(1) + '" text-anchor="middle" dominant-baseline="middle" font-size="10.5" font-weight="800" fill="' + (v == null ? '#7d8fa6' : '#6fe7c1') + '">' + (v == null ? '–' : v) + '</text>');
    });

    svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H);
    svg.innerHTML = out.join('');
  }

  /* ============================================================
     test flow
     ============================================================ */
  function setProgress(pct, stepText, clockText) {
    if (stepText) els.step.textContent = stepText;
    if (clockText) els.clock.textContent = clockText;
    els.progFill.style.width = clamp(pct, 0, 100) + '%';
    els.progWrap.setAttribute('aria-valuenow', String(Math.round(pct)));
  }

  function stageIntro(o) {
    return new Promise(function (resolve) {
      els.stage.innerHTML =
        '<div class="stage-head"><span class="stage-title">' + o.label + '</span><span class="stage-count">' + o.count + '</span></div>' +
        '<div class="stage-intro">' +
        '<div class="big">' + o.icon + '</div>' +
        '<h3>' + o.title + '</h3>' +
        '<p>' + o.desc + '</p>' +
        '<button class="btn primary" id="stageGo" type="button">' + o.cta + '</button>' +
        '</div>';
      var b = $('#stageGo');
      var go = function () { b.removeEventListener('click', go); resolve(); };
      b.addEventListener('click', go);
      b.focus({ preventScroll: true });
    });
  }

  function endTest() {
    testToken++;
    running = false;
    document.body.classList.remove('testing');
    document.removeEventListener('visibilitychange', onGlobalVisibility);
  }
  function abortTest(msg) {
    endTest();
    if (msg) toast(msg);
    showView('home');
    renderHome();
  }
  function onGlobalVisibility() {
    if (document.hidden && running) abortTest(t('toast.hidden'));
  }

  function startTest(mode, extras) {
    if (running) return;
    mode = MODES[mode] ? mode : 'quick';
    extras = Array.isArray(extras) ? extras : selectedExtras.slice();
    running = true;
    testToken++;
    var token = testToken;
    rnd = mulberry32(daySeed()); // every player gets today's identical item order
    document.body.classList.add('testing');
    document.addEventListener('visibilitychange', onGlobalVisibility);
    showView('test');
    els.hint.textContent = t('test.hint');
    runFlow(token, mode, extras).catch(function (e) {
      if (e === ABORT) return;
      console.error(e);
      running = false;
      document.body.classList.remove('testing');
      toast(t('toast.err'));
      showView('home');
    });
  }

  function guard(token) { if (token !== testToken) throw ABORT; }

  async function runFlow(token, mode, extras) {
    var conf = MODES[mode];
    var games = conf.games.concat((extras || []).filter(function (k) { return EXTRA_WEIGHT[k]; }));
    var total = games.length;
    var summary = { rt: null, wm: null, st: null, ts: null, cp: null, go: null, nb: null };

    for (var i = 0; i < total; i++) {
      var id = games[i];
      var meta = GAME_META[id];
      els.hint.textContent = t('test.hint');
      setProgress(2 + (i / total) * 94,
        t('test.step', { i: i + 1, n: total, name: t(meta.name) }),
        t(conf.clock));

      await stageIntro({
        label: t(meta.name),
        count: t('g.' + id + '.countIntro'),
        icon: id === 'rt' ? '⚡' : id === 'wm' ? '🧩' : id === 'st' ? '🎯' : id === 'ts' ? '⏱️' : id === 'cp' ? '🔦' : id === 'go' ? '🚦' : '🔁',
        title: t('g.' + id + '.title'),
        desc: t('g.' + id + '.desc'),
        cta: t('g.' + id + '.cta')
      });
      guard(token);

      if (id === 'rt') { summary.rt = await runRT(token); }
      else if (id === 'wm') { summary.wm = await runWM(token); }
      else if (id === 'st') { summary.st = await runStroop(token); }
      else if (id === 'ts') { summary.ts = await runTimeSense(token); }
      else if (id === 'cp') { summary.cp = await runCorsi(token); }
      else if (id === 'go') { summary.go = await runGo(token); }
      else if (id === 'nb') { summary.nb = await runNb(token); }
      guard(token);
    }

    setProgress(98, t('test.step', { i: total, n: total, name: t('result.planTitle') }), t(conf.clock));
    await wait(220);
    guard(token);
    finish(summary, mode, extras);
  }

  /* ---------------- stage 1: reaction ---------------- */
  function renderRT() {
    els.stage.innerHTML =
      '<div class="stage-head"><span class="stage-title">' + t('g.rt.name') + '</span><span class="stage-count" id="rtCount">' + t('rt.practice') + '</span></div>' +
      '<p class="stage-lead">' + t('rt.lead') + '</p>' +
      '<div class="stage-main">' +
      '<button class="pad wait" id="pad" type="button">' +
      '<span class="pad-shape" id="padShape" aria-hidden="true">●</span>' +
      '<span class="pad-big" id="padBig">' + t('rt.wait') + '</span>' +
      '<span class="pad-small" id="padSmall">' + t('rt.hintWait') + '</span>' +
      '</button>' +
      '<div class="dots" id="rtDots">' + new Array(CFG.rt.trials + 1).join('<i></i>') + '</div>' +
      '</div>';
    return { pad: $('#pad'), big: $('#padBig'), small: $('#padSmall'), dots: $$('#rtDots i'), count: $('#rtCount'), shape: $('#padShape') };
  }

  function rtTrial(ui) {
    return new Promise(function (resolve) {
      var phase = 'wait', tWait = null, tDead = null, t0 = 0, done = false;

      function cleanup() {
        clearTimeout(tWait); clearTimeout(tDead);
        document.removeEventListener('visibilitychange', onVis);
        ui.pad.removeEventListener('pointerdown', onDown);
        window.removeEventListener('keydown', onKey);
      }
      function finish(res) {
        if (done) return;
        done = true;
        cleanup();
        resolve(res);
      }
      function onVis() { if (document.hidden) finish({ ok: false, reason: 'hidden' }); }
      function onDown(e) {
        if (phase === 'wait') { finish({ ok: false, reason: 'early' }); return; }
        if (phase === 'go') {
          var stamp = (e && typeof e.timeStamp === 'number' && e.timeStamp > 0) ? e.timeStamp : performance.now();
          var ms = stamp - t0;
          if (!(ms > 0)) ms = 1;
          finish({ ok: true, ms: Math.round(ms) });
        }
      }
      function onKey(e) {
        if (e.code === 'Space' || e.key === ' ' || e.code === 'Enter') {
          e.preventDefault();
          onDown({ timeStamp: performance.now() });
        }
      }

      ui.pad.className = 'pad wait';
      ui.big.textContent = t('rt.wait');
      ui.small.textContent = t('rt.hintWait');
      if (ui.shape) ui.shape.textContent = '●';
      ui.pad.addEventListener('pointerdown', onDown);
      window.addEventListener('keydown', onKey);
      document.addEventListener('visibilitychange', onVis);

      tWait = setTimeout(function () {
        phase = 'go';
        ui.pad.className = 'pad go';
        ui.big.textContent = t('rt.go');
        ui.small.textContent = t('rt.tap');
        if (ui.shape) ui.shape.textContent = '▲';
        cue('go');
        t0 = performance.now();
        tDead = setTimeout(function () { finish({ ok: false, reason: 'miss' }); }, CFG.rt.window);
      }, CFG.rt.waitMin + rnd() * (CFG.rt.waitMax - CFG.rt.waitMin));
    });
  }

  async function runRT(token) {
    var ui = renderRT();
    var valid = [];
    var attempts = 0;
    var early = 0, miss = 0;

    ui.count.textContent = t('rt.practice');
    var pr = await rtTrial(ui);
    guard(token);
    if (pr.ok) {
      ui.pad.className = 'pad good';
      ui.big.textContent = pr.ms + 'ms';
      ui.small.textContent = t('rt.practiceDone');
    } else {
      ui.pad.className = 'pad bad';
      ui.big.textContent = pr.reason === 'early' ? t('rt.early') : t('rt.miss');
      ui.small.textContent = t('rt.practiceEarly');
    }
    await wait(760);
    guard(token);

    while (valid.length < CFG.rt.trials && attempts < CFG.rt.maxAttempts) {
      attempts++;
      ui.count.textContent = t('rt.measure', { i: Math.min(valid.length + 1, CFG.rt.trials), n: CFG.rt.trials });
      var r = await rtTrial(ui);
      guard(token);

      if (r.ok) {
        valid.push(r.ms);
        ui.dots[valid.length - 1].className = 'on';
        ui.pad.className = 'pad good';
        ui.big.textContent = r.ms + 'ms';
        ui.small.textContent = valid.length >= CFG.rt.trials ? t('rt.done') : t('rt.next');
      } else if (r.reason === 'early') {
        early++;
        ui.pad.className = 'pad bad';
        ui.big.textContent = t('rt.early');
        ui.small.textContent = t('rt.earlyHint');
      } else if (r.reason === 'miss') {
        miss++;
        ui.pad.className = 'pad bad';
        ui.big.textContent = t('rt.miss');
        ui.small.textContent = t('rt.missHint');
      } else {
        throw ABORT;
      }
      await wait(CFG.rt.gap);
      guard(token);
    }

    var avgRt = valid.length ? Math.round(medianExact(valid)) : 700;
    return { avg: avgRt, trials: valid, valid: valid.length, early: early, miss: miss };
  }

  /* ---------------- stage 2: working memory ---------------- */
  function genDigits(n) {
    var s = '';
    for (var i = 0; i < n; i++) s += randInt(10);
    return s;
  }

  function wmItem(len, label) {
    return new Promise(function (resolve) {
      var digits = genDigits(len);
      var rev = digits.split('').reverse().join('');
      var typed = [];
      var done = false;
      var tShow, tLimit;

      els.stage.innerHTML =
        '<div class="stage-head"><span class="stage-title">' + t('g.wm.name') + '</span><span class="stage-count">' + label + '</span></div>' +
        '<p class="stage-lead">' + t('wm.lead') + '</p>' +
        '<div class="stage-main">' +
        '<div class="wm-timer" id="wmTimer" hidden><i id="wmTimerBar"></i></div>' +
        '<div class="digit-row" id="digitRow"></div>' +
        '<div class="wm-foot"><span id="wmHint">' + t('wm.memorize') + '</span><span id="wmCount">' + t('wm.digits', { n: len }) + '</span></div>' +
        '<div class="keypad" id="keypad" hidden></div>' +
        '</div>';

      var row = $('#digitRow');
      var keypad = $('#keypad');
      var hint = $('#wmHint');
      var timerWrap = $('#wmTimer');
      var timerBar = $('#wmTimerBar');

      row.innerHTML = digits.split('').map(function (d) { return '<div class="digit show">' + d + '</div>'; }).join('');

      function cleanup() {
        clearTimeout(tShow); clearTimeout(tLimit);
        window.removeEventListener('keydown', onKey);
      }
      function finish(timeout) {
        if (done) return;
        done = true;
        cleanup();
        var correct = 0;
        for (var i = 0; i < digits.length; i++) if (typed[i] === rev[i]) correct++;
        resolve({ len: len, correct: correct, digits: digits, rev: rev, typed: typed.join(''), timeout: !!timeout });
      }
      function paint() {
        row.innerHTML = '';
        for (var i = 0; i < len; i++) {
          row.appendChild(Object.assign(document.createElement('div'), {
            className: 'digit ' + (typed[i] != null ? 'filled' : 'empty'),
            textContent: typed[i] != null ? typed[i] : '·'
          }));
        }
        $('#wmCount').textContent = t('wm.count', { a: typed.length, b: len });
        var okBtn = $('.key.ok', keypad);
        if (okBtn) okBtn.disabled = typed.length === 0;
      }
      function type(d) {
        if (done || typed.length >= len) return;
        typed.push(d);
        paint();
      }
      function del() {
        if (done) return;
        typed.pop();
        paint();
      }
      function onKey(e) {
        if (/^[0-9]$/.test(e.key)) { e.preventDefault(); type(e.key); }
        else if (e.key === 'Backspace') { e.preventDefault(); del(); }
        else if (e.key === 'Enter') { e.preventDefault(); finish(false); }
      }

      tShow = setTimeout(function () {
        paint();
        hint.textContent = t('wm.typeRev');
        keypad.hidden = false;
        timerWrap.hidden = false;
        timerBar.style.transition = 'width ' + CFG.wm.answerMs + 'ms linear';
        timerBar.style.width = '100%';
        requestAnimationFrame(function () { timerBar.style.width = '0%'; });
        window.addEventListener('keydown', onKey);
        tLimit = setTimeout(function () { finish(true); }, CFG.wm.answerMs);
      }, CFG.wm.showMs);

      ['1', '2', '3', '4', '5', '6', '7', '8', '9', '⌫', '0', '확인'].forEach(function (k) {
        var b = document.createElement('button');
        b.type = 'button';
        if (k === '⌫') { b.className = 'key del'; b.textContent = t('wm.keyDel'); b.addEventListener('click', del); }
        else if (k === '확인') { b.className = 'key ok'; b.textContent = t('wm.keyOk'); b.disabled = true; b.addEventListener('click', function () { finish(false); }); }
        else { b.className = 'key'; b.textContent = k; b.addEventListener('click', function () { type(k); }); }
        keypad.appendChild(b);
      });
    });
  }

  async function runWM(token) {
    var results = [];
    var plan = [
      { len: CFG.wm.practice, practice: true, label: t('wm.practice') },
      { len: 4, practice: false, label: t('wm.measure', { i: 1, n: 2 }) },
      { len: 5, practice: false, label: t('wm.measure', { i: 2, n: 2 }) }
    ];

    for (var i = 0; i < plan.length; i++) {
      var p = plan[i];
      var r = await wmItem(p.len, p.label);
      guard(token);

      els.stage.innerHTML =
        '<div class="stage-head"><span class="stage-title">' + t('g.wm.name') + '</span><span class="stage-count">' + p.label + '</span></div>' +
        '<div class="stage-intro">' +
        '<div class="big">' + (p.practice ? '✅' : (r.correct === r.len ? '🎯' : '📝')) + '</div>' +
        '<h3>' + (p.practice ? t('wm.practiceDone') : t('wm.correctOf', { n: r.len, c: r.correct })) + '</h3>' +
        '<p>' + t('wm.answer', { a: r.rev, d: r.digits }) + (r.timeout ? t('wm.timeout') : '') + '</p>' +
        '</div>';
      if (!p.practice) results.push({ len: r.len, correct: r.correct });

      await wait(p.practice ? 900 : 1000);
      guard(token);
    }

    return { d4: results[0] ? results[0].correct : 0, d5: results[1] ? results[1].correct : 0 };
  }

  /* ---------------- stage 3: stroop ---------------- */
  function makeStroopItems() {
    var items = [];
    for (var i = 0; i < CFG.stroop.trials; i++) {
      var word = STROOP_COLORS[randInt(4)];
      var ink;
      if (i % 2 === 0) ink = word;
      else {
        var others = STROOP_COLORS.filter(function (c) { return c.key !== word.key; });
        ink = others[randInt(others.length)];
      }
      items.push({ word: word, ink: ink, congruent: word.key === ink.key });
    }
    return shuffleSeeded(items);
  }

  function stroopItem(item, label) {
    return new Promise(function (resolve) {
      var cueDef = STROOP_CUES[item.ink.key] || { shape: '●', pattern: 'solid' };
      els.stage.innerHTML =
        '<div class="stage-head"><span class="stage-title">' + t('g.st.name') + '</span><span class="stage-count">' + label + '</span></div>' +
        '<p class="stage-lead">' + t('st.lead') + '</p>' +
        '<div class="stage-main">' +
        '<div class="stroop-timer" id="stTimer"><i id="stBar"></i></div>' +
        '<div class="stroop-word ink-' + item.ink.key + ' pat-' + cueDef.pattern + '" id="stWord" style="color:' + item.ink.hex + '">' +
        '<span class="ink-shape" aria-hidden="true">' + cueDef.shape + '</span>' +
        '<span class="ink-text">' + t(item.word.nameKey) + '</span>' +
        '</div>' +
        '<div class="st-legend" aria-hidden="true">' + STROOP_COLORS.map(function (c) {
          return '<span>' + STROOP_CUES[c.key].shape + ' ' + t(c.nameKey) + '</span>';
        }).join('') + '</div>' +
        '<div class="stroop-choices">' +
        '<button class="choice" data-a="1" type="button">' + t('st.same') + '<small>' + t('st.keyL') + '</small></button>' +
        '<button class="choice" data-a="0" type="button">' + t('st.diff') + '<small>' + t('st.keyR') + '</small></button>' +
        '</div>' +
        '</div>';

      var bar = $('#stBar');
      var choices = $$('.choice');
      var done = false;
      var t0 = performance.now();
      var tLimit, tBar;

      bar.style.transition = 'width ' + CFG.stroop.perItemMs + 'ms linear';
      tBar = requestAnimationFrame(function () { bar.style.width = '0%'; });
      tLimit = setTimeout(function () { finish(null, true); }, CFG.stroop.perItemMs);

      function cleanup() {
        clearTimeout(tLimit);
        cancelAnimationFrame(tBar);
        document.removeEventListener('keydown', onKey);
        choices.forEach(function (c) { c.removeEventListener('click', onClick); });
      }
      function finish(answer, timeout) {
        if (done) return;
        done = true;
        cleanup();
        var rt = Math.round(performance.now() - t0);
        if (timeout) {
          $('#stWord').style.opacity = '.45';
          resolve({ correct: false, timeout: true, rt: CFG.stroop.perItemMs });
          return;
        }
        var ok = (answer === 1) === item.congruent;
        choices[answer === 1 ? 0 : 1].classList.add(ok ? 'right' : 'wrong');
        if (!ok) choices[answer === 1 ? 1 : 0].classList.add('right');
        cue(ok ? 'ok' : 'bad');
        resolve({ correct: ok, timeout: false, rt: rt });
      }
      function onClick(e) { finish(Number(e.currentTarget.getAttribute('data-a')), false); }
      function onKey(e) {
        if (e.key === 'ArrowLeft' || e.key === '1') { e.preventDefault(); finish(1, false); }
        else if (e.key === 'ArrowRight' || e.key === '2') { e.preventDefault(); finish(0, false); }
      }

      choices.forEach(function (c) { c.addEventListener('click', onClick); });
      document.addEventListener('keydown', onKey);
    });
  }

  async function runStroop(token) {
    var practice = [
      { word: STROOP_COLORS[0], ink: STROOP_COLORS[0], congruent: true },
      { word: STROOP_COLORS[1], ink: STROOP_COLORS[2], congruent: false }
    ];
    els.hint.textContent = t('g.st.countIntro');

    for (var i = 0; i < practice.length; i++) {
      await stroopItem(practice[i], t('st.practice', { i: i + 1, n: 2 }));
      guard(token);
      await wait(200);
      guard(token);
    }

    var items = makeStroopItems();
    var results = [];
    for (var j = 0; j < items.length; j++) {
      var r = await stroopItem(items[j], t('st.measure', { i: j + 1, n: items.length }));
      guard(token);
      results.push(r);
      await wait(r.correct ? 160 : 320);
      guard(token);
    }

    var correct = results.filter(function (x) { return x.correct; }).length;
    var rts = results.filter(function (x) { return x.correct; }).map(function (x) { return x.rt; });
    var avgRT = rts.length ? Math.round(rts.reduce(function (s, v) { return s + v; }, 0) / rts.length) : CFG.stroop.perItemMs;
    return { correct: correct, total: results.length, avgRT: avgRT, timedOut: results.filter(function (x) { return x.timeout; }).length };
  }

  /* ---------------- stage 4: time sense ---------------- */
  function timeSenseItem(targetSec, label) {
    return new Promise(function (resolve) {
      els.stage.innerHTML =
        '<div class="stage-head"><span class="stage-title">' + t('g.ts.name') + '</span><span class="stage-count">' + label + '</span></div>' +
        '<p class="stage-lead">' + t('ts.lead') + '</p>' +
        '<div class="stage-main">' +
        '<button class="pad clockpad" id="tsPad" type="button">' +
        '<span class="ts-ring" aria-hidden="true"></span>' +
        '<span class="pad-big" id="tsBig">' + t('ts.target', { n: targetSec }) + '</span>' +
        '<span class="pad-small" id="tsSmall">' + t('ts.start') + '</span>' +
        '</button>' +
        '</div>';

      var pad = $('#tsPad');
      var big = $('#tsBig');
      var small = $('#tsSmall');
      var phase = 'idle';
      var t0 = 0;
      var done = false;

      function onDown() {
        if (done) return;
        if (phase === 'idle') {
          phase = 'run';
          t0 = performance.now();
          pad.className = 'pad clockpad run';
          big.textContent = '…';
          small.textContent = t('ts.hintRun', { n: targetSec });
          return;
        }
        if (phase === 'run') {
          done = true;
          var elapsed = performance.now() - t0;
          pad.removeEventListener('pointerdown', onDown);
          var devMs = Math.abs(elapsed - targetSec * 1000);
          var devSec = (elapsed - targetSec * 1000) / 1000;
          pad.className = 'pad clockpad done';
          big.textContent = (elapsed / 1000).toFixed(2) + 's';
          small.textContent = Math.abs(devSec) < 0.06
            ? t('ts.perfect')
            : devSec > 0 ? t('ts.slow', { v: Math.abs(devSec).toFixed(2) }) : t('ts.fast', { v: Math.abs(devSec).toFixed(2) });
          resolve({ target: targetSec, elapsed: elapsed, dev: devMs });
        }
      }
      pad.addEventListener('pointerdown', function (e) { e.preventDefault(); onDown(); });
      window.addEventListener('keydown', function onKey(e) {
        if (e.code === 'Space' || e.code === 'Enter' || e.key === ' ') {
          e.preventDefault();
          if (done) { window.removeEventListener('keydown', onKey); return; }
          onDown();
          if (done) window.removeEventListener('keydown', onKey);
        }
      });
    });
  }

  async function runTimeSense(token) {
    var results = [];
    for (var i = 0; i < CFG.ts.targets.length; i++) {
      var target = CFG.ts.targets[i];
      var r = await timeSenseItem(target, t('ts.trial', { i: i + 1, n: CFG.ts.targets.length }));
      guard(token);
      results.push(r);
      await wait(1100);
      guard(token);
    }
    return { trials: results };
  }

  /* ---------------- stage 5: corsi pattern ---------------- */
  function corsiSequence(len) {
    var seq = [];
    var last = -1;
    for (var i = 0; i < len; i++) {
      var n = randInt(9);
      var guardCount = 0;
      while (n === last && guardCount++ < 8) n = randInt(9);
      seq.push(n);
      last = n;
    }
    return seq;
  }

  function corsiItem(len, label) {
    return new Promise(function (resolve) {
      var seq = corsiSequence(len);
      var typed = [];
      var phase = 'watch';
      var tiles = '';

      els.stage.innerHTML =
        '<div class="stage-head"><span class="stage-title">' + t('g.cp.name') + '</span><span class="stage-count">' + label + '</span></div>' +
        '<p class="stage-lead" id="cpLead">' + t('cp.watch') + '</p>' +
        '<div class="stage-main">' +
        '<div class="corsi-grid" id="corsiGrid">' + tiles + '</div>' +
        '<div class="cp-dots" id="cpDots">' + new Array(len + 1).join('<i data-step></i>') + '</div>' +
        '</div>';

      var grid = $('#corsiGrid');
      for (var i = 0; i < 9; i++) {
        var b = document.createElement('button');
        b.type = 'button';
        b.className = 'corsi-tile';
        b.setAttribute('data-i', String(i));
        b.setAttribute('aria-label', String(i + 1));
        b.disabled = true;
        grid.appendChild(b);
      }
      var tileEls = $$('.corsi-tile', grid);
      var dots = $$('#cpDots i');

      function lit(i, on) { tileEls[i].classList.toggle('lit', on); }

      async function play() {
        for (var s = 0; s < seq.length; s++) {
          lit(seq[s], true);
          await wait(CFG.cp.flashMs);
          lit(seq[s], false);
          await wait(CFG.cp.gapMs);
        }
        phase = 'input';
        $('#cpLead').textContent = t('cp.repeat');
        tileEls.forEach(function (el) { el.disabled = false; });
      }

      function evaluate() {
        var correct = 0;
        for (var i = 0; i < seq.length; i++) if (typed[i] === seq[i]) correct++;
        resolve({ len: len, correct: correct, seq: seq.slice(), typed: typed.slice() });
      }

      tileEls.forEach(function (el) {
        el.addEventListener('click', function () {
          if (phase !== 'input') return;
          var idx = Number(el.getAttribute('data-i'));
          typed.push(idx);
          el.classList.add('tap');
          setTimeout(function () { el.classList.remove('tap'); }, 180);
          if (dots[typed.length - 1]) dots[typed.length - 1].className = 'on';
          if (typed.length >= seq.length) {
            phase = 'done';
            tileEls.forEach(function (x) { x.disabled = true; });
            setTimeout(evaluate, 220);
          }
        });
      });

      play();
    });
  }

  async function runCorsi(token) {
    var results = [];
    var lens = CFG.cp.items;
    for (var i = 0; i < lens.length; i++) {
      var r = await corsiItem(lens[i], t('cp.trial', { i: i + 1, n: lens.length }));
      guard(token);
      results.push(r);
      els.stage.innerHTML =
        '<div class="stage-head"><span class="stage-title">' + t('g.cp.name') + '</span><span class="stage-count">' + t('cp.trial', { i: i + 1, n: lens.length }) + '</span></div>' +
        '<div class="stage-intro">' +
        '<div class="big">' + (r.correct === r.len ? '🎯' : '📝') + '</div>' +
        '<h3>' + t('cp.correctOf', { n: r.len, c: r.correct }) + '</h3>' +
        '<p>' + (r.correct === r.len ? t('ts.perfect') : t('cp.wrong')) + '</p>' +
        '</div>';
      await wait(950);
      guard(token);
    }
    return { c4: results[0] ? results[0].correct : 0, c5: results[1] ? results[1].correct : 0, lens: lens };
  }

  /* ---------------- extra: Go / No-Go ---------------- */
  function goItem(isGo, label) {
    return new Promise(function (resolve) {
      els.stage.innerHTML =
        '<div class="stage-head"><span class="stage-title">' + t('g.go.name') + '</span><span class="stage-count">' + label + '</span></div>' +
        '<p class="stage-lead">' + t('go.lead') + '</p>' +
        '<div class="stage-main">' +
        '<button class="pad gonogo" id="goPad" type="button">' +
        '<span class="go-shape ' + (isGo ? 'goyes' : 'gono') + '" aria-hidden="true">' + (isGo ? '●' : '■') + '</span>' +
        '<span class="pad-small" id="goHint">' + t(isGo ? 'go.tap' : 'go.hold') + '</span>' +
        '</button>' +
        '</div>';
      var pad = $('#goPad');
      var hint = $('#goHint');
      var tapped = false, done = false;
      var t0 = performance.now();
      var tEnd;
      function cleanup() { clearTimeout(tEnd); pad.removeEventListener('pointerdown', onDown); }
      function finish() {
        if (done) return;
        done = true;
        cleanup();
        pad.className = 'pad gonogo ' + (isGo ? (tapped ? 'good' : 'bad') : (tapped ? 'bad' : 'good'));
        hint.textContent = isGo ? (tapped ? t('go.hit') : t('go.miss')) : (tapped ? t('go.fa') : t('go.holdOk'));
        resolve({ isGo: isGo, tapped: tapped, rt: tapped ? Math.round(performance.now() - t0) : null });
      }
      function onDown() {
        if (done) return;
        tapped = true;
        cue(isGo ? 'ok' : 'bad');
        finish();
      }
      pad.addEventListener('pointerdown', onDown);
      tEnd = setTimeout(finish, 900);
    });
  }

  async function runGo(token) {
    var practice = [true, true, false, true];
    var items = [];
    for (var i = 0; i < 20; i++) items.push(i >= 6);
    shuffleSeeded(items);
    var hits = 0, misses = 0, fa = 0, cr = 0;

    for (var p = 0; p < practice.length; p++) {
      await goItem(practice[p], t('go.practice', { i: p + 1, n: practice.length }));
      guard(token);
      await wait(430);
      guard(token);
    }
    for (var j = 0; j < items.length; j++) {
      var r = await goItem(items[j], t('go.trial', { i: j + 1, n: items.length }));
      guard(token);
      if (r.isGo) { if (r.tapped) hits++; else misses++; }
      else { if (r.tapped) fa++; else cr++; }
      await wait(400);
      guard(token);
    }
    var goN = hits + misses;
    var noN = fa + cr;
    var hitRate = goN ? hits / goN : 0;
    var faRate = noN ? fa / noN : 0;
    var score = Math.round(clamp(100 * (0.6 * hitRate + 0.4 * (1 - faRate))));
    return { hits: hits, misses: misses, fa: fa, cr: cr, goN: goN, noN: noN, score: score };
  }

  /* ---------------- extra: 2-back ---------------- */
  function nbSequence(n) {
    var letters = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'];
    var seq = [];
    for (var i = 0; i < n; i++) {
      if (i >= 2 && rnd() < 0.32) {
        seq.push(seq[i - 2]);
      } else {
        var l = letters[randInt(letters.length)];
        var tries = 0;
        while (i >= 2 && l === seq[i - 2] && tries++ < 6) l = letters[randInt(letters.length)];
        seq.push(l);
      }
    }
    return seq;
  }

  function nbItem(letter, isTarget, label) {
    return new Promise(function (resolve) {
      els.stage.innerHTML =
        '<div class="stage-head"><span class="stage-title">' + t('g.nb.name') + '</span><span class="stage-count">' + label + '</span></div>' +
        '<p class="stage-lead">' + t('nb.lead') + '</p>' +
        '<div class="stage-main">' +
        '<button class="pad nback" id="nbPad" type="button">' +
        '<span class="nb-letter" id="nbLetter">' + letter + '</span>' +
        '<span class="pad-small">' + t('nb.tap') + '</span>' +
        '</button>' +
        '<div class="st-legend" aria-hidden="true"><span>' + letter + '</span></div>' +
        '</div>';
      var pad = $('#nbPad');
      var tapped = false, done = false;
      var tEnd;
      function cleanup() { clearTimeout(tEnd); pad.removeEventListener('pointerdown', onDown); }
      function finish() {
        if (done) return;
        done = true;
        cleanup();
        pad.className = 'pad nback ' + (tapped === isTarget ? 'good' : 'bad');
        resolve({ isTarget: isTarget, tapped: tapped });
      }
      function onDown() {
        if (done) return;
        tapped = true;
        cue(isTarget ? 'ok' : 'bad');
        finish();
      }
      pad.addEventListener('pointerdown', onDown);
      tEnd = setTimeout(finish, 1150);
    });
  }

  async function runNb(token) {
    var practice = nbSequence(6);
    var seq = nbSequence(18);
    var hits = 0, misses = 0, fa = 0, cr = 0;

    for (var p = 0; p < practice.length; p++) {
      var pTarget = p >= 2 && practice[p] === practice[p - 2];
      await nbItem(practice[p], pTarget, t('nb.practice', { i: p + 1, n: practice.length }));
      guard(token);
      await wait(320);
      guard(token);
    }
    for (var i = 0; i < seq.length; i++) {
      var isTarget = i >= 2 && seq[i] === seq[i - 2];
      var r = await nbItem(seq[i], isTarget, t('nb.trial', { i: i + 1, n: seq.length }));
      guard(token);
      if (isTarget) { if (r.tapped) hits++; else misses++; }
      else { if (r.tapped) fa++; else cr++; }
      await wait(300);
      guard(token);
    }
    var score = Math.round(clamp(100 * (hits + cr) / seq.length));
    return { hits: hits, misses: misses, fa: fa, cr: cr, total: seq.length, score: score };
  }

  /* ============================================================
     scoring
     ============================================================ */
  function computeScore(sum, mode) {
    var trials = (sum.rt && sum.rt.trials) || [];
    var rtAvg = trials.length ? Math.round(medianExact(trials)) : 700;
    var rScore = clamp((620 - rtAvg) / 380 * 100);

    var d4 = sum.wm ? sum.wm.d4 : 0;
    var d5 = sum.wm ? sum.wm.d5 : 0;
    var wScore = clamp(0.4 * (d4 / 4) * 100 + 0.6 * (d5 / 5) * 100);

    var acc = sum.st ? (sum.st.correct / sum.st.total) * 100 : 0;
    var speed = sum.st ? clamp((1700 - sum.st.avgRT) / 1000 * 100) : 0;
    var sScore = clamp(0.7 * acc + 0.3 * speed);

    var tScore = null, tDevPct = null;
    if (sum.ts && sum.ts.trials.length) {
      var devs = sum.ts.trials.map(function (x) { return Math.abs(x.dev) / (x.target * 1000); });
      tDevPct = devs.reduce(function (a, b) { return a + b; }, 0) / devs.length * 100;
      tScore = Math.round(clamp(100 - tDevPct * 3));
    }

    var pScore = null;
    if (sum.cp) {
      pScore = Math.round(clamp(0.4 * (sum.cp.c4 / 4) * 100 + 0.6 * (sum.cp.c5 / 5) * 100));
    }

    var wts = MODES[mode].weights;
    var goScore = null, nbScore = null;
    if (sum.go) goScore = sum.go.score;
    if (sum.nb) nbScore = sum.nb.score;

    var total = wts.r * rScore + wts.w * wScore + wts.s * sScore;
    var wsum = wts.r + wts.w + wts.s;
    if (tScore != null) { total += wts.t * tScore; wsum += wts.t; }
    if (pScore != null) { total += wts.p * pScore; wsum += wts.p; }
    if (goScore != null) { total += EXTRA_WEIGHT.go * goScore; wsum += EXTRA_WEIGHT.go; }
    if (nbScore != null) { total += EXTRA_WEIGHT.nb * nbScore; wsum += EXTRA_WEIGHT.nb; }
    total = Math.round(clamp(total / wsum));

    var cv = trials.length >= 2 && rtAvg > 0 ? mad(trials, medianExact(trials)) / rtAvg : 0;
    var stability = trials.length >= 2 ? Math.round(clamp(100 - cv * 160)) : null;
    var wmAcc = (d4 / 4 + d5 / 5) / 2 * 100;
    var accuracy = sum.st ? Math.round((wmAcc + acc) / 2) : Math.round(wmAcc);

    return {
      total: total,
      r: Math.round(rScore), w: Math.round(wScore), s: Math.round(sScore),
      t: tScore, p: pScore, go: goScore, nb: nbScore,
      stability: stability, accuracy: accuracy,
      rtAvg: rtAvg, d4: d4, d5: d5,
      acc: Math.round(acc), stRT: sum.st ? sum.st.avgRT : 0,
      stCorrect: sum.st ? sum.st.correct : 0, stTotal: sum.st ? sum.st.total : 0,
      rtTrials: trials.length,
      tDevPct: tDevPct,
      cpC4: sum.cp ? sum.cp.c4 : null, cpC5: sum.cp ? sum.cp.c5 : null
    };
  }

  function deviceKind() {
    var ua = navigator.userAgent || '';
    if (/Android|iPhone|iPod|Mobile|iPad/i.test(ua)) return 'm';
    return 'd';
  }

  function finish(sum, mode, extras) {
    var sc = computeScore(sum, mode);
    var g = gradeOf(sc.total);
    store = loadStore();
    var priorToday = runsOn(todayISO());

    var miss = (sum.rt && sum.rt.miss) || 0;
    var early = (sum.rt && sum.rt.early) || 0;
    var to = (sum.st && sum.st.timedOut) || 0;
    var quality = (sc.rtTrials >= CFG.rt.trials && miss <= 1 && early <= 1 && to === 0) ? 'ok' : 'warn';

    /* 신뢰도: 반응 4회 편차가 크면 "흔들렸어요" 안내 */
    var trials = (sum.rt && sum.rt.trials) || [];
    var shaky = 0, spread = 0;
    if (trials.length >= 3) {
      var med = medianExact(trials);
      var mx = Math.max.apply(null, trials);
      var mn = Math.min.apply(null, trials);
      var cv = med ? mad(trials, med) / med : 0;
      spread = mx - mn;
      shaky = (cv > 0.22 || spread > 260) ? 1 : 0;
    }

    var rec = {
      ts: Date.now(), date: todayISO(), ver: SCORING_VERSION, mode: mode,
      score: sc.total, grade: g.key,
      r: sc.r, w: sc.w, s: sc.s, t: sc.t, p: sc.p, go: sc.go, nb: sc.nb,
      rt: sc.rtAvg, d4: sc.d4, d5: sc.d5,
      acc: sc.acc, srt: sc.stRT, correct: sc.stCorrect, total: sc.stTotal,
      st: sc.stability, ac: sc.accuracy, dev: deviceKind(), q: quality,
      tags: selectedTags.slice(), extras: (extras || []).slice(),
      tdev: sc.tDevPct, c4: sc.cpC4, c5: sc.cpC5,
      shaky: shaky, spread: spread
    };
    var saved = window.BrainStore.upsertToday(rec);
    store = loadStore();
    if (!saved) toast(t('toast.storageFail'));

    lastResult = {
      rec: rec, sc: sc, grade: g, priorToday: priorToday, saved: saved,
      quality: quality, challenge: pendingChallenge, mode: mode
    };

    /* 도전장 순위표: 기존 참가자 + 나 */
    if (pendingChallenge) {
      challengePlayers = pendingChallenge.players.slice();
      pendingChallenge.done = true;
      try { history.replaceState(null, '', location.pathname); } catch (e) {}
    }
    var myName = cleanName($('#challengeName') ? $('#challengeName').value : '') || t('board.me');
    challengePlayers = challengePlayers.filter(function (p) { return !p.me; });
    challengePlayers.push({ n: myName, s: sc.total, m: mode, me: true });
    challengePlayers.sort(function (a, b) { return b.s - a.s; });

    document.removeEventListener('visibilitychange', onGlobalVisibility);
    document.body.classList.remove('testing');
    running = false;
    recordBand(mode, sc.total);
    renderResult(lastResult);
    showView('result');
    liveInfo = null;
    fetchLiveRank(rec, function (info) {
      if (!lastResult || lastResult.rec !== rec) return;
      liveInfo = info;
      renderRank(lastResult, info);
    });
  }

  function mascotSVG(key) {
    var accent = { full: '#6fe7c1', clear: '#59a4f7', normal: '#f4c15d', cloudy: '#f2a35f', drain: '#f2795f' }[key] || '#6fe7c1';
    var eyes = {
      full: '<path d="M30 40c2.5-4 7.5-4 10 0M60 40c2.5-4 7.5-4 10 0" stroke="#04211b" stroke-width="3.4" stroke-linecap="round" fill="none"/>',
      clear: '<circle cx="35" cy="41" r="4" fill="#04211b"/><circle cx="65" cy="41" r="4" fill="#04211b"/>',
      normal: '<path d="M30 41h10M60 41h10" stroke="#04211b" stroke-width="3.4" stroke-linecap="round"/>',
      cloudy: '<circle cx="35" cy="42" r="3.4" fill="#04211b"/><circle cx="65" cy="42" r="3.4" fill="#04211b"/>',
      drain: '<path d="M31 42h8M61 42h8" stroke="#04211b" stroke-width="3.2" stroke-linecap="round"/>'
    }[key] || '';
    var mouth = {
      full: '<path d="M38 58c6 10 18 10 24 0" stroke="#04211b" stroke-width="3.4" fill="none" stroke-linecap="round"/>',
      clear: '<path d="M40 58c4 7 16 7 20 0" stroke="#04211b" stroke-width="3.2" fill="none" stroke-linecap="round"/>',
      normal: '<path d="M42 60h16" stroke="#04211b" stroke-width="3.2" stroke-linecap="round"/>',
      cloudy: '<path d="M40 61c3-4 6 4 9 0s6 4 9 0" stroke="#04211b" stroke-width="3" fill="none" stroke-linecap="round"/>',
      drain: '<ellipse cx="50" cy="61" rx="5" ry="4" fill="#04211b"/>'
    }[key] || '';
    return '<svg viewBox="0 0 100 100" role="img" aria-hidden="true">' +
      '<defs><radialGradient id="mg-' + key + '" cx="35%" cy="28%" r="80%">' +
      '<stop offset="0%" stop-color="#ffffff" stop-opacity=".55"/><stop offset="55%" stop-color="' + accent + '"/><stop offset="100%" stop-color="' + accent + '" stop-opacity=".72"/>' +
      '</radialGradient></defs>' +
      '<circle cx="50" cy="52" r="36" fill="url(#mg-' + key + ')"/>' +
      '<path d="M50 18v10M36 26c-6 4-9 11-8 18M64 26c6 4 9 11 8 18" stroke="#04211b" stroke-opacity=".28" stroke-width="2.6" stroke-linecap="round" fill="none"/>' +
      eyes + mouth +
      '</svg>';
  }

  function brainType(sc, rec) {
    var items = metricKeys(rec).map(function (k) {
      return { k: k, v: rec[k] };
    });
    var max = Math.max.apply(null, items.map(function (i) { return i.v; }));
    var min = Math.min.apply(null, items.map(function (i) { return i.v; }));
    var top = items.filter(function (i) { return i.v === max; });
    if (top.length > 1 || max - min < 6) return TYPE_BY_METRIC.balance;
    return TYPE_BY_METRIC[top[0].k];
  }

  function brainAge(score) {
    return Math.round(clamp(65 - score * 0.45, 18, 70));
  }

  /* ============================================================
     result
     ============================================================ */
  function renderRank(res, info) {
    var rec = res.rec;
    var pct = info ? info.pct : priorTop(rec.score, rec.mode || 'quick');
    var tier = tierOf(pct);
    var pctText = pct < 1 ? '1' : String(Math.round(pct));

    var tierEl = $('#rankTier');
    if (tierEl) {
      tierEl.innerHTML = '<span aria-hidden="true">' + tier.icon + '</span>' + t('tier.' + tier.key);
      tierEl.style.color = tier.color;
      tierEl.style.borderColor = tier.color + '55';
    }
    var pctEl = $('#rankPct');
    if (pctEl) pctEl.innerHTML = t('result.rankPct', { p: pctText });

    var labelEl = $('#rankLabel');
    if (labelEl) labelEl.textContent = info && info.offline ? t('result.rankLabelOffline') : (info && info.live ? t('result.rankLabelLive') : t('result.rankLabelPrior'));
    var rankBlock = $('#rankBlock');
    if (rankBlock) rankBlock.classList.toggle('is-offline', !!(info && info.offline));

    var people = $('#rankPeople');
    if (people) people.textContent = info && info.people >= 2 ? t('result.rankPeople', { n: info.people }) : '';

    var hint = $('#rankHint');
    if (hint) hint.textContent = info && info.offline ? t('result.rankOffline') : (info && info.live ? t('result.rankHint') : t('result.rankHintSolo'));

    // distribution bars
    var dist = $('#rankDist');
    if (dist) {
      var buckets = info && info.buckets ? info.buckets : priorHistogram(rec.mode || 'quick');
      var vals = [];
      for (var b = 0; b <= 20; b++) vals.push(Number(buckets[b]) || 0);
      var maxV = Math.max.apply(null, vals.concat([0.0001]));
      var myBand = scoreBand(rec.score);
      var bars = vals.map(function (v, i) {
        var hPct = Math.max(6, Math.round(v / maxV * 100));
        return '<i class="' + (i === myBand ? 'me' : '') + '" style="height:' + hPct + '%"></i>';
      });
      dist.innerHTML = bars.join('');
    }
  }

  function renderResult(res) {
    var rec = res.rec, sc = res.sc, g = res.grade;

    $('#resDate').textContent = dateLabel(rec.ts);
    $('#resBadge').textContent = res.priorToday.length ? t('result.badgeRe') : t('result.badgeFirst');
    $('#resIcon').textContent = g.icon;
    $('#resGrade').textContent = t(g.nameKey);
    $('#resSummary').textContent = t(g.summaryKey);

    var rel = $('#reliabilityNote');
    if (rel) {
      if (rec.shaky) {
        rel.hidden = false;
        rel.innerHTML = '<b>' + t('result.reliability') + '</b> ' + t('result.reliabilityBody');
      } else {
        rel.hidden = true;
      }
    }

    var bt = brainType(sc, rec);
    if (sc.total >= 55) {
      $('#resType').innerHTML = t('result.typeInline', { def: t(g.defKey), icon: bt.icon, name: t('type.' + bt.key + '.name') });
    } else {
      $('#resType').textContent = t('result.typeInlineLow', { def: t(g.defKey) });
    }
    $('#resScore').textContent = '0';

    var ring = $('#ringFg');
    ring.style.strokeDashoffset = '540.35';
    var circ = 2 * Math.PI * 86;
    ring.style.strokeDasharray = circ.toFixed(2);

    setTimeout(function () {
      ring.style.strokeDashoffset = (circ * (1 - sc.total / 100)).toFixed(2);
      animateNumber($('#resScore'), 0, sc.total, 1100);
    }, reduceMotion ? 0 : 120);

    // rank
    renderRank(res, liveInfo && liveInfo.rec === rec ? liveInfo : rankInfoFor(rec));

    // type card
    var mascot = $('#typeMascot');
    if (mascot) mascot.innerHTML = mascotSVG(g.key);
    $('#typeName').textContent = bt.icon + ' ' + t('type.' + bt.key + '.name');
    $('#typeDesc').textContent = t('type.' + bt.key + '.desc');
    $('#ageNum').textContent = String(brainAge(sc.total));

    // baselines
    var bl = baselines(rec.date, sc.total, rec.mode);
    var chips = [];
    var chip = function (label, val, diff, hintKey) {
      if (val == null) return '<div class="bl-chip empty"><span>' + label + '</span><b>–</b><small>' + t(hintKey) + '</small></div>';
      var cls = diff > 2 ? 'up' : diff < -2 ? 'down' : 'flat';
      return '<div class="bl-chip ' + cls + '"><span>' + label + '</span><b>' + (diff > 0 ? '+' : '') + diff + '</b><small>' + t('result.blUnit', { v: val }) + '</small></div>';
    };
    chips.push(chip(t('result.blY'), bl.yesterday, bl.dYesterday, 'result.blFirst'));
    chips.push(chip(t('result.blM'), bl.median7, bl.dMedian, 'result.blThree'));
    chips.push(chip(t('result.blB'), bl.best, bl.dBest, 'result.blBest'));
    if (bl.yesterday == null && bl.median7 == null && bl.best == null) {
      $('#resBaselines').innerHTML = '<p class="bl-first">' + t('result.blNone') + '</p>';
    } else {
      $('#resBaselines').innerHTML = chips.join('');
    }

    // quality
    var qual = $('#resQuality');
    qual.hidden = false;
    qual.className = 'badge-soft quality ' + (res.quality === 'ok' ? 'ok' : 'warn');
    qual.textContent = res.quality === 'ok' ? t('result.qualityOk') : t('result.qualityWarn');
    qual.title = res.quality === 'ok'
      ? t('result.qualityOkTitle', { n: sc.rtTrials })
      : t('result.qualityWarnTitle');

    // radar
    if(window.BrainUI)window.BrainUI.renderRadar(rec);
    else drawRadar($('#resRadar'), rec);
    var facts = [
      '⚡ ' + sc.rtAvg + 'ms',
      '🧩 ' + sc.d4 + '/4 · ' + sc.d5 + '/5',
      '🎯 ' + sc.stCorrect + '/' + sc.stTotal + ' · ' + (sc.stRT / 1000).toFixed(2) + 's'
    ];
    if (sc.tDevPct != null) facts.push('⏱️ ±' + sc.tDevPct.toFixed(1) + '%');
    if (sc.cpC4 != null) facts.push('🔦 ' + sc.cpC4 + '/4 · ' + sc.cpC5 + '/5');
    if (sc.go != null) facts.push('🛑 ' + sc.go);
    if (sc.nb != null) facts.push('🔁 ' + sc.nb);
    $('#resFacts').textContent = facts.join('   ');

    // tags
    var tagBox = $('#resTags');
    if (tagBox) {
      if (rec.tags && rec.tags.length) {
        tagBox.hidden = false;
        tagBox.innerHTML = '<span class="rt-label">' + t('result.tagsTitle') + '</span>' +
          rec.tags.map(function (k) {
            var tag = TAGS.filter(function (x) { return x.k === k; })[0];
            return tag ? '<span class="rt-chip">' + tag.i + ' ' + t('tag.' + tag.k) + '</span>' : '';
          }).join('');
      } else {
        tagBox.hidden = true;
      }
    }

    // plan
    $('#planList').innerHTML = g.plan.map(function (p) {
      return '<li><span class="when">' + t(p.when) + '</span><span class="what">' + t(p.what) + '<small>' + t(p.note) + '</small></span></li>';
    }).join('');

    renderNextStep(sc.total);

    // weakest metric
    var keys = metricKeys(rec);
    var lowKey = keys[0];
    keys.forEach(function (k) { if (rec[k] < rec[lowKey]) lowKey = k; });
    var weak = $('#resWeak');
    if (rec[lowKey] < 80) {
      weak.innerHTML = '<b>' + t('weak.' + lowKey + '.t') + '</b> — ' + t('weak.' + lowKey + '.b');
    } else {
      weak.innerHTML = '<b>' + t('result.weakNone') + '</b> ' + t('result.weakNoneBody');
    }

    // challenge duel / board
    var cr = $('#challengeResult');
    var boardEl = $('#board');
    if (res.challenge && res.challenge.players.length <= 1) {
      var c = res.challenge.players[0];
      var diffC = sc.total - c.s;
      var verdict = diffC > 0 ? 'WIN' : diffC < 0 ? 'LOSE' : 'TIE';
      var head = diffC > 0 ? t('result.challengeWin', { a: sc.total, b: c.s })
        : diffC < 0 ? t('result.challengeLose', { a: sc.total, b: c.s })
          : t('result.challengeTie', { a: sc.total, b: c.s });
      cr.hidden = false;
      cr.className = 'challenge-result ' + (diffC > 0 ? 'win' : diffC < 0 ? 'lose' : 'tie');
      cr.innerHTML =
        '<div class="cr-head"><span class="cr-badge">' + t('result.challengeBadge', { v: verdict }) + '</span><span class="cr-sub">' + t('result.challengeSub') + '</span></div>' +
        '<p class="cr-title">' + head + '</p>' +
        '<div class="cr-bars">' +
        '<div class="cr-row"><span>' + t('result.challengeMe') + '</span><i><b style="width:' + sc.total + '%"></b></i><em>' + sc.total + '</em></div>' +
        '<div class="cr-row them"><span>' + c.n + '</span><i><b style="width:' + c.s + '%"></b></i><em>' + c.s + '</em></div>' +
        '</div>' +
        '<p class="cr-note">' + t('result.challengeNote') + '</p>';
    } else {
      cr.hidden = true;
    }
    renderBoard();

    if (res.priorToday.length) {
      var first = res.priorToday[0];
      $('#resBadge').textContent = t('result.badgeRe');
      $('#resBadge').title = t('result.recordNoteRe', { s: first.score });
    }

    $('#shareNote').textContent = '';
    retestReadyAt = Date.now() + 30000;
    updateRetestButton();
    setTimeout(function () { initAd('result'); }, 120);

    $('#chart2Empty').hidden = dayReps().length > 1;
    drawChart($('#chart2'), chartDaysResult);
    $('#resultRecordNote').textContent = res.priorToday.length
      ? t('result.recordNoteRe', { s: res.priorToday[0].score })
      : t('result.recordNoteFirst');

    $$('.seg-btn', $('#view-result')).forEach(function (b) {
      b.classList.toggle('is-on', Number(b.getAttribute('data-days')) === chartDaysResult);
    });

    renderStreak();
  }

  function cmpLine(key, mine, theirs, name) {
    var d = mine - theirs;
    var cls = d > 0 ? 'win' : d < 0 ? 'lose' : 'tie';
    var txt = d > 0 ? '+' + d : d < 0 ? name + ' +' + (-d) : '±0';
    return '<span class="' + cls + '"><b>' + t('metric.' + key) + '</b> ' + txt + '</span>';
  }

  function animateNumber(el, from, to, dur) {
    if (!el) return;
    if (reduceMotion) { el.textContent = to; return; }
    var start = performance.now();
    function tick(now) {
      var p = Math.min(1, (now - start) / dur);
      var e = 1 - Math.pow(1 - p, 3);
      el.textContent = Math.round(from + (to - from) * e);
      if (p < 1) requestAnimationFrame(tick);
    }
    requestAnimationFrame(tick);
  }

  function updateRetestButton() {
    var btn = $('#btnRetest');
    if (!btn) return;
    var left = Math.ceil((retestReadyAt - Date.now()) / 1000);
    if (left > 0) {
      btn.disabled = true;
      btn.textContent = t('result.retestWait', { n: left });
      setTimeout(updateRetestButton, 400);
    } else {
      btn.disabled = false;
      btn.textContent = t('result.retest');
    }
  }

  /* ============================================================
     share text
     ============================================================ */
  function shareText() {
    if (!lastResult) return '';
    var g = lastResult.grade, sc = lastResult.sc, rec = lastResult.rec;
    var pct = liveInfo && liveInfo.rec === rec ? liveInfo.pct : priorTop(rec.score, rec.mode || 'quick');
    var bt = brainType(sc, rec);
    var name = $('#challengeName') ? $('#challengeName').value : '';
    var link = challengeURL(rec, name);
    var extra = (typeof sc.t === 'number' && typeof sc.p === 'number')
      ? t('share.extra', { t: sc.t, p: sc.p }) : '';
    return t('share.text', {
      score: sc.total, grade: t(g.nameKey), icon: g.icon,
      pct: pct < 1 ? 1 : Math.round(pct),
      type: t('type.' + bt.key + '.name'),
      age: brainAge(sc.total),
      r: sc.r, w: sc.w, s: sc.s, extra: extra,
      line: t(g.cardLineKey),
      link: link
    });
  }

  function copyText(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) return navigator.clipboard.writeText(text);
    return new Promise(function (resolve, reject) {
      var ta = document.createElement('textarea');
      ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
      document.body.appendChild(ta); ta.select();
      try { document.execCommand('copy'); resolve(); } catch (e) { reject(e); }
      document.body.removeChild(ta);
    });
  }

  /* ============================================================
     result card (canvas PNG)
     ============================================================ */
  function roundRect(ctx, x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function wrapText(ctx, text, x, y, maxW, lh, maxLines) {
    var SCALE = 1.14;
    var words = String(text).split(' ');
    var lines = [], line = '';
    for (var i = 0; i < words.length; i++) {
      var word = words[i];
      var test = line ? line + ' ' + word : word;
      if (line && ctx.measureText(test).width * SCALE > maxW) {
        lines.push(line);
        line = word;
      } else {
        line = test;
      }
      while (line.length > 1 && ctx.measureText(line).width * SCALE > maxW) {
        var cut = line.length - 1;
        while (cut > 1 && ctx.measureText(line.slice(0, cut)).width * SCALE > maxW) cut--;
        lines.push(line.slice(0, cut));
        line = line.slice(cut);
      }
    }
    if (line) lines.push(line);
    if (lines.length > maxLines) {
      lines = lines.slice(0, maxLines);
      lines[maxLines - 1] = lines[maxLines - 1].replace(/.$/, '…');
    }
    lines.forEach(function (l, idx) { ctx.fillText(l, x, y + idx * lh); });
    return lines.length;
  }

  function drawRadarCanvas(ctx, cx, cy, R, rec, FONT) {
    var axes = radarAxes(rec);
    var n = axes.length;
    var pt = function (i, val) {
      var ang = -Math.PI / 2 + (Math.PI * 2 * i) / n;
      var rr = R * (Math.max(0, Math.min(100, val || 0)) / 100);
      return [cx + Math.cos(ang) * rr, cy + Math.sin(ang) * rr];
    };
    ctx.save();
    [0.5, 1].forEach(function (k) {
      ctx.beginPath();
      for (var i = 0; i < n; i++) {
        var a = -Math.PI / 2 + (Math.PI * 2 * i) / n;
        var x = cx + Math.cos(a) * R * k, y = cy + Math.sin(a) * R * k;
        i ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
      }
      ctx.closePath();
      ctx.strokeStyle = k === 1 ? 'rgba(160,190,225,.28)' : 'rgba(160,190,225,.14)';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    });
    axes.forEach(function (a, i) {
      var p = pt(i, 100);
      ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(p[0], p[1]);
      ctx.strokeStyle = 'rgba(160,190,225,.12)'; ctx.lineWidth = 1; ctx.stroke();
    });
    ctx.beginPath();
    axes.forEach(function (a, i) {
      var p = pt(i, rec[a.key] == null ? 0 : rec[a.key]);
      i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]);
    });
    ctx.closePath();
    var grad = ctx.createLinearGradient(cx - R, cy - R, cx + R, cy + R);
    grad.addColorStop(0, 'rgba(111,231,193,.45)');
    grad.addColorStop(1, 'rgba(89,164,247,.3)');
    ctx.fillStyle = grad;
    ctx.fill();
    ctx.strokeStyle = '#6fe7c1'; ctx.lineWidth = 3; ctx.stroke();
    axes.forEach(function (a, i) {
      var v = rec[a.key];
      var p = pt(i, v == null ? 0 : v);
      ctx.beginPath(); ctx.arc(p[0], p[1], 4.5, 0, Math.PI * 2);
      ctx.fillStyle = '#6fe7c1'; ctx.fill();
      var ang = -Math.PI / 2 + (Math.PI * 2 * i) / n;
      var lx = cx + Math.cos(ang) * (R + 32), ly = cy + Math.sin(ang) * (R + 30);
      ctx.textAlign = 'center';
      ctx.fillStyle = 'rgba(234,241,249,.66)';
      ctx.font = '700 21px ' + FONT;
      ctx.fillText(a.label, lx, ly);
      ctx.fillStyle = '#dff9f0';
      ctx.font = '800 22px ' + FONT;
      ctx.fillText(v == null ? '–' : String(v), lx, ly + 24);
    });
    ctx.textAlign = 'left';
    ctx.restore();
  }

  function cardMetrics(rec) {
    var out = [];
    out.push({ label: t('metric.r'), v: rec.r, raw: rec.rt + 'ms' });
    out.push({ label: t('metric.w'), v: rec.w, raw: rec.d4 + '/4 · ' + rec.d5 + '/5' });
    out.push({ label: t('metric.s'), v: rec.s, raw: rec.correct + '/' + rec.total });
    if (typeof rec.t === 'number') out.push({ label: t('metric.t'), v: rec.t, raw: '±' + (rec.tdev != null ? rec.tdev.toFixed(1) : '0') + '%' });
    if (typeof rec.p === 'number') out.push({ label: t('metric.p'), v: rec.p, raw: rec.c4 + '/4 · ' + rec.c5 + '/5' });
    if (typeof rec.go === 'number') out.push({ label: t('metric.go'), v: rec.go, raw: 'Go/No-Go' });
    if (typeof rec.nb === 'number') out.push({ label: t('metric.nb'), v: rec.nb, raw: '2-back' });
    return out;
  }

  function drawMascotCanvas(ctx, cx, cy, r, key, accent) {
    ctx.save();
    var grd = ctx.createRadialGradient(cx - r * 0.35, cy - r * 0.42, r * 0.1, cx, cy, r * 1.15);
    grd.addColorStop(0, 'rgba(255,255,255,.6)');
    grd.addColorStop(.55, accent);
    grd.addColorStop(1, accent);
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fillStyle = grd;
    ctx.fill();

    ctx.strokeStyle = '#04211b';
    ctx.fillStyle = '#04211b';
    ctx.lineWidth = Math.max(3, r * 0.1);
    ctx.lineCap = 'round';
    if (key === 'full') {
      ctx.beginPath(); ctx.arc(cx - r * 0.34, cy - r * 0.1, r * 0.2, Math.PI * 1.08, Math.PI * 1.92); ctx.stroke();
      ctx.beginPath(); ctx.arc(cx + r * 0.34, cy - r * 0.1, r * 0.2, Math.PI * 1.08, Math.PI * 1.92); ctx.stroke();
    } else if (key === 'normal' || key === 'drain') {
      ctx.beginPath();
      ctx.moveTo(cx - r * 0.5, cy - r * 0.08); ctx.lineTo(cx - r * 0.16, cy - r * 0.08);
      ctx.moveTo(cx + r * 0.16, cy - r * 0.08); ctx.lineTo(cx + r * 0.5, cy - r * 0.08);
      ctx.stroke();
    } else {
      ctx.beginPath(); ctx.arc(cx - r * 0.34, cy - r * 0.1, r * 0.12, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(cx + r * 0.34, cy - r * 0.1, r * 0.12, 0, Math.PI * 2); ctx.fill();
    }

    ctx.beginPath();
    if (key === 'full' || key === 'clear') {
      ctx.arc(cx, cy + r * 0.12, r * 0.3, 0.16 * Math.PI, 0.84 * Math.PI);
      ctx.stroke();
    } else if (key === 'normal') {
      ctx.moveTo(cx - r * 0.24, cy + r * 0.24); ctx.lineTo(cx + r * 0.24, cy + r * 0.24);
      ctx.stroke();
    } else {
      ctx.arc(cx, cy + r * 0.32, r * 0.12, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawCard(kind) {
    if (!lastResult) return null;
    var rec = lastResult.rec, sc = lastResult.sc, g = lastResult.grade;
    var story = kind === 'story';
    var W = 1080, H = story ? 1920 : 1350;
    var c = document.createElement('canvas');
    c.width = W; c.height = H;
    var ctx = c.getContext('2d');
    var FONT = '"Pretendard","Apple SD Gothic Neo","Malgun Gothic","Noto Sans KR","Hiragino Sans","Yu Gothic",sans-serif';

    var bg = ctx.createLinearGradient(0, 0, W, H);
    bg.addColorStop(0, '#0a1526');
    bg.addColorStop(.5, '#0c1c31');
    bg.addColorStop(1, '#081120');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    var glow = ctx.createRadialGradient(820, 120, 0, 820, 120, 620);
    glow.addColorStop(0, 'rgba(111,231,193,.22)');
    glow.addColorStop(1, 'rgba(111,231,193,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, W, H);

    var glow2 = ctx.createRadialGradient(180, story ? 1300 : 900, 0, 180, story ? 1300 : 900, 560);
    glow2.addColorStop(0, 'rgba(89,164,247,.18)');
    glow2.addColorStop(1, 'rgba(89,164,247,0)');
    ctx.fillStyle = glow2;
    ctx.fillRect(0, 0, W, H);

    var bt = brainType(sc, rec);
    var pct = liveInfo && liveInfo.rec === rec ? liveInfo.pct : priorTop(rec.score, rec.mode || 'quick');
    var tier = tierOf(pct);
    var pctText = pct < 1 ? 1 : Math.round(pct);

    /* header */
    ctx.textAlign = 'left';
    ctx.fillStyle = g.accent;
    ctx.font = '800 30px ' + FONT;
    ctx.fillText(t('brand.name'), 84, 120);

    ctx.fillStyle = 'rgba(234,241,249,.58)';
    ctx.font = '500 27px ' + FONT;
    ctx.fillText(dateLabel(rec.ts), 84, 168);

    var chipTxt = '#' + challengeNo() + ' · ' + t(MODES[rec.mode || 'quick'].label);
    ctx.font = '700 24px ' + FONT;
    var chipW = ctx.measureText(chipTxt).width + 48;
    ctx.fillStyle = 'rgba(111,231,193,.12)';
    roundRect(ctx, W - 84 - chipW, 100, chipW, 46, 23);
    ctx.fill();
    ctx.strokeStyle = 'rgba(111,231,193,.32)';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#9ff0da';
    ctx.textAlign = 'center';
    ctx.fillText(chipTxt, W - 84 - chipW / 2, 132);
    ctx.textAlign = 'left';

    /* score */
    var scoreY = story ? 540 : 400;
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 ' + (story ? 330 : 250) + 'px ' + FONT;
    ctx.fillText(String(sc.total), 76, scoreY);
    var scoreW = ctx.measureText(String(sc.total)).width;
    ctx.fillStyle = 'rgba(234,241,249,.45)';
    ctx.font = '700 38px ' + FONT;
    ctx.fillText('/ 100', Math.min(76 + scoreW + 28, 640), scoreY - 16);

    /* grade */
    var gradeY = scoreY + (story ? 132 : 106);
    ctx.font = '800 ' + (story ? 88 : 72) + 'px ' + FONT;
    ctx.fillStyle = g.accent;
    ctx.fillText(g.icon + '  ' + t(g.nameKey), 84, gradeY);

    /* tier + top % */
    var tierY = gradeY + (story ? 88 : 68);
    ctx.font = '800 ' + (story ? 44 : 38) + 'px ' + FONT;
    ctx.fillStyle = tier.color;
    var tierTxt = tier.icon + ' ' + t('tier.' + tier.key);
    ctx.fillText(tierTxt, 84, tierY);
    var tierW = ctx.measureText(tierTxt).width;
    ctx.fillStyle = 'rgba(234,241,249,.92)';
    ctx.fillText(t('result.rankPct', { p: pctText }).replace(/<[^>]+>/g, ''), 84 + tierW + 26, tierY);

    /* description */
    ctx.fillStyle = 'rgba(234,241,249,.82)';
    ctx.font = '500 ' + (story ? 34 : 31) + 'px ' + FONT;
    wrapText(ctx, t(g.cardLineKey), 84, tierY + (story ? 74 : 56), story ? 600 : 620, story ? 48 : 44, 2);

    /* radar */
    drawRadarCanvas(ctx, story ? 806 : 812, story ? 400 : 320, story ? 148 : 118, rec, FONT);

    /* gauges */
    var gs = cardMetrics(rec);
    var nMet = gs.length;
    var twoCol = nMet >= 6;
    var gy = story ? 1015 : (twoCol ? 745 : 730);
    var rowH = twoCol ? (story ? 92 : 64) : (story ? 90 : 78);
    var perCol = twoCol ? Math.ceil(nMet / 2) : nMet;
    var colW = twoCol ? 420 : 912;
    var colGap = twoCol ? 72 : 0;
    gs.forEach(function (item, i) {
      var col = twoCol ? Math.floor(i / perCol) : 0;
      var row = twoCol ? i % perCol : i;
      var x = 84 + col * (colW + colGap);
      var y = gy + row * rowH;

      ctx.textAlign = 'left';
      ctx.fillStyle = 'rgba(234,241,249,.72)';
      ctx.font = '600 28px ' + FONT;
      ctx.fillText(item.label, x, y);

      ctx.textAlign = 'right';
      ctx.fillStyle = 'rgba(234,241,249,.95)';
      ctx.font = '800 28px ' + FONT;
      ctx.fillText(String(item.v), x + colW, y);
      ctx.fillStyle = 'rgba(234,241,249,.4)';
      ctx.font = '500 22px ' + FONT;
      ctx.fillText(item.raw, x + colW - 84, y);
      ctx.textAlign = 'left';

      ctx.fillStyle = 'rgba(255,255,255,.09)';
      roundRect(ctx, x, y + 16, colW, 13, 7);
      ctx.fill();
      var bar = ctx.createLinearGradient(x, 0, x + colW, 0);
      bar.addColorStop(0, '#6fe7c1');
      bar.addColorStop(1, '#59a4f7');
      ctx.fillStyle = bar;
      roundRect(ctx, x, y + 16, Math.max(12, colW * item.v / 100), 13, 7);
      ctx.fill();
    });

    /* type card */
    var ty = gy + perCol * rowH + (story ? 24 : 18);
    var tyH = twoCol ? (story ? 116 : 104) : (story ? 116 : 112);
    ctx.fillStyle = 'rgba(89,164,247,.10)';
    roundRect(ctx, 84, ty, 912, tyH, 26);
    ctx.fill();
    ctx.strokeStyle = 'rgba(89,164,247,.28)';
    ctx.lineWidth = 2;
    ctx.stroke();

    drawMascotCanvas(ctx, 156, ty + tyH / 2, Math.min(story ? 52 : 44, tyH * 0.36), g.key, g.accent);
    ctx.textAlign = 'left';
    ctx.font = '700 22px ' + FONT;
    ctx.fillStyle = 'rgba(234,241,249,.5)';
    ctx.fillText(t('result.typeEyebrow'), 232, ty + tyH * 0.38);
    ctx.font = '800 ' + (story ? 42 : 38) + 'px ' + FONT;
    ctx.fillStyle = '#dff9f0';
    ctx.fillText(t('type.' + bt.key + '.name'), 232, ty + tyH * 0.78);

    ctx.textAlign = 'right';
    ctx.font = '700 22px ' + FONT;
    ctx.fillStyle = 'rgba(234,241,249,.5)';
    ctx.fillText(t('age.label'), 968, ty + tyH * 0.38);
    ctx.font = '900 ' + (story ? 58 : 50) + 'px ' + FONT;
    ctx.fillStyle = '#ffffff';
    ctx.fillText(String(brainAge(sc.total)), 968, ty + tyH * 0.9);
    ctx.textAlign = 'left';

    /* plan box */
    var py = ty + tyH + (story ? 18 : 12);
    var pyH = twoCol ? (story ? 124 : 112) : 130;
    ctx.fillStyle = 'rgba(111,231,193,.09)';
    roundRect(ctx, 84, py, 912, pyH, 26);
    ctx.fill();
    ctx.strokeStyle = 'rgba(111,231,193,.25)';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = '#6fe7c1';
    ctx.font = '800 22px ' + FONT;
    ctx.fillText(t('result.planTitle'), 116, py + pyH * 0.28);
    ctx.fillStyle = 'rgba(234,241,249,.92)';
    ctx.font = '600 ' + (story ? 32 : 29) + 'px ' + FONT;
    ctx.fillText(t(g.cardPlan[0]), 116, py + pyH * 0.6);
    ctx.fillStyle = 'rgba(234,241,249,.66)';
    ctx.font = '500 ' + (story ? 29 : 26) + 'px ' + FONT;
    ctx.fillText(t(g.cardPlan[1]), 116, py + pyH * 0.9);

    /* footer */
    ctx.fillStyle = 'rgba(234,241,249,.5)';
    ctx.font = '600 26px ' + FONT;
    ctx.fillText('sw391011-png.github.io/brain', 84, H - 58);
    ctx.textAlign = 'right';
    ctx.font = '500 22px ' + FONT;
    ctx.fillStyle = 'rgba(234,241,249,.38)';
    ctx.fillText(t('card.foot'), 996, H - 58);
    ctx.textAlign = 'left';

    return c;
  }

  function saveCard(kind) {
    var c = drawCard(kind);
    if (!c) return;
    var name = 'brain_' + todayISO() + (kind === 'story' ? '_story' : '') + '.png';
    c.toBlob(function (blob) {
      if (!blob) { toast(t('toast.imgFail')); return; }
      var file = null;
      try { file = new File([blob], name, { type: 'image/png' }); } catch (e) {}
      if (file && navigator.canShare && navigator.canShare({ files: [file] }) && navigator.share) {
        navigator.share({ files: [file], title: t('brand.name'), text: shareText() }).then(function () {
          $('#shareNote').textContent = t('toast.shareOpen');
        }).catch(function () {
          download(blob, name);
        });
      } else {
        download(blob, name);
      }
    }, 'image/png');
  }

  function download(blob, name) {
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url; a.download = name;
    document.body.appendChild(a); a.click();
    setTimeout(function () { URL.revokeObjectURL(url); a.remove(); }, 800);
    $('#shareNote').textContent = t('toast.saved');
  }

  /* ============================================================
     challenge board · next step · pomodoro · backup
     ============================================================ */
  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function renderBoard() {
    var el = $('#board');
    if (!el) return;
    var players = challengePlayers.slice().sort(function (a, b) { return b.s - a.s; });
    var hasMe = players.some(function (p) { return p.me; });
    if (players.length < 2 || !hasMe) { el.hidden = true; el.innerHTML = ''; return; }
    var myRank = 1;
    players.forEach(function (p, i) { if (p.me) myRank = i + 1; });
    el.hidden = false;
    el.innerHTML =
      '<div class="board-head"><b>' + t('board.title') + '</b><span>' + t('board.rank', { r: myRank, n: players.length }) + '</span></div>' +
      '<ol class="board-list">' + players.slice(0, 8).map(function (p, i) {
        return '<li class="' + (p.me ? 'me' : '') + '">' +
          '<span class="br">' + (i + 1) + '</span>' +
          '<span class="bn">' + (p.me ? t('board.me') : esc(p.n)) + '</span>' +
          '<span class="bs">' + p.s + '</span></li>';
      }).join('') + '</ol>' +
      '<button class="btn tiny ghost" id="boardReshare" type="button">' + t('board.reshare') + '</button>';
    var rb = $('#boardReshare');
    if (rb) rb.addEventListener('click', function () {
      copyText(challengeURL(lastResult.rec, '', challengePlayers)).then(function () {
        $('#shareNote').textContent = t('toast.linkCopied');
      }).catch(function () {
        $('#shareNote').textContent = t('toast.copyFail');
      });
    });
  }

  function renderNextStep(score) {
    var grid = $('#nsGrid');
    var recover = $('#nsRecover');
    var pomo = $('#pomo');
    var tone = $('#nsTone');
    if (!grid || !recover || !pomo) return;
    var low = score < 55;
    if (tone) tone.textContent = low ? t('result.recoverTitle') : t('result.highTitle');
    var eyebrow = recover.querySelector('.ns-eyebrow');
    if (eyebrow) eyebrow.textContent = low ? t('result.recoverTitle') : t('result.recoverSoft');
    if (low) {
      grid.insertBefore(recover, pomo);
      recover.classList.add('is-primary');
      pomo.classList.remove('is-primary');
    } else {
      grid.insertBefore(pomo, recover);
      pomo.classList.add('is-primary');
      recover.classList.remove('is-primary');
    }
  }

  var pomo = { left: 1500, mode: 'work', timer: null };
  function renderPomo() {
    var el = $('#pomoTime');
    if (!el) return;
    var m = Math.floor(pomo.left / 60), s = pomo.left % 60;
    el.textContent = pad2(m) + ':' + pad2(s);
    var phase = $('#pomoPhase');
    if (phase) phase.textContent = pomo.mode === 'work' ? t('pomodoro.work') : t('pomodoro.break');
    var start = $('#pomoStart');
    if (start) start.textContent = pomo.timer ? t('pomodoro.pause') : t('pomodoro.start');
  }
  function pomoToggle() {
    if (pomo.timer) {
      clearInterval(pomo.timer);
      pomo.timer = null;
    } else {
      pomo.timer = setInterval(function () {
        pomo.left--;
        if (pomo.left <= 0) {
          clearInterval(pomo.timer);
          pomo.timer = null;
          cue('end');
          toast(t('pomodoro.done'));
          pomo.mode = pomo.mode === 'work' ? 'break' : 'work';
          pomo.left = pomo.mode === 'work' ? 1500 : 300;
        }
        renderPomo();
      }, 1000);
    }
    renderPomo();
  }

  function saveBlob(blob, name) {
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url; a.download = name;
    document.body.appendChild(a); a.click();
    setTimeout(function () { URL.revokeObjectURL(url); a.remove(); }, 800);
  }
  function exportJson() {
    store = loadStore();
    if (!store.runs.length) { toast(t('backup.empty')); return; }
    var data = { app: 'brain', v: 3, exportedAt: new Date().toISOString(), runs: store.runs };
    saveBlob(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }), 'brain_records_' + todayISO() + '.json');
    toast(t('backup.jsonDone'));
  }
  function csvCell(v) {
    var s = v == null ? '' : String(v);
    if (/[",\n]/.test(s)) s = '"' + s.replace(/"/g, '""') + '"';
    return s;
  }
  function exportCsv() {
    store = loadStore();
    if (!store.runs.length) { toast(t('backup.empty')); return; }
    var head = ['ts', 'date', 'mode', 'score', 'grade', 'r', 'w', 's', 't', 'p', 'go', 'nb', 'rt', 'd4', 'd5', 'acc', 'srt', 'correct', 'total', 'tags'];
    var rows = store.runs.map(function (r) {
      return [r.ts, r.date, r.mode || 'quick', r.score, r.grade, r.r, r.w, r.s, r.t, r.p, r.go, r.nb, r.rt, r.d4, r.d5, r.acc, r.srt, r.correct, r.total, (r.tags || []).join('|')].map(csvCell).join(',');
    });
    saveBlob(new Blob(['\uFEFF' + head.join(',') + '\n' + rows.join('\n')], { type: 'text/csv;charset=utf-8' }), 'brain_records_' + todayISO() + '.csv');
    toast(t('backup.csvDone'));
  }
  function importJsonFile(file) {
    if (!file || file.size > 5 * 1024 * 1024) { toast(t('backup.importFail')); return; }
    var fr = new FileReader();
    fr.onerror = function () { toast(t('backup.importFail')); };
    fr.onload = function () {
      try {
        var d = JSON.parse(String(fr.result));
        var imported = window.BrainStore.prepareImport(d);
        if (!imported || !imported.meta.totalRuns) throw new Error('empty');
        var count = imported.meta.totalRuns;
        if (!window.confirm(t('backup.importConfirm', { n: count }))) return;
        if (!window.BrainStore.importHistory(imported)) { toast(t('toast.storageFail')); return; }
        store = loadStore();
        renderHome();
        if (lastResult && !els.result.hidden) renderResult(lastResult);
        toast(t('backup.imported', { n: count }));
      } catch (e) {
        toast(t('backup.importFail'));
      }
    };
    fr.readAsText(file);
  }

  function renderExtras() {
    $$('.extra-chip').forEach(function (b) {
      var on = selectedExtras.indexOf(b.getAttribute('data-extra')) > -1;
      b.classList.toggle('on', on);
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
  }

  /* ============================================================
     events
     ============================================================ */
  $('#btnQuick').addEventListener('click', function () { startTest('quick'); });
  $('#btnFull').addEventListener('click', function () { startTest('full'); });

  els.quit.addEventListener('click', function () {
    if (!running) return;
    abortTest(t('toast.quit'));
  });

  $$('.seg-btn', els.recordPanel).forEach(function (b) {
    b.addEventListener('click', function () {
      chartDaysHome = Number(b.getAttribute('data-days'));
      $$('.seg-btn', els.recordPanel).forEach(function (x) { x.classList.toggle('is-on', x === b); });
      drawChart(els.chart, chartDaysHome);
    });
  });
  $$('.seg-btn', $('#view-result')).forEach(function (b) {
    b.addEventListener('click', function () {
      chartDaysResult = Number(b.getAttribute('data-days'));
      $$('.seg-btn', $('#view-result')).forEach(function (x) { x.classList.toggle('is-on', x === b); });
      drawChart($('#chart2'), chartDaysResult);
    });
  });

  $('#btnSaveCard').addEventListener('click', function () { saveCard('feed'); });
  $('#btnSaveStory').addEventListener('click', function () { saveCard('story'); });

  $('#btnCopy').addEventListener('click', function () {
    copyText(shareText()).then(function () {
      $('#shareNote').textContent = t('toast.copyOk');
    }).catch(function () {
      $('#shareNote').textContent = t('toast.copyFail');
    });
  });

  $('#btnChallenge').addEventListener('click', function () {
    if (!lastResult) return;
    var name = $('#challengeName').value;
    try { localStorage.setItem(NICK_KEY, cleanName(name)); } catch (e) {}
    var url = challengeURL(lastResult.rec, name);
    var note = $('#shareNote');
    if (typeof navigator.share === 'function') {
      navigator.share({ title: t('result.cbTitle'), text: shareText(), url: url })
        .then(function () { note.textContent = t('toast.challengeSent'); })
        .catch(function () {
          copyText(url).then(function () { note.textContent = t('toast.linkCopied'); });
        });
    } else {
      copyText(url).then(function () {
        note.textContent = t('toast.linkCopied');
      }).catch(function () {
        note.textContent = t('toast.copyFail');
      });
    }
  });

  $('#btnRetest').addEventListener('click', function () {
    if (Date.now() < retestReadyAt) return;
    startTest(lastResult ? (lastResult.rec.mode || 'quick') : 'quick');
  });

  var resetBtn = $('#btnReset');
  if (resetBtn) resetBtn.addEventListener('click', function () {
    if (!window.confirm(t('toast.resetAsk'))) return;
    if (!window.BrainStore.clearAll()) { toast(t('toast.storageFail')); return; }
    store = loadStore();
    lastResult = null;
    renderHome();
    toast(t('toast.resetDone'));
  });

  $$('.lang-switch button').forEach(function (b) {
    b.addEventListener('click', function () { setLang(b.getAttribute('data-lang')); });
  });

  $$('.extra-chip').forEach(function (b) {
    b.addEventListener('click', function () {
      var k = b.getAttribute('data-extra');
      var at = selectedExtras.indexOf(k);
      if (at > -1) selectedExtras.splice(at, 1); else selectedExtras.push(k);
      saveExtras();
      renderExtras();
      if (PREFS.sound) cue('tap');
    });
  });

  [['prefCb', 'cb'], ['prefBig', 'big'], ['prefSound', 'sound'], ['prefLeft', 'left']].forEach(function (pair) {
    var el = $('#' + pair[0]);
    if (!el) return;
    el.addEventListener('change', function () {
      PREFS[pair[1]] = el.checked;
      savePrefs();
      applyPrefs();
      if (pair[1] === 'sound' && el.checked) cue('ok');
    });
  });

  var exBtn = $('#btnExportJson');
  if (exBtn) exBtn.addEventListener('click', exportJson);
  var csvBtn = $('#btnCsv');
  if (csvBtn) csvBtn.addEventListener('click', exportCsv);
  var imBtn = $('#btnImportJson');
  var imFile = $('#importFile');
  if (imBtn && imFile) {
    imBtn.addEventListener('click', function () { imFile.click(); });
    imFile.addEventListener('change', function () {
      if (imFile.files && imFile.files[0]) importJsonFile(imFile.files[0]);
      imFile.value = '';
    });
  }

  var pomoBtn = $('#pomoStart');
  if (pomoBtn) pomoBtn.addEventListener('click', pomoToggle);
  var pomoReset = $('#pomoReset');
  if (pomoReset) pomoReset.addEventListener('click', function () {
    if (pomo.timer) { clearInterval(pomo.timer); pomo.timer = null; }
    pomo.mode = 'work';
    pomo.left = 1500;
    renderPomo();
  });
  var pomoBreak = $('#pomoBreak');
  if (pomoBreak) pomoBreak.addEventListener('click', function () {
    if (pomo.timer) { clearInterval(pomo.timer); pomo.timer = null; }
    pomo.mode = 'break';
    pomo.left = 300;
    renderPomo();
  });
  renderPomo();

  var resizeTimer = null;
  window.addEventListener('resize', function () {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(function () {
      if (!els.home.hidden) drawChart(els.chart, chartDaysHome);
      if (!els.result.hidden) drawChart($('#chart2'), chartDaysResult);
    }, 180);
  });

  /* ad — push only a slot that is actually laid out, once */
  var adDone = {};
  function initAd(view) {
    if (adDone[view]) return;
    var slot = document.querySelector('.adsbygoogle[data-ad-view="' + view + '"]');
    if (!slot) return;
    if (!slot.offsetWidth || !slot.offsetHeight) return;
    adDone[view] = true;
    try { (window.adsbygoogle = window.adsbygoogle || []).push({}); } catch (e) {}
    collapseIfEmpty(slot);
  }

  function collapseIfEmpty(ins) {
    var box = ins.closest('.ad-slot');
    if (!box) return;
    var timer = setTimeout(function () {
      if (ins.getAttribute('data-ad-status') !== 'filled') box.classList.add('ad-collapsed');
    }, 3200);
    if (window.MutationObserver) {
      new MutationObserver(function () {
        if (ins.getAttribute('data-ad-status') === 'filled') {
          clearTimeout(timer);
          box.classList.remove('ad-collapsed');
        }
      }).observe(ins, { attributes: true, attributeFilter: ['data-ad-status'] });
    }
  }

  /* ============================================================
     boot
     ============================================================ */
  try {
    var savedNick = localStorage.getItem(NICK_KEY);
    if (savedNick && $('#challengeName')) $('#challengeName').value = savedNick;
  } catch (e) {}

  if(window.BrainUI)window.BrainUI.init({t:t,getPrefs:function(){return PREFS;}});
  applyI18n();
  applyPrefs();
  initFolds();
  renderExtras();
  renderHome();
  renderChallengeBanner();
  initAd('home');

  var qMode = new URLSearchParams(location.search).get('mode');
  if (location.hash === '#retest' || qMode === 'full' || qMode === 'quick') {
    setTimeout(function () { startTest(qMode === 'full' ? 'full' : 'quick'); }, 350);
  }

  /* verification helper: keys this page asks for that the chosen pack lacks */
  window.__brainMissingKeys = function () {
    var pack = DICT[lang] || {};
    var keys = {};
    $$('[data-i18n]').forEach(function (el) { keys[el.getAttribute('data-i18n')] = 1; });
    $$('[data-i18n-html]').forEach(function (el) { keys[el.getAttribute('data-i18n-html')] = 1; });
    keys['hour.0'] = 1; keys['hour.1'] = 1; keys['hour.2'] = 1;
    keys['hour.3'] = 1; keys['hour.4'] = 1; keys['hour.5'] = 1; keys['hour.6'] = 1;
    keys['color.red'] = 1; keys['color.blue'] = 1; keys['color.green'] = 1; keys['color.yellow'] = 1;
    return Object.keys(keys).filter(function (k) { return pack[k] == null; });
  };
  window.__brainDebug = {
    lang: function () { return lang; },
    start: startTest,
    state: function () { return { running: running, view: els.test.hidden ? (els.result.hidden ? 'home' : 'result') : 'test', runs: store.runs.length, result: lastResult && lastResult.rec }; }
  };
})();
