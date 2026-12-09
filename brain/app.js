/* ============================================================
   오늘 내 뇌 상태 — 30초 뇌 피로도·컨디션 테스트
   Vanilla JS · localStorage only · no dependencies
   ============================================================ */
(function () {
  'use strict';

  var KEY = 'brain_state_v1';
  var SCORING_VERSION = 2;
  var ABORT = { aborted: true };
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var clamp = function (v, a, b) { a = a == null ? 0 : a; b = b == null ? 100 : b; return Math.max(a, Math.min(b, v)); };
  var wait = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
  var pad2 = function (n) { return (n < 10 ? '0' : '') + n; };
  var reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------------- config ---------------- */
  var CFG = {
    rt: { practice: 1, trials: 4, maxAttempts: 8, waitMin: 900, waitMax: 2000, window: 1500, gap: 620 },
    wm: { showMs: 1200, answerMs: 10000, items: [4, 5], practice: 3 },
    stroop: { trials: 8, practice: 2, perItemMs: 2000 }
  };

  /* ---------------- grades ---------------- */
  var GRADES = [
    {
      min: 90, key: 'full', name: '풀충전', icon: '🔋', accent: '#6fe7c1',
      summary: '오늘은 머리가 가장 잘 도는 날이에요. 미뤄둔 어려운 일을 지금 꺼내세요.',
      short: '어려운 일을 먼저',
      cardLine: '지금 딥워크·핵심 결정을 넣어도 아깝지 않은 최상 컨디션',
      def: '속도와 정확도가 모두 높은 날',
      plan: [
        { when: '지금~오전', what: '중요한 계약·의사결정 검토', note: '머리가 맑을 때 서명 전 확인까지' },
        { when: '오후', what: '집중 업무 90분 블록 2회', note: '새 아이디어 기획·설계처럼 무거운 일' },
        { when: '저녁', what: '가벼운 정리와 내일 준비', note: '블록 사이 10~15분 걷기' }
      ],
      cardPlan: ['오전 · 중요한 계약·결정 검토', '오후 · 90분 몰입 블록 2회']
    },
    {
      min: 75, key: 'clear', name: '맑음', icon: '☀️', accent: '#59a4f7',
      summary: '컨디션이 좋은 편이에요. 중요한 일은 오전에 끝내두면 하루가 편해집니다.',
      short: '중요한 일은 오전에',
      cardLine: '시야가 트인 날, 기획·숫자 업무 효율이 잘 나오는 상태',
      def: '안정적으로 잘 돌아가는 날',
      plan: [
        { when: '지금~오전', what: '집중이 필요한 핵심 업무 1건', note: '머리 쓰는 일부터, 확인은 한 번 더' },
        { when: '오후', what: '60~75분 블록 2회 · 회의·협의', note: '사람 만나는 일은 오후 중반이 무난' },
        { when: '저녁', what: '메일·정산 정리, 내일 할 일 3개', note: '내일 첫 블록에 무엇을 할지 적어두기' }
      ],
      cardPlan: ['오전 · 핵심 업무 1건 먼저', '오후 · 60~75분 블록 2회']
    },
    {
      min: 55, key: 'normal', name: '보통', icon: '⛅', accent: '#f4c15d',
      summary: '무난하게 굴러가는 날이에요. 한 번에 한 가지씩, 타이머를 켜고 해보세요.',
      short: '한 번에 한 가지씩',
      cardLine: '평타 컨디션, 루틴 업무와 협업에 알맞은 무난한 상태',
      def: '쓸 수는 있지만 에너지를 아껴야 하는 날',
      plan: [
        { when: '지금~오전', what: '되돌릴 수 있는 결정만', note: '서명·송금은 내일 오전 재측정 뒤에' },
        { when: '오후', what: '45분 블록 1~2회 (타이머 사용)', note: '중간에 10분씩 비워두기' },
        { when: '저녁', what: '루틴·정리 위주로 마무리', note: '20분 산책 뒤 다시 재보면 달라요' }
      ],
      cardPlan: ['오전 · 되돌릴 수 있는 결정만', '오후 · 45분 블록 1~2회']
    },
    {
      min: 35, key: 'cloudy', name: '흐림', icon: '☁️', accent: '#f2a35f',
      summary: '머리에 안개가 낀 느낌이에요. 결정은 미루고 가벼운 일부터 정리해 보세요.',
      short: '결정은 미루고 가볍게',
      cardLine: '집중이 조금씩 새는 날, 짧은 단위로 끊어 가기 좋은 상태',
      def: '집중이 흩어지기 쉬운 날',
      plan: [
        { when: '지금~오전', what: '계약·중요 결정은 오늘 보류', note: '급하면 초안만 잡아두고 내일 확정' },
        { when: '오후', what: '단순 정리·파일 정돈·메일 분류', note: '25분 1회만 하고 다시 평가' },
        { when: '저녁', what: '루틴 그대로, 화면 20분 쉬기', note: '잠들기 전 재측정은 피하기' }
      ],
      cardPlan: ['오전 · 계약·결정은 오늘 보류', '오후 · 단순 정리 25분 1회']
    },
    {
      min: 0, key: 'drain', name: '방전', icon: '🪫', accent: '#f2795f',
      summary: '오늘은 쉬는 쪽이 이득이에요. 중요한 서명·송금은 내일로 넘기세요.',
      short: '중요한 일은 내일로',
      cardLine: '뇌 배터리 경고등, 무리한 판단보다 휴식과 전환이 먼저인 상태',
      def: '쉬어야 할 신호가 큰 날',
      plan: [
        { when: '지금~오전', what: '서명·송금·중요 결정은 다음 날로', note: '오늘 결정해야 한다면 한 번 더 확인' },
        { when: '오후', what: '15분 이내 가벼운 일만', note: '나머지는 미루고 눈을 쉬게' },
        { when: '저녁', what: '15~20분 낮잠 또는 눈 감기', note: '오후 3시 이전, 카페인은 오후 2시 이전' }
      ],
      cardPlan: ['오전 · 서명·송금은 다음 날로', '오후 · 15분 이내 가벼운 일만']
    }
  ];

  var WEAK = {
    r: { title: '반응이 평소보다 느린 편이에요', body: '서두르기보다 시작 전 체크리스트로 한 번 더 확인하세요. 운전·설비 조작 전에는 특히요.' },
    w: { title: '방금 들은 것을 붙잡는 힘이 떨어졌어요', body: '지시·회의 내용은 그 자리에서 메모하세요. 두 가지를 동시에 하지 않는 게 좋아요.' },
    s: { title: '집중이 흔들리는 편이에요', body: '알림을 끄고 한 번에 한 가지 일만. 25분 일하고 5분 쉬는 방식이 잘 맞아요.' }
  };

  var STROOP_COLORS = [
    { name: '빨강', hex: '#ff6b4a' },
    { name: '파랑', hex: '#4d9dff' },
    { name: '초록', hex: '#35d69b' },
    { name: '노랑', hex: '#ffc94d' }
  ];

  /* ---------------- dom ---------------- */
  var els = {
    home: $('#view-home'), test: $('#view-test'), result: $('#view-result'),
    stage: $('#stage'), step: $('#testStep'), clock: $('#testClock'),
    progWrap: $('#progWrap'), progFill: $('#progFill'), hint: $('#testHint'),
    quit: $('#btnQuit'), start: $('#btnStart'),
    todayNote: $('#todayNote'), recordPanel: $('#recordPanel'),
    heroScore: $('#heroScore'), heroGrade: $('#heroGrade'), heroFoot: $('#heroFoot'),
    heroR: $('#heroR'), heroW: $('#heroW'), heroS: $('#heroS'),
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

  /* ---------------- storage ---------------- */
  function loadStore() {
    try {
      var raw = localStorage.getItem(KEY);
      if (!raw) return { v: 1, runs: [] };
      var d = JSON.parse(raw);
      if (!d || !Array.isArray(d.runs)) return { v: 1, runs: [] };
      d.runs = d.runs.filter(function (r) { return r && typeof r.score === 'number' && r.ts; }).slice(-400);
      return { v: 1, runs: d.runs };
    } catch (e) { return { v: 1, runs: [] }; }
  }
  function saveStore() {
    try {
      var cutoff = Date.now() - 90 * 86400000;
      store.runs = store.runs.filter(function (r) { return r.ts >= cutoff; }).slice(-400);
      localStorage.setItem(KEY, JSON.stringify({ v: 1, runs: store.runs }));
      return true;
    } catch (e) { return false; }
  }

  function isoOf(d) { return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate()); }
  function todayISO() { return isoOf(new Date()); }
  function sortedRuns() { return store.runs.slice().sort(function (a, b) { return a.ts - b.ts; }); }
  function dayReps() {
    var byDate = {};
    sortedRuns().forEach(function (r) { if (!byDate[r.date]) byDate[r.date] = r; });
    return Object.keys(byDate).sort().map(function (k) { return byDate[k]; });
  }
  function runsOn(date) { return sortedRuns().filter(function (r) { return r.date === date; }); }
  function median(arr) {
    if (!arr.length) return null;
    var a = arr.slice().sort(function (x, y) { return x - y; });
    var m = Math.floor(a.length / 2);
    return a.length % 2 ? a[m] : Math.round((a[m - 1] + a[m]) / 2);
  }
  function gradeOf(score) {
    for (var i = 0; i < GRADES.length; i++) if (score >= GRADES[i].min) return GRADES[i];
    return GRADES[GRADES.length - 1];
  }

  /* ---------------- baselines / streak / badges ---------------- */
  function shiftISO(days) {
    var d = new Date();
    return isoOf(new Date(d.getFullYear(), d.getMonth(), d.getDate() + days));
  }
  function baselines(dateIso, scoreVal) {
    var reps = dayReps().filter(function (r) { return r.date < dateIso; });
    var yesterday = shiftISO(-1);
    var yRep = reps.filter(function (r) { return r.date === yesterday; })[0] || null;
    var recent = reps.slice(-7).map(function (r) { return r.score; });
    var med = recent.length >= 3 ? median(recent) : null;
    var best = reps.length ? Math.max.apply(null, reps.map(function (r) { return r.score; })) : null;
    var out = {
      yesterday: yRep ? yRep.score : null,
      median7: med,
      best: best
    };
    if (scoreVal != null) {
      out.dYesterday = out.yesterday != null ? scoreVal - out.yesterday : null;
      out.dMedian = out.median7 != null ? scoreVal - out.median7 : null;
      out.dBest = out.best != null ? scoreVal - out.best : null;
    }
    return out;
  }

  function streakDays() {
    var reps = dayReps();
    if (!reps.length) return 0;
    var set = {};
    reps.forEach(function (r) { set[r.date] = true; });
    var start = set[todayISO()] ? 0 : (set[shiftISO(-1)] ? -1 : null);
    if (start === null) return 0;
    var n = 0, i = start;
    while (set[shiftISO(i)]) { n++; i--; }
    return n;
  }

  function badges() {
    var reps = dayReps();
    var streak = streakDays();
    var best = reps.length ? Math.max.apply(null, reps.map(function (r) { return r.score; })) : 0;
    var today = reps.filter(function (r) { return r.date === todayISO(); })[0] || null;
    var out = [
      { key: 'first', name: '첫 측정', icon: '🌱', got: reps.length >= 1 },
      { key: 's3', name: '3일 연속', icon: '🔥', got: streak >= 3 },
      { key: 's7', name: '7일 연속', icon: '⚡', got: streak >= 7 },
      { key: 's14', name: '14일 연속', icon: '🏅', got: streak >= 14 },
      { key: 's30', name: '30일 연속', icon: '👑', got: streak >= 30 },
      { key: 'best', name: '개인 최고', icon: '📈', got: !!(today && today.score >= best) }
    ];
    var next = [3, 7, 14, 30].filter(function (n) { return streak < n; })[0];
    return { list: out, streak: streak, next: next || null };
  }

  /* ---------------- challenge link ---------------- */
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
  function challengeURL(rec, name) {
    var payload = {
      v: 2, n: cleanName(name) || '친구', s: rec.score, g: rec.grade,
      r: rec.r, w: rec.w, s3: rec.s, d: rec.date
    };
    return location.origin + location.pathname + '?c=' + b64url(JSON.stringify(payload));
  }
  function readChallenge() {
    var raw = new URLSearchParams(location.search).get('c');
    if (!raw) return null;
    try {
      var d = JSON.parse(unb64url(raw));
      if (!d || typeof d.s !== 'number' || d.s < 0 || d.s > 100) return null;
      return {
        name: cleanName(d.n) || '친구', score: Math.round(d.s),
        grade: gradeOf(Math.round(d.s)), date: String(d.d || '').slice(0, 10),
        r: Number(d.r) || 0, w: Number(d.w) || 0, s: Number(d.s3) || 0
      };
    } catch (e) { return null; }
  }
  var pendingChallenge = readChallenge();

  function renderChallengeBanner() {
    var box = $('#challengeBanner');
    if (!box) return;
    if (!pendingChallenge || pendingChallenge.done) { box.hidden = true; return; }
    box.hidden = false;
    box.innerHTML =
      '<div class="cb-text">' +
      '<p class="cb-eyebrow">도전장이 왔어요</p>' +
      '<p class="cb-title"><b>' + pendingChallenge.name + '</b>님의 오늘 기록은 <b>' + pendingChallenge.score + '점</b> · ' + pendingChallenge.grade.icon + ' ' + pendingChallenge.grade.name + '</p>' +
      '<p class="cb-sub">같은 3가지 과제로 30초만 재면 나란히 비교해 드려요. 점수는 링크에 담긴 재미용 기록입니다.</p>' +
      '</div>' +
      '<button class="btn primary" id="cbStart" type="button">도전 받기 · 30초</button>';
    $('#cbStart').addEventListener('click', function () {
      startTest();
    });
  }

  /* ---------------- helpers ---------------- */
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
  function timeLabel(ts) {
    var d = new Date(ts);
    var h = d.getHours();
    var ap = h < 12 ? '오전' : '오후';
    var hh = h % 12; if (hh === 0) hh = 12;
    return ap + ' ' + hh + ':' + pad2(d.getMinutes());
  }
  function dateLabel() {
    var d = new Date();
    var w = ['일', '월', '화', '수', '목', '금', '토'][d.getDay()];
    return d.getFullYear() + '년 ' + (d.getMonth() + 1) + '월 ' + d.getDate() + '일 (' + w + ') · ' + timeLabel(d.getTime());
  }
  function shuffle(a) {
    for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; }
    return a;
  }

  /* ---------------- home render ---------------- */
  function renderStreak() {
    var box = $('#streakRow');
    if (!box) return;
    var b = badges();
    if (!b.list.some(function (x) { return x.got; })) { box.hidden = true; return; }
    box.hidden = false;
    var nextTxt = b.next ? '다음 배지: ' + b.next + '일 연속까지 ' + (b.next - b.streak) + '일' : '모든 연속 배지를 모았어요';
    if (b.streak === 0) nextTxt = '오늘 한 번 재면 연속 기록이 시작돼요';
    box.innerHTML =
      '<div class="streak-main"><b>' + (b.streak > 0 ? '🔥 ' + b.streak + '일 연속' : '연속 기록') + '</b><span>' + nextTxt + '</span></div>' +
      '<ul class="badge-list">' +
      b.list.map(function (x) {
        return '<li class="' + (x.got ? 'got' : '') + '" title="' + x.name + '"><span>' + x.icon + '</span><small>' + x.name + '</small></li>';
      }).join('') +
      '</ul>';
  }

  function renderHome() {
    var reps = dayReps();
    var today = reps.filter(function (r) { return r.date === todayISO(); })[0];
    var grade = today ? gradeOf(today.score) : null;

    if (today) {
      els.heroScore.textContent = today.score;
      els.heroGrade.textContent = grade.name;
      els.heroR.style.width = today.r + '%';
      els.heroW.style.width = today.w + '%';
      els.heroS.style.width = today.s + '%';
      els.heroFoot.textContent = '오늘 ' + timeLabel(today.ts) + ' 측정';
      els.todayNote.hidden = false;
      els.todayNote.textContent = '오늘 이미 재셨어요 — ' + today.score + '점 · ' + grade.name + '. 밑에서 기록을 볼 수 있어요.';
    } else if (reps.length) {
      var last = reps[reps.length - 1];
      var lg = gradeOf(last.score);
      els.heroScore.textContent = last.score;
      els.heroGrade.textContent = lg.name;
      els.heroR.style.width = last.r + '%';
      els.heroW.style.width = last.w + '%';
      els.heroS.style.width = last.s + '%';
      els.heroFoot.textContent = '마지막 측정 ' + last.date.slice(5).replace('-', '/') + ' · ' + timeLabel(last.ts);
      els.todayNote.hidden = false;
      els.todayNote.textContent = '오늘은 아직 안 쟀어요. 30초면 지난 기록과 비교해 드려요.';
    }

    els.recordPanel.hidden = reps.length === 0;
    if (reps.length) {
      var showRec = today || reps[reps.length - 1];
      els.recTodayLabel.textContent = today ? '오늘 대표 기록' : '마지막 기록 · ' + showRec.date.slice(5).replace('-', '/');
      els.recTodayScore.textContent = showRec.score;
      els.recTodayUnit.hidden = false;
      els.recTodayGrade.textContent = gradeOf(showRec.score).name;
      els.recTodayGrade.style.display = '';

      var bl = baselines(showRec.date, showRec.score);
      var diff = today ? (bl.dYesterday != null ? bl.dYesterday : bl.dMedian) : null;
      if (diff != null) {
        els.recDelta.hidden = false;
        els.recDelta.className = 'record-delta ' + (diff > 2 ? 'up' : diff < -2 ? 'down' : '');
        els.recDelta.textContent = (bl.dYesterday != null ? '어제보다 ' : '최근 7일 중앙값보다 ') + (diff > 0 ? '+' : '') + diff + '점';
      } else {
        els.recDelta.hidden = true;
      }

      renderStreak();

      var all = sortedRuns();
      var lastRun = all[all.length - 1];
      els.recStats.innerHTML =
        '<div><span>기록 일수</span><b>' + reps.length + '일</b></div>' +
        '<div><span>최근 평균</span><b>' + Math.round(reps.slice(-7).reduce(function (s, r) { return s + r.score; }, 0) / Math.min(7, reps.length)) + '점</b></div>' +
        '<div><span>최고 기록</span><b>' + Math.max.apply(null, reps.map(function (r) { return r.score; })) + '점</b></div>' +
        '<div><span>마지막 측정</span><b>' + timeLabel(lastRun.ts) + '</b></div>';

      els.chartEmpty.hidden = reps.length > 1;
      drawChart(els.chart, chartDaysHome);
    }
  }

  /* ---------------- chart ---------------- */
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

    // consecutive segments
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
      out.push('<text x="' + x(i) + '" y="' + (h - 6) + '" text-anchor="middle" font-size="10" fill="' + (it.today ? '#6fe7c1' : '#7d8fa6') + '">' + (it.today ? '오늘' : it.label) + '</text>');
    });

    svg.setAttribute('viewBox', '0 0 ' + w + ' ' + h);
    svg.innerHTML = out.join('');
  }

  /* ---------------- radar ---------------- */
  var RADAR_AXES = [
    { key: 'r', label: '반응' },
    { key: 'w', label: '기억' },
    { key: 's', label: '집중' },
    { key: 'stability', label: '안정' },
    { key: 'accuracy', label: '정확' }
  ];
  function drawRadar(svg, sc) {
    if (!svg || !sc) return;
    var W = 320, H = 268, cx = 160, cy = 130, R = 92;
    var n = RADAR_AXES.length;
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
    RADAR_AXES.forEach(function (a, i) {
      var p = pt(i, 100);
      out.push('<line x1="' + cx + '" y1="' + cy + '" x2="' + p[0].toFixed(1) + '" y2="' + p[1].toFixed(1) + '" stroke="rgba(160,190,225,.12)" stroke-width="1"/>');
    });

    var poly = [], dots = [];
    RADAR_AXES.forEach(function (a, i) {
      var v = sc[a.key];
      if (v == null) v = 0;
      var p = pt(i, v);
      poly.push(p[0].toFixed(1) + ',' + p[1].toFixed(1));
      dots.push('<circle cx="' + p[0].toFixed(1) + '" cy="' + p[1].toFixed(1) + '" r="3.1" fill="#6fe7c1"/>');
    });
    out.push('<polygon points="' + poly.join(' ') + '" fill="url(#rfill)" stroke="#6fe7c1" stroke-width="2" stroke-linejoin="round"/>');
    out.push(dots.join(''));

    RADAR_AXES.forEach(function (a, i) {
      var ang = -Math.PI / 2 + (Math.PI * 2 * i) / n;
      var lx = cx + Math.cos(ang) * (R + 26);
      var ly = cy + Math.sin(ang) * (R + 22);
      var v = sc[a.key];
      out.push('<text x="' + lx.toFixed(1) + '" y="' + ly.toFixed(1) + '" text-anchor="middle" dominant-baseline="middle" font-size="11" font-weight="700" fill="#b8c6d8">' + a.label + '</text>');
      out.push('<text x="' + lx.toFixed(1) + '" y="' + (ly + 14).toFixed(1) + '" text-anchor="middle" dominant-baseline="middle" font-size="10.5" font-weight="800" fill="' + (v == null ? '#7d8fa6' : '#6fe7c1') + '">' + (v == null ? '–' : v) + '</text>');
    });

    svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H);
    svg.innerHTML = out.join('');
  }

  /* ---------------- test flow ---------------- */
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

  function abortTest(msg) {
    testToken++;
    running = false;
    document.removeEventListener('visibilitychange', onGlobalVisibility);
    if (msg) toast(msg);
    showView('home');
    renderHome();
  }

  function onGlobalVisibility() {
    if (document.hidden && running) abortTest('화면을 벗어나 측정을 중단했어요. 처음부터 다시 시작해 주세요.');
  }

  function startTest() {
    if (running) return;
    running = true;
    testToken++;
    var token = testToken;
    document.addEventListener('visibilitychange', onGlobalVisibility);
    showView('test');
    els.hint.textContent = '화면의 안내만 따라 하면 됩니다.';
    runFlow(token).catch(function (e) {
      if (e === ABORT) return;
      console.error(e);
      running = false;
      toast('측정 중 문제가 생겼어요. 다시 시작해 주세요.');
      showView('home');
    });
  }

  function guard(token) {
    if (token !== testToken) throw ABORT;
  }

  async function runFlow(token) {
    var summary = { rt: null, wm: null, st: null };

    setProgress(2, '1 / 3 · 반응속도', '약 30초');
    await stageIntro({
      label: '반응속도', count: '연습 1회 · 측정 ' + CFG.rt.trials + '회', icon: '⚡',
      title: '초록색이 뜨면 바로 탭',
      desc: '화면이 초록색으로 바뀌는 순간을 기다렸다가 최대한 빠르게 누르세요. 초록색 전에 누르면 그 판은 다시 합니다.',
      cta: '준비됐어요, 시작'
    });
    guard(token);

    summary.rt = await runRT(token);
    guard(token);

    setProgress(34, '2 / 3 · 작업기억', '약 20초');
    await stageIntro({
      label: '작업기억', count: '연습 1회 · 측정 2회', icon: '🧩',
      title: '본 숫자를 거꾸로',
      desc: '숫자가 잠깐 보였다가 사라집니다. 기억한 숫자를 반대 순서로 입력하세요. 예: 4 8 2 → 2 8 4',
      cta: '시작'
    });
    guard(token);

    summary.wm = await runWM(token);
    guard(token);

    setProgress(66, '3 / 3 · 집중력', '약 12초');
    await stageIntro({
      label: '집중력', count: '연습 2회 · 측정 8회', icon: '🎯',
      title: '글자 색과 뜻이 같나요?',
      desc: '단어가 적힌 색과 단어의 뜻이 같은지 판단하세요. 문제당 2초, 빠를수록 좋습니다.',
      cta: '시작'
    });
    guard(token);

    summary.st = await runStroop(token);
    guard(token);

    setProgress(97, '결과 정리', '거의 다 왔어요');
    await wait(240);
    guard(token);

    finish(summary);
  }

  /* ---------------- stage 1: reaction ---------------- */
  function renderRT() {
    els.stage.innerHTML =
      '<div class="stage-head"><span class="stage-title">반응속도</span><span class="stage-count" id="rtCount">연습</span></div>' +
      '<p class="stage-lead">초록색이 뜨면 <span style="color:var(--mint)">바로 탭</span>하세요.</p>' +
      '<div class="stage-main">' +
      '<button class="pad wait" id="pad" type="button">' +
      '<span class="pad-big" id="padBig">기다리세요…</span>' +
      '<span class="pad-small" id="padSmall">초록색이 되면 바로 누르세요</span>' +
      '</button>' +
      '<div class="dots" id="rtDots">' + new Array(CFG.rt.trials + 1).join('<i></i>') + '</div>' +
      '</div>';
    return { pad: $('#pad'), big: $('#padBig'), small: $('#padSmall'), dots: $$('#rtDots i'), count: $('#rtCount') };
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
      ui.big.textContent = '기다리세요…';
      ui.small.textContent = '초록색이 되면 바로 누르세요';
      ui.pad.addEventListener('pointerdown', onDown);
      window.addEventListener('keydown', onKey);
      document.addEventListener('visibilitychange', onVis);

      tWait = setTimeout(function () {
        phase = 'go';
        ui.pad.className = 'pad go';
        ui.big.textContent = '지금!';
        ui.small.textContent = '탭!';
        t0 = performance.now();
        tDead = setTimeout(function () { finish({ ok: false, reason: 'miss' }); }, CFG.rt.window);
      }, CFG.rt.waitMin + Math.random() * (CFG.rt.waitMax - CFG.rt.waitMin));
    });
  }

  async function runRT(token) {
    var ui = renderRT();
    var valid = [];
    var attempts = 0;
    var early = 0, miss = 0;
    var practiceDone = false;

    // practice trial
    ui.count.textContent = '연습';
    var pr = await rtTrial(ui);
    guard(token);
    if (pr.ok) {
      ui.pad.className = 'pad good';
      ui.big.textContent = pr.ms + 'ms';
      ui.small.textContent = '연습 완료 — 이제 3회를 잽니다';
    } else {
      ui.pad.className = 'pad bad';
      ui.big.textContent = pr.reason === 'early' ? '너무 빨라요' : '놓쳤어요';
      ui.small.textContent = '연습이에요. 초록색이 뜨면 바로 누르세요';
    }
    await wait(760);
    guard(token);
    practiceDone = true;

    while (valid.length < CFG.rt.trials && attempts < CFG.rt.maxAttempts) {
      attempts++;
      ui.count.textContent = '측정 ' + (valid.length + 1) + ' / ' + CFG.rt.trials;
      var r = await rtTrial(ui);
      guard(token);

      if (r.ok) {
        valid.push(r.ms);
        ui.dots[valid.length - 1].className = 'on';
        ui.pad.className = 'pad good';
        ui.big.textContent = r.ms + 'ms';
        ui.small.textContent = valid.length >= CFG.rt.trials ? '측정 완료' : '좋아요 — 다음 신호를 기다리세요';
      } else if (r.reason === 'early') {
        early++;
        ui.pad.className = 'pad bad';
        ui.big.textContent = '너무 빨라요';
        ui.small.textContent = '초록색이 뜬 뒤에 누르세요 — 이 판은 다시';
      } else if (r.reason === 'miss') {
        miss++;
        ui.pad.className = 'pad bad';
        ui.big.textContent = '놓쳤어요';
        ui.small.textContent = '1.5초 안에 눌러 주세요 — 이 판은 다시';
      } else {
        // hidden / aborted
        throw ABORT;
      }
      await wait(CFG.rt.gap);
      guard(token);
    }

    var avg = valid.length ? Math.round(medianExact(valid)) : 700;
    return { avg: avg, trials: valid, valid: valid.length, early: early, miss: miss };
  }

  /* ---------------- stage 2: working memory ---------------- */
  function genDigits(n) {
    var s = '';
    for (var i = 0; i < n; i++) s += Math.floor(Math.random() * 10);
    return s;
  }

  function wmItem(len, isPractice, label) {
    return new Promise(function (resolve) {
      var digits = genDigits(len);
      var rev = digits.split('').reverse().join('');
      var typed = [];
      var done = false;
      var tShow, tLimit;
      var ui = {};

      els.stage.innerHTML =
        '<div class="stage-head"><span class="stage-title">작업기억</span><span class="stage-count">' + label + '</span></div>' +
        '<p class="stage-lead">숫자를 <span style="color:var(--mint)">거꾸로</span> 입력하세요.</p>' +
        '<div class="stage-main">' +
        '<div class="wm-timer" id="wmTimer" hidden><i id="wmTimerBar"></i></div>' +
        '<div class="digit-row" id="digitRow"></div>' +
        '<div class="wm-foot"><span id="wmHint">숫자를 기억하세요</span><span id="wmCount">' + len + '자리</span></div>' +
        '<div class="keypad" id="keypad" hidden></div>' +
        '</div>';

      var row = $('#digitRow');
      var keypad = $('#keypad');
      var hint = $('#wmHint');
      var count = $('#wmCount');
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
        $('#wmCount').textContent = typed.length + ' / ' + len;
        var okBtn = $('.key.ok', keypad);
        if (okBtn) okBtn.disabled = typed.length === 0;
      }
      function type(d) {
        if (done) return;
        if (typed.length >= len) return;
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
        // hide digits, show keypad
        paint();
        hint.textContent = '거꾸로 입력하고 확인을 누르세요';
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
        if (k === '⌫') { b.className = 'key del'; b.textContent = '← 지우기'; b.addEventListener('click', del); }
        else if (k === '확인') { b.className = 'key ok'; b.textContent = '확인'; b.disabled = true; b.addEventListener('click', function () { finish(false); }); }
        else { b.className = 'key'; b.textContent = k; b.addEventListener('click', function () { type(k); }); }
        keypad.appendChild(b);
      });
    });
  }

  async function runWM(token) {
    var results = [];
    var plan = [
      { len: CFG.wm.practice, practice: true, label: '연습' },
      { len: 4, practice: false, label: '1 / 2' },
      { len: 5, practice: false, label: '2 / 2' }
    ];

    for (var i = 0; i < plan.length; i++) {
      var p = plan[i];
      var r = await wmItem(p.len, p.practice, p.label);
      guard(token);

      els.stage.innerHTML =
        '<div class="stage-head"><span class="stage-title">작업기억</span><span class="stage-count">' + p.label + '</span></div>' +
        '<div class="stage-intro">' +
        '<div class="big">' + (p.practice ? '✅' : (r.correct === r.len ? '🎯' : '📝')) + '</div>' +
        '<h3>' + (p.practice ? '연습 완료' : r.len + '자리 중 ' + r.correct + '자리 정확') + '</h3>' +
        '<p>정답은 <b style="color:var(--mint)">' + r.rev + '</b> (원래 숫자 ' + r.digits + ')' + (r.timeout ? ' · 시간 초과' : '') + '</p>' +
        '</div>';
      if (!p.practice) results.push({ len: r.len, correct: r.correct });

      await wait(p.practice ? 900 : 1000);
      guard(token);
    }

    var d4 = results[0] ? results[0].correct : 0;
    var d5 = results[1] ? results[1].correct : 0;
    return { d4: d4, d5: d5 };
  }

  /* ---------------- stage 3: stroop ---------------- */
  function makeStroopItems() {
    var items = [];
    for (var i = 0; i < CFG.stroop.trials; i++) {
      var word = STROOP_COLORS[Math.floor(Math.random() * 4)];
      var ink;
      if (i % 2 === 0) ink = word;
      else {
        var others = STROOP_COLORS.filter(function (c) { return c.name !== word.name; });
        ink = others[Math.floor(Math.random() * others.length)];
      }
      items.push({ word: word.name, ink: ink, congruent: word.name === ink.name });
    }
    return shuffle(items);
  }

  function stroopItem(item, label) {
    return new Promise(function (resolve) {
      els.stage.innerHTML =
        '<div class="stage-head"><span class="stage-title">집중력</span><span class="stage-count">' + label + '</span></div>' +
        '<p class="stage-lead">글자의 <span style="color:var(--mint)">색</span>과 <b>단어의 뜻</b>이 같나요?</p>' +
        '<div class="stage-main">' +
        '<div class="stroop-timer" id="stTimer"><i id="stBar"></i></div>' +
        '<div class="stroop-word" id="stWord" style="color:' + item.ink.hex + '">' + item.word + '</div>' +
        '<div class="stroop-choices">' +
        '<button class="choice" data-a="1" type="button">같아요<small>← 키</small></button>' +
        '<button class="choice" data-a="0" type="button">달라요<small>→ 키</small></button>' +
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
        resolve({ correct: ok, timeout: false, rt: rt });
      }
      function onClick(e) {
        var a = Number(e.currentTarget.getAttribute('data-a'));
        finish(a, false);
      }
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
      { word: '빨강', ink: STROOP_COLORS[0], congruent: true },
      { word: '파랑', ink: STROOP_COLORS[2], congruent: false }
    ];
    els.hint.textContent = '연습 2문제는 점수에 들어가지 않아요.';

    for (var i = 0; i < practice.length; i++) {
      var pr = await stroopItem(practice[i], '연습 ' + (i + 1) + ' / 2');
      guard(token);
      await wait(200);
      guard(token);
    }

    var items = makeStroopItems();
    var results = [];
    for (var j = 0; j < items.length; j++) {
      var r = await stroopItem(items[j], (j + 1) + ' / ' + items.length);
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

  /* ---------------- scoring ---------------- */
  function medianExact(arr) {
    if (!arr.length) return null;
    var a = arr.slice().sort(function (x, y) { return x - y; });
    var m = Math.floor(a.length / 2);
    return a.length % 2 ? a[m] : (a[m - 1] + a[m]) / 2;
  }
  function mad(arr, med) {
    if (arr.length < 2) return 0;
    return medianExact(arr.map(function (v) { return Math.abs(v - med); }));
  }

  function computeScore(sum) {
    var trials = (sum.rt && sum.rt.trials) || [];
    var rtAvg = trials.length ? Math.round(medianExact(trials)) : 700;
    var rScore = clamp((620 - rtAvg) / 380 * 100);

    var d4 = sum.wm ? sum.wm.d4 : 0;
    var d5 = sum.wm ? sum.wm.d5 : 0;
    var wScore = clamp(0.4 * (d4 / 4) * 100 + 0.6 * (d5 / 5) * 100);

    var acc = sum.st ? (sum.st.correct / sum.st.total) * 100 : 0;
    var speed = sum.st ? clamp((1700 - sum.st.avgRT) / 1000 * 100) : 0;
    var sScore = clamp(0.7 * acc + 0.3 * speed);

    var total = Math.round(clamp(0.25 * rScore + 0.35 * wScore + 0.4 * sScore));

    // 보조 지표 (종합 점수에는 넣지 않음)
    var cv = trials.length >= 2 && rtAvg > 0 ? mad(trials, medianExact(trials)) / rtAvg : 0;
    var stability = trials.length >= 2 ? Math.round(clamp(100 - cv * 160)) : null;
    var wmAcc = (d4 / 4 + d5 / 5) / 2 * 100;
    var accuracy = sum.st ? Math.round((wmAcc + acc) / 2) : Math.round(wmAcc);

    return {
      total: total,
      r: Math.round(rScore), w: Math.round(wScore), s: Math.round(sScore),
      stability: stability, accuracy: accuracy,
      rtAvg: rtAvg, d4: d4, d5: d5,
      acc: Math.round(acc), stRT: sum.st ? sum.st.avgRT : 0,
      stCorrect: sum.st ? sum.st.correct : 0, stTotal: sum.st ? sum.st.total : 0,
      rtTrials: trials.length
    };
  }

  function deviceKind() {
    var ua = navigator.userAgent || '';
    if (/Android|iPhone|iPod|Mobile|iPad/i.test(ua)) return 'm';
    return 'd';
  }

  function finish(sum) {
    var sc = computeScore(sum);
    var g = gradeOf(sc.total);
    var priorToday = runsOn(todayISO());

    var miss = (sum.rt && sum.rt.miss) || 0;
    var early = (sum.rt && sum.rt.early) || 0;
    var to = (sum.st && sum.st.timedOut) || 0;
    var quality = (sc.rtTrials >= CFG.rt.trials && miss <= 1 && early <= 1 && to === 0) ? 'ok' : 'warn';

    var rec = {
      ts: Date.now(), date: todayISO(), ver: SCORING_VERSION,
      score: sc.total, grade: g.key,
      r: sc.r, w: sc.w, s: sc.s,
      rt: sc.rtAvg, d4: sc.d4, d5: sc.d5,
      acc: sc.acc, srt: sc.stRT, correct: sc.stCorrect, total: sc.stTotal,
      st: sc.stability, ac: sc.accuracy, dev: deviceKind(), q: quality
    };
    store.runs.push(rec);
    var saved = saveStore();
    if (!saved) toast('저장 공간을 쓸 수 없어 기록이 남지 않았어요.');

    lastResult = { rec: rec, sc: sc, grade: g, priorToday: priorToday, saved: saved, quality: quality, challenge: pendingChallenge };
    if (pendingChallenge) {
      pendingChallenge.done = true;
      try { history.replaceState(null, '', location.pathname); } catch (e) {}
    }
    document.removeEventListener('visibilitychange', onGlobalVisibility);
    running = false;
    renderResult(lastResult);
    showView('result');
  }

  function brainType(sc) {
    var items = [
      { k: 'r', v: sc.r, icon: '⚡', name: '순발력형', desc: '반응이 가장 살아 있는 날' },
      { k: 'w', v: sc.w, icon: '🧩', name: '암기형', desc: '방금 본 것을 붙잡는 힘이 좋은 날' },
      { k: 's', v: sc.s, icon: '🎯', name: '몰입형', desc: '한 가지에 집중하는 힘이 좋은 날' }
    ];
    var max = Math.max(sc.r, sc.w, sc.s);
    var min = Math.min(sc.r, sc.w, sc.s);
    var top = items.filter(function (i) { return i.v === max; });
    if (top.length > 1 || max - min < 6) {
      return { icon: '⚖️', name: '균형형', desc: '세 지표가 고르게 받쳐주는 날' };
    }
    return top[0];
  }

  /* ---------------- result ---------------- */
  function renderResult(res) {
    var rec = res.rec, sc = res.sc, g = res.grade;

    $('#resDate').textContent = dateLabel();
    $('#resBadge').textContent = res.priorToday.length ? '재측정 완료' : '측정 완료';
    $('#resIcon').textContent = g.icon;
    $('#resGrade').textContent = g.name;
    $('#resSummary').textContent = g.summary;
    var bt = brainType(sc);
    if (sc.total >= 55) {
      $('#resType').innerHTML = g.def + ' · <b>오늘 뇌 유형 ' + bt.icon + ' ' + bt.name + '</b>';
    } else {
      $('#resType').textContent = g.def + ' · 물 한 잔, 짧은 휴식부터';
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

    // 3중 기준선 비교 (어제 / 최근 7일 중앙값 / 개인 최고)
    var bl = baselines(rec.date, sc.total);
    var chips = [];
    var chip = function (label, val, diff, hint) {
      if (val == null) return '<div class="bl-chip empty"><span>' + label + '</span><b>–</b><small>' + hint + '</small></div>';
      var cls = diff > 2 ? 'up' : diff < -2 ? 'down' : 'flat';
      return '<div class="bl-chip ' + cls + '"><span>' + label + '</span><b>' + (diff > 0 ? '+' : '') + diff + '</b><small>' + val + '점 기준</small></div>';
    };
    chips.push(chip('어제 대비', bl.yesterday, bl.dYesterday, '내일부터 비교'));
    chips.push(chip('7일 중앙값 대비', bl.median7, bl.dMedian, '3일 모이면 비교'));
    chips.push(chip('개인 최고 대비', bl.best, bl.dBest, '첫 기록'));
    if (bl.yesterday == null && bl.median7 == null && bl.best == null) {
      $('#resBaselines').innerHTML = '<p class="bl-first">첫 기록이에요. 내일 같은 시간에 다시 재면 어제·평소 대비 변화가 보입니다.</p>';
    } else {
      $('#resBaselines').innerHTML = chips.join('');
    }

    // 측정 품질
    var qual = $('#resQuality');
    qual.hidden = false;
    qual.className = 'badge-soft quality ' + (res.quality === 'ok' ? 'ok' : 'warn');
    qual.textContent = res.quality === 'ok' ? '측정 품질 정상' : '측정 품질 주의 · 다시 재기 권장';
    qual.title = res.quality === 'ok'
      ? '유효 시행 ' + sc.rtTrials + '회, 화면 이탈 없음'
      : '너무 빠른 탭·놓친 시행·시간 초과가 있었어요. 기록은 남기되 비교는 조심하세요.';

    // 레이더
    drawRadar($('#resRadar'), sc);

    // 도전장 대결 결과
    var cr = $('#challengeResult');
    if (res.challenge) {
      var c = res.challenge;
      var diffC = sc.total - c.score;
      var verdict = diffC > 0 ? '승' : diffC < 0 ? '패' : '무';
      var head = diffC > 0 ? '오늘 판정승! ' + sc.total + '점 vs ' + c.score + '점'
        : diffC < 0 ? '오늘은 ' + c.score + '점한테 판정패 — 카페인 수혈 후 재도전?'
        : sc.total + '점 동점 — 오늘 뇌는 막상막하';
      cr.hidden = false;
      cr.className = 'challenge-result ' + (diffC > 0 ? 'win' : diffC < 0 ? 'lose' : 'tie');
      cr.innerHTML =
        '<div class="cr-head"><span class="cr-badge">1:1 대결 · ' + verdict + '</span><span class="cr-sub">재미용 비교 · 점수는 링크에 담겨 있어요</span></div>' +
        '<p class="cr-title">' + head + '</p>' +
        '<div class="cr-bars">' +
        '<div class="cr-row"><span>나</span><i><b style="width:' + sc.total + '%"></b></i><em>' + sc.total + '</em></div>' +
        '<div class="cr-row them"><span>' + c.name + '</span><i><b style="width:' + c.score + '%"></b></i><em>' + c.score + '</em></div>' +
        '</div>' +
        '<div class="cr-metrics">' +
        cmpLine('반응', sc.r, c.r, c.name) +
        cmpLine('기억', sc.w, c.w, c.name) +
        cmpLine('집중', sc.s, c.s, c.name) +
        '</div>' +
        '<p class="cr-note">이 결과로 도전장을 다시 보내 이어갈 수 있어요. 순위·보상과는 관계없는 재미용 기록입니다.</p>';
    } else {
      cr.hidden = true;
    }

    if (res.priorToday.length) {
      var first = res.priorToday[0];
      $('#resBadge').textContent = '재측정';
      $('#resBadge').title = '오늘 대표 기록은 ' + first.score + '점(' + timeLabel(first.ts) + ')입니다.';
    }

    $('#resFacts').innerHTML =
      '반응 <b>' + sc.rtAvg + 'ms</b> (' + sc.rtTrials + '회 중앙값) · ' +
      '기억 <b>' + sc.d4 + '/4 · ' + sc.d5 + '/5</b> · ' +
      '집중 <b>' + sc.stCorrect + '/' + sc.stTotal + '</b> · ' + (sc.stRT / 1000).toFixed(2) + '초' +
      (sc.stability != null ? ' · 안정 <b>' + sc.stability + '</b>' : '');

    setTimeout(function () {
      $$('.gauge-bar i').forEach(function (b) { b.style.width = b.getAttribute('data-w') + '%'; });
    }, reduceMotion ? 0 : 160);

    $('#planList').innerHTML = g.plan.map(function (p) {
      return '<li><span class="when">' + p.when + '</span><span class="what">' + p.what + '<small>' + p.note + '</small></span></li>';
    }).join('');

    var lowKey = sc.r <= sc.w && sc.r <= sc.s ? 'r' : (sc.w <= sc.s ? 'w' : 's');
    var lowVal = sc[lowKey];
    var weak = $('#resWeak');
    if (lowVal < 80) {
      weak.innerHTML = '<b>' + WEAK[lowKey].title + '</b> — ' + WEAK[lowKey].body;
    } else {
      weak.innerHTML = '<b>세 지표가 고르게 좋아요.</b> 오늘의 리듬을 그대로 유지해 보세요. 그래도 2시간에 한 번은 5분씩 쉬어 주세요.';
    }

    $('#shareNote').textContent = '';
    retestReadyAt = Date.now() + 30000;
    updateRetestButton();
    setTimeout(function () { initAd('result'); }, 120);

    // history
    $('#chart2Empty').hidden = dayReps().length > 1;
    drawChart($('#chart2'), chartDaysResult);
    $('#resultRecordNote').textContent = res.priorToday.length
      ? '오늘 대표 기록은 첫 측정(' + res.priorToday[0].score + '점)으로 남습니다. 재측정은 참고용으로만 저장돼요.'
      : '오늘 첫 기록이 저장됐어요. 내일 같은 시간에 다시 재면 변화가 보입니다.';

    $$('.seg-btn', $('#view-result')).forEach(function (b) {
      b.classList.toggle('is-on', Number(b.getAttribute('data-days')) === chartDaysResult);
    });
  }

  function cmpLine(label, mine, theirs, name) {
    var d = mine - theirs;
    var cls = d > 0 ? 'win' : d < 0 ? 'lose' : 'tie';
    var txt = d > 0 ? '내가 +' + d : d < 0 ? name + ' +' + (-d) : '동점';
    return '<span class="' + cls + '"><b>' + label + '</b> ' + txt + '</span>';
  }

  function animateNumber(el, from, to, dur) {
    if (!el) return;
    if (reduceMotion) { el.textContent = to; return; }
    var start = performance.now();
    function tick(t) {
      var p = Math.min(1, (t - start) / dur);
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
      btn.textContent = '다시 측정 (' + left + '초)';
      setTimeout(updateRetestButton, 400);
    } else {
      btn.disabled = false;
      btn.textContent = '다시 측정';
    }
  }

  /* ---------------- share text & card ---------------- */
  function shareText(withChallenge) {
    if (!lastResult) return '';
    var g = lastResult.grade, sc = lastResult.sc;
    var bl = baselines(lastResult.rec.date, sc.total);
    var deltaTxt = bl.dMedian != null ? ' (7일 중앙값 ' + (bl.dMedian > 0 ? '+' : '') + bl.dMedian + ')' : '';
    var name = $('#challengeName') ? $('#challengeName').value : '';
    var link = withChallenge ? challengeURL(lastResult.rec, name) : 'https://sw391011-png.github.io/brain/';
    return '오늘 내 뇌 상태 ' + sc.total + '점 · ' + g.name + ' ' + g.icon + deltaTxt + '\n' +
      '반응 ' + sc.r + ' · 기억 ' + sc.w + ' · 집중 ' + sc.s + '\n' +
      '오늘은 “' + g.cardLine + '”\n' +
      '30초면 나도 나옴 → ' + link + '\n' +
      '(재미로 보는 자가 체크 · 의학적 진단 아님)';
  }

  function copyText(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(text);
    }
    return new Promise(function (resolve, reject) {
      var ta = document.createElement('textarea');
      ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
      document.body.appendChild(ta); ta.select();
      try { document.execCommand('copy'); resolve(); } catch (e) { reject(e); }
      document.body.removeChild(ta);
    });
  }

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

  function drawCard() {
    if (!lastResult) return null;
    var sc = lastResult.sc, g = lastResult.grade;
    var W = 1080, H = 1350;
    var c = document.createElement('canvas');
    c.width = W; c.height = H;
    var ctx = c.getContext('2d');
    var FONT = '"Pretendard","Apple SD Gothic Neo","Malgun Gothic","Noto Sans KR",sans-serif';

    // background
    var bg = ctx.createLinearGradient(0, 0, W, H);
    bg.addColorStop(0, '#0a1526');
    bg.addColorStop(.5, '#0c1c31');
    bg.addColorStop(1, '#081120');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    // glows
    var glow = ctx.createRadialGradient(820, 120, 0, 820, 120, 620);
    glow.addColorStop(0, 'rgba(111,231,193,.22)');
    glow.addColorStop(1, 'rgba(111,231,193,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, W, H);

    var glow2 = ctx.createRadialGradient(180, 900, 0, 180, 900, 560);
    glow2.addColorStop(0, 'rgba(89,164,247,.18)');
    glow2.addColorStop(1, 'rgba(89,164,247,0)');
    ctx.fillStyle = glow2;
    ctx.fillRect(0, 0, W, H);

    // top label
    ctx.textAlign = 'left';
    ctx.fillStyle = g.accent;
    ctx.font = '800 30px ' + FONT;
    ctx.fillText('TODAY’S BRAIN CHECK', 84, 122);

    ctx.fillStyle = 'rgba(234,241,249,.6)';
    ctx.font = '500 30px ' + FONT;
    ctx.fillText(dateLabel(), 84, 174);

    // 5지표 레이더 (점수 오른쪽 빈 공간)
    drawRadarCanvas(ctx, 820, 424, 102, sc, FONT);

    // score
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 280px ' + FONT;
    ctx.textAlign = 'left';
    ctx.fillText(String(sc.total), 76, 500);

    var scoreW = ctx.measureText(String(sc.total)).width;
    ctx.fillStyle = 'rgba(234,241,249,.45)';
    ctx.font = '700 38px ' + FONT;
    ctx.fillText('/ 100', Math.min(76 + scoreW + 26, 880), 480);

    // grade
    ctx.font = '800 78px ' + FONT;
    ctx.fillStyle = g.accent;
    ctx.fillText(g.icon + '  ' + g.name, 84, 630);

    // summary
    ctx.fillStyle = 'rgba(234,241,249,.86)';
    ctx.font = '500 31px ' + FONT;
    wrapText(ctx, g.cardLine, 84, 714, 640, 44, 2);

    // 평소 대비
    var bl = lastResult ? baselines(lastResult.rec.date, sc.total) : null;
    if (bl && bl.dMedian != null) {
      ctx.fillStyle = bl.dMedian >= 0 ? '#6fe7c1' : '#f2795f';
      ctx.font = '800 27px ' + FONT;
      ctx.fillText('7일 중앙값보다 ' + (bl.dMedian > 0 ? '+' : '') + bl.dMedian + '점', 84, 792);
    }

    // gauges
    var gx = 84, gw = 596, gy = 848;
    var gs = [
      { name: '반응속도', v: sc.r, raw: sc.rtAvg + 'ms' },
      { name: '작업기억', v: sc.w, raw: sc.d4 + '/4 · ' + sc.d5 + '/5' },
      { name: '집중력', v: sc.s, raw: sc.stCorrect + '/' + sc.stTotal }
    ];
    gs.forEach(function (item, i) {
      var y = gy + i * 84;
      ctx.textAlign = 'left';
      ctx.fillStyle = 'rgba(234,241,249,.72)';
      ctx.font = '600 28px ' + FONT;
      ctx.fillText(item.name, gx, y);

      ctx.textAlign = 'right';
      ctx.fillStyle = 'rgba(234,241,249,.95)';
      ctx.font = '800 28px ' + FONT;
      ctx.fillText(item.v + '점', gx + gw, y);

      ctx.fillStyle = 'rgba(234,241,249,.4)';
      ctx.font = '500 23px ' + FONT;
      ctx.fillText(item.raw, gx + gw - 118, y);
      ctx.textAlign = 'left';

      ctx.fillStyle = 'rgba(255,255,255,.09)';
      roundRect(ctx, gx, y + 18, gw, 14, 7);
      ctx.fill();

      var bar = ctx.createLinearGradient(gx, 0, gx + gw, 0);
      bar.addColorStop(0, '#6fe7c1');
      bar.addColorStop(1, '#59a4f7');
      ctx.fillStyle = bar;
      roundRect(ctx, gx, y + 18, Math.max(14, gw * item.v / 100), 14, 7);
      ctx.fill();
    });

    // plan box
    var py = 1082;
    ctx.fillStyle = 'rgba(111,231,193,.09)';
    roundRect(ctx, 84, py, 912, 176, 28);
    ctx.fill();
    ctx.strokeStyle = 'rgba(111,231,193,.25)';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = '#6fe7c1';
    ctx.font = '800 24px ' + FONT;
    ctx.fillText('오늘 이렇게 쓰세요', 116, py + 46);

    ctx.fillStyle = 'rgba(234,241,249,.92)';
    ctx.font = '600 32px ' + FONT;
    ctx.fillText(g.cardPlan[0], 116, py + 98);
    ctx.fillStyle = 'rgba(234,241,249,.66)';
    ctx.font = '500 28px ' + FONT;
    ctx.fillText(g.cardPlan[1], 116, py + 142);

    // footer
    ctx.fillStyle = 'rgba(234,241,249,.5)';
    ctx.font = '600 26px ' + FONT;
    ctx.fillText('sw391011-png.github.io/brain', 84, 1290);
    ctx.textAlign = 'right';
    ctx.font = '500 22px ' + FONT;
    ctx.fillStyle = 'rgba(234,241,249,.38)';
    ctx.fillText('참고용 · 의학적 진단 아님', 996, 1290);
    ctx.textAlign = 'left';

    return c;
  }

  function drawRadarCanvas(ctx, cx, cy, R, sc, FONT) {
    var axes = RADAR_AXES;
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
      var p = pt(i, sc[a.key] == null ? 0 : sc[a.key]);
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
      var v = sc[a.key];
      var p = pt(i, v == null ? 0 : v);
      ctx.beginPath(); ctx.arc(p[0], p[1], 4.5, 0, Math.PI * 2);
      ctx.fillStyle = '#6fe7c1'; ctx.fill();
      var ang = -Math.PI / 2 + (Math.PI * 2 * i) / n;
      var lx = cx + Math.cos(ang) * (R + 30), ly = cy + Math.sin(ang) * (R + 28);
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

  function wrapText(ctx, text, x, y, maxW, lh, maxLines) {
    // canvas measureText can under-report Korean glyph widths, so keep a margin
    var SCALE = 1.14;
    var words = text.split(' ');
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

  function saveCard() {
    var c = drawCard();
    if (!c) return;
    var name = '뇌상태_' + todayISO() + '.png';
    c.toBlob(function (blob) {
      if (!blob) { toast('이미지를 만들지 못했어요.'); return; }
      var file = null;
      try { file = new File([blob], name, { type: 'image/png' }); } catch (e) {}
      if (file && navigator.canShare && navigator.canShare({ files: [file] }) && navigator.share) {
        navigator.share({ files: [file], title: '오늘 내 뇌 상태', text: shareText() }).then(function () {
          $('#shareNote').textContent = '공유 창을 열었어요.';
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
    $('#shareNote').textContent = '결과 카드를 저장했어요. 카톡·인스타에 올려보세요.';
  }

  /* ---------------- events ---------------- */
  els.start.addEventListener('click', startTest);

  els.quit.addEventListener('click', function () {
    if (!running) return;
    abortTest('측정을 그만뒀어요. 언제든 다시 시작할 수 있습니다.');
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

  $('#btnSaveCard').addEventListener('click', saveCard);

  $('#btnCopy').addEventListener('click', function () {
    copyText(shareText()).then(function () {
      $('#shareNote').textContent = '공유 문구를 복사했어요. 카톡에 붙여넣어 보세요.';
    }).catch(function () {
      $('#shareNote').textContent = '복사가 막혀 있어요. 카드 이미지를 저장해 주세요.';
    });
  });

  $('#btnChallenge').addEventListener('click', function () {
    if (!lastResult) return;
    var name = $('#challengeName').value;
    try { localStorage.setItem('brain_nick', cleanName(name)); } catch (e) {}
    var url = challengeURL(lastResult.rec, name);
    var note = $('#shareNote');
    if (typeof navigator.share === 'function') {
      navigator.share({ title: '오늘 내 뇌 상태 도전장', text: '오늘 내 뇌 ' + lastResult.sc.total + '점. 30초로 이겨볼래?', url: url })
        .then(function () { note.textContent = '도전장을 보냈어요.'; })
        .catch(function () {
          copyText(url).then(function () { note.textContent = '도전장 링크를 복사했어요. 단톡방에 붙여넣어 보세요.'; });
        });
    } else {
      copyText(url).then(function () {
        note.textContent = '도전장 링크를 복사했어요. 단톡방에 붙여넣어 보세요.';
      }).catch(function () {
        note.textContent = '복사가 막혀 있어요. 주소창의 링크를 직접 공유해 주세요.';
      });
    }
  });

  $('#btnRetest').addEventListener('click', function () {
    if (Date.now() < retestReadyAt) return;
    startTest();
  });

  els.recordPanel && $('#btnReset').addEventListener('click', function () {
    if (!window.confirm('이 기기에 저장된 측정 기록을 모두 지울까요? 되돌릴 수 없습니다.')) return;
    store = { v: 1, runs: [] };
    try { localStorage.removeItem(KEY); } catch (e) {}
    renderHome();
    toast('기록을 지웠어요.');
  });

  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && running && !document.hidden) {
      // escape does not quit mid-test to avoid accidental loss; only hint
    }
  });

  var resizeTimer = null;
  window.addEventListener('resize', function () {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(function () {
      if (!els.home.hidden) drawChart(els.chart, chartDaysHome);
      if (!els.result.hidden) drawChart($('#chart2'), chartDaysResult);
    }, 180);
  });

  // ad — push only a slot that is actually laid out, once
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

  /* ---------------- boot ---------------- */
  try {
    var savedNick = localStorage.getItem('brain_nick');
    if (savedNick && $('#challengeName')) $('#challengeName').value = savedNick;
  } catch (e) {}
  renderHome();
  renderChallengeBanner();
  initAd('home');
  if (location.hash === '#retest') startTest();
})();
