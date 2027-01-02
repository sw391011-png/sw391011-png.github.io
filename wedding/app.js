/* 축의금 판정소 — app.js (2026-12)
   계산 기준: 2026년 공개 시세·언론 보도 + ChatGPT 정리표, 판정 문구: EBS AI이솦 Claude, 공유 카피: EBS AI이솦 Gemini */
(function () {
  "use strict";

  /* ── 기준 데이터 ───────────────────────────────────────── */
  var MEAL = { hall: 6.5, hotel: 14, small: 9, unknown: 7 };
  var REGION = {
    seoul:    { label: "서울", meal: 8.0 },
    gyeongin: { label: "경인", meal: 6.2 },
    metro:    { label: "광역시", meal: 5.4 },
    local:    { label: "그 외 지방", meal: 5.0 }
  };
  var DIST = { total: "533만 건", avg: 11.7, items: [
    { label: "5만 원", pct: 42.3, amt: 5 },
    { label: "10만 원", pct: 39.7, amt: 10 },
    { label: "그 외(20만 이상 등)", pct: 18.0, amt: 0 }
  ] };
  window.WeddingLegacyData = Object.freeze({ region: REGION, distribution: DIST, meal: MEAL });
  var VENUE = {
    hall:    { label: "일반 웨딩홀·컨벤션", short: "일반 웨딩홀" },
    hotel:   { label: "5성급 호텔", short: "5성급 호텔" },
    small:   { label: "스몰웨딩·야외", short: "스몰웨딩" },
    unknown: { label: "잘 모름", short: "식장 미정" }
  };
  /* base: 친밀도 [안 봄, 가끔, 자주, 매일] 만원 · mult: 식대 기준 배율 */
  var REL = {
    coworker: { label: "직장 동료",    base: [5, 7, 10, 12],  mult: 0.90 },
    boss:     { label: "상사·선배",    base: [8, 10, 15, 20], mult: 1.00 },
    univ:     { label: "대학 동기",    base: [7, 10, 12, 15], mult: 0.95 },
    school:   { label: "초중고 동창",  base: [5, 10, 10, 15], mult: 0.90 },
    best:     { label: "찐친",         base: [10, 15, 20, 30], mult: 1.30 },
    family:   { label: "친척",         base: [10, 15, 20, 25], mult: 1.15 },
    client:   { label: "거래처·지인",  base: [10, 10, 15, 20], mult: 1.00 }
  };
  var INT = {
    far:   { label: "안 본 지 1년+", short: "1년+ 안 봄", idx: 0, target: 0.80 },
    some:  { label: "가끔 안부",      short: "가끔 안부", idx: 1, target: 0.95 },
    often: { label: "자주 봄",        short: "자주 봄",   idx: 2, target: 1.10 },
    daily: { label: "매일 봄·찐친",   short: "매일 봄",   idx: 3, target: 1.25 }
  };
  var ATT = {
    solo:   { label: "참석+식사(혼자)",     short: "혼자 참석", meals: 1 },
    plus:   { label: "참석+식사(동반 1인+)", short: "동반 1인", meals: 2 },
    only:   { label: "참석만(식사 안 함)",  short: "참석만",    meals: 0 },
    absent: { label: "불참(봉투·송금만)",   short: "불참",      meals: 0 }
  };
  var BUDGET = {
    light:    { label: "가볍게", mult: 0.85 },
    normal:   { label: "평균",   mult: 1.00 },
    generous: { label: "여유",   mult: 1.15 }
  };
  /* Claude(EBS AI이솦)가 쓴 판정 등급 */
  var GRADES = [
    { max: 0.80, name: "식대 적자형", desc: "축하는 진심, 정산표는 빨간불", tone: "bad" },
    { max: 1.00, name: "본전 턱걸이", desc: "밥값은 겨우 맞췄고 축하는 마음으로", tone: "warn" },
    { max: 1.30, name: "국룰 정석",   desc: "뒷말 제로, 교과서에 실릴 금액", tone: "ok" },
    { max: 2.00, name: "든든 후원형", desc: "식대 내고도 축하가 넉넉히 남음", tone: "great" },
    { max: Infinity, name: "찐친 인증", desc: "이 정도면 하객이 아니라 후원자", tone: "great" }
  ];
  var PURE_GRADE = { name: "순수 축하형", desc: "식대 0원, 전액 마음으로 직행", tone: "pure" };

  var state = { rel: "", intimacy: "", att: "", venue: "", cheongmo: false, past: 0, budget: "normal", region: "", mealCustom: 0 };
  var lastResult = null;
  var judged = false;

  var $ = function (id) { return document.getElementById(id); };
  function clamp(n, a, b) { return Math.max(a, Math.min(b, n)); }
  function round1(n) { return Math.round(n * 10) / 10; }
  function fmt(n) {
    var v = Math.round(n * 10) / 10;
    return (Math.abs(v - Math.round(v)) < 0.05 ? String(Math.round(v)) : v.toFixed(1)) + "만";
  }
  function won(n) { return n >= 1 ? n + "만 원" : "0원"; }

  /* ── 계산 ─────────────────────────────────────────────── */
  function compute(s, forceAmount) {
    var rel = REL[s.rel], int = INT[s.intimacy], att = ATT[s.att];
    var meal = (s.mealCustom > 0) ? s.mealCustom : (s.region && REGION[s.region] ? REGION[s.region].meal : (MEAL[s.venue] || MEAL.unknown));
    var meals = att.meals;
    var base = rel.base[int.idx];
    var covAmt = 0;
    var amount;
    var forced = typeof forceAmount === "number" && forceAmount > 0;

    if (forced) {
      amount = forceAmount;
    } else if (meals > 0) {
      var effMeals = meals === 2 ? 1.6 : 1;
      covAmt = meal * effMeals * int.target * rel.mult;
      amount = Math.max(base, covAmt);
    } else if (s.att === "only") {
      amount = base * 0.8;
    } else {
      amount = base * 0.6;
    }

    amount = amount * BUDGET[s.budget].mult;
    var cheongmoAdd = 0;
    if (s.cheongmo && meals > 0) { cheongmoAdd = 2; amount += cheongmoAdd; }
    var pastFloor = 0;
    if (s.past > 0 && amount < s.past) { pastFloor = s.past; amount = s.past; }
    if (forced) {
      amount = forceAmount;
      cheongmoAdd = 0;
      pastFloor = s.past > 0 && forceAmount <= s.past ? s.past : 0;
    }
    amount = clamp(Math.round(amount), 5, forced ? 90 : 50);
    var defaultAmount = amount;
    var condition = null;
    if (!forced && window.WeddingCondition) {
      condition = window.WeddingCondition.calculate(defaultAmount * 10000);
      if (condition.active) {
        amount = Math.max(s.past || 0, window.WeddingCondition.getAdjustedResult(defaultAmount * 10000) / 10000);
      }
    }

    var mealCost = round1(meal * meals);
    var coverage = mealCost > 0 ? amount / mealCost : 0;
    var grade = meals > 0 ? (GRADES.filter(function (g) { return coverage <= g.max; })[0] || GRADES[GRADES.length - 1]) : PURE_GRADE;
    if (s.past > 0 && pastFloor > 0 && Math.abs(amount - s.past) <= 1 && rel.mult < 1.2) {
      grade = { name: "장부 정산형", desc: "받은 금액 그대로, 의리로 맞춘 금액", tone: "ok" };
    }

    var safety;
    if (meals > 0) {
      var pts = [[0.5, 10], [0.65, 26], [0.8, 45], [0.95, 58], [1.05, 68], [1.3, 81], [1.6, 89], [2.0, 95], [3.0, 99]];
      safety = 8;
      for (var i = 0; i < pts.length - 1; i++) {
        if (coverage >= pts[i][0] && coverage <= pts[i + 1][0]) {
          var a = pts[i], b = pts[i + 1];
          safety = a[1] + (b[1] - a[1]) * ((coverage - a[0]) / (b[0] - a[0]));
          break;
        }
        if (coverage > pts[pts.length - 1][0]) safety = pts[pts.length - 1][1];
      }
    } else {
      safety = clamp(62 + (amount / base - 0.6) * 45, 45, 95);
    }
    safety = Math.round(clamp(safety, 5, 99));

    var spreadMin = meals > 0 ? 2 : 2;
    var spreadMax = rel.mult >= 1.2 ? 5 : 3;
    var rangeLimit = condition && condition.active || forced && amount > 50 ? 90 : 50;
    var lowerLimit = condition && condition.active && amount < 5 ? amount : 5;
    var rangeMin = clamp(Math.round(amount - spreadMin), lowerLimit, rangeLimit);
    var rangeMax = clamp(Math.round(amount + spreadMax), lowerLimit, rangeLimit);
    if (s.att === "absent") { rangeMin = lowerLimit; rangeMax = clamp(Math.max(10, rangeMax), lowerLimit, rangeLimit > 50 ? Math.max(amount, 20) : 20); }

    var net = round1(amount - mealCost);

    return {
      rel: s.rel, intimacy: s.intimacy, att: s.att, venue: s.venue,
      cheongmo: s.cheongmo, past: s.past, budget: s.budget,
      base: base, covAmt: round1(covAmt), cheongmoAdd: cheongmoAdd, pastFloor: pastFloor,
      meal: meal, meals: meals, mealCost: mealCost, amount: amount, defaultAmount: defaultAmount, condition: condition,
      rangeMin: rangeMin, rangeMax: rangeMax, coverage: coverage,
      grade: grade, safety: safety, net: net,
      oneLine: pickLine(s, amount, coverage, meal, meals, base),
      tips: buildTips(s, amount, coverage, meal, meals, base)
    };
  }

  /* Claude 상황별 한줄 평 기반 */
  function pickLine(s, amount, coverage, meal, meals, base) {
    var mealCost = round1(meal * meals);
    if (s.att === "absent") return "안 가고 " + amount + "만 원, 서로 부담 없는 깔끔한 거리";
    if (s.att === "only") return "밥 안 먹었으니 " + amount + "만 원 전액이 순수 축하금";
    if (s.venue === "hotel" && amount <= 11) return "호텔 뷔페 앞에서 " + amount + "만 원은 밥값도 빠듯함";
    if (s.att === "plus" && coverage < 1) return "두 명이 먹고 한 명 값, 정산표는 이미 적자";
    if (s.cheongmo && amount <= 12) return "청모 밥값까지 치면 사실상 더치페이 축의금";
    if (s.past > 0 && amount <= s.past) return "받은 " + s.past + "만 원 그대로, 장부는 오래 기억함";
    if (s.rel === "best" && amount >= 25) return "식대 빼도 순수 축하금 " + Math.max(0, Math.round(amount - mealCost)) + "만 원 이상, 우정 증명 완료";
    if (s.rel === "school" && s.intimacy === "far") return amount + "만 원으로 1년 공백을 메우는 성실 출석";
    if (s.budget === "light") return "부담 없이 마음만, 모청만 온 사이 국룰";
    if (s.venue === "hotel" && coverage >= 1) return "호텔 식대 내고도 축하가 남는 안전 금액";
    if (coverage < 0.8) return "축하는 진심, 정산표는 빨간불";
    if (coverage <= 1.0) return "밥값은 겨우 맞췄고 축하는 마음으로";
    if (coverage <= 1.3) return "이 금액이면 등 뒤에서 뒷말 안 나옴";
    if (coverage <= 2.0) return "식대 내고도 축하가 넉넉히 남음";
    return "이 정도면 하객이 아니라 후원자";
  }

  function buildTips(s, amount, coverage, meal, meals, base) {
    var t = [];
    if (s.venue === "hotel" && meals > 0) t.push("5성급 호텔 1인 식대는 12~18만 원대예요. 같은 금액이라도 호텔에선 식대 충당률이 확 떨어져요.");
    if (s.att === "plus") t.push("동반 1인이면 식대가 두 사람분(약 " + (meal * 2) + "만 원). 1인분 금액으로는 부족할 수 있어요.");
    if (s.att === "absent") t.push("불참이면 예식 전 계좌이체 + 축하 문자 한 줄이 가장 깔끔해요. 5만 원도 정중한 금액이에요.");
    if (s.att === "only") t.push("식사를 안 하면 식대 부담이 없어 5~10만 원도 자연스러워요. 다만 청모를 대접받았다면 조금 더 얹으세요.");
    if (s.cheongmo) t.push("청모 밥값(1인 3~5만 원)을 감안해 2~3만 원 더 얹는 경우가 많아요.");
    if (s.past > 0) t.push("상대가 낸 " + s.past + "만 원은 장부에 남아요. 최소 그 금액은 맞추는 게 안전해요.");
    if (s.budget === "light") t.push("예산이 빠듯하면 금액보다 '끝까지 남아 있기'가 더 기억에 남아요.");
    if (s.rel === "best") t.push("찐친은 금액보다 접수·사회 같은 도움 손길이 더 크게 남아요.");
    if (s.rel === "family") t.push("친척은 부모님·형제와 금액을 맞추면 뒤탈이 없어요.");
    if (s.rel === "coworker" || s.rel === "boss") t.push("직장은 같은 팀 기준에 맞추는 게 가장 무난해요. 혼자 크게 튀면 오히려 눈에 띕니다.");
    if (s.rel === "client") t.push("거래처·지인은 관계 유지가 목적이니 무리한 금액보다 일정한 기준을 지키세요.");
    if (t.length < 2) t.push("봉투에는 소속과 이름을 또박또박. 5만 원권 두 장보다 10만 원권 한 장이 덜 민망해요.");
    return t.slice(0, 4);
  }

  /* ── 화면 ─────────────────────────────────────────────── */
  function setStepDone() {
    var done = [state.rel, state.intimacy, state.att, state.venue];
    document.querySelectorAll(".step").forEach(function (el, i) {
      el.classList.toggle("is-done", i < 4 ? !!done[i] : judged);
    });
    var filled = done.filter(Boolean).length + (judged ? 1 : 0);
    var msgs = ["관계부터 골라 주세요", "친밀도를 골라 주세요", "참석 여부를 알려 주세요", "예식장을 고르면 거의 다 왔어요", "아래 버튼을 누르면 판정!", "판정 완료 — 아래 결과를 확인하세요"];
    $("progressFill").style.width = (filled / 5 * 100) + "%";
    $("progressNum").textContent = filled;
    $("progressMsg").textContent = msgs[filled];
  }

  function bindGroup(id, key, cast) {
    var box = $(id);
    if (!box) return;
    box.addEventListener("click", function (e) {
      var chip = e.target.closest(".chip");
      if (!chip || !box.contains(chip)) return;
      box.querySelectorAll(".chip").forEach(function (c) { c.setAttribute("aria-checked", "false"); });
      chip.setAttribute("aria-checked", "true");
      state[key] = cast ? cast(chip.getAttribute("data-v")) : chip.getAttribute("data-v");
      $("submitNote").classList.remove("is-warn");
      $("submitNote").textContent = "관계와 참석 여부만 고르면 바로 판정돼요.";
      setStepDone();
      if (judged) render(compute(state), false);
    });
  }

  function markChip(boxId, value) {
    var box = $(boxId);
    if (!box) return;
    box.querySelectorAll(".chip").forEach(function (c) {
      c.setAttribute("aria-checked", c.getAttribute("data-v") == value ? "true" : "false");
    });
  }

  function initForm() {
    bindGroup("relChips", "rel");
    bindGroup("intChips", "intimacy");
    bindGroup("attChips", "att");
    bindGroup("venueChips", "venue");
    bindGroup("pastChips", "past", function (v) { return Number(v) || 0; });
    bindGroup("budgetChips", "budget");

    var rg = $("regionChips");
    if (rg) rg.addEventListener("click", function (e) {
      var chip = e.target.closest(".chip"); if (!chip) return;
      var wasOn = chip.getAttribute("aria-checked") === "true";
      rg.querySelectorAll(".chip").forEach(function (c) { c.setAttribute("aria-checked", "false"); });
      if (wasOn) { state.region = ""; }
      else { chip.setAttribute("aria-checked", "true"); state.region = chip.getAttribute("data-v"); var mc0 = $("mealCustom"); if (mc0) { mc0.value = ""; } state.mealCustom = 0; }
      if (judged && state.rel && state.intimacy && state.att && state.venue) render(compute(state), false);
    });
    var mc = $("mealCustom");
    if (mc) mc.addEventListener("input", function () {
      state.mealCustom = clamp(Number(mc.value) || 0, 0, 100);
      if (state.mealCustom > 0 && rg) { rg.querySelectorAll(".chip").forEach(function (c) { c.setAttribute("aria-checked", "false"); }); state.region = ""; }
      if (judged && state.rel && state.intimacy && state.att && state.venue) render(compute(state), false);
    });
    var cm = $("cheongmo");
    if (cm) cm.addEventListener("change", function () {
      state.cheongmo = cm.checked;
      setStepDone();
      if (judged) render(compute(state), false);
    });
    setStepDone();
  }

  function judge() {
    var missing = !state.rel ? "relChips" : !state.intimacy ? "intChips" : !state.att ? "attChips" : !state.venue ? "venueChips" : "";
    if (missing) {
      var note = $("submitNote");
      note.textContent = missing === "relChips" ? "먼저 어떤 사이인지 골라 주세요." :
        missing === "intChips" ? "요즘 얼마나 보는지 골라 주세요." :
        missing === "attChips" ? "참석 여부를 골라 주세요." : "예식장 급을 골라 주세요.";
      note.classList.add("is-warn");
      var step = $(missing).closest(".step");
      if (step) step.scrollIntoView({ behavior: "smooth", block: "center" });
      return;
    }
    var r = compute(state);
    judged = true;
    render(r, true);
    setStepDone();
    $("result").scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function render(r, animate) {
    lastResult = r;
    $("result").hidden = false;
    $("amountBig").textContent = r.amount;
    if (window.WeddingCondition) window.WeddingCondition.renderResultBadges("#judgeCard", r.defaultAmount * 10000, r.amount * 10000, r.condition || {active:false});
    $("amountRange").textContent = "최소 " + r.rangeMin + "만 ~ 넉넉 " + r.rangeMax + "만 원";
    $("gradeName").textContent = r.grade.name;
    $("gradeDesc").textContent = r.grade.desc;
    $("gradeStampTxt").innerHTML = r.grade.name.replace(" ", "<br>");
    $("safetyNum").textContent = r.safety + "%";
    $("safetyFill").style.background = r.safety >= 82
      ? "linear-gradient(90deg,#7ee6b6,#4fd6a0)"
      : r.safety >= 60
        ? "linear-gradient(90deg,#ffd166,#7ee6b6)"
        : r.safety >= 45
          ? "linear-gradient(90deg,#ffb36b,#ffd166)"
          : "linear-gradient(90deg,#ff8e84,#ffb36b)";
    $("safetyFill").style.width = "0%";
    setTimeout(function () { $("safetyFill").style.width = r.safety + "%"; }, 60);

    var maxV = Math.max(r.mealCost, r.amount, 1);
    $("mealFill").style.width = "0%";
    $("moneyFill").style.width = "0%";
    setTimeout(function () {
      $("mealFill").style.width = (r.mealCost / maxV * 100) + "%";
      $("moneyFill").style.width = (r.amount / maxV * 100) + "%";
    }, 60);
    $("mealVal").textContent = r.meals > 0 ? fmt(r.mealCost) : "0";
    $("moneyVal").textContent = fmt(r.amount);

    var net = r.net;
    var netEl = $("mealNet");
    netEl.textContent = (net > 0 ? "+" : net < 0 ? "−" : "±") + fmt(Math.abs(net));
    netEl.className = net < 0 ? "is-neg" : "is-pos";
    if (r.meals === 0) {
      $("mealNote").textContent = "식사 미참석이라 식대 0원 — " + r.amount + "만 원 전액이 순수 축하금이에요.";
    } else if (net < 0) {
      $("mealNote").textContent = "예상 식대 " + fmt(r.mealCost) + "보다 " + fmt(Math.abs(net)) + " 적어요. 식대 빼면 순수 축하금은 −" + fmt(Math.abs(net)) + ".";
    } else {
      $("mealNote").textContent = "예상 식대 " + fmt(r.mealCost) + "을 빼도 순수 축하금 " + fmt(net) + "이 남아요.";
    }

    var safetyNote = r.safety >= 85 ? "이 정도면 어디 내놔도 실례 없어요." :
      r.safety >= 65 ? "무난한 선택이에요. 관계가 가까우면 조금 더 얹어도 좋아요." :
      r.safety >= 45 ? "애매한 금액이에요. 식장 급과 동반 여부를 한 번 더 보세요." :
      "식대에도 못 미칠 수 있어요. 한 단계 올리는 걸 권해요.";
    $("safetyNote").textContent = safetyNote;

    $("oneLine").textContent = r.oneLine;

    var ul = $("tipList");
    ul.innerHTML = "";
    r.tips.forEach(function (t) {
      var li = document.createElement("li");
      li.textContent = t;
      ul.appendChild(li);
    });

    var bd = $("bdList");
    bd.innerHTML = "";
    function row(k, v, cls) {
      var li = document.createElement("li");
      if (cls) li.className = cls;
      var s1 = document.createElement("span"); s1.className = "bd-k"; s1.textContent = k;
      var s2 = document.createElement("span"); s2.className = "bd-v"; s2.textContent = v;
      li.appendChild(s1); li.appendChild(s2); bd.appendChild(li);
    }
    row("관계 기준액 (" + REL[r.rel].label + " · " + INT[r.intimacy].short + ")", fmt(r.base));
    if (r.meals > 0) row("예식장 식대 기준 (1인 " + r.meal + "만" + (r.meals === 2 ? " · 2인 보정 ×1.6" : "") + ")", fmt(r.covAmt));
    if (r.att === "only") row("참석만(식사 안 함) 기준", "×0.8");
    if (r.att === "absent") row("불참 기준", "×0.6");
    if (r.cheongmoAdd) row("청첩장 모임 대접", "+" + r.cheongmoAdd + "만");
    if (r.past > 0) row("과거 받은 금액", "최소 " + r.past + "만");
    if (r.budget !== "normal") row("예산 " + BUDGET[r.budget].label, r.budget === "light" ? "−15%" : "+15%");
    if (r.condition && r.condition.active) {
      row("내 조건 보정 (참고용 예시 ×" + Number(r.condition.factor.toFixed(3)) + ")", fmt(r.defaultAmount) + " → " + fmt(r.amount));
    }
    row("최종 추천", fmt(r.amount), "total");

    updateDist(r.amount);
    $("sharePreview").textContent = buildText("group");
    var sb = $("shareBtn");
    if (navigator.share) sb.hidden = false;
    if (animate) {
      var card = $("judgeCard");
      card.style.animation = "none";
      void card.offsetWidth;
      card.style.animation = "";
    }
  }

  /* ── 공유 ─────────────────────────────────────────────── */
  function scenarioCode(r) {
    return [
      Object.keys(REL).indexOf(r.rel),
      Object.keys(INT).indexOf(r.intimacy),
      Object.keys(ATT).indexOf(r.att),
      Object.keys(VENUE).indexOf(r.venue),
      r.cheongmo ? 1 : 0,
      [0, 5, 10, 15, 20, 30, 50].indexOf(r.past) >= 0 ? [0, 5, 10, 15, 20, 30, 50].indexOf(r.past) : 0,
      Object.keys(BUDGET).indexOf(r.budget)
    ].join("");
  }

  function shareUrl() {
    var r = lastResult;
    if (!r) return location.href;
    return location.origin + location.pathname + "?s=" + scenarioCode(r) + "&m=" + r.amount;
  }

  function describe(r) {
    return REL[r.rel].label + " · " + INT[r.intimacy].short + " · " + VENUE[r.venue].short + " · " + ATT[r.att].short;
  }

  /* Gemini(EBS AI이솦) 카피 기반 */
  function buildText(kind) {
    var r = lastResult;
    if (!r) return "";
    var url = shareUrl();
    if (kind === "kakao") {
      return "[축의금 판정소] " + REL[r.rel].label + " 결혼식, " + r.amount + "만 원이면 적당할까?\n'식대 충당률' 판정 결과 보기 → " + url;
    }
    if (kind === "thread") {
      return "결혼식 축의금 눈치싸움 오지는데 이거 해보니까 속 시원함ㅋㅋㅋ\n내 축의금으로 식장 밥값 메꿔지는지 바로 나옴. 너희도 단톡방에 던져서 판결받아봐라.\n\n" +
        r.amount + "만 원 · " + r.grade.name + " (" + describe(r) + ")\n" + url + "\n\n#축의금판정소 #결혼식축의금 #눈치싸움";
    }
    return "내가 " + describe(r) + " 사이인데 " + r.amount + "만 원 내는 거 맞냐? 판결 좀 해줘 ⚖️\n" +
      "→ " + r.grade.name + " · " + r.oneLine + "\n" + url;
  }

  function toast(msg) {
    var t = $("toast");
    t.textContent = msg;
    t.classList.add("is-on");
    clearTimeout(toast._t);
    toast._t = setTimeout(function () { t.classList.remove("is-on"); }, 2200);
  }

  function copyText(text) {
    if (navigator.clipboard && window.isSecureContext) {
      return navigator.clipboard.writeText(text).then(function () { return true; }).catch(function () { return fallbackCopy(text); });
    }
    return Promise.resolve(fallbackCopy(text));
  }
  function fallbackCopy(text) {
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
    return ok;
  }

  /* ── 결과 카드 PNG (1080×1350) ─────────────────────────── */
  function wrapText(ctx, text, maxWidth, maxLines) {
    var lines = [], line = "";
    var chars = Array.from(text);
    for (var i = 0; i < chars.length; i++) {
      var test = line + chars[i];
      if (ctx.measureText(test).width > maxWidth && line) {
        lines.push(line.trim());
        line = chars[i];
        if (lines.length === maxLines - 1) break;
      } else {
        line = test;
      }
    }
    if (lines.length < maxLines && line.trim()) lines.push(line.trim());
    else if (lines.length === maxLines && line.trim() && lines.join("").length < text.length) {
      var last = lines[lines.length - 1];
      while (ctx.measureText(last + "…").width > maxWidth && last.length > 1) last = last.slice(0, -1);
      lines[lines.length - 1] = last + "…";
    }
    return lines;
  }

  function drawCard(r) {
    var W = 1080, H = 1350;
    var c = document.createElement("canvas");
    c.width = W; c.height = H;
    var ctx = c.getContext("2d");
    var F = '"Pretendard Variable", Pretendard, "Noto Sans KR", "Malgun Gothic", sans-serif';

    var g = ctx.createLinearGradient(0, 0, W, H);
    g.addColorStop(0, "#241521");
    g.addColorStop(0.55, "#43203a");
    g.addColorStop(1, "#682a45");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);

    ctx.globalAlpha = 0.5;
    ctx.fillStyle = "rgba(255,255,255,.05)";
    for (var x = 0; x < W; x += 30) for (var y = 0; y < H; y += 30) {
      ctx.beginPath(); ctx.arc(x, y, 1.6, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;

    ctx.fillStyle = "#ffd98f";
    ctx.font = "700 30px " + F;
    ctx.textAlign = "left";
    ctx.fillText("💍 축의금 판정소", 76, 108);
    ctx.fillStyle = "rgba(255,255,255,.6)";
    ctx.font = "600 24px " + F;
    ctx.textAlign = "right";
    ctx.fillText("2026 시세 기준", W - 76, 108);

    ctx.textAlign = "left";
    ctx.fillStyle = "rgba(255,255,255,.72)";
    ctx.font = "700 30px " + F;
    ctx.fillText(describe(r), 76, 186);

    ctx.fillStyle = "#ffffff";
    ctx.font = "900 168px " + F;
    ctx.fillText(String(r.amount), 72, 372);
    var amtW = ctx.measureText(String(r.amount)).width;
    ctx.font = "800 52px " + F;
    ctx.fillText("만 원", 76 + amtW + 18, 372);

    ctx.fillStyle = "rgba(255,255,255,.7)";
    ctx.font = "600 30px " + F;
    ctx.fillText("최소 " + r.rangeMin + "만 ~ 넉넉 " + r.rangeMax + "만 원", 78, 428);

    /* 등급 스탬프 */
    ctx.save();
    ctx.translate(W - 176, 250);
    ctx.rotate(0.16);
    ctx.beginPath(); ctx.arc(0, 0, 106, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(255,217,143,.10)"; ctx.fill();
    ctx.lineWidth = 5; ctx.strokeStyle = "rgba(255,217,143,.85)"; ctx.stroke();
    ctx.beginPath(); ctx.arc(0, 0, 92, 0, Math.PI * 2);
    ctx.lineWidth = 2; ctx.strokeStyle = "rgba(255,217,143,.55)"; ctx.stroke();
    ctx.fillStyle = "#ffd98f"; ctx.textAlign = "center";
    var gname = r.grade.name;
    ctx.font = "900 34px " + F;
    ctx.fillText(gname.slice(0, Math.ceil(gname.length / 2)), 0, -6);
    ctx.fillText(gname.slice(Math.ceil(gname.length / 2)), 0, 40);
    ctx.restore();

    /* 한줄평 박스 */
    var boxY = 486, boxH = 196;
    ctx.fillStyle = "rgba(255,255,255,.08)";
    roundRect(ctx, 76, boxY, W - 152, boxH, 24); ctx.fill();
    ctx.fillStyle = "#ffd166";
    roundRect(ctx, 76, boxY, 8, boxH, 4); ctx.fill();
    ctx.fillStyle = "#fff";
    ctx.font = "800 40px " + F;
    ctx.textAlign = "left";
    var lines = wrapText(ctx, r.oneLine, W - 220, 3);
    var lineY = boxY + (boxH - lines.length * 52) / 2 + 40;
    lines.forEach(function (ln, i) { ctx.fillText(ln, 112, lineY + i * 52); });

    /* 안전도 */
    var gy = 758;
    ctx.fillStyle = "rgba(255,255,255,.72)";
    ctx.font = "700 28px " + F;
    ctx.fillText("안전도", 76, gy);
    ctx.textAlign = "right";
    ctx.fillStyle = "#fff";
    ctx.font = "900 40px " + F;
    ctx.fillText(r.safety + "%", W - 76, gy + 2);
    ctx.textAlign = "left";
    ctx.fillStyle = "rgba(255,255,255,.16)";
    roundRect(ctx, 76, gy + 22, W - 152, 22, 11); ctx.fill();
    var sg = ctx.createLinearGradient(76, 0, W - 76, 0);
    sg.addColorStop(0, "#ff8e84"); sg.addColorStop(0.46, "#ffd166"); sg.addColorStop(1, "#6fe0b0");
    ctx.fillStyle = sg;
    roundRect(ctx, 76, gy + 22, (W - 152) * (r.safety / 100), 22, 11); ctx.fill();

    /* 식대 vs 축의금 */
    var my = 880;
    ctx.fillStyle = "rgba(255,255,255,.08)";
    roundRect(ctx, 76, my, W - 152, 214, 24); ctx.fill();
    ctx.fillStyle = "rgba(255,255,255,.72)";
    ctx.font = "700 26px " + F;
    ctx.fillText("예상 식대 vs 내 축의금", 108, my + 48);
    ctx.textAlign = "right";
    var netTxt = (r.net > 0 ? "+" : r.net < 0 ? "−" : "±") + Math.abs(r.net) + "만";
    ctx.fillStyle = r.net < 0 ? "#ff9d92" : "#7ee6b6";
    ctx.font = "900 34px " + F;
    ctx.fillText(netTxt, W - 108, my + 50);
    ctx.textAlign = "left";

    var maxV = Math.max(r.mealCost, r.amount, 1);
    var barX = 108, barW = W - 216;
    ctx.fillStyle = "rgba(255,255,255,.7)"; ctx.font = "600 24px " + F;
    ctx.fillText("식대", barX, my + 96);
    ctx.fillStyle = "rgba(255,255,255,.14)";
    roundRect(ctx, barX + 78, my + 78, barW - 150, 20, 10); ctx.fill();
    ctx.fillStyle = "rgba(255,255,255,.5)";
    roundRect(ctx, barX + 78, my + 78, (barW - 150) * (r.mealCost / maxV), 20, 10); ctx.fill();
    ctx.fillStyle = "#fff"; ctx.font = "800 24px " + F; ctx.textAlign = "right";
    ctx.fillText(r.meals > 0 ? r.mealCost + "만" : "0", W - 108, my + 97);

    ctx.textAlign = "left";
    ctx.fillStyle = "rgba(255,255,255,.7)";
    ctx.fillText("축의금", barX, my + 152);
    ctx.fillStyle = "rgba(255,255,255,.14)";
    roundRect(ctx, barX + 78, my + 134, barW - 150, 20, 10); ctx.fill();
    var mg = ctx.createLinearGradient(barX + 78, 0, barX + barW - 72, 0);
    mg.addColorStop(0, "#ffd166"); mg.addColorStop(1, "#ff9d92");
    ctx.fillStyle = mg;
    roundRect(ctx, barX + 78, my + 134, (barW - 150) * (r.amount / maxV), 20, 10); ctx.fill();
    ctx.fillStyle = "#fff"; ctx.font = "800 24px " + F; ctx.textAlign = "right";
    ctx.fillText(r.amount + "만", W - 108, my + 153);
    ctx.textAlign = "left";

    /* 푸터 */
    ctx.fillStyle = "rgba(255,255,255,.55)";
    ctx.font = "600 24px " + F;
    var footLine = r.meals > 0
      ? "예상 식대 " + r.mealCost + "만 원 · 순수 축하금 " + (r.net >= 0 ? "+" : "−") + Math.abs(r.net) + "만 원"
      : "식사 미참석 · 전액 순수 축하금";
    ctx.fillText(footLine, 76, 1160);
    ctx.fillStyle = "rgba(255,217,143,.9)";
    ctx.font = "800 26px " + F;
    ctx.fillText("sw391011-png.github.io/wedding", 76, 1212);
    ctx.fillStyle = "rgba(255,255,255,.4)";
    ctx.font = "600 21px " + F;
    ctx.fillText("2026 공개 시세 참고 · 재미로 보는 판정", 76, 1256);

    return c;
  }

  function roundRect(ctx, x, y, w, h, r) {
    if (w < 0) w = 0;
    r = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function saveCard() {
    if (!lastResult) return;
    try {
      var c = drawCard(lastResult);
      c.toBlob(function (blob) {
        if (!blob) { toast("카드를 만들지 못했어요. 다시 시도해 주세요."); return; }
        var url = URL.createObjectURL(blob);
        var a = document.createElement("a");
        a.href = url;
        a.download = "축의금-판정-" + lastResult.amount + "만원.png";
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        setTimeout(function () { URL.revokeObjectURL(url); }, 4000);
        toast("결과 카드를 저장했어요 🖼️");
      }, "image/png");
    } catch (e) {
      toast("카드 저장이 이 브라우저에서 막혔어요.");
    }
  }

  /* ── 공유 배너 (?s=) ──────────────────────────────────── */
  var PAST = [0, 5, 10, 15, 20, 30, 50];
  function decodeScenario() {
    var q = new URLSearchParams(location.search);
    var s = q.get("s");
    if (!s || s.length !== 7 || !/^\d{7}$/.test(s)) return null;
    var ri = +s[0], ii = +s[1], ai = +s[2], vi = +s[3], cm = s[4] === "1", pi = +s[5], bi = +s[6];
    var rels = Object.keys(REL), ints = Object.keys(INT), atts = Object.keys(ATT), vens = Object.keys(VENUE), buds = Object.keys(BUDGET);
    if (ri >= rels.length || ii >= ints.length || ai >= atts.length || vi >= vens.length || pi >= PAST.length || bi >= buds.length) return null;
    var scen = { rel: rels[ri], intimacy: ints[ii], att: atts[ai], venue: vens[vi], cheongmo: cm, past: PAST[pi], budget: buds[bi] };
    var amt = Number(q.get("m"));
    return { scen: scen, amount: isFinite(amt) && amt >= 5 && amt <= 90 ? Math.round(amt) : null };
  }

  function showBanner(info) {
    var r = compute(info.scen, info.amount || null);
    var own = compute(info.scen);
    var friendAmt = info.amount || own.amount;
    if (info.amount) {
      $("sbMain").textContent = "친구는 " + friendAmt + "만 원 — " + r.grade.name;
      var gap = own.amount - friendAmt;
      $("sbSub").textContent = describe(r) + (own.condition && own.condition.active ? " · 내 조건 반영 추천은 " : " · 이 조건 추천은 ") + own.amount + "만 원" +
        (gap === 0 ? " (딱 맞음)" : gap > 0 ? " (친구가 " + gap + "만 원 적게)" : " (친구가 " + Math.abs(gap) + "만 원 많게)") +
        " · 너라면?";
    } else {
      $("sbMain").textContent = "친구 판정 · " + friendAmt + "만 원 — " + r.grade.name;
      $("sbSub").textContent = describe(r) + " · \"" + r.oneLine + "\"  너라면 얼마?";
    }
    $("shareBanner").hidden = false;

    $("sbSame").addEventListener("click", function () {
      state = Object.assign({}, info.scen);
      markChip("relChips", state.rel);
      markChip("intChips", state.intimacy);
      markChip("attChips", state.att);
      markChip("venueChips", state.venue);
      markChip("pastChips", String(state.past));
      markChip("budgetChips", state.budget);
      $("cheongmo").checked = !!state.cheongmo;
      judged = true;
      setStepDone();
      render(compute(state), true);
      $("shareBanner").hidden = true;
      history.replaceState(null, "", location.pathname);
      $("result").scrollIntoView({ behavior: "smooth", block: "start" });
    });
    $("sbMine").addEventListener("click", function () {
      $("shareBanner").hidden = true;
      history.replaceState(null, "", location.pathname);
      $("formArea").scrollIntoView({ behavior: "smooth", block: "start" });
    });
  }

  /* ── 테마 ─────────────────────────────────────────────── */
  function initTheme() {
    var btn = $("themeBtn");
    var saved = null;
    try { saved = localStorage.getItem("wedding-theme"); } catch (e) {}
    if (saved === "dark" || saved === "light") document.documentElement.setAttribute("data-theme", saved);
    function sync() {
      var dark = document.documentElement.getAttribute("data-theme") === "dark" ||
        (!document.documentElement.getAttribute("data-theme") && window.matchMedia("(prefers-color-scheme: dark)").matches);
      btn.querySelector(".theme-ico").textContent = dark ? "☀️" : "🌙";
      btn.querySelector(".theme-txt").textContent = dark ? "라이트" : "다크";
      btn.setAttribute("aria-pressed", dark ? "true" : "false");
      btn.setAttribute("aria-label", dark ? "라이트 모드로 바꾸기" : "다크 모드로 바꾸기");
    }
    sync();
    btn.addEventListener("click", function () {
      var dark = document.documentElement.getAttribute("data-theme") === "dark" ||
        (!document.documentElement.getAttribute("data-theme") && window.matchMedia("(prefers-color-scheme: dark)").matches);
      var next = dark ? "light" : "dark";
      document.documentElement.setAttribute("data-theme", next);
      try { localStorage.setItem("wedding-theme", next); } catch (e) {}
      sync();
    });
  }


  /* ── 실제 송금 분포 비교 ───────────────────────────────── */
  function updateDist(amount) {
    var box = $("distCard"); if (!box) return;
    var bucket = amount <= 7 ? 5 : amount <= 14 ? 10 : 0;
    box.querySelectorAll(".dist-row").forEach(function (row) {
      var f = row.querySelector(".dist-fill");
      row.classList.toggle("is-mine", Number(f.getAttribute("data-amt")) === bucket);
    });
    var mine = $("distMine");
    var diff = round1(amount - DIST.avg);
    var cmp = diff === 0 ? "평균과 같아요" : (diff > 0 ? "평균보다 " + Math.abs(diff) + "만 원 높아요" : "평균보다 " + Math.abs(diff) + "만 원 낮아요");
    var txt;
    if (bucket === 5) txt = "실제 송금에서 5만 원은 42.3%로 가장 흔한 금액이에요. 내 판정 " + amount + "만 원은 이 구간에 들어요.";
    else if (bucket === 10) txt = "실제 송금에서 10만 원은 39.7%로 두 번째로 흔한 금액이에요. 내 판정 " + amount + "만 원은 이 구간에 들어요.";
    else txt = "20만 원 이상은 전체의 약 18%예요. 내 판정 " + amount + "만 원은 상위 약 18% 구간이에요.";
    if (mine) mine.textContent = txt + " 실제 송금 평균 11.7만 원 기준으로는 " + cmp + ".";
  }

  /* ── 장례·돌잔치 모드 ─────────────────────────────────── */
  var EV = {
    funeral: {
      title: "장례 부의금은 얼마가 무난할까요?",
      kicker: "🕯️ 장례 부의금",
      lead: "관계와 조문 여부로 부의금 범위를 알려드려요.",
      rels: {
        family:   { emoji: "👪", label: "친척·가족",     min: 10, typ: 20, max: 30, why: "직계 가족은 30~100만 원, 친척은 10~20만 원대가 흔해요." },
        friend:   { emoji: "💛", label: "친한 친구",     min: 10, typ: 10, max: 20, why: "친한 친구는 10만 원, 각별하면 20만 원까지 내요." },
        work:     { emoji: "💼", label: "직장 동료·상사", min: 5,  typ: 10, max: 10, why: "직장 동료는 5~10만 원대가 흔해요." },
        neighbor: { emoji: "🏘️", label: "지인·이웃",     min: 5,  typ: 5,  max: 10, why: "알고 지내는 정도라면 5만 원이 무난해요." },
        brief:    { emoji: "🤝", label: "얼굴만 아는 사이", min: 3, typ: 5, max: 5, why: "오래된 인연이 아니면 3~5만 원으로 충분해요." }
      },
      atts: {
        meal:   { label: "조문 + 식사", mult: 1, note: "빈소에 가서 식사까지 해요." },
        visit:  { label: "조문만", mult: 1, note: "식사 전에 인사하고 나와요." },
        absent: { label: "직접 못 감(계좌·대신)", mult: 0.8, note: "대신 전달·계좌 송금이면 0.8배로 계산했어요." }
      }
    },
    dol: {
      title: "돌잔치 축의금은 얼마가 무난할까요?",
      kicker: "🎈 돌잔치 축의금",
      lead: "첫돌은 식사 여부보다 관계가 금액을 크게 좌우해요.",
      rels: {
        family:   { emoji: "👪", label: "친척·가족",     min: 10, typ: 20, max: 30, why: "가까운 친척은 20만 원 이상, 금반지(1돈 40~60만 원) 선물도 흔해요." },
        friend:   { emoji: "💛", label: "친한 친구",     min: 5,  typ: 10, max: 10, why: "친한 친구는 5~10만 원대가 흔해요." },
        work:     { emoji: "💼", label: "직장 동료",     min: 5,  typ: 5,  max: 10, why: "직장 동료는 5만 원이 무난해요." },
        neighbor: { emoji: "🏘️", label: "지인·이웃",     min: 5,  typ: 5,  max: 5,  why: "알고 지내는 정도라면 5만 원이면 충분해요." }
      },
      atts: {
        meal:   { label: "참석 + 식사", mult: 1, note: "식사까지 하면 1인 식대를 감안해요." },
        visit:  { label: "참석만", mult: 0.9, note: "식사는 안 해도 자리는 잡아요." },
        absent: { label: "불참(마음만)", mult: 0.8, note: "못 가면 0.8배로 계산했어요." }
      }
    }
  };
  var EV_CONV = [3, 5, 7, 10, 15, 20, 30, 50, 70, 100];
  function evRound(v) {
    var best = EV_CONV[0];
    for (var i = 0; i < EV_CONV.length; i++) {
      if (Math.abs(Math.log(EV_CONV[i] / v)) < Math.abs(Math.log(best / v))) best = EV_CONV[i];
    }
    return best;
  }
  var estate = { ev: "wedding", rel: "", att: "" };
  function computeEv() {
    var d = EV[estate.ev], r = d.rels[estate.rel], a = d.atts[estate.att];
    var mn = evRound(r.min * a.mult), ty = evRound(r.typ * a.mult), mx = evRound(r.max * a.mult);
    if (mn > ty) mn = ty; if (mx < ty) mx = ty;
    return { ev: estate.ev, relLabel: r.label, attLabel: a.label, attNote: a.note, min: mn, typ: ty, max: mx, why: r.why };
  }
  function renderEv(res) {
    var box = $("evResult"); box.hidden = false;
    $("evHeadline").textContent = res.ev === "funeral" ? "부의금은 이 정도가 무난해요" : "돌잔치 축의금은 이 정도가 무난해요";
    $("evBig").textContent = String(res.typ);
    $("evRange").textContent = "최소 " + res.min + "만 · 적정 " + res.typ + "만 · 여유 " + res.max + "만 원";
    $("evGrade").textContent = res.relLabel;
    $("evDesc").textContent = res.attLabel;
    $("evLine").textContent = res.ev === "funeral"
      ? (estate.att === "absent" ? "직접 못 가면 계좌로 조의금을 보내고, 조문·위로 문자를 꼭 남겨요." : "흰 봉투 앞면에 '賻儀' 또는 '조의금', 뒷면에 보내는 사람 이름을 적어요.")
      : "돌잔치에서는 현금과 함께 '○○의 첫돌을 축하해요' 한 줄이면 충분해요.";
    var bd = $("evBd"); bd.innerHTML = "";
    function row(k, v, cls) { var li = document.createElement("li"); if (cls) li.className = cls; var a = document.createElement("span"); a.className = "bd-k"; a.textContent = k; var b = document.createElement("span"); b.className = "bd-v"; b.textContent = v; li.appendChild(a); li.appendChild(b); bd.appendChild(li); }
    row("관계", res.relLabel);
    row("참석", res.attLabel + (res.attNote ? " · " + res.attNote : ""));
    row("관행 기준", res.min + " / " + res.typ + " / " + res.max + "만 원");
    row("최종 추천", res.typ + "만 원", "total");
  }
  function buildEvPanel(ev) {
    var d = EV[ev];
    $("evKicker").textContent = d.kicker;
    $("evTitle").textContent = d.title;
    $("evLead").textContent = d.lead;
    estate.rel = ""; estate.att = "";
    var rb = $("evRelChips"); rb.innerHTML = "";
    Object.keys(d.rels).forEach(function (k) {
      var b = document.createElement("button"); b.type = "button"; b.className = "chip"; b.setAttribute("role", "radio"); b.setAttribute("aria-checked", "false"); b.setAttribute("data-v", k);
      b.innerHTML = '<span class="c-emoji" aria-hidden="true">' + d.rels[k].emoji + '</span><span class="c-label">' + d.rels[k].label + '</span>';
      rb.appendChild(b);
    });
    var ab = $("evAttChips"); ab.innerHTML = "";
    Object.keys(d.atts).forEach(function (k) {
      var b = document.createElement("button"); b.type = "button"; b.className = "chip"; b.setAttribute("role", "radio"); b.setAttribute("aria-checked", "false"); b.setAttribute("data-v", k);
      b.innerHTML = '<span class="c-label">' + d.atts[k].label + '</span>';
      ab.appendChild(b);
    });
    $("evResult").hidden = true;
    $("evNote").textContent = "관계와 참석 여부만 고르면 바로 나와요.";
    $("evNote").classList.remove("is-warn");
  }
  function setEv(ev) {
    estate.ev = ev === "funeral" ? "funeral" : ev === "dol" ? "dol" : "wedding";
    var tabs = { wedding: $("evWedding"), funeral: $("evFuneral"), dol: $("evDol") };
    Object.keys(tabs).forEach(function (k) { var t = tabs[k]; if (!t) return; t.classList.toggle("is-on", k === estate.ev); t.setAttribute("aria-selected", k === estate.ev ? "true" : "false"); });
    document.querySelectorAll("#formArea > *").forEach(function (el) { if (el.classList.contains("ev-tabs")) return; el.hidden = true; });
    if (estate.ev === "wedding") {
      document.querySelectorAll("#formArea > *").forEach(function (el) { if (el.classList.contains("ev-tabs")) return; el.hidden = false; });
      $("evPanel").hidden = true;
      $("result").hidden = !judged;
      if (judged && window.WeddingCondition) render(compute(state), false);
      return;
    }
    $("result").hidden = true;
    $("evPanel").hidden = false;
    buildEvPanel(estate.ev);
  }
  function initEvMode() {
    if (!$("evPanel")) return;
    ["evWedding", "evFuneral", "evDol"].forEach(function (id) {
      var b = $(id); if (!b) return;
      b.addEventListener("click", function () { setEv(id === "evWedding" ? "wedding" : id === "evFuneral" ? "funeral" : "dol"); });
    });
    function bindBox(boxId, key) {
      var box = $(boxId); if (!box) return;
      box.addEventListener("click", function (e) {
        var chip = e.target.closest(".chip"); if (!chip) return;
        box.querySelectorAll(".chip").forEach(function (c) { c.setAttribute("aria-checked", "false"); });
        chip.setAttribute("aria-checked", "true");
        estate[key] = chip.getAttribute("data-v");
      });
    }
    bindBox("evRelChips", "rel"); bindBox("evAttChips", "att");
    $("evBtn").addEventListener("click", function () {
      if (!estate.rel || !estate.att) {
        var n = $("evNote"); n.textContent = !estate.rel ? "먼저 어떤 사이인지 골라 주세요." : "참석은 어떻게 하는지 골라 주세요."; n.classList.add("is-warn"); return;
      }
      $("evNote").textContent = "금액을 판정했어요."; $("evNote").classList.remove("is-warn");
      renderEv(computeEv());
      $("evResult").scrollIntoView({ behavior: "smooth", block: "start" });
    });
  }

  /* ── 받은 축의금 장부 · 답례 제안 (localStorage) ──────────── */
  var LG_KEY = "wedding-gift-ledger-v1";
  function lgLoad() { try { var a = JSON.parse(localStorage.getItem(LG_KEY) || "[]"); return Array.isArray(a) ? a : []; } catch (e) { return []; } }
  function lgStore(a) { try { localStorage.setItem(LG_KEY, JSON.stringify(a.slice(0, 100))); } catch (e) {} }
  function lgReply(amt) {
    var base = amt < 5 ? 5 : amt;
    var conv = [3, 5, 7, 10, 15, 20, 30, 50, 70, 100, 150, 200];
    var best = conv[0];
    for (var i = 0; i < conv.length; i++) { if (Math.abs(conv[i] - base) < Math.abs(best - base)) best = conv[i]; }
    var same = (best === Math.round(amt));
    return { amt: best, same: same, plus: same ? Math.min(conv[conv.indexOf(best) + 1] || best + 10, best + 10) : best };
  }
  function lgRender() {
    var list = $("lgList"); if (!list) return;
    var items = lgLoad();
    list.innerHTML = "";
    if (!items.length) {
      var p = document.createElement("li"); p.className = "lg-empty";
      p.textContent = "아직 기록이 없어요. 결혼식·돌잔치·장례 때 받은 금액을 위에서 추가해 보세요.";
      list.appendChild(p);
    }
    var sumIn = 0, sumOut = 0;
    items.forEach(function (it) {
      var rep = lgReply(it.amt); sumIn += it.amt; sumOut += rep.amt;
      var li = document.createElement("li"); li.className = "lg-item";
      var nm = document.createElement("b"); nm.textContent = it.name || "이름 없음";
      var ev = document.createElement("span"); ev.textContent = (it.event || "경조사") + (it.date ? " · " + it.date : "");
      var am = document.createElement("span"); am.className = "lg-amt"; am.textContent = "받은 " + it.amt + "만 원";
      var del = document.createElement("button"); del.type = "button"; del.className = "lg-del"; del.textContent = "삭제"; del.setAttribute("data-id", it.id); del.setAttribute("aria-label", (it.name || "기록") + " 삭제");
      var rp = document.createElement("span"); rp.className = "lg-reply";
      rp.textContent = "→ 답례 제안: " + rep.amt + "만 원 (" + (rep.same ? "받은 금액과 같게, 조금 더 얹으려면 " + rep.plus + "만 원" : "받은 금액에 맞춘 관례 금액") + ")";
      li.appendChild(nm); li.appendChild(ev); li.appendChild(am); li.appendChild(del); li.appendChild(rp);
      list.appendChild(li);
    });
    var sm = $("lgSummary");
    if (sm) sm.textContent = items.length ? "기록 " + items.length + "건 · 받은 합계 " + Math.round(sumIn * 10) / 10 + "만 원 · 앞으로 답례 예상 " + Math.round(sumOut * 10) / 10 + "만 원" : "";
  }
  function initLedger() {
    var add = $("lgAdd"); if (!add) return;
    var dt = $("lgDate"); if (dt && !dt.value) { var nd = new Date(); var p2 = function (n) { return (n < 10 ? "0" : "") + n; }; dt.value = nd.getFullYear() + "-" + p2(nd.getMonth() + 1) + "-" + p2(nd.getDate()); }
    add.addEventListener("click", function () {
      var name = ($("lgName").value || "").trim();
      var amt = Number($("lgAmt").value) || 0;
      if (!name) { toast("보낸 사람 이름을 적어 주세요"); $("lgName").focus(); return; }
      if (amt <= 0) { toast("받은 금액을 만 원 단위로 적어 주세요"); $("lgAmt").focus(); return; }
      var items = lgLoad();
      items.unshift({ id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6), name: name.slice(0, 24), event: $("lgEvent").value, amt: Math.round(amt * 10) / 10, date: $("lgDate").value || "" });
      lgStore(items); lgRender();
      $("lgName").value = ""; $("lgAmt").value = "";
      toast("받은 축의금 장부에 추가했어요 📒");
    });
    $("lgList").addEventListener("click", function (e) {
      var b = e.target.closest(".lg-del"); if (!b) return;
      lgStore(lgLoad().filter(function (it) { return it.id !== b.getAttribute("data-id"); }));
      lgRender(); toast("기록을 삭제했어요");
    });
    lgRender();
  }

  /* ── 시작 ─────────────────────────────────────────────── */
  function init() {
    initTheme();
    initForm();
    initEvMode();
    initLedger();
    $("judgeBtn").addEventListener("click", judge);
    $("cardBtn").addEventListener("click", saveCard);
    $("copyLinkBtn").addEventListener("click", function () {
      copyText(buildText("group")).then(function (ok) {
        toast(ok ? "판결 링크를 복사했어요. 단톡방에 붙여넣으세요 🗳️" : "복사가 막혔어요. 주소창의 링크를 복사해 주세요.");
      });
    });
    $("kakaoBtn").addEventListener("click", function () {
      copyText(buildText("kakao") + "\n" + shareUrl()).then(function (ok) {
        toast(ok ? "카톡용 문구를 복사했어요 💬" : "복사가 막혔어요.");
      });
    });
    $("threadBtn").addEventListener("click", function () {
      copyText(buildText("thread")).then(function (ok) {
        toast(ok ? "스레드 문구를 복사했어요 🧵" : "복사가 막혔어요.");
      });
    });
    $("shareBtn").addEventListener("click", function () {
      if (!lastResult) return;
      var data = { title: "축의금 판정소", text: buildText("group"), url: shareUrl() };
      if (navigator.canShare && navigator.canShare({ url: shareUrl() })) {
        navigator.share(data).catch(function () {});
      } else {
        copyText(buildText("group") + "\n" + shareUrl());
        toast("공유 문구를 복사했어요.");
      }
    });
    $("againBtn").addEventListener("click", function () {
      $("formArea").scrollIntoView({ behavior: "smooth", block: "start" });
    });

    var info = decodeScenario();
    if (info) showBanner(info);
    document.addEventListener("judge:recalculate", function () {
      if (judged && estate.ev === "wedding" && state.rel && state.intimacy && state.att && state.venue) render(compute(state), false);
    });
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
