/* 다이소 랭킹 — app.js
   데이터: data/ranking.json (급상승·일간·주간 각 100개 + 상품 상세/활용 콘텐츠) */
(function () {
  "use strict";

  var PRICE_TIERS = [1000, 2000, 3000, 5000];
  var CHUNK = 20;
  var LS_VIEW = "daiso.view";
  var LS_OFFER = "daiso.filters";

  var state = {
    data: null,
    period: "rising",
    category: "all",
    q: "",
    maxPrice: 0,
    pickup: false,
    inStock: false,
    view: "list",
    filtered: [],
    shown: 0,
    io: null
  };

  var el = {};
  ["updatedLabel", "footUpdated", "reloadBtn", "q", "clearQ", "tabs", "categoryChips",
   "countText", "periodDesc", "filterBtn", "filterDot", "activeFilters", "cards", "empty",
   "resetAll", "sentinel", "loading", "sheetBackdrop", "sheet", "sheetClose", "sheetBody",
   "ctaPrice", "ctaLink", "filterBackdrop", "filterSheet", "filterClose", "priceOpts",
   "optPickup", "optInStock", "viewOpts", "filterReset", "filterApply", "toTop", "adSlotBottom"
  ].forEach(function (id) { el[id] = document.getElementById(id); });

  /* ── utils ───────────────────────────── */
  function esc(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
  }
  function num(n) { return (n || 0).toLocaleString("ko-KR"); }
  function norm(s) { return String(s || "").toLowerCase().replace(/\s+/g, ""); }
  function store(key, val) {
    try { if (val === undefined) return localStorage.getItem(key); localStorage.setItem(key, val); }
    catch (e) { return null; }
  }

  /* ── 데이터 ──────────────────────────── */
  function load() {
    el.reloadBtn.classList.add("spin");
    fetch("data/ranking.json?v=" + Date.now(), { cache: "no-store" })
      .then(function (r) { if (!r.ok) throw new Error("HTTP " + r.status); return r.json(); })
      .then(function (data) {
        state.data = data;
        el.updatedLabel.textContent = data.meta.updatedLabel;
        el.footUpdated.textContent = data.meta.updatedLabel;
        buildChips();
        apply();
      })
      .catch(function () {
        el.updatedLabel.textContent = "데이터를 불러오지 못했어요";
        el.cards.innerHTML = "";
        el.empty.hidden = false;
        el.empty.querySelector("strong").textContent = "잠시 후 다시 시도해 주세요";
      })
      .then(function () { el.reloadBtn.classList.remove("spin"); });
  }

  function catList() {
    return (state.data.meta.categories || []).map(function (c) { return c[0]; });
  }

  function buildChips() {
    var counts = {};
    var items = state.data.periods[state.period].items;
    items.forEach(function (it) {
      var p = state.data.products[it.pdNo];
      var k = (p.category && p.category.large) || "기타";
      counts[k] = (counts[k] || 0) + 1;
    });
    var html = '<button type="button" class="chip is-on" data-cat="all">전체 <span class="n">' + items.length + "</span></button>";
    catList().forEach(function (c) {
      if (!counts[c]) return;
      html += '<button type="button" class="chip" data-cat="' + esc(c) + '">' + esc(c) +
        ' <span class="n">' + counts[c] + "</span></button>";
    });
    el.categoryChips.innerHTML = html;
    el.categoryChips.querySelectorAll(".chip").forEach(function (b) {
      b.addEventListener("click", function () {
        el.categoryChips.querySelectorAll(".chip").forEach(function (x) { x.classList.remove("is-on"); });
        b.classList.add("is-on");
        state.category = b.getAttribute("data-cat");
        apply();
        el.categoryChips.scrollTo({ left: b.offsetLeft - 60, behavior: "smooth" });
      });
    });
  }

  /* ── 필터/검색 ───────────────────────── */
  function currentItems() {
    return state.data.periods[state.period].items
      .map(function (it) { return { it: it, p: state.data.products[it.pdNo] }; })
      .filter(function (x) { return x.p; });
  }

  function passes(x, ignorePrice) {
    var p = x.p, it = x.it;
    if (state.category !== "all" && (p.category.large || "기타") !== state.category) return false;
    if (!ignorePrice && state.maxPrice && p.price > state.maxPrice) return false;
    if (state.pickup && !p.pickup) return false;
    if (state.inStock && (p.soldOut || p.stock === 0)) return false;
    if (state.q) {
      var hay = norm([p.name, p.summary, p.categoryText, p.audience, p.pair, (p.tags || []).join(" ")].join(" "));
      var toks = norm(state.q).split(/[,]/).filter(Boolean);
      for (var i = 0; i < toks.length; i++) { if (hay.indexOf(toks[i]) === -1) return false; }
    }
    return true;
  }

  function apply() {
    var all = currentItems();
    state.filtered = all.filter(function (x) { return passes(x, false); });
    state.shown = 0;
    el.cards.innerHTML = "";
    el.cards.className = "cards" + (state.view === "grid" ? " grid" : "");
    renderCount(all.length);
    renderActive();
    updateFilterUI(all);
    if (state.filtered.length === 0) {
      el.empty.hidden = false;
      el.loading.hidden = true;
    } else {
      el.empty.hidden = true;
      appendChunk();
    }
  }

  function renderCount(total) {
    var p = state.data.periods[state.period];
    var n = state.filtered.length;
    el.countText.textContent = n === total ? "전체 " + n + "개" : n + "개 / " + total + "개";
    el.periodDesc.textContent = p.desc;
  }

  function renderActive() {
    var bits = [];
    if (state.q) bits.push('<button type="button" class="af" data-clear="q">검색 <b>' + esc(state.q) + "</b> ✕</button>");
    if (state.category !== "all") bits.push('<button type="button" class="af" data-clear="cat">' + esc(state.category) + " ✕</button>");
    if (state.maxPrice) bits.push('<button type="button" class="af" data-clear="price">' + num(state.maxPrice) + "원 이하 ✕</button>");
    if (state.pickup) bits.push('<button type="button" class="af" data-clear="pickup">매장픽업 ✕</button>');
    if (state.inStock) bits.push('<button type="button" class="af" data-clear="stock">품절제외 ✕</button>');
    el.activeFilters.innerHTML = bits.join("");
    el.activeFilters.hidden = bits.length === 0;
    el.filterBtn.classList.toggle("is-on", !!(state.maxPrice || state.pickup || state.inStock));
    el.filterDot.hidden = !(state.maxPrice || state.pickup || state.inStock);
    el.activeFilters.querySelectorAll(".af").forEach(function (b) {
      b.addEventListener("click", function () {
        var k = b.getAttribute("data-clear");
        if (k === "q") { state.q = ""; el.q.value = ""; el.clearQ.hidden = true; }
        if (k === "cat") selectChip("all");
        if (k === "price") state.maxPrice = 0;
        if (k === "pickup") state.pickup = false;
        if (k === "stock") state.inStock = false;
        apply();
      });
    });
  }

  function selectChip(cat) {
    state.category = cat;
    el.categoryChips.querySelectorAll(".chip").forEach(function (x) {
      x.classList.toggle("is-on", x.getAttribute("data-cat") === cat);
    });
  }

  function updateFilterUI(all) {
    // 가격대별 개수는 카테고리·검색·기타 조건을 반영해 계산
    var base = all.filter(function (x) { return passes(x, true); });
    var html = '<button type="button" class="opt' + (state.maxPrice === 0 ? " is-on" : "") +
      '" data-price="0"><span>전체 가격</span><span class="n">' + base.length + "</span></button>";
    PRICE_TIERS.forEach(function (t) {
      var c = base.filter(function (x) { return x.p.price <= t; }).length;
      html += '<button type="button" class="opt' + (state.maxPrice === t ? " is-on" : "") +
        '" data-price="' + t + '"><span>' + num(t) + "원 이하</span><span class=\"n\">" + c + "</span></button>";
    });
    el.priceOpts.innerHTML = html;
    el.priceOpts.querySelectorAll(".opt").forEach(function (b) {
      b.addEventListener("click", function () {
        el.priceOpts.querySelectorAll(".opt").forEach(function (x) { x.classList.remove("is-on"); });
        b.classList.add("is-on");
        state.maxPrice = parseInt(b.getAttribute("data-price"), 10) || 0;
      });
    });
    el.optPickup.checked = state.pickup;
    el.optInStock.checked = state.inStock;
    el.viewOpts.querySelectorAll(".seg-btn").forEach(function (b) {
      b.classList.toggle("is-on", b.getAttribute("data-view") === state.view);
    });
  }

  /* ── 목록 렌더 ───────────────────────── */
  function deltaHTML(it) {
    if (state.period === "rising" && it.rise > 0) {
      return '<span class="delta up" title="다이소몰 지난 집계 대비 순위 상승">▲' + num(it.rise) + "</span>";
    }
    if (it.delta > 0) return '<span class="delta up" title="이전 집계 대비">▲' + num(it.delta) + "</span>";
    if (it.delta < 0) return '<span class="delta down" title="이전 집계 대비">▼' + num(-it.delta) + "</span>";
    if (it.delta === 0) return '<span class="delta same" title="이전 집계와 같음">―</span>';
    return "";
  }

  function badgeHTML(p, it) {
    var out = "";
    if (p.newProduct) out += '<span class="bdg newm">NEW</span>';
    if (it.badges.indexOf("급상승") !== -1 && !p.newProduct) out += '<span class="bdg rising">급상승</span>';
    return out ? '<div class="badges">' + out + "</div>" : "";
  }

  function markName(name) {
    var safe = esc(name);
    if (!state.q) return safe;
    var q = state.q.trim();
    if (q.length < 1) return safe;
    try {
      var re = new RegExp("(" + q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + ")", "i");
      return safe.replace(re, "<mark>$1</mark>");
    } catch (e) { return safe; }
  }

  function cardHTML(x, idx) {
    var it = x.it, p = x.p;
    var rankCls = it.rank <= 3 ? "rank r1" : "rank";
    var buy = p.purchaseLabel ? '<span class="buy">구매 <b>' + esc(p.purchaseLabel) + "</b></span>" : "";
    var rating = p.rating ? '<span class="rating"><span class="star">★</span><b>' + p.rating.toFixed(1) +
      "</b>(" + num(p.reviews) + ")</span>" : "";
    var lazy = idx < 4 ? "" : ' loading="lazy"';
    return '<li class="card" data-pd="' + esc(p.pdNo) + '">' +
      '<div class="rank-box"><span class="' + rankCls + '">' + it.rank + "</span>" + deltaHTML(it) + "</div>" +
      '<div class="thumb">' + '<img src="' + esc(p.image) + '" alt="" width="96" height="96"' + lazy + ' decoding="async" referrerpolicy="no-referrer">' + badgeHTML(p, it) + "</div>" +
      '<div class="info">' +
        '<p class="name">' + markName(p.name) + "</p>" +
        '<p class="summary">' + esc(p.summary) + "</p>" +
        '<div class="meta-row"><span class="price">' + num(p.price) + "<span>원</span></span>" + rating + buy + "</div>" +
        '<p class="cat">' + esc(p.categoryText) + "</p>" +
      "</div>" +
      '<button class="card-hit" type="button" aria-label="' + esc(p.name) + " 상세 보기\"></button>" +
      "</li>";
  }

  function appendChunk() {
    if (!state.data) return;
    var start = state.shown;
    var end = Math.min(start + CHUNK, state.filtered.length);
    if (start >= end) { el.loading.hidden = true; return; }
    var html = "";
    for (var i = start; i < end; i++) html += cardHTML(state.filtered[i], i);
    el.cards.insertAdjacentHTML("beforeend", html);
    state.shown = end;
    el.loading.innerHTML = state.shown >= state.filtered.length
      ? ""
      : '<span class="spinner"></span> 스크롤하면 ' + state.filtered.length + "위까지 이어집니다";
    el.loading.hidden = state.shown >= state.filtered.length;
    el.cards.querySelectorAll(".card:not([data-bound])").forEach(function (c) {
      c.setAttribute("data-bound", "1");
      c.querySelector(".card-hit").addEventListener("click", function () {
        openSheet(c.getAttribute("data-pd"));
      });
    });
  }

  function observe() {
    if (!("IntersectionObserver" in window)) return;
    state.io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) { if (e.isIntersecting) appendChunk(); });
    }, { rootMargin: "600px 0px" });
    state.io.observe(el.sentinel);
  }

  /* ── 상세 시트 ───────────────────────── */
  var lastFocus = null;

  function sheetHTML(p, it) {
    var badges = [];
    if (p.newProduct) badges.push('<span class="bdg newm">NEW</span>');
    if (it.badges.indexOf("급상승") !== -1) badges.push('<span class="bdg rising">급상승</span>');

    var stats = '<div class="stats">' +
      '<div class="stat"><b>' + (p.rating ? p.rating.toFixed(1) : "-") + "</b><span>별점 · 리뷰 " + num(p.reviews) + "</span></div>" +
      '<div class="stat"><b>' + esc(p.purchaseLabel || num(p.purchases) + "개") + "</b><span>누적 구매</span></div>" +
      '<div class="stat"><b>' + num(p.wish) + "</b><span>찜</span></div>" +
      "</div>";

    var deltaLine = "";
    if (state.period === "rising" && it.prevRank && it.nowRank) {
      deltaLine = '<div class="delta-line up">다이소몰 지난 집계 <b>' + num(it.prevRank) + "위</b> → 현재 <b>" +
        num(it.nowRank) + "위</b> · ▲" + num(it.rise) + "</div>";
    } else if (it.delta === 0) {
      deltaLine = '<div class="delta-line">이전 집계와 같은 순위입니다.</div>';
    } else if (it.delta > 0) {
      deltaLine = '<div class="delta-line up">이전 집계 대비 <b>▲' + num(it.delta) + "</b> 상승한 순위입니다.</div>";
    } else if (it.delta < 0) {
      deltaLine = '<div class="delta-line down">이전 집계 대비 <b>▼' + num(-it.delta) + "</b> 하락한 순위입니다.</div>";
    } else if (it.delta === null || it.delta === undefined) {
      deltaLine = '<div class="delta-line">이 랭킹에서 처음 기록된 순위입니다. 다음 갱신부터 이전 집계 대비 변동이 표시됩니다.</div>';
    }

    var specRows = (p.specs || []).map(function (s) {
      return "<tr><th>" + esc(s.label) + "</th><td>" + esc(s.value) + "</td></tr>";
    }).join("");
    specRows += "<tr><th>카테고리</th><td>" + esc(p.categoryText) + "</td></tr>";
    var ship = [];
    if (p.delivery) ship.push("택배배송");
    if (p.pickup) ship.push("매장픽업");
    if (ship.length) specRows += "<tr><th>이용</th><td>" + esc(ship.join(" · ")) + "</td></tr>";
    if (p.soldOut) specRows += '<tr><th>재고</th><td>품절</td></tr>';
    specRows += '<tr><th>품번</th><td>' + esc(p.pdNo) + " <span style=\"color:#b0b0b8\">· 매장에서 품번으로 찾을 수 있어요</span></td></tr>";

    var official = p.official
      ? '<details class="more"><summary>다이소몰 공식 상품설명 보기</summary><div class="official">' +
        esc(p.official) + (p.caution ? "\n\n[사용 시 주의사항]\n" + esc(p.caution) : "") + "</div></details>"
      : '<p class="note">이 상품의 공식 설명은 다이소몰에서 이미지로 제공되어, 여기에는 이름·규격·카테고리로 확인되는 정보만 정리했습니다.</p>';

    return '<div class="hero">' +
        '<div class="hero-img"><img src="' + esc(p.image) + '" alt="" decoding="async" referrerpolicy="no-referrer"></div>' +
        "<div>" +
          '<div class="hero-badges">' + badges.join("") + '<span class="bdg pick">' + esc(state.data.periods[state.period].label) + " " + it.rank + "위</span></div>" +
          "<h2 id=\"sheetTitle\">" + esc(p.name) + "</h2>" +
          '<p class="price">' + num(p.price) + "<span>원</span></p>" +
          '<p class="cat">' + esc(p.categoryText) + (p.brand ? " · " + esc(p.brand) : "") + "</p>" +
        "</div>" +
      "</div>" +
      stats + deltaLine +
      '<div class="sec"><h3><span class="ico">💡</span>한눈에 보는 상품 특징</h3><p class="lead">' + esc(p.summary) + "</p></div>" +
      '<div class="sec"><h3><span class="ico">🧽</span>어디에 쓰면 좋을까요?</h3><p class="body-text">' + esc(p.use) + "</p></div>" +
      '<div class="sec"><h3><span class="ico">✅</span>실생활 활용 팁</h3><ul class="tips">' +
        (p.tips || []).map(function (t) { return "<li>" + esc(t) + "</li>"; }).join("") + "</ul>" +
        '<p class="note">활용 팁은 상품명·규격·카테고리에서 확인되는 정보를 바탕으로 정리한 안내이며, 공식 상품설명과 다를 수 있습니다.</p>' +
      "</div>" +
      '<div class="sec"><h3><span class="ico">🙋</span>이런 분께 좋아요 · 함께 쓰면 좋은 것</h3>' +
        '<div class="pill-row"><span class="pill">' + esc(p.audience) + '</span><span class="pill">+ ' + esc(p.pair) + "</span></div>" +
      "</div>" +
      '<div class="sec"><h3><span class="ico">📦</span>상품 정보</h3><table class="spec"><tbody>' + specRows + "</tbody></table>" + official + "</div>" +
      '<div class="sec" style="padding-bottom:8px"><p class="note">가격·재고·순위는 수집 시점(' + esc(state.data.meta.updatedLabel) + ") 기준입니다. 구매 전 다이소몰에서 다시 확인하세요.</p></div>";
  }

  function openSheet(pdNo) {
    var p = state.data.products[pdNo];
    if (!p) return;
    var it = state.data.periods[state.period].items.filter(function (x) { return x.pdNo === pdNo; })[0] || { rank: 0, delta: 0 };
    lastFocus = document.activeElement;
    el.sheetBody.innerHTML = sheetHTML(p, it);
    el.sheetBody.scrollTop = 0;
    el.ctaPrice.textContent = num(p.price);
    el.ctaLink.href = p.detailUrl;
    el.sheet.hidden = false;
    el.sheetBackdrop.hidden = false;
    document.body.classList.add("no-scroll");
    if (history.state && history.state.sheet === pdNo) return;
    try { history.pushState({ sheet: pdNo }, "", "#p=" + pdNo); } catch (e) {}
    el.sheetClose.focus({ preventScroll: true });
  }

  function closeSheet(fromHistory) {
    if (el.sheet.hidden) return;
    el.sheet.hidden = true;
    el.sheetBackdrop.hidden = true;
    document.body.classList.remove("no-scroll");
    if (!fromHistory && history.state && history.state.sheet) {
      try { history.back(); } catch (e) {}
    }
    if (lastFocus && lastFocus.focus) lastFocus.focus({ preventScroll: true });
  }

  function openFilter() {
    el.filterSheet.hidden = false;
    el.filterBackdrop.hidden = false;
    document.body.classList.add("no-scroll");
    el.filterClose.focus({ preventScroll: true });
  }
  function closeFilter() {
    el.filterSheet.hidden = true;
    el.filterBackdrop.hidden = true;
    if (el.sheet.hidden) document.body.classList.remove("no-scroll");
  }

  /* ── 이벤트 ──────────────────────────── */
  el.tabs.addEventListener("click", function (e) {
    var b = e.target.closest(".tab");
    if (!b) return;
    var p = b.getAttribute("data-period");
    if (p === state.period) return;
    state.period = p;
    el.tabs.querySelectorAll(".tab").forEach(function (x) {
      x.classList.toggle("is-on", x === b);
      x.setAttribute("aria-pressed", x === b ? "true" : "false");
    });
    buildChips();
    state.category = "all";
    selectChip("all");
    apply();
    window.scrollTo({ top: 0, behavior: "smooth" });
  });

  var t = null;
  el.q.addEventListener("input", function () {
    el.clearQ.hidden = !el.q.value;
    clearTimeout(t);
    t = setTimeout(function () { state.q = el.q.value.trim(); apply(); }, 150);
  });
  el.clearQ.addEventListener("click", function () {
    el.q.value = ""; state.q = ""; el.clearQ.hidden = true; apply(); el.q.focus();
  });

  el.reloadBtn.addEventListener("click", function () {
    if (el.reloadBtn.classList.contains("spin")) return;
    load();
  });

  el.filterBtn.addEventListener("click", openFilter);
  el.filterClose.addEventListener("click", closeFilter);
  el.filterBackdrop.addEventListener("click", closeFilter);
  el.filterApply.addEventListener("click", function () {
    state.pickup = el.optPickup.checked;
    state.inStock = el.optInStock.checked;
    var on = el.viewOpts.querySelector(".seg-btn.is-on");
    state.view = on ? on.getAttribute("data-view") : "list";
    store(LS_VIEW, state.view);
    closeFilter();
    apply();
  });
  el.filterReset.addEventListener("click", function () {
    state.maxPrice = 0; state.pickup = false; state.inStock = false; state.view = "list";
    store(LS_VIEW, "list");
    updateFilterUI(currentItems());
    closeFilter();
    apply();
  });
  el.viewOpts.addEventListener("click", function (e) {
    var b = e.target.closest(".seg-btn");
    if (!b) return;
    el.viewOpts.querySelectorAll(".seg-btn").forEach(function (x) { x.classList.toggle("is-on", x === b); });
  });
  el.resetAll.addEventListener("click", function () {
    state.q = ""; el.q.value = ""; el.clearQ.hidden = true;
    state.maxPrice = 0; state.pickup = false; state.inStock = false;
    selectChip("all");
    apply();
  });

  el.sheetClose.addEventListener("click", function () { closeSheet(false); });
  el.sheetBackdrop.addEventListener("click", function () { closeSheet(false); });
  document.addEventListener("keydown", function (e) {
    if (e.key !== "Escape") return;
    if (!el.filterSheet.hidden) { closeFilter(); return; }
    closeSheet(false);
  });
  window.addEventListener("popstate", function () { closeSheet(true); });

  var ticking = false;
  window.addEventListener("scroll", function () {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(function () {
      el.toTop.classList.toggle("show", window.scrollY > 900);
      ticking = false;
    });
  }, { passive: true });
  el.toTop.addEventListener("click", function () { window.scrollTo({ top: 0, behavior: "smooth" }); });

  /* ── 시작 ────────────────────────────── */
  var savedView = store(LS_VIEW);
  if (savedView === "grid") state.view = "grid";
  observe();
  load();
})();
