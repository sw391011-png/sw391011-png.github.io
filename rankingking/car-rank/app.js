/* 랭킹킹 — 국산차 월간 판매 순위 (/rankingking/car-rank/)
   data/hyundai.json · data/kia.json 의 실제 vehicle 상품(stats.sales·metricText·category)만 읽어
   현대·기아 월간 국내 판매 대수 순위를 비교합니다. 가격 등 없는 수치는 만들지 않습니다. */
(function () {
  "use strict";

  var DATA_URLS = { hyundai: "../data/hyundai.json", kia: "../data/kia.json" };
  var BRANDS = [
    { key: "hyundai", label: "현대", full: "현대자동차" },
    { key: "kia", label: "기아", full: "기아" }
  ];
  var CAT_ORDER = ["RV", "세단", "승용", "상용"];

  var state = { cars: [], malls: {}, brand: "all", cat: "", month: "", updatedLabel: "", loading: false };

  var $ = function (id) { return document.getElementById(id); };
  var el = {
    updated: $("updatedLabel"), basis: $("basisText"), sourceLinks: $("sourceLinks"),
    ledeCount: $("ledeCount"), monthBanner: $("monthBanner"),
    statModels: $("statModels"), statTotal: $("statTotal"), statTop: $("statTop"),
    brandSeg: $("brandSeg"), brandDesc: $("brandDesc"), catChips: $("catChips"),
    loading: $("loading"), error: $("error"), retry: $("retryBtn"),
    board: $("board"), podium: $("podium"), podiumSide: $("podiumSide"),
    rankList: $("rankList"), rankSide: $("rankSide"),
    brandCards: $("brandCards"), catCompare: $("catCompare"), brandNotes: $("brandNotes")
  };
  var filterSec = el.brandSeg.closest("section");

  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (ch) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch];
    });
  }
  function num(n) { return (Number(n) || 0).toLocaleString("ko-KR"); }
  function unitsText(n) { return num(n) + "대"; }
  function brandFull(key) {
    for (var i = 0; i < BRANDS.length; i++) if (BRANDS[i].key === key) return BRANDS[i].full;
    return key;
  }
  function brandLabel(key) {
    for (var i = 0; i < BRANDS.length; i++) if (BRANDS[i].key === key) return BRANDS[i].label;
    return key;
  }

  function fetchJSON(url) {
    return fetch(url, { cache: "no-cache" }).then(function (r) {
      if (!r.ok) throw new Error("HTTP " + r.status);
      return r.json();
    });
  }

  function buildCars(malls) {
    var cars = [];
    Object.keys(malls).forEach(function (key) {
      var mall = malls[key];
      Object.keys(mall.products || {}).forEach(function (id) {
        var p = mall.products[id];
        if (p.type && p.type !== "vehicle") return;
        var units = Number(p.stats && p.stats.sales) || 0;
        if (!units) units = Number(String(p.metricText || "").replace(/[^0-9]/g, "")) || 0;
        if (!units) return;
        cars.push({
          key: key, id: String(p.id), name: p.name || "", brand: p.brand || brandFull(key),
          units: units, category: (p.category && p.category.large) || p.categoryText || "",
          image: p.image || "", url: p.productUrl || "", month: p.rankMonth || (mall.meta && mall.meta.monthLabel) || ""
        });
      });
    });
    cars.sort(function (a, b) {
      if (b.units !== a.units) return b.units - a.units;
      var order = { hyundai: 0, kia: 1 };
      if (order[a.key] !== order[b.key]) return order[a.key] - order[b.key];
      return a.name.localeCompare(b.name, "ko");
    });
    return cars;
  }

  function categoriesFor(brand) {
    var map = {};
    state.cars.forEach(function (c) {
      if (brand !== "all" && c.key !== brand) return;
      map[c.category] = (map[c.category] || 0) + 1;
    });
    var keys = Object.keys(map);
    keys.sort(function (a, b) {
      var ia = CAT_ORDER.indexOf(a), ib = CAT_ORDER.indexOf(b);
      if (ia === -1 && ib === -1) return a.localeCompare(b, "ko");
      if (ia === -1) return 1;
      if (ib === -1) return -1;
      return ia - ib;
    });
    return keys.map(function (k) { return { name: k, count: map[k] }; });
  }

  function filtered() {
    return state.cars.filter(function (c) {
      if (state.brand !== "all" && c.key !== state.brand) return false;
      if (state.cat && c.category !== state.cat) return false;
      return true;
    });
  }

  function renderControls() {
    var counts = { all: state.cars.length, hyundai: 0, kia: 0 };
    state.cars.forEach(function (c) { counts[c.key] = (counts[c.key] || 0) + 1; });
    el.brandSeg.innerHTML =
      '<button type="button" role="tab" aria-selected="' + (state.brand === "all") + '" class="' + (state.brand === "all" ? "is-on" : "") + '" data-brand="all">전체 <span class="n">' + counts.all + "</span></button>" +
      BRANDS.map(function (b) {
        var on = state.brand === b.key;
        return '<button type="button" role="tab" aria-selected="' + on + '" class="' + (on ? "is-on" : "") + '" data-brand="' + b.key + '">' + esc(b.label) + ' <span class="n">' + (counts[b.key] || 0) + "</span></button>";
      }).join("");

    var cats = categoriesFor(state.brand);
    if (state.cat && !cats.some(function (c) { return c.name === state.cat; })) state.cat = "";
    var totalForBrand = cats.reduce(function (n, c) { return n + c.count; }, 0);
    var chips = ['<button type="button" class="fchip' + (state.cat === "" ? " is-on" : "") + '" data-cat="" aria-pressed="' + (state.cat === "") + '">전체 <span class="n">' + totalForBrand + "</span></button>"];
    cats.forEach(function (c) {
      var on = state.cat === c.name;
      chips.push('<button type="button" class="fchip' + (on ? " is-on" : "") + '" data-cat="' + esc(c.name) + '" aria-pressed="' + on + '">' + esc(c.name) + ' <span class="n">' + c.count + "</span></button>");
    });
    el.catChips.innerHTML = chips.join("");

    if (state.brand === "all") el.brandDesc.textContent = "현대·기아 " + state.cars.length + "개 차종 합산";
    else el.brandDesc.textContent = brandFull(state.brand) + " " + (counts[state.brand] || 0) + "개 차종";
    if (state.cat) el.brandDesc.textContent += " · " + state.cat + "만";
  }

  function imgTag(c, cls, w, h, eager) {
    if (!c.image) return '<span class="' + cls + '" aria-hidden="true"></span>';
    return '<span class="' + cls + '"><img src="' + esc(c.image) + '" alt="' + esc((c.brand || "") + " " + c.name) + '" width="' + w + '" height="' + h + '" ' + (eager ? "" : 'loading="lazy" ') + 'decoding="async" referrerpolicy="no-referrer" onerror="this.remove()"></span>';
  }

  function renderBoard() {
    var list = filtered();
    var maxUnits = list.length ? list[0].units : 0;
    var total = list.reduce(function (n, c) { return n + c.units; }, 0);
    if (!list.length) {
      el.podium.innerHTML = '<div class="pg-empty" style="grid-column:1/-1;width:100%"><b>조건에 맞는 차종이 없어요</b><p>브랜드나 차종 분류를 바꿔 보세요.</p></div>';
      el.rankList.innerHTML = "";
      el.podiumSide.textContent = el.rankSide.textContent = "";
      return;
    }

    // TOP 3
    el.podium.innerHTML = list.slice(0, 3).map(function (c, i) {
      var pct = total ? (c.units / total * 100) : 0;
      var barW = maxUnits ? Math.max(3, c.units / maxUnits * 100) : 0;
      return '<article class="pod' + (i === 0 ? " is-first" : "") + '">' +
        '<div class="pod-top"><span class="pod-rank"><b>' + (i + 1) + '</b>위</span><span class="pod-brand ' + esc(c.key) + '">' + esc(brandLabel(c.key)) + "</span></div>" +
        imgTag(c, "pod-img", 260, 118, true) +
        '<h3 class="pod-name"><a href="' + esc(c.url || "#") + '" target="_blank" rel="noreferrer noopener">' + esc(c.name) + "</a></h3>" +
        '<p class="pod-meta"><span class="pod-units">' + esc(unitsText(c.units)) + '</span><span class="pod-cat">' + esc(c.category) + " · " + esc(c.month || state.month) + " 국내 판매</span></p>" +
        '<div class="pod-bar" aria-hidden="true"><i style="width:' + barW.toFixed(1) + '%"></i></div>' +
        '<p class="pod-share">공개 차종 합계의 ' + pct.toFixed(1) + "%</p></article>";
    }).join("");
    el.podiumSide.textContent = list.length + "개 차종 중 1~3위 · " + (state.month || "");

    // 전체 순위
    el.rankList.innerHTML = list.map(function (c, i) {
      var pct = total ? (c.units / total * 100) : 0;
      var barW = maxUnits ? Math.max(2, c.units / maxUnits * 100) : 0;
      return '<li class="rk-row' + (i < 3 ? " is-top" : "") + '">' +
        '<span class="rk-no">' + (i + 1) + "</span>" +
        imgTag(c, "rk-img", 62, 48, false) +
        '<div class="rk-main"><div class="rk-title"><span class="rk-brand ' + esc(c.key) + '">' + esc(brandLabel(c.key)) + "</span>" +
        '<a class="rk-name" href="' + esc(c.url || "#") + '" target="_blank" rel="noreferrer noopener">' + esc(c.name) + '</a><span class="rk-cat">' + esc(c.category) + "</span></div>" +
        '<div class="rk-bar" aria-hidden="true"><i style="width:' + barW.toFixed(1) + '%"></i></div></div>' +
        '<div class="rk-side"><b>' + esc(num(c.units)) + "<small>대</small></b><span>" + pct.toFixed(1) + "%</span></div></li>";
    }).join("");
    el.rankSide.textContent = (state.month || "") + " 국내 판매 대수 · " + list.length + "개 차종";
  }

  function renderCompare() {
    // 항상 전체 차종 기준으로 두 브랜드를 나란히 비교한다.
    var all = state.cars;
    var total = all.reduce(function (n, c) { return n + c.units; }, 0);
    var byBrand = {};
    BRANDS.forEach(function (b) { byBrand[b.key] = { total: 0, count: 0, top: null }; });
    all.forEach(function (c) {
      var t = byBrand[c.key];
      if (!t) return;
      t.total += c.units; t.count += 1;
      if (!t.top || c.units > t.top.units) t.top = c;
    });
    el.brandCards.innerHTML = BRANDS.map(function (b) {
      var t = byBrand[b.key] || { total: 0, count: 0, top: null };
      var pct = total ? t.total / total * 100 : 0;
      return '<article class="brand-card ' + b.key + '">' +
        '<div class="bc-top"><h3>' + esc(b.full) + '</h3><span class="rb line">' + t.count + "개 차종</span></div>" +
        '<p class="bc-total">' + esc(num(t.total)) + "<small>대</small></p>" +
        '<p class="bc-sub">공개 차종 합계의 ' + pct.toFixed(1) + "%</p>" +
        '<div class="bc-bar" aria-hidden="true"><i style="width:' + pct.toFixed(1) + '%"></i></div>' +
        (t.top ? '<p class="bc-win">가장 많이 팔린 차종 <b>' + esc(t.top.name) + " " + esc(unitsText(t.top.units)) + "</b></p>" : "") +
        "</article>";
    }).join("");

    var cats = categoriesFor("all");
    var sum = {};
    all.forEach(function (c) {
      if (!sum[c.category]) sum[c.category] = { hyundai: 0, kia: 0 };
      sum[c.category][c.key] = (sum[c.category][c.key] || 0) + c.units;
    });
    var rows = cats.map(function (c) {
      var s = sum[c.name] || {};
      var h = Number(s.hyundai) || 0, k = Number(s.kia) || 0;
      return "<tr><th scope=\"row\">" + esc(c.name) + "</th>" +
        '<td class="num' + (h ? "" : " zero") + '">' + (h ? esc(num(h)) + "<small>대</small>" : "—") + "</td>" +
        '<td class="num' + (k ? "" : " zero") + '">' + (k ? esc(num(k)) + "<small>대</small>" : "—") + "</td>" +
        '<td class="num">' + esc(num(h + k)) + "<small>대</small></td></tr>";
    }).join("");
    var hTot = byBrand.hyundai ? byBrand.hyundai.total : 0;
    var kTot = byBrand.kia ? byBrand.kia.total : 0;
    el.catCompare.innerHTML = '<table class="cmp-table"><thead><tr><th scope="col">차종 분류</th>' +
      '<th scope="col">현대</th><th scope="col">기아</th><th scope="col">합계</th></tr></thead><tbody>' + rows + "</tbody>" +
      '<tfoot><tr><th scope="row">합계</th><td class="num">' + esc(num(hTot)) + "<small>대</small></td>" +
      '<td class="num">' + esc(num(kTot)) + "<small>대</small></td><td class=\"num\">" + esc(num(hTot + kTot)) + "<small>대</small></td></tr></tfoot></table>";

    el.brandNotes.innerHTML = BRANDS.map(function (b) {
      var mall = state.malls[b.key] || {};
      var meta = mall.meta || {};
      var note = meta.note ? esc(meta.note) : "";
      var src = meta.sourceUrl ? '<a href="' + esc(meta.sourceUrl) + '" target="_blank" rel="noreferrer noopener">보도자료 보기 ↗</a>' : "";
      var page = '<a href="../malls/' + b.key + '.html">' + esc(b.label) + " 국내 판매순위 페이지</a>";
      return "<p><b>" + esc(b.full) + "</b> — " + note + " " + [src, page].filter(Boolean).join(" · ") + "</p>";
    }).join("");
  }

  function syncURL() {
    try {
      var q = new URLSearchParams();
      if (state.brand !== "all") q.set("brand", state.brand);
      if (state.cat) q.set("cat", state.cat);
      var s = q.toString();
      history.replaceState(null, "", location.pathname + (s ? "?" + s : ""));
    } catch (e) { /* noop */ }
  }

  function render() {
    if (!state.cars.length) return;
    renderControls();
    renderBoard();
  }

  function fillMeta() {
    var h = state.malls.hyundai || {}, k = state.malls.kia || {};
    var hm = h.meta || {}, km = k.meta || {};
    state.month = hm.monthLabel || km.monthLabel || "";
    state.updatedLabel = hm.updatedLabel || km.updatedLabel || "";
    el.updated.textContent = "갱신 " + state.updatedLabel;
    el.basis.textContent = state.updatedLabel + " 갱신 · " + state.month + " 국내 판매 대수(도매 기준)";
    el.ledeCount.textContent = state.cars.length + "개 차종";
    el.monthBanner.textContent = "가장 최근에 공식 발표된 기준 월은 " + state.month + "입니다. 두 회사는 전월 실적을 다음 달 초에 발표하며, 새 실적이 공개되면 기준 월과 숫자가 함께 바뀝니다. (" + state.updatedLabel + " 갱신)";
    var links = [];
    if (hm.sourceUrl && h.label) links.push('<a href="' + esc(hm.sourceUrl) + '" target="_blank" rel="noreferrer noopener">' + esc(h.label) + " 발표</a>");
    if (km.sourceUrl && k.label) links.push('<a href="' + esc(km.sourceUrl) + '" target="_blank" rel="noreferrer noopener">' + esc(k.label) + " 발표</a>");
    el.sourceLinks.innerHTML = links.join(" · ") || "현대자동차·기아 공식 발표";

    var total = state.cars.reduce(function (n, c) { return n + c.units; }, 0);
    var top = state.cars[0];
    el.statModels.textContent = state.cars.length + "개";
    el.statTotal.textContent = num(total) + "대";
    el.statTop.textContent = num(top.units) + "대";
    if (el.statTop.nextElementSibling) el.statTop.nextElementSibling.textContent = "1위 " + top.name;
  }

  function load() {
    if (state.loading) return;
    state.loading = true;
    el.loading.hidden = false;
    el.error.hidden = true;
    el.board.hidden = true;
    if (filterSec) filterSec.hidden = true;
    Promise.all([fetchJSON(DATA_URLS.hyundai), fetchJSON(DATA_URLS.kia)]).then(function (res) {
      state.malls = { hyundai: res[0], kia: res[1] };
      state.cars = buildCars(state.malls);
      if (!state.cars.length) throw new Error("no vehicle data");
      if (state.brand !== "all" && !state.cars.some(function (c) { return c.key === state.brand; })) state.brand = "all";
      fillMeta();
      if (filterSec) filterSec.hidden = false;
      el.board.hidden = false;
      render();
      renderCompare();
      el.loading.hidden = true;
      window.__rkCarRank = { state: state };
    }).catch(function (err) {
      el.loading.hidden = true;
      el.error.hidden = false;
      if (window.console) console.warn("[car-rank] load failed", err);
    }).finally(function () { state.loading = false; });
  }

  function bind() {
    el.brandSeg.addEventListener("click", function (e) {
      var b = e.target.closest("button[data-brand]");
      if (!b) return;
      state.brand = b.getAttribute("data-brand");
      state.cat = "";
      render(); syncURL();
    });
    el.catChips.addEventListener("click", function (e) {
      var b = e.target.closest("button[data-cat]");
      if (!b) return;
      state.cat = b.getAttribute("data-cat") || "";
      render(); syncURL();
    });
    el.retry.addEventListener("click", load);
  }

  function init() {
    bind();
    try {
      var q = new URLSearchParams(location.search);
      var br = q.get("brand");
      if (br === "hyundai" || br === "kia") state.brand = br;
      state.cat = q.get("cat") || "";
    } catch (e) { /* noop */ }
    load();
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
