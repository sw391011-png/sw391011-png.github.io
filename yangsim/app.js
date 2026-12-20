/* 양심 고백 테스트 — app.js v1.0.0
   점수와 유형만 다룹니다. 체크한 문항은 어디에도 저장·전송하지 않습니다. */
(function () {
  "use strict";

  /* ── 데이터 ───────────────────────────────────────────── */
  var AREAS = {
    A: { name: "직장·사회생활", icon: "🏢" },
    B: { name: "단톡·인간관계", icon: "💬" },
    C: { name: "소비·가성비", icon: "🛒" },
    D: { name: "디지털 생활", icon: "📱" }
  };

  var QUESTIONS = [
    { a: "A", w: 5, t: "회사 화장실에서 폰 보다가 다리 저린 적 있다" },
    { a: "A", w: 4, t: "상사 발소리에 엑셀 창부터 띄운 적 있다" },
    { a: "A", w: 6, t: "회식에서 \"저 약 먹어서요\" 하고 빠진 적 있다" },
    { a: "A", w: 5, t: "회의 때 남의 아이디어를 내 것처럼 포장해봤다" },
    { a: "A", w: 5, t: "점심 약속 있다고 하고 혼자 카페 간 적 있다" },

    { a: "B", w: 6, t: "카톡 미리보기로만 읽고 안 읽은 척 해봤다" },
    { a: "B", w: 4, t: "받은 선물 가격을 몰래 검색해 본 적 있다" },
    { a: "B", w: 5, t: "안 친한 사람 생일 축하를 복붙해서 보낸 적 있다" },
    { a: "B", w: 4, t: "친구의 장문 카톡을 \"ㅋㅋㅋ 대박\"으로 퉁친 적 있다" },
    { a: "B", w: 6, t: "내 얘기 나왔나 싶어 단톡방을 한참 올려본 적 있다" },

    { a: "C", w: 5, t: "마트 시식 코너를 한 바퀴 돌고 또 먹은 적 있다" },
    { a: "C", w: 4, t: "무료배송 맞추려고 필요 없는 걸 담은 적 있다" },
    { a: "C", w: 5, t: "카페에서 화장실만 쓰고 조용히 나온 적 있다" },
    { a: "C", w: 6, t: "환불 기한 마지막 날까지 실컷 쓰고 반품해봤다" },
    { a: "C", w: 5, t: "새로 산 옷을 두고 \"원래 있던 거야\" 해봤다" },

    { a: "D", w: 6, t: "예전에 만났던 사람 SNS에 새벽에 들어가 본 적 있다" },
    { a: "D", w: 5, t: "부계정으로 남의 스토리를 몰래 본 적 있다" },
    { a: "D", w: 5, t: "OTT 무료체험이 끝나기 전날 해지해봤다" },
    { a: "D", w: 4, t: "남의 옛날 사진에 좋아요 눌렀다가 급취소해봤다" },
    { a: "D", w: 5, t: "카톡 친구들의 바뀐 프사를 하나하나 눌러본 적 있다" }
  ];

  /* 점수 구간 — 균등 무작위(각 50%) 기준 분포를 맞춰 조정 */
  var TYPES = [
    { max: 32, emoji: "🕊", name: "순수 천사", line: "법 없이도 살 사람",
      desc: "이 정도면 세상이 당신을 지켜줄 만해요. 혹시 테스트를 대충 하신 건 아니죠?",
      comment: "이렇게 착해도 괜찮은 거예요? 세상이 당신을 지켜줄 거예요 🕊" },
    { max: 40, emoji: "🌿", name: "소심한 소시민", line: "찔리면 바로 자백형",
      desc: "작은 일탈 하나에도 밤새 이불킥하는 타입. 그래도 귀여운 수준이에요.",
      comment: "살짝 찔렸죠? 괜찮아요, 그 정도는 다들 해요 😌" },
    { max: 48, emoji: "💼", name: "생계형 잔머리꾼", line: "먹고살려다 보니 그만",
      desc: "나쁜 마음은 없어요. 그저 살아남으려고 요령을 조금 익혔을 뿐이에요.",
      comment: "평범한 한국인 인증 완료! 우리 모두 이렇게 살아가요 🙌" },
    { max: 56, emoji: "🦝", name: "눈치 백단 너구리", line: "조용히 다 보고 있음",
      desc: "티는 안 내지만 모든 걸 알고 있어요. 단톡방의 숨은 CCTV예요.",
      comment: "체크하면서 웃음 참았죠? 당신, 생각보다 많이 해봤네요 🤭" },
    { max: 65, emoji: "🦊", name: "생활 전략가", line: "겉은 성실, 속은 계산",
      desc: "앞에서는 모범생, 뒤에서는 효율왕. 들키지 않는 게 진짜 실력이죠.",
      comment: "들킬 듯 안 들키는 그 실력, 솔직히 좀 부러워요 🦊" },
    { max: 100, emoji: "😈", name: "생활 빌런 끝판왕", line: "양심은 잠시 외출 중",
      desc: "이 정도면 생활의 달인이에요. 단, 이 결과는 단톡방에 공유하지 마세요.",
      comment: "당신 덕분에 다들 안심했을 거예요. 나만 그런 게 아니었구나 😈" }
  ];

  var AREA_COPY = {
    A: [
      "회사에서도 양심적으로 사는 희귀종. 상사가 안 봐도 일하는 모범생이에요.",
      "일할 땐 일하고 쉴 땐 몰래 쉬는 정도. 직장인의 정석이에요.",
      "화장실이 제2의 휴게실이죠? 일하는 척 연기력은 이미 배우급이에요."
    ],
    B: [
      "카톡 답장에 늘 진심이 담겨 있어요. 친구들이 당신을 아끼는 이유가 있네요.",
      "읽씹과 답장 사이를 오가는 줄타기 장인. 다들 그렇게 살아요.",
      "미리보기 읽기 마스터. 당신의 \"ㅋㅋ\"에는 다 계획이 있죠."
    ],
    C: [
      "정가에 사고 감사 인사까지 하는 손님. 사장님들이 좋아합니다.",
      "아낄 땐 아끼고 쓸 땐 쓰는 균형파. 시식은 딱 한 번만 더!",
      "가성비 레이더가 24시간 켜져 있어요. 무료체험 해지 알람은 기본이죠."
    ],
    D: [
      "SNS는 내 피드만 보는 청정 유저. 염탐이 뭔지 모르는 사람이에요.",
      "가끔 궁금해서 살짝 들여다보는 정도. 좋아요는 아직 안 누르셨죠?",
      "몰래 보는 재주가 남다르네요. 부계정 하나쯤은 기본이에요."
    ]
  };

  var $ = function (id) { return document.getElementById(id); };
  var state = { page: 0, answers: {}, friend: null, result: null };
  var PER_PAGE = 5;

  /* ── 테마 ─────────────────────────────────────────────── */
  var themeBtn = $("themeBtn");
  function applyTheme(t) {
    document.documentElement.setAttribute("data-theme", t);
    themeBtn.textContent = t === "light" ? "☀️" : "🌙";
    themeBtn.setAttribute("aria-label", t === "light" ? "어두운 화면으로 바꾸기" : "밝은 화면으로 바꾸기");
  }
  (function initTheme() {
    var saved = null;
    try { saved = localStorage.getItem("ys_theme"); } catch (e) {}
    var sys = window.matchMedia && window.matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark";
    applyTheme(saved || sys);
  })();
  themeBtn.addEventListener("click", function () {
    var next = document.documentElement.getAttribute("data-theme") === "light" ? "dark" : "light";
    applyTheme(next);
    try { localStorage.setItem("ys_theme", next); } catch (e) {}
  });

  /* ── 친구 링크(?vs=점수&g=등급) ───────────────────────── */
  (function readFriend() {
    var q = new URLSearchParams(location.search);
    var vs = parseInt(q.get("vs"), 10);
    var g = parseInt(q.get("g"), 10);
    if (!isFinite(vs) || vs < 0 || vs > 100) return;
    var t = typeFor(vs);
    if (!isFinite(g) || g < 1 || g > 6) g = TYPES.indexOf(t) + 1;
    state.friend = { score: vs, type: t, grade: g };
    var banner = $("vsBanner");
    $("vsEmoji").textContent = t.emoji;
    $("vsText").textContent = "친구는 " + vs + "점 · " + t.emoji + " " + t.name + "래요! 뭘 체크했는지는 비밀 🤫";
    banner.hidden = false;
    document.body.classList.add("has-vs");
  })();
  $("vsGo").addEventListener("click", function () {
    var btn = $("startBtn");
    if (btn) btn.focus({ preventScroll: false });
    document.querySelector(".hero").scrollIntoView({ behavior: "smooth", block: "start" });
  });

  /* ── 화면 전환 ────────────────────────────────────────── */
  function show(id) {
    ["screenStart", "screenQuiz", "screenResult"].forEach(function (k) {
      $(k).hidden = (k !== id);
    });
  }

  /* ── 퀴즈 ─────────────────────────────────────────────── */
  var qList = $("qList");

  function renderPage() {
    var start = state.page * PER_PAGE;
    var slice = QUESTIONS.slice(start, start + PER_PAGE);
    var area = AREAS[slice[0].a];
    $("quizArea").textContent = area.icon + " " + area.name;

    qList.innerHTML = "";
    slice.forEach(function (q, i) {
      var idx = start + i;
      var b = document.createElement("button");
      b.type = "button";
      b.className = "q-card";
      b.style.animationDelay = (i * 55) + "ms";
      b.setAttribute("aria-pressed", state.answers[idx] ? "true" : "false");
      b.innerHTML =
        '<span class="q-num">' + (idx + 1) + '</span>' +
        '<span class="q-text"></span>' +
        '<span class="q-check" aria-hidden="true">✓</span>';
      b.querySelector(".q-text").textContent = q.t;
      b.addEventListener("click", function () {
        state.answers[idx] = !state.answers[idx];
        b.setAttribute("aria-pressed", state.answers[idx] ? "true" : "false");
        b.classList.remove("pulse");
        void b.offsetWidth;
        b.classList.add("pulse");
        updateProgress();
      });
      qList.appendChild(b);
    });

    var lastPage = state.page >= QUESTIONS.length / PER_PAGE - 1;
    $("nextBtn").innerHTML = lastPage ? "결과 보기 <span aria-hidden=\"true\">✨</span>" : "다음 5문항 <span aria-hidden=\"true\">→</span>";
    $("prevBtn").hidden = state.page === 0;
    updateProgress();
  }

  function focusFirstCard() {
    var first = qList.querySelector(".q-card");
    if (first) { try { first.focus({ preventScroll: true }); } catch (e) {} }
    window.scrollTo({ top: 0, behavior: "auto" });
  }

  function checkedCount() {
    var n = 0;
    for (var k in state.answers) if (state.answers[k]) n++;
    return n;
  }

  function updateProgress() {
    var n = checkedCount();
    var answeredPages = Math.min((state.page + 1) * PER_PAGE, QUESTIONS.length);
    $("quizDone").textContent = answeredPages;
    var answeredPct = Math.round(answeredPages / QUESTIONS.length * 100);
    if ($("quizPct")) $("quizPct").textContent = answeredPct + "%";
    var fill = $("progressFill");
    fill.style.width = answeredPct + "%";
    var bar = fill.parentElement;
    bar.setAttribute("aria-valuenow", String(answeredPages));
    var nextLabel = state.page >= QUESTIONS.length / PER_PAGE - 1 ? "결과 보기" : "다음 5문항";
    $("nextBtn").setAttribute("aria-label", nextLabel + " (" + n + "개 체크됨)");
  }

  $("startBtn").addEventListener("click", function () {
    state.page = 0;
    state.answers = {};
    show("screenQuiz");
    renderPage();
    window.scrollTo({ top: 0, behavior: "instant" in window ? "instant" : "auto" });
  });

  $("nextBtn").addEventListener("click", function () {
    if (state.page >= QUESTIONS.length / PER_PAGE - 1) {
      finish();
      return;
    }
    state.page++;
    renderPage();
    focusFirstCard();
  });

  $("prevBtn").addEventListener("click", function () {
    if (state.page === 0) return;
    state.page--;
    renderPage();
    focusFirstCard();
  });

  /* ── 채점 ─────────────────────────────────────────────── */
  function typeFor(score) {
    for (var i = 0; i < TYPES.length; i++) if (score <= TYPES[i].max) return TYPES[i];
    return TYPES[TYPES.length - 1];
  }
  function gradeOf(score) { return TYPES.indexOf(typeFor(score)) + 1; }

  function finish() {
    var score = 0;
    var areaPts = { A: 0, B: 0, C: 0, D: 0 };
    var areaMax = { A: 0, B: 0, C: 0, D: 0 };
    QUESTIONS.forEach(function (q, i) {
      areaMax[q.a] += q.w;
      if (state.answers[i]) { score += q.w; areaPts[q.a] += q.w; }
    });
    var type = typeFor(score);
    state.result = { score: score, type: type, grade: gradeOf(score), areaPts: areaPts, areaMax: areaMax };

    show("screenResult");
    window.scrollTo({ top: 0, behavior: "auto" });
    renderResult();
  }

  function renderResult() {
    var r = state.result;
    var t = r.type;

    $("typeEmoji").textContent = t.emoji;
    $("typeName").textContent = t.name;
    $("typeLine").textContent = t.line;
    $("typeDesc").textContent = t.desc;
    $("typeComment").textContent = "\u201C" + t.comment + "\u201D";

    /* 점수 카운트업 + 링 */
    var numEl = $("scoreNum");
    var ring = $("ringFill");
    var C = 2 * Math.PI * 86;
    ring.style.strokeDasharray = C.toFixed(2);
    ring.style.strokeDashoffset = C.toFixed(2);
    requestAnimationFrame(function () { requestAnimationFrame(function () {
      ring.style.strokeDashoffset = (C * (1 - r.score / 100)).toFixed(2);
    }); });

    var started = null;
    var target = r.score;
    function tick(ts) {
      if (!started) started = ts;
      var p = Math.min((ts - started) / 900, 1);
      var eased = 1 - Math.pow(1 - p, 3);
      numEl.textContent = String(Math.round(target * eased));
      if (p < 1) requestAnimationFrame(tick);
      else numEl.textContent = String(target);
    }
    numEl.textContent = "0";
    if (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      numEl.textContent = String(target);
    } else {
      requestAnimationFrame(tick);
    }

    /* 영역 요약 — 개별 체크 항목은 노출하지 않고 합산 단계만 */
    var wrap = $("areaBars");
    wrap.innerHTML = "";
    ["A", "B", "C", "D"].forEach(function (k) {
      var pct = r.areaMax[k] ? r.areaPts[k] / r.areaMax[k] : 0;
      var lvl = pct < 0.34 ? 1 : (pct < 0.67 ? 2 : 3);
      var label = lvl === 1 ? "약함" : (lvl === 2 ? "중간" : "강함");
      var row = document.createElement("div");
      row.className = "area-row";
      row.innerHTML =
        '<div class="area-row-top"><span>' + AREAS[k].icon + " " + AREAS[k].name + '</span><em>' + label + '</em></div>' +
        '<div class="area-bar" aria-hidden="true"><i></i></div>' +
        '<p class="area-desc"></p>';
      row.querySelector(".area-desc").textContent = AREA_COPY[k][lvl - 1];
      var fillEl = row.querySelector(".area-bar i");
      requestAnimationFrame(function () { fillEl.style.width = (lvl === 1 ? 34 : (lvl === 2 ? 67 : 100)) + "%"; });
      wrap.appendChild(row);
    });

    renderCompare();
    drawCard();
  }

  /* ── 친구 비교 ────────────────────────────────────────── */
  function renderCompare() {
    var box = $("vsCompare");
    if (!state.friend) { box.hidden = true; return; }
    var my = state.result.score, fr = state.friend.score;
    var diff = my - fr;
    $("cmpFriend").textContent = fr;
    $("cmpMe").textContent = my;
    $("cmpFriendType").textContent = state.friend.type.emoji + " " + state.friend.type.name;
    $("cmpMeType").textContent = state.result.type.emoji + " " + state.result.type.name;
    $("cmpDiff").textContent = diff === 0 ? "무승부" : (diff > 0 ? "+" + diff : String(diff));

    var line;
    if (diff === 0) line = "영혼의 쌍둥이인가요? 양심 수준까지 똑같네요 🤝";
    else if (Math.abs(diff) <= 5) line = "도토리 키재기! 우리 우정은 이대로 영원합니다 🌱";
    else if (diff > 0 && diff >= 20) line = "우리 사이에 양심의 벽이 있네요 ㅋㅋ 대반전 ⚡";
    else if (diff > 0) line = "제가 조금 더 흑화했네요. 비밀은 보장합니다 🤫";
    else if (diff <= -20) line = "당신이 이 시대의 마지막 양심이군요. 존경합니다 😇";
    else line = "제가 한 수 양심적이었네요. 다음엔 더 솔직해져요 😇";
    $("cmpLine").textContent = line + " (" + Math.abs(diff) + "점 차이)";
    box.hidden = false;
  }

  /* ── 결과 카드(Canvas) ────────────────────────────────── */
  var canvas = $("shareCanvas");
  var ctx = canvas.getContext("2d");
  var W = 1080, H = 1350;

  function roundRect(c, x, y, w, h, r) {
    c.beginPath();
    c.moveTo(x + r, y);
    c.arcTo(x + w, y, x + w, y + h, r);
    c.arcTo(x + w, y + h, x, y + h, r);
    c.arcTo(x, y + h, x, y, r);
    c.arcTo(x, y, x + w, y, r);
    c.closePath();
  }

  function wrapText(c, text, x, y, maxW, lh) {
    var lines = [], line = "";
    var chars = String(text).split("");
    for (var i = 0; i < chars.length; i++) {
      var test = line + chars[i];
      if (c.measureText(test).width > maxW && line) { lines.push(line); line = chars[i]; }
      else line = test;
    }
    if (line) lines.push(line);
    lines.forEach(function (ln, i) { c.fillText(ln, x, y + i * lh); });
    return y + (lines.length - 1) * lh;
  }

  function drawCard() {
    var r = state.result;
    if (!r) return;
    var t = r.type;
    ctx.clearRect(0, 0, W, H);

    var g = ctx.createLinearGradient(0, 0, W, H);
    g.addColorStop(0, "#0a0820");
    g.addColorStop(.55, "#151040");
    g.addColorStop(1, "#0d0a26");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);

    function glow(x, y, rad, color) {
      var rg = ctx.createRadialGradient(x, y, 0, x, y, rad);
      rg.addColorStop(0, color);
      rg.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = rg;
      ctx.beginPath(); ctx.arc(x, y, rad, 0, Math.PI * 2); ctx.fill();
    }
    glow(920, 120, 520, "rgba(123,107,255,.45)");
    glow(120, 1180, 460, "rgba(95,242,194,.30)");
    glow(540, 700, 560, "rgba(255,138,117,.13)");

    ctx.strokeStyle = "rgba(255,255,255,.10)";
    ctx.lineWidth = 2;
    roundRect(ctx, 52, 52, W - 104, H - 104, 46);
    ctx.stroke();

    ctx.textAlign = "center";
    ctx.fillStyle = "#5ff2c2";
    ctx.font = "800 40px 'Pretendard Variable', Pretendard, 'Malgun Gothic', sans-serif";
    ctx.fillText("🤫  양심 고백 테스트", W / 2, 168);

    /* 점수 링 */
    var cx = W / 2, cy = 500, rad = 170;
    ctx.lineCap = "round";
    ctx.strokeStyle = "rgba(255,255,255,.10)";
    ctx.lineWidth = 24;
    ctx.beginPath(); ctx.arc(cx, cy, rad, 0, Math.PI * 2); ctx.stroke();
    var ringGrad = ctx.createLinearGradient(cx - rad, cy - rad, cx + rad, cy + rad);
    ringGrad.addColorStop(0, "#5ff2c2");
    ringGrad.addColorStop(.6, "#8ef7ff");
    ringGrad.addColorStop(1, "#7b6bff");
    ctx.strokeStyle = ringGrad;
    ctx.beginPath();
    ctx.arc(cx, cy, rad, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (r.score / 100));
    ctx.stroke();

    ctx.textBaseline = "middle";
    ctx.fillStyle = "#ffffff";
    ctx.font = "900 190px 'Pretendard Variable', Pretendard, 'Malgun Gothic', sans-serif";
    ctx.fillText(String(r.score), cx, cy - 6);
    ctx.fillStyle = "rgba(233,230,255,.72)";
    ctx.font = "800 30px 'Pretendard Variable', Pretendard, 'Malgun Gothic', sans-serif";
    ctx.fillText("/ 100", cx, cy + 96);
    ctx.fillStyle = "rgba(233,230,255,.55)";
    ctx.font = "800 30px 'Pretendard Variable', Pretendard, 'Malgun Gothic', sans-serif";
    ctx.fillText("내 양심 점수 · 100점 만점", cx, 240);
    ctx.textBaseline = "alphabetic";

    /* 유형 */
    ctx.font = "900 88px 'Pretendard Variable', Pretendard, 'Malgun Gothic', sans-serif";
    ctx.fillStyle = "#ffffff";
    ctx.fillText(t.emoji, W / 2, 782);
    ctx.font = "900 64px 'Pretendard Variable', Pretendard, 'Malgun Gothic', sans-serif";
    ctx.fillText(t.name, W / 2, 862);
    ctx.font = "800 34px 'Pretendard Variable', Pretendard, 'Malgun Gothic', sans-serif";
    ctx.fillStyle = "#5ff2c2";
    ctx.fillText(t.line, W / 2, 914);

    /* 영역 막대 */
    var keys = ["A", "B", "C", "D"];
    var bx = 150, bw = W - 300;
    keys.forEach(function (k, i) {
      var pct = r.areaMax[k] ? r.areaPts[k] / r.areaMax[k] : 0;
      var yy = 986 + i * 46;
      ctx.textAlign = "left";
      ctx.font = "800 27px 'Pretendard Variable', Pretendard, 'Malgun Gothic', sans-serif";
      ctx.fillStyle = "rgba(233,230,255,.78)";
      ctx.fillText(AREAS[k].icon + " " + AREAS[k].name, bx, yy);
      ctx.fillStyle = "rgba(255,255,255,.12)";
      roundRect(ctx, bx + 320, yy - 19, bw - 320, 15, 8); ctx.fill();
      var wg = ctx.createLinearGradient(bx + 320, 0, bx + bw, 0);
      wg.addColorStop(0, "#5ff2c2"); wg.addColorStop(1, "#8ef7ff");
      ctx.fillStyle = wg;
      roundRect(ctx, bx + 320, yy - 19, Math.max(15, (bw - 320) * pct), 15, 8); ctx.fill();
    });

    ctx.textAlign = "center";
    ctx.fillStyle = "rgba(255,255,255,.94)";
    ctx.font = "900 40px 'Pretendard Variable', Pretendard, 'Malgun Gothic', sans-serif";
    ctx.fillText("뭘 체크했는지는 비밀", W / 2, 1206);
    ctx.fillStyle = "rgba(233,230,255,.65)";
    ctx.font = "700 28px 'Pretendard Variable', Pretendard, 'Malgun Gothic', sans-serif";
    ctx.fillText("너는 몇 점?  ·  sw391011-png.github.io/yangsim", W / 2, 1262);
  }

  /* ── 공유 / 저장 ──────────────────────────────────────── */
  function resultUrl() {
    var base = location.origin + location.pathname;
    return base + "?vs=" + state.result.score + "&g=" + state.result.grade;
  }

  function copyText(text, okMsg) {
    function done(ok) {
      $("copyFeedback").textContent = ok ? okMsg : "복사가 안 됐어요. 길게 눌러 직접 복사해 주세요.";
      if (ok) setTimeout(function () { $("copyFeedback").textContent = ""; }, 2600);
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(function () { done(true); }, function () { fallback(); });
    } else fallback();
    function fallback() {
      try {
        var ta = document.createElement("textarea");
        ta.value = text;
        ta.setAttribute("readonly", "");
        ta.style.position = "fixed"; ta.style.top = "-1000px";
        document.body.appendChild(ta);
        ta.select();
        var ok = document.execCommand("copy");
        document.body.removeChild(ta);
        done(ok);
      } catch (e) { done(false); }
    }
  }

  $("copyKakao").addEventListener("click", function () {
    var r = state.result, t = r.type;
    copyText("내 양심 점수 " + r.score + "점 · " + t.emoji + " " + t.name + "\n뭘 체크했는지는 비밀 🤫 너는 몇 점?\n" + resultUrl(), "카톡에 붙여넣을 문구를 복사했어요");
  });
  $("copyThread").addEventListener("click", function () {
    var r = state.result, t = r.type;
    copyText("내 양심 등급은 '" + t.name + "' " + t.emoji + "\n체크한 항목은 무덤까지 비밀 🤫\n너도 해봐 → " + resultUrl() + "\n#양심고백테스트 #양심점수 #심리테스트",
      "스레드용 문구를 복사했어요");
  });
  $("copyLink").addEventListener("click", function () { copyText(resultUrl(), "도전장 링크를 복사했어요"); });

  $("saveCardBtn").addEventListener("click", saveCard);
  $("challengeBtn").addEventListener("click", function () {
    var r = state.result, t = r.type;
    var text = "나 양심 점수 " + r.score + "점 · " + t.emoji + " " + t.name + " 나왔어. 뭘 체크했는지는 비밀 🤫 너는 몇 점?";
    if (navigator.share) {
      navigator.share({ title: "양심 고백 테스트", text: text, url: resultUrl() }).catch(function () {});
    } else {
      copyText(text + "\n" + resultUrl(), "도전장 문구와 링크를 복사했어요. 붙여넣기만 하면 돼요");
    }
  });

  function fileName() {
    var t = state.result.type;
    return "yangsim_" + state.result.score + "_" + t.name.replace(/\s+/g, "") + ".png";
  }

  function cardFeedback(msg, isErr, ms) {
    var el = $("copyFeedback");
    if (!el) return;
    el.textContent = msg;
    el.classList.toggle("is-err", !!isErr);
    clearTimeout(cardFeedback._t);
    cardFeedback._t = setTimeout(function () { el.textContent = ""; el.classList.remove("is-err"); }, ms || 3000);
  }
  function saveCard() {
    try {
      if (!canvas || typeof canvas.toBlob !== "function") { cardFeedback("이 브라우저에서는 카드 저장이 안 돼요. 화면을 캡처해 주세요.", true, 4500); return; }
      canvas.toBlob(function (blob) {
        if (!blob) { cardFeedback("카드 저장에 실패했어요. 화면을 길게 눌러 저장하거나 캡처해 주세요.", true, 4500); return; }
        var file = null;
        try { file = new File([blob], fileName(), { type: "image/png" }); } catch (e) {}
        if (file && navigator.canShare && navigator.canShare({ files: [file] })) {
          navigator.share({ files: [file], title: "양심 고백 테스트", text: "뭘 체크했는지는 비밀 🤫" }).catch(function (err) {
            if (err && err.name === "AbortError") cardFeedback("공유를 취소했어요. 저장하려면 '카드 저장 (PNG)'을 눌러 주세요.", false, 3200);
            else download(blob);
          });
        } else download(blob);
      }, "image/png");
    } catch (e) {
      cardFeedback("카드 저장에 실패했어요. 화면을 길게 눌러 저장하거나 캡처해 주세요.", true, 4500);
    }
  }

  function download(blob) {
    try {
      var url = URL.createObjectURL(blob);
      var a = document.createElement("a");
      a.href = url;
      a.download = fileName();
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(function () { URL.revokeObjectURL(url); }, 4000);
      cardFeedback("카드를 저장했어요 (1080×1350 PNG)", false, 3000);
    } catch (e) {
      cardFeedback("카드 저장에 실패했어요. 화면을 길게 눌러 저장하거나 캡처해 주세요.", true, 4500);
    }
  }

  $("retryBtn").addEventListener("click", function () {
    state.answers = {};
    state.page = 0;
    state.result = null;
    $("vsCompare").hidden = true;
    show("screenStart");
    window.scrollTo({ top: 0, behavior: "auto" });
  });

  /* ── 등장 애니메이션 ──────────────────────────────────── */
  (function reveal() {
    var els = document.querySelectorAll(".reveal");
    if (!("IntersectionObserver" in window)) {
      els.forEach(function (el) { el.classList.add("in"); });
      return;
    }
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting) { en.target.classList.add("in"); io.unobserve(en.target); }
      });
    }, { rootMargin: "0px 0px -8% 0px" });
    els.forEach(function (el) { io.observe(el); });
  })();
})();
