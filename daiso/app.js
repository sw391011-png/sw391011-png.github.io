/* 랭킹킹 — app.js
   데이터: data/index.json + data/{daiso|uniqlo|musinsa}.json */
(function () {
  "use strict";

  var CHUNK = 20;
  var LS_MALL = "rk.mall";
  var LS_TAB = "rk.tab.";
  var LS_VIEW = "rk.view";
  var LS_REVIEWS = "rk.reviews";
  var LS_MCAT = "rk.mcat";
  var LS_MALL_BY_CAT = "rk.mallcat";

  var state = {
    index: null,
    mall: "daiso",
    mcat: "all",
    mallByCat: {},
    searchCat: "all",
    tabByMall: {},
    data: {},          // mallKey -> data (lazy)
    q: "",
    allMode: false,
    category: "all",
    maxPrice: 0,
    extra: {},
    view: "grid",
    filtered: [],
    shown: 0,
    io: null,
    loadingMall: {},
    searchIndex: null,
    loadingIndex: null,
    mallFilter: "all",
    mode: "rank",
    feedTab: "rising",
    feedCat: "all",
    rising: null,
    loadingRising: null,
    searchSort: "rel",
    compareOpen: false,
    favs: []
  };

  var el = {};
  ["updatedLabel", "footUpdated", "reloadBtn", "wishBtn", "wishCount", "searchBtn", "searchRow", "malls", "mcat", "tabs", "q", "clearQ", "allToggle",
   "categoryChips", "countText", "periodDesc", "basisLine", "filterBtn", "filterDot",
   "activeFilters", "cards", "empty", "resetAll", "sentinel", "loading", "sheetBackdrop",
   "sheet", "sheetClose", "sheetBody", "ctaLink", "ctaReview", "filterBackdrop", "filterSheet",
   "filterClose", "priceOpts", "extraOpts", "viewOpts", "filterReset", "filterApply", "toTop",
   "feedPanel", "feedTitle", "feedSub", "feedDate", "feedTabs", "feedNote", "feedList", "feedEmpty",
   "feedEmptyTitle", "feedEmptySub", "feedToRank", "wishPanel", "wishSub", "wishNote", "wishList",
   "wishEmpty", "wishClose", "wishToRank", "sortWrap", "sortSel", "compareBtn", "comparePanel"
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
  function readJSON(key, dflt) {
    try { var v = localStorage.getItem(key); return v ? JSON.parse(v) : dflt; } catch (e) { return dflt; }
  }
  function writeJSON(key, v) {
    try { localStorage.setItem(key, JSON.stringify(v)); } catch (e) {}
  }
  function mallMeta(key) {
    return (state.index.malls || []).filter(function (m) { return m.key === key; })[0];
  }
  function mallLabel(key) {
    var m = mallMeta(key);
    return m ? m.label : key;
  }
  function mallCat(key) {
    var m = mallMeta(key);
    return (m && m.cat) || "living";
  }
  function mallsIn(cat) {
    return (state.index.malls || []).filter(function (m) {
      return cat === "all" || m.cat === cat;
    }).map(function (m) { return m.key; });
  }
  function catOf(key) { return mallCat(key); }
  function currentData() { return state.data[state.mall]; }
  function currentTab() {
    var m = currentData();
    if (!m) return null;
    return state.tabByMall[state.mall] || Object.keys(m.tabs)[0];
  }

  /* ── 해시 라우팅 (#m=uniqlo&t=men&p=ID) ───── */
  function parseHash() {
    var out = {};
    (location.hash || "").replace(/^#/, "").split("&").forEach(function (kv) {
      if (!kv) return;
      var i = kv.indexOf("=");
      if (i < 0) return;
      out[decodeURIComponent(kv.slice(0, i))] = decodeURIComponent(kv.slice(i + 1));
    });
    return out;
  }
  function pushHash(extra) {
    var p = extra || {};
    var mall = p.m || state.mall;
    var tab = p.t || state.tabByMall[mall];
    var bits = ["m=" + encodeURIComponent(mall)];
    if (state.mcat && state.mcat !== "all") bits.unshift("c=" + encodeURIComponent(state.mcat));
    if (tab) bits.push("t=" + encodeURIComponent(tab));
    if (p.p) bits.push("p=" + encodeURIComponent(p.p));
    try { history.pushState({ rk: 1 }, "", "#" + bits.join("&")); } catch (e) {}
  }
  function replaceHash(extra) {
    var p = extra || {};
    var mall = p.m || state.mall;
    var tab = p.t || state.tabByMall[mall];
    var bits = ["m=" + encodeURIComponent(mall)];
    if (state.mcat && state.mcat !== "all") bits.unshift("c=" + encodeURIComponent(state.mcat));
    if (tab) bits.push("t=" + encodeURIComponent(tab));
    try { history.replaceState({ rk: 1 }, "", "#" + bits.join("&")); } catch (e) {}
  }

  /* ── 데이터 ──────────────────────────── */
  function loadIndex() {
    el.reloadBtn.classList.add("spin");
    fetch("data/index.json?v=" + Date.now(), { cache: "no-store" })
      .then(function (r) { if (!r.ok) throw new Error("HTTP " + r.status); return r.json(); })
      .then(function (idx) {
        state.index = idx;
        el.updatedLabel.textContent = idx.updatedLabel;
        el.footUpdated.textContent = idx.updatedLabel;
        var h = parseHash();
        var savedMall = store(LS_MALL);
        var cats = (idx.mallCategories || []).map(function (c) { return c.key; });
        if (h.c && cats.indexOf(h.c) >= 0) state.mcat = h.c;
        else if (store(LS_MCAT) && cats.indexOf(store(LS_MCAT)) >= 0) state.mcat = store(LS_MCAT);
        state.mallByCat = readJSON(LS_MALL_BY_CAT, {}) || {};
        renderCategories();
        var inCat = function (k) { return k && mallsIn(state.mcat).indexOf(k) >= 0; };
        var mall = h.m && mallMeta(h.m) && inCat(h.m) ? h.m
          : (savedMall && inCat(savedMall) ? savedMall
            : (inCat(state.mallByCat[state.mcat]) ? state.mallByCat[state.mcat] : mallsIn(state.mcat)[0]));
        return selectMall(mall, h.t || store(LS_TAB + mall), { hash: false, scroll: false }).then(function () {
          if (h.view === "rising") {
            state.feedCat = h.fc || "all";
            setMode("rising", { hash: false });
          } else if (h.view === "wish") {
            setMode("wish", { hash: false });
          }
        });
      })
      .catch(function () {
        el.updatedLabel.textContent = "데이터를 불러오지 못했어요";
        el.cards.innerHTML = "";
        el.empty.hidden = false;
        el.empty.querySelector("strong").textContent = "잠시 후 다시 시도해 주세요";
      })
      .then(function () { el.reloadBtn.classList.remove("spin"); });
  }

  function loadMall(key) {
    if (state.data[key]) return Promise.resolve(state.data[key]);
    if (state.loadingMall[key]) return state.loadingMall[key];
    state.loadingMall[key] = fetch("data/" + key + ".json?v=" + Date.now(), { cache: "no-store" })
      .then(function (r) { if (!r.ok) throw new Error("HTTP " + r.status); return r.json(); })
      .then(function (d) { state.data[key] = d; delete state.loadingMall[key]; return d; })
      .catch(function (e) { delete state.loadingMall[key]; throw e; });
    return state.loadingMall[key];
  }

  function catLabel(c) {
    if (c && c.short && typeof window !== "undefined" && window.innerWidth <= 560) return c.short;
    return (c && c.label) || "";
  }

  function renderCategories() {
    if (!el.mcat || !state.index) return;
    var cats = (state.index.mallCategories || [{ key: "all", label: "전체" }]).filter(function (c) {
      return c.key === "all" || mallsIn(c.key).length > 0;
    });
    var cur = state.mode === "rising" ? state.feedCat : (state.allMode ? state.searchCat : state.mcat);
    var counts = {};
    if (state.allMode && state.searchIndex) {
      (state.searchIndex.items || []).forEach(function (x) { counts[mallCat(x.m)] = (counts[mallCat(x.m)] || 0) + 1; });
    }
    el.mcat.innerHTML = cats.map(function (c) {
      var label = catLabel(c);
      if (state.allMode && c.key !== "all") label += " " + (counts[c.key] || 0);
      return '<option value="' + esc(c.key) + '"' + (c.key === cur ? " selected" : "") + ">" + esc(label) + "</option>";
    }).join("");
    el.mcat.value = cur;
  }

  function selectCat(cat) {
    if (state.mode === "rising") {
      if (cat === state.feedCat) return;
      state.feedCat = cat;
      renderCategories();
      renderFeed();
      try { history.replaceState({ rk: 1 }, "", "#view=rising" + (cat !== "all" ? "&fc=" + encodeURIComponent(cat) : "")); } catch (e) {}
      return;
    }
    if (cat === (state.allMode ? state.searchCat : state.mcat)) return;
    if (state.allMode) {
      state.searchCat = cat;
      renderCategories();
      apply();
      return;
    }
    state.mcat = cat;
    store(LS_MCAT, cat);
    renderCategories();
    var list = mallsIn(cat);
    if (!list.length) { renderMalls(); return; }
    if (cat !== "all" && mallCat(state.mall) === cat) { renderMalls(); pushHash({}); return; }
    var last = state.mallByCat[cat];
    var target = (last && list.indexOf(last) >= 0) ? last : list[0];
    selectMall(target, state.tabByMall[target], { hash: true });
  }

  function renderMalls() {
    if (!el.malls) return;
    var list = state.allMode ? [] : mallsIn(state.mcat);
    el.malls.hidden = state.allMode;
    var stamp = list.join(",");
    if (el.malls.getAttribute("data-built") !== stamp) {
      el.malls.innerHTML = list.map(function (key) {
        var m = mallMeta(key);
        if (!m) return "";
        return '<button class="mall" type="button" role="tab" data-mall="' + esc(m.key) + '">' +
          esc(m.label) + "</button>";
      }).join("");
      el.malls.setAttribute("data-built", stamp);
    }
    el.malls.querySelectorAll(".mall").forEach(function (b) {
      var on = b.getAttribute("data-mall") === state.mall;
      b.classList.toggle("is-on", on);
      b.setAttribute("aria-selected", on ? "true" : "false");
    });
    var cur = el.malls.querySelector(".mall.is-on");
    if (cur) { try { cur.scrollIntoView({ behavior: "smooth", inline: "center", block: "nearest" }); } catch (e) {} }
    mallFade();
  }

  function edgeFade(node) {
    if (!node) return;
    var max = node.scrollWidth - node.clientWidth;
    node.classList.toggle("fade-l", node.scrollLeft > 2);
    node.classList.toggle("fade-r", max > 2 && node.scrollLeft < max - 2);
  }

  function mallFade() {
    if (!el.malls || el.malls.hidden) return;
    edgeFade(el.malls);
    edgeFade(el.tabs);
    edgeFade(el.categoryChips);
  }

  function renderTabs() {
    var m = currentData();
    if (!m) { el.tabs.innerHTML = ""; return; }
    var keys = Object.keys(m.tabs);
    var cur = currentTab();
    if (keys.length === 1) {
      var only = m.tabs[keys[0]];
      el.tabs.className = "tabs single";
      el.tabs.innerHTML = '<div class="tab-single"><span>' + esc(only.label) + '</span><span class="n">' + only.count + "개</span></div>";
      el.tabs.setAttribute("aria-label", only.label);
      return;
    }
    el.tabs.className = "tabs";
    var html = "";
    keys.forEach(function (k) {
      var t = m.tabs[k];
      html += '<button class="tab' + (k === cur ? " is-on" : "") + '" type="button" role="tab" data-tab="' +
        esc(k) + '" aria-selected="' + (k === cur) + '">' + esc(t.label) + "</button>";
    });
    el.tabs.innerHTML = html;
    setTimeout(mallFade, 0);
    el.tabs.querySelectorAll(".tab").forEach(function (b) {
      b.addEventListener("click", function () {
        var k = b.getAttribute("data-tab");
        if (k === currentTab()) return;
        state.tabByMall[state.mall] = k;
        store(LS_TAB + state.mall, k);
        state.category = "all";
        state.maxPrice = 0; state.extra = {};
        pushHash({ m: state.mall, t: k });
        renderTabs();
        buildChips();
        apply();
        window.scrollTo({ top: 0, behavior: "smooth" });
      });
    });
  }

  function selectMall(key, tab, opts) {
    opts = opts || {};
    var meta = mallMeta(key);
    if (!meta) return Promise.resolve();
    var switching = state.mall !== key;
    state.mall = key;
    el.tabs.hidden = false;
    store(LS_MALL, key);
    state.mallByCat[meta.cat || "living"] = key;
    if (state.mcat !== "all") state.mallByCat[state.mcat] = key;
    writeJSON(LS_MALL_BY_CAT, state.mallByCat);
    renderMalls();
    el.countText.textContent = "불러오는 중…";
    el.periodDesc.textContent = "";
    return loadMall(key).then(function (d) {
      var tabs = Object.keys(d.tabs);
      if (tab && tabs.indexOf(tab) >= 0) state.tabByMall[key] = tab;
      else if (!state.tabByMall[key] || tabs.indexOf(state.tabByMall[key]) < 0) state.tabByMall[key] = tabs[0];
      store(LS_TAB + key, state.tabByMall[key]);
      if (switching) { state.category = "all"; state.maxPrice = 0; state.extra = {}; }
      renderTabs();
      buildChips();
      apply();
      if (opts.hash !== false) replaceHash({ m: key, t: state.tabByMall[key] });
      if (opts.scroll !== false && switching) window.scrollTo({ top: 0, behavior: "smooth" });
    }).catch(function () {
      el.countText.textContent = "데이터를 불러오지 못했어요";
      el.cards.innerHTML = "";
    });
  }

  /* ── 목록 소스 ───────────────────────── */
  function itemsOf(mallKey, tabKey) {
    var d = state.data[mallKey];
    if (!d) return [];
    var t = d.tabs[tabKey] || d.tabs[Object.keys(d.tabs)[0]];
    if (!t) return [];
    return t.items.map(function (it) {
      return { it: it, p: d.products[it.id], mall: mallKey, tab: t.label };
    }).filter(function (x) { return x.p; });
  }

  function currentItems() {
    if (state.allMode) return indexItems();
    return itemsOf(state.mall, currentTab());
  }

  function loadSearchIndex() {
    if (state.searchIndex) return Promise.resolve(state.searchIndex);
    if (state.loadingIndex) return state.loadingIndex;
    state.loadingIndex = fetch("data/search-index.json?v=" + Date.now(), { cache: "no-store" })
      .then(function (r) { if (!r.ok) throw new Error("HTTP " + r.status); return r.json(); })
      .then(function (d) { state.searchIndex = d; delete state.loadingIndex; return d; })
      .catch(function (e) { delete state.loadingIndex; throw e; });
    return state.loadingIndex;
  }

  function tabLabelOf(mall, tabKey) {
    var m = mallMeta(mall);
    if (!m) return "";
    var t = (m.tabs || []).filter(function (x) { return x.key === tabKey; })[0];
    return t ? t.label : "";
  }

  function indexItems() {
    var idx = state.searchIndex;
    if (!idx) return [];
    var out = [];
    (idx.items || []).forEach(function (it) {
      if (state.mallFilter !== "all" && it.m !== state.mallFilter) return;
      if (state.searchCat !== "all" && mallCat(it.m) !== state.searchCat) return;
      var ranks = it.t || [];
      var top = ranks[0] || ["", 0];
      out.push({
        it: { id: it.i, rank: top[1] || 0, delta: null, badges: [] },
        p: {
          id: it.i, name: it.n, price: it.p, image: it.im, brand: it.br || "",
          rating: it.r || 0, reviews: it.rv || 0, discountRate: it.d || 0, basePrice: null,
          metricText: it.mx || "", metricLabel: it.ml || "", type: it.k || "",
          category: { large: "", middle: "", small: "" }, categoryText: "",
          summary: "", tips: [], flags: it.f || [], productUrl: "", reviewUrl: "",
          specs: [], stats: {}, extra: {}
        },
        mall: it.m,
        tab: ranks.length
          ? tabLabelOf(it.m, top[0]) + " " + top[1] + "위"
          : mallLabel(it.m)
      });
    });
    return out;
  }

  function passes(x) {
    var p = x.p, it = x.it;
    var flags = p.flags || [];
    var hasDisc = (p.discountRate || 0) > 0 || flags.some(function (f) { return /할인/.test(f); });
    if (state.category !== "all" && (p.category.large || "기타") !== state.category) return false;
    if (state.maxPrice && p.price > state.maxPrice) return false;
    if (state.extra.soldout && flags.indexOf("품절") !== -1) return false;
    if (state.extra.pickup && !(x.mall === "daiso" ? (p.extra && p.extra["픽업"] === "가능") : true)) return false;
    if (state.extra.storeonly && flags.indexOf("일부매장제품") !== -1) return false;
    if (state.extra.discount && !hasDisc) return false;
    if (state.extra.freedelivery && flags.indexOf("무료배송") === -1) return false;
    if (state.extra.early && flags.indexOf("새벽배송") === -1) return false;
    if (state.q) {
      var hay = norm([p.name, p.brand, p.categoryText, p.summary, p.use, (p.tips || []).join(" ")].join(" "));
      var toks = norm(state.q).split(/[,]/).filter(Boolean);
      for (var i = 0; i < toks.length; i++) { if (hay.indexOf(toks[i]) === -1) return false; }
    }
    return true;
  }

  function apply() {
    var all = currentItems();
    state.filtered = sortFiltered(all.filter(passes));
    state.shown = 0;
    el.cards.innerHTML = "";
    el.cards.className = "cards" + (state.view === "grid" ? " grid" : "") + (state.allMode ? " mixed" : "");
    renderCount(all.length);
    renderBasis();
    renderActive();
    updateFilterUI(all);
    renderSearchTools();
    renderCompare();
    el.allToggle.classList.toggle("is-on", state.allMode);
    el.allToggle.setAttribute("aria-pressed", state.allMode ? "true" : "false");
    if (state.filtered.length === 0) {
      el.empty.hidden = false;
      el.loading.hidden = true;
    } else {
      el.empty.hidden = true;
      appendChunk();
    }
    setTimeout(mallFade, 0);
  }

  function sortFiltered(list) {
    if (!state.allMode || state.searchSort === "rel") return list;
    var arr = list.slice();
    var key = state.searchSort;
    var val = function (x) {
      if (key === "ratingDesc") return x.p.rating || 0;
      if (key === "reviewDesc") return x.p.reviews || 0;
      return x.p.price || 0;
    };
    arr = arr.filter(function (x) {
      if (key === "priceAsc" || key === "priceDesc") return (x.p.price || 0) > 0;
      if (key === "ratingDesc") return (x.p.rating || 0) > 0;
      if (key === "reviewDesc") return (x.p.reviews || 0) > 0;
      return true;
    });
    arr.sort(key === "priceAsc"
      ? function (a, b) { return val(a) - val(b); }
      : function (a, b) { return val(b) - val(a); });
    return arr;
  }

  function renderSearchTools() {
    if (!el.sortWrap) return;
    el.sortWrap.hidden = !state.allMode;
    el.sortSel.value = state.searchSort;
    el.compareBtn.hidden = !state.allMode;
    el.compareBtn.setAttribute("aria-pressed", state.compareOpen ? "true" : "false");
    el.compareBtn.classList.toggle("is-on", state.compareOpen);
    if (!state.allMode && state.compareOpen) { state.compareOpen = false; }
    el.comparePanel.hidden = !(state.allMode && state.compareOpen);
  }

  function renderCompare() {
    if (!el.comparePanel || !state.allMode || !state.compareOpen) return;
    var byMall = {};
    state.filtered.forEach(function (x) {
      var k = x.mall;
      var c = byMall[k] || (byMall[k] = { n: 0, min: 0, sum: 0, rated: 0, rate: 0, top: 0 });
      c.n += 1;
      var pr = x.p.price || 0;
      if (pr > 0) { if (!c.min || pr < c.min) c.min = pr; c.sum += pr; c.rated += 1; }
      if ((x.p.rating || 0) > c.top) c.top = x.p.rating || 0;
    });
    var rows = Object.keys(byMall).map(function (k) {
      var c = byMall[k];
      return '<tr><td>' + esc(mallLabel(k)) + '</td><td>' + c.n + '개</td><td>' +
        (c.min ? num(c.min) + "원" : "-") + '</td><td>' +
        (c.rated ? num(Math.round(c.sum / c.rated)) + "원" : "-") + '</td><td>' +
        (c.top ? c.top.toFixed(1) : "-") + "</td></tr>";
    }).join("");
    el.comparePanel.innerHTML = '<div class="cmp-head"><b>⚖️ 몰별 비교</b><span>현재 검색 결과 ' +
      state.filtered.length + '개 기준</span></div>' +
      (rows ? '<table class="cmp"><thead><tr><th>몰</th><th>결과</th><th>최저가</th><th>평균가</th><th>최고 평점</th></tr></thead><tbody>' +
        rows + '</tbody></table><p class="cmp-note">확인된 판매가 기준입니다. 배송비·개인별 쿠폰은 반영되지 않았고, 평점은 몰마다 기준이 다릅니다.</p>'
        : '<p class="cmp-note">비교할 결과가 없습니다.</p>');
  }

  function renderCount(total) {
    var n = state.filtered.length;
    el.countText.textContent = n === total ? "전체 " + n + "개" : n + "개 / " + total + "개";
    if (state.allMode) {
      el.periodDesc.textContent = "몰 통합 검색";
      return;
    }
    var m = currentData();
    var t = m && m.tabs[currentTab()];
    el.periodDesc.textContent = t ? t.desc : "";
  }

  function renderBasis() {
    if (state.allMode) {
      var catName = "";
      (state.index.mallCategories || []).forEach(function (c) { if (c.key === state.searchCat) catName = c.label; });
      el.basisLine.textContent = "수집된 " + ((state.index.malls || []).length) + "개 몰의 랭킹 상품 안에서 검색한 결과입니다" +
        (state.searchCat !== "all" ? "(분류: " + catName + ")" : "") + " · 몰마다 집계 기준이 다릅니다.";
      return;
    }
    var m = currentData();
    var t = m && m.tabs[currentTab()];
    if (!m || !t) { el.basisLine.textContent = ""; return; }
    el.basisLine.textContent = "기준: " + t.basis;
  }

  function renderActive() {
    var bits = [];
    if (state.q) bits.push('<button type="button" class="af" data-clear="q">검색 <b>' + esc(state.q) + "</b> ✕</button>");
    if (state.category !== "all") bits.push('<button type="button" class="af" data-clear="cat">' + esc(state.category) + " ✕</button>");
    if (state.maxPrice) bits.push('<button type="button" class="af" data-clear="price">' + num(state.maxPrice) + "원 이하 ✕</button>");
    var labels = { soldout: "품절 제외", pickup: "매장픽업", storeonly: "일부매장 제외", discount: "할인만" };
    Object.keys(state.extra).forEach(function (k) {
      if (state.extra[k]) bits.push('<button type="button" class="af" data-clear="x:' + k + '">' + labels[k] + " ✕</button>");
    });
    el.activeFilters.innerHTML = bits.join("");
    el.activeFilters.hidden = bits.length === 0;
    var on = !!(state.maxPrice || Object.keys(state.extra).some(function (k) { return state.extra[k]; }));
    el.filterBtn.classList.toggle("is-on", on);
    el.filterDot.hidden = !on;
    el.activeFilters.querySelectorAll(".af").forEach(function (b) {
      b.addEventListener("click", function () {
        var k = b.getAttribute("data-clear");
        if (k === "q") { state.q = ""; el.q.value = ""; el.clearQ.hidden = true; }
        if (k === "cat") selectChip("all");
        if (k === "price") state.maxPrice = 0;
        if (k.indexOf("x:") === 0) state.extra[k.slice(2)] = false;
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

  function buildChips() {
    if (state.allMode) {
      var idx = state.searchIndex;
      if (!idx) { el.categoryChips.innerHTML = ""; el.categoryChips.hidden = true; return; }
      var counts = {};
      var total = 0;
      (idx.items || []).forEach(function (x) {
        if (state.searchCat !== "all" && mallCat(x.m) !== state.searchCat) return;
        counts[x.m] = (counts[x.m] || 0) + 1;
        total += 1;
      });
      var mhtml = '<button type="button" class="chip' + (state.mallFilter === "all" ? " is-on" : "") +
        '" data-mallf="all">모든 몰 <span class="n">' + total + "</span></button>";
      (state.index.malls || []).forEach(function (m) {
        if (!counts[m.key]) return;
        mhtml += '<button type="button" class="chip' + (state.mallFilter === m.key ? " is-on" : "") +
          '" data-mallf="' + esc(m.key) + '">' + esc(m.label) + ' <span class="n">' + counts[m.key] + "</span></button>";
      });
      el.categoryChips.hidden = false;
      el.categoryChips.innerHTML = mhtml;
      el.categoryChips.querySelectorAll(".chip").forEach(function (b) {
        b.addEventListener("click", function () {
          state.mallFilter = b.getAttribute("data-mallf");
          buildChips();
          apply();
        });
      });
      return;
    }
    var items = currentItems();
    var named = items.filter(function (x) { return (x.p.category && x.p.category.large) || ""; });
    if (!named.length) { el.categoryChips.innerHTML = ""; el.categoryChips.hidden = true; return; }
    el.categoryChips.hidden = false;
    var counts = {};
    items.forEach(function (x) {
      var k = (x.p.category && x.p.category.large) || "기타";
      counts[k] = (counts[k] || 0) + 1;
    });
    var order = Object.keys(counts).sort(function (a, b) { return counts[b] - counts[a]; });
    if (order.length < 2) { el.categoryChips.innerHTML = ""; el.categoryChips.hidden = true; return; }
    var html = '<button type="button" class="chip is-on" data-cat="all">전체 <span class="n">' + items.length + "</span></button>";
    order.forEach(function (c) {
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
      });
    });
  }

  function updateFilterUI(all) {
    var meta = mallMeta(state.mall);
    var tiers = (meta && meta.priceTiers) || [];
    var html = '<button type="button" class="opt' + (state.maxPrice === 0 ? " is-on" : "") +
      '" data-price="0"><span>전체 가격</span><span class="n">' + all.length + "</span></button>";
    tiers.forEach(function (t) {
      var c = all.filter(function (x) { return x.p.price <= t; }).length;
      html += '<button type="button" class="opt' + (state.maxPrice === t ? " is-on" : "") +
        '" data-price="' + t + '"><span>' + num(t) + '원 이하</span><span class="n">' + c + "</span></button>";
    });
    el.priceOpts.innerHTML = html;
    el.priceOpts.querySelectorAll(".opt").forEach(function (b) {
      b.addEventListener("click", function () {
        el.priceOpts.querySelectorAll(".opt").forEach(function (x) { x.classList.remove("is-on"); });
        b.classList.add("is-on");
        state.maxPrice = parseInt(b.getAttribute("data-price"), 10) || 0;
      });
    });

    var extras = [];
    if (state.mall === "daiso") {
      extras = [["pickup", "매장 픽업 가능 상품만"], ["soldout", "품절 상품 제외"]];
    } else if (state.mall === "uniqlo") {
      extras = [["storeonly", "일부 매장 전용 상품 제외"]];
    } else if (state.mall === "musinsa") {
      extras = [["discount", "할인 중인 상품만"], ["soldout", "품절 상품 제외"]];
    } else if (state.mall === "naver") {
      extras = [["discount", "할인 중인 상품만"], ["freedelivery", "무료배송 상품만"]];
    } else if (state.mall === "costco") {
      extras = [["discount", "할인 중인 상품만"], ["soldout", "품절 상품 제외"]];
    } else if (state.mall === "emart") {
      extras = [["early", "새벽배송 상품만"], ["soldout", "품절 상품 제외"]];
    } else {
      extras = [["soldout", "품절 상품 제외"]];
    }
    el.extraOpts.innerHTML = extras.map(function (x) {
      return '<label class="switch-row"><input type="checkbox" data-x="' + x[0] + '"' +
        (state.extra[x[0]] ? " checked" : "") + " /><span>" + x[1] + "</span></label>";
    }).join("");
    el.extraOpts.querySelectorAll("input").forEach(function (inp) {
      inp.addEventListener("change", function () { state.extra[inp.getAttribute("data-x")] = inp.checked; });
    });

    el.viewOpts.querySelectorAll(".seg-btn").forEach(function (b) {
      b.classList.toggle("is-on", b.getAttribute("data-view") === state.view);
    });
  }

  /* ── 카드 ───────────────────────────── */
  function deltaHTML(it) {
    if (it.delta > 0) return '<span class="delta up" title="이전 집계 대비">▲' + num(it.delta) + "</span>";
    if (it.delta < 0) return '<span class="delta down" title="이전 집계 대비">▼' + num(-it.delta) + "</span>";
    if (it.delta === 0) return '<span class="delta same" title="이전 집계와 같음">―</span>';
    return "";
  }

  function badgeHTML(p, it) {
    var out = "";
    var flags = p.flags || [];
    if (it.badges && it.badges.indexOf("NEW") !== -1) out += '<span class="bdg newm">NEW</span>';
    if (it.badges && it.badges.indexOf("급상승") !== -1) out += '<span class="bdg rising">급상승</span>';
    if (flags.indexOf("품절") !== -1) out += '<span class="bdg sold">품절</span>';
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

  function ratingHTML(p) {
    if (!p.rating) return "";
    return '<span class="rating"><span class="star">★</span><b>' + Number(p.rating).toFixed(1) +
      "</b>" + (p.reviews ? "(" + num(p.reviews) + ")" : "") + "</span>";
  }

  function cardHTML(x, idx) {
    var it = x.it, p = x.p;
    var mLabel = mallMeta(x.mall) ? mallMeta(x.mall).label : x.mall;
    var lazy = idx < 8 ? "" : ' loading="lazy"';
    var rankNum = it.rank ? (it.rank < 10 ? "0" + it.rank : String(it.rank)) : "";
    var rankCls = it.rank <= 3 ? "rank r1" : "rank";
    var rankBox = (state.allMode || !it.rank) ? "" :
      '<div class="rank-box"><span class="' + rankCls + '">' + rankNum + "</span>" + deltaHTML(it) + "</div>";
    var mallTag = state.allMode
      ? '<span class="mall-tag">' + esc(mLabel) + (x.tab ? " · " + esc(x.tab) : "") + "</span>"
      : "";
    var priceRow;
    if (p.metricText) {
      priceRow = '<div class="price-row"><span class="price metric">' + esc(p.metricText) + "</span>" +
        (p.metricLabel ? '<span class="metric-note">' + esc(p.metricLabel) + "</span>" : "") + "</div>";
    } else if (p.price) {
      priceRow = '<div class="price-row">' +
        (p.discountRate ? '<span class="disc">' + p.discountRate + "%</span>" : "") +
        '<span class="price">' + num(p.price) + "<span>원</span></span>" +
        ((p.basePrice && p.discountRate) ? '<span class="was">' + num(p.basePrice) + "원</span>" : "") +
        "</div>";
    } else {
      priceRow = '<div class="price-row"><span class="price-none">가격 정보 없음</span></div>';
    }
    var sub = [];
    var ratingBit = ratingHTML(p);
    if (ratingBit) sub.push(ratingBit);
    var sales = p.extra && p.extra["누적 판매"];
    if (sales) sub.push('<span class="sales">' + esc(sales) + "</span>");
    var favOn = !!(window.RKFav && window.RKFav.has(x.mall, p.id));
    var buy = "";
    if (p.productUrl) {
      buy = '<a class="card-buy" href="' + esc(p.productUrl) + '" target="_blank" rel="noopener noreferrer" ' +
        'aria-label="' + esc(p.name) + (p.type === "vehicle" ? ' 공식 차종 정보 보기"' : ' 공식몰에서 구매"') + ">" +
        (p.type === "vehicle" ? "정보 보기" : "구매하기") + "</a>";
    }
    return '<li class="card' + ((state.allMode || !it.rank) ? " norank" : "") + '" data-mall="' + esc(x.mall) + '" data-id="' + esc(p.id) + '">' +
      '<div class="thumb"><img src="' + esc(p.image) + '" alt="" width="320" height="320"' + lazy +
        ' decoding="async" referrerpolicy="no-referrer">' + rankBox + badgeHTML(p, it) +
        '<button class="card-fav' + (favOn ? " on" : "") + '" type="button" data-fav="' + esc(x.mall) + ':' + esc(p.id) + '"' +
          ' aria-pressed="' + favOn + '" aria-label="' + esc(p.name) + ' 찜하기">' +
          '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21s-7.5-4.6-9.5-9A5.4 5.4 0 0 1 12 6.5 5.4 5.4 0 0 1 21.5 12c-2 4.4-9.5 9-9.5 9Z"/></svg>' +
        "</button></div>" +
      '<div class="info">' +
        mallTag +
        '<p class="name">' + markName(p.name) + "</p>" +
        (p.type === "vehicle" ? "" : '<p class="summary">' + esc(p.summary) + "</p>") +
        priceRow +
        (sub.length ? '<div class="sub-row">' + sub.join("") + "</div>" : "") +
        '<p class="cat">' + esc(p.categoryText) + (p.brand ? " · " + esc(p.brand) : "") + "</p>" +
        (x.note ? '<p class="wish-note">' + esc(x.note) + "</p>" : "") +
        buy +
      "</div>" +
      '<button class="card-hit" type="button" aria-label="' + esc(p.name) + ' 상세 보기"></button>' +
      "</li>";
  }

  function appendChunk() {
    if (!state.index) return;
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
        var mk = c.getAttribute("data-mall"), pid = c.getAttribute("data-id");
        if (state.data[mk]) { openSheet(mk, pid); return; }
        loadMall(mk).then(function () { openSheet(mk, pid); }).catch(function () {});
      });
      var buy = c.querySelector(".card-buy");
      if (buy) buy.addEventListener("click", function (e) { e.stopPropagation(); });
    });
    bindCardNodes(el.cards);
  }

  function observe() {
    if (!("IntersectionObserver" in window)) return;
    state.io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) { if (e.isIntersecting) appendChunk(); });
    }, { rootMargin: "600px 0px" });
    state.io.observe(el.sentinel);
  }

  /* ── 내 후기 (localStorage) ─────────────── */
  function reviewKey(mall, id) { return mall + ":" + id; }
  function myReview(mall, id) {
    var all = readJSON(LS_REVIEWS, {});
    return all[reviewKey(mall, id)] || null;
  }
  function saveMyReview(mall, id, rate, text) {
    var all = readJSON(LS_REVIEWS, {});
    all[reviewKey(mall, id)] = { rate: rate, text: text, ts: Date.now() };
    writeJSON(LS_REVIEWS, all);
  }
  function deleteMyReview(mall, id) {
    var all = readJSON(LS_REVIEWS, {});
    delete all[reviewKey(mall, id)];
    writeJSON(LS_REVIEWS, all);
  }

  /* ── 상세 시트 ───────────────────────── */
  var lastFocus = null;
  var sheetCtx = null;

  function starsHTML(rate, size) {
    var out = "";
    for (var i = 1; i <= 5; i++) {
      out += '<button type="button" class="star-btn' + (i <= rate ? " on" : "") + '" data-rate="' + i +
        '" aria-label="' + i + '점">★</button>';
    }
    return '<div class="stars' + (size ? " " + size : "") + '">' + out + "</div>";
  }

  /* ── 📈 가격 변화 그래프 (실제 수집가만) ───────────────── */
  var HIST_URL = "data/price-history/";

  function loadPriceHistory(mall) {
    state.priceHist = state.priceHist || {};
    state.loadingHist = state.loadingHist || {};
    if (state.priceHist[mall]) return Promise.resolve(state.priceHist[mall]);
    if (state.loadingHist[mall]) return state.loadingHist[mall];
    var p = fetch(HIST_URL + encodeURIComponent(mall) + ".json", { cache: "no-cache" })
      .then(function (r) { if (!r.ok) throw new Error("HTTP " + r.status); return r.json(); })
      .then(function (d) { state.priceHist[mall] = d; delete state.loadingHist[mall]; return d; })
      .catch(function (e) { delete state.loadingHist[mall]; throw e; });
    state.loadingHist[mall] = p;
    return p;
  }

  function won(v) { return num(v) + "원"; }

  function mdLabel(iso) {
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(iso || ""));
    return m ? (Number(m[2]) + "." + m[3]) : String(iso || "");
  }
  function ymdLabel(iso) {
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(iso || ""));
    return m ? (m[1] + "." + m[2] + "." + m[3]) : String(iso || "");
  }

  function priceWindow(hist, pid, period) {
    var days = (hist && hist.days) || [];
    var series = ((hist && hist.series) || {})[pid] || [];
    var start = 0;
    if (period && period !== "all") {
      var n = parseInt(period, 10);
      if (n > 0) start = Math.max(0, days.length - n);
    }
    var outDays = [], outVals = [];
    for (var i = start; i < days.length; i++) {
      outDays.push(days[i]);
      var v = series[i];
      outVals.push(typeof v === "number" && v > 0 ? v : null);
    }
    return { days: outDays, vals: outVals };
  }

  function histSummary(w) {
    var vals = w.vals.filter(function (v) { return v !== null; });
    if (!vals.length) return null;
    var first = vals[0], last = vals[vals.length - 1];
    return {
      count: vals.length, min: Math.min.apply(null, vals), max: Math.max.apply(null, vals),
      first: first, last: last, diff: last - first,
      pct: first ? ((last - first) / first) * 100 : 0
    };
  }

  function histChangeHTML(s) {
    if (!s) return "";
    if (s.diff === 0) return '<p class="ph-change">가격 변동 없음<small>기간 첫 기록 대비</small></p>';
    var down = s.diff < 0;
    return '<p class="ph-change ' + (down ? "down" : "up") + '">' +
      (down ? "▼" : "▲") + " " + num(Math.abs(s.diff)) + "원 (" +
      (s.pct > 0 ? "+" : "") + s.pct.toFixed(1) + "%)" +
      '<small>기간 첫 기록 대비</small></p>';
  }

  function histChipsHTML(s, isToday) {
    return '<div class="ph-chips">' +
      '<div class="ph-chip"><span>기간 최저가</span><b>' + won(s.min) + "</b></div>" +
      '<div class="ph-chip"><span>기간 최고가</span><b>' + won(s.max) + "</b></div>" +
      '<div class="ph-chip is-cur"><span>' + (isToday ? "현재 판매가" : "최근 기록가") + "</span><b>" + won(s.last) + "</b></div>" +
      "</div>";
  }

  function histRangeHTML(totalDays, period) {
    if (totalDays < 8) return "";
    var opts = [["7", "7일"], ["30", "30일"], ["all", "전체"]];
    return '<div class="ph-range">' + opts.map(function (o) {
      return '<button type="button" data-period="' + o[0] + '"' + (period === o[0] ? ' class="is-on"' : "") + ">" + o[1] + "</button>";
    }).join("") + "</div>";
  }

  function histFirstHTML(w) {
    var i = w.vals.length - 1;
    while (i >= 0 && w.vals[i] === null) i--;
    var val = i >= 0 ? w.vals[i] : null;
    var date = i >= 0 ? w.days[i] : "";
    var isToday = date === new Date(Date.now() + 9 * 3600 * 1000).toISOString().slice(0, 10);
    var priceLine = val !== null
      ? '<div class="ph-first-price"><span>' + (isToday ? "오늘 판매가" : "최근 기록가") + "</span><b>" + won(val) + "</b></div>"
      : '<div class="ph-first-price"><span>판매가</span><b>-</b></div>';
    return '<div class="ph-first">' +
      '<span class="ph-badge">기록 1일차</span>' +
      '<p class="ph-first-title">오늘부터 가격을 기록해요.</p>' +
      '<p class="ph-first-sub">가격 기록이 쌓이면 변화 그래프가 표시됩니다.</p>' +
      priceLine +
      '<p class="ph-note-line">' + ymdLabel(date) + " 기록 시작</p></div>";
  }

  function histTableHTML(w) {
    var rows = "";
    for (var i = 0; i < w.days.length; i++) {
      rows += "<tr><th>" + ymdLabel(w.days[i]) + "</th><td>" +
        (w.vals[i] === null ? "기록 없음" : won(w.vals[i])) + "</td></tr>";
    }
    return '<details class="ph-table"><summary>날짜별 기록 표 보기</summary>' +
      '<table class="spec"><tbody>' + rows + "</tbody></table></details>";
  }

  function histSVG(w, selected) {
    var W = histSVG.width || 320;
    var H = 140, pl = 44, pr = 14, pt = 12, pb = 22;
    var plotW = Math.max(40, W - pl - pr), plotH = H - pt - pb;
    var vals = w.vals.filter(function (v) { return v !== null; });
    var min = Math.min.apply(null, vals), max = Math.max.apply(null, vals);
    var lo = min, hi = max;
    if (min === max) { var pad = Math.max(1, Math.round(max * 0.05)); lo = min - pad; hi = max + pad; }
    var N = w.days.length;
    function x(i) { return N <= 1 ? pl + plotW / 2 : pl + (plotW * i) / (N - 1); }
    function y(v) { return pt + plotH - (hi === lo ? plotH / 2 : (plotH * (v - lo)) / (hi - lo)); }

    var grid = "", ticks = [hi, (hi + lo) / 2, lo];
    ticks.forEach(function (t) {
      var yy = y(t);
      grid += '<line x1="' + pl + '" y1="' + yy.toFixed(1) + '" x2="' + (pl + plotW) + '" y2="' + yy.toFixed(1) + '" stroke="#E5E7EB" stroke-width="1"/>';
      grid += '<text x="' + (pl - 6) + '" y="' + (yy + 3).toFixed(1) + '" text-anchor="end" font-size="9.5" fill="#9a9aa3">' + num(Math.round(t)) + "</text>";
    });

    // null 구간은 선을 끊는다(보간 금지).
    var runs = [], cur = [];
    for (var i = 0; i < N; i++) {
      if (w.vals[i] === null) { if (cur.length) { runs.push(cur); cur = []; } }
      else cur.push(i);
    }
    if (cur.length) runs.push(cur);

    var area = "", line = "", dots = "";
    runs.forEach(function (run) {
      var d = run.map(function (i, k) { return (k ? "L" : "M") + x(i).toFixed(1) + " " + y(w.vals[i]).toFixed(1); }).join(" ");
      if (run.length > 1) {
        area += '<path d="' + d + " L" + x(run[run.length - 1]).toFixed(1) + " " + (pt + plotH) + " L" + x(run[0]).toFixed(1) + " " + (pt + plotH) + ' Z" fill="url(#phGrad)"/>';
        line += '<path d="' + d + '" fill="none" stroke="#2563EB" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>';
      }
      if (N <= 14 || run.length === 1) {
        run.forEach(function (i) {
          dots += '<circle cx="' + x(i).toFixed(1) + '" cy="' + y(w.vals[i]).toFixed(1) + '" r="3" fill="#fff" stroke="#2563EB" stroke-width="2"/>';
        });
      }
    });

    var selIdx = -1;
    if (selected !== null && selected !== undefined && w.vals[selected] !== null) selIdx = selected;
    var sel = '<g class="ph-selg" style="display:none">' +
      '<line class="ph-selline" x1="0" y1="' + pt + '" x2="0" y2="' + (pt + plotH) + '" stroke="#2563EB" stroke-width="1" stroke-dasharray="3 3" opacity=".5"/>' +
      '<circle class="ph-selpt" cx="0" cy="0" r="5" fill="#2563EB" stroke="#fff" stroke-width="2"/>' +
      "</g>";
    if (selIdx >= 0) {
      var sx = x(selIdx).toFixed(1), sy = y(w.vals[selIdx]).toFixed(1);
      sel = '<g class="ph-selg">' +
        '<line class="ph-selline" x1="' + sx + '" y1="' + pt + '" x2="' + sx + '" y2="' + (pt + plotH) + '" stroke="#2563EB" stroke-width="1" stroke-dasharray="3 3" opacity=".5"/>' +
        '<circle class="ph-selpt" cx="' + sx + '" cy="' + sy + '" r="5" fill="#2563EB" stroke="#fff" stroke-width="2"/>' +
        "</g>";
    }

    var labels = "", picks = N <= 1 ? [0] : (N === 2 ? [0, N - 1] : [0, Math.floor((N - 1) / 2), N - 1]);
    picks.forEach(function (i, k) {
      var anchor = k === 0 ? "start" : (k === picks.length - 1 ? "end" : "middle");
      labels += '<text x="' + x(i).toFixed(1) + '" y="' + (H - 6) + '" text-anchor="' + anchor + '" font-size="9.5" fill="#9a9aa3">' + mdLabel(w.days[i]) + "</text>";
    });

    var aria = "가격 기록 " + vals.length + "건. 최저 " + won(min) + ", 최고 " + won(max) + ", 최근 " + won(vals[vals.length - 1]) + ".";
    return '<svg viewBox="0 0 ' + W + " " + H + '" width="' + W + '" height="' + H + '" role="img" aria-label="' + esc(aria) + '">' +
      '<defs><linearGradient id="phGrad" x1="0" y1="0" x2="0" y2="1">' +
      '<stop offset="0%" stop-color="#2563EB" stop-opacity=".15"/><stop offset="100%" stop-color="#2563EB" stop-opacity="0"/></linearGradient></defs>' +
      grid + area + line + dots + sel + labels +
      '<rect class="ph-hit" x="' + pl + '" y="0" width="' + plotW + '" height="' + (pt + plotH) + '" fill="transparent"/>' +
      "</svg><div class=\"ph-tip\" hidden></div>";
  }

  function drawPriceChart(box, w, sel) {
    var W = Math.max(240, Math.floor(box.clientWidth || 300));
    histSVG.width = W;
    box.innerHTML = histSVG(w, sel);
    var svg = box.querySelector("svg"), tip = box.querySelector(".ph-tip");
    if (!svg || !tip) return;
    var pl = 44, pr = 14, H = 140, pt = 12, pb = 22, plotH = H - pt - pb, N = w.days.length;
    function px(i) {
      var plotW = Math.max(40, W - pl - pr);
      return N <= 1 ? pl + plotW / 2 : pl + (plotW * i) / (N - 1);
    }
    function py(v) {
      var vals = w.vals.filter(function (x) { return x !== null; });
      var min = Math.min.apply(null, vals), max = Math.max.apply(null, vals);
      var lo = min, hi = max, plotW = 1;
      if (min === max) { var pad = Math.max(1, Math.round(max * 0.05)); lo = min - pad; hi = max + pad; }
      var plotWid = Math.max(40, W - pl - pr);
      return pt + plotH - (hi === lo ? plotH / 2 : (plotH * (v - lo)) / (hi - lo));
    }
    function placeSel(i) {
      var g = svg.querySelector(".ph-selg");
      if (!g) return;
      if (i === null || w.vals[i] === null || w.vals[i] === undefined) { g.style.display = "none"; return; }
      g.style.display = "";
      var lx = px(i).toFixed(1), ly = py(w.vals[i]).toFixed(1);
      var ln = g.querySelector(".ph-selline"), ptg = g.querySelector(".ph-selpt");
      if (ln) { ln.setAttribute("x1", lx); ln.setAttribute("x2", lx); }
      if (ptg) { ptg.setAttribute("cx", lx); ptg.setAttribute("cy", ly); }
    }
    function nearest(clientX) {
      var rect = svg.getBoundingClientRect();
      var plotW = Math.max(1, rect.width - pl - pr);
      var r = (clientX - rect.left - pl) / plotW;
      r = Math.min(1, Math.max(0, r));
      var i = Math.round(r * Math.max(1, N - 1));
      if (w.vals[i] === null) {
        for (var k = 1; k < N; k++) {
          if (i - k >= 0 && w.vals[i - k] !== null) { i = i - k; break; }
          if (i + k < N && w.vals[i + k] !== null) { i = i + k; break; }
        }
      }
      return i;
    }
    function show(ev) {
      var i = nearest(ev.clientX);
      if (w.vals[i] === null || w.vals[i] === undefined) return;
      var pw = px(i);
      tip.innerHTML = won(w.vals[i]) + "<small>" + ymdLabel(w.days[i]) + "</small>";
      tip.hidden = false;
      tip.style.left = Math.min(W - 28, Math.max(28, pw)) + "px";
      placeSel(i);
    }
    placeSel(sel);
    svg.addEventListener("pointerdown", show);
    svg.addEventListener("pointermove", function (ev) { if (ev.pointerType === "mouse" || ev.buttons) show(ev); });
    svg.addEventListener("pointerleave", function () { tip.hidden = true; placeSel(sel); });
  }

  function renderPriceHistory(mall, p) {
    var sec = el.sheetBody.querySelector("#priceHist");
    if (!sec) return;
    var body = sec.querySelector(".ph-body");
    loadPriceHistory(mall).then(function (h) {
      if (!sec.isConnected || !el.sheetBody.contains(sec)) return;
      var all = priceWindow(h, p.id, "all");
      var s = histSummary(all);
      if (!s) {
        body.innerHTML = '<p class="ph-empty">아직 이 상품의 가격 기록이 없어요. 다음 자동 갱신부터 기록됩니다.</p>' +
          '<p class="note">랭킹킹이 실제 수집한 판매가만 기록합니다.</p>';
        return;
      }
      if (s.count < 2) {
        body.innerHTML = histFirstHTML(all) +
          '<p class="note">랭킹킹이 실제 수집한 판매가 기록입니다. 개인별 쿠폰, 배송비 및 옵션에 따라 실제 결제 금액은 달라질 수 있습니다.</p>';
        return;
      }
      var totalDays = (h.days || []).length;
      var period = totalDays >= 8 ? "30" : "all";
      function paint() {
        var w = priceWindow(h, p.id, period);
        var ss = histSummary(w) || s;
        var today = new Date(Date.now() + 9 * 3600 * 1000).toISOString().slice(0, 10);
        var isToday = w.days[w.days.length - 1] === today;
        body.innerHTML =
          '<div class="ph-top">' + histRangeHTML(totalDays, period) + "</div>" +
          histChipsHTML(ss, isToday) + histChangeHTML(ss) +
          '<div class="ph-chart" id="phChart"></div>' +
          histTableHTML(w) +
          '<p class="note">랭킹킹이 실제 수집한 판매가 기록입니다. 개인별 쿠폰, 배송비 및 옵션에 따라 실제 결제 금액은 달라질 수 있습니다.</p>';
        body.querySelectorAll(".ph-range button").forEach(function (b) {
          b.addEventListener("click", function () {
            var next = b.getAttribute("data-period");
            if (next === period) return;
            period = next;
            paint();
          });
        });
        var box = body.querySelector("#phChart");
        if (box) {
          requestAnimationFrame(function () { drawPriceChart(box, w, w.vals.length - 1); });
        }
      }
      paint();
    }).catch(function () {
      if (!sec.isConnected) return;
      body.innerHTML = '<p class="ph-empty">가격 기록을 불러오지 못했어요. 잠시 후 다시 열어 주세요.</p>';
    });
  }

  function sheetHTML(p, it, mall, tabLabel) {
    var meta = mallMeta(mall);
    var mallLabel = meta ? meta.label : mall;
    var flags = p.flags || [];
    var badges = [];
    (it.badges || []).forEach(function (b) {
      if (b === "NEW") badges.push('<span class="bdg newm">NEW</span>');
      if (b === "급상승") badges.push('<span class="bdg rising">급상승</span>');
    });
    if (flags.indexOf("품절") !== -1) badges.push('<span class="bdg sold">품절</span>');
    badges.push('<span class="bdg pick">' + esc(mallLabel) + " " + esc(tabLabel || "") + " " + it.rank + "위</span>");

    var stats = p.type === "vehicle"
      ? '<div class="stats">' +
          '<div class="stat"><b>' + esc(p.metricText || "-") + "</b><span>" + esc(p.metricLabel || "국내 판매") + "</span></div>" +
          '<div class="stat"><b>' + esc(p.rankMonth || "-") + "</b><span>집계 기준월</span></div>" +
          '<div class="stat"><b>' + esc(p.maker || "-") + "</b><span>발표 회사</span></div>" +
          "</div>"
      : '<div class="stats">' +
        '<div class="stat"><b>' + (p.rating ? Number(p.rating).toFixed(1) : "-") + "</b><span>공식 별점</span></div>" +
        '<div class="stat"><b>' + (p.reviews ? num(p.reviews) : "-") + "</b><span>공식 후기</span></div>" +
        '<div class="stat"><b>' + num(p.price) + "</b><span>판매가(원)</span></div>" +
        "</div>";

    var deltaLine = "";
    if (it.delta > 0) deltaLine = '<div class="delta-line up">이전 집계 대비 <b>▲' + num(it.delta) + "</b> 상승</div>";
    else if (it.delta < 0) deltaLine = '<div class="delta-line down">이전 집계 대비 <b>▼' + num(-it.delta) + "</b> 하락</div>";
    else if (it.delta === null || it.delta === undefined) deltaLine = '<div class="delta-line">이 랭킹에서 처음 기록된 순위입니다. 다음 갱신부터 변동이 표시됩니다.</div>';

    var chartSec = (p.price && p.type !== "vehicle")
      ? '<div class="sec price-hist" id="priceHist" data-mall="' + esc(mall) + '" data-id="' + esc(p.id) + '">' +
          '<h3><span class="ico">📈</span>가격 변화</h3>' +
          '<div class="ph-body"><p class="ph-loading">가격 기록을 불러오는 중…</p></div>' +
        "</div>"
      : "";

    var mine = myReview(mall, p.id) || { rate: 0, text: "" };
    var mineHTML = '<div class="sec mine" id="mineSec">' +
      "<h3><span class=\"ico\">✍️</span>내 한줄 후기 &amp; 별점</h3>" +
      starsHTML(mine.rate || 0) +
      '<textarea id="myText" rows="2" maxlength="200" placeholder="이 상품, 어땠나요? (한 줄)">' + esc(mine.text || "") + "</textarea>" +
      '<div class="mine-actions">' +
        '<button class="btn primary sm" type="button" id="mySave">저장</button>' +
        '<button class="btn ghost sm" type="button" id="myDel"' + (myReview(mall, p.id) ? "" : " hidden") + ">삭제</button>" +
        '<span class="mine-saved" id="mySaved" hidden>저장됨</span>' +
      "</div>" +
      '<p class="note">내 후기는 이 기기에만 저장되며, 다른 사람과 공유되지 않습니다. 공식 후기는 아래 ‘공식몰 후기’에서 확인하세요.</p>' +
      "</div>";

    var officialReview = "";
    if ((p.reviewSample || []).length) {
      officialReview = '<div class="sec"><h3><span class="ico">💬</span>공식 후기 발췌</h3><ul class="reviews">' +
        p.reviewSample.map(function (r) {
          return '<li><div class="rv-top"><span class="rv-rate">★ ' + (r.rate || "-") + "</span>" +
            '<span class="rv-meta">' + esc(r.meta || "") + "</span></div>" +
            '<p class="rv-body">' + esc(r.body) + "</p></li>";
        }).join("") +
        "</ul>" +
        '<a class="inline-link" href="' + esc(p.reviewUrl) + '" target="_blank" rel="noopener noreferrer">' +
          esc(mallLabel) + " 공식 후기 전체 보기 ↗</a>" +
        '<p class="note">유니클로가 공개한 실제 구매 후기 중 최신 3건을 그대로 옮겼습니다.</p></div>';
    } else {
      officialReview = '<div class="sec"><h3><span class="ico">💬</span>공식 후기</h3>' +
        (p.type === "vehicle"
          ? '<p class="body-text">공식 별점·후기 데이터는 제공되지 않습니다. 판매 대수는 제조사가 발표한 월간 실적 숫자입니다.</p>'
          : p.reviews
          ? '<p class="body-text">공식 별점 <b>' + Number(p.rating).toFixed(1) + "</b> · 후기 <b>" + num(p.reviews) + "건</b>이 등록되어 있습니다.</p>"
          : '<p class="body-text">이 상품은 공개된 후기 요약이 없습니다.</p>') +
        '<a class="inline-link" href="' + esc(p.reviewUrl) + '" target="_blank" rel="noopener noreferrer">' +
          esc(mallLabel) + (p.type === "vehicle" ? " 공식 차종 정보 보기 ↗</a>" : " 상품 페이지에서 후기 보기 ↗</a>") +
        '<p class="note">' + (
          p.type === "vehicle" ? "판매 대수는 제조사가 월간 판매 실적 보도자료로 발표한 숫자입니다(도매 기준)."
          : mall === "daiso" ? "다이소몰 상품 페이지의 ‘리뷰’ 탭에서 실제 구매 후기를 볼 수 있습니다."
          : mall === "musinsa" ? "무신사 상품 페이지의 ‘스냅·후기’ 영역에서 실제 구매 후기를 볼 수 있습니다."
          : mall === "uniqlo" ? "유니클로 상품 페이지의 리뷰 영역에서 실제 구매 후기를 볼 수 있습니다."
          : mall === "naver" ? "스마트스토어 상품 페이지의 구매평에서 실제 후기를 볼 수 있습니다."
          : mall === "costco" ? "코스트코 상품 페이지의 후기(리뷰) 영역에서 실제 후기를 볼 수 있습니다."
          : mall === "kakao" ? "상품 후기는 카카오톡 선물하기에서 확인할 수 있어요."
          : mall === "kurly" ? "자세한 상품 후기는 컬리 상품 페이지에서 확인해 주세요."
          : mall === "samsung" ? "상품 후기 및 구매 정보는 삼성닷컴에서 확인해 주세요."
          : mall === "nike" ? "상품 리뷰 및 착용 관련 정보는 나이키 공식몰에서 확인해 주세요."
          : mall === "hwahae" ? "화해 상품 페이지의 후기·성분 정보에서 실제 사용 후기를 볼 수 있습니다."
          : mall === "hanssem" ? "한샘몰 상품 페이지의 포토리뷰·상품평에서 실제 후기를 볼 수 있습니다."
          : mall === "yes24" ? "예스24 상품 페이지의 회원리뷰에서 실제 독자 후기를 볼 수 있습니다."
          : mall === "aladin" ? "알라딘 상품 페이지의 마이리뷰·한줄평에서 실제 독자 후기를 볼 수 있습니다."
          : mall === "aliexpress" ? "알리익스프레스 상품 페이지의 리뷰 영역에서 실제 구매 후기를 볼 수 있습니다."
          : "SSG 상품 페이지의 상품평에서 실제 후기를 볼 수 있습니다."
        ) + "</p></div>";
    }

    var specRows = (p.specs || []).map(function (s) {
      return "<tr><th>" + esc(s.label) + "</th><td>" + esc(s.value) + "</td></tr>";
    }).join("");
    if (p.categoryText && p.type !== "vehicle") specRows += "<tr><th>카테고리</th><td>" + esc(p.categoryText) + "</td></tr>";
    if (p.brand && p.type !== "vehicle") specRows += "<tr><th>브랜드</th><td>" + esc(p.brand) + "</td></tr>";

    var officialBlock = p.official
      ? '<details class="more"><summary>공식 상품 설명 보기</summary><div class="official">' + esc(p.official) +
        (p.caution ? "\n\n[취급·주의]\n" + esc(p.caution) : "") + "</div></details>"
      : (p.type === "vehicle"
        ? '<p class="note">차종 제원·가격·옵션은 각 제조사 공식 차종 페이지에서 확인하세요.</p>'
        : mall === "musinsa"
        ? '<p class="note">무신사는 상품 설명을 이미지로 제공합니다. 자세한 설명은 상품 페이지에서 확인하세요.</p>'
        : '<p class="note">자세한 상품 설명은 공식몰 상품 페이지에서 확인하세요.</p>');

    return '<div class="hero">' +
        '<div class="hero-img"><img src="' + esc(p.image) + '" alt="" decoding="async" referrerpolicy="no-referrer"></div>' +
        "<div>" +
          '<div class="hero-badges">' + badges.join("") + "</div>" +
          '<div class="hero-title-row"><h2 id="sheetTitle">' + esc(p.name) + "</h2>" +
            '<button class="sheet-fav' + ((window.RKFav && window.RKFav.has(mall, p.id)) ? " on" : "") + '" type="button" id="sheetFav"' +
              ' aria-pressed="' + !!(window.RKFav && window.RKFav.has(mall, p.id)) + '" aria-label="찜하기">' +
              '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21s-7.5-4.6-9.5-9A5.4 5.4 0 0 1 12 6.5 5.4 5.4 0 0 1 21.5 12c-2 4.4-9.5 9-9.5 9Z"/></svg>' +
            "</button></div>" +
          (p.metricText
            ? '<p class="price">' + esc(p.metricText) + (p.metricLabel ? '<span class="was">' + esc(p.metricLabel) + "</span>" : "") + "</p>"
            : (p.price
              ? '<p class="price">' + num(p.price) + "<span>원</span>" +
                (p.basePrice && p.discountRate ? '<span class="was">' + num(p.basePrice) + "원</span>" : "") + "</p>"
              : '<p class="price-none">가격 정보 없음</p>')) +
          '<p class="cat">' + esc(p.categoryText) + (p.brand ? " · " + esc(p.brand) : "") + "</p>" +
        "</div>" +
      "</div>" +
      stats + chartSec + deltaLine +
      '<div class="sec"><h3><span class="ico">💡</span>' + (p.type === "vehicle" ? "이 차종은" : "한눈에 보는 상품 특징") + '</h3><p class="lead">' + esc(p.summary) + "</p></div>" +
      (p.use ? '<div class="sec"><h3><span class="ico">🧭</span>어디에 쓰면 좋을까요?</h3><p class="body-text">' + esc(p.use) + "</p></div>" : "") +
      ((p.tips || []).length ? '<div class="sec"><h3><span class="ico">✅</span>활용 팁</h3><ul class="tips">' +
        p.tips.map(function (t) { return "<li>" + esc(t) + "</li>"; }).join("") + "</ul>" +
        '<p class="note">활용 팁은 상품명·카테고리·공식 설명에서 확인되는 정보를 바탕으로 정리한 안내이며, 공식 설명과 다를 수 있습니다.</p>' +
        "</div>" : "") +
      mineHTML +
      officialReview +
      '<div class="sec"><h3><span class="ico">📦</span>상품 정보</h3><table class="spec"><tbody>' + specRows + "</tbody></table>" + officialBlock + "</div>" +
      '<div class="sec" style="padding-bottom:8px"><p class="note">가격·순위·후기 수는 수집 시점(' +
        esc((currentData() && currentData().meta.updatedLabel) || "") + ") 기준입니다. 구매 전 공식몰에서 다시 확인하세요.</p></div>";
  }

  function bindSheet(mall, p) {
    var favBtn = el.sheetBody.querySelector("#sheetFav");
    if (favBtn) favBtn.addEventListener("click", function () {
      if (!window.RKFav || !window.RKFav.toggle) return;
      window.RKFav.toggle(mall, p.id, { name: p.name, price: p.price, image: p.image }).then(function (on) {
        favBtn.classList.toggle("on", !!on);
        favBtn.setAttribute("aria-pressed", on ? "true" : "false");
        if (state.mode === "wish") renderWish();
      });
    });
    var rate = 0;
    var stars = el.sheetBody.querySelector(".stars");
    if (stars) {
      stars.querySelectorAll(".star-btn").forEach(function (b) {
        b.addEventListener("click", function () {
          rate = parseInt(b.getAttribute("data-rate"), 10);
          stars.querySelectorAll(".star-btn").forEach(function (x) {
            x.classList.toggle("on", parseInt(x.getAttribute("data-rate"), 10) <= rate);
          });
        });
      });
    }
    var save = el.sheetBody.querySelector("#mySave");
    if (save) {
      save.addEventListener("click", function () {
        var text = (el.sheetBody.querySelector("#myText").value || "").trim();
        if (!rate && !text) { el.sheetBody.querySelector("#myText").focus(); return; }
        saveMyReview(mall, p.id, rate, text);
        var saved = el.sheetBody.querySelector("#mySaved");
        var del = el.sheetBody.querySelector("#myDel");
        if (saved) { saved.hidden = false; setTimeout(function () { saved.hidden = true; }, 1600); }
        if (del) del.hidden = false;
      });
    }
    var delBtn = el.sheetBody.querySelector("#myDel");
    if (delBtn) {
      delBtn.addEventListener("click", function () {
        deleteMyReview(mall, p.id);
        el.sheetBody.querySelector("#myText").value = "";
        rate = 0;
        el.sheetBody.querySelectorAll(".star-btn").forEach(function (x) { x.classList.remove("on"); });
        delBtn.hidden = true;
      });
    }
  }

  function openSheet(mall, id) {
    var d = state.data[mall] || currentData();
    if (!d) return;
    var p = d.products[id];
    if (!p) return;
    var tabKey = state.tabByMall[mall] || Object.keys(d.tabs)[0];
    var tab = d.tabs[tabKey];
    var it = (tab.items.filter(function (x) { return x.id === id; })[0]);
    if (!it) {
      Object.keys(d.tabs).some(function (k) {
        var found = (d.tabs[k].items || []).filter(function (x) { return x.id === id; })[0];
        if (found) { tabKey = k; tab = d.tabs[k]; it = found; return true; }
        return false;
      });
    }
    if (!it) it = { rank: 0, delta: null, badges: [] };
    sheetCtx = { mall: mall, id: id };
    lastFocus = document.activeElement;
    el.sheetBody.innerHTML = sheetHTML(p, it, mall, tab.label);
    el.sheetBody.scrollTop = 0;
    el.ctaLink.href = p.productUrl;
    el.ctaReview.href = p.reviewUrl;
    if (p.type === "vehicle") {
      el.ctaLink.textContent = "공식 차종 페이지 보기 ↗";
      el.ctaReview.textContent = "판매 실적 보도자료 보기 ↗";
      el.ctaReview.href = (currentData() && currentData().meta.sourceUrl) || p.reviewUrl;
    } else {
      el.ctaLink.textContent = "공식몰에서 구매하기 ↗";
      el.ctaReview.textContent = "공식몰 후기 보기 ↗";
    }
    el.sheet.hidden = false;
    el.sheetBackdrop.hidden = false;
    document.body.classList.add("no-scroll");
    pushHash({ m: mall, t: tabKey, p: id });
    bindSheet(mall, p);
    renderPriceHistory(mall, p);
    try {
      el.sheet.setAttribute("tabindex", "-1");
      el.sheet.focus({ preventScroll: true });
    } catch (e) { el.sheetClose.focus({ preventScroll: true }); }
  }

  function closeSheet(fromHistory) {
    if (el.sheet.hidden) return;
    el.sheet.hidden = true;
    el.sheetBackdrop.hidden = true;
    document.body.classList.remove("no-scroll");
    sheetCtx = null;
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

  /* ── 모드 · 급상승 · 찜 ─────────────────── */
  function syncModeBtns() {
    document.querySelectorAll(".mode-btn").forEach(function (b) {
      var on = b.getAttribute("data-mode") === state.mode;
      b.classList.toggle("is-on", on);
      b.setAttribute("aria-selected", on ? "true" : "false");
    });
  }

  function setMode(mode, opts) {
    opts = opts || {};
    if (mode === "coupon") {
      state.mode = "coupon";
      document.body.classList.remove("mode-rising", "mode-wish");
      document.body.classList.add("mode-coupon");
      syncModeBtns();
      if (window.RKCoupon) window.RKCoupon.show(opts);
      return;
    }
    if (state.mode === "coupon" && window.RKCoupon) window.RKCoupon.hide({ hash: false, silent: true });
    state.mode = mode;
    document.body.classList.remove("mode-coupon", "mode-rising", "mode-wish");
    if (mode === "rising") document.body.classList.add("mode-rising");
    if (mode === "wish") document.body.classList.add("mode-wish");
    el.feedPanel.hidden = mode !== "rising";
    el.wishPanel.hidden = mode !== "wish";
    if (mode === "rising") document.body.classList.add("mode-rising");
    syncModeBtns();
    closeSheet(false);
    try { window.scrollTo({ top: 0, behavior: "auto" }); } catch (e) {}
    if (mode === "rising") {
      if (opts.hash !== false) pushViewHash("rising");
      renderCategories();
      renderFeed();
    } else if (mode === "wish") {
      if (opts.hash !== false) pushViewHash("wish");
      renderWish();
    } else {
      if (opts.hash !== false) {
        var h = rankHashString();
        try { history.pushState({ rk: 1 }, "", h || "#"); } catch (e) {}
      }
      renderCategories();
      renderMalls();
      renderTabs();
      buildChips();
      apply();
    }
  }

  function rankHashString() {
    var bits = [];
    if (state.mcat && state.mcat !== "all") bits.push("c=" + encodeURIComponent(state.mcat));
    if (state.mall) bits.push("m=" + encodeURIComponent(state.mall));
    var t = state.tabByMall[state.mall];
    if (t) bits.push("t=" + encodeURIComponent(t));
    return bits.length ? "#" + bits.join("&") : "";
  }

  function pushViewHash(view) {
    var bits = ["view=" + encodeURIComponent(view)];
    if (view === "rising" && state.feedCat !== "all") bits.push("fc=" + encodeURIComponent(state.feedCat));
    try { history.pushState({ rk: 1 }, "", "#" + bits.join("&")); } catch (e) {}
  }

  function loadRising() {
    if (state.rising) return Promise.resolve(state.rising);
    if (state.loadingRising) return state.loadingRising;
    state.loadingRising = fetch("data/rising.json?v=" + Date.now(), { cache: "no-store" })
      .then(function (r) { if (!r.ok) throw new Error("HTTP " + r.status); return r.json(); })
      .then(function (d) { state.rising = d; delete state.loadingRising; return d; })
      .catch(function (e) { delete state.loadingRising; throw e; });
    return state.loadingRising;
  }

  function compactP(c) {
    return {
      id: c.i, name: c.n, price: c.p || 0, priceText: num(c.p || 0), image: c.im, brand: c.br || "",
      rating: c.r || 0, reviews: c.rv || 0, discountRate: c.dr || 0, basePrice: c.bp || null,
      flags: c.f || [], type: c.k || "", metricText: c.mx || "", metricLabel: c.mxl || "",
      category: { large: "", middle: "", small: "" }, categoryText: c.ct || "",
      summary: "", use: "", tips: [], specs: [], stats: {}, extra: {}, productUrl: "", reviewUrl: ""
    };
  }

  function compactX(c, note) {
    return {
      it: { id: c.i, rank: c.rk || 0, delta: (c.d === undefined ? null : c.d), badges: [] },
      p: compactP(c), mall: c.m, tab: c.tl || mallLabel(c.m), note: note || ""
    };
  }

  function renderFeed() {
    el.feedTabs.querySelectorAll(".feed-tab").forEach(function (b) {
      var on = b.getAttribute("data-ft") === state.feedTab;
      b.classList.toggle("is-on", on);
      b.setAttribute("aria-selected", on ? "true" : "false");
    });
    if (state.feedTab === "talk") { renderTalk(); return; }
    el.feedTitle.textContent = "오늘 급상승";
    el.feedSub.textContent = "전일 같은 랭킹 기준 대비 순위가 오른 상품을 모았어요.";
    el.feedList.innerHTML = '<div class="loading"><span class="spinner"></span> 불러오는 중…</div>';
    loadRising().then(function (d) {
      if (state.mode !== "rising" || state.feedTab !== "rising") return;
      el.feedDate.textContent = (d.date || "") + " 기준";
      var list = [];
      var highlightMode = !d.hasDelta;
      if (highlightMode) {
        el.feedTitle.textContent = "오늘의 랭킹 하이라이트";
        el.feedSub.textContent = "아직 전일 비교 데이터가 없어요. 오늘은 각 몰의 인기·급상승 상품을 소개합니다.";
        el.feedNote.textContent = "분류를 고르면 그 분류 몰의 하이라이트만 보여드려요. 내일 갱신부터 순위 변동이 표시됩니다.";
        (d.highlights || []).forEach(function (h) {
          if (state.feedCat !== "all" && mallCat(h.m) !== state.feedCat) return;
          (h.items || []).forEach(function (c) {
            list.push(compactX(c, h.emoji + " " + h.label + " · " + h.tab + " " + c.rk + "위"));
          });
        });
      } else {
        el.feedNote.textContent = "전일 같은 랭킹 기준의 이전 집계와 비교한 상승폭 순입니다. 몰이 자체 표기한 변동도 포함됩니다.";
        (d.items || []).forEach(function (c) {
          if (state.feedCat !== "all" && mallCat(c.m) !== state.feedCat) return;
          list.push(compactX(c, c.ml + " · " + c.tl + " " + (c.prev || (c.rk + c.d)) + "위→" + c.rk + "위"));
        });
      }
      renderFeedList(list);
    }).catch(function () {
      el.feedList.innerHTML = "";
      el.feedEmpty.hidden = false;
      el.feedEmptyTitle.textContent = "급상승 데이터를 불러오지 못했어요";
      el.feedEmptySub.textContent = "잠시 후 다시 시도해 주세요.";
    });
  }

  function renderFeedList(list) {
    el.feedList.innerHTML = "";
    if (!list.length) {
      el.feedEmpty.hidden = false;
      el.feedEmptyTitle.textContent = "조건에 맞는 상품이 없어요";
      el.feedEmptySub.textContent = "분류를 바꾸거나 인기 랭킹을 확인해 보세요.";
      return;
    }
    el.feedEmpty.hidden = true;
    var html = "";
    list.forEach(function (x, i) { html += cardHTML(x, i); });
    el.feedList.innerHTML = html;
    bindCardNodes(el.feedList);
  }

  function renderTalk() {
    el.feedTitle.textContent = "댓글 인기";
    el.feedSub.textContent = "최근 7일 랭킹킹 댓글과 추천이 많은 상품을 모았어요.";
    el.feedNote.textContent = "순위 상승폭과 댓글 반응은 하나의 점수로 합치지 않고 따로 보여드립니다.";
    el.feedDate.textContent = "";
    el.feedList.innerHTML = '<div class="loading"><span class="spinner"></span> 불러오는 중…</div>';
    if (!window.RKCommunity) { renderFeedList([]); return; }
    window.RKCommunity.hot().then(function (rows) {
      if (state.mode !== "rising" || state.feedTab !== "talk") return;
      var malls = {};
      rows.forEach(function (r) { malls[r.m] = 1; });
      return Promise.all(Object.keys(malls).map(function (k) { return loadMall(k).catch(function () {}); }))
        .then(function () {
          var list = [];
          rows.forEach(function (r) {
            var d = state.data[r.m];
            if (!d) return;
            var p = d.products[r.i];
            if (!p) return;
            var it = null;
            Object.keys(d.tabs).some(function (k) {
              it = (d.tabs[k].items || []).filter(function (z) { return z.id === r.i; })[0];
              return !!it;
            });
            var note = "댓글 " + r.comments + " · 추천 " + r.likes;
            list.push({ it: it || { rank: 0, delta: null, badges: [] }, p: p, mall: r.m,
                        tab: it ? "" : "랭킹 밖", note: note });
          });
          renderFeedList(list);
        });
    }).catch(function () { renderFeedList([]); });
  }

  function bindCardNodes(root) {
    root.querySelectorAll(".card:not([data-bound])").forEach(function (c) {
      c.setAttribute("data-bound", "1");
      c.querySelector(".card-hit").addEventListener("click", function () {
        var mk = c.getAttribute("data-mall"), pid = c.getAttribute("data-id");
        if (state.data[mk]) { openSheet(mk, pid); return; }
        loadMall(mk).then(function () { openSheet(mk, pid); }).catch(function () {});
      });
      var fav = c.querySelector(".card-fav");
      if (fav) fav.addEventListener("click", function (e) {
        e.preventDefault(); e.stopPropagation();
        var mk = c.getAttribute("data-mall"), pid = c.getAttribute("data-id");
        var d = state.data[mk];
        var p = d && d.products[pid];
        var snap = p ? { name: p.name, price: p.price, image: p.image } : {};
        if (window.RKFav && window.RKFav.toggle) window.RKFav.toggle(mk, pid, snap).then(function (on) {
          fav.classList.toggle("on", !!on);
          fav.setAttribute("aria-pressed", on ? "true" : "false");
        });
      });
      var buy = c.querySelector(".card-buy");
      if (buy) buy.addEventListener("click", function (e) { e.stopPropagation(); });
    });
  }

  function renderWish() {
    var favs = (window.RKFav && window.RKFav.list()) || [];
    updateWishCount(favs.length);
    var signed = !!(window.RKFav && window.RKFav.signedIn());
    el.wishNote.innerHTML = (signed
      ? "계정에 저장된 찜입니다. 다른 기기에서 로그인해도 이어집니다."
      : "로그인하지 않아 이 기기에만 저장된 찜입니다. <button type=\"button\" class=\"link-btn\" id=\"wishLoginBtn\">로그인</button>하면 다른 기기에서도 볼 수 있어요.");
    var wl = document.getElementById("wishLoginBtn");
    if (wl) wl.addEventListener("click", function () {
      if (window.RKAuth) window.RKAuth.open("login");
    });
    el.wishList.innerHTML = "";
    if (!favs.length) {
      el.wishEmpty.hidden = false;
      return;
    }
    el.wishEmpty.hidden = true;
    var malls = {};
    favs.forEach(function (f) { malls[f.m] = 1; });
    Promise.all(Object.keys(malls).map(function (k) { return loadMall(k).catch(function () {}); }))
      .then(function () {
        var list = [];
        favs.forEach(function (f) {
          var d = state.data[f.m];
          var p = d && d.products[f.i];
          var it = null;
          if (d) Object.keys(d.tabs).some(function (k) {
            it = (d.tabs[k].items || []).filter(function (z) { return z.id === f.i; })[0];
            return !!it;
          });
          var note = "";
          if (!it) note = "현재 랭킹 밖 · 마지막 확인 가격";
          else if (f.price && p && p.price && p.price < f.price) note = "찜할 때보다 " + num(f.price - p.price) + "원 인하";
          else if (f.price && p && p.price && p.price > f.price) note = "찜할 때보다 " + num(p.price - f.price) + "원 상승";
          var cnt = window.RKCoupon && window.RKCoupon.matchCount ? window.RKCoupon.matchCount(f.m) : 0;
          if (cnt) note = (note ? note + " · " : "") + "관련 쿠폰 " + cnt + "건";
          if (!p) p = { id: f.i, name: f.name || "상품 정보 없음", price: f.price || 0, priceText: num(f.price || 0),
            image: f.image || "", brand: "", rating: 0, reviews: 0, discountRate: 0, basePrice: null,
            flags: [], category: { large: "", middle: "", small: "" }, categoryText: mallLabel(f.m),
            summary: "", use: "", tips: [], specs: [], stats: {}, extra: {}, productUrl: "", reviewUrl: "" };
          list.push({ it: it || { rank: 0, delta: null, badges: [] }, p: p, mall: f.m, tab: it ? "" : "", note: note });
        });
        renderWishList(list);
      });
  }

  function renderWishList(list) {
    el.wishList.innerHTML = "";
    if (!list.length) { el.wishEmpty.hidden = false; return; }
    el.wishEmpty.hidden = true;
    var html = "";
    list.forEach(function (x, i) { html += cardHTML(x, i); });
    el.wishList.innerHTML = html;
    bindCardNodes(el.wishList);
  }

  function updateWishCount(n) {
    if (!el.wishCount) return;
    el.wishCount.textContent = n > 99 ? "99+" : String(n);
    el.wishCount.hidden = !n;
  }

  function refreshHearts() {
    document.querySelectorAll(".card-fav").forEach(function (b) {
      var bits = (b.getAttribute("data-fav") || "").split(":");
      var on = !!(window.RKFav && window.RKFav.has(bits[0], bits.slice(1).join(":")));
      b.classList.toggle("on", on);
      b.setAttribute("aria-pressed", on ? "true" : "false");
    });
  }

  window.RKApp = {
    onFavoritesChanged: function () {
      updateWishCount(((window.RKFav && window.RKFav.list()) || []).length);
      refreshHearts();
      if (state.mode === "wish") renderWish();
    },
    openProduct: function (mall, id) { loadMall(mall).then(function () { openSheet(mall, id); }); },
    mallLabel: mallLabel,
    mallCat: mallCat
  };

  /* ── 이벤트 ──────────────────────────── */
  el.malls.addEventListener("scroll", mallFade, { passive: true });
  if (el.tabs) el.tabs.addEventListener("scroll", mallFade, { passive: true });
  if (el.categoryChips) el.categoryChips.addEventListener("scroll", mallFade, { passive: true });
  window.addEventListener("resize", function () { setTimeout(mallFade, 60); }, { passive: true });

  if (el.mcat) el.mcat.addEventListener("change", function () {
    selectCat(el.mcat.value);
  });

  /* 헤더 검색 토글 */
  var appbarEl = document.getElementById("appbar");
  var searchRowEl = document.getElementById("searchRow");
  function setSearchOpen(open) {
    searchRowEl.hidden = !open;
    if (el.searchBtn) el.searchBtn.setAttribute("aria-expanded", open ? "true" : "false");
    if (open) setTimeout(function () { try { el.q.focus({ preventScroll: true }); } catch (e) {} }, 40);
  }
  if (el.searchBtn) el.searchBtn.addEventListener("click", function () {
    if (state.mode !== "rank") setMode("rank", { hash: false });
    setSearchOpen(searchRowEl.hidden);
  });

  document.querySelectorAll(".mode-btn").forEach(function (b) {
    b.addEventListener("click", function () { setMode(b.getAttribute("data-mode")); });
  });
  if (el.wishBtn) el.wishBtn.addEventListener("click", function () {
    setMode(state.mode === "wish" ? "rank" : "wish");
  });
  if (el.wishClose) el.wishClose.addEventListener("click", function () { setMode("rank"); });
  if (el.wishToRank) el.wishToRank.addEventListener("click", function () { setMode("rank"); });
  if (el.feedToRank) el.feedToRank.addEventListener("click", function () { setMode("rank"); });
  if (el.feedTabs) el.feedTabs.addEventListener("click", function (e) {
    var b = e.target.closest(".feed-tab");
    if (!b) return;
    var ft = b.getAttribute("data-ft");
    if (ft === state.feedTab) return;
    state.feedTab = ft;
    renderFeed();
  });
  if (el.sortSel) el.sortSel.addEventListener("change", function () {
    state.searchSort = el.sortSel.value;
    apply();
  });
  if (el.compareBtn) el.compareBtn.addEventListener("click", function () {
    state.compareOpen = !state.compareOpen;
    renderSearchTools();
    renderCompare();
  });

  el.malls.addEventListener("click", function (e) {
    var b = e.target.closest(".mall");
    if (!b) return;
    var k = b.getAttribute("data-mall");
    if (k === state.mall && !state.allMode) return;
    if (state.allMode) {
      state.allMode = false;
      state.mallFilter = "all";
      state.searchCat = "all";
      el.allToggle.classList.remove("is-on");
      el.allToggle.setAttribute("aria-pressed", "false");
      el.allToggle.textContent = "전체 통합";
      state.mcat = catOf(k);
      store(LS_MCAT, state.mcat);
      renderCategories();
      renderMalls();
    }
    selectMall(k, state.tabByMall[k], { hash: true });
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

  el.allToggle.addEventListener("click", function () {
    var turnOn = !state.allMode;
    if (!turnOn) {
      state.allMode = false; state.mallFilter = "all"; state.searchCat = "all";
      el.tabs.hidden = false;
      renderCategories(); renderMalls(); renderTabs(); buildChips(); apply(); pushHash({}); return;
    }
    el.allToggle.textContent = "불러오는 중";
    loadSearchIndex().then(function () {
      el.allToggle.textContent = "전체 통합";
      state.allMode = true;
      state.category = "all";
      state.maxPrice = 0;
      state.extra = {};
      state.mallFilter = "all";
      state.searchCat = state.mcat;
      el.tabs.innerHTML = "";
      el.tabs.className = "tabs single";
      el.tabs.hidden = true;
      renderCategories();
      renderMalls();
      buildChips();
      apply();
      pushHash({});
    }).catch(function () {
      el.allToggle.textContent = "전체 통합";
      state.allMode = false;
      apply();
    });
  });

  el.reloadBtn.addEventListener("click", function () {
    if (el.reloadBtn.classList.contains("spin")) return;
    state.data = {};
    loadIndex();
  });

  el.filterBtn.addEventListener("click", openFilter);
  el.filterClose.addEventListener("click", closeFilter);
  el.filterBackdrop.addEventListener("click", closeFilter);
  el.filterApply.addEventListener("click", function () {
    var on = el.viewOpts.querySelector(".seg-btn.is-on");
    state.view = on ? on.getAttribute("data-view") : "grid";
    store(LS_VIEW, state.view);
    closeFilter();
    apply();
  });
  el.filterReset.addEventListener("click", function () {
    state.maxPrice = 0; state.extra = {}; state.view = "grid";
    store(LS_VIEW, "grid");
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
    state.maxPrice = 0; state.extra = {};
    state.allMode = false;
    state.mallFilter = "all";
    state.searchCat = "all";
    state.mcat = "all";
    store(LS_MCAT, "all");
    el.allToggle.textContent = "전체 통합";
    el.allToggle.classList.remove("is-on");
    renderCategories();
    selectMall(state.mall, state.tabByMall[state.mall], { hash: false });
  });

  el.sheetClose.addEventListener("click", function () { closeSheet(false); });
  el.sheetBackdrop.addEventListener("click", function () { closeSheet(false); });
  document.addEventListener("keydown", function (e) {
    if (e.key !== "Escape") return;
    if (!el.filterSheet.hidden) { closeFilter(); return; }
    closeSheet(false);
  });
  window.addEventListener("popstate", function () {
    var h = parseHash();
    if (h.view === "coupon") { closeSheet(true); return; }  /* 쿠폰 모드 해시는 coupon.js가 처리 */
    if (h.view === "rising") {
      state.feedCat = h.fc || "all";
      setMode("rising", { hash: false });
      return;
    }
    if (h.view === "wish") { setMode("wish", { hash: false }); return; }
    if (state.mode !== "rank") setMode("rank", { hash: false });
    if (!h.p) closeSheet(true);
    if (h.c && h.c !== state.mcat && !state.allMode && mallMeta(h.m || state.mall)) {
      state.mcat = h.c;
      store(LS_MCAT, h.c);
      renderCategories();
      renderMalls();
    }
    if (h.m && mallMeta(h.m) && h.m !== state.mall) {
      selectMall(h.m, h.t, { hash: false, scroll: false });
    } else if (h.t && h.t !== currentTab() && state.data[state.mall] && state.data[state.mall].tabs[h.t]) {
      state.tabByMall[state.mall] = h.t;
      renderTabs(); buildChips(); apply();
    }
    if (h.p && state.data[h.m || state.mall]) openSheet(h.m || state.mall, h.p);
  });

  var ticking = false;
  window.addEventListener("scroll", function () {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(function () {
      el.toTop.classList.toggle("show", window.scrollY > 900);
      document.body.classList.toggle("scrolled", window.scrollY > 60);
      if (appbarEl) appbarEl.classList.toggle("is-compact", window.scrollY > 110);
      ticking = false;
    });
  }, { passive: true });
  el.toTop.addEventListener("click", function () { window.scrollTo({ top: 0, behavior: "smooth" }); });

  var lastNarrow = window.innerWidth <= 560;
  window.addEventListener("resize", function () {
    var narrow = window.innerWidth <= 560;
    if (narrow !== lastNarrow) { lastNarrow = narrow; renderCategories(); }
  }, { passive: true });

  /* ── 시작 ────────────────────────────── */
  var savedView = store(LS_VIEW);
  if (savedView !== "list") state.view = "grid";
  observe();
  loadIndex();
})();
