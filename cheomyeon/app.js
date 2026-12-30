/* 체면값 계산기 — app.js (2026-12-10)
   3사 AI 합의안 반영:
   · 항목 구간 금액·합산 로직: ChatGPT
   · 항목 라벨·6단계 등급명·결과 해석: Claude (EBS AI이솦)
   · 카드 훅·공유 카피: Gemini
   원칙: '낭비' 프레이밍 없음, 시댁/성별/지역/브랜드/차종 지목 없음, 장례(부의금) 제외,
        소득 대비 비율·재테크 조언 없음, 입력값은 기기 안에서만 계산. */
(function () {
  "use strict";

  var ITEMS = [
    { id: "meet",  emoji: "🍻", name: "회식·모임", hint: "남보다 더 낸 몫, 안 가도 됐던 자리", chips: [0, 12, 30, 60, 120],
      preset: { label: "모임 1회 3만 원 × 연 10회", annual: 30 }, tip: { label: "모임을 절반만 가거나 더치페이로 바꾸면", rate: 0.5 } },
    { id: "event", emoji: "💐", name: "경조사", hint: "마음보다 조금 더 넣은 봉투", chips: [0, 20, 50, 100, 200],
      preset: { label: "경조사 1건 10만 원 × 연 5회", annual: 50 }, tip: { label: "꼭 챙길 경조사만 추리면", rate: 0.4 } },
    { id: "cloth", emoji: "👕", name: "옷·잡화", hint: "만날 사람 떠올리며 산 옷", chips: [0, 24, 60, 120, 240],
      preset: { label: "옷 1벌 15만 원 × 분기 4회", annual: 60 }, tip: { label: "옷은 한 철에 한 번만 몰아 사면", rate: 0.3 } },
    { id: "car",   emoji: "🚗", name: "차", hint: "남 보기 신경 쓰여 올린 차값 차액", chips: [0, 60, 120, 240, 480],
      preset: { label: "차값 차액 연 120만 원 기준", annual: 120 }, tip: { label: "차값 차액을 한 단계 낮추면", rate: 0.2 } },
    { id: "holiday", emoji: "🎁", name: "명절·집안", hint: "빈손이 싫어 챙긴 선물·용돈", chips: [0, 20, 40, 80, 160],
      preset: { label: "명절 선물 20만 원 × 연 2회", annual: 40 }, tip: { label: "명절 선물 예산을 정해 두면", rate: 0.3 } },
    { id: "sns",   emoji: "📸", name: "SNS 외식", hint: "사진 한 장 위해 고른 식당·카페", chips: [0, 18, 36, 72, 144],
      preset: { label: "SNS 외식 월 3만 원 × 12회", annual: 36 }, tip: { label: "SNS 외식 절반을 집밥·동네 식당으로 돌리면", rate: 0.5 } },
    { id: "hobby", emoji: "🎳", name: "취미·동호회", hint: "빼먹기 눈치 보여 나간 자리", chips: [0, 24, 48, 96, 192],
      preset: { label: "동호회 월 2만 원 × 12회", annual: 24 }, tip: { label: "동호회 참석을 절반으로 줄이면", rate: 0.4 } }
  ];
  var CYCLES = [
    { v: 1, label: "연 1회" }, { v: 2, label: "연 2회" }, { v: 4, label: "분기 1회(연 4회)" },
    { v: 12, label: "월 1회(연 12회)" }, { v: 24, label: "월 2회(연 24회)" }, { v: 52, label: "주 1회(연 52회)" }
  ];
  var RATIOS = [0, 30, 50, 90];
  var RATIO_LABEL = { 0: "0%", 30: "30%", 50: "50%", 90: "거의 다" };
  var EX = [30, 50, 24, 60, 40, 18, 24];           /* 합계 246만 원 — 통계 아님, 예시 */
  var STEP = 5;                                    /* ±5만 원 미세 조정 */
  var MAX_ITEM = 1200;                             /* 36^2-1 = 1295까지 부호화 가능 */
  var GRADES = [
    { max: 30,   name: "담백 실속러", line: "내 기준대로 사는 편", emo: "🌾" },
    { max: 80,   name: "센스 챙김러", line: "필요할 땐 마음을 보태요", emo: "🍀" },
    { max: 150,  name: "분위기 메이커", line: "자리를 따뜻하게 만들어요", emo: "🕯️" },
    { max: 300,  name: "든든 큰손", line: "주변이 믿고 기대요", emo: "🤝" },
    { max: 700,  name: "관계 후원자", line: "사람에게 꾸준히 투자 중", emo: "🌳" },
    { max: Infinity, name: "의리 VIP", line: "사람이 곧 자산인 분", emo: "👑" }
  ];

  var amounts = ITEMS.map(function () { return 0; });
  var ratioIdx = 0;
  var cycleInputs = ITEMS.map(function(){ return { frequency: 1, amount: "" }; });
  var friend = null;          /* 친구 링크로 들어온 경우 { amounts, ratioIdx, total } */
  var shareKind = "kakao";

  var $ = function (sel) { return document.querySelector(sel); };
  var $$ = function (sel) { return Array.prototype.slice.call(document.querySelectorAll(sel)); };

  /* ---------- 숫자 ---------- */
  function fmt(v) {            /* v: 원 */
    if (!v) return "0원";
    if (v >= 100000000) { var eok = Math.floor(v / 100000000), remainder = v % 100000000; return eok + "억" + (remainder ? " " + fmt(remainder) : " 원"); }
    if (v >= 10000) return comma(Math.round(v / 1000) / 10) + "만 원";
    return comma(v) + "원";
  }
  function comma(n) {
    var s = String(trim(n));
    return s.replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  }
  function trim(s) { return String(s).replace(/\.0$/, ""); }
  function totalMan() { return amounts.reduce(function (a, b) { return a + b; }, 0); }
  function wonOf(man) { return man * 10000; }
  function gradeOf(man) {
    for (var i = 0; i < GRADES.length; i++) if (man < GRADES[i].max) return GRADES[i];
    return GRADES[GRADES.length - 1];
  }
  function ratioPct() { return RATIOS[ratioIdx]; }

  /* ---------- 부호화 (?v=) ---------- */
  function pad2(n) { var s = n.toString(36).toUpperCase(); while (s.length < 2) s = "0" + s; return s; }
  function encode() {
    return amounts.map(function (m) { return pad2(Math.max(0, Math.min(MAX_ITEM, Math.round(m)))); }).join("") + ratioIdx.toString(36);
  }
  function decode(code) {
    if (typeof code !== "string" || !/^[0-9A-Za-z]{14}[0-3]$/.test(code)) return null;
    var out = [], i, part;
    for (i = 0; i < 7; i++) {
      part = code.substr(i * 2, 2);
      var v = parseInt(part, 36);
      if (isNaN(v) || v < 0 || v > MAX_ITEM) return null;
      out.push(v);
    }
    var r = parseInt(code.charAt(14), 36);
    if (isNaN(r) || r < 0 || r > 3) return null;
    return { amounts: out, ratioIdx: r };
  }
  function shareUrl() {
    return location.origin + location.pathname + "#v=" + encode();
  }

  /* ---------- 입력 UI ---------- */
  function renderItems() {
    var host = $("#itemList");
    host.innerHTML = "";
    ITEMS.forEach(function (it, i) {
      var card = document.createElement("div");
      card.className = "item";
      card.setAttribute("data-i", String(i));

      var head = document.createElement("div");
      head.className = "item-head";
      head.innerHTML =
        '<span class="item-emoji" aria-hidden="true">' + it.emoji + "</span>" +
        '<span class="item-name">' + it.name + "<small>" + it.hint + "</small></span>" +
        '<span class="item-amt' + (amounts[i] ? "" : " is-zero") + '" data-amt="' + i + '">' + (amounts[i] ? amounts[i] + "만" : "0원") + "</span>";
      card.appendChild(head);

      var chips = document.createElement("div");
      chips.className = "chips";
      chips.setAttribute("role", "radiogroup");
      chips.setAttribute("aria-label", it.name + " 연간 금액");
      it.chips.forEach(function (v) {
        var b = document.createElement("button");
        b.type = "button";
        b.className = "chip";
        b.setAttribute("role", "radio");
        b.setAttribute("aria-checked", amounts[i] === v ? "true" : "false");
        b.setAttribute("data-i", String(i));
        b.setAttribute("data-v", String(v));
        b.textContent = v === 0 ? "0원" : v + "만" + (v === it.chips[it.chips.length - 1] ? "+" : "");
        chips.appendChild(b);
      });
      card.appendChild(chips);

      var fine = document.createElement("div");
      fine.className = "item-fine";
      fine.innerHTML =
        '<button type="button" class="fine-btn" data-act="minus" data-i="' + i + '" aria-label="' + it.name + " 5만 원 줄이기\">−</button>" +
        '<button type="button" class="fine-btn" data-act="plus" data-i="' + i + '" aria-label="' + it.name + " 5만 원 늘리기\">+</button>" +
        '<span class="fine-label">5만 원씩 조정</span>';
      card.appendChild(fine);

      /* 계산 예시 + 주기 설정 */
      var preset = document.createElement("button");
      preset.type = "button"; preset.className = "preset-btn"; preset.setAttribute("data-preset", String(i));
      preset.innerHTML = '<span aria-hidden="true">💡</span><span>계산 예시: ' + it.preset.label + ' = <b>' + it.preset.annual + '만 원</b> (눌러서 적용)</span>';
      card.appendChild(preset);

      var cyc = document.createElement("div"); cyc.className = "item-cycle";
      var opts = CYCLES.map(function (c) { return '<option value="' + c.v + '">' + c.label + '</option>'; }).join("");
      cyc.innerHTML = '<label>주기 <select class="cycle-sel" data-i="' + i + '" aria-label="' + it.name + ' 주기">' + opts + '</select></label>' +
        '<label>1회 <input class="cycle-amt" data-i="' + i + '" type="number" min="0" max="1200" step="0.1" inputmode="decimal" value="' + cycleInputs[i].amount + '" placeholder="0" aria-label="' + it.name + ' 1회 금액 (만 원)">만 원</label>' +
        '<button type="button" class="cycle-apply" data-i="' + i + '">연 환산 적용 <b data-cycle-out="' + i + '">0만</b></button>';
      cyc.querySelector('.cycle-sel').value = String(cycleInputs[i].frequency);
      card.appendChild(cyc);

      host.appendChild(card);
    });
    syncItems();
  }

  function syncItems() {
    ITEMS.forEach(function (it, i) {
      var card = document.querySelector('.item[data-i="' + i + '"]');
      if (!card) return;
      card.classList.toggle("is-on", amounts[i] > 0);
      card.querySelectorAll(".chip").forEach(function (b) {
        b.setAttribute("aria-checked", Number(b.getAttribute("data-v")) === amounts[i] ? "true" : "false");
      });
      var amt = card.querySelector('[data-amt="' + i + '"]');
      amt.textContent = amounts[i] ? amounts[i] + "만" : "0원";
      amt.classList.toggle("is-zero", !amounts[i]);
      card.querySelector('[data-act="minus"]').disabled = amounts[i] <= 0;
      card.querySelector('[data-act="plus"]').disabled = amounts[i] >= MAX_ITEM;
      calcCycle(i);
    });
    $("#liveTotal").textContent = fmt(wonOf(totalMan()));
  }

  /* Keep per-event input separate from annual total. Reject out-of-range data rather than silently clipping. */
  function annualize(raw, freq) {
    if (typeof raw !== "string" || raw.trim() === "" || !CYCLES.some(function(c){return c.v === freq;})) return null;
    var one = Number(raw);
    if (!Number.isFinite(one) || one < 0 || one > MAX_ITEM) return null;
    var annual = Math.round(one * freq);
    return annual <= MAX_ITEM ? annual : null;
  }
  function calcCycle(i) {
    var card = document.querySelector('.item[data-i="' + i + '"]');
    if (!card) return null;
    var sel = card.querySelector(".cycle-sel"), inp = card.querySelector(".cycle-amt"), out = card.querySelector('[data-cycle-out="' + i + '"]');
    if (!sel || !inp || !out) return null;
    var freq = Number(sel.value);
    cycleInputs[i] = {frequency: freq, amount: inp.value};
    var annual = annualize(inp.value, freq);
    out.textContent = annual === null ? (inp.value === "" ? "금액 입력" : "0~1,200만 원/년 확인") : annual + "만";
    inp.setAttribute("aria-invalid", inp.value !== "" && annual === null ? "true" : "false");
    card.querySelector(".cycle-apply").disabled = annual === null;
    return annual;
  }

  function renderRatio() {
    $$("#ratioChips .chip").forEach(function (b) {
      b.setAttribute("aria-checked", Number(b.getAttribute("data-r")) === RATIOS[ratioIdx] ? "true" : "false");
    });
  }

  /* ---------- 결과 ---------- */
  function renderResult() {
    var man = totalMan();
    var g = gradeOf(man);
    var saved = Math.round(wonOf(man) * ratioPct() / 100);
    var maxItem = Math.max.apply(null, amounts);

    $("#rcTotal").textContent = fmt(wonOf(man));
    $("#rcMonth").textContent = "월 평균 " + fmt(Math.round(wonOf(man) / 12));
    $("#rcHook").textContent = man > 0 ? "내 체면, 연 " + fmt(wonOf(man)) + "짜리였다" : "아직 아무것도 고르지 않았어요";
    $("#rcBadge").textContent = g.emo + " " + g.name;
    $("#rcGradeLine").textContent = g.line;
    $("#rcSaveNum").textContent = ratioPct() ? fmt(saved) + " (" + RATIO_LABEL[ratioPct()] + ")" : "0원";

    var msg = man > 0
      ? "올해 당신은 " + fmt(wonOf(man)) + "을 사람에게 썼어요. 함께한 자리와 챙긴 마음이 이만큼 쌓였다는 뜻이에요. 많고 적음에 정답은 없어요. 내년에도 내가 편안한 만큼이면 충분해요."
      : "아직 금액을 고르지 않았어요. 생각나는 항목만 눌러도 바로 계산됩니다.";
    if (friend) {
      var diff = man - friend.total;
      if (diff === 0) msg += " 친구(" + fmt(wonOf(friend.total)) + ")와 똑같이 썼어요.";
      else msg += " 친구(" + fmt(wonOf(friend.total)) + ")보다 " + fmt(Math.abs(wonOf(diff))) + (diff > 0 ? " 더 썼어요." : " 덜 썼어요.");
    }
    $("#rcMsg").textContent = msg;

    var bars = $("#rcBars");
    bars.innerHTML = "";
    var rows = ITEMS.map(function (it, i) { return { it: it, v: amounts[i] }; })
      .sort(function (a, b) { return b.v - a.v; });
    rows.forEach(function (r) {
      var pct = maxItem ? Math.round(r.v / maxItem * 100) : 0;
      var row = document.createElement("div");
      row.className = "rbar";
      row.innerHTML =
        '<span class="rbar-name">' + r.it.name + "</span>" +
        '<span class="rbar-track"><span class="rbar-fill" style="width:' + pct + '%"></span></span>' +
        '<span class="rbar-amt">' + (r.v ? r.v + "만" : "0원") + "</span>";
      bars.appendChild(row);
    });

    /* 줄일 수 있는 항목 절약 제안 */
    var tipsBox = $("#rcTips"), tipList = $("#rcTipList"), tipTotal = $("#rcTipsTotal");
    if (tipsBox && tipList) {
      tipList.innerHTML = "";
      var rows2 = ITEMS.map(function (it, i) { return { it: it, v: amounts[i] }; })
        .filter(function (r) { return r.v > 0; })
        .map(function (r) { return { it: r.it, v: r.v, save: Math.round(r.v * r.it.tip.rate) }; })
        .sort(function (a, b) { return b.save - a.save; });
      if (rows2.length) {
        var sumSave = 0;
        rows2.forEach(function (r) {
          sumSave += r.save;
          var li = document.createElement("li");
          li.innerHTML = '<span>' + r.it.emoji + ' ' + r.it.tip.label + " <b>연 " + r.save + "만 원</b> 절약 가정</span>";
          tipList.appendChild(li);
        });
        tipTotal.textContent = "상위 " + Math.min(3, rows2.length) + "개 항목의 가정 절감액 연 " + rows2.slice(0, 3).reduce(function (a, r) { return a + r.save; }, 0) + "만 원 · 전체 가정 합계 연 " + sumSave + "만 원 (실제 절약액 아님).";
        tipsBox.hidden = false;
      } else {
        tipsBox.hidden = true;
      }
    }

    $("#rcMeta").textContent = ITEMS.length + "개 항목 · 연간 기준" + (ratioPct() ? " · 눈치 " + RATIO_LABEL[ratioPct()] : "");
    updateSharePreview();
  }

  function showResult(scroll) {
    renderResult();
    var el = $("#result");
    if (el.hidden) { el.hidden = false; }
    if (scroll) el.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  /* ---------- 공유 문구 ---------- */
  function shareText(kind) {
    var man = totalMan();
    var g = gradeOf(man);
    var url = shareUrl();
    if (kind === "thread") {
      return "남의 눈치 때문에 쓴 돈을 1년 단위로 모아보니까 숫자가 꽤 선명하게 보인다. 모임이나 경조사, 사진 찍으려고 갔던 식당까지 넣어보니 연 " + fmt(wonOf(man)) + "이 나왔다. 6단계 등급으로 나눠주는데, 내 체면 유지비가 생각보다 묵직해서 혼자 웃었다.\n" + url;
    }
    return "이거 한 번만 눌러봐. 나 1년에 체면값 " + fmt(wonOf(man)) + " 나왔는데 너는 몇 등급 나와?\n" + url;
  }
  function updateSharePreview() {
    $("#sharePreview").textContent = shareText(shareKind);
  }

  /* ---------- 토스트 / 복사 ---------- */
  var toastTimer = null;
  function toast(msg) {
    var t = $("#toast");
    t.textContent = msg;
    t.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { t.classList.remove("show"); }, 2400);
  }
  function copyText(text, okMsg) {
    function fallback() {
      var ta = document.createElement("textarea");
      ta.value = text;
      ta.setAttribute("readonly", "");
      ta.style.position = "fixed";
      ta.style.top = "-1000px";
      document.body.appendChild(ta);
      ta.select();
      var ok = false;
      try { ok = document.execCommand("copy"); } catch (e) { ok = false; }
      document.body.removeChild(ta);
      toast(ok ? okMsg : "복사가 막혔어요. 문구를 직접 선택해 주세요.");
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(function () { toast(okMsg); }, fallback);
    } else fallback();
  }

  /* ---------- 결과 카드 PNG (1080×1350) ---------- */
  var C = { paper: "#fffdf7", ink: "#1c1a16", ink2: "#453f36", muted: "#7a7264", accent: "#c8452f", line: "#e3d7c2", mint: "#1f6f5c", mintSoft: "#e2f2ec", bg: "#17140f" };
  var FONT = '"Pretendard Variable", Pretendard, "Apple SD Gothic Neo", sans-serif';

  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }
  function roundRectTop(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.lineTo(x + w, y + h);
    ctx.lineTo(x, y + h);
    ctx.lineTo(x, y);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }
  function dashed(ctx, x1, y, x2) {
    ctx.save();
    ctx.setLineDash([12, 10]);
    ctx.strokeStyle = C.line;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(x1, y);
    ctx.lineTo(x2, y);
    ctx.stroke();
    ctx.restore();
  }
  function fitFont(ctx, text, maxW, size, weight) {
    var s = size;
    do {
      ctx.font = weight + " " + s + "px " + FONT;
      if (ctx.measureText(text).width <= maxW) break;
      s -= 4;
    } while (s > 24);
    return s;
  }

  function drawCard(canvas) {
    var W = 1080, H = 1350;
    canvas.width = W; canvas.height = H;
    var ctx = canvas.getContext("2d");
    var man = totalMan();
    var g = gradeOf(man);

    /* 배경 */
    ctx.fillStyle = C.bg;
    ctx.fillRect(0, 0, W, H);
    var grd = ctx.createRadialGradient(540, -140, 60, 540, -140, 760);
    grd.addColorStop(0, "rgba(200,69,47,.30)");
    grd.addColorStop(1, "rgba(23,20,15,0)");
    ctx.fillStyle = grd;
    ctx.fillRect(0, 0, W, H);
    var grd2 = ctx.createRadialGradient(1040, 1330, 40, 1040, 1330, 520);
    grd2.addColorStop(0, "rgba(169,118,30,.22)");
    grd2.addColorStop(1, "rgba(23,20,15,0)");
    ctx.fillStyle = grd2;
    ctx.fillRect(0, 0, W, H);

    /* 영수증 */
    var x = 96, y = 96, w = W - 192, h = 1160;
    var teeth = 30, th = 15;
    ctx.save();
    ctx.shadowColor = "rgba(0,0,0,.55)";
    ctx.shadowBlur = 60;
    ctx.shadowOffsetY = 26;
    roundRectTop(ctx, x, y, w, h, 34);
    ctx.fillStyle = C.paper;
    ctx.fill();
    ctx.restore();

    /* 아래 톱니(절취선) */
    ctx.fillStyle = C.paper;
    for (var i = 0; i < teeth; i++) {
      var tx = x + i * (w / teeth);
      ctx.beginPath();
      ctx.moveTo(tx, y + h - 1);
      ctx.lineTo(tx + (w / teeth / 2), y + h + th);
      ctx.lineTo(tx + (w / teeth), y + h - 1);
      ctx.closePath();
      ctx.fill();
    }

    var cx = W / 2;
    ctx.textAlign = "center";

    /* 헤더 */
    ctx.fillStyle = C.muted;
    ctx.font = "800 24px " + FONT;
    drawSpaced(ctx, "체 면 값 계 산 기", cx, y + 70, 6);
    ctx.fillStyle = C.ink;
    ctx.font = "900 44px " + FONT;
    ctx.fillText("2026 체면 영수증", cx, y + 128);
    ctx.fillStyle = C.muted;
    ctx.font = "600 24px " + FONT;
    ctx.fillText("7개 항목 · 연간 기준", cx, y + 168);
    dashed(ctx, x + 46, y + 208, x + w - 46);

    /* 훅 */
    ctx.fillStyle = C.accent;
    ctx.font = "800 32px " + FONT;
    var hook = man > 0 ? "내 체면, 연 " + fmt(wonOf(man)) + "짜리였다" : "아직 아무것도 고르지 않았어요";
    ctx.fillText(hook, cx, y + 262);

    /* 금액 */
    ctx.fillStyle = C.muted;
    ctx.font = "800 26px " + FONT;
    drawSpaced(ctx, "연 체면값", cx, y + 318, 4);
    var big = fmt(wonOf(man));
    var size = fitFont(ctx, big, w - 120, 132, "900");
    ctx.fillStyle = C.accent;
    ctx.font = "900 " + size + "px " + FONT;
    ctx.fillText(big, cx, y + 432);
    ctx.fillStyle = C.muted;
    ctx.font = "600 28px " + FONT;
    ctx.fillText("월 평균 " + fmt(Math.round(wonOf(man) / 12)), cx, y + 482);
    dashed(ctx, x + 46, y + 524, x + w - 46);

    /* 등급 배지 */
    var badge = g.emo + " " + g.name;
    ctx.font = "900 36px " + FONT;
    var bw = ctx.measureText(badge).width + 62;
    roundRect(ctx, cx - bw / 2, y + 556, bw, 66, 33);
    ctx.fillStyle = C.mintSoft;
    ctx.fill();
    ctx.strokeStyle = "rgba(31,111,92,.35)";
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.fillStyle = C.mint;
    ctx.fillText(badge, cx, y + 601);
    ctx.fillStyle = C.ink2;
    ctx.font = "600 26px " + FONT;
    ctx.fillText(g.line, cx, y + 662);

    /* 항목 바 */
    var top = y + 690;
    var maxItem = Math.max.apply(null, amounts.concat([1]));
    var rows = ITEMS.map(function (it, i) { return { it: it, v: amounts[i] }; }).sort(function (a, b) { return b.v - a.v; });
    var lx = x + 64, rx = x + w - 64;
    ctx.textAlign = "left";
    rows.forEach(function (r, idx) {
      var ry = top + idx * 40;
      ctx.fillStyle = C.ink2;
      ctx.font = "700 23px " + FONT;
      ctx.fillText(r.it.name, lx, ry + 18);
      ctx.textAlign = "right";
      ctx.fillStyle = C.muted;
      ctx.font = "700 23px " + FONT;
      ctx.fillText(r.v ? r.v + "만" : "0원", rx, ry + 18);
      ctx.textAlign = "left";
      var bx = lx + 190, bwid = rx - bx - 108;
      roundRect(ctx, bx, ry + 3, bwid, 14, 7);
      ctx.fillStyle = "#f0e8d8";
      ctx.fill();
      var fill = Math.round((r.v / maxItem) * bwid);
      if (fill > 0) {
        roundRect(ctx, bx, ry + 3, Math.max(fill, 12), 14, 7);
        ctx.fillStyle = C.accent;
        ctx.fill();
      }
    });

    /* 눈치 절감액 */
    var saved = Math.round(wonOf(man) * ratioPct() / 100);
    var sy = top + 7 * 40 + 18;
    roundRect(ctx, lx, sy, rx - lx, 76, 16);
    ctx.fillStyle = C.mintSoft;
    ctx.fill();
    ctx.fillStyle = C.mint;
    ctx.font = "700 26px " + FONT;
    ctx.textAlign = "left";
    ctx.fillText("눈치를 뺐다면 남는 돈" + (ratioPct() ? " (" + RATIO_LABEL[ratioPct()] + ")" : ""), lx + 26, sy + 48);
    ctx.textAlign = "right";
    ctx.font = "900 34px " + FONT;
    ctx.fillText(fmt(saved), rx - 26, sy + 50);

    ctx.textAlign = "center";
    ctx.fillStyle = C.muted;
    ctx.font = "600 22px " + FONT;
    ctx.fillText("입력값은 기기 안에서만 계산되었습니다", cx, y + h - 76);
    ctx.fillStyle = C.ink;
    ctx.font = "800 27px " + FONT;
    ctx.fillText("sw391011-png.github.io/cheomyeon", cx, y + h - 34);

    /* 바깥 푸터 */
    ctx.fillStyle = "rgba(255,253,247,.72)";
    ctx.font = "700 26px " + FONT;
    ctx.fillText("버튼 8번이면 끝 · 가입 없음 · 무료", cx, H - 34);
  }

  function drawSpaced(ctx, text, cx, y, gap) {
    var chars = text.split("");
    var widths = chars.map(function (ch) { return ctx.measureText(ch).width; });
    var total = widths.reduce(function (a, b) { return a + b; }, 0) + gap * (chars.length - 1);
    var start = cx - total / 2;
    ctx.textAlign = "left";
    chars.forEach(function (ch, i) {
      ctx.fillText(ch, start, y);
      start += widths[i] + gap;
    });
    ctx.textAlign = "center";
  }

  function saveCard() {
    var canvas = document.createElement("canvas");
    var go = function () {
      drawCard(canvas);
      canvas.toBlob(function (blob) {
        if (!blob) { toast("카드 생성에 실패했어요. 다시 눌러 주세요."); return; }
        var a = document.createElement("a");
        var url = URL.createObjectURL(blob);
        a.href = url;
        a.download = "cheomyeon-" + totalMan() + "manwon.png";
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        setTimeout(function () { URL.revokeObjectURL(url); }, 4000);
        toast("결과 카드를 저장했어요");
      }, "image/png");
    };
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(go, go);
    else go();
  }

  /* ---------- 친구 비교 ---------- */
  function readFriendFromUrl() {
    var hash = new URLSearchParams(location.hash.slice(1));
    var query = new URLSearchParams(location.search);
    var d = decode(hash.has("v") ? hash.get("v") : query.get("v"));
    if (!d) return null;
    var total = d.amounts.reduce(function (a, b) { return a + b; }, 0);
    d.total = total;
    return d;
  }
  function renderFriendBanner() {
    if (!friend) return;
    var g = gradeOf(friend.total);
    $("#sbMain").textContent = "연 " + fmt(wonOf(friend.total)) + " · " + g.emo + " " + g.name;
    $("#sbSub").textContent = "버튼만 누르면 1분. 너는 몇 등급인지 비교해 봐.";
    $("#shareBanner").hidden = false;
  }

  /* ---------- 이벤트 ---------- */
  function bind() {
    $("#itemList").addEventListener("click", function (e) {
      var chip = e.target.closest(".chip");
      if (chip) {
        var i = Number(chip.getAttribute("data-i"));
        amounts[i] = Number(chip.getAttribute("data-v"));
        syncItems();
        if (!$("#result").hidden) renderResult();
        return;
      }
      var presetBtn = e.target.closest(".preset-btn");
      if (presetBtn) {
        var pi = Number(presetBtn.getAttribute("data-preset"));
        amounts[pi] = ITEMS[pi].preset.annual;
        syncItems();
        if (!$("#result").hidden) renderResult();
        toast(ITEMS[pi].name + " 계산 예시 " + ITEMS[pi].preset.annual + "만 원을 넣었어요");
        return;
      }
      var cycApply = e.target.closest(".cycle-apply");
      if (cycApply) {
        var ci = Number(cycApply.getAttribute("data-i"));
        var annual = calcCycle(ci);
        if (annual === null) return;
        amounts[ci] = annual;
        syncItems();
        if (!$("#result").hidden) renderResult();
        toast(ITEMS[ci].name + " 연 환산 " + amounts[ci] + "만 원을 적용했어요");
        return;
      }
      var fine = e.target.closest(".fine-btn");
      if (fine) {
        var idx = Number(fine.getAttribute("data-i"));
        var dir = fine.getAttribute("data-act") === "plus" ? STEP : -STEP;
        amounts[idx] = Math.max(0, Math.min(MAX_ITEM, amounts[idx] + dir));
        syncItems();
        if (!$("#result").hidden) renderResult();
      }
    });

    $("#itemList").addEventListener("input", function (e) {
      if (e.target.classList.contains("cycle-amt") || e.target.classList.contains("cycle-sel")) {
        var ci = Number(e.target.getAttribute("data-i"));
        calcCycle(ci);
      }
    });
    $("#itemList").addEventListener("change", function (e) {
      if (e.target.classList.contains("cycle-sel")) {
        var ci = Number(e.target.getAttribute("data-i"));
        calcCycle(ci);
      }
    });

    $("#ratioChips").addEventListener("click", function (e) {
      var b = e.target.closest(".chip");
      if (!b) return;
      var r = Number(b.getAttribute("data-r"));
      ratioIdx = Math.max(0, RATIOS.indexOf(r));
      renderRatio();
      if (!$("#result").hidden) renderResult();
    });

    $("#exampleBtn").addEventListener("click", function () {
      amounts = EX.slice();
      syncItems();
      $("#exampleNote").hidden = false;
      if (!$("#result").hidden) renderResult();
      toast("예시값을 넣었어요 (통계 아님)");
    });

    $("#calcBtn").addEventListener("click", function () {
      showResult(true);
      try { if (window.visitEvent) window.visitEvent("calc"); } catch (err) {}
    });

    $("#againBtn").addEventListener("click", function () {
      $("#calc").scrollIntoView({ behavior: "smooth", block: "start" });
    });

    $("#sbCopy").addEventListener("click", function () {
      if (!friend) return;
      amounts = friend.amounts.slice(); ratioIdx = friend.ratioIdx;
      syncItems(); renderRatio(); showResult(false);
    });

    $("#sbMine").addEventListener("click", function () {
      $("#shareBanner").hidden = true;
      $("#calc").scrollIntoView({ behavior: "smooth", block: "start" });
    });

    $("#cardBtn").addEventListener("click", saveCard);
    $("#linkBtn").addEventListener("click", function () {
      copyText(shareUrl(), "비교 링크를 복사했어요");
    });
    $("#kakaoBtn").addEventListener("click", function () {
      shareKind = "kakao";
      updateSharePreview();
      copyText(shareText("kakao"), "단톡방 문구를 복사했어요");
    });
    $("#threadBtn").addEventListener("click", function () {
      shareKind = "thread";
      updateSharePreview();
      copyText(shareText("thread"), "스레드 문구를 복사했어요");
    });

    $("#themeBtn").addEventListener("click", function () {
      var cur = document.documentElement.getAttribute("data-theme") === "dark" ? "light" : "dark";
      applyTheme(cur);
      try { localStorage.setItem("cheomyeon_theme", cur); } catch (e) {}
    });
  }

  function applyTheme(t) {
    document.documentElement.setAttribute("data-theme", t);
    var btn = $("#themeBtn");
    var dark = t === "dark";
    btn.setAttribute("aria-pressed", dark ? "true" : "false");
    btn.setAttribute("aria-label", dark ? "라이트 모드로 바꾸기" : "다크 모드로 바꾸기");
    btn.querySelector(".theme-ico").textContent = dark ? "☀️" : "🌙";
    btn.querySelector(".theme-txt").textContent = dark ? "라이트" : "다크";
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute("content", dark ? "#151310" : "#f5efe3");
  }

  /* ---------- 시작 ---------- */
  function init() {
    var saved = null;
    try { saved = localStorage.getItem("cheomyeon_theme"); } catch (e) {}
    applyTheme(saved === "dark" ? "dark" : "light");

    friend = readFriendFromUrl();
    renderItems();
    renderRatio();
    bind();
    if (friend) {
      renderFriendBanner();
      // Friend data belongs to the banner, not the visitor's own inputs.
      updateSharePreview();
    } else {
      updateSharePreview();
    }
    /* 라이브 합계 초기값 */
    $("#liveTotal").textContent = fmt(wonOf(totalMan()));
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
