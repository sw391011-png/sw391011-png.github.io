/* ==========================================================================
   집체크 — app.js v1.0.0
   화면 렌더링·입력·저장만 담당합니다. 계산은 calc.js로 분리되어 있습니다.
   ========================================================================== */
(function () {
  "use strict";

  var C = window.JC_CALC;
  var D = window.JC_DATA;
  var STORE_KEY = "jipcheck.v1";
  var MAX_SAVED = 6;

  var $ = function (sel, root) { return (root || document).querySelector(sel); };
  var $$ = function (sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); };

  var state = {
    tab: "compare",
    theme: null,
    inputs: {},
    checks: {},
    stages: { pre: true, day: true, post: true },
    saved: [],
    cMode: "toMonthly",
    cTargetMode: "rent",
    bKind: "lease"
  };

  /* ------------------------------------------------------------------ */
  /* 저장                                                                */
  /* ------------------------------------------------------------------ */

  function loadState() {
    try {
      var raw = localStorage.getItem(STORE_KEY);
      if (!raw) return;
      var obj = JSON.parse(raw);
      if (!obj || typeof obj !== "object") return;
      if (obj.inputs) state.inputs = obj.inputs;
      if (obj.checks) state.checks = obj.checks;
      if (obj.stages) state.stages = Object.assign(state.stages, obj.stages);
      if (Array.isArray(obj.saved)) state.saved = obj.saved.slice(0, MAX_SAVED);
      if (obj.theme) state.theme = obj.theme;
      if (obj.tab) state.tab = obj.tab;
      if (obj.cMode) state.cMode = obj.cMode;
      if (obj.cTargetMode) state.cTargetMode = obj.cTargetMode;
      if (obj.bKind) state.bKind = obj.bKind;
    } catch (e) { /* 저장된 값이 깨져도 앱은 동작해야 합니다. */ }
  }

  function saveState() {
    try {
      localStorage.setItem(STORE_KEY, JSON.stringify({
        v: 1,
        inputs: state.inputs,
        checks: state.checks,
        stages: state.stages,
        saved: state.saved,
        theme: state.theme,
        tab: state.tab,
        cMode: state.cMode,
        cTargetMode: state.cTargetMode,
        bKind: state.bKind
      }));
    } catch (e) { /* 사생활 보호 모드 등 저장이 막힌 경우 조용히 넘어갑니다. */ }
  }

  /* ------------------------------------------------------------------ */
  /* 포맷                                                                */
  /* ------------------------------------------------------------------ */

  function num(id) {
    var el = document.getElementById(id);
    if (!el) return 0;
    return C.safeNumber(el.value);
  }
  function rate(id) {
    var el = document.getElementById(id);
    if (!el) return 0;
    var v = parseFloat(String(el.value).replace(/[^0-9.\-]/g, ""));
    return isFinite(v) ? Math.max(0, v) : 0;
  }
  function pct(v) {
    if (!isFinite(v)) return "—";
    var rounded = Math.round(v * 100) / 100;
    return (rounded % 1 === 0 ? rounded.toFixed(0) : rounded.toFixed(2).replace(/0$/, "")) + "%";
  }
  function man(v) {
    var n = Math.round(Math.abs(v));
    if (n >= 100000000) {
      var eok = n / 100000000;
      return (Math.round(eok * 10) / 10) + "억";
    }
    if (n >= 10000) {
      var m = Math.round(n / 1000) / 10;
      return m.toLocaleString("ko-KR", { minimumFractionDigits: m % 1 === 0 ? 0 : 1, maximumFractionDigits: 1 }) + "만";
    }
    return n.toLocaleString("ko-KR") + "원";
  }
  function signed(n) {
    if (Math.abs(n) < 1) return "0원";
    return (n > 0 ? "+" : "−") + C.wonShort(n).replace(/^\-/, "");
  }
  function esc(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
  }
  function koreanAmount(n) {
    n = Math.round(Math.max(0, n || 0));
    if (n === 0) return "0원";
    var eok = Math.floor(n / 100000000);
    var manv = Math.floor((n % 100000000) / 10000);
    var won = n % 10000;
    var out = "";
    if (eok) out += eok + "억";
    if (manv) out += (out ? " " : "") + manv.toLocaleString("ko-KR") + "만";
    if (won) out += (out ? " " : "") + won.toLocaleString("ko-KR") + "원";
    else out += " 원";
    return out;
  }

  /* ------------------------------------------------------------------ */
  /* 토스트·복사                                                          */
  /* ------------------------------------------------------------------ */

  var toastTimer = null;
  function toast(msg) {
    var el = $("#toast");
    if (!el) return;
    el.textContent = msg;
    el.classList.add("is-show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.classList.remove("is-show"); }, 2200);
  }

  function copyText(text, okMsg) {
    function fallback() {
      try {
        var ta = document.createElement("textarea");
        ta.value = text;
        ta.setAttribute("readonly", "");
        ta.style.position = "fixed";
        ta.style.left = "-9999px";
        document.body.appendChild(ta);
        ta.select();
        var ok = document.execCommand("copy");
        document.body.removeChild(ta);
        toast(ok ? (okMsg || "복사했어요") : "복사에 실패했어요. 길게 눌러 선택해 주세요.");
        return ok;
      } catch (e) {
        toast("복사에 실패했어요. 길게 눌러 선택해 주세요.");
        return false;
      }
    }
    if (navigator.clipboard && window.isSecureContext) {
      navigator.clipboard.writeText(text).then(function () {
        toast(okMsg || "복사했어요");
      }).catch(fallback);
      return;
    }
    fallback();
  }

  /* ------------------------------------------------------------------ */
  /* 입력 초기화·복원                                                     */
  /* ------------------------------------------------------------------ */

  var MONEY_IDS = ["jDeposit", "jLoan", "jMaint", "wDeposit", "wRent", "wMaint",
    "cDeposit", "cRent", "cAmount", "cTargetRent",
    "bDeposit", "bMonthly", "bPrice",
    "hugOfficial", "hugMarket", "hugDeposit", "hugMonthly", "hugSenior",
    "smallDeposit"];
  var RATE_IDS = ["saveRate", "jLoanRate", "cTargetRate"];

  function applyStoredInputs() {
    Object.keys(state.inputs).forEach(function (id) {
      var el = document.getElementById(id);
      if (!el) return;
      if (el.type === "checkbox") {
        el.checked = state.inputs[id] === true || state.inputs[id] === "true";
      } else if (state.inputs[id] != null && state.inputs[id] !== "") {
        el.value = state.inputs[id];
      }
    });
  }

  function formatMoneyEl(el) {
    var digits = String(el.value || "").replace(/[^0-9]/g, "");
    if (digits.length > 15) digits = digits.slice(0, 15);
    el.value = digits ? Number(digits).toLocaleString("ko-KR") : "";
  }

  function normalizeRateEl(el) {
    var v = String(el.value || "").replace(/[^0-9.]/g, "");
    var parts = v.split(".");
    if (parts.length > 2) v = parts[0] + "." + parts.slice(1).join("");
    el.value = v;
  }

  function updateReadings() {
    MONEY_IDS.forEach(function (id) {
      var read = document.getElementById(id + "Read");
      if (!read) return;
      read.textContent = koreanAmount(num(id));
    });
  }

  /* ------------------------------------------------------------------ */
  /* 탭                                                                  */
  /* ------------------------------------------------------------------ */

  var TABS = ["compare", "convert", "fee", "check"];

  function activateTab(name, opts) {
    if (TABS.indexOf(name) < 0) name = "compare";
    state.tab = name;
    TABS.forEach(function (t) {
      var tab = document.getElementById("tab-" + t);
      var panel = document.getElementById("panel-" + t);
      var on = t === name;
      if (tab) {
        tab.classList.toggle("is-active", on);
        tab.setAttribute("aria-selected", on ? "true" : "false");
        tab.tabIndex = on ? 0 : -1;
      }
      if (panel) {
        panel.hidden = !on;
        panel.classList.toggle("is-active", on);
      }
    });
    if (history.replaceState) {
      try { history.replaceState(null, "", name === "compare" ? location.pathname + location.search : "#" + name); } catch (e) { /* file:// 등에서 막혀도 동작 */ }
    }
    if (opts && opts.scroll) {
      var panel = document.getElementById("panel-" + name);
      if (panel) panel.scrollIntoView({ behavior: "smooth", block: "start" });
    }
    saveState();
  }

  /* ------------------------------------------------------------------ */
  /* 1. 전세 vs 월세                                                      */
  /* ------------------------------------------------------------------ */

  function compareInput() {
    return {
      jeonse: {
        deposit: num("jDeposit"),
        loan: num("jLoan"),
        loanRate: rate("jLoanRate"),
        maint: num("jMaint")
      },
      wolse: {
        deposit: num("wDeposit"),
        rent: num("wRent"),
        maint: num("wMaint")
      },
      saveRate: rate("saveRate"),
      includeBrokerage: $("#includeBrokerage") ? $("#includeBrokerage").checked : true,
      wolseTaxCredit: $("#wolseTaxCredit") ? $("#wolseTaxCredit").checked : false,
      taxCreditRate: $("#taxTier") ? Number($("#taxTier").value) || 0 : 0
    };
  }

  function renderCompare() {
    var input = compareInput();
    var r = C.compare(input);
    var tf = $("#taxTierField"); if (tf) tf.hidden = !($("#wolseTaxCredit") && $("#wolseTaxCredit").checked);

    if ($("#jBadge")) $("#jBadge").textContent = "월 " + man(r.jeonse.monthly);
    if ($("#wBadge")) $("#wBadge").textContent = "월 " + man(r.wolse.monthly);

    var verdict = $("#verdictCard");
    var sideLabel = r.cheaper === "jeonse" ? "전세" : (r.cheaper === "wolse" ? "월세" : "두 조건");
    var badge = r.cheaper === "same" ? "비슷해요" : sideLabel + " 유리";
    $("#verdictBadge").textContent = badge;
    $("#verdictSide").textContent = "월 실질 주거비 기준";

    if (r.cheaper === "same") {
      $("#verdictMain").textContent = "두 조건의 비용이 거의 같아요";
    } else {
      $("#verdictMain").textContent = sideLabel + "가 월 " + C.wonShort(r.verdict.absMonthly) + " 더 저렴해요";
    }

    var parts = [];
    if (r.cheaperTwoYear === "same") {
      parts.push("2년 총비용은 거의 같아요.");
    } else {
      parts.push("2년 총비용은 " + (r.cheaperTwoYear === "jeonse" ? "전세" : "월세") + "가 " + C.wonShort(r.verdict.absTwoYear) + " 저렴합니다.");
    }
    if (r.capitalDiff > 10000) {
      parts.push("전세를 택하려면 자기자금 " + C.wonShort(r.capitalDiff) + "이 더 필요합니다.");
    } else if (r.capitalDiff < -10000) {
      parts.push("월세를 택하면 보증금을 " + C.wonShort(-r.capitalDiff) + " 덜 묶을 수 있습니다.");
    }
    if (r.breakEven != null) {
      parts.push(r.breakEven < 0 ? "현재 가정에서는 대출금리가 0%여도 전세 월비용이 더 큽니다." : "대출금리가 연 " + pct(r.breakEven) + "를 넘으면 전세 월비용이 월세보다 커집니다.");
    }
    $("#verdictSub").textContent = parts.join(" ");

    verdict.className = "verdict " + (r.cheaper === "wolse" ? "is-wolse" : (r.cheaper === "same" ? "is-good" : ""));

    var foot = [];
    foot.push("<span>전세 월 <b>" + C.wonShort(r.jeonse.monthly) + "</b></span>");
    foot.push("<span>월세 월 <b>" + C.wonShort(r.wolse.monthly) + "</b></span>");
    if (r.wolse.taxCredit && r.wolse.taxCredit.monthly > 0) foot.push("<span>월세 세액공제 <b>월 " + C.wonShort(r.wolse.taxCredit.monthly) + "</b></span>");
    if (r.breakEven != null) foot.push("<span>손익분기 금리 <b>" + pct(r.breakEven) + "</b></span>");
    foot.push("<span>자기자금 <b>전세 " + C.wonShort(r.jeonse.capital) + " · 월세 " + C.wonShort(r.wolse.capital) + "</b></span>");
    $("#verdictFoot").innerHTML = foot.join("");

    /* metrics */
    var diffLabel = r.diffMonthly > 0 ? "월세가 더 저렴" : (r.diffMonthly < 0 ? "전세가 더 저렴" : "차이 없음");
    var m1 = r.cheaper === "same" ? "거의 같아요" : diffLabel;
    $("#metricGrid").innerHTML = [
      metric("월 실질 주거비 차이", C.wonShort(Math.abs(r.diffMonthly)), "전세 " + man(r.jeonse.monthly) + " · 월세 " + man(r.wolse.monthly), r.cheaper === "same" ? "" : (r.cheaper === "jeonse" ? "down" : "up")),
      metric("2년 총비용 차이", C.wonShort(Math.abs(r.diffTwoYear)), "전세 " + man(r.jeonse.twoYear) + " · 월세 " + man(r.wolse.twoYear), ""),
      metric("자기자금 차이", C.wonShort(Math.abs(r.capitalDiff)), r.capitalDiff >= 0 ? "전세가 " + man(r.capitalDiff) + " 더 필요" : "월세가 " + man(-r.capitalDiff) + " 더 필요", "")
    ].join("");

    function metric(label, value, sub, cls) {
      return '<div class="metric"><span>' + esc(label) + '</span><b class="' + cls + '">' + esc(value) + '</b><small>' + esc(sub) + '</small></div>';
    }

    /* bar chart */
    $("#barChart").innerHTML = barChart(r);

    /* stress */
    var rows = C.stressTest(input);
    $("#stressTable").innerHTML = rows.map(function (row, idx) {
      var d = row.jeonseMonthly - row.wolseMonthly;
      var tag = Math.abs(d) < 1000 ? "차이 없음" : (d > 0 ? "월세가 " + man(d) + " 저렴" : "전세가 " + man(-d) + " 저렴");
      return '<div class="stress-item' + (idx === 0 ? " is-base" : "") + '">' +
        '<div class="sr">' + (row.delta === 0 ? "현재 " : "+" + row.delta + "%p ") + pct(row.rate) + '</div>' +
        '<div class="sv">' + man(row.jeonseMonthly) + '</div>' +
        '<div class="sd ' + (d > 0 ? "bad" : "good") + '">' + esc(tag) + '</div>' +
        '</div>';
    }).join("");
    $("#rateChart").innerHTML = rateChart(input, r);

    /* table */
    var tb = $("#compareTable tbody");
    tb.innerHTML = [
      row("월 현금 지출", r.jeonse.cash + r.jeonse.maint, r.wolse.cash + r.wolse.maint, true),
      row("월 기회비용", r.jeonse.opportunity, r.wolse.opportunity, true),
      row("월세 세액공제(월 환산)", 0, r.wolse.taxCredit ? r.wolse.taxCredit.monthly : 0, true),
      row("월 실질 주거비", r.jeonse.monthly, r.wolse.monthly, true, true),
      row("중개보수(1회)", r.jeonse.brokerage.fee, r.wolse.brokerage.fee, true),
      row("2년 총비용", r.jeonse.twoYear, r.wolse.twoYear, true, true),
      row("필요 자기자금", r.jeonse.capital, r.wolse.capital, false)
    ].join("");

    function row(label, a, b, showDiff, strong) {
      var diff = a - b;
      var diffText = Math.abs(diff) < 1 ? "—" : signed(diff);
      return '<tr class="' + (strong ? "row-strong" : "") + '">' +
        '<td>' + esc(label) + '</td>' +
        '<td>' + C.won(a) + '</td>' +
        '<td>' + C.won(b) + '</td>' +
        '<td class="col-diff ' + (showDiff ? (diff > 0 ? "pos" : diff < 0 ? "neg" : "") : "") + '">' + esc(diffText) + '</td>' +
        '</tr>';
    }

    renderFairRent(input, r);
    renderHugPremium(r);
    renderSaved();
  }

  function renderFairRent(input, r) {
    var t1 = $("#fairRentTable tbody");
    var t2 = $("#breakEvenRentTable tbody");
    if (!t1 || !t2) return;
    var cap = C.LEGAL_CONFIG.conversionCapRate;
    var market = 6.0;
    t1.innerHTML = [100000000, 200000000, 300000000, 500000000].map(function (d) {
      return '<tr><td>' + C.wonShort(d) + '</td><td>' + C.won(d * (cap / 100) / 12) + '/월</td><td>' + C.won(d * (market / 100) / 12) + '/월</td></tr>';
    }).join("");

    var wOpp = r.wolse.deposit * (r.saveRate / 100) / 12;
    var baseRentEquiv = wOpp + r.wolse.maint;
    var rows = [3.0, 3.5, 4.0, 4.5, 5.0, 5.5, 6.0, 7.0];
    t2.innerHTML = rows.map(function (ratePct) {
      var next = JSON.parse(JSON.stringify(input));
      next.jeonse.loanRate = ratePct;
      var jm = C.compare(next).jeonse.monthly;
      var beRent = jm - baseRentEquiv;
      var cls = Math.abs(ratePct - r.jeonse.loanRate) < 0.01 ? ' class="row-strong"' : '';
      return '<tr' + cls + '><td>연 ' + ratePct.toFixed(1) + '%</td><td>' + C.wonShort(jm) + '</td><td>' + (beRent > 0 ? C.won(beRent) : "월세 없음") + '</td></tr>';
    }).join("");
  }

  function renderHugPremium(r) {
    var out = $("#hugPremOut");
    if (!out) return;
    var sel = $("#hugPremType");
    var rateInput = $("#hugPremRate");
    if (sel && rateInput && document.activeElement !== rateInput && !rateInput.dataset.touched) {
      rateInput.value = sel.value;
    }
    if (sel && rateInput) {
      var match = Array.prototype.some.call(sel.options, function (o) { return o.value === String(rateInput.value); });
      if (match) sel.value = String(rateInput.value);
    }
    var rate = rateInput ? C.safeNumber(rateInput.value) : 0.122;
    var h = C.hugPremium(r.jeonse.deposit, rate);
    out.innerHTML =
      '<div><dt>전세 보증금</dt><dd>' + C.won(h.deposit) + '</dd></div>' +
      '<div><dt>연 보증료 (' + h.rate + '%)</dt><dd>' + C.won(h.annual) + '</dd></div>' +
      '<div><dt>월 환산</dt><dd>' + C.won(h.monthly) + '</dd></div>' +
      '<div><dt>2년 보증료 합계</dt><dd>' + C.won(h.twoYear) + '</dd></div>' +
      '<div><dt>전세대출 한도 참고 (보증비율 80%)</dt><dd>' + C.won(h.loanLimit) + '</dd></div>';
  }

  function barChart(r) {
    var host = document.getElementById("barChart");
    var compact = (host && host.clientWidth ? host.clientWidth : window.innerWidth) < 520;
    var W = compact ? 360 : 640;
    var H = compact ? 152 : 148;
    var x0 = compact ? 42 : 52;
    var barW = W - x0 - (compact ? 8 : 68);
    var bh = 28;
    var max = Math.max(r.jeonse.monthly, r.wolse.monthly, 1);
    var scale = barW / max;
    var fsLabel = compact ? 15 : 11.5;
    var fsValue = compact ? 14 : 12;
    var fsInner = compact ? 13 : 11;
    var rows = [
      { label: "전세", v: r.jeonse, y: 30 },
      { label: "월세", v: r.wolse, y: 94 }
    ];
    var svg = '<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="전세와 월세의 월 실질 주거비 구성 비교">';
    rows.forEach(function (row) {
      var cashW = Math.max(0, row.v.cash * scale);
      var oppW = Math.max(0, row.v.opportunity * scale);
      svg += '<text x="0" y="' + (row.y + 19) + '" class="bar-label" font-size="' + fsLabel + '" font-weight="700">' + row.label + '</text>';
      svg += '<rect x="' + x0 + '" y="' + row.y + '" width="' + barW + '" height="' + bh + '" rx="7" class="bar-track"></rect>';
      svg += '<rect x="' + x0 + '" y="' + row.y + '" width="' + Math.max(2, cashW) + '" height="' + bh + '" rx="7" class="bar-cash"></rect>';
      if (oppW > 1) {
        svg += '<rect x="' + (x0 + cashW) + '" y="' + row.y + '" width="' + Math.max(2, oppW) + '" height="' + bh + '" rx="7" class="bar-opp"></rect>';
      }
      svg += '<text x="' + (x0 + barW) + '" y="' + (row.y - 8) + '" text-anchor="end" class="bar-value" font-size="' + fsValue + '">' + C.wonShort(row.v.monthly) + '</text>';
      if (cashW > (compact ? 100 : 70)) {
        svg += '<text x="' + (x0 + 10) + '" y="' + (row.y + 18.5) + '" class="bar-value inverse" font-size="' + fsInner + '">현금 ' + man(row.v.cash) + '</text>';
      }
    });
    svg += '<line x1="' + x0 + '" y1="' + (H - 12) + '" x2="' + (x0 + barW) + '" y2="' + (H - 12) + '" class="axis-line"></line>';
    svg += '</svg>';
    return svg;
  }

  function rateChart(input, res) {
    var pts = C.sensitivity(input, 1, 10, 0.25);
    var host = document.getElementById("rateChart");
    var compact = (host && host.clientWidth ? host.clientWidth : window.innerWidth) < 520;
    var W = compact ? 360 : 640;
    var H = compact ? 236 : 236;
    var padL = compact ? 40 : 50;
    var padR = compact ? 6 : 14;
    var padT = compact ? 30 : 20;
    var padB = 38;
    var fs = compact ? 12 : 10.5;
    var maxV = 1;
    pts.forEach(function (p) { maxV = Math.max(maxV, p.jeonse, p.wolse); });
    maxV = maxV * 1.12;
    var x = function (rt) { return padL + (rt - 1) / 9 * (W - padL - padR); };
    var y = function (v) { return H - padB - (v / maxV) * (H - padT - padB); };

    var svg = '<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="전세대출 금리 변화에 따른 월 주거비 변화">';
    [0, 0.5, 1].forEach(function (f) {
      var vy = y(maxV * f);
      svg += '<line x1="' + padL + '" y1="' + vy + '" x2="' + (W - padR) + '" y2="' + vy + '" class="grid-line"></line>';
      svg += '<text x="' + (padL - 6) + '" y="' + (vy + 3.5) + '" text-anchor="end" class="axis-text" font-size="' + fs + '">' + man(maxV * f) + '</text>';
    });
    (compact ? [1, 5, 10] : [1, 3, 5, 7, 10]).forEach(function (rt) {
      svg += '<text x="' + x(rt) + '" y="' + (H - padB + 18) + '" text-anchor="middle" class="axis-text" font-size="' + fs + '">' + rt + '%</text>';
    });

    var jPath = pts.map(function (p, i) { return (i ? "L" : "M") + x(p.rate).toFixed(1) + "," + y(p.jeonse).toFixed(1); }).join(" ");
    var wPath = pts.map(function (p, i) { return (i ? "L" : "M") + x(p.rate).toFixed(1) + "," + y(p.wolse).toFixed(1); }).join(" ");
    svg += '<path d="' + wPath + '" fill="none" class="rate-wolse" stroke-width="2.4" stroke-linecap="round" stroke-dasharray="6 5"></path>';
    svg += '<path d="' + jPath + '" fill="none" class="rate-jeonse" stroke-width="3" stroke-linecap="round"></path>';

    var ber = res.breakEven;
    if (ber != null && ber >= 1 && ber <= 10) {
      var bx = x(ber);
      svg += '<line x1="' + bx + '" y1="' + padT + '" x2="' + bx + '" y2="' + (H - padB) + '" class="crossover-line" stroke-width="1.4" stroke-dasharray="2 4"></line>';
      svg += '<circle cx="' + bx + '" cy="' + y(res.wolse.monthly) + '" r="5" class="crossover-dot" stroke-width="2"></circle>';
      var anchor = bx > W - 90 ? "end" : "start";
      var lx = bx > W - 90 ? bx - 8 : bx + 8;
      svg += '<text x="' + lx + '" y="' + (padT - 6) + '" text-anchor="' + anchor + '" class="chart-title" font-size="' + (compact ? 13 : 11.5) + '" font-weight="700">손익분기 ' + pct(ber) + '</text>';
    }
    if (!compact) {
      svg += '<text x="' + (W - padR) + '" y="' + (padT + 2) + '" text-anchor="end" class="chart-title">실선 전세 · 점선 월세</text>';
    }
    svg += '</svg>';
    return svg;
  }

  function summaryText(r) {
    var lines = [];
    lines.push("[집체크] 전월세 비교 요약 (" + C.LEGAL_CONFIG.asOf + " 기준)");
    lines.push("· 전세: 보증금 " + C.won(r.jeonse.deposit) + " / 대출 " + C.won(r.jeonse.loan) + "(" + pct(r.jeonse.loanRate) + ") / 월 관리비 " + C.won(r.jeonse.maint));
    lines.push("· 월세: 보증금 " + C.won(r.wolse.deposit) + " / 월세 " + C.won(r.wolse.rent) + " / 월 관리비 " + C.won(r.wolse.maint));
    lines.push("· 월 실질 주거비: 전세 " + C.won(r.jeonse.monthly) + " vs 월세 " + C.won(r.wolse.monthly));
    lines.push("· 2년 총비용: 전세 " + C.won(r.jeonse.twoYear) + " vs 월세 " + C.won(r.wolse.twoYear));
    lines.push("· 월비용: " + (r.cheaper === "same" ? "비슷함" : (r.cheaper === "jeonse" ? "전세" : "월세") + "가 월 " + C.wonShort(r.verdict.absMonthly) + " 저렴"));
    lines.push("· 2년 총비용: " + (r.cheaperTwoYear === "same" ? "비슷함" : (r.cheaperTwoYear === "jeonse" ? "전세" : "월세") + "가 " + C.wonShort(r.verdict.absTwoYear) + " 저렴"));
    if (r.breakEven != null) lines.push("· 손익분기 전세대출 금리: 연 " + pct(r.breakEven));
    lines.push("· 필요 자기자금: 전세 " + C.won(r.jeonse.capital) + " / 월세 " + C.won(r.wolse.capital));
    lines.push("※ 참고용 시뮬레이션이며 실제 대출·계약 조건에 따라 달라집니다.");
    return lines.join("\n");
  }

  /* ------------------------------------------------------------------ */
  /* 저장한 매물                                                          */
  /* ------------------------------------------------------------------ */

  function renderSaved() {
    var box = $("#savedList");
    if (!box) return;
    if (!state.saved.length) {
      box.innerHTML = '<div class="saved-empty">아직 저장한 매물이 없어요. 조건을 넣고 이름을 붙여 저장해 보세요.</div>';
      return;
    }
    box.innerHTML = state.saved.map(function (p) {
      var r = C.compare(p.input);
      var diffText = r.cheaper === "same" ? "비슷함" : (r.cheaper === "jeonse" ? "전세 " : "월세 ") + C.wonShort(r.verdict.absMonthly) + " 저렴";
      return '<div class="saved-item" data-id="' + esc(p.id) + '">' +
        '<div class="si-body"><div class="si-name">' + esc(p.label) + '</div>' +
        '<div class="si-meta">전세 ' + man(r.jeonse.monthly) + " · 월세 " + man(r.wolse.monthly) + ' · 자기자금 ' + man(r.jeonse.capital) + '</div></div>' +
        '<span class="si-diff">' + esc(diffText) + '</span>' +
        '<button type="button" data-load="' + esc(p.id) + '">불러오기</button>' +
        '<button type="button" class="del" data-del="' + esc(p.id) + '" aria-label="' + esc(p.label) + ' 삭제">삭제</button>' +
        '</div>';
    }).join("");
  }

  function saveProperty() {
    var labelEl = $("#saveLabel");
    var label = (labelEl.value || "").trim();
    if (!label) {
      label = "매물 " + (state.saved.length + 1);
    }
    if (state.saved.length >= MAX_SAVED) {
      toast("최대 " + MAX_SAVED + "개까지 저장할 수 있어요. 하나를 지워 주세요.");
      return;
    }
    state.saved.unshift({
      id: "p" + Date.now().toString(36),
      label: label.slice(0, 24),
      ts: Date.now(),
      input: JSON.parse(JSON.stringify(compareInput()))
    });
    labelEl.value = "";
    saveState();
    renderSaved();
    toast("‘" + label.slice(0, 24) + "’을 저장했어요");
  }

  function loadProperty(id) {
    var p = state.saved.filter(function (x) { return x.id === id; })[0];
    if (!p) return;
    var i = p.input;
    setValue("jDeposit", i.jeonse.deposit);
    setValue("jLoan", i.jeonse.loan);
    setValue("jLoanRate", i.jeonse.loanRate);
    setValue("jMaint", i.jeonse.maint);
    setValue("wDeposit", i.wolse.deposit);
    setValue("wRent", i.wolse.rent);
    setValue("wMaint", i.wolse.maint);
    setValue("saveRate", i.saveRate);
    var cb = $("#includeBrokerage");
    if (cb) cb.checked = i.includeBrokerage !== false;
    persistAll();
    updateReadings();
    renderCompare();
    toast("‘" + p.label + "’ 조건을 불러왔어요");
    $("#compareResults").scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function setValue(id, v) {
    var el = document.getElementById(id);
    if (!el) return;
    if (MONEY_IDS.indexOf(id) >= 0) el.value = v ? Number(v).toLocaleString("ko-KR") : "";
    else el.value = v;
  }

  function deleteProperty(id) {
    state.saved = state.saved.filter(function (x) { return x.id !== id; });
    saveState();
    renderSaved();
    toast("삭제했어요");
  }

  /* ------------------------------------------------------------------ */
  /* 2. 전환 계산                                                        */
  /* ------------------------------------------------------------------ */

  function renderConvert() {
    var mode = state.cMode;
    var amountLabel = $("#cAmountLabel");
    if (amountLabel) amountLabel.textContent = mode === "toDeposit" ? "보증금으로 돌릴 월세" : "월세로 돌릴 보증금";
    if ($("#targetBlock")) $("#targetBlock").hidden = mode !== "toMonthly";
    if ($("#convertCompareCard")) $("#convertCompareCard").hidden = mode !== "toMonthly";
    if ($("#convertHint")) {
      $("#convertHint").textContent = mode === "toDeposit"
        ? "월세를 보증금으로 돌리는 방향은 법정 상한이 없어, 상한 5.25%를 참고값으로 계산합니다."
        : "전환할 보증금을 0원으로 두면 현재 조건 그대로 비교합니다.";
    }
    $("#capRateLabel").textContent = "연 " + pct(C.LEGAL_CONFIG.conversionCapRate);

    var input = {
      mode: mode,
      deposit: num("cDeposit"),
      rent: num("cRent"),
      amount: num("cAmount"),
      targetMode: state.cTargetMode,
      targetRent: num("cTargetRent"),
      targetRate: rate("cTargetRate")
    };
    var r = C.conversion(input);
    var card = $("#convertVerdict");
    var badge = $("#convertBadge");
    var main = $("#convertMain");
    var sub = $("#convertSub");

    if (!r.valid) {
      card.className = "verdict";
      badge.textContent = "입력 대기";
      main.textContent = "전환할 금액을 입력해 주세요";
      sub.textContent = "보증금이나 월세를 얼마나 옮길지 정하면 법정 상한과 비교해 드립니다.";
      $("#convertKv").innerHTML = "";
      $("#convertTable tbody").innerHTML = "";
      return;
    }

    if (mode === "toMonthly") {
      if (r.over) {
        card.className = "verdict is-warn";
        badge.textContent = "법정 상한 초과";
        main.textContent = "요구 전환율 " + pct(r.impliedRate) + ", 상한 " + pct(r.capRate) + "보다 " + pct(r.impliedRate - r.capRate) + "p 높아요";
        sub.textContent = "법정 상한대로라면 월세는 " + C.won(r.legalRent) + "까지입니다. 요구안은 월 " + C.won(r.excess) + "을 더 받는 셈입니다.";
      } else {
        card.className = "verdict is-good";
        badge.textContent = "법정 상한 이내";
        main.textContent = "요구 전환율 " + pct(r.impliedRate) + ", 법정 상한 " + pct(r.capRate) + " 이내예요";
        sub.textContent = "법정 상한 월세는 " + C.won(r.legalRent) + "이고, 요구안은 " + C.won(r.newRent) + "입니다.";
      }

      $("#convertKv").innerHTML = kv([
        ["법정 전환율 상한", pct(r.capRate) + " (기준금리 " + pct(C.LEGAL_CONFIG.baseRate) + " + 2%p)"],
        ["월세로 전환할 보증금", C.won(r.amount)],
        ["법정 최대 월세 증가", C.won(r.capIncrease)],
        ["요구한 월세 증가", C.won(r.increase) + (r.over ? " (초과 " + C.won(r.excess) + ")" : ""), r.over ? "pos" : ""],
        ["요구 전환율", pct(r.impliedRate) + " / 상한 " + pct(r.capRate), r.over ? "pos" : "neg"],
        ["전환 후 보증금", C.won(r.newDeposit)]
      ]);

      var tb = $("#convertTable tbody");
      var preMonthly = r.deposit * (r.capRate / 100) / 12 + r.rent;
      var postMonthly = r.newDeposit * (r.capRate / 100) / 12 + r.newRent;
      tb.innerHTML = [
        '<tr><td>보증금</td><td>' + C.won(r.deposit) + '</td><td>' + C.won(r.newDeposit) + '</td></tr>',
        '<tr><td>월세</td><td>' + C.won(r.rent) + '</td><td><b>' + C.won(r.newRent) + '</b></td></tr>',
        '<tr class="row-strong"><td>월 환산 주거비</td><td>' + C.won(preMonthly) + '</td><td>' + C.won(postMonthly) + '</td></tr>'
      ].join("");
    } else {
      card.className = "verdict";
      badge.textContent = "참고 계산";
      main.textContent = "월세 " + C.wonShort(r.amount) + "을 줄이려면 보증금이 약 " + C.wonShort(r.refDeposit) + " 필요해요";
      sub.textContent = "월세를 보증금으로 돌리는 방향은 법정 상한이 없습니다. 상한 5.25%를 적용한 참고값이며, 실제 조건은 협의로 정해집니다.";

      $("#convertKv").innerHTML = kv([
        ["줄일 월세", C.won(r.amount)],
        ["필요한 보증금 증액 (참고)", C.won(r.refDeposit)],
        ["새 보증금", C.won(r.newDeposit)],
        ["새 월세", C.won(r.newRent)],
        ["참고 전환율", pct(r.capRate)]
      ]);

      var tb2 = $("#convertTable tbody");
      tb2.innerHTML = [
        '<tr><td>보증금</td><td>' + C.won(r.deposit) + '</td><td>' + C.won(r.newDeposit) + '</td></tr>',
        '<tr><td>월세</td><td>' + C.won(r.rent) + '</td><td><b>' + C.won(r.newRent) + '</b></td></tr>'
      ].join("");
    }

    function kv(rows) {
      return rows.map(function (row) {
        return '<div><dt>' + esc(row[0]) + '</dt><dd class="' + (row[2] || "") + '">' + esc(row[1]) + '</dd></div>';
      }).join("");
    }
  }

  /* ------------------------------------------------------------------ */
  /* 3. 중개보수                                                          */
  /* ------------------------------------------------------------------ */

  function renderFee() {
    var kind = state.bKind;
    var property = $("#bProperty").value;
    if ($("#leaseFields")) $("#leaseFields").hidden = kind === "sale";
    if ($("#saleFields")) $("#saleFields").hidden = kind !== "sale";
    if ($("#feeQuick")) $("#feeQuick").hidden = kind === "sale" || property !== "house";

    var r = C.brokerage({
      kind: kind,
      property: property,
      price: num("bPrice"),
      deposit: num("bDeposit"),
      monthly: num("bMonthly")
    });

    $("#feeAmount").textContent = C.won(r.fee);
    var subBits = [];
    subBits.push("VAT 포함 " + C.won(r.total));
    if (kind === "lease") subBits.push((num("bMonthly") > 0 ? "환산보증금 " + C.wonShort(r.tradeValue) : "거래금액 " + C.wonShort(r.tradeValue)));
    else subBits.push("매매가 " + C.wonShort(r.tradeValue));
    subBits.push("상한요율 " + pct(r.rate * 100));
    $("#feeSub").textContent = subBits.join(" · ");

    var split = [];
    split.push('<span>임대인·임차인 <b>각각</b> 최대 ' + C.won(r.fee) + '</span>');
    split.push('<span>부가세(10%) <b>' + C.won(r.vat) + '</b> 별도</span>');
    split.push('<span>VAT 포함 합계 <b>' + C.won(r.total) + '</b></span>');
    $("#feeSplit").innerHTML = split.join("");

    var rows = [];
    rows.push(["거래금액", C.won(r.tradeValue), r.tradeValue ? "" : "pos"]);
    rows.push(["적용 상한요율", pct(r.rate * 100), ""]);
    rows.push(["요율 산출액", C.won(r.rawFee), ""]);
    if (r.cap != null) rows.push(["구간 한도액", C.won(r.cap), ""]);
    rows.push(["법정 최대 중개보수", C.won(r.fee) + (r.capped ? " (한도 적용)" : ""), "big"]);
    rows.push(["부가가치세 (10%)", C.won(r.vat), ""]);
    rows.push(["VAT 포함", C.won(r.total), ""]);
    rows.push(["적용 구간", r.label, ""]);
    $("#feeKv").innerHTML = rows.map(function (row) {
      return '<div><dt>' + esc(row[0]) + '</dt><dd class="' + (row[2] || "") + '">' + esc(row[1]) + '</dd></div>';
    }).join("");

    renderFeeTable(kind, property, r);
  }

  function renderFeeTable(kind, property, r) {
    var caption = $("#feeTableCaption");
    var tbody = $("#feeTable tbody");
    if (!tbody) return;

    if (property !== "house") {
      var label = property === "officetel"
        ? (kind === "sale" ? "오피스텔 매매·교환" : "오피스텔 임대차")
        : (kind === "sale" ? "주택 외 매매·교환" : "주택 외 임대차");
      var rateText = property === "officetel"
        ? (kind === "sale" ? "0.5%" : "0.4%")
        : "0.9% 이내 협의";
      caption.textContent = label + " · 공인중개사법 시행규칙 별표2";
      tbody.innerHTML = '<tr class="is-applied"><td>' + esc(label) + '</td><td>' + esc(rateText) + '</td><td>—</td></tr>';
      return;
    }

    caption.textContent = (kind === "sale" ? "주택 매매·교환" : "주택 임대차") + " · 공인중개사법 시행규칙 별표1";
    var table = kind === "sale" ? C.LEGAL_CONFIG.brokerage.sale : C.LEGAL_CONFIG.brokerage.lease;
    var applied = table.filter(function (b) { return r.tradeValue >= b.min && r.tradeValue < b.max; })[0] || table[table.length - 1];
    tbody.innerHTML = table.map(function (b) {
      var isApplied = b === applied;
      return '<tr class="' + (isApplied ? "is-applied" : "") + '">' +
        '<td>' + esc(b.label) + '</td>' +
        '<td>' + pct(b.rate * 100) + '</td>' +
        '<td>' + (b.cap ? man(b.cap) + " 원" : "—") + '</td>' +
        '</tr>';
    }).join("");
  }

  /* ------------------------------------------------------------------ */
  /* 4. 체크리스트                                                        */
  /* ------------------------------------------------------------------ */

  function checkStats() {
    var total = D.checklist.length;
    var done = 0, mustTotal = 0, mustDone = 0;
    var byStage = {};
    D.stages.forEach(function (s) { byStage[s.id] = { total: 0, done: 0 }; });
    D.checklist.forEach(function (item) {
      var isDone = !!state.checks[item.id];
      byStage[item.stage].total++;
      if (item.level === "must") mustTotal++;
      if (isDone) { done++; byStage[item.stage].done++; if (item.level === "must") mustDone++; }
    });
    return { total: total, done: done, mustTotal: mustTotal, mustDone: mustDone, byStage: byStage };
  }

  function renderCheck() {
    var s = checkStats();
    var ratio = s.total ? s.done / s.total : 0;
    var pctDone = Math.round(ratio * 100);

    $("#progressPct").textContent = pctDone + "%";
    $("#progressCount").textContent = s.done + " / " + s.total;
    var ring = $("#ringFg");
    var len = 2 * Math.PI * 50;
    if (ring) {
      ring.style.strokeDasharray = len;
      ring.style.strokeDashoffset = len * (1 - ratio);
      ring.style.stroke = s.mustDone < s.mustTotal ? "var(--brass)" : "var(--primary)";
    }

    var title, sub;
    if (s.mustDone < s.mustTotal) {
      title = "아직 확인하지 않은 필수 항목이 " + (s.mustTotal - s.mustDone) + "개 있어요";
      sub = "필수 항목을 먼저 확인하세요. 완료 전에는 안전하다고 말할 수 없습니다.";
    } else if (s.done < s.total) {
      title = "필수 항목은 모두 확인했어요";
      sub = "권장 항목 " + (s.total - s.done) + "개가 남았습니다. 시간이 되면 마저 확인하세요.";
    } else {
      title = "24개 항목을 모두 확인했어요";
      sub = "체크는 확인을 도와주는 도구입니다. 실제 서류 내용은 계약 당일 한 번 더 확인하세요.";
    }
    $("#progressTitle").textContent = title;
    $("#progressSub").textContent = sub;

    $("#stageBars").innerHTML = D.stages.map(function (st) {
      var b = s.byStage[st.id];
      var p = b.total ? Math.round(b.done / b.total * 100) : 0;
      return '<div class="stage-bar"><span class="sb-label">' + esc(st.label) + '</span>' +
        '<span class="sb-track"><span class="sb-fill" style="width:' + p + '%"></span></span>' +
        '<span class="sb-count">' + b.done + "/" + b.total + '</span></div>';
    }).join("");

    var box = $("#checkStages");
    box.innerHTML = D.stages.map(function (st, idx) {
      var items = D.checklist.filter(function (x) { return x.stage === st.id; });
      var b = s.byStage[st.id];
      var open = state.stages[st.id] !== false;
      return '<section class="stage' + (open ? "" : " is-closed") + '" data-stage="' + st.id + '">' +
        '<div class="stage-progress"><i style="width:' + (b.total ? b.done / b.total * 100 : 0) + '%"></i></div>' +
        '<button class="stage-head" type="button" aria-expanded="' + (open ? "true" : "false") + '" data-toggle="' + st.id + '">' +
        '<span class="stage-num">' + (idx + 1) + '</span>' +
        '<span class="stage-title"><b>' + esc(st.label) + '</b><small>' + esc(st.desc) + '</small></span>' +
        '<span class="stage-count">' + b.done + " / " + b.total + '</span>' +
        '<svg class="stage-chev" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9l6 6 6-6"/></svg>' +
        '</button>' +
        '<div class="stage-body">' + items.map(itemHtml).join("") + '</div>' +
        '</section>';
    }).join("");

    function itemHtml(item) {
      var done = !!state.checks[item.id];
      var missing = !done && item.level === "must";
      return '<div class="check-item' + (done ? " is-done" : "") + (missing ? " is-must-missing" : "") + '">' +
        '<input type="checkbox" id="chk-' + item.id + '" data-check="' + item.id + '"' + (done ? " checked" : "") + '>' +
        '<div class="check-body">' +
        '<label class="check-title" for="chk-' + item.id + '">' +
        '<span>' + esc(item.title) + '</span>' +
        '<span class="risk ' + item.level + '">' + (item.level === "must" ? "필수" : "권장") + '</span>' +
        '<span class="check-tag">' + esc(item.tag) + '</span>' +
        '</label>' +
        '<p class="check-desc">' + esc(item.desc) + '</p>' +
        '</div></div>';
    }

    renderHug();
    renderSmall();
  }

  function renderHug() {
    var r = C.hug({
      type: $("#hugType").value,
      metro: $("#hugMetro").value === "true",
      official: num("hugOfficial"),
      market: num("hugMarket"),
      deposit: num("hugDeposit"),
      monthly: num("hugMonthly"),
      senior: num("hugSenior"),
      conversionRate: $("#hugConversionRate").value === "auto" ? (new Date().getTime() >= Date.UTC(2026,11,31,15) ? "2027" : "2026") : $("#hugConversionRate").value
    });
    if ($("#hugMarketField")) $("#hugMarketField").hidden = $("#hugType").value !== "apartment";

    var fill = $("#hugGaugeFill");
    var shown = r.ready ? Math.min(100, r.ratio / 90 * 100) : 0;
    if (fill) {
      fill.style.width = Math.max(0, shown) + "%";
      fill.className = "gauge-fill" + (r.ratio > 90 ? " is-over" : (r.ratio > 80 ? " is-warn" : ""));
    }
    $("#hugRatio").textContent = r.ready ? (Math.round(r.ratio * 10) / 10) + "%" : "—";

    $("#hugChecks").innerHTML = !r.ready ? "<li>주택가격과 계약 조건을 입력해 주세요.</li>" : r.checks.map(function (c) {
      var detail = c.ok
        ? (c.label + " · 한도 " + C.wonShort(c.limit))
        : (c.label + " · " + C.wonShort(Math.abs(c.value - c.limit)) + " 초과");
      return '<li><span class="mk ' + (c.ok ? "ok" : "no") + '">' + (c.ok ? "✓" : "!") + '</span>' +
        '<span>' + esc(c.label) + '<span class="cl-detail">' + esc(detail) + '</span></span></li>';
    }).join("");

    var note = $("#hugNote");
    if (!r.ready) {
      note.textContent = "주택가격과 계약 보증금을 입력하면 숫자 기준을 확인합니다.";
    } else if (r.pass) {
      note.textContent = ("입력한 숫자 기준 충족 (월세 환산율 " + r.conversionRate + "%). 담보 한도 참고액 ") + C.wonShort(r.maxDeposit) + " (지역별 보증금 한도 및 추가 조건 별도). 실제 가입·계약 안전은 보장하지 않습니다.";
    } else {
      note.textContent = "초과 항목: " + r.failed.map(function(c){return c.label;}).join(", ") + ". 각 한도를 따로 확인하고 HUG 심사를 받으세요.";
    }
  }

  function renderSmall() {
    var r = C.smallTenant($("#smallRegion").value, num("smallDeposit"));
    var box = $("#smallResult");
    if (!r.deposit) {
      box.innerHTML = '<div class="sr-big no">—</div><p>보증금을 입력해 주세요.</p>';
      return;
    }
    if (r.eligible) {
      box.innerHTML = '<div class="sr-big ok">최대 ' + C.wonShort(r.protect) + '</div>' +
        '<p>' + esc(r.region) + ' 소액임차인 범위(' + C.wonShort(r.limit) + ' 이하)에 들어갑니다. 현행 기준의 최대 참고액이며 최초 담보권 설정일에 따라 종전 기준이 적용될 수 있어요. 대항요건·배당요구·주택가액 1/2 한도 등 실제 배당 조건은 별도 확인하세요.</p>';
    } else {
      box.innerHTML = '<div class="sr-big no">대상 아님</div>' +
        '<p>기준 ' + C.wonShort(r.limit) + '을 ' + C.wonShort(r.gap) + ' 초과했습니다. 주택가액의 1/2 한도와 다른 임차인 수에 따라 실제 금액은 달라집니다.</p>';
    }
  }

  function renderClauses() {
    var box = $("#clauseList");
    if (!box) return;
    box.innerHTML = D.clauses.map(function (c, i) {
      return '<article class="clause" data-clause="' + c.id + '">' +
        '<div class="clause-top"><span class="clause-num">' + (i + 1) + '</span><h4>' + esc(c.title) + '</h4></div>' +
        '<p>' + esc(c.text) + '</p>' +
        '<button class="btn tiny ghost" type="button" data-copy-clause="' + c.id + '">복사</button>' +
        '</article>';
    }).join("");
  }

  /* ------------------------------------------------------------------ */
  /* 이벤트                                                               */
  /* ------------------------------------------------------------------ */

  function persistAll() {
    $$("input[id], select[id]").forEach(function (el) {
      if (el.id === "saveLabel") return;
      state.inputs[el.id] = el.type === "checkbox" ? el.checked : el.value;
    });
    saveState();
  }

  function bindInputs() {
    document.addEventListener("input", function (e) {
      var el = e.target;
      if (!el || !el.id || el.id === "saveLabel") return;
      if (MONEY_IDS.indexOf(el.id) >= 0) formatMoneyEl(el);
      else if (RATE_IDS.indexOf(el.id) >= 0) normalizeRateEl(el);
      state.inputs[el.id] = el.type === "checkbox" ? el.checked : el.value;
      updateReadings();
      refreshFor(el.id);
      saveState();
    });

    document.addEventListener("change", function (e) {
      var el = e.target;
      if (!el || !el.id) return;
      state.inputs[el.id] = el.type === "checkbox" ? el.checked : el.value;
      refreshFor(el.id);
      saveState();
    });

    $$("[data-add]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var target = btn.getAttribute("data-target");
        var add = Number(btn.getAttribute("data-add")) || 0;
        var el = shard(target);
        if (!el) return;
        var next = C.safeNumber(el.value) + add;
        el.value = next.toLocaleString("ko-KR");
        state.inputs[target] = el.value;
        updateReadings();
        refreshFor(target);
        saveState();
      });
    });

    function shard(id) { return document.getElementById(id); }
  }

  function refreshFor(id) {
    if (id === "wolseTaxCredit") {
      var tf = document.getElementById("taxTierField");
      var cb = document.getElementById("wolseTaxCredit");
      if (tf) tf.hidden = !(cb && cb.checked);
      renderCompare();
    } else if (id === "taxTier" || /^hugPrem/.test(id)) {
      if (id === "hugPremType") { var ri = document.getElementById("hugPremRate"); if (ri) { ri.value = document.getElementById("hugPremType").value; ri.dataset.touched = ""; } }
      if (id === "hugPremRate") document.getElementById("hugPremRate").dataset.touched = "1";
      renderCompare();
    } else if (/^(j|w|save)/.test(id) || id === "includeBrokerage") {
      renderCompare();
    } else if (/^c[A-Z]/.test(id)) {
      renderConvert();
    } else if (/^b[A-Z]/.test(id)) {
      renderFee();
    } else if (/^hug/.test(id)) {
      renderHug();
    } else if (/^small/.test(id)) {
      renderSmall();
    }
  }

  function bindTabs() {
    $$(".tab").forEach(function (tab) {
      tab.addEventListener("click", function () {
        activateTab(tab.getAttribute("data-tab"), { scroll: true });
      });
      tab.addEventListener("keydown", function (e) {
        var i = TABS.indexOf(tab.getAttribute("data-tab"));
        var next = null;
        if (e.key === "ArrowRight") next = TABS[(i + 1) % TABS.length];
        if (e.key === "ArrowLeft") next = TABS[(i - 1 + TABS.length) % TABS.length];
        if (e.key === "Home") next = TABS[0];
        if (e.key === "End") next = TABS[TABS.length - 1];
        if (next) {
          e.preventDefault();
          activateTab(next, { scroll: true });
          var el = document.getElementById("tab-" + next);
          if (el) el.focus();
        }
      });
    });

    $$("[data-goto]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        activateTab(btn.getAttribute("data-goto"), { scroll: true });
      });
    });
  }

  function bindCompare() {
    $("#resetCompare").addEventListener("click", function () {
      var defaults = {
        jDeposit: "300,000,000", jLoan: "150,000,000", jLoanRate: "3.8", jMaint: "120,000",
        wDeposit: "50,000,000", wRent: "900,000", wMaint: "120,000", saveRate: "3.0"
      };
      Object.keys(defaults).forEach(function (id) {
        var el = document.getElementById(id);
        if (!el) return;
        if (id === "jLoanRate") el.value = defaults[id];
        else el.value = Number(defaults[id]).toLocaleString("ko-KR");
        state.inputs[id] = el.value;
      });
      var cb = $("#includeBrokerage");
      cb.checked = true;
      state.inputs.includeBrokerage = true;
      updateReadings();
      renderCompare();
      saveState();
      toast("입력을 처음 상태로 되돌렸어요");
    });

    $("#copySummary").addEventListener("click", function () {
      copyText(summaryText(C.compare(compareInput())), "비교 요약을 복사했어요");
    });

    $("#saveProperty").addEventListener("click", saveProperty);
    $("#saveLabel").addEventListener("keydown", function (e) {
      if (e.key === "Enter") { e.preventDefault(); saveProperty(); }
    });

    $("#savedList").addEventListener("click", function (e) {
      var loadBtn = e.target.closest("[data-load]");
      var delBtn = e.target.closest("[data-del]");
      if (loadBtn) loadProperty(loadBtn.getAttribute("data-load"));
      if (delBtn) deleteProperty(delBtn.getAttribute("data-del"));
    });
  }

  function bindConvert() {
    $$("[data-cmode]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        state.cMode = btn.getAttribute("data-cmode");
        $$("[data-cmode]").forEach(function (b) {
          var on = b === btn;
          b.classList.toggle("is-active", on);
          b.setAttribute("aria-pressed", on ? "true" : "false");
        });
        saveState();
        renderConvert();
      });
    });
    $$("[data-tmode]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        state.cTargetMode = btn.getAttribute("data-tmode");
        $$("[data-tmode]").forEach(function (b) {
          var on = b === btn;
          b.classList.toggle("is-active", on);
          b.setAttribute("aria-pressed", on ? "true" : "false");
        });
        $("#targetRentField").hidden = state.cTargetMode !== "rent";
        $("#targetRateField").hidden = state.cTargetMode !== "rate";
        saveState();
        renderConvert();
      });
    });
  }

  function bindFee() {
    $$("[data-bkind]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        state.bKind = btn.getAttribute("data-bkind");
        $$("[data-bkind]").forEach(function (b) {
          var on = b === btn;
          b.classList.toggle("is-active", on);
          b.setAttribute("aria-pressed", on ? "true" : "false");
        });
        saveState();
        renderFee();
      });
    });
    $("#bProperty").addEventListener("change", renderFee);
  }

  function bindCheck() {
    $("#checkStages").addEventListener("change", function (e) {
      var cb = e.target.closest("[data-check]");
      if (!cb) return;
      var id = cb.getAttribute("data-check");
      if (cb.checked) state.checks[id] = true; else delete state.checks[id];
      saveState();
      var activeId = document.activeElement && document.activeElement.id;
      renderCheck();
      if (activeId) {
        var again = document.getElementById(activeId);
        if (again) again.focus();
      }
    });

    $("#checkStages").addEventListener("click", function (e) {
      var head = e.target.closest("[data-toggle]");
      if (!head) return;
      var id = head.getAttribute("data-toggle");
      state.stages[id] = state.stages[id] === false;
      saveState();
      renderCheck();
    });

    $("#resetCheck").addEventListener("click", function () {
      if (!window.confirm("체크한 내용을 모두 지울까요?")) return;
      state.checks = {};
      saveState();
      renderCheck();
      toast("체크리스트를 초기화했어요");
    });

    $("#printCheck").addEventListener("click", function () { window.print(); });

    $("#hugType").addEventListener("change", renderHug);
    $("#hugMetro").addEventListener("change", renderHug);
    $("#hugConversionRate").addEventListener("change", renderHug);
    $("#smallRegion").addEventListener("change", renderSmall);

    $("#clauseList").addEventListener("click", function (e) {
      var btn = e.target.closest("[data-copy-clause]");
      if (!btn) return;
      var id = btn.getAttribute("data-copy-clause");
      var clause = D.clauses.filter(function (c) { return c.id === id; })[0];
      if (!clause) return;
      copyText(clause.text, "특약을 복사했어요");
      var card = btn.closest(".clause");
      if (card) {
        card.classList.add("is-copied");
        btn.textContent = "복사됨";
        setTimeout(function () {
          card.classList.remove("is-copied");
          btn.textContent = "복사";
        }, 1800);
      }
    });

    $("#copyAllClauses").addEventListener("click", function () {
      var text = D.clauses.map(function (c, i) { return (i + 1) + ". " + c.title + "\n" + c.text; }).join("\n\n");
      copyText(text, "특약 10개를 모두 복사했어요");
    });
  }

  function bindTheme() {
    var btn = $("#themeBtn");
    btn.addEventListener("click", function () {
      var current = document.documentElement.getAttribute("data-theme") === "dark" ? "dark" : "light";
      var next = current === "dark" ? "light" : "dark";
      applyTheme(next);
      state.theme = next;
      saveState();
      renderCompare();
    });
  }

  function applyTheme(theme) {
    document.documentElement.setAttribute("data-theme", theme);
    var btn = $("#themeBtn");
    var isDark = theme === "dark";
    btn.setAttribute("aria-pressed", isDark ? "true" : "false");
    btn.setAttribute("aria-label", isDark ? "라이트 모드로 전환" : "다크 모드로 전환");
  }

  function bindModal() {
    var modal = $("#sourcesModal");
    $("#openSources").addEventListener("click", function () {
      $("#sourcesBody").innerHTML = D.sources.map(function (s) {
        return '<div class="source-item"><b>' + esc(s.label) + '</b><span>' + esc(s.desc) + '</span>' +
          '<a href="' + esc(s.url) + '" target="_blank" rel="noopener noreferrer">원문 보기 ↗</a></div>';
      }).join("");
      modal.hidden = false;
      var close = $("[data-close='sourcesModal']", modal);
      if (close) close.focus();
    });
    modal.addEventListener("click", function (e) {
      if (e.target.closest("[data-close='sourcesModal']")) {
        modal.hidden = true;
        $("#openSources").focus();
      }
    });
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && !modal.hidden) {
        modal.hidden = true;
        $("#openSources").focus();
      }
    });
  }

  /* ------------------------------------------------------------------ */
  /* 시작                                                                */
  /* ------------------------------------------------------------------ */

  function init() {
    loadState();

    var theme = state.theme;
    if (!theme) {
      theme = window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
    }
    applyTheme(theme);

    applyStoredInputs();

    /* 세그먼트 초기 상태 */
    $$("[data-cmode]").forEach(function (b) {
      var on = b.getAttribute("data-cmode") === state.cMode;
      b.classList.toggle("is-active", on);
      b.setAttribute("aria-pressed", on ? "true" : "false");
    });
    $$("[data-tmode]").forEach(function (b) {
      var on = b.getAttribute("data-tmode") === state.cTargetMode;
      b.classList.toggle("is-active", on);
      b.setAttribute("aria-pressed", on ? "true" : "false");
    });
    $$("[data-bkind]").forEach(function (b) {
      var on = b.getAttribute("data-bkind") === state.bKind;
      b.classList.toggle("is-active", on);
      b.setAttribute("aria-pressed", on ? "true" : "false");
    });
    $("#targetRentField").hidden = state.cTargetMode !== "rent";
    $("#targetRateField").hidden = state.cTargetMode !== "rate";

    bindInputs();
    bindTabs();
    bindCompare();
    bindConvert();
    bindFee();
    bindCheck();
    bindTheme();
    bindModal();

    updateReadings();
    renderCompare();
    renderConvert();
    renderFee();
    renderCheck();
    renderClauses();

    var hash = (location.hash || "").replace("#", "");
    activateTab(TABS.indexOf(hash) >= 0 ? hash : (TABS.indexOf(state.tab) >= 0 ? state.tab : "compare"));

    if ("serviceWorker" in navigator && /^https?:$/.test(location.protocol)) {
      window.addEventListener("load", function () {
        navigator.serviceWorker.register("./sw.js").catch(function () { /* 오프라인 기능은 없어도 동작합니다. */ });
      });
    }
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
