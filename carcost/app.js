/* ==========================================================================
   카체크 — app.js
   상태·입력·렌더링·차트(SVG/HTML). 외부 라이브러리 없이 동작합니다.
   ========================================================================== */
(function () {
  "use strict";

  var F = window.CarData.FUELS;
  var NOTE = window.CarData.FUEL_NOTE;
  var C = window.CarCalc;
  var nf = new Intl.NumberFormat("ko-KR");
  var STORE = "carcost.v1";

  var $ = function (sel, root) { return (root || document).querySelector(sel); };
  var $$ = function (sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); };

  /* ---------- 숫자 포맷 ---------- */
  function krw(n) {
    n = Math.round(Number(n) || 0);
    if (Math.abs(n) < 10000) return nf.format(n) + "원";
    if (Math.abs(n) >= 100000000) {
      var eok = Math.floor(Math.abs(n) / 100000000);
      var rest = Math.round((Math.abs(n) % 100000000) / 10000);
      return (n < 0 ? "-" : "") + eok + "억" + (rest ? " " + nf.format(rest) + "만원" : "원");
    }
    var m = Math.floor(Math.abs(n) / 10000);
    var r = Math.abs(n) % 10000;
    return (n < 0 ? "-" : "") + nf.format(m) + "만" + (r ? " " + nf.format(r) + "원" : "원");
  }
  function man(n) { return nf.format(Math.round((Number(n) || 0) / 10000)) + "만원"; }
  function manNum(n) { return nf.format(Math.round((Number(n) || 0) / 10000)); }
  function pct(n, digits) { return (Number(n) * 100).toFixed(digits == null ? 0 : digits) + "%"; }
  function shortWon(n) {
    n = Math.round(Number(n) || 0);
    if (n >= 100000000) return (n / 100000000).toFixed(1).replace(/\.0$/, "") + "억";
    if (n >= 1000000) return (n / 10000).toFixed(0) + "만";
    if (n >= 10000) return (n / 10000).toFixed(1).replace(/\.0$/, "") + "만";
    return nf.format(n);
  }

  /* ---------- 상태 ---------- */
  function hydrate(src, def) {
    var out = Object.assign({}, def);
    if (src && typeof src === "object") {
      Object.keys(def).forEach(function (k) {
        if (src[k] !== undefined && typeof src[k] === typeof def[k]) out[k] = src[k];
      });
      if (typeof src.model === "string") out.model = src.model;
    }
    return out;
  }

  var saved = null;
  try { saved = JSON.parse(localStorage.getItem(STORE) || "null"); } catch (e) { saved = null; }

  /* ── URL 조건 읽기 (?mode=calc&a_price=2000&...) ── */
  function readCarFromParams(p, pre) {
    var def = pre === "b" ? window.CarData.DEFAULT_B : window.CarData.DEFAULT_A;
    var obj = hydrate(null, def);
    var any = false;
    ["type", "cls", "fuel", "price", "cc", "age", "eff", "fp", "km", "ins", "maint", "park", "down", "months", "rate", "fee", "resadj", "sellPrice", "regYear"].forEach(function (k) {
      var key = pre + "_" + k;
      if (!p.has(key)) return;
      any = true;
      var raw = p.get(key);
      if (typeof def[k] === "number") { var n = Number(raw); if (isFinite(n)) obj[k] = n; }
      else obj[k] = raw;
    });
    ["loan", "vat"].forEach(function (k) {
      var key = pre + "_" + k;
      if (!p.has(key)) return;
      any = true;
      obj[k] = p.get(key) === "1";
    });
    if (p.has(pre + "_model")) { obj.model = p.get(pre + "_model"); any = true; }
    return any ? obj : null;
  }
  function readStateFromUrl() {
    var p;
    try { p = new URLSearchParams(location.search); } catch (e) { return null; }
    if (!p.has("mode") && !p.has("a_price")) return null;
    var a = readCarFromParams(p, "a") || hydrate(saved && saved.a, window.CarData.DEFAULT_A);
    var b = readCarFromParams(p, "b") || hydrate(saved && saved.b, window.CarData.DEFAULT_B);
    return {
      mode: p.get("mode") === "compare" ? "compare" : "calc",
      tab: p.get("tab") === "b" ? "b" : "a",
      horizon: Number(p.get("h")) === 3 ? 3 : 5,
      a: a, b: b
    };
  }

  var urlState = readStateFromUrl();
  var state = urlState || {
    mode: saved && saved.mode === "compare" ? "compare" : "calc",
    tab: saved && saved.tab === "b" ? "b" : "a",
    horizon: saved && (saved.horizon === 3 || saved.horizon === 5) ? saved.horizon : 5,
    a: hydrate(saved && saved.a, window.CarData.DEFAULT_A),
    b: hydrate(saved && saved.b, window.CarData.DEFAULT_B)
  };
  state.a.model = (state.a && typeof state.a.model === "string" && state.a.model) ? state.a.model : "아반떼 1.6 신차";
  state.b.model = (state.b && typeof state.b.model === "string" && state.b.model) ? state.b.model : "쏘나타 2.0 2021";

  /* ── URL 조건 쓰기 ── */
  function stateQuery() {
    var p = new URLSearchParams();
    p.set("mode", state.mode);
    if (state.mode === "compare") p.set("tab", state.tab);
    p.set("h", String(state.horizon));
    ["a", "b"].forEach(function (pre) {
      var c = state[pre];
      ["type", "cls", "fuel", "price", "cc", "age", "eff", "fp", "km", "ins", "maint", "park", "down", "months", "rate", "fee", "resadj", "sellPrice", "regYear"].forEach(function (k) {
        if (c[k] !== undefined && c[k] !== null && c[k] !== "") p.set(pre + "_" + k, String(c[k]));
      });
      p.set(pre + "_loan", c.loan ? "1" : "0");
      p.set(pre + "_vat", c.vat ? "1" : "0");
      if (c.model) p.set(pre + "_model", c.model);
    });
    return p.toString();
  }
  function syncUrl() {
    try { history.replaceState(null, "", location.pathname + "?" + stateQuery() + location.hash); } catch (e) {}
  }
  function shareCalcUrl() { return location.origin + location.pathname + "?" + stateQuery(); }

  function carOf(key) { return state[key]; }
  function currentKey() { return state.mode === "compare" ? state.tab : "a"; }
  function currentCar() { return carOf(currentKey()); }

  function save() {
    syncUrl();
    try {
      localStorage.setItem(STORE, JSON.stringify({ mode: state.mode, tab: state.tab, horizon: state.horizon, a: state.a, b: state.b }));
      var flag = $("#savedFlag");
      if (flag) { flag.classList.remove("is-pulse"); void flag.offsetWidth; flag.classList.add("is-pulse"); }
    } catch (e) { /* 저장 불가 시 조용히 넘어감 */ }
  }

  /* ---------- 요소 ---------- */
  var paneA = $('[data-car-pane="a"]');
  var paneB = $('[data-car-pane="b"]');
  var resultPanel = $("#resultPanel");
  var inputPanel = $("#inputPanel");
  var stickyBar = $("#stickyBar");

  /* B 패널은 A 패널을 복제해 같은 구조·이벤트를 씁니다. */
  if (paneB && paneA) paneB.innerHTML = paneA.innerHTML;

  function paneOf(key) { return key === "a" ? paneA : paneB; }
  function field(key, name) { return $('[data-field="' + name + '"]', paneOf(key)); }
  function allFields(key, name) { return $$('[data-field="' + name + '"]', paneOf(key)); }

  /* ---------- 표시 이름 ---------- */
  function displayName(car) {
    if (car.model) return car.model;
    var t = car.type === "new" ? "신차" : "중고 " + (Number(car.age) || 0) + "년";
    var f = F[car.fuel] ? F[car.fuel].label : "가솔린";
    var cc = car.fuel === "ev" ? "" : " " + nf.format(Number(car.cc) || 0) + "cc";
    return t + " · " + f + cc;
  }
  function typeLabel(car) { return car.type === "new" ? "신차" : "중고차"; }

  /* ---------- 입력 동기화 ---------- */
  function syncPane(key) {
    var car = carOf(key);
    var p = paneOf(key);
    if (!p) return;
    var price = field(key, "price");
    if (price && document.activeElement !== price) price.value = nf.format(Number(car.price) || 0);
    ["cc", "age", "eff", "fp", "km", "ins", "maint", "park", "down", "rate", "fee", "resadj", "sellPrice"].forEach(function (n) {
      var el = field(key, n);
      if (el && document.activeElement !== el) el.value = car[n];
    });
    var sellHint = $("[data-sell-hint]", p);
    if (sellHint) {
      var autoResale = C.resaleValue(Object.assign({}, car, { sellPrice: 0 }), 5);
      sellHint.textContent = Number(car.sellPrice) > 0
        ? "직접 입력한 " + man(Number(car.sellPrice) * 10000) + "을 5년 뒤 예상 판매가로 씁니다(3년은 비례 적용)."
        : "0이면 잔존가치 곡선으로 자동 계산합니다. 현재 5년 뒤 약 " + man(autoResale) + ".";
    }
    var months = field(key, "months");
    if (months) months.value = String(car.months);
    var loan = field(key, "loan");
    if (loan) loan.checked = !!car.loan;
    var vat = field(key, "vat");
    if (vat) vat.checked = !!car.vat;

    $$("[data-set]", p).forEach(function (b) {
      var name = b.getAttribute("data-set");
      var val = b.getAttribute("data-val");
      var active = String(car[name]) === val;
      b.classList.toggle("is-active", active);
      b.setAttribute("aria-pressed", active ? "true" : "false");
    });

    var loanFields = $("[data-loan-fields]", p);
    if (loanFields) loanFields.hidden = !car.loan;

    var ccField = $("[data-cc-field]", p);
    if (ccField) ccField.hidden = car.fuel === "ev";

    var ageInput = field(key, "age");
    if (ageInput) {
      ageInput.disabled = car.type === "new";
      ageInput.closest(".stepper") && ageInput.closest(".stepper").classList.toggle("is-disabled", car.type === "new");
    }
    $$("[data-step='age']", p).forEach(function (b) { b.disabled = car.type === "new"; });

    var effUnit = $("[data-eff-unit]", p);
    var effSuffix = $("[data-eff-suffix]", p);
    var priceUnit = $("[data-price-unit]", p);
    var priceSuffix = $("[data-price-suffix]", p);
    var fuelNote = $("[data-fuel-note]", p);
    if (effUnit) effUnit.textContent = F[car.fuel].unit;
    if (effSuffix) effSuffix.textContent = F[car.fuel].unit;
    if (priceUnit) priceUnit.textContent = F[car.fuel].priceUnit;
    if (priceSuffix) priceSuffix.textContent = F[car.fuel].priceUnit;
    if (fuelNote) fuelNote.textContent = NOTE[car.fuel];

    var vatLabel = $("[data-vat-label]", p);
    if (vatLabel) vatLabel.textContent = car.vat ? "부가세 포함" : "실거래가";
    var priceHint = $(".price-field .hint", p);
    if (priceHint) priceHint.textContent = car.type === "new"
      ? "신차는 부가세 포함 출고가를 넣으세요. 취득세는 부가세를 뺀 공급가액에 7%"
      : "중고차는 실제 구입가를 넣으세요. 취득세는 실거래가·시가표준액 중 큰 금액 기준";

    var range = $('[data-range="km"]', p);
    if (range) {
      range.value = car.km;
      var fill = ((Number(car.km) - 3000) / (50000 - 3000)) * 100;
      range.style.setProperty("--fill", Math.max(0, Math.min(100, fill)) + "%");
    }

    // 요약 문구
    var sumBasic = $('[data-summary="basic"]', p);
    if (sumBasic) sumBasic.textContent = displayName(car) + " · " + man(Number(car.price) * 10000);
    var sumDrive = $('[data-summary="drive"]', p);
    if (sumDrive) sumDrive.textContent = "연 " + nf.format(car.km) + "km · " + F[car.fuel].label + " " + nf.format(car.fp) + F[car.fuel].priceUnit;
    var sumCare = $('[data-summary="care"]', p);
    if (sumCare) sumCare.textContent = "보험 " + car.ins + "만 + 정비 " + car.maint + "만원/년";
    var sumLoan = $('[data-summary="loan"]', p);
    if (sumLoan) sumLoan.textContent = car.loan ? "월 " + krw(C.loan(car).monthly) + " · " + car.months + "개월" : "미적용";

    // 인라인 계산
    var acq = C.acquisition(car);
    var acqNote = $("[data-acq-note]", p);
    if (acqNote) {
      var red = acq.reduction > 0 ? " · 감면 " + man(acq.reduction) : (car.fuel === "ev" && Number(car.regYear) === 2027 ? " · 2027년 등록 · 현행법 기준 감면 미반영" : "");
      acqNote.innerHTML = "취득세 <b>" + man(acq.payable) + "</b>" + red + " · 실구매가 <b>" + man(Number(car.price) * 10000 + acq.payable + Number(car.fee) * 10000) + "</b>";
    }
    var fuelNoteLine = $("[data-fuel-note-line]", p);
    if (fuelNoteLine) {
      var fy = C.fuelAnnual(car);
      var per100 = car.eff > 0 ? (100 / car.eff * car.fp) : 0;
      fuelNoteLine.innerHTML = "연료비 <b>약 " + man(fy) + "/년</b> · 100km당 <b>" + nf.format(Math.round(per100)) + "원</b>";
    }
    var loanNote = $("[data-loan-note]", p);
    if (loanNote && car.loan) {
      var l = C.loan(car);
      loanNote.innerHTML = "월 납입 <b>" + krw(l.monthly) + "</b> · 총 이자 <b>" + man(l.totalInterest) + "</b>";
    }
  }

  function syncAll() {
    syncPane("a");
    syncPane("b");
    updateTabs();
  }

  function updateTabs() {
    var la = $('[data-car-tab-label="a"]');
    var lb = $('[data-car-tab-label="b"]');
    if (la) la.textContent = typeLabel(state.a) + " · " + nf.format(state.a.price) + "만";
    if (lb) lb.textContent = typeLabel(state.b) + " · " + nf.format(state.b.price) + "만";
    var qa = $('[data-quicklabel="a"]');
    if (qa) qa.textContent = typeLabel(state.a);
    $$("[data-car-tab]").forEach(function (b) {
      var on = b.getAttribute("data-car-tab") === state.tab;
      b.classList.toggle("is-active", on);
      b.setAttribute("aria-selected", on ? "true" : "false");
    });
    $$("[data-car-pane]").forEach(function (p) {
      p.hidden = state.mode === "compare" ? p.getAttribute("data-car-pane") !== state.tab : p.getAttribute("data-car-pane") !== "a";
    });
  }

  function setMode(mode, silent) {
    state.mode = mode === "compare" ? "compare" : "calc";
    if (state.mode === "calc") state.tab = "a";
    $$(".mode-btn").forEach(function (b) {
      var on = b.getAttribute("data-mode") === state.mode;
      b.classList.toggle("is-active", on);
      b.setAttribute("aria-selected", on ? "true" : "false");
    });
    var single = $('[data-preset-block="single"]');
    var pair = $('[data-preset-block="pair"]');
    if (single) single.hidden = state.mode !== "calc";
    if (pair) pair.hidden = state.mode !== "compare";
    var tabs = $(".car-tabs");
    if (tabs) tabs.hidden = state.mode !== "compare";
    updateTabs();
    render();
    save();
    if (state.mode === "compare" && !silent) scrollToCalc();
  }

  function scrollToCalc() {
    var el = $("#calculator");
    if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  /* ---------- 이벤트 ---------- */
  function bindPane(key) {
    var p = paneOf(key);
    if (!p) return;
    var car = carOf(key);

    // 가격
    var price = field(key, "price");
    if (price) {
      price.addEventListener("input", function () {
        var digits = price.value.replace(/[^\d]/g, "").slice(0, 6);
        car.price = digits ? Number(digits) : 0;
        updateTabs(); syncPane(key); render(); save();
      });
      price.addEventListener("focus", function () {
        price.value = car.price ? String(car.price) : "";
        try { price.select(); } catch (e) {}
        price.dataset.armed = "1";
      });
      price.addEventListener("mouseup", function (e) {
        if (price.dataset.armed === "1") { e.preventDefault(); price.dataset.armed = ""; }
      });
      price.addEventListener("keydown", function () { price.dataset.armed = ""; });
      price.addEventListener("blur", function () { price.value = nf.format(Number(car.price) || 0); });
    }

    // 숫자 필드
    ["cc", "age", "eff", "fp", "km", "ins", "maint", "park", "down", "rate", "fee", "resadj", "sellPrice"].forEach(function (name) {
      var el = field(key, name);
      if (!el) return;
      el.addEventListener("input", function () {
        var v = el.value === "" ? 0 : Number(el.value);
        if (!isFinite(v)) v = 0;
        car[name] = v;
        if (name === "cc" || name === "age" || name === "eff") car.model = "";
        if (name === "km") {
          var range = $('[data-range="km"]', p);
          if (range) {
            range.value = Math.max(3000, Math.min(50000, v));
            range.style.setProperty("--fill", Math.max(0, Math.min(100, ((v - 3000) / 47000) * 100)) + "%");
          }
        }
        syncPane(key);
        render(); save();
      });
      el.addEventListener("focus", function () {
        try { el.select(); } catch (e) {}
        el.dataset.armed = "1";
      });
      el.addEventListener("mouseup", function (e) {
        if (el.dataset.armed === "1") { e.preventDefault(); el.dataset.armed = ""; }
      });
      el.addEventListener("keydown", function () { el.dataset.armed = ""; });
      el.addEventListener("blur", function () {
        if (el.value === "") { el.value = 0; car[name] = 0; }
      });
    });

    var months = field(key, "months");
    if (months) months.addEventListener("change", function () { car.months = Number(months.value); render(); save(); });

    var loan = field(key, "loan");
    if (loan) loan.addEventListener("change", function () {
      car.loan = loan.checked;
      var lf = $("[data-loan-fields]", p);
      if (lf) lf.hidden = !car.loan;
      syncPane(key); render(); save();
    });

    var vat = field(key, "vat");
    if (vat) vat.addEventListener("change", function () { car.vat = vat.checked; syncPane(key); render(); save(); });

    $$("[data-set]", p).forEach(function (btn) {
      btn.addEventListener("click", function () {
        var name = btn.getAttribute("data-set");
        var val = btn.getAttribute("data-val");
        if (car[name] === val) return;
        if (name === "type") {
          car.type = val;
          if (val === "new") { car.age = 0; car.fee = 10; car.vat = true; }
          else { if (!car.age) car.age = 4; car.fee = 15; car.vat = false; }
        } else if (name === "cls") {
          car.cls = val;
          if (val === "compact" && car.cc > 1000) car.cc = 998;
          if (val === "normal" && car.cc <= 1000) car.cc = 1598;
        } else if (name === "fuel") {
          car.fuel = val;
          car.fp = F[val].price;
          car.eff = F[val].eff;
          if (val === "ev") car.cc = 0;
          else if (!car.cc) car.cc = 1598;
        } else if (name === "regYear") {
          car.regYear = Number(val) === 2027 ? 2027 : 2026;
        }
        car.model = "";
        syncPane(key); render(); save();
      });
    });

    $$("[data-step='age']", p).forEach(function (b) {
      b.addEventListener("click", function () {
        var d = Number(b.getAttribute("data-dir"));
        car.age = Math.max(0, Math.min(20, (Number(car.age) || 0) + d));
        car.model = "";
        syncPane(key); render(); save();
      });
    });

    var range = $('[data-range="km"]', p);
    if (range) range.addEventListener("input", function () {
      car.km = Number(range.value);
      var el = field(key, "km");
      if (el) el.value = car.km;
      range.style.setProperty("--fill", Math.max(0, Math.min(100, ((car.km - 3000) / 47000) * 100)) + "%");
      syncPane(key); render(); save();
    });

    $$(".acc-btn", p).forEach(function (btn) {
      btn.addEventListener("click", function () {
        var acc = btn.closest(".acc");
        var open = acc.classList.toggle("is-open");
        btn.setAttribute("aria-expanded", open ? "true" : "false");
      });
    });
  }

  function syncSummaries(key) {
    var car = carOf(key);
    var p = paneOf(key);
    if (!p) return;
    var el = $('[data-summary="drive"]', p);
    if (el) el.textContent = "연 " + nf.format(car.km) + "km · " + F[car.fuel].label + " " + nf.format(car.fp) + F[car.fuel].priceUnit;
  }

  /* ---------- 프리셋 ---------- */
  function presetChip(item, kind) {
    var b = document.createElement("button");
    b.type = "button";
    b.className = "preset-chip";
    b.innerHTML = '<span class="tag">' + item.tag + "</span><b>" + item.name + "</b><small>" + item.sub + "</small>";
    b.addEventListener("click", function () {
      if (kind === "pair") {
        state.a = hydrate(item.a, window.CarData.DEFAULT_A);
        state.b = hydrate(item.b, window.CarData.DEFAULT_B);
        var nA = item.name.split(" vs ")[0].replace(/^신차\s*/, "");
        var nB = (item.name.split(" vs ")[1] || "비교 차량").replace(/^중고\s*/, "");
        state.a.model = item.a.label || nA;
        state.b.model = item.b.label || nB;
        state.tab = "a";
        setMode("compare", true);
        syncAll(); render(); save(); scrollToCalc();
        toast("비교 예시를 불러왔어요");
      } else {
        state.a = hydrate(item.data, window.CarData.DEFAULT_A);
        state.a.model = item.name;
        state.tab = "a";
        if (state.mode === "compare") state.mode = "calc";
        setMode(state.mode, true);
        syncAll(); render(); save(); scrollToCalc();
        toast("예시를 불러왔어요");
      }
    });
    return b;
  }

  function renderPresets() {
    var single = $('[data-presets="single"]');
    var pair = $('[data-presets="pair"]');
    if (single) single.innerHTML = "";
    if (pair) pair.innerHTML = "";
    window.CarData.PRESETS.forEach(function (p) { if (single) single.appendChild(presetChip(p, "single")); });
    window.CarData.PAIRS.forEach(function (p) { if (pair) pair.appendChild(presetChip(p, "pair")); });
  }

  /* ---------- 결과 렌더 ---------- */
  var COLORS = {
    fuel: "#e9972b",
    ins: "#2455e6",
    tax: "#0e8c7d",
    care: "#6b7686",
    interest: "#8a63c9",
    dep: "#223a5e",
    acq: "#2455e6",
    run: "#e9972b"
  };

  function costParts(car, r, years) {
    return [
      { key: "fuel", name: "연료비", value: r.fuelYear, color: COLORS.fuel },
      { key: "ins", name: "보험료", value: r.insYear, color: COLORS.ins },
      { key: "tax", name: "자동차세", value: r.taxAvg, color: COLORS.tax },
      { key: "care", name: "정비·주차", value: r.maintYear + r.parkYear, color: COLORS.care },
      { key: "interest", name: "할부 이자", value: r.interestPeriod / years, color: COLORS.interest }
    ];
  }

  function renderSummary() {
    var box = $("#resSummary");
    if (!box) return;
    if (state.mode === "compare") {
      var A = C.compute(state.a, 5);
      var B = C.compute(state.b, 5);
      var diff = B.tco - A.tco;
      var cheaper = diff > 0 ? "a" : "b";
      box.innerHTML =
        '<div class="res-summary">' +
          '<div class="rs-label"><i></i>5년 총소유비용 비교</div>' +
          '<div class="rs-main"><strong>' + krw(Math.abs(diff)) + '</strong><span>차이</span></div>' +
          '<p class="rs-caption">' + (diff === 0 ? "두 차량의 5년 총소유비용이 같습니다." : (cheaper === "a" ? "A" : "B") + "가 " + (cheaper === "a" ? "B" : "A") + "보다 5년에 " + krw(Math.abs(diff)) + " 적게 듭니다.") + "</p>" +
          '<div class="rs-grid">' +
            '<div class="rs-cell"><span>A · ' + typeLabel(state.a) + "</span><b>" + manNum(A.tco) + "<em>만원</em></b></div>" +
            '<div class="rs-cell"><span>B · ' + typeLabel(state.b) + "</span><b>" + manNum(B.tco) + "<em>만원</em></b></div>" +
          "</div>" +
        "</div>";
      return;
    }
    var car = state.a;
    var r5 = C.compute(car, 5);
    var runMonth = r5.monthlyRun;
    var caption = "5년 월평균 · " + (r5.loan.on ? "할부 이자 포함" : "할부 이자 없음") + " · 차량 원금 제외 · 연 " + krw(r5.monthlyRun * 12);
    if (r5.loan.on) caption += '<br>할부 원리금 포함 5년 월평균 <b>' + krw(r5.monthlyCash) + "</b>";
    var badge = "";
    if (r5.acq.reduction > 0) {
      badge = '<span class="rs-badge">' + r5.acq.reason + ' 적용 · ' + r5.acq.until + "까지</span>";
    } else if (car.fuel === "ev" && Number(car.regYear) === 2027) {
      badge = '<span class="rs-badge">2027년 등록 · 현행법 기준 감면 미반영</span>';
    }
    box.innerHTML =
      '<div class="res-summary">' +
        '<div class="rs-label"><i></i>매달 나가는 실질 유지비</div>' +
        '<div class="rs-main"><strong>' + nf.format(Math.round(runMonth)) + "</strong><span>원 / 월</span></div>" +
        '<p class="rs-caption">' + caption + "</p>" +
        '<div class="rs-grid">' +
          '<div class="rs-cell"><span>실구매가</span><b>' + manNum(r5.purchaseCost) + "<em>만원</em></b></div>" +
          '<div class="rs-cell"><span>5년 총소유비용</span><b>' + manNum(r5.tco) + "<em>만원</em></b></div>" +
        "</div>" + badge +
      "</div>";
  }

  function renderReceipt() {
    var box = $("#resReceipt");
    if (!box) return;
    if (state.mode === "compare") { box.innerHTML = ""; return; }
    var car = state.a;
    var r = C.compute(car, 5);
    var acq = r.acq;
    var total = r.purchaseCost;
    var denom = total || 1;
    var pPrice = r.price / denom * 100;
    var pTax = acq.payable / denom * 100;
    var pFee = r.fee / denom * 100;
    var redLine = acq.reduction > 0
      ? '<div class="quote-line discount"><span class="qname">' + acq.reason.replace(/ \(.*\)/, "") + '</span><span class="qdots"></span><span class="qval">− ' + man(acq.reduction) + "</span></div>"
      : "";
    box.innerHTML =
      '<div class="res-block">' +
        '<div class="res-block-head"><h4>실구매가 영수증</h4><span>차값 + 세금 + 등록비</span></div>' +
        '<div class="quote-lines">' +
          '<div class="quote-line"><span class="qname">차량 가격</span><span class="qdots"></span><span class="qval">' + man(r.price) + "</span></div>" +
          '<div class="quote-line"><span class="qname">취득세 <small>(' + pct(acq.rate) + ")</small></span><span class=\"qdots\"></span><span class=\"qval\">" + man(acq.gross) + "</span></div>" +
          redLine +
          '<div class="quote-line"><span class="qname">등록·이전 부대비용</span><span class="qdots"></span><span class="qval">' + man(r.fee) + "</span></div>" +
          '<div class="quote-line total"><span class="qname">실구매가</span><span class="qdots"></span><span class="qval">' + krw(total) + "</span></div>" +
        "</div>" +
        '<div class="price-deco">' +
          '<div class="deco-bar" role="img" aria-label="실구매가 중 차량가, 취득세, 등록비 비율">' +
            '<span class="seg-price" style="width:' + pPrice + '%"></span>' +
            '<span class="seg-tax" style="width:' + pTax + '%"></span>' +
            '<span class="seg-fee" style="width:' + pFee + '%"></span>' +
          "</div>" +
          '<div class="deco-legend"><span><i style="background:' + COLORS.dep + '"></i>차량가 ' + Math.round(pPrice) + '%</span><span><i style="background:' + COLORS.acq + '"></i>취득세 ' + pTax.toFixed(1) + '%</span><span><i style="background:' + COLORS.run + '"></i>등록비 ' + pFee.toFixed(1) + '%</span></div>' +
          '<p class="deco-tax-note">과세표준 ' + man(acq.taxable) + " (" + (car.vat ? "부가세 제외" : "입력가 기준") + ") · " + (car.type === "new" ? "신차 공급가액 기준" : "중고차는 실거래가·시가표준액 중 큰 금액") + "</p>" +
        "</div>" +
      "</div>";
  }

  function renderDonut() {
    var box = $("#resDonut");
    if (!box) return;
    if (state.mode === "compare") { box.innerHTML = ""; return; }
    var car = state.a;
    var r = C.compute(car, 5);
    var parts = costParts(car, r, 5);
    var total = parts.reduce(function (s, p) { return s + Math.max(0, p.value); }, 0);
    var R = 64, CIRC = 2 * Math.PI * R, offset = 0;
    var rings = "";
    if (total <= 0) {
      rings = '<circle cx="84" cy="84" r="' + R + '" stroke="#ecebe4" stroke-dasharray="' + CIRC + ' 0"></circle>';
    } else {
      parts.forEach(function (p) {
        var v = Math.max(0, p.value);
        if (v <= 0) return;
        var len = CIRC * (v / total);
        var gap = len > 8 ? 2.2 : 0;
        rings += '<circle cx="84" cy="84" r="' + R + '" stroke="' + p.color + '" stroke-dasharray="' + Math.max(0, len - gap) + " " + (CIRC - Math.max(0, len - gap)) + '" stroke-dashoffset="' + (-offset) + '"></circle>';
        offset += len;
      });
    }
    var legend = parts.filter(function (p) { return p.value > 0; }).map(function (p) {
      var share = total > 0 ? p.value / total : 0;
      return '<div class="paylist-row"><i class="paylist-dot" style="background:' + p.color + '"></i><span class="paylist-name">' + p.name + '</span><span class="paylist-dots"></span><span class="paylist-val">' + man(p.value) + '</span><span class="paylist-pct">' + Math.round(share * 100) + '%</span></div>';
    }).join("");

    box.innerHTML =
      '<div class="res-block">' +
        '<div class="res-block-head"><h4>월 유지비 구성</h4><span>5년 연평균 비용 (이자 포함 시 1회)' + "" + "</span></div>" +
        '<div class="donut-wrap">' +
          '<div class="donut" role="img" aria-label="월 유지비 구성 도넛 차트">' +
            '<svg viewBox="0 0 168 168">' + rings + "</svg>" +
            '<div class="donut-center"><span>월 유지비</span><b>' + nf.format(Math.round(total / 12)) + '</b><em>원 / 월</em></div>' +
          "</div>" +
          '<div class="paylist">' + legend + "</div>" +
        "</div>" +
      "</div>";
  }

  function renderTco() {
    var box = $("#resTco");
    if (!box) return;
    if (state.mode === "compare") { box.innerHTML = ""; return; }
    var car = state.a;
    var years = state.horizon;
    var r = C.compute(car, years);
    var r3 = C.compute(car, 3);
    var r5 = C.compute(car, 5);
    var segs = [
      { name: "감가상각", value: r.depreciation, color: COLORS.dep },
      { name: "취득세·등록", value: r.acqTotal, color: COLORS.acq },
      { name: "유지비", value: r.runYear * years, color: COLORS.run },
      { name: "할부 이자", value: r.interestPeriod, color: COLORS.interest }
    ];
    var total = r.tco;
    var cursor = 0;
    var bars = segs.map(function (s) {
      var w = total > 0 ? Math.max(0, s.value / total * 100) : 0;
      var rect = '<rect x="' + cursor.toFixed(3) + '" y="0" width="' + w.toFixed(3) + '" height="16" fill="' + s.color + '"><title>' + s.name + " " + man(s.value) + "</title></rect>";
      cursor += w;
      return rect;
    }).join("");
    var legend = segs.filter(function (s) { return s.value > 0; }).map(function (s) {
      return '<div><i style="background:' + s.color + '"></i>' + s.name + "<b>" + man(s.value) + "</b></div>";
    }).join("");
    box.innerHTML =
      '<div class="res-block">' +
        '<div class="res-block-head"><h4>총소유비용 (TCO)</h4>' +
          '<div class="horizon-tabs" role="tablist" aria-label="기간">' +
            '<button type="button" data-horizon="3" class="' + (years === 3 ? "is-active" : "") + '" role="tab" aria-selected="' + (years === 3) + '">3년</button>' +
            '<button type="button" data-horizon="5" class="' + (years === 5 ? "is-active" : "") + '" role="tab" aria-selected="' + (years === 5) + '">5년</button>' +
          "</div>" +
        "</div>" +
        '<div class="tco-total"><strong>' + man(total) + "</strong><span>월 " + krw(total / (years * 12)) + "<br>" + years + "년 · " + years * 12 + "개월</span></div>" +
        '<p class="tco-both"><span>3년 <b>' + man(r3.tco) + "</b></span><span>5년 <b>" + man(r5.tco) + '</b></span><em>감가·세금·유지비 모두 포함</em></p>' +
        '<svg class="stack-bar" viewBox="0 0 100 16" preserveAspectRatio="none" role="img" aria-label="TCO 구성: 감가, 취득세, 유지비, 이자">' + bars + "</svg>" +
        '<div class="stack-legend">' + legend + "</div>" +
        '<div class="tco-foot">' +
          '<div><span>' + years + "년 뒤 예상 시세" + (r.resaleManual ? " <em>직접 입력</em>" : "") + "</span><b>" + man(r.resale) + " <small>(" + pct(r.resaleRate) + ")</small></b></div>" +
          '<div class="accent"><span>감가로 사라지는 돈</span><b>' + man(r.depreciation) + "</b></div>" +
        "</div>" +
        (r.remainingLoan > 0 ? '<p class="tco-note">기간 종료 시 할부 잔액: ' + man(r.remainingLoan) + "</p>" : "") +
        '<p class="tco-note">TCO = 차량가 + 취득세·등록비 + ' + years + "년 유지비 + 이자 − 예상 매각가. 할부 원금은 차량가에 포함되어 중복 계산하지 않습니다. 매각 시 남은 대출원금은 별도 상환해야 하며, 이 계산의 비용에는 중복 가산하지 않습니다.</p>" +
      "</div>";

    $$("[data-horizon]", box).forEach(function (b) {
      b.addEventListener("click", function () {
        state.horizon = Number(b.getAttribute("data-horizon"));
        render(); save();
      });
    });
  }

  function renderInsight() {
    var box = $("#resInsight");
    if (!box) return;
    if (state.mode === "compare") { box.innerHTML = ""; return; }
    var car = state.a;
    var r = C.compute(car, 5);
    var parts = costParts(car, r, 5).filter(function (p) { return p.value > 0; }).sort(function (a, b) { return b.value - a.value; });
    var top = parts[0];
    var runTotal = r.runYear * 5;
    var text;
    if (r.depreciation > runTotal) {
      text = "5년 동안 가장 크게 나가는 돈은 <b>감가상각 " + man(r.depreciation) + "</b>입니다. 같은 기간 유지비 총액(" + man(runTotal) + ")보다 큽니다.";
    } else if (top) {
      var share = top.value / parts.reduce(function (s, p) { return s + p.value; }, 0);
      text = "5년 유지비·이자 " + man(runTotal + r.interestPeriod) + " 중 <b>" + top.name + "</b>가 <b>" + pct(share) + "</b>로 가장 큽니다.";
    } else {
      text = "입력값을 조금 더 채우면 비용 구조가 보입니다.";
    }
    if (r.loan.on) {
      text += " 할부 이자로 " + man(r.interestPeriod) + "을 더 내고, 원리금까지 포함한 5년 월평균 지출은 " + krw(r.monthlyCash) + "입니다.";
    } else if (car.fuel === "ev") {
      text += " 전기차 자동차세는 차령과 무관하게 연 13만원입니다.";
    } else if (r.acq.reduction > 0) {
      text += " 취득세 " + man(r.acq.reduction) + " 감면이 적용됐습니다.";
    }
    box.innerHTML = '<div class="res-block"><div class="insight"><span class="insight-ico">!</span><p>' + text + "</p></div></div>";
  }

  function renderCompare() {
    var box = $("#resCompare");
    if (!box) return;
    if (state.mode !== "compare") { box.innerHTML = ""; return; }

    var A3 = C.compute(state.a, 3), A5 = C.compute(state.a, 5);
    var B3 = C.compute(state.b, 3), B5 = C.compute(state.b, 5);
    var diff5 = B5.tco - A5.tco;
    var diff3 = B3.tco - A3.tco;
    var max5 = Math.max(A5.tco, B5.tco) || 1;
    var max3 = Math.max(A3.tco, B3.tco) || 1;
    var winIsB = diff5 < 0;
    var winner = diff5 === 0 ? "동일" : (winIsB ? "B" : "A");
    var winnerCar = winIsB ? state.b : state.a;
    var saveAmt = Math.abs(diff5);
    var win3 = Math.abs(diff3) < 10000 ? "" : (diff3 < 0 ? "B" : "A");
    var line3 = win3
      ? "3년까지는 " + win3 + "가 " + krw(Math.abs(diff3)) + " 저렴합니다."
      : "3년 기준으로는 두 차의 차이가 거의 없습니다.";

    var drivers = [
      { name: "감가상각", v: B5.depreciation - A5.depreciation },
      { name: "취득세·등록", v: B5.acqTotal - A5.acqTotal },
      { name: "유지비", v: B5.runYear * 5 - A5.runYear * 5 },
      { name: "할부 이자", v: B5.interestPeriod - A5.interestPeriod }
    ].sort(function (a, b) { return Math.abs(b.v) - Math.abs(a.v); });
    var d1 = drivers[0], d2 = drivers[1];
    var driverText = "";
    if (Math.abs(d1.v) >= 10000) {
      var part1 = "B는 " + d1.name + "에서 " + man(Math.abs(d1.v)) + (d1.v > 0 ? " 더 쓰고" : " 덜 쓰고");
      if (Math.abs(d2.v) >= 10000) {
        driverText = part1 + ", " + d2.name + "에서는 " + man(Math.abs(d2.v)) + (d2.v > 0 ? " 더 씁니다" : " 덜 씁니다");
      } else {
        driverText = part1.replace(" 쓰고", " 씁니다");
      }
      driverText += diff5 === 0 ? ". 5년 총액은 동일합니다." : ". 그래서 5년 총액은 " + winner + "가 " + man(saveAmt) + " 적습니다.";
    }

    function stackRow(car, r, years, max, letter, cls) {
      var segs = [
        { v: r.depreciation, c: COLORS.dep },
        { v: r.acqTotal, c: COLORS.acq },
        { v: r.runYear * years, c: COLORS.run },
        { v: r.interestPeriod, c: COLORS.interest }
      ];
      var cursor = 0;
      var bars = segs.filter(function (x) { return x.v > 0; }).map(function (x) {
        var w = x.v / max * 100;
        var rect = '<rect x="' + cursor.toFixed(3) + '" y="0" width="' + w.toFixed(3) + '" height="16" fill="' + x.c + '"></rect>';
        cursor += w;
        return rect;
      }).join("");
      return '<div class="cmp-stack-row">' +
        '<div class="cbr-label"><span><b class="cmp-letter ' + cls + '">' + letter + "</b>" + displayName(car) + "</span><span>" + man(r.tco) + "</span></div>" +
        '<svg class="stack-bar" viewBox="0 0 100 16" preserveAspectRatio="none" role="img" aria-label="A와 B의 총소유비용 구성">' + bars + "</svg></div>";
    }

    function card(car, r5, cls, letter) {
      return '<div class="cmp-card ' + cls + '">' +
        '<span class="cmp-tag">' + letter + " · " + typeLabel(car) + "</span>" +
        '<span class="cmp-name" title="' + displayName(car) + '">' + displayName(car) + "</span>" +
        '<span class="cmp-price">' + man(r5.price) + " · " + (car.fuel === "ev" ? "전기" : nf.format(car.cc) + "cc") + "</span>" +
        '<div class="cmp-main"><strong>' + manNum(r5.monthlyRun) + '<span style="font-size:10px;font-weight:600;color:var(--muted)">만원/월</span></strong><span>월 실질 유지비</span></div>' +
        '<div class="cmp-rows">' +
          "<div><span>실구매가</span><b>" + man(r5.purchaseCost) + "</b></div>" +
          "<div><span>5년 TCO</span><b>" + man(r5.tco) + "</b></div>" +
          "<div><span>5년 뒤 시세</span><b>" + man(r5.resale) + "</b></div>" +
        "</div>" +
      "</div>";
    }

    var legendRows = [
      { name: "감가상각", a: A5.depreciation, b: B5.depreciation, c: COLORS.dep },
      { name: "취득세·등록", a: A5.acqTotal, b: B5.acqTotal, c: COLORS.acq },
      { name: "5년 유지비", a: A5.runYear * 5, b: B5.runYear * 5, c: COLORS.run },
      { name: "할부 이자", a: A5.interestPeriod, b: B5.interestPeriod, c: COLORS.interest }
    ].filter(function (x) { return x.a > 0 || x.b > 0; }).map(function (x) {
      return "<div><i style=\"background:" + x.c + '"></i>' + x.name + "<b>" + man(x.a) + " / " + man(x.b) + "</b></div>";
    }).join("");

    box.innerHTML =
      '<div class="res-block">' +
        '<div class="res-block-head"><h4>나란히 비교</h4><span>A ' + typeLabel(state.a) + " · B " + typeLabel(state.b) + "</span></div>" +
        '<div class="compare-grid">' + card(state.a, A5, "is-a", "A") + card(state.b, B5, "is-b", "B") + "</div>" +
        '<div class="cmp-stacks">' +
          '<div class="cmp-horizon">5년 총소유비용 구성</div>' +
          stackRow(state.a, A5, 5, max5, "A", "is-a") +
          stackRow(state.b, B5, 5, max5, "B", "is-b") +
        "</div>" +
        '<div class="stack-legend">' + legendRows + "</div>" +
        '<p class="cmp-note">막대는 두 차 중 큰 TCO를 100%로 그린 구성 비교이고, 앞 숫자가 A, 뒤 숫자가 B입니다.</p>' +
        '<div class="cmp-bars">' +
          '<div class="cmp-bar-row">' +
            '<div class="cbr-label"><span>3년 총소유비용</span><span>A ' + man(A3.tco) + " · B " + man(B3.tco) + "</span></div>" +
            '<div class="cmp-bar"><span class="bar-a" style="width:' + (A3.tco / max3 * 100) + '%"></span></div>' +
            '<div class="cmp-bar" style="margin-top:3px"><span class="bar-b" style="width:' + (B3.tco / max3 * 100) + '%"></span></div>' +
          "</div>" +
        "</div>" +
        '<p class="cmp-note">' + line3 + "</p>" +
        '<div class="cmp-win"><span>' + (diff5 === 0 ? "5년 비용 동일" : winner + " · " + typeLabel(winnerCar) + "를 고르면 5년에") + '</span><strong>' + (diff5 === 0 ? "0원 차이" : krw(saveAmt) + " 절약") + '</strong><small>월 평균 ' + krw(saveAmt / 60) + ' 차이 · 5년 기준</small></div>' +
        (driverText ? '<p class="cmp-note">차이를 보면 ' + driverText + "</p>" : "") +
        '<p class="cmp-note">TCO는 차량가·취득세·유지비·이자에서 예상 매각가를 뺀 값입니다. 두 차의 주행거리·유가는 각각 입력값을 씁니다.</p>' +
      "</div>";
  }

  function renderHero() {
    var r = C.compute(state.a, 5);
    var name = $("#hrName"), purchase = $("#hrPurchase"), monthly = $("#hrMonthly"), tco = $("#hrTco"), lines = $("#hrLines");
    if (name) name.textContent = displayName(state.a);
    if (purchase) purchase.textContent = man(r.purchaseCost);
    if (monthly) monthly.textContent = man(r.monthlyRun);
    if (tco) tco.textContent = man(r.tco);
    if (lines) {
      var red = r.acq.reduction > 0
        ? '<div class="rl"><span>취득세 감면</span><b style="color:#0e8c7d">− ' + man(r.acq.reduction) + "</b></div>"
        : "";
      lines.innerHTML =
        '<div class="rl"><span>차량 가격</span><b>' + man(r.price) + "</b></div>" +
        '<div class="rl"><span>취득세</span><b>' + man(r.acq.payable) + "</b></div>" + red +
        '<div class="rl"><span>등록 부대비용</span><b>' + man(r.fee) + "</b></div>";
    }
  }

  function renderSticky() {
    if (!stickyBar) return;
    var m = $("#sbMonthly"), s = $("#sbSub");
    if (state.mode === "compare") {
      var A = C.compute(state.a, 5), B = C.compute(state.b, 5);
      var diff = B.tco - A.tco;
      var win = diff > 0 ? "A" : "B";
      if (m) m.textContent = krw(Math.abs(diff));
      if (s) s.textContent = diff === 0 ? "5년 TCO · 동일" : "5년 TCO · " + win + "가 더 저렴";
    } else {
      var r = C.compute(state.a, 5);
      if (m) m.textContent = krw(r.monthlyRun);
      if (s) s.textContent = "실구매가 " + man(r.purchaseCost);
    }
  }

  /* ---------- 월급 대비 부담률 (중고차 월 실부담 계산기에서 옮겨 옴) ---------- */
  var SALARY_KEY = "carcost_salary_v1";
  function readSalary() {
    var v = 0;
    try { v = Number(localStorage.getItem(SALARY_KEY)) || 0; } catch (e) { v = 0; }
    return v > 0 ? v : 0;
  }
  function renderSalary() {
    var wrap = $("#resSalary"), input = $("#salaryIn"), out = $("#salaryOut");
    if (!wrap || !input || !out) return;
    if (state.mode === "compare") { wrap.hidden = true; return; }
    wrap.hidden = false;
    var salaryMan = Number(input.value) || 0;
    if (!(salaryMan > 0)) {
      out.innerHTML = "월급을 넣으면 차에 드는 돈이 월급의 몇 %인지 알려 드려요.";
      return;
    }
    var r5 = C.compute(state.a, 5);
    var monthly = r5.loan.on ? r5.monthlyCash : r5.monthlyRun;
    var ratio = monthly / (salaryMan * 10000);
    var band, tip;
    if (ratio > 0.35) { band = "위험 구간"; tip = "지금 조건이면 여유 자금이 거의 남지 않아요."; }
    else if (ratio > 0.25) { band = "빡빡한 구간"; tip = "월급의 20%(" + krw(salaryMan * 10000 * 0.2) + ") 안쪽을 목표로 잡아 보세요."; }
    else if (ratio > 0.15) { band = "적정 구간"; tip = "이 선을 지키면 저축할 여지가 남아요."; }
    else { band = "여유 구간"; tip = "남는 돈은 보험·정비비 인상에 대비해 모아 두세요."; }
    out.innerHTML = "매달 " + krw(monthly) + (r5.loan.on ? "(할부 원리금 포함)" : "") +
      "은 월급의 <b>" + pct(ratio, 1) + "</b>예요. <b>" + band + "</b>이에요. " + tip;
  }
  (function initSalary() {
    var input = $("#salaryIn");
    if (!input) return;
    var v = readSalary();
    if (v) input.value = String(v);
    input.addEventListener("input", function () {
      var n = Number(input.value) || 0;
      try { if (n > 0) localStorage.setItem(SALARY_KEY, String(n)); else localStorage.removeItem(SALARY_KEY); } catch (e) {}
      renderSalary();
    });
  })();

  function render() {
    renderSummary();
    renderSalary();
    renderReceipt();
    renderDonut();
    renderTco();
    renderInsight();
    renderCompare();
    renderHero();
    renderSticky();
  }

  /* ---------- 토스트 ---------- */
  var toastEl = null, toastTimer = null;
  function toast(msg, actionLabel, action) {
    if (!toastEl) {
      toastEl = document.createElement("div");
      toastEl.className = "toast";
      toastEl.setAttribute("role", "status");
      document.body.appendChild(toastEl);
    }
    toastEl.innerHTML = "<span>" + msg + "</span>";
    if (actionLabel) {
      var b = document.createElement("button");
      b.type = "button";
      b.textContent = actionLabel;
      b.style.cssText = "margin-left:10px;border:0;background:rgba(255,255,255,.18);color:#fff;font:inherit;font-weight:700;padding:3px 8px;border-radius:6px;cursor:pointer";
      b.addEventListener("click", function () { action && action(); hideToast(); });
      toastEl.appendChild(b);
    }
    toastEl.classList.add("is-shown");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(hideToast, actionLabel ? 6000 : 2200);
  }
  function hideToast() { if (toastEl) toastEl.classList.remove("is-shown"); }

  /* ---------- 초기화 ---------- */
  $("#resetBtn") && $("#resetBtn").addEventListener("click", function () {
    var prev = { a: Object.assign({}, state.a), b: Object.assign({}, state.b), mode: state.mode, horizon: state.horizon };
    state.a = hydrate(null, window.CarData.DEFAULT_A);
    state.b = hydrate(null, window.CarData.DEFAULT_B);
    state.a.model = "아반떼 1.6 신차";
    state.b.model = "쏘나타 2.0 2021";
    state.mode = "calc"; state.tab = "a"; state.horizon = 5;
    setMode("calc", true); syncAll(); render(); save();
    toast("처음 상태로 되돌렸어요", "되돌리기", function () {
      state.a = prev.a; state.b = prev.b; state.mode = prev.mode; state.horizon = prev.horizon;
      setMode(prev.mode, true); syncAll(); render(); save();
    });
  });

  /* 모드 */
  $$(".mode-btn").forEach(function (b) {
    b.addEventListener("click", function () { setMode(b.getAttribute("data-mode"), false); });
  });

  /* 차량 탭 */
  $$("[data-car-tab]").forEach(function (b) {
    b.addEventListener("click", function () {
      state.tab = b.getAttribute("data-car-tab");
      updateTabs(); render(); save();
    });
  });

  /* 히어로 퀵 칩 */
  $$("[data-quick]").forEach(function (b) {
    b.addEventListener("click", function () {
      var q = b.getAttribute("data-quick");
      if (q.indexOf("preset:") === 0) {
        var id = q.split(":")[1];
        var item = window.CarData.PRESETS.filter(function (p) { return p.id === id; })[0];
        if (item) {
          state.a = hydrate(item.data, window.CarData.DEFAULT_A);
          state.a.model = item.name;
          state.mode = "calc"; state.tab = "a";
          setMode("calc", true); syncAll(); render(); save(); scrollToCalc();
          toast(item.name + " 예시를 불러왔어요");
        }
      } else if (q === "mode:compare") {
        setMode("compare", false);
      }
    });
  });

  /* 스티키 바 */
  $("#sbBtn") && $("#sbBtn").addEventListener("click", function () {
    resultPanel && resultPanel.scrollIntoView({ behavior: "smooth", block: "start" });
  });

  function updateStickyVisibility() {
    if (!stickyBar || !resultPanel) return;
    if (window.innerWidth > 899) { stickyBar.classList.remove("is-shown"); return; }
    if (document.body.classList.contains("is-typing")) { stickyBar.classList.remove("is-shown"); return; }
    var rect = resultPanel.getBoundingClientRect();
    var show = window.scrollY > 320 && rect.top > window.innerHeight - 110;
    stickyBar.classList.toggle("is-shown", show);
  }
  window.addEventListener("scroll", updateStickyVisibility, { passive: true });
  window.addEventListener("resize", updateStickyVisibility);

  document.addEventListener("focusin", function (e) {
    if (e.target.matches("input, select, textarea")) {
      document.body.classList.add("is-typing");
      updateStickyVisibility();
    }
  });
  document.addEventListener("focusout", function (e) {
    if (e.target.matches("input, select, textarea")) {
      document.body.classList.remove("is-typing");
      setTimeout(updateStickyVisibility, 120);
    }
  });

  /* ---------- 조건 링크 공유 · 결과 복사 · 견적일 ---------- */
  function todayLabel() {
    var d = new Date();
    return d.getFullYear() + "." + String(d.getMonth() + 1).padStart(2, "0") + "." + String(d.getDate()).padStart(2, "0");
  }
  var rd = $("#receiptDate");
  if (rd) rd.textContent = todayLabel();

  function copyPlain(text, okMsg) {
    function fallback() {
      var ta = document.createElement("textarea");
      ta.value = text; ta.style.position = "fixed"; ta.style.opacity = "0";
      document.body.appendChild(ta); ta.select();
      var ok = false; try { ok = document.execCommand("copy"); } catch (e) {}
      ta.remove();
      toast(ok ? okMsg : "복사가 막혔어요. 주소창의 링크를 길게 눌러 복사해 주세요.");
    }
    if (navigator.clipboard && window.isSecureContext) {
      navigator.clipboard.writeText(text).then(function () { toast(okMsg); }, fallback);
    } else fallback();
  }

  function resultText() {
    var lines = ["[카체크 견적 · " + todayLabel() + "]"];
    if (state.mode === "compare") {
      var A = C.compute(state.a, 5), B = C.compute(state.b, 5);
      lines.push("A " + displayName(state.a) + ": 실구매가 " + man(A.purchaseCost) + " · 월 유지비 " + man(A.monthlyRun) + " · 5년 TCO " + man(A.tco));
      lines.push("B " + displayName(state.b) + ": 실구매가 " + man(B.purchaseCost) + " · 월 유지비 " + man(B.monthlyRun) + " · 5년 TCO " + man(B.tco));
      lines.push("5년 차이: " + man(Math.abs(B.tco - A.tco)) + (B.tco === A.tco ? " (동일)" : " (" + (B.tco > A.tco ? "A" : "B") + "가 저렴)"));
    } else {
      var car = state.a, r = C.compute(car, state.horizon), r5 = C.compute(car, 5);
      lines.push("차량: " + displayName(car) + " · " + r5.price / 10000 + "만원");
      lines.push("실구매가: " + man(r5.purchaseCost) + " (취득세 " + man(r5.acq.payable) + " + 등록비 " + man(r5.fee) + ")");
      lines.push("월 실질 유지비: " + man(r5.monthlyRun) + " (연 " + man(r5.monthlyRun * 12) + ")");
      lines.push("TCO " + state.horizon + "년: " + man(r.tco) + " · 월 " + krw(r.tco / (state.horizon * 12)));
      lines.push("3년 TCO: " + man(r5.tco > 0 ? C.compute(car, 3).tco : 0) + " · 5년 TCO: " + man(r5.tco));
      lines.push("5년 뒤 예상 시세: " + man(r5.resale) + (r5.resaleManual ? " (직접 입력)" : ""));
    }
    lines.push("조건 링크: " + shareCalcUrl());
    lines.push("sw391011-png.github.io/carcost/");
    return lines.join("\n");
  }

  $("#shareCalc") && $("#shareCalc").addEventListener("click", function () {
    copyPlain(shareCalcUrl(), "현재 조건 링크를 복사했어요. 받는 사람이 같은 조건으로 열려요.");
  });
  $("#copyCalc") && $("#copyCalc").addEventListener("click", function () {
    copyPlain(resultText(), "결과를 복사했어요.");
  });

  /* ---------- 시작 ---------- */
  renderPresets();
  bindPane("a");
  bindPane("b");
  setMode(state.mode, true);
  syncAll();
  render();
  updateStickyVisibility();

  /* PWA */
  if ("serviceWorker" in navigator && /^https?:/.test(location.protocol)) {
    window.addEventListener("load", function () {
      navigator.serviceWorker.register("./sw.js").catch(function () {});
    });
  }

  // 검증용 노출
  window.__CC = { state: state, render: render, compute: C.compute };
})();
