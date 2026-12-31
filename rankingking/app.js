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
  var LS_CMP = "rk.cmp";
  var LS_RECENT = "rk.recent";
  var CMP_MAX = 4;
  var RECENT_MAX = 30;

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
    trends: null,
    loadingTrends: null,
    newIds: {},
    searchSort: "rel",
    compareOpen: false,
    favs: [],
    minRating: 0,
    actTab: "wish",
    dealList: [],
    dealShown: 0,
    byKey: null,
    noti: null,
    signals: null,        // data/deal-signals.json (가격 신호)
    loadingSignals: null,
    cross: null,          // data/cross-mall.json (교차 비교)
    loadingCross: null,
    votes: {}             // "mall:id" -> {b,w,ts} 득표 캐시
  };

  var el = {};
  ["updatedLabel", "footUpdated", "reloadBtn", "wishBtn", "wishCount", "searchBtn", "searchRow", "malls", "mcat", "tabs", "q", "clearQ", "allToggle",
   "categoryChips", "countText", "periodDesc", "basisLine", "filterBtn", "filterDot",
   "activeFilters", "cards", "empty", "resetAll", "sentinel", "loading", "sheetBackdrop",
   "sheet", "sheetClose", "sheetBody", "sheetCta", "ctaLink", "ctaSize", "ctaStock", "ctaReview", "ctaYt", "filterBackdrop", "filterSheet",
   "filterClose", "priceOpts", "extraOpts", "viewOpts", "filterReset", "filterApply", "toTop",
   "feedPanel", "feedTitle", "feedSub", "feedDate", "feedTabs", "feedNote", "feedList", "feedEmpty",
   "feedEmptyTitle", "feedEmptySub", "feedToRank", "wishPanel", "wishSub", "wishNote", "wishList", "wishChanged",
   "wishEmpty", "wishClose", "wishToRank", "sortWrap", "sortSel", "compareBtn", "comparePanel",
   "actTitle", "actTabs", "recentEmpty", "recentToRank", "recentActions", "recentClear",
   "feedMore", "feedMoreBtn", "cmpTray", "cmpThumbs", "cmpTrayCount", "cmpGo", "cmpClearTray",
   "cmpBackdrop", "cmpSheet", "cmpClose", "cmpSheetBody", "cmpSheetCount", "cmpClear", "cmpDone",
   "notiBtn", "notiCount", "notiSheet", "notiSheetBody", "notiClose", "notiBackdrop", "notiPerm", "notiDone",
   "wishKeywords"
  ].forEach(function (id) { el[id] = document.getElementById(id); });

  /* 빈 상태 문구는 HTML에 넣지 않는다(검색봇이 '찜한 상품이 없어요' 같은 말을 본문으로 읽지 않게).
     화면에서 쓸 때를 위해 data-empty-* 값을 여기서 채운다. */
  Array.prototype.forEach.call(document.querySelectorAll(".empty[data-empty-title]"), function (box) {
    var t = box.querySelector("strong"), sub = box.querySelector("p.muted");
    if (t && !t.textContent) t.textContent = box.getAttribute("data-empty-title");
    if (sub && !sub.textContent) sub.textContent = box.getAttribute("data-empty-sub") || "";
  });

  /* ── utils ───────────────────────────── */
  function esc(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
  }
  function num(n) { return (n || 0).toLocaleString("ko-KR"); }
  /* 🐔 치킨 환산: 2만 원 이상 상품 상세에만 '치킨 약 N마리' 한 줄(치킨 한 마리 2만 원 기준) */
  function chickenLineHTML(p) {
    if (!p || p.type === "vehicle") return "";
    var n = Math.floor((Number(p.price) || 0) / 20000);
    return n >= 1
      ? '<p class="chicken-line">치킨 약 ' + n.toLocaleString("ko-KR") + '마리 <span>· 치킨 한 마리 2만 원 기준</span></p>'
      : "";
  }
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
  /* ⏰ 갱신 지연: 마지막 수집(meta.updatedAt)이 36시간을 넘긴 몰인지 (정적 페이지·서버 배지와 같은 기준) */
  var STALE_HOURS = 36;
  function staleHours(m) {
    if (!m || !m.updatedAt) return 0;
    var t = Date.parse(m.updatedAt);
    if (!isFinite(t)) return 0;
    return (Date.now() - t) / 3600000;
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
    loadSignals();   // 🏷️ 카드 배지용 가격 신호 — 도착하면 목록만 다시 그린다
    loadCross();     // ⚖️ 교차 비교 (상세 시트에서 사용)
    fetch("/rankingking/data/index.json?v=" + Date.now(), { cache: "no-store" })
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
        if (h.m && mallMeta(h.m) && state.mcat !== "all" && mallsIn(state.mcat).indexOf(h.m) < 0) {
          state.mcat = mallCat(h.m);
          store(LS_MCAT, state.mcat);
        }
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
          } else if (h.p) {
            var targetMall = (h.m && mallMeta(h.m)) ? h.m : mall;
            var d = state.data[targetMall];
            if (d && d.products && d.products[h.p]) openSheet(targetMall, h.p);
          }
        });
      })
      .catch(function () {
        el.updatedLabel.textContent = "데이터를 불러오지 못했어요";
        if (!el.cards.hasAttribute("data-snapshot")) el.cards.innerHTML = "";
        el.empty.hidden = false;
        el.empty.querySelector("strong").textContent = "잠시 후 다시 시도해 주세요";
      })
      .then(function () { el.reloadBtn.classList.remove("spin"); });
  }

  function loadMall(key) {
    if (state.data[key]) return Promise.resolve(state.data[key]);
    if (state.loadingMall[key]) return state.loadingMall[key];
    state.loadingMall[key] = fetch("/rankingking/data/" + key + ".json?v=" + Date.now(), { cache: "no-store" })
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
        var hrs = staleHours(m);
        return '<button class="mall" type="button" role="tab" data-mall="' + esc(m.key) + '">' +
          esc(m.label) +
          (hrs > STALE_HOURS
            ? '<span class="mall-stale" title="36시간 넘게 새 랭킹을 받지 못해 직전 수집값입니다">⏰</span>'
            : "") + "</button>";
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
      if (!el.cards.hasAttribute("data-snapshot")) el.cards.innerHTML = "";
    });
  }

  /* ── 목록 소스 ───────────────────────── */
  function itemsOf(mallKey, tabKey) {
    var d = state.data[mallKey];
    if (!d) return [];
    var t = d.tabs[tabKey] || d.tabs[Object.keys(d.tabs)[0]];
    if (!t) return [];
    return t.items.map(function (it) {
      return { it: it, p: d.products[it.id], mall: mallKey, tabKey: tabKey, tab: t.label };
    }).filter(function (x) { return x.p; });
  }

  function currentItems() {
    if (state.allMode) return indexItems();
    return itemsOf(state.mall, currentTab());
  }

  function loadSearchIndex() {
    if (state.searchIndex) return Promise.resolve(state.searchIndex);
    if (state.loadingIndex) return state.loadingIndex;
    state.loadingIndex = fetch("/rankingking/data/search-index.json?v=" + Date.now(), { cache: "no-store" })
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
        tabKey: top[0] || "",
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
    if (state.minRating && (p.rating || 0) < state.minRating) return false;
    if (state.extra.soldout && flags.indexOf("품절") !== -1) return false;
    if (state.extra.pickup && !(x.mall === "daiso" ? (p.extra && p.extra["픽업"] === "가능") : true)) return false;
    if (state.extra.storeonly && flags.indexOf("일부매장제품") !== -1) return false;
    if (state.extra.discount && !hasDisc) return false;
    if (state.extra.review100 && (p.reviews || 0) < 100) return false;
    if (state.extra.rate45 && (p.rating || 0) < 4.5) return false;
    if (state.extra.freedelivery && flags.indexOf("무료배송") === -1) return false;
    if (state.extra.early && flags.indexOf("새벽배송") === -1) return false;
    if (state.q) {
      var hay = norm([p.name, p.brand, p.categoryText].join(" "));
      var toks = norm(state.q).split(/[,]/).filter(Boolean);
      for (var i = 0; i < toks.length; i++) { if (hay.indexOf(toks[i]) === -1) return false; }
    }
    return true;
  }

  /* 다른 몰 1등 보기 — 다음 클릭으로 이어지는 링크 3개 */
  var OTHER_PRIORITY = ["daiso", "oliveyoung", "musinsa", "costco", "kurly", "naver", "kakao", "emart", "samsung"];
  function otherMallsFor(mall) {
    var out = [];
    var seen = {};
    seen[mall] = 1;
    var pool = OTHER_PRIORITY.concat((state.index && state.index.malls ? state.index.malls : []).map(function (m) { return m.key; }));
    for (var i = 0; i < pool.length && out.length < 3; i++) {
      var k = pool[i];
      if (seen[k]) continue;
      var meta = mallMeta(k);
      if (!meta || !meta.tabs || !meta.tabs.length) continue;
      seen[k] = 1;
      out.push({ key: k, label: meta.label || k, tab: meta.tabs[0].key });
    }
    return out;
  }
  function otherFirstsHTML(mall) {
    var list = otherMallsFor(mall);
    if (!list.length) return "";
    return '<span class="of-label">🏆 다른 몰 1등 보기</span>' + list.map(function (m) {
      return '<button type="button" class="of-link" data-goto-mall="' + esc(m.key) + '" data-goto-tab="' + esc(m.tab) + '">' + esc(m.label) + ' 1등 <span aria-hidden="true">→</span></button>';
    }).join("");
  }
  function renderOtherFirsts() {
    var box = document.getElementById("otherFirsts");
    if (!box) return;
    if (state.mode !== "rank" || state.allMode || !state.mall) { box.hidden = true; return; }
    var html = otherFirstsHTML(state.mall);
    box.innerHTML = html;
    box.hidden = !html;
  }
  function goOtherMall(key, tab) {
    if (!mallMeta(key)) return;
    if (state.mode !== "rank") setMode("rank", { hash: false });
    closeSheet(false);
    selectMall(key, tab || null, { hash: true, scroll: true });
  }
  document.addEventListener("click", function (e) {
    var b = e.target.closest("[data-goto-mall]");
    if (!b) return;
    e.preventDefault();
    goOtherMall(b.getAttribute("data-goto-mall"), b.getAttribute("data-goto-tab"));
  });

  function apply() {
    var all = currentItems();
    state.filtered = sortFiltered(all.filter(passes));
    state.shown = 0;
    el.cards.removeAttribute("data-snapshot");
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
    syncQuickChips();
    renderCmpTray();
    if (state.filtered.length === 0) {
      el.empty.hidden = false;
      el.loading.hidden = true;
    } else {
      el.empty.hidden = true;
      appendChunk();
    }
    renderOtherFirsts();
    setTimeout(mallFade, 0);
  }

  function sortFiltered(list) {
    if (state.searchSort === "rel") return list;
    var arr = list.slice();
    var key = state.searchSort;
    var val = function (x) {
      if (key === "discountDesc") return x.p.discountRate || 0;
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
    el.sortWrap.hidden = false;
    /* 검색 중이 아니면 기본 정렬은 각 랭킹의 순서이므로 '랭킹순'(급상승 탭은 '상승폭순')으로 보여 준다. */
    var relOpt = el.sortSel.querySelector('option[value="rel"]');
    if (relOpt) {
      relOpt.textContent = (state.q && state.q.trim()) ? "관련도순"
        : (!state.allMode && currentTab() === "rising" ? "상승폭순" : "랭킹순");
    }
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
    /* 몰 데이터(data/{몰}.json)는 meta.updatedAt, index.json의 몰 항목은 updatedAt을 쓴다 */
    var hrs = staleHours(mallMeta(state.mall)) || staleHours((m && m.meta) || null);
    el.basisLine.textContent = (hrs > STALE_HOURS
      ? "⏰ 어제 기준 — 이 몰은 " + Math.floor(hrs / 24) + "일 전에 마지막으로 수집됐어요. · "
      : "") + "기준: " + t.basis +
      /* 쿠팡 상품 링크는 쿠팡 파트너스 링크라 대가성 문구를 함께 보여 준다 */
      (state.mall === "coupang" ? " · 이 포스팅은 쿠팡 파트너스 활동의 일환으로, 이에 따른 일정액의 수수료를 제공받습니다." : "");
  }

  function renderActive() {
    var bits = [];
    if (state.q) bits.push('<button type="button" class="af" data-clear="q">검색 <b>' + esc(state.q) + "</b> ✕</button>");
    if (state.category !== "all") bits.push('<button type="button" class="af" data-clear="cat">' + esc(state.category) + " ✕</button>");
    if (state.maxPrice) bits.push('<button type="button" class="af" data-clear="price">' + num(state.maxPrice) + "원 이하 ✕</button>");
    if (state.minRating) bits.push('<button type="button" class="af" data-clear="rate">★' + state.minRating + "+ ✕</button>");
    var labels = { soldout: "품절 제외", pickup: "매장픽업", storeonly: "일부매장 제외", discount: "할인만",
                   review100: "후기 100개+", rate45: "평점 4.5+", freedelivery: "무료배송", early: "새벽배송" };
    Object.keys(state.extra).forEach(function (k) {
      if (state.extra[k]) bits.push('<button type="button" class="af" data-clear="x:' + k + '">' + labels[k] + " ✕</button>");
    });
    el.activeFilters.innerHTML = bits.join("");
    el.activeFilters.hidden = bits.length === 0;
    var on = !!(state.maxPrice || state.minRating || Object.keys(state.extra).some(function (k) { return state.extra[k]; }));
    el.filterBtn.classList.toggle("is-on", on);
    el.filterDot.hidden = !on;
    el.activeFilters.querySelectorAll(".af").forEach(function (b) {
      b.addEventListener("click", function () {
        var k = b.getAttribute("data-clear");
        if (k === "q") { state.q = ""; el.q.value = ""; el.clearQ.hidden = true; }
        if (k === "cat") selectChip("all");
        if (k === "price") state.maxPrice = 0;
        if (k === "rate") state.minRating = 0;
        if (k.indexOf("x:") === 0) state.extra[k.slice(2)] = false;
        apply();
      });
    });
  }

  function selectChip(cat) {
    state.category = cat;
    el.categoryChips.querySelectorAll(".chip[data-cat]").forEach(function (x) {
      x.classList.toggle("is-on", x.getAttribute("data-cat") === cat);
    });
  }

  /* ── 퀵 필터 칩 ────────────────────────── */
  function quickChipsHTML() {
    function q(key, label, on) {
      return '<button type="button" class="chip q' + (on ? " is-on" : "") + '" data-quick="' + key +
        '" aria-pressed="' + (on ? "true" : "false") + '">' + label + "</button>";
    }
    return q("p10000", "1만원 이하", state.maxPrice === 10000) +
      q("p30000", "3만원 이하", state.maxPrice === 30000) +
      q("rate45", "★4.5+", state.minRating >= 4.5) +
      q("disc", "할인중", !!state.extra.discount) +
      '<span class="chip-sep" aria-hidden="true"></span>';
  }

  function syncQuickChips() {
    if (!el.categoryChips) return;
    el.categoryChips.querySelectorAll(".chip.q").forEach(function (b) {
      var k = b.getAttribute("data-quick");
      var on = k === "p10000" ? state.maxPrice === 10000
        : k === "p30000" ? state.maxPrice === 30000
          : k === "rate45" ? state.minRating >= 4.5
            : !!state.extra.discount;
      b.classList.toggle("is-on", !!on);
      b.setAttribute("aria-pressed", on ? "true" : "false");
    });
  }

  function toggleQuick(q) {
    if (q === "p10000") state.maxPrice = state.maxPrice === 10000 ? 0 : 10000;
    else if (q === "p30000") state.maxPrice = state.maxPrice === 30000 ? 0 : 30000;
    else if (q === "rate45") state.minRating = state.minRating >= 4.5 ? 0 : 4.5;
    else if (q === "disc") state.extra.discount = !state.extra.discount;
    syncQuickChips();
    updateFilterUI(currentItems());
    apply();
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
      var mhtml = quickChipsHTML() + '<button type="button" class="chip' + (state.mallFilter === "all" ? " is-on" : "") +
        '" data-mallf="all">모든 몰 <span class="n">' + total + "</span></button>";
      (state.index.malls || []).forEach(function (m) {
        if (!counts[m.key]) return;
        mhtml += '<button type="button" class="chip' + (state.mallFilter === m.key ? " is-on" : "") +
          '" data-mallf="' + esc(m.key) + '">' + esc(m.label) + ' <span class="n">' + counts[m.key] + "</span></button>";
      });
      el.categoryChips.hidden = false;
      el.categoryChips.innerHTML = mhtml;
      el.categoryChips.querySelectorAll(".chip[data-mallf]").forEach(function (b) {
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
    if (!named.length) {
      el.categoryChips.hidden = false;
      el.categoryChips.innerHTML = quickChipsHTML();
      return;
    }
    el.categoryChips.hidden = false;
    var counts = {};
    items.forEach(function (x) {
      var k = (x.p.category && x.p.category.large) || "기타";
      counts[k] = (counts[k] || 0) + 1;
    });
    var order = Object.keys(counts).sort(function (a, b) { return counts[b] - counts[a]; });
    if (order.length < 2) {
      el.categoryChips.innerHTML = quickChipsHTML();
      return;
    }
    var html = quickChipsHTML() +
      '<button type="button" class="chip is-on" data-cat="all">전체 <span class="n">' + items.length + "</span></button>";
    order.forEach(function (c) {
      html += '<button type="button" class="chip" data-cat="' + esc(c) + '">' + esc(c) +
        ' <span class="n">' + counts[c] + "</span></button>";
    });
    el.categoryChips.innerHTML = html;
    el.categoryChips.querySelectorAll(".chip[data-cat]").forEach(function (b) {
      b.addEventListener("click", function () {
        el.categoryChips.querySelectorAll(".chip[data-cat]").forEach(function (x) { x.classList.remove("is-on"); });
        b.classList.add("is-on");
        state.category = b.getAttribute("data-cat");
        apply();
      });
    });
  }

  function updateFilterUI(all) {
    var meta = mallMeta(state.mall);
    var tiers = (meta && meta.priceTiers) || [];
    if (state.maxPrice && tiers.indexOf(state.maxPrice) < 0) tiers = [state.maxPrice].concat(tiers);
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
    extras = extras.concat([["review100", "후기 100개 이상만 보기"], ["rate45", "평점 4.5 이상만 보기"]]);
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

  function badgeHTML(p, it, extra) {
    var out = "";
    var flags = p.flags || [];
    (extra || []).forEach(function (b) {
      out += '<span class="bdg ' + b[0] + '">' + esc(b[1]) + "</span>";
    });
    if (it.badges && it.badges.indexOf("NEW") !== -1) out += '<span class="bdg newm">NEW</span>';
    if (it.badges && it.badges.indexOf("급상승") !== -1) out += '<span class="bdg rising">급상승</span>';
    if (flags.indexOf("품절") !== -1) out += '<span class="bdg sold">품절</span>';
    return out ? '<div class="badges">' + out + "</div>" : "";
  }

  /* 어제 랭킹에 없던 상품 표시용 (data/trends.json) */
  function newKey(mall, tabKey, id) { return String(mall) + "|" + String(tabKey || "") + "|" + String(id); }
  /* 한 랭킹에서 절반 넘게 '신규'면(급상승 목록처럼 매일 통째로 바뀌는 랭킹) 배지가 정보를 주지 못하므로 달지 않는다. */
  var NEW_SHARE_MAX = 0.5;
  function newCountOf(mall, tabKey) {
    if (!state.newCounts) {
      state.newCounts = {};
      Object.keys(state.newIds || {}).forEach(function (k) {
        var pre = k.slice(0, k.lastIndexOf("|"));
        state.newCounts[pre] = (state.newCounts[pre] || 0) + 1;
      });
    }
    return state.newCounts[String(mall) + "|" + String(tabKey || "")] || 0;
  }
  function isNewItem(mall, tabKey, id) {
    if (!mall || !id || !state.newIds) return false;
    if (!state.newIds[newKey(mall, tabKey, id)]) return false;
    if (tabKey === "rising") return false;
    var d = state.data[mall];
    var tab = d && d.tabs && d.tabs[tabKey];
    var total = tab && tab.items ? tab.items.length : 0;
    return !(total && newCountOf(mall, tabKey) / total > NEW_SHARE_MAX);
  }
  function ydayBadges(x) { return (x.badges || []).slice(); }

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

  // 몰이 품절로 표시하고 가격 칸을 비운 상품(예: 삼성닷컴 파워모션)은 수집 실패가 아니라 몰에 가격이 없는 것.
  function noPriceText(p) {
    var sold = (p && p.flags || []).some(function (f) { return String(f).indexOf("품절") >= 0; });
    return sold ? "품절 · 판매처에 가격 없음" : "가격 정보 없음";
  }

  function cardHTML(x, idx) {
    var it = x.it, p = x.p;
    var mLabel = mallMeta(x.mall) ? mallMeta(x.mall).label : x.mall;
    var lazy = idx < 8 ? "" : ' loading="lazy"';
    var rankNum = it.rank ? (it.rank < 10 ? "0" + it.rank : String(it.rank)) : "";
    var rankCls = it.rank <= 3 ? "rank r1" : "rank";
    var rankBox = (state.allMode || !it.rank) ? "" :
      '<div class="rank-box"><span class="' + rankCls + '">' + rankNum + "</span>" + deltaHTML(it) + "</div>";
    var mallTag = (state.allMode || x.showMall)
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
      priceRow = '<div class="price-row"><span class="price-none">' + noPriceText(p) + "</span></div>";
    }
    var fxCard = p.originalPrice
      ? '<p class="card-fx">현지 ' + esc(p.originalPrice) + (p.fxRateText ? " · " + esc(p.fxRateText) + " 기준" : "") + "</p>"
      : "";
    var sub = [];
    var ratingBit = ratingHTML(p);
    if (ratingBit) sub.push(ratingBit);
    var sales = p.extra && p.extra["누적 판매"];
    if (sales) sub.push('<span class="sales">' + esc(sales) + "</span>");
    var unitBit = unitBadgeHTML(p);
    if (unitBit) sub.push(unitBit);
    var favOn = !!(window.RKFav && window.RKFav.has(x.mall, p.id));
    var extraBadges = ydayBadges(x);
    if (staleHours(mallMeta(x.mall)) > STALE_HOURS) extraBadges.unshift(["stale", "⏰ 어제 기준"]);
    if (isNewItem(x.mall, x.tabKey, p.id)) extraBadges.unshift(["newin", "신규"]);
    var pb = priceBadge(x.mall, p);
    if (pb) extraBadges.unshift(pb);
    var buy = "";
    if (p.productUrl) {
      buy = '<a class="card-buy" href="' + esc(p.productUrl) + '" rel="noopener noreferrer' + (x.mall === "coupang" ? " sponsored" : "") + '" ' +
        'aria-label="' + esc(p.name) + (p.type === "vehicle" ? ' 공식 차종 정보 보기"' : ' 공식몰에서 구매"') + ">" +
        (p.type === "vehicle" ? "정보 보기" : "구매하기") + "</a>";
    }
    return '<li class="card' + ((state.allMode || !it.rank) ? " norank" : "") + '" data-mall="' + esc(x.mall) + '" data-id="' + esc(p.id) + '">' +
      '<div class="thumb"><img src="' + esc(p.image) + '" alt="" width="320" height="320"' + lazy +
        ' decoding="async" referrerpolicy="no-referrer" onerror="this.onerror=null;this.parentNode.classList.add(\'noimg\');this.remove()">' + rankBox + badgeHTML(p, it, extraBadges) +
        '<button class="card-fav' + (favOn ? " on" : "") + '" type="button" data-fav="' + esc(x.mall) + ':' + esc(p.id) + '"' +
          ' aria-pressed="' + favOn + '" aria-label="' + esc(p.name) + ' 찜하기">' +
          '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21s-7.5-4.6-9.5-9A5.4 5.4 0 0 1 12 6.5 5.4 5.4 0 0 1 21.5 12c-2 4.4-9.5 9-9.5 9Z"/></svg>' +
        "</button></div>" +
      '<div class="info">' +
        mallTag +
        '<p class="name">' + markName(p.name) + "</p>" +
        priceRow +
        fxCard +
        verdictHTML(verdictOf(x.mall, p)) +
        (sub.length ? '<div class="sub-row">' + sub.join("") + "</div>" : "") +
        '<p class="cat">' + esc(p.categoryText) + (p.brand ? " · " + esc(p.brand) : "") + "</p>" +
        (x.note ? '<p class="wish-note">' + esc(x.note) + "</p>" : "") +
        (mallMeta(x.mall) && mallMeta(x.mall).updatedAt
          ? '<p class="card-fresh"><time class="rk-fresh">' + esc(freshLabel(mallMeta(x.mall).updatedAt)) + "</time></p>" : "") +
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
    /* 카드 클릭·찜·구매 링크 바인딩은 bindCardNodes 한 곳에서만 처리한다.
       (여기서 data-bound 를 먼저 찍으면 찜 버튼 리스너가 붙지 않는다) */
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

  /* ── 토스트 ───────────────────────────── */
  function appToast(msg) {
    var t = document.getElementById("rkToast");
    if (!t) {
      t = document.createElement("div");
      t.id = "rkToast";
      t.className = "rk-toast";
      t.setAttribute("role", "status");
      t.setAttribute("aria-live", "polite");
      document.body.appendChild(t);
    }
    t.textContent = msg;
    t.classList.add("show");
    clearTimeout(t._tm);
    t._tm = setTimeout(function () { t.classList.remove("show"); }, 2200);
  }

  /* ── ⚖️ 비교함 (localStorage · 최대 4개) ─────── */
  function keyOfPair(m, i) { return m + ":" + i; }
  function cmpList() { return readJSON(LS_CMP, []) || []; }
  function cmpWrite(list) { writeJSON(LS_CMP, list.slice(0, CMP_MAX)); }
  function cmpIndexOf(list, m, i) {
    for (var k = 0; k < list.length; k++) {
      if (keyOfPair(list[k].m, list[k].i) === keyOfPair(m, i)) return k;
    }
    return -1;
  }

  function snapOf(mall, p, it, tabLabel) {
    return {
      m: mall, i: p.id, n: p.name, im: p.image || "", p: p.price || 0,
      d: p.discountRate || 0, r: p.rating || 0, rv: p.reviews || 0,
      mx: p.metricText || "", mxl: p.metricLabel || "",
      rank: (it && it.rank) || 0, tl: tabLabel || "", ts: Date.now()
    };
  }

  function cmpAdd(mall, p, it, tabLabel) {
    var list = cmpList();
    var at = cmpIndexOf(list, mall, p.id);
    if (at >= 0) {
      list.splice(at, 1);
      cmpWrite(list);
      renderCmpTray();
      syncCmpAddBtn();
      appToast("비교함에서 뺐어요.");
      return false;
    }
    if (list.length >= CMP_MAX) {
      appToast("비교함은 최대 " + CMP_MAX + "개까지 담을 수 있어요.");
      return false;
    }
    list.unshift(snapOf(mall, p, it, tabLabel));
    cmpWrite(list);
    renderCmpTray();
    syncCmpAddBtn();
    appToast("비교함에 담았어요. " + list.length + "/" + CMP_MAX + " · 상세에서 더 담아 보세요.");
    growthTrack("compare_add", { mall: mall, item_id: String(p.id), count: list.length });
    return true;
  }

  function syncCmpAddBtn() {
    var btn = document.getElementById("cmpAdd");
    if (!btn || !sheetCtx) return;
    var list = cmpList();
    var on = cmpIndexOf(list, sheetCtx.mall, sheetCtx.id) >= 0;
    var full = list.length >= CMP_MAX;
    btn.classList.toggle("is-on", on);
    btn.disabled = !on && full;
    var txt = document.getElementById("cmpAddText");
    if (txt) txt.textContent = on ? "비교함에서 빼기"
      : full ? "비교함이 가득 찼어요 (" + list.length + "/" + CMP_MAX + ")"
        : "비교함에 담기" + (list.length ? " (" + list.length + "/" + CMP_MAX + ")" : "");
  }

  function renderCmpTray() {
    if (!el.cmpTray) return;
    var list = cmpList();
    var sheetOpen = !!(el.sheet && !el.sheet.hidden);
    var cmpOpen = !!(el.cmpSheet && !el.cmpSheet.hidden);
    var show = list.length > 0 && !sheetOpen && !cmpOpen;
    el.cmpTray.hidden = !show;
    document.body.classList.toggle("has-cmp", show);
    el.cmpTrayCount.textContent = list.length + "/" + CMP_MAX;
    el.cmpThumbs.innerHTML = list.map(function (c) {
      return '<span class="cmp-thumb">' + (c.im ? '<img src="' + esc(c.im) + '" alt="">' : "") + "</span>";
    }).join("");
    el.cmpGo.disabled = list.length < 2;
    el.cmpGo.textContent = list.length < 2 ? "1개 더 담기" : "비교하기";
  }

  function liveEntry(c) {
    var d = state.data[c.m];
    var p = d && d.products[c.i];
    var it = null;
    if (d) {
      Object.keys(d.tabs).some(function (k) {
        it = (d.tabs[k].items || []).filter(function (z) { return z.id === c.i; })[0];
        return !!it;
      });
    }
    return { p: p || null, it: it };
  }

  function cmpTableHTML(list) {
    var min = 0, minKey = "";
    list.forEach(function (c) {
      var live = liveEntry(c);
      var price = live.p ? live.p.price || 0 : c.p || 0;
      if (price > 0 && (!min || price < min)) { min = price; minKey = keyOfPair(c.m, c.i); }
    });
    var heads = list.map(function (c) {
      return '<th class="cmp-col"><div class="cmp-col-top">' +
        (c.im ? '<img src="' + esc(c.im) + '" alt="" loading="lazy" referrerpolicy="no-referrer">' : "") +
        '<button class="cmp-remove" type="button" data-rm="' + esc(keyOfPair(c.m, c.i)) + '" aria-label="' + esc(c.n) + ' 비교함에서 빼기">✕</button>' +
        '</div><p class="cmp-name">' + esc(c.n) + "</p></th>";
    }).join("");
    function row(label, fn) {
      return '<tr><th class="rowh" scope="row">' + label + "</th>" + list.map(fn).join("") + "</tr>";
    }
    var body = "";
    body += row("쇼핑몰", function (c) { return "<td>" + esc(mallLabel(c.m)) + "</td>"; });
    body += row("순위", function (c) {
      var live = liveEntry(c);
      var rank = live.it ? live.it.rank : c.rank;
      return "<td>" + (rank ? rank + "위" : "-") + "</td>";
    });
    body += row("판매가", function (c) {
      var live = liveEntry(c);
      var price = live.p ? live.p.price || 0 : c.p || 0;
      if (!price) return '<td class="muted">' + (c.mx ? esc(c.mx) : "-") + "</td>";
      return '<td><span class="cmp-price">' + num(price) + "원</span>" +
        (min && price === min && minKey === keyOfPair(c.m, c.i) ? '<span class="cmp-best">최저</span>' : "") + "</td>";
    });
    body += row("할인율", function (c) {
      var live = liveEntry(c);
      var d = live.p ? live.p.discountRate || 0 : c.d || 0;
      return "<td>" + (d ? '<span class="cmp-disc">' + d + "%</span>" : "-") + "</td>";
    });
    body += row("별점", function (c) {
      var live = liveEntry(c);
      var r = live.p ? live.p.rating || 0 : c.r || 0;
      return "<td>" + (r ? "★ " + Number(r).toFixed(1) : "-") + "</td>";
    });
    body += row("후기 수", function (c) {
      var live = liveEntry(c);
      var rv = live.p ? live.p.reviews || 0 : c.rv || 0;
      return "<td>" + (rv ? num(rv) : "-") + "</td>";
    });
    body += row("구매", function (c) {
      var live = liveEntry(c);
      var url = live.p && live.p.productUrl;
      if (url) {
        return '<td><a class="btn ghost sm" href="' + esc(url) + '" rel="noopener noreferrer">구매</a></td>';
      }
      return '<td><button class="btn ghost sm" type="button" data-open="' + esc(keyOfPair(c.m, c.i)) + '">보기</button></td>';
    });
    return '<div class="cmp-scroll"><table class="cmp-table">' +
      '<thead><tr><th class="rowh cmp-corner" scope="col">비교 항목</th>' + heads + "</tr></thead>" +
      "<tbody>" + body + "</tbody></table>" +
      '<p class="cmp-note">좌우로 밀어서 비교하세요. 수집된 판매가 기준이며 배송비·개인별 쿠폰·옵션은 반영되지 않았습니다. 몰마다 평점·후기 기준이 다를 수 있어요.</p></div>';
  }

  function openCmpSheet() {
    var list = cmpList();
    if (list.length < 2) { appToast("비교할 상품을 2개 이상 담아 주세요."); return; }
    el.cmpSheetCount.textContent = list.length + "/" + CMP_MAX;
    el.cmpSheetBody.innerHTML = cmpTableHTML(list);
    el.cmpBackdrop.hidden = false;
    el.cmpSheet.hidden = false;
    document.body.classList.add("no-scroll");
    renderCmpTray();
    try {
      el.cmpSheet.setAttribute("tabindex", "-1");
      el.cmpSheet.focus({ preventScroll: true });
    } catch (e) {}
  }

  function closeCmpSheet() {
    if (el.cmpSheet.hidden) return;
    el.cmpBackdrop.hidden = true;
    el.cmpSheet.hidden = true;
    if (el.sheet.hidden) document.body.classList.remove("no-scroll");
    renderCmpTray();
  }

  /* ── 👀 최근 본 상품 (localStorage · 최대 30개) ── */
  function recentList() { return readJSON(LS_RECENT, []) || []; }
  function pushRecent(mall, p, it, tabLabel) {
    var list = recentList().filter(function (c) { return keyOfPair(c.m, c.i) !== keyOfPair(mall, p.id); });
    list.unshift(snapOf(mall, p, it, tabLabel));
    writeJSON(LS_RECENT, list.slice(0, RECENT_MAX));
  }
  function relTime(ts) {
    var diff = Date.now() - (ts || 0);
    if (diff < 60000) return "방금";
    if (diff < 3600000) return Math.floor(diff / 60000) + "분 전";
    if (diff < 86400000) return Math.floor(diff / 3600000) + "시간 전";
    return Math.floor(diff / 86400000) + "일 전";
  }

  /* ── 🔗 공유 ─────────────────────────────── */
  function productShareUrl(mall, p) {
    var q = "#m=" + encodeURIComponent(mall);
    if (sheetCtx && sheetCtx.tabKey) q += "&t=" + encodeURIComponent(sheetCtx.tabKey);
    q += "&p=" + encodeURIComponent(p.id);
    return location.origin + location.pathname + q;
  }
  function productShareText(mall, p) {
    var price = p.metricText
      ? p.metricText + (p.metricLabel ? " " + p.metricLabel : "")
      : (p.price ? num(p.price) + "원" : "");
    var rank = sheetCtx && sheetCtx.it && sheetCtx.it.rank;
    var tail = mallLabel(mall) +
      (sheetCtx && sheetCtx.tabLabel ? " " + sheetCtx.tabLabel : "") +
      (rank ? " " + rank + "위" : "");
    return p.name + "\n" + (price ? price + " · " : "") + tail + "\n랭킹킹에서 상품 확인하기";
  }
  function legacyCopy(str, done) {
    try {
      var ta = document.createElement("textarea");
      ta.value = str;
      ta.setAttribute("readonly", "");
      ta.style.position = "fixed";
      ta.style.top = "-1000px";
      document.body.appendChild(ta);
      ta.select();
      var ok = document.execCommand("copy");
      document.body.removeChild(ta);
      done(!!ok);
    } catch (e) { done(false); }
  }
  function copyText(str) {
    function done(ok) {
      appToast(ok ? "상품 링크를 복사했어요." : "복사하지 못했어요. 주소창의 링크를 복사해 주세요.");
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(str).then(function () { done(true); })
        .catch(function () { legacyCopy(str, done); });
      return;
    }
    legacyCopy(str, done);
  }
  function shareProduct(mall, p) {
    var url = productShareUrl(mall, p);
    var text = productShareText(mall, p);
    if (navigator.share) {
      navigator.share({ title: p.name, text: text, url: url }).then(function () {
        appToast("상품을 공유했어요.");
      }).catch(function (err) {
        if (err && err.name === "AbortError") return;
        copyText(text + "\n" + url);
      });
      return;
    }
    copyText(text + "\n" + url);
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
  var HIST_URL = "/rankingking/data/price-history/";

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

  /* ── 🏷️ 가격 신호 (관측 이후 최저·평균 대비·거품 할인) ─────────
     data/deal-signals.json 은 매일 아침 8시쯤 갱신 파이프라인이 실제 수집가 기록
     (data/price-history/*.json)만 읽어 미리 계산해 둔 값입니다. 파일이 없거나
     아직 관측이 짧으면 배지만 조용히 빠집니다. */
  var SIGNAL_URL = "/rankingking/data/deal-signals.json";
  function loadSignals() {
    if (state.signals) return Promise.resolve(state.signals);
    if (state.loadingSignals) return state.loadingSignals;
    state.loadingSignals = fetch(SIGNAL_URL, { cache: "no-cache" })
      .then(function (r) { if (!r.ok) throw new Error("HTTP " + r.status); return r.json(); })
      .then(function (d) {
        state.signals = d;
        delete state.loadingSignals;
        refreshForSignals();
        return d;
      })
      .catch(function () {
        delete state.loadingSignals;
        state.signals = { items: {} };
        return state.signals;
      });
    return state.loadingSignals;
  }
  function refreshForSignals() {
    // 첫 화면만 그려진 상태면 배지를 붙여 다시 그린다(스크롤을 이미 내렸으면 그대로 둔다).
    if (state.mode === "rising") { renderFeed(); return; }
    if (state.mode === "wish") { renderWish(); return; }
    if (state.mode !== "rank" || !state.filtered.length || state.shown > CHUNK) return;
    apply();
  }
  function signalOf(mall, id) {
    var s = state.signals;
    if (!s || !s.items) return null;
    return s.items[mall + ":" + id] || null;
  }
  function sigLabel(s, short, code) {
    var c = code || (s.b && s.b[0]) || "";
    var p = Math.round(Math.abs(s.pct || 0));
    if (c === "lowest") return short ? "기록 중 최저가" : "기록 중 최저가 · 지금이 기록한 가장 낮은 가격이에요";
    if (c === "cheap") return short ? "평균 -" + p + "%" : "관측 평균가보다 " + p + "% 저렴";
    if (c === "warn") return short ? "평균 +" + p + "%" : "관측 평균가보다 " + p + "% 비쌈";
    if (c === "gouge") return short ? "거품 할인 의심" : "거품 할인 의심 · 표기 할인폭보다 실제 가격이 높아요";
    if (c === "disc") return short ? "할인율 주의" : "할인율 주의 · 표기 할인폭이 커도 관측 평균가보다 비싸요";
    if (c === "day1") return short ? "관측 1일차" : "관측 1일차 · 가격 판정 보류";
    if (c === "flat") return short ? "가격 변동 없음" : "관측 " + (s.n || 0) + "일 동안 가격 변동 없음";
    return "";
  }
  function sigTitle(s) {
    return "관측 " + (s.n || 0) + "일 · 최저 " + num(s.lo) + "원 · 평균 " + num(s.avg) +
      "원 · 최고 " + num(s.hi) + "원 · 현재 " + num(s.cur) + "원";
  }
  /* 한 줄 판정(싸요 / 보통 / 비싸요). 기준은 deal-signals.json·정적 페이지와 같다.
     기록이 12월 5일부터라 '120일 최저가' 대신 '기록 중 최저가'라고 쓴다.
     카드 가격과 마지막 기록가가 다르면(오늘 기록이 아직 없음) 판정하지 않는다. */
  function verdictOf(mall, p) {
    if (!p || !p.price || p.metricText) return null;
    var s = signalOf(mall, p.id);
    if (!s || !s.n || s.n < 2 || !s.avg || s.cur !== p.price) return null;
    var n = s.n, pct = (s.cur - s.avg) / s.avg * 100, pr = Math.round(Math.abs(pct));
    if (s.lo === s.hi) return ["normal", "보통", "기록한 " + n + "일 동안 가격이 그대로예요"];
    if (s.cur <= s.lo) return ["cheap", "싸요", "지금이 기록 중 최저가예요"];
    if (s.cur <= s.avg * 0.98) return ["cheap", "싸요", "최근 기록 " + n + "일 평균보다 " + pr + "% 싸요"];
    if (s.cur >= s.avg * 1.05) return ["pricey", "비싸요", "최근 기록 " + n + "일 평균보다 " + pr + "% 비싸요"];
    if (!pr) return ["normal", "보통", "최근 기록 " + n + "일 평균과 같아요"];
    return ["normal", "보통", "최근 기록 " + n + "일 평균보다 " + pr + "% " + (pct < 0 ? "싸요" : "비싸요")];
  }
  function verdictHTML(v) {
    if (!v) return "";
    return '<p class="card-judge"><span class="rk-verdict is-' + v[0] + '"><b>' + v[1] + "</b> <span>" +
      esc(v[2]) + "</span></span></p>";
  }
  /* 카드마다 붙이는 신선도: '오늘 아침 8:06 기준' · '어제 아침 8:06 기준' · '12월 15일 8:06 기준' (한국 시간) */
  function freshLabel(iso) {
    var t = Date.parse(iso || "");
    if (!isFinite(t)) return "";
    var k = new Date(t + 9 * 3600000), now = new Date(Date.now() + 9 * 3600000);
    var dayKey = function (d) { return d.getUTCFullYear() * 10000 + (d.getUTCMonth() + 1) * 100 + d.getUTCDate(); };
    var y = new Date(now.getTime() - 86400000);
    var h = k.getUTCHours(), m = k.getUTCMinutes();
    var part = h < 6 ? "새벽" : h < 12 ? "아침" : h < 18 ? "오후" : "저녁";
    var clock = (h > 12 ? h - 12 : h) + ":" + (m < 10 ? "0" : "") + m;
    if (dayKey(k) === dayKey(now)) return "오늘 " + part + " " + clock + " 기준";
    if (dayKey(k) === dayKey(y)) return "어제 " + part + " " + clock + " 기준";
    return (k.getUTCMonth() + 1) + "월 " + k.getUTCDate() + "일 " + clock + " 기준";
  }

  function priceBadge(mall, p) {
    if (!p || !p.price) return null;
    var s = signalOf(mall, p.id);
    if (!s || s.cur !== p.price || !s.b || !s.b.length) return null;
    var code = s.b[0];
    // 카드에는 실제 판단이 선 신호만 단다(관측 1일차·가격 변동 없음은 상세 시트에서 보여 줌).
    if (code === "day1" || code === "flat") return null;
    return [code, sigLabel(s, true, code)];
  }

  /* ── ⚖️ 21개 몰 같은 상품 교차 비교 ────────────────
     tools/build_deal_signals.py 가 상품명·용량·묶음 수량을 정규화해 만든 그룹입니다. */
  var CROSS_URL = "/rankingking/data/cross-mall.json";
  function loadCross() {
    if (state.cross) return Promise.resolve(state.cross);
    if (state.loadingCross) return state.loadingCross;
    state.loadingCross = fetch(CROSS_URL, { cache: "no-cache" })
      .then(function (r) { if (!r.ok) throw new Error("HTTP " + r.status); return r.json(); })
      .then(function (d) { state.cross = d; delete state.loadingCross; return d; })
      .catch(function () { delete state.loadingCross; state.cross = { index: {}, groups: [] }; return state.cross; });
    return state.loadingCross;
  }
  function crossSectionHTML(mall, p) {
    if (!p.price) return "";
    return '<div class="sec cross-sec" id="crossSec" data-mall="' + esc(mall) + '" data-id="' + esc(p.id) + '">' +
      '<h3><span class="ico">⚖️</span>다른 몰 가격 비교</h3>' +
      '<div class="cx-body"><p class="cx-loading">같은 상품을 파는 다른 몰을 찾는 중…</p></div>' +
      "</div>";
  }
  function renderCross(mall, p) {
    var sec = el.sheetBody.querySelector("#crossSec");
    if (!sec) return;
    var body = sec.querySelector(".cx-body");
    loadCross().then(function (d) {
      if (!sec.isConnected || !el.sheetBody.contains(sec)) return;
      var gi = d && d.index ? d.index[mall + ":" + p.id] : undefined;
      var g = (gi === undefined || gi === null || !d.groups) ? null : d.groups[gi];
      if (!g) {
        body.innerHTML = '<p class="cx-none">수집한 다른 쇼핑몰에서 <b>같은 상품을 찾지 못했어요</b>.<br>' +
          "비교 자료가 부족하거나 이름·옵션이 달라 자동 비교가 어려울 수 있어요. 단독 판매를 뜻하지는 않습니다.</p>" +
          '<p class="note">상품명·용량·묶음 수량을 기준으로 매일 자동 비교합니다. 같은 상품이 다른 몰에 들어오면 다음 갱신부터 표시됩니다.</p>';
        return;
      }
      var mine = p.price || 0;
      var rows = g.it.map(function (it) {
        var isMine = it[0] === mall && String(it[1]) === String(p.id);
        var diff = mine ? it[3] - mine : 0;
        var tag = isMine ? '<span class="cx-me">지금 보는 상품</span>'
          : diff === 0 ? '<span class="cx-same">같은 가격</span>'
            : diff < 0 ? '<span class="cx-down">' + num(-diff) + '원 더 저렴</span>'
              : '<span class="cx-up">' + num(diff) + '원 더 비쌈</span>';
        return '<li class="cx-row' + (isMine ? " is-me" : "") + '">' +
          '<span class="cx-mall">' + esc(mallLabel(it[0])) + "</span>" +
          '<div class="cx-info"><a class="cx-name" href="' + esc(it[4]) + '" rel="noopener noreferrer">' + esc(it[2]) +
          "</a><div class=\"cx-line\"><span class=\"cx-price\">" + num(it[3]) + "원</span>" + tag + "</div></div></li>";
      }).join("");
      var conf = (g.s || 0) >= 0.8 ? "같은 상품" : "비슷한 상품";
      body.innerHTML =
        '<p class="cx-lead">' + g.nm + "개 몰 · " + g.n + "개 상품을 " + conf + "으로 묶었어요.</p>" +
        '<ul class="cx-list">' + rows + "</ul>" +
        '<p class="note">상품명·용량·묶음 수량을 기준으로 자동 묶은 참고용 비교입니다. 옵션·배송비·쿠폰에 따라 실제 결제 금액은 달라질 수 있으니 구매 전 공식몰에서 확인하세요.</p>';
    }).catch(function () {
      if (!el.sheetBody.contains(sec)) return;
      body.innerHTML = '<p class="cx-none">교차 비교 목록을 불러오지 못했어요.</p>';
    });
  }

  /* ── 🗳️ 「지금 살까? 기다릴까?」 1탭 투표 (Supabase) ────────
     로그인 없이 기기 식별자(rk_vid)로 1인 1표. 같은 기기에서 다시 누르면 선택이 바뀝니다. */
  var LS_VOTES = "rk.votes";
  function deviceId() {
    try {
      var v = localStorage.getItem("rk_vid");
      if (!v) {
        v = (window.crypto && window.crypto.randomUUID)
          ? window.crypto.randomUUID()
          : "rk-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 10);
        localStorage.setItem("rk_vid", v);
      }
      return v;
    } catch (e) { return ""; }
  }
  function votesMap() { return readJSON(LS_VOTES, {}) || {}; }
  function myVote(key) { return votesMap()[key] || ""; }
  function setMyVote(key, v) {
    var m = votesMap();
    if (v) m[key] = v; else delete m[key];
    writeJSON(LS_VOTES, m);
  }
  function voteSectionHTML(mall, p) {
    if (!p.price) return "";
    return '<div class="sec vote-sec" id="voteSec" data-key="' + esc(mall + ":" + p.id) + '">' +
      '<h3><span class="ico">🗳️</span>지금 살까? 기다릴까?</h3>' +
      '<p class="vote-sub">로그인 없이 1탭으로 참여할 수 있어요. 다른 사람들은 어떻게 생각하는지 바로 보여드려요.</p>' +
      '<div class="vote-btns">' +
        '<button type="button" class="vote-btn buy" data-vote="buy" aria-pressed="false">' +
          '<b>👍 지금 살까?</b><span class="vote-n" data-n="buy">-</span></button>' +
        '<button type="button" class="vote-btn wait" data-vote="wait" aria-pressed="false">' +
          '<b>⏳ 기다릴까?</b><span class="vote-n" data-n="wait">-</span></button>' +
      "</div>" +
      '<div class="vote-gauge" role="img" aria-label="투표 득표율">' +
        '<span class="vg-buy" style="width:50%"></span><span class="vg-wait" style="width:50%"></span></div>' +
      '<p class="vote-sum">득표를 불러오는 중…</p>' +
      "</div>";
  }
  function paintVote(key) {
    var sec = el.sheetBody.querySelector("#voteSec");
    if (!sec || sec.getAttribute("data-key") !== key) return;
    var v = state.votes[key] || null;
    var mine = myVote(key);
    var b = v ? (v.b || 0) : 0;
    var w = v ? (v.w || 0) : 0;
    var total = b + w;
    var bp = total ? Math.round((b / total) * 100) : 50;
    var wp = total ? 100 - bp : 50;
    sec.querySelectorAll(".vote-btn").forEach(function (btn) {
      var isBuy = btn.getAttribute("data-vote") === "buy";
      var on = mine === (isBuy ? "buy" : "wait");
      btn.classList.toggle("is-on", on);
      btn.setAttribute("aria-pressed", on ? "true" : "false");
      var n = btn.querySelector(".vote-n");
      if (n) n.textContent = v ? (isBuy ? b : w) + "명" : "-";
    });
    var bar = sec.querySelector(".vote-gauge");
    if (bar) {
      bar.classList.toggle("has", !!total);
      bar.querySelector(".vg-buy").style.width = bp + "%";
      bar.querySelector(".vg-wait").style.width = wp + "%";
    }
    var sum = sec.querySelector(".vote-sum");
    if (!sum) return;
    if (v && v.err) sum.textContent = "득표를 불러오지 못했어요. 잠시 후 다시 열어 주세요.";
    else if (!v || !v.ts) sum.textContent = "득표를 불러오는 중…";
    else if (!total) sum.textContent = "아직 투표가 없어요. 첫 표를 남겨 보세요!";
    else sum.textContent = "참여 " + total + "명 · 지금 사기 " + b + "명(" + bp + "%) · 기다리기 " + w + "명(" + wp + "%)";
    if (mine && !(v && v.err)) {
      sum.textContent += " · 내 선택: " + (mine === "buy" ? "지금 사기" : "기다리기");
    }
  }
  function voteClient() {
    // comments.js 가 만든 supabase 클라이언트를 그대로 쓴다(RKAuth.sb 는 클라이언트 객체).
    var a = window.RKAuth;
    var c = a && a.sb;
    return (c && typeof c.rpc === "function") ? c : null;
  }
  function fetchVotes(key) {
    var c = state.votes[key];
    if (c && c.ts && Date.now() - c.ts < 60000) { paintVote(key); return; }
    var sb = voteClient();
    if (!sb) {
      state.votes[key] = { b: 0, w: 0, ts: Date.now(), err: 1 };
      paintVote(key);
      return;
    }
    sb.rpc("get_deal_votes", { p_keys: [key] }).then(function (res) {
      if (res && res.error) throw res.error;
      var d = (res && res.data && res.data[key]) || { b: 0, w: 0 };
      state.votes[key] = { b: d.b || 0, w: d.w || 0, ts: Date.now() };
      paintVote(key);
    }).catch(function () {
      state.votes[key] = { b: 0, w: 0, ts: Date.now(), err: 1 };
      paintVote(key);
    });
  }
  function castVote(key, vote) {
    var dev = deviceId();
    if (!dev) { appToast("이 브라우저에서는 투표를 저장할 수 없어요."); return; }
    var sb = voteClient();
    if (!sb) { appToast("투표 서버에 연결하지 못했어요. 잠시 후 다시 시도해 주세요."); return; }
    var prev = myVote(key);
    if (prev === vote) {
      appToast("이미 ‘" + (vote === "buy" ? "지금 사기" : "기다리기") + "’에 투표했어요.");
      return;
    }
    setMyVote(key, vote);
    paintVote(key);
    sb.rpc("cast_deal_vote", { p_key: key, p_device: dev, p_vote: vote }).then(function (res) {
      var d = res && res.data;
      if ((res && res.error) || !d || d.ok !== true) throw new Error("vote failed");
      state.votes[key] = { b: d.b || 0, w: d.w || 0, ts: Date.now() };
      paintVote(key);
      appToast(vote === "buy" ? "👍 ‘지금 사기’에 투표했어요." : "⏳ ‘기다리기’에 투표했어요.");
    }).catch(function () {
      setMyVote(key, prev || "");
      paintVote(key);
      appToast("투표를 저장하지 못했어요. 잠시 후 다시 시도해 주세요.");
    });
  }
  function bindVote(mall, p) {
    var sec = el.sheetBody.querySelector("#voteSec");
    if (!sec) return;
    var key = mall + ":" + p.id;
    sec.querySelectorAll(".vote-btn").forEach(function (btn) {
      btn.addEventListener("click", function () { castVote(key, btn.getAttribute("data-vote")); });
    });
    paintVote(key);
    fetchVotes(key);
  }

  function won(v) { return num(v) + "원"; }

  function mdLabel(iso) {
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(iso || ""));
    return m ? (Number(m[2]) + "." + m[3]) : String(iso || "");
  }
  function mdSlash(iso) {
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(iso || ""));
    return m ? (Number(m[2]) + "/" + Number(m[3])) : String(iso || "");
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

  function rangeLabel(w, period) {
    var days = w.days || [];
    if (!days.length) return "관측";
    if (days.length >= 8 && period === "7") return "최근 7일";
    if (days.length >= 8 && period === "30") return "최근 30일";
    var a = days[0], b = days[days.length - 1];
    return a === b ? mdSlash(a) : mdSlash(a) + "~" + mdSlash(b);
  }

  function histChipsHTML(s, isToday, label) {
    var pre = label ? label + " " : "";
    return '<div class="ph-chips">' +
      '<div class="ph-chip"><span>' + pre + '최저가</span><b>' + won(s.min) + "</b></div>" +
      '<div class="ph-chip"><span>' + pre + '최고가</span><b>' + won(s.max) + "</b></div>" +
      '<div class="ph-chip is-cur"><span>' + (isToday ? "현재 판매가" : "최근 기록가") + "</span><b>" + won(s.last) + "</b></div>" +
      "</div>";
  }

  /* 상세 상단 요약의 '관측 최저가' 칸을 실제 기록으로 채운다 */
  function fillMinCell(w, period) {
    var labelEl = el.sheetBody.querySelector("#rkMinLabel");
    var valEl = el.sheetBody.querySelector("#rkMinValue");
    var perEl = el.sheetBody.querySelector("#rkMinPeriod");
    if (!labelEl || !valEl || !perEl) return;
    var obsDays = [], vals = [];
    for (var i = 0; i < (w.vals || []).length; i++) {
      if (w.vals[i] !== null && w.vals[i] !== undefined) { obsDays.push(w.days[i]); vals.push(w.vals[i]); }
    }
    if (!vals.length) {
      labelEl.textContent = "관측 최저가";
      valEl.textContent = "기록 없음";
      perEl.textContent = "";
      return;
    }
    var min = Math.min.apply(null, vals);
    var label;
    if (w.days.length >= 8 && (period === "7" || period === "30")) {
      label = (period === "7" ? "최근 7일" : "최근 30일") + " 관측 최저";
    } else if (obsDays.length <= 1) {
      label = mdSlash(obsDays[0]) + " 관측가";
    } else {
      label = mdSlash(obsDays[0]) + "~" + mdSlash(obsDays[obsDays.length - 1]) + " 관측 최저";
    }
    labelEl.textContent = label;
    valEl.textContent = won(min);
    var cur = w.vals[w.vals.length - 1];
    var bits = [];
    if (cur !== null && cur !== undefined) {
      bits.push(obsDays.length <= 1 ? "단일 기록가" : (cur <= min ? "마지막 기록가가 관측 최저" : "마지막 기록가가 최저보다 " + num(cur - min) + "원 높음"));
    }
    bits.push("기록 " + vals.length + "일");
    perEl.textContent = bits.join(" · ");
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
      growthPriceUpdate(mall, p, all);
      var s = histSummary(all);
      if (!s) {
        body.innerHTML = '<p class="ph-empty">아직 이 상품의 가격 기록이 없어요. 다음 자동 갱신부터 기록됩니다.</p>' +
          '<p class="note">랭킹킹이 실제 수집한 판매가만 기록합니다.</p>';
        fillMinCell(all, "all");
        return;
      }
      if (s.count < 2) {
        body.innerHTML = signalHTML(all) + histFirstHTML(all) +
          '<p class="note">랭킹킹이 실제 수집한 판매가 기록입니다. 개인별 쿠폰, 배송비 및 옵션에 따라 실제 결제 금액은 달라질 수 있습니다.</p>';
        fillMinCell(all, "all");
        return;
      }
      var totalDays = (h.days || []).length;
      var period = totalDays >= 8 ? "30" : "all";
      var allW = all;
      function paint() {
        var w = priceWindow(h, p.id, period);
        var ss = histSummary(w) || s;
        var today = new Date(Date.now() + 9 * 3600 * 1000).toISOString().slice(0, 10);
        var isToday = w.days[w.days.length - 1] === today;
        body.innerHTML =
          signalHTML(allW) +
          '<div class="ph-top">' + histRangeHTML(totalDays, period) + "</div>" +
          histChipsHTML(ss, isToday, rangeLabel(w, period)) + histChangeHTML(ss) +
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
        fillMinCell(w, period);
      }
      paint();
    }).catch(function () {
      if (!sec.isConnected) return;
      body.innerHTML = '<p class="ph-empty">가격 기록을 불러오지 못했어요. 잠시 후 다시 열어 주세요.</p>';
      var growthText = el.sheetBody.querySelector("#growthPriceText");
      if (growthText) growthText.textContent = "가격 기록을 불러오지 못했어요. 판단을 보류해요.";
      var minValue = el.sheetBody.querySelector("#rkMinValue");
      if (minValue) minValue.textContent = "기록 확인 불가";
    });
  }

  /* ══ 🟢 구매 타이밍 신호등 + 가격 구간 바 ══════════════ */
  function signalStats(w) {
    var days = [], vals = [];
    for (var i = 0; i < (w.vals || []).length; i++) {
      var v = w.vals[i];
      if (typeof v === "number" && v > 0) { days.push(w.days[i]); vals.push(v); }
    }
    if (!vals.length) return null;
    var min = Math.min.apply(null, vals), max = Math.max.apply(null, vals);
    var sum = 0;
    vals.forEach(function (x) { sum += x; });
    return {
      days: vals.length, min: min, max: max,
      avg: Math.round(sum / vals.length),
      cur: vals[vals.length - 1],
      varies: min !== max
    };
  }

  function signalBadgeHTML(s) {
    if (s.days < 2) return '<span class="sig-badge neutral">기록 1일차 · 기준가 수집 중</span>';
    if (!s.varies) return '<span class="sig-badge neutral">가격 변동 없음 · 기준가 수집 중</span>';
    if (s.cur <= s.min) return '<span class="sig-badge good">마지막 기록가가 관측 최저가</span>';
    if (s.cur < s.avg) {
      return '<span class="sig-badge good">🟢 평균가(' + won(s.avg) + ')보다 ' +
        Math.round((s.avg - s.cur) / s.avg * 100) + '% 저렴</span>';
    }
    if (s.cur > s.avg) {
      return '<span class="sig-badge warn">🟠 평균가보다 ' +
        Math.round((s.cur - s.avg) / s.avg * 100) + '% 높음</span>';
    }
    return '<span class="sig-badge neutral">평균가와 같은 가격이에요</span>';
  }

  function signalHTML(w) {
    var s = signalStats(w);
    if (!s) return "";
    var html = '<div class="ph-signal"><div class="sig-head">' + signalBadgeHTML(s) +
      (s.days >= 2 ? '<span class="sig-days">기록 ' + s.days + "일</span>" : "") + "</div>";
    if (s.days >= 2 && s.varies) {
      html += '<dl class="sig-three">' +
        '<div><dt>기록 중 최고</dt><dd>' + won(s.max) + "</dd></div>" +
        '<div class="is-now"><dt>마지막 기록가</dt><dd>' + won(s.cur) +
          (s.cur <= s.min ? ' <span class="sig-low-flag">기록 중 최저가</span>' : "") + "</dd></div>" +
        '<div><dt>기록 중 최저</dt><dd>' + won(s.min) + "</dd></div></dl>";
      var lo = Math.min(s.min, s.avg, s.cur), hi = Math.max(s.max, s.avg, s.cur);
      var pct = function (v) { return hi === lo ? 50 : Math.max(0, Math.min(100, (v - lo) / (hi - lo) * 100)); };
      var curPct = Math.max(5, Math.min(95, pct(s.cur)));
      html += '<div class="sig-bar" role="img" aria-label="' +
        esc("관측 최저 " + won(s.min) + ", 평균 " + won(s.avg) + ", 마지막 기록가 " + won(s.cur) + ", 관측 최고 " + won(s.max)) + '">' +
        '<span class="sig-track"></span>' +
        '<span class="sig-mark mark-min" style="left:' + pct(s.min).toFixed(1) + '%"></span>' +
        '<span class="sig-mark mark-avg" style="left:' + pct(s.avg).toFixed(1) + '%"></span>' +
        '<span class="sig-mark mark-max" style="left:' + pct(s.max).toFixed(1) + '%"></span>' +
        '<span class="sig-cur" style="left:' + curPct.toFixed(1) + '%"><i></i><b>최근 기록</b></span>' +
        "</div>" +
        '<div class="sig-legend">' +
          '<span><i class="lg-min"></i>관측 최저 <b>' + won(s.min) + "</b></span>" +
          '<span><i class="lg-avg"></i>평균가 <b>' + won(s.avg) + "</b></span>" +
          '<span><i class="lg-cur"></i>최근 기록가 <b>' + won(s.cur) + "</b></span>" +
          '<span><i class="lg-max"></i>관측 최고 <b>' + won(s.max) + "</b></span>" +
        "</div>";
    } else if (s.days >= 2) {
      html += '<p class="sig-flat">기록된 ' + s.days + '일 동안 가격이 ' + won(s.cur) +
        ' 그대로였어요. 가격이 움직이면 최고·평균·최저 위치를 보여드려요.</p>';
    }
    return html + "</div>";
  }

  /* ══ 🔢 단위 가격 (100g · 100ml · 1개당) ═══════════════ */
  var UNIT_WORD = {
    ml: { kind: "vol", mul: 1, unit: "ml" }, mL: { kind: "vol", mul: 1, unit: "ml" }, ML: { kind: "vol", mul: 1, unit: "ml" },
    l: { kind: "vol", mul: 1000, unit: "L" }, L: { kind: "vol", mul: 1000, unit: "L" },
    kg: { kind: "mass", mul: 1000, unit: "kg" }, KG: { kind: "mass", mul: 1000, unit: "kg" },
    mg: { kind: "mass", mul: 0.001, unit: "mg" }, MG: { kind: "mass", mul: 0.001, unit: "mg" },
    g: { kind: "mass", mul: 1, unit: "g" }, G: { kind: "mass", mul: 1, unit: "g" }
  };
  var UNIT_ALT = "ml|mL|ML|kg|KG|mg|MG|g|G|l|L|ea|EA|개입|매입|캡슐|매|개|입|구|롤|팩|병|정|포|봉|장|족|쌍";
  var UNIT_PACK_RE = new RegExp("(\\d+(?:[.,]\\d+)?)\\s*(" + UNIT_ALT + ")\\s*[x×*]\\s*(\\d{1,3})(?:\\s*(개입|매입|캡슐|매|개|입|구|롤|팩|병|정|포|봉|장|족|쌍|ea|EA|묶음|세트))?", "i");
  var UNIT_PACK_B_RE = new RegExp("(\\d+(?:[.,]\\d+)?)\\s*(" + UNIT_ALT + ")\\s+(\\d{1,3})\\s*개입");
  var UNIT_PACK_C_RE = new RegExp("(\\d+(?:[.,]\\d+)?)\\s*(" + UNIT_ALT + ")\\s+(\\d{1,3})\\s*(?:개|입)(?![\uAC00-\uD7A3])");
  var UNIT_ONE_RE = new RegExp("(\\d+(?:[.,]\\d+)?)\\s*(" + UNIT_ALT + ")", "g");
  var UNIT_TOTAL_RE = /(?:총|합계)\s*(\d{1,4})\s*(개입|개|입|롤|매|장|봉|팩|포|정|캡슐|구|족|쌍|세트)/;
  var UNIT_AMBIG_RE = new RegExp("\\d\\s*(?:" + UNIT_ALT + ")\\s*\\+|\\d\\s*\\+\\s*\\d\\s*(?:개입|개|팩|세트|봉|묶음)|,\\s*\\d{1,3}\\s*(?:개|팩|세트|박스|묶음|통)|\\+\\s*\\d{1,4}(?:[.,]\\d+)?\\s*(?:" + UNIT_ALT + ")", "i");
  var unitCache = {};

  function unitNum(x) { return parseFloat(String(x).replace(/,/g, "")) || 0; }
  function unitBadBefore(s, i) {
    if (i <= 0) return false;
    return /[0-9A-Za-z+\/×xX*.,~\-]/.test(s.charAt(i - 1));
  }
  function unitCountLabel(unit) { return unit === "개입" ? "개당" : unit + "당"; }
  function unitBadges(base, qty, price, hint, qtyUnit) {
    var info = UNIT_WORD[base.u];
    var isCount = !info;
    var unit = info ? info.unit : (base.u === "매입" ? "매" : base.u);
    var one = base.v * (info ? info.mul : 1);
    var pack = qty > 1 ? qty : 1;
    var total, perPack;
    if (isCount) {
      total = hint || one * pack;
      perPack = hint ? 0 : (pack > 1 ? pack : 0);
    } else {
      total = one * (hint || pack);
      perPack = hint || pack;
      if (perPack <= 1) perPack = 0;
    }
    var badges = [];
    if (!isCount && info.kind === "mass" && total >= 10) {
      badges.push({ label: "100g당", value: Math.round(price / total * 100) });
    }
    if (!isCount && info.kind === "vol" && total >= 10 && one < 20000) {
      badges.push({ label: "100ml당", value: Math.round(price / total * 100) });
    }
    if (isCount && total >= 2) {
      badges.push({ label: unitCountLabel(unit), value: Math.round(price / total) });
    }
    if (perPack) {
      var pl;
      if (isCount) pl = "묶음당";
      else if (!qtyUnit || qtyUnit === "개" || qtyUnit === "ea" || qtyUnit === "EA") pl = "개당";
      else if (qtyUnit === "개입") pl = "개당";
      else pl = qtyUnit + "당";
      badges.push({ label: pl, value: Math.round(price / perPack) });
    }
    var out = [];
    badges.forEach(function (b) {
      if (b.value < 1) return;
      if (out.some(function (x) { return x.label === b.label; })) return;
      out.push(b);
    });
    if (!out.length) return null;
    var spec;
    if (isCount && hint) {
      spec = "총 " + hint + unit;
    } else {
      var specQty = hint || (pack > 1 ? pack : 1);
      spec = base.v + unit + (specQty > 1 ? " × " + specQty + (qtyUnit || "개") : "");
    }
    return { badges: out, spec: spec };
  }
  function unitParse(name, price) {
    price = Number(price) || 0;
    if (!(price > 0)) return null;
    var s = String(name || "");
    if (!s) return null;
    var key = s + "|" + price;
    if (Object.prototype.hasOwnProperty.call(unitCache, key)) return unitCache[key];
    var out = null, base = null, qty = 1, hint = 0;
    var tm = UNIT_TOTAL_RE.exec(s);
    if (tm) hint = parseInt(tm[1], 10) || 0;
    /* "15매+중 15매", "24롤 2팩"처럼 묶음이 더 붙은 상품은 총량을 확신할 수 없어 표시하지 않는다. */
    if (!hint && UNIT_AMBIG_RE.test(s)) {
      unitCache[key] = null;
      return null;
    }
    var m = UNIT_PACK_RE.exec(s), qtyUnit = "";
    if (!m) {
      m = UNIT_PACK_B_RE.exec(s);
      if (m) qtyUnit = "개입";
      else {
        m = UNIT_PACK_C_RE.exec(s);
        if (m) qtyUnit = "개";
      }
    } else {
      qtyUnit = m[4] || "";
    }
    if (m && !unitBadBefore(s, m.index)) {
      base = { v: unitNum(m[1]), u: m[2], name: s };
      qty = parseInt(m[3], 10) || 1;
      /* "500ml x 40 x 4팩"처럼 묶음이 한 번 더 붙으면 함께 곱한다. */
      var more = /^\s*[x×*]\s*(\d{1,3})\s*(?:팩|박스|묶음|세트)?/.exec(s.slice(m.index + m[0].length));
      if (more) {
        var mq = parseInt(more[1], 10) || 0;
        if (mq > 1 && mq <= 100) { qty *= mq; }
      }
    }
    if (!base) {
      UNIT_ONE_RE.lastIndex = 0;
      var o;
      while ((o = UNIT_ONE_RE.exec(s))) {
        if (unitBadBefore(s, o.index)) continue;
        var unit = o[2];
        if (UNIT_WORD[unit]) {
          var after = s.charAt(UNIT_ONE_RE.lastIndex);
          if (/[A-Za-z]/.test(after)) continue;
          if (after === "급") continue;
          /* "10G SFP+"처럼 붙여 쓴 기술·모델 표기는 무게로 보지 않는다. */
          if (unit === "G" && /\s/.test(after) && !/\s/.test(o[0])) continue;
          /* "30ml 증정"처럼 사은품 용량은 상품 용량이 아니다. */
          if (/^\s*(?:증정|사은품|서비스)/.test(s.slice(UNIT_ONE_RE.lastIndex))) continue;
        } else if (unit === "ea" || unit === "EA") {
          if (/[A-Za-z]/.test(s.charAt(UNIT_ONE_RE.lastIndex))) continue;
        } else if (unit !== "개입" && unit !== "매입") {
          /* "3개월", "3포트", "121G"처럼 수량이 아닌 말은 걸러낸다. */
          var rest = s.charAt(UNIT_ONE_RE.lastIndex);
          if (rest && (/[\uAC00-\uD7A3]/.test(rest) || /[A-Za-z0-9]/.test(rest))) continue;
        }
        base = { v: unitNum(o[1]), u: unit, name: s };
        qty = 1;
        break;
      }
    }
    if (base && base.v > 0) out = unitBadges(base, qty, price, hint, qtyUnit);
    if (Object.keys(unitCache).length > 4000) unitCache = {};
    unitCache[key] = out;
    return out;
  }
  function unitBadgeHTML(p) {
    if (!p || p.type === "vehicle") return "";
    var u = unitParse(p.name, p.price);
    if (!u || !u.badges.length) return "";
    return '<span class="unit-badge">' + esc(u.badges[0].label) + " " + won(u.badges[0].value) + "</span>";
  }
  function unitPriceHTML(p) {
    if (!p || p.type === "vehicle") return "";
    var u = unitParse(p.name, p.price);
    if (!u) return "";
    return '<div class="sec unit-sec"><h3><span class="ico">🔢</span>단위 가격</h3>' +
      '<div class="up-row">' + u.badges.map(function (b) {
        return '<div class="up-cell"><span>' + esc(b.label) + "</span><b>" + won(b.value) + "</b></div>";
      }).join("") + "</div>" +
      '<p class="up-note">상품명에 적힌 <b>' + esc(u.spec) + '</b> 표기로 계산했어요. 실제 구성·옵션에 따라 용량이 다를 수 있으니 상품 페이지를 확인하세요.</p></div>';
  }

  /* ══ 🎯 목표가 알림 설정 (상품 상세) ═════════════════ */
  function targetHTML(mall, p) {
    if (!p.price || p.type === "vehicle") return "";
    var t = (window.RKWatch && window.RKWatch.targetOf) ? window.RKWatch.targetOf(mall, p.id) : null;
    var sug = Math.max(1, Math.round((p.price || 0) * 0.9 / 10) * 10);
    return '<div class="sec target-sec" id="targetSec" data-mall="' + esc(mall) + '" data-id="' + esc(p.id) + '">' +
      '<h3><span class="ico">🎯</span>목표가 알림</h3>' +
      '<p class="tg-lead">원하는 가격을 정해두면 이 가격 이하로 내려왔을 때 🔔 알림 센터에서 알려드려요.</p>' +
      '<div class="tg-row">' +
        '<label class="tg-input"><span class="sr-only">목표 가격</span>' +
        '<input id="tgPrice" type="text" inputmode="numeric" autocomplete="off" placeholder="' + esc(num(sug)) + '" value="' + (t ? esc(num(t.price)) : "") + '">' +
        '<span class="tg-won">원</span></label>' +
        '<button class="btn primary sm" type="button" id="tgSave">' + (t ? "변경" : "설정") + "</button>" +
      "</div>" +
      '<div class="tg-quick">' +
        '<button type="button" data-tg="p10">-10%</button>' +
        '<button type="button" data-tg="p20">-20%</button>' +
        '<button type="button" data-tg="min" disabled>관측최저가</button>' +
      "</div>" +
      '<p class="tg-note" id="tgNote">' + (t
        ? "설정됨: " + won(t.price) + ' 이하 · 현재가 ' + won(p.price)
        : "현재가 " + won(p.price) + " · 이 기기에만 저장돼요.") + "</p>" +
      (t ? '<button type="button" class="tg-off" id="tgOff">목표가 알림 끄기</button>' : "") +
      "</div>";
  }

  function bindTargetSec(mall, p) {
    var sec = el.sheetBody.querySelector("#targetSec");
    if (!sec) return;
    var input = sec.querySelector("#tgPrice");
    var save = sec.querySelector("#tgSave");
    var note = sec.querySelector("#tgNote");
    function toNum(v) { return parseInt(String(v).replace(/[^\d]/g, ""), 10) || 0; }
    function doSave() {
      var v = toNum(input.value);
      if (!v) {
        note.textContent = "원하는 가격을 숫자로 입력해 주세요.";
        note.classList.add("warn");
        input.focus();
        return;
      }
      if (window.RKWatch) window.RKWatch.setTarget(mall, p.id, v, { name: p.name, price: p.price });
      if (window.rkTrack) window.rkTrack("price_alert_set", { mall: mall, item_id: String(p.id), item_name: p.name || "", value: v, currency: "KRW" });
      refreshTargetSec(mall, p);
      appToast(v <= (p.price || 0)
        ? "🎯 목표가 " + won(v) + " 설정 · 지금 가격이 이미 목표가 이하예요"
        : "🎯 목표가 " + won(v) + " 설정 · 도달하면 🔔 알림에 모아드려요");
      refreshNotiBadge();
    }
    if (input) {
      input.addEventListener("focus", function () { input.value = input.value.replace(/[^\d]/g, ""); });
      input.addEventListener("blur", function () { var v = toNum(input.value); input.value = v ? num(v) : ""; });
      input.addEventListener("keydown", function (e) { if (e.key === "Enter") { e.preventDefault(); doSave(); } });
    }
    if (save) save.addEventListener("click", doSave);
    sec.querySelectorAll("[data-tg]").forEach(function (b) {
      var kind = b.getAttribute("data-tg");
      if (kind === "min") {
        loadPriceHistory(mall).then(function (h) {
          var s = signalStats(priceWindow(h, p.id, "all"));
          if (s && s.min) {
            b.disabled = false;
            b.setAttribute("data-min", String(s.min));
            b.title = "관측 최저가 " + won(s.min);
          }
        }).catch(function () {});
        b.addEventListener("click", function () {
          var mv = parseInt(b.getAttribute("data-min"), 10) || 0;
          if (mv && input) { input.value = num(mv); input.focus(); }
        });
        return;
      }
      b.addEventListener("click", function () {
        var r = kind === "p10" ? 0.9 : 0.8;
        var v = Math.max(1, Math.round((p.price || 0) * r / 10) * 10);
        if (input) { input.value = num(v); input.focus(); }
      });
    });
    var off = sec.querySelector("#tgOff");
    if (off) off.addEventListener("click", function () {
      if (window.RKWatch) window.RKWatch.removeTarget(mall, p.id);
      refreshTargetSec(mall, p);
      refreshNotiBadge();
      appToast("목표가 알림을 껐어요.");
    });
  }

  function refreshTargetSec(mall, p) {
    var sec = el.sheetBody.querySelector("#targetSec");
    if (!sec) return;
    var holder = document.createElement("div");
    holder.innerHTML = targetHTML(mall, p);
    var next = holder.firstChild;
    if (!next) return;
    sec.parentNode.replaceChild(next, sec);
    bindTargetSec(mall, p);
  }

  /* ══ 🔔 알림 센터 (목표가 · 관측 최저가 · 관심 키워드) ═════ */
  var LS_NOTI_SEEN = "rk.notiSeen";

  function kstToday() { return new Date(Date.now() + 9 * 3600 * 1000).toISOString().slice(0, 10); }

  function itemIndexMap() {
    if (state.byKey) return state.byKey;
    if (!state.searchIndex) return null;
    var map = {};
    (state.searchIndex.items || []).forEach(function (x) {
      if (x && x.m && x.i) map[x.m + ":" + x.i] = x;
    });
    state.byKey = map;
    return map;
  }

  function ensureNotifyData() {
    return Promise.all([loadSearchIndex(), loadTrends().catch(function () { return null; })])
      .then(function () { return true; })
      .catch(function () { return false; });
  }

  function keywordHits(kw) {
    if (!state.searchIndex) return [];
    var needle = norm(kw);
    if (!needle) return [];
    var down = {};
    ((state.trends && state.trends.priceDown) || []).forEach(function (c) { down[c.m + ":" + c.i] = c; });
    var out = [];
    (state.searchIndex.items || []).forEach(function (x) {
      if (norm(x.n).indexOf(needle) === -1) return;
      var d = down[x.m + ":" + x.i];
      out.push({
        m: x.m, i: x.i, n: x.n, p: x.p || 0, im: x.im || "", d: x.d || 0,
        down: (d && d.diff < 0) ? (d.prevPrice - d.p) : 0
      });
    });
    /* 오늘 랭킹에는 없지만 어제보다 가격이 내린 상품도 키워드 매칭에 넣는다. */
    var seen = {};
    out.forEach(function (x) { seen[x.m + ":" + x.i] = 1; });
    ((state.trends && state.trends.priceDown) || []).forEach(function (c) {
      var k = c.m + ":" + c.i;
      if (seen[k] || norm(c.n).indexOf(needle) === -1) return;
      seen[k] = 1;
      out.push({ m: c.m, i: c.i, n: c.n, p: c.p || 0, im: c.im || "", d: c.dr || 0,
                 down: Math.max(0, (c.prevPrice || 0) - (c.p || 0)) });
    });
    out.sort(function (a, b) {
      return (b.down ? 1 : 0) - (a.down ? 1 : 0) || (b.d - a.d) || ((a.p || 0) - (b.p || 0));
    });
    return out;
  }

  function buildNoti() {
    var map = itemIndexMap();
    var out = { targets: [], lows: [], drops: [], kws: [], count: 0, ok: !!map };
    if (!map) return Promise.resolve(out);
    var W = window.RKWatch;
    var t = (W && W.targets()) || {};
    Object.keys(t).forEach(function (k) {
      var x = map[k];
      if (!x || !(x.p > 0)) return;
      if (x.p <= t[k].price) out.targets.push({ m: x.m, i: x.i, n: x.n, p: x.p, im: x.im, target: t[k].price });
    });
    out.targets.sort(function (a, b) { return (b.target - b.p) - (a.target - a.p); });
    ((W && W.keywords()) || []).forEach(function (kw) {
      var hits = keywordHits(kw);
      if (hits.length) out.kws.push({ kw: kw, hits: hits });
    });
    var favs = (window.RKFav && window.RKFav.list()) || [];
    var malls = {};
    favs.forEach(function (f) { malls[f.m] = 1; });
    return Promise.all(Object.keys(malls).map(function (mk) {
      return loadPriceHistory(mk)
        .then(function (h) { return { m: mk, h: h }; })
        .catch(function () { return { m: mk, h: null }; });
    })).then(function (rows) {
      var hist = {};
      rows.forEach(function (r) { hist[r.m] = r.h; });
      favs.forEach(function (f) {
        var x = map[f.m + ":" + f.i], h = hist[f.m];
        /* 찜한 순간(savedPrice)보다 지금 가격이 낮으면 재방문 알림에 따로 모은다 */
        var mm = (window.RKFav && window.RKFav.meta) ? window.RKFav.meta(f.m, f.i) : null;
        var saved = (mm && (mm.savedPrice || mm.price)) || f.price || 0;
        if (x && x.p > 0 && saved > 0 && x.p < saved) {
          out.drops.push({ m: x.m, i: x.i, n: x.n, p: x.p, im: x.im, saved: saved, diff: saved - x.p });
        }
        if (!x || !h || !(x.p > 0)) return;
        var s = signalStats(priceWindow(h, f.i, "all"));
        if (!s || s.days < 2 || !s.varies) return;
        if (s.cur <= s.min) out.lows.push({ m: x.m, i: x.i, n: x.n, p: x.p, im: x.im, days: s.days });
      });
      out.drops.sort(function (a, b) { return b.diff - a.diff; });
      out.count = out.targets.length + out.lows.length + out.drops.length +
        out.kws.reduce(function (a, k) { return a + k.hits.length; }, 0);
      return out;
    });
  }

  function setNotiBadge(n) {
    if (!el.notiCount) return;
    el.notiCount.textContent = n > 99 ? "99+" : String(n);
    el.notiCount.hidden = !n;
    if (el.notiBtn) el.notiBtn.setAttribute("aria-label", n ? "알림 " + (n > 99 ? "99+" : n) + "건 열기" : "알림 열기");
  }

  function maybeBrowserNotify(out) {
    if (!("Notification" in window) || Notification.permission !== "granted") return;
    var today = kstToday();
    var seen = readJSON(LS_NOTI_SEEN, {}) || {};
    var fresh = [];
    out.targets.forEach(function (n) {
      var k = "t:" + n.m + ":" + n.i + ":" + n.target;
      if (seen[k] === today) return;
      seen[k] = today;
      fresh.push("🎯 " + String(n.n).slice(0, 24) + " " + won(n.p) + " (목표 " + won(n.target) + ")");
    });
    out.lows.forEach(function (n) {
      var k = "l:" + n.m + ":" + n.i + ":" + today;
      if (seen[k] === today) return;
      seen[k] = today;
      fresh.push("🔻 " + String(n.n).slice(0, 24) + " 관측 최저가 " + won(n.p));
    });
    (out.drops || []).forEach(function (n) {
      var k = "d:" + n.m + ":" + n.i + ":" + today;
      if (seen[k] === today) return;
      seen[k] = today;
      fresh.push("📉 " + String(n.n).slice(0, 24) + " " + won(n.saved) + " → " + won(n.p));
    });
    if (!fresh.length) return;
    var pruned = {};
    Object.keys(seen).slice(-200).forEach(function (k) { pruned[k] = seen[k]; });
    writeJSON(LS_NOTI_SEEN, pruned);
    try {
      new Notification("랭킹킹 알림 " + fresh.length + "건", {
        body: fresh.slice(0, 3).join("\n") + (fresh.length > 3 ? "\n외 " + (fresh.length - 3) + "건" : ""),
        tag: "rk-noti"
      });
    } catch (e) {}
  }

  function refreshNotiBadge() {
    if (!window.RKWatch) { setNotiBadge(0); return Promise.resolve(null); }
    return ensureNotifyData()
      .then(buildNoti)
      .then(function (out) {
        state.noti = out;
        setNotiBadge(out.count);
        if (!el.notiSheet || el.notiSheet.hidden) maybeBrowserNotify(out);
        return out;
      })
      .catch(function () { return null; });
  }

  function hitMetaText(x) {
    if (x.down) return "어제보다 " + num(x.down) + "원↓";
    if (x.d) return "할인 " + x.d + "%";
    return "오늘 랭킹";
  }

  function notiRowHTML(x, sub) {
    return '<li><button type="button" class="nt-item" data-open="' + esc(x.m + ":" + x.i) + '">' +
      '<span class="nt-thumb"><img src="' + esc(x.im) + '" alt="" loading="lazy" referrerpolicy="no-referrer"></span>' +
      '<span class="nt-txt"><span class="nt-name">' + esc(x.n) + '</span>' +
      '<span class="nt-meta">' + esc(mallLabel(x.m)) + (sub ? " · " + esc(sub) : "") + '</span></span>' +
      '<span class="nt-price">' + won(x.p) + '</span></button></li>';
  }

  function kwEditorHTML() {
    var list = (window.RKWatch && window.RKWatch.keywords()) || [];
    return '<div class="kw-editor">' +
      '<div class="kw-chips">' + (list.length
        ? list.map(function (k) {
            return '<span class="kw-chip">#' + esc(k) + '<button type="button" data-kwrm="' + esc(k) +
              '" aria-label="' + esc(k) + ' 삭제">✕</button></span>';
          }).join("")
        : '<span class="kw-empty">등록한 키워드가 없어요</span>') + "</div>" +
      '<div class="kw-row"><input class="kw-input" type="search" maxlength="20" autocomplete="off" placeholder="관심 키워드 (예: 선크림)">' +
        '<button type="button" class="kw-add">추가</button></div>' +
      "</div>";
  }

  function renderWishKeywords() {
    if (!el.wishKeywords) return;
    if (!window.RKWatch) { el.wishKeywords.hidden = true; return; }
    el.wishKeywords.hidden = false;
    el.wishKeywords.innerHTML =
      '<div class="wk-head"><b>🔥 관심 키워드</b>' +
      '<span>등록하면 🔔 알림 센터에서 오늘의 매칭 상품을 모아 보여드려요.</span></div>' +
      kwEditorHTML() +
      '<div class="wk-foot"><button type="button" class="link-btn" id="wkOpenNoti">🔔 알림 센터 열기</button></div>';
    bindKeywordUI(el.wishKeywords);
    var b = el.wishKeywords.querySelector("#wkOpenNoti");
    if (b) b.addEventListener("click", openNoti);
  }

  function bindKeywordUI(root) {
    if (!root || !window.RKWatch) return;
    root.querySelectorAll("[data-kwrm]").forEach(function (b) {
      b.addEventListener("click", function () {
        window.RKWatch.removeKeyword(b.getAttribute("data-kwrm"));
        afterKeywordChange(root);
      });
    });
    var inp = root.querySelector(".kw-input");
    var add = root.querySelector(".kw-add");
    function submit() {
      var v = inp ? inp.value : "";
      if (!window.RKWatch.addKeyword(v)) {
        appToast(v.trim() ? "이미 등록했거나 12개까지 등록할 수 있어요." : "관심 키워드를 입력해 주세요.");
        return;
      }
      if (inp) inp.value = "";
      afterKeywordChange(root);
    }
    if (add) add.addEventListener("click", submit);
    if (inp) inp.addEventListener("keydown", function (e) { if (e.key === "Enter") { e.preventDefault(); submit(); } });
  }

  function afterKeywordChange(root) {
    renderWishKeywords();
    refreshNotiBadge();
    if (el.notiSheet && !el.notiSheet.hidden && el.notiSheetBody.contains(root)) renderNoti();
  }

  function notiHTML(out) {
    var kws = (window.RKWatch && window.RKWatch.keywords()) || [];
    var kwCount = out.kws.reduce(function (a, k) { return a + k.hits.length; }, 0);
    var html = '<h2 class="sheet-h2" id="notiTitle">🔔 알림 센터</h2>' +
      '<div class="nt-sum">' +
        '<div class="nt-sum-cell"><b>' + out.targets.length + '</b><span>목표가 도달</span></div>' +
        '<div class="nt-sum-cell"><b>' + out.lows.length + '</b><span>관측 최저가</span></div>' +
        '<div class="nt-sum-cell"><b>' + num(kwCount) + '</b><span>키워드 매칭</span></div>' +
      "</div>";

    html += '<div class="nt-push" id="ntPushBox">' + pushNoteHTML() + "</div>";

    html += '<section class="nt-sec"><h3>🎯 목표가 도달 <span class="nt-n">' + out.targets.length + "</span></h3>" +
      (out.targets.length
        ? '<ul class="nt-list">' + out.targets.slice(0, 20).map(function (x) {
            return notiRowHTML(x, "목표 " + won(x.target) + " 이하");
          }).join("") + "</ul>"
        : '<p class="nt-empty">아직 목표가에 닿은 상품이 없어요. 상품 상세에서 목표가를 정해두면 여기에 모아드려요.</p>') +
      "</section>";

    html += '<section class="nt-sec"><h3>📉 찜한 상품 가격 하락 <span class="nt-n">' + out.drops.length + "</span></h3>" +
      (out.drops.length
        ? '<ul class="nt-list">' + out.drops.slice(0, 20).map(function (x) {
            return notiRowHTML(x, "찜할 때 " + won(x.saved) + " → 지금 " + won(x.p) + " (" + num(x.diff) + "원 내림)");
          }).join("") + "</ul>"
        : '<p class="nt-empty">찜한 상품이 그때보다 싸지면 여기에 모아드려요. 찜한 순간의 가격과 오늘 가격을 비교합니다.</p>') +
      "</section>";

    html += '<section class="nt-sec"><h3>🔻 찜한 상품 관측 최저가 <span class="nt-n">' + out.lows.length + "</span></h3>" +
      (out.lows.length
        ? '<ul class="nt-list">' + out.lows.slice(0, 20).map(function (x) {
            return notiRowHTML(x, "기록 " + x.days + "일 중 최저가");
          }).join("") + "</ul>"
        : '<p class="nt-empty">찜한 상품이 오늘 관측 최저가면 알려드려요. 기록이 2일 이상 쌓이고 가격이 움직인 상품만 비교합니다.</p>') +
      "</section>";

    html += '<section class="nt-sec"><h3>🔥 관심 키워드 핫딜 <span class="nt-n">' + kws.length + "</span></h3>" +
      kwEditorHTML() +
      (!kws.length
        ? '<p class="nt-empty">수면·패딩·선크림처럼 관심 있는 말을 등록하면 오늘 랭킹·할인·가격 내림 상품 중 매칭되는 것을 모아 보여드려요.</p>'
        : out.kws.map(function (k) {
            return '<div class="nt-kw-group"><div class="nt-kw-head"><b>#' + esc(k.kw) + "</b><span>" +
              num(k.hits.length) + "개 매칭</span></div><ul class=\"nt-list\">" +
              k.hits.slice(0, 6).map(function (x) { return notiRowHTML(x, hitMetaText(x)); }).join("") +
              "</ul>" + (k.hits.length > 6
                ? '<p class="nt-more">외 ' + num(k.hits.length - 6) + '개 · 검색 탭에서 “' + esc(k.kw) + '”로 더 볼 수 있어요.</p>'
                : "") + "</div>";
          }).join("")) +
      "</section>";

    html += '<p class="note">알림은 오늘 수집된 랭킹·가격 기록을 기준으로 이 기기에서 계산합니다. 목표가·키워드는 이 기기에 저장되고, 푸시를 켜 두면 사이트를 닫아도 매일 아침 8시쯤 발송됩니다.</p>';
    return html;
  }

  function renderNoti() {
    if (!el.notiSheetBody) return;
    var top = el.notiSheetBody.scrollTop;
    el.notiSheetBody.innerHTML = '<p class="ph-loading">알림을 확인하는 중…</p>';
    ensureNotifyData().then(buildNoti).then(function (out) {
      state.noti = out;
      setNotiBadge(out.count);
      if (el.notiSheet.hidden) return;
      el.notiSheetBody.innerHTML = notiHTML(out);
      el.notiSheetBody.scrollTop = top;
      bindNotiBody();
    }).catch(function () {
      if (el.notiSheet.hidden) return;
      el.notiSheetBody.innerHTML = '<p class="ph-empty">알림을 불러오지 못했어요. 잠시 후 다시 열어 주세요.</p>';
    });
  }

  function bindNotiBody() {
    el.notiSheetBody.querySelectorAll("[data-open]").forEach(function (b) {
      b.addEventListener("click", function () {
        var bits = (b.getAttribute("data-open") || "").split(":");
        var mk = bits[0], pid = bits.slice(1).join(":");
        closeNoti();
        loadMall(mk).then(function () { openSheet(mk, pid); }).catch(function () {});
      });
    });
    bindKeywordUI(el.notiSheetBody);
  }

  function openNoti() {
    if (!el.notiSheet) return;
    el.notiSheet.hidden = false;
    el.notiBackdrop.hidden = false;
    document.body.classList.add("no-scroll");
    renderNoti();
    try { el.notiClose.focus({ preventScroll: true }); } catch (e) {}
  }

  function closeNoti() {
    if (!el.notiSheet || el.notiSheet.hidden) return;
    el.notiSheet.hidden = true;
    el.notiBackdrop.hidden = true;
    if (el.sheet.hidden && el.filterSheet.hidden) document.body.classList.remove("no-scroll");
  }

  /* ── 📲 푸시 알림 안내 문구 ───────────────── */
  function pushNoteHTML() {
    var P = window.RKPush;
    if (!P) return "";
    var st = P.state();
    if (st === "on") {
      return '<b>📲 푸시 구독 중</b><span>사이트를 닫아 둔 상태에서도 매일 아침 8시쯤 목표가·관심 키워드 알림이 와요.</span>';
    }
    if (st === "denied") {
      return '<b>알림 차단됨</b><span>브라우저 설정에서 이 사이트의 알림을 허용하면 사이트를 닫아도 받을 수 있어요.</span>';
    }
    if (st === "unsupported") return "";
    return '<b>📲 사이트 닫아도 알림 받기</b><span>아래 버튼을 누르면 매일 아침 8시쯤 알림이 이 폰·PC로 와요. 아이폰은 홈 화면에 추가한 뒤 켜야 해요.</span>';
  }

  function bindNotiPerm() {
    if (!el.notiPerm) return;
    function sync() {
      var P = window.RKPush;
      if (!P) {
        el.notiPerm.disabled = true;
        el.notiPerm.textContent = "브라우저 알림 미지원";
        return;
      }
      var st = P.state();
      el.notiPerm.disabled = st === "unsupported";
      el.notiPerm.classList.toggle("is-off", st !== "on");
      el.notiPerm.textContent = st === "on" ? "푸시 알림 끄기"
        : st === "denied" ? "브라우저 알림 차단됨"
        : st === "unsupported" ? "브라우저 알림 미지원"
        : "브라우저 알림 켜기";
      var box = document.getElementById("ntPushBox");
      if (box) {
        box.innerHTML = pushNoteHTML();
        box.hidden = !box.innerHTML;
      }
    }
    sync();
    el.notiPerm.addEventListener("click", function () {
      var P = window.RKPush;
      if (!P) return;
      var st = P.state();
      if (st === "on") {
        if (!window.confirm("푸시 알림을 끌까요?\n끄면 사이트를 닫아 둔 동안 목표가·키워드 알림이 오지 않아요.")) return;
        el.notiPerm.disabled = true;
        P.disable().then(function () { el.notiPerm.disabled = false; sync(); appToast("푸시 알림을 껐어요."); });
        return;
      }
      if (st === "denied") { appToast("브라우저 설정에서 이 사이트의 알림을 허용해 주세요."); return; }
      if (st === "unsupported") return;
      el.notiPerm.disabled = true;
      el.notiPerm.textContent = "켜는 중…";
      P.enable().then(function (r) {
        el.notiPerm.disabled = false;
        sync();
        if (r && r.ok) appToast("📲 푸시 알림을 켰어요. 사이트를 닫아도 아침 8시쯤 알려드려요.");
        else if (r && r.reason === "permission") appToast("브라우저 알림 권한을 허용해야 받을 수 있어요.");
        else if (r && r.reason === "denied") appToast("브라우저 설정에서 이 사이트의 알림을 허용해 주세요.");
        else appToast("푸시 알림을 켜지 못했어요. 잠시 후 다시 시도해 주세요.");
      });
    });
    window.addEventListener("rkpushchange", sync);
    setTimeout(sync, 900);
    setTimeout(sync, 2600);
  }

  function initNoti() {
    if (!window.RKWatch) return;
    bindNotiPerm();
    var run = function () { refreshNotiBadge(); };
    /* idle 콜백이 오지 않는 환경(배경 탭·일부 모바일 브라우저)에서도 배지가 뜨도록 한 번은 타이머로 돌린다. */
    setTimeout(run, 2500);
    if ("requestIdleCallback" in window) {
      try { requestIdleCallback(run, { timeout: 6000 }); } catch (e) {}
    }
  }

  function deltaChipHTML(it) {
    if (!it || it.delta === null || it.delta === undefined) return '<span class="rks-delta none">전일 비교 없음</span>';
    if (it.delta === 0) return '<span class="rks-delta same">전일과 같음</span>';
    var up = it.delta > 0;
    return '<span class="rks-delta ' + (up ? "up" : "down") + '">' + (up ? "▲" : "▼") +
      num(Math.abs(it.delta)) + "위</span>";
  }

  /* 상세 화면 맨 위 '순위·가격 요약' 블록 */
  function rankSummaryHTML(p, it, tabLabel) {
    if (p.type === "vehicle") {
      return '<div class="rk-summary">' +
        '<div class="rks-cell"><span>현재 순위</span><b>' + num(it.rank) + '위</b>' + deltaChipHTML(it) + "</div>" +
        '<div class="rks-cell"><span>국내 판매</span><b>' + esc(p.metricText || "-") + "</b><small>" + esc(p.metricLabel || "도매 기준") + "</small></div>" +
        '<div class="rks-cell"><span>집계 기준</span><b>' + esc(p.rankMonth || "-") + "</b><small>월간 발표</small></div>" +
        '<p class="rks-note">제조사 월간 실적 발표 기준 · 차종 순위는 매월 갱신</p></div>';
    }
    return '<div class="rk-summary">' +
      '<div class="rks-cell"><span>현재 순위</span><b>' + num(it.rank) + '위</b>' + deltaChipHTML(it) + "</div>" +
      '<div class="rks-cell"><span>현재 판매가</span><b>' + (p.price ? num(p.price) + "원" : "-") + "</b>" +
        (p.discountRate ? "<small>" + p.discountRate + "% 할인" + (p.basePrice ? " · 정가 " + num(p.basePrice) + "원" : "") + "</small>" : "<small>" + (p.originalPrice ? ("현지 " + esc(p.originalPrice) + (p.fxRateText ? " · " + esc(p.fxRateText) : "")) : esc(tabLabel || "") + " 기준") + "</small>") + "</div>" +
      (p.price ? '<div class="rks-cell" id="rkMinCell"><span id="rkMinLabel">관측 최저가</span><b id="rkMinValue">확인 중</b><small id="rkMinPeriod"></small></div>' : "") +
      '<p class="rks-note">매일 아침 8시쯤 갱신 · 최종가는 판매처 확인</p></div>';
  }

  /* ── 구매 판단 요약 및 같은 분류 상품 둘러보기 ── */
  function growthTrack(event, params) {
    try { if (typeof window.rkTrack === "function") window.rkTrack(event, params); } catch (e) {}
  }
  function growthPriceHTML(p) {
    if (!window.RKDetailGrowth || !p.price || p.metricText || p.type === "vehicle") return "";
    return '<section class="growth-price" aria-labelledby="growthPriceTitle">' +
      '<h3 id="growthPriceTitle">가격 판단에 참고하세요</h3>' +
      '<p id="growthPriceText" class="growth-price-text" aria-live="polite">실제 가격 기록을 확인 중이에요.</p>' +
      '<p id="growthPriceBasis" class="growth-basis">배송비·쿠폰·옵션은 구매처에서 확인하세요.</p>' +
      '<button type="button" class="growth-jump" id="growthPriceJump">가격 추이 보기 ↓</button></section>';
  }
  function growthPriceUpdate(mall, p, w) {
    var text = el.sheetBody.querySelector("#growthPriceText");
    var basis = el.sheetBody.querySelector("#growthPriceBasis");
    if (!text || !basis || !window.RKDetailGrowth) return;
    var meta = (state.data[mall] || {}).meta || {};
    var time = Date.parse(meta.updatedAt || "");
    var day = isFinite(time) ? new Date(time + 9 * 3600000).toISOString().slice(0, 10) : "";
    var a = window.RKDetailGrowth.assessment(w, p.price, day);
    var msg = {
      missing: "비교할 가격 기록이 아직 없어요.",
      unmatched: "판매가와 마지막 가격 기록의 시점 또는 금액이 달라 판단을 보류해요.",
      insufficient: "가격 기록이 1일뿐이라 비교를 보류해요.",
      flat: "관측 기간 내 가격이 변하지 않았어요.",
      low: "마지막 수집가가 기록 중 가장 낮아요.",
      below: "마지막 수집가가 관측 평균보다 낮아요.",
      above: "마지막 수집가가 관측 평균보다 높아요.",
      average: "마지막 수집가가 관측 평균과 같아요."
    };
    text.textContent = msg[a.status] || msg.missing;
    var detail = a.count ? a.firstDay + " ~ " + a.lastDay + " · 실제 기록 " + a.count + "일. " : "";
    if (a.count >= 2 && a.status !== "unmatched") {
      detail += "관측 평균 " + won(Math.round(a.avg)) + (Math.abs(a.diff) > 0 ? " · 평균 대비 " + (a.diff > 0 ? "+" : "") + a.diff.toFixed(1) + "%" : "") + ". ";
    }
    basis.textContent = detail + "앞으로의 가격은 예측하지 않으며 배송비·쿠폰·옵션은 구매처에서 확인하세요.";
  }
  function relatedSectionHTML(mall, p) {
    var d = state.data[mall];
    var matches = window.RKDetailGrowth && d ? window.RKDetailGrowth.related(p, d.products, 3) : [];
    if (!matches.length) return "";
    var rows = matches.map(function (match) {
      var q = match.product, diff = match.diff;
      var label = diff === 0 ? "같은 표시가" : num(Math.abs(diff)) + "원 " + (diff < 0 ? "낮음" : "높음");
      var photo = /^https?:\/\//i.test(q.image || "") ?
        '<img src="' + esc(q.image) + '" alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer">' : "";
      return '<li><button type="button" class="growth-related-item" data-related-id="' + esc(q.id) + '">' +
        '<span class="growth-thumb">' + photo + '</span><span class="growth-related-info">' +
        '<span class="growth-name">' + esc(q.name) + '</span><span class="growth-price-line"><b>' + won(q.price) +
        '</b><small>' + esc(label) + '</small></span></span><span aria-hidden="true" class="growth-arrow">›</span></button></li>';
    }).join("");
    return '<section class="sec growth-related" aria-labelledby="growthRelatedTitle"><h3 id="growthRelatedTitle">같은 분류의 다른 상품</h3>' +
      '<p class="growth-basis">' + esc(mallLabel(mall)) + ' · ' + esc(matches[0].category) + ' · 비슷한 표시 가격 순</p>' +
      '<ul class="growth-related-list">' + rows + '</ul>' +
      '<p class="growth-basis">같은 상품이나 동일 사양을 뜻하지 않아요. 용량·옵션·배송비는 따로 확인하세요.</p></section>';
  }
  function bindGrowth(mall, p) {
    var fields = { mall: mall, item_id: String(p.id) };
    growthTrack("product_detail_view", fields);
    var jump = el.sheetBody.querySelector("#growthPriceJump");
    if (jump) jump.addEventListener("click", function () {
      var target = el.sheetBody.querySelector("#priceHist");
      if (target) { target.setAttribute("tabindex", "-1"); target.focus({ preventScroll: true }); target.scrollIntoView({ block: "start", behavior: "auto" }); }
      growthTrack("price_history_jump", fields);
    });
    var links = el.sheetBody.querySelectorAll("[data-related-id]");
    if (links.length) growthTrack("related_items_available", { mall: mall, item_id: String(p.id), count: links.length });
    links.forEach(function (button) {
      button.addEventListener("click", function () {
        var id = button.getAttribute("data-related-id");
        if (!id || !(state.data[mall] && state.data[mall].products[id])) return;
        growthTrack("related_item_open", { mall: mall, item_id: String(p.id), related_item_id: id });
        openSheet(mall, id);
      });
      var img = button.querySelector("img");
      if (img) img.addEventListener("error", function () { img.remove(); }, { once: true });
    });
  }

  function sheetHTML(p, it, mall, tabLabel, tabKey) {
    var meta = mallMeta(mall);
    var mallLabel = meta ? meta.label : mall;
    var flags = p.flags || [];
    var badges = [];
    (it.badges || []).forEach(function (b) {
      if (b === "NEW") badges.push('<span class="bdg newm">NEW</span>');
      if (b === "급상승") badges.push('<span class="bdg rising">급상승</span>');
    });
    if (flags.indexOf("품절") !== -1) badges.push('<span class="bdg sold">품절</span>');
    if (isNewItem(mall, tabKey, p.id)) badges.push('<span class="bdg newin">신규</span>');
    var sig = signalOf(mall, p.id);
    if (sig && sig.cur === p.price && sig.b && sig.b.length) {
      sig.b.forEach(function (code) {
        badges.push('<span class="bdg ' + code + '" title="' + esc(sigTitle(sig)) + '">' +
          esc(sigLabel(sig, false, code)) + "</span>");
      });
    }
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

    var summaryBlock = rankSummaryHTML(p, it, tabLabel);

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
        '<a class="inline-link" href="' + esc(p.reviewUrl) + '" rel="noopener noreferrer">' +
          esc(mallLabel) + " 공식 후기 전체 보기 ↗</a>" +
        '<p class="note">유니클로가 공개한 실제 구매 후기 중 최신 3건을 그대로 옮겼습니다.</p></div>';
    } else {
      officialReview = '<div class="sec"><h3><span class="ico">💬</span>공식 후기</h3>' +
        (p.type === "vehicle"
          ? '<p class="body-text">공식 별점·후기 데이터는 제공되지 않습니다. 판매 대수는 제조사가 발표한 월간 실적 숫자입니다.</p>'
          : p.reviews
          ? '<p class="body-text">공식 별점 <b>' + Number(p.rating).toFixed(1) + "</b> · 후기 <b>" + num(p.reviews) + "건</b>이 등록되어 있습니다.</p>"
          : '<p class="body-text">이 상품은 공개된 후기 요약이 없습니다.</p>') +
        '<a class="inline-link" href="' + esc(p.reviewUrl) + '" rel="noopener noreferrer">' +
          esc(mallLabel) + (p.type === "vehicle" ? " 공식 차종 정보 보기 ↗</a>" : " 상품 페이지에서 후기 보기 ↗</a>") +
        '<p class="note">' + (
          p.type === "vehicle" ? "판매 대수는 제조사가 월간 판매 실적 보도자료로 발표한 숫자입니다(도매 기준)."
          : mall === "daiso" ? "다이소몰 상품 페이지의 ‘리뷰’ 탭에서 실제 구매 후기를 볼 수 있습니다."
          : mall === "musinsa" ? "무신사 상품 페이지의 ‘스냅·후기’ 영역에서 실제 구매 후기를 볼 수 있습니다."
          : mall === "uniqlo" ? "유니클로 상품 페이지의 리뷰 영역에서 실제 구매 후기를 볼 수 있습니다."
          : mall === "topten" ? "탑텐 상품 페이지의 후기·리뷰 영역에서 실제 구매 후기를 볼 수 있습니다."
          : mall === "muji" ? "무인양품 상품 페이지의 리뷰 영역에서 실제 구매 후기를 볼 수 있습니다."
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
          : (mall === "amazonus" || mall === "amazonjp") ? "아마존 상품 페이지의 고객 리뷰에서 실제 후기를 볼 수 있습니다."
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

    var storeNote = storeCheckUrl(mall, p)
      ? '<p class="note">🏪 오프라인 재고 확인: ' +
        (STORE_CHECK_URL[mall]
          ? esc(mallLabel) + " 공식 ‘매장 상품 찾기’ 페이지에서 상품명·품번으로 매장별 재고를 조회할 수 있습니다."
          : esc(mallLabel) + " 상품 페이지의 매장 재고·픽업 안내에서 가까운 매장의 재고를 확인할 수 있습니다.") +
        " 매장 재고는 실시간 정보가 아닐 수 있으니 방문 전 매장에 한 번 더 확인하세요.</p>"
      : "";

    return '<div class="hero">' +
        '<div class="hero-img"><img src="' + esc(p.image) + '" alt="" decoding="async" referrerpolicy="no-referrer" onerror="this.onerror=null;this.parentNode.classList.add(\'noimg\');this.remove()"></div>' +
        "<div>" +
          '<div class="hero-badges">' + badges.join("") + "</div>" +
          '<div class="hero-title-row"><h2 id="sheetTitle">' + esc(p.name) + "</h2>" +
            '<div class="hero-acts">' +
              '<button class="sheet-share" type="button" id="sheetShare" aria-label="상품 공유하기" title="공유">' +
                '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="M8.6 10.6l6.8-4.2M8.6 13.4l6.8 4.2"/></svg>' +
              "</button>" +
              '<button class="sheet-fav' + ((window.RKFav && window.RKFav.has(mall, p.id)) ? " on" : "") + '" type="button" id="sheetFav"' +
                ' aria-pressed="' + !!(window.RKFav && window.RKFav.has(mall, p.id)) + '" aria-label="찜하기">' +
                '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21s-7.5-4.6-9.5-9A5.4 5.4 0 0 1 12 6.5 5.4 5.4 0 0 1 21.5 12c-2 4.4-9.5 9-9.5 9Z"/></svg>' +
              "</button>" +
            "</div></div>" +
          (p.metricText
            ? '<p class="price">' + esc(p.metricText) + (p.metricLabel ? '<span class="was">' + esc(p.metricLabel) + "</span>" : "") + "</p>"
            : (p.price
              ? '<p class="price">' + num(p.price) + "<span>원</span>" +
                (p.basePrice && p.discountRate ? '<span class="was">' + num(p.basePrice) + "원</span>" : "") + "</p>"
              : '<p class="price-none">' + noPriceText(p) + "</p>")) +
          (p.originalPrice
            ? '<p class="fx-line">현지 가격 ' + esc(p.originalPrice)
              + (p.fxRateText ? " · " + esc(p.fxRateText) : "")
              + (p.fxAsOf ? " (" + esc(p.fxAsOf) + " 기준)" : "")
              + " · " + esc(p.fxNote || "관세·배송비 별도") + "</p>"
            : "") +
          chickenLineHTML(p) +
          '<p class="cat">' + esc(p.categoryText) + (p.brand ? " · " + esc(p.brand) : "") + "</p>" +
        "</div>" +
      "</div>" +
      '<button class="cmp-add" type="button" id="cmpAdd"><span aria-hidden="true">⚖️</span><span id="cmpAddText">비교함에 담기</span></button>' +
      summaryBlock + growthPriceHTML(p) + stats + relatedSectionHTML(mall, p) +
      targetHTML(mall, p) + unitPriceHTML(p) + chartSec + voteSectionHTML(mall, p) +
      crossSectionHTML(mall, p) +
      // 자동 생성 설명·사용법은 검증된 제조사 지침이 아니므로 표시하지 않습니다.
      '<div class="sec"><h3><span class="ico">💡</span>구매 전 확인</h3>' +
      '<p class="note">수집된 상품명·분류·가격을 참고하시고, 용도·사용법·주의사항은 공식 상품 페이지와 제품 표시를 확인하세요.</p></div>' +
      mineHTML +
      officialReview +
      '<div class="sec"><h3><span class="ico">📦</span>상품 정보</h3><table class="spec"><tbody>' + specRows + "</tbody></table>" + officialBlock + storeNote + "</div>" +
      '<div class="sec" style="padding-bottom:8px"><p class="note">가격·순위·후기 수는 수집 시점(' +
        esc((currentData() && currentData().meta.updatedLabel) || "") + ") 기준입니다. 구매 전 공식몰에서 다시 확인하세요.</p></div>" +
      (otherFirstsHTML(mall) ? '<div class="sec other-firsts-sheet"><h3><span class="ico">🏆</span>다른 몰 1등 보기</h3><div class="other-firsts">' + otherFirstsHTML(mall) + "</div></div>" : "");
  }

  function bindSheet(mall, p) {
    var shareBtn = el.sheetBody.querySelector("#sheetShare");
    if (shareBtn) shareBtn.addEventListener("click", function () { shareProduct(mall, p); });
    var cmpBtn = el.sheetBody.querySelector("#cmpAdd");
    if (cmpBtn) cmpBtn.addEventListener("click", function () {
      cmpAdd(mall, p, sheetCtx && sheetCtx.it, sheetCtx && sheetCtx.tabLabel);
    });
    var favBtn = el.sheetBody.querySelector("#sheetFav");
    if (favBtn) favBtn.addEventListener("click", function () {
      if (!window.RKFav || !window.RKFav.toggle) return;
      window.RKFav.toggle(mall, p.id, { name: p.name, price: p.price, image: p.image, rank: sheetCtx && sheetCtx.it ? sheetCtx.it.rank : null }).then(function (on) {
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
    bindTargetSec(mall, p);
    bindVote(mall, p);
    bindGrowth(mall, p);
  }

  /* ── 유튜브 후기 검색어 ─────────────────── */
  var YT_NO_PREFIX = { naver: 1, kakao: 1, musinsa: 1, yes24: 1, aladin: 1 };
  var YT_FILLER = { "특가": 1, "단독": 1, "초특가": 1, "핫딜": 1, "역대급": 1, "증정": 1,
    "증정품": 1, "사은품": 1, "무료배송": 1, "무료": 1, "세일": 1, "할인": 1, "최대": 1,
    "한정": 1, "기획": 1, "리뉴얼": 1, "행사": 1, "쿠폰": 1, "카드": 1, "적립": 1, "1+1": 1, "2+1": 1, "3+1": 1 };

  /* 상품명에서 프로모션 태그·모델명을 가볍게 걷어내고 검색어를 만듭니다. */
  function ytQueryFor(p, mall) {
    var meta = mallMeta(mall);
    var cat = meta ? meta.cat : "";
    var name = String((p && p.name) || (p && p.id) || "")
      .replace(/\[[^\]]*\]|\([^)]*\)|【[^】]*】|\{[^}]*\}/g, " ");
    /* 색상·옵션 나열이 붙는 “ - ” 뒤쪽은 보통 상품명이 아니므로 버립니다. */
    var cut = name.split(/\s+[-–—]\s+/);
    if (cut.length > 1 && cut[0].replace(/\s+/g, "").length >= 4) name = cut[0];
    var words = [];
    name.split(/\s+/).forEach(function (w) {
      w.split(/[_\/]/).forEach(function (raw) {
        var t = raw.replace(/^[,·~!?*"'’“”\-–—:\/]+|[,·~!?*"'’“”:]+$/g, "");
        if (!t) return;
        if (YT_FILLER[t]) return;                            // 특가·단독·증정·1+1 등
        if (t.indexOf(":") !== -1) return;                  // 색상·옵션 나열
        if (/^\d+\s*[+×x]\s*\d+$/i.test(t)) return;         // 1+1
        if (/\d(?:[.,]\d+)?\s*(?:g|kg|mg|ml|l|cm|mm|m|매|개|입|롤|팩|병|정|구|겹|인치)$/i.test(t)) { words.push(t); return; } // 300ml·1.5kg 같은 규격
        if (/^[A-Za-z0-9][A-Za-z0-9.\-]{4,}$/.test(t) && (t.match(/\d/g) || []).length >= 2) return; // 모델명
        words.push(t);
      });
    });
    var base = words.join(" ")
      .replace(/(\d)\s+(g|kg|mg|ml|cm|mm|m|l)(?=\s|$)/gi, "$1$2")   // 35 g → 35g
      .replace(/\s+/g, " ")
      .replace(/^[\s\-–—·,\/]+|[\s\-–—·,\/]+$/g, "")
      .replace(/["'’“”]/g, "")
      .trim();
    if (base.length > 45) base = base.slice(0, 45).replace(/\s+\S*$/, "").trim();
    var label = meta ? meta.label : "";
    var prefix = (!YT_NO_PREFIX[mall] && label && base.indexOf(label) !== 0) ? label : "";
    var suffix = cat === "book" ? "리뷰" : cat === "auto" ? "후기 시승기" : "후기";
    return [prefix, base || label, suffix].filter(Boolean).join(" ").replace(/\s+/g, " ").trim();
  }

  function ytSearchUrl(p, mall) {
    return "https://www.youtube.com/results?search_query=" + encodeURIComponent(ytQueryFor(p, mall));
  }

  /* 오프라인 매장이 있는 몰 — 상세 시트에 ‘오프라인 재고 확인’ 버튼을 노출합니다.
     전용 매장 재고 조회 페이지가 있는 몰은 그 주소를, 없는 몰은 상품 페이지(매장 재고·픽업 안내)를 엽니다. */
  var STORE_MALLS = {
    daiso: 1, oliveyoung: 1, emart: 1, nobrand: 1, costco: 1,
    uniqlo: 1, topten: 1, nike: 1, muji: 1, hanssem: 1, aladin: 1, yes24: 1, samsung: 1
  };
  var STORE_CHECK_URL = {
    daiso: "https://www.daisomall.co.kr/ms/msg/SCR_MSG_0015"   /* 다이소몰 ‘매장 상품 찾기’ */
  };
  function storeCheckUrl(mall, p) {
    if (!p || p.type === "vehicle" || !STORE_MALLS[mall]) return "";
    return STORE_CHECK_URL[mall] || p.productUrl || "";
  }

  function openSheet(mall, id, opts) {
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
    sheetCtx = { mall: mall, id: id, tabKey: tabKey, tabLabel: tab.label, it: it };
    if (el.sheet.hidden) lastFocus = document.activeElement;
    el.sheetBody.innerHTML = sheetHTML(p, it, mall, tab.label, tabKey) +
      (mall === "coupang" ? '<p class="coupang-disclosure">이 포스팅은 쿠팡 파트너스 활동의 일환으로, 이에 따른 일정액의 수수료를 제공받습니다.</p>' : "");
    el.sheetBody.scrollTop = 0;
    el.ctaLink.href = p.productUrl;
    el.ctaReview.href = p.reviewUrl;
    if (p.productUrl) {
      el.ctaSize.href = p.productUrl;
      el.ctaSize.hidden = false;
      el.ctaSize.textContent = p.type === "vehicle" ? "📐 제원·크기 확인 ↗" : "📐 제품 크기 확인 ↗";
    } else {
      el.ctaSize.hidden = true;
      el.ctaSize.removeAttribute("href");
    }
    var storeUrl = storeCheckUrl(mall, p);
    if (storeUrl) {
      el.ctaStock.href = storeUrl;
      el.ctaStock.hidden = false;
    } else {
      el.ctaStock.hidden = true;
      el.ctaStock.removeAttribute("href");
    }
    if (el.sheetCta) el.sheetCta.classList.toggle("no-stock", !storeUrl);
    var ytQ = ytQueryFor(p, mall);
    el.ctaYt.href = ytSearchUrl(p, mall);
    el.ctaYt.setAttribute("aria-label", "유튜브에서 " + ytQ + " 검색");
    el.ctaYt.title = "유튜브에서 ‘" + ytQ + "’ 검색";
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
    if (!opts || opts.hash !== false) pushHash({ m: mall, t: tabKey, p: id });
    bindSheet(mall, p);
    pushRecent(mall, p, it, tab.label);
    syncCmpAddBtn();
    renderCmpTray();
    renderPriceHistory(mall, p);
    renderCross(mall, p);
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
    renderCmpTray();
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
  /* 자료가 비어 있는 섹션(쿠폰·급상승)은 모드 버튼과 패널을 함께 숨긴다.
     build_static.py가 데이터가 없을 때 이미 hidden으로 내보내고, 런타임에 자료가 비면
     여기서 같은 상태로 맞춰 안내 문구만 뜨는 빈 화면을 만들지 않는다. */
  function modeBtn(mode) {
    return document.querySelector('.mode-btn[data-mode="' + mode + '"]');
  }

  function modeOff(mode) {
    var b = modeBtn(mode);
    if (!b || b.hidden) return true;
    return document.body.getAttribute("data-" + mode + "-off") === "1";
  }

  function hideMode(mode) {
    var b = modeBtn(mode);
    if (b) { b.hidden = true; b.setAttribute("aria-hidden", "true"); b.tabIndex = -1; }
    var panel = mode === "coupon" ? document.getElementById("couponPanel")
      : (mode === "event" ? document.getElementById("eventPanel") : el.feedPanel);
    if (panel) { panel.hidden = true; panel.setAttribute("data-off", "1"); }
    document.body.setAttribute("data-" + mode + "-off", "1");
  }

  function syncModeBtns() {
    document.querySelectorAll(".mode-btn").forEach(function (b) {
      var on = b.getAttribute("data-mode") === state.mode;
      b.classList.toggle("is-on", on);
      b.setAttribute("aria-selected", on ? "true" : "false");
    });
  }

  function setMode(mode, opts) {
    opts = opts || {};
    /* 자료가 없는 섹션으로는 들어가지 않는다 — 숨긴 상태를 유지하고 인기 랭킹으로 돌린다. */
    if ((mode === "rising" || mode === "coupon" || mode === "event") && modeOff(mode)) {
      hideMode(mode);
      mode = "rank";
    }
    if (mode === "coupon") {
      /* events.js 내부 모드가 남아 있을 수 있으므로(딥링크 진입 포함) 항상 정리한다 — 이벤트 모드가 아니면 no-op */
      if (window.RKEvents) window.RKEvents.hide({ hash: false, silent: true });
      state.mode = "coupon";
      el.feedPanel.hidden = true;
      el.wishPanel.hidden = true;
      document.body.classList.remove("mode-rising", "mode-wish", "mode-event");
      document.body.classList.add("mode-coupon");
      syncModeBtns();
      if (window.RKCoupon) window.RKCoupon.show(opts);
      return;
    }
    if (mode === "event") {
      if (window.RKCoupon) window.RKCoupon.hide({ hash: false, silent: true });
      state.mode = "event";
      el.feedPanel.hidden = true;
      el.wishPanel.hidden = true;
      document.body.classList.remove("mode-rising", "mode-wish", "mode-coupon");
      document.body.classList.add("mode-event");
      syncModeBtns();
      if (window.RKEvents) window.RKEvents.show(opts);
      return;
    }
    if (window.RKCoupon) window.RKCoupon.hide({ hash: false, silent: true });
    if (window.RKEvents) window.RKEvents.hide({ hash: false, silent: true });
    state.mode = mode;
    document.body.classList.remove("mode-coupon", "mode-rising", "mode-wish", "mode-event");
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
      renderActivity();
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
    state.loadingRising = fetch("/rankingking/data/rising.json?v=" + Date.now(), { cache: "no-store" })
      .then(function (r) { if (!r.ok) throw new Error("HTTP " + r.status); return r.json(); })
      .then(function (d) {
        /* 급상승 '이유' 한 줄(tools/build_growth.py). 없거나 못 읽으면 이유 없이 그대로 보여 준다. */
        return fetch("/rankingking/data/rising-why.json", { cache: "no-cache" })
          .then(function (r) { return r.ok ? r.json() : null; })
          .catch(function () { return null; })
          .then(function (w) {
            var why = (w && w.why && w.date === d.date) ? w.why : {};
            (d.items || []).forEach(function (c) { var k = c.m + ":" + c.i; if (why[k] && why[k].length) c.why = why[k][0]; });
            state.rising = d; delete state.loadingRising; return d;
          });
      })
      .catch(function (e) { delete state.loadingRising; throw e; });
    return state.loadingRising;
  }

  /* 어제 대비 가격 내림·신규 진입 (build_site_data.py가 매일 만든다) */
  function loadTrends() {
    if (state.trends) return Promise.resolve(state.trends);
    if (state.loadingTrends) return state.loadingTrends;
    state.loadingTrends = fetch("/rankingking/data/trends.json", { cache: "no-cache" })
      .then(function (r) { if (!r.ok) throw new Error("HTTP " + r.status); return r.json(); })
      .then(function (d) {
        state.trends = d;
        state.newIds = d.newIds || {};
        state.newCounts = null;
        delete state.loadingTrends;
        return d;
      })
      .catch(function (e) { delete state.loadingTrends; throw e; });
    return state.loadingTrends;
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
      p: compactP(c), mall: c.m, tabKey: c.t || "", tab: c.tl || mallLabel(c.m), note: note || ""
    };
  }

  function renderFeed() {
    el.feedTabs.querySelectorAll(".feed-tab").forEach(function (b) {
      var on = b.getAttribute("data-ft") === state.feedTab;
      b.classList.toggle("is-on", on);
      b.setAttribute("aria-selected", on ? "true" : "false");
    });
    if (state.feedTab === "talk") { renderTalk(); return; }
    if (state.feedTab === "deal") { renderDeals(); return; }
    if (state.feedTab === "priceDown") { renderPriceDown(); return; }
    if (state.feedTab === "newIn") { renderNewIn(); return; }
    el.feedMore.hidden = true;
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
        el.feedNote.textContent = "같은 몰·같은 랭킹의 어제 순위와 비교했어요. 몰마다 가장 많이 오른 상품부터 번갈아 보여 드려요.";
        (d.items || []).forEach(function (c) {
          if (state.feedCat !== "all" && mallCat(c.m) !== state.feedCat) return;
          list.push(compactX(c, c.ml + " · " + c.tl + " " + (c.prev || (c.rk + c.d)) + "위→" + c.rk + "위" + (c.why ? " · " + c.why : "")));
        });
      }
      /* 이번 주 비교 자료가 아예 없으면(빈 섹션) 트렌드 모드 자체를 숨기고 인기 랭킹으로 돌린다. */
      if (!list.length && !(d.items || []).length && !(d.highlights || []).length) {
        el.feedList.innerHTML = "";
        hideMode("rising");
        if (state.mode === "rising") setMode("rank", { hash: false });
        return;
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
    el.feedMore.hidden = true;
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

  /* ── 📉 어제 대비 가격 내림 ────────────────── */
  function renderPriceDown() {
    el.feedTitle.textContent = "어제 대비 가격 내림";
    el.feedSub.textContent = "전 몰에서 어제보다 판매가가 내려간 상품을 내림폭 순으로 모았어요.";
    el.feedDate.textContent = "";
    el.feedEmpty.hidden = true;
    el.feedMore.hidden = true;
    el.feedNote.textContent = "";
    el.feedList.innerHTML = '<div class="loading"><span class="spinner"></span> 불러오는 중…</div>';
    loadTrends().then(function (d) {
      if (state.mode !== "rising" || state.feedTab !== "priceDown") return;
      var list = [];
      (d.priceDown || []).forEach(function (c) {
        if (state.feedCat !== "all" && mallCat(c.m) !== state.feedCat) return;
        var x = compactX(c, c.ml + " · 어제 " + num(c.prevPrice) + "원 → 오늘 " + num(c.p) + "원 (" +
          (c.pct > 0 ? "+" : "") + Number(c.pct).toFixed(1) + "%)");
        x.it.delta = null;
        x.badges = [["yday-down", "어제 " + num(c.prevPrice - c.p) + "원↓"]];
        list.push(x);
      });
      el.feedDate.textContent = d.date ? d.date + " 기준" : "";
      el.feedNote.textContent = "각 몰이 공개한 판매가를 매일 한 번 기록해 어제 값과 비교했습니다. 0.5% 미만·동전 단위 변동은 빼고, 쿠폰·회원가·배송비는 반영하지 않습니다.";
      if (!list.length) {
        el.feedList.innerHTML = "";
        el.feedEmpty.hidden = false;
        el.feedEmptyTitle.textContent = "오늘은 내려간 상품이 없어요";
        el.feedEmptySub.textContent = "어제와 가격이 같거나, 비교할 어제 기록이 아직 없는 상태입니다. 내일 갱신분부터 다시 쌓입니다.";        return;
      }
      renderFeedList(list);
    }).catch(function () {
      if (state.mode !== "rising" || state.feedTab !== "priceDown") return;
      el.feedList.innerHTML = "";
      el.feedEmpty.hidden = false;
      el.feedEmptyTitle.textContent = "가격 변동 자료를 불러오지 못했어요";
      el.feedEmptySub.textContent = "잠시 후 다시 시도해 주세요.";
    });
  }

  /* ── 🆕 어제 랭킹에 없던 상품 ──────────────── */
  function renderNewIn() {
    el.feedTitle.textContent = "신규 진입";
    el.feedSub.textContent = "어제 랭킹에는 없던 상품을 모았어요.";
    el.feedDate.textContent = "";
    el.feedEmpty.hidden = true;
    el.feedMore.hidden = true;
    el.feedNote.textContent = "";
    el.feedList.innerHTML = '<div class="loading"><span class="spinner"></span> 불러오는 중…</div>';
    loadTrends().then(function (d) {
      if (state.mode !== "rising" || state.feedTab !== "newIn") return;
      var list = [];
      (d.newItems || []).forEach(function (c) {
        if (state.feedCat !== "all" && mallCat(c.m) !== state.feedCat) return;
        var x = compactX(c, c.ml + " · " + c.tl + " " + c.rk + "위");
        list.push(x);
      });
      el.feedDate.textContent = d.date ? d.date + " 기준" : "";
      el.feedNote.textContent = "어제와 오늘 모두 정상 수집된 랭킹에서만 비교합니다. 몰이 새로 추가되거나 수집이 빠진 날에는 표시하지 않습니다.";
      if (!list.length) {
        el.feedList.innerHTML = "";
        el.feedEmpty.hidden = false;
        if (d.newBaseline === false) {
          el.feedEmptyTitle.textContent = "어제 랭킹 기준선이 없어요";
          el.feedEmptySub.textContent = "어제 순위표와 비교할 수 있는 날부터 신규 진입 상품이 표시됩니다.";
        } else {
          el.feedEmptyTitle.textContent = "오늘 새로 진입한 상품이 없어요";
          el.feedEmptySub.textContent = "어제와 같은 상품 구성입니다. 상품이 바뀌면 다음 갱신에서 알려드릴게요.";
        }
        return;
      }
      renderFeedList(list);
    }).catch(function () {
      if (state.mode !== "rising" || state.feedTab !== "newIn") return;
      el.feedList.innerHTML = "";
      el.feedEmpty.hidden = false;
      el.feedEmptyTitle.textContent = "신규 진입 자료를 불러오지 못했어요";
      el.feedEmptySub.textContent = "잠시 후 다시 시도해 주세요.";
    });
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

  function findItem(mall, id) {
    var d = state.data[mall];
    if (!d) return null;
    var found = null;
    Object.keys(d.tabs).some(function (k) {
      var it = (d.tabs[k].items || []).filter(function (z) { return z.id === id; })[0];
      if (it) { found = { it: it, tabKey: k, tab: d.tabs[k].label }; return true; }
      return false;
    });
    return found;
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
        var ctx = findItem(mk, pid);
        var snap = p ? { name: p.name, price: p.price, image: p.image, rank: ctx ? ctx.it.rank : null } : {};
        if (window.RKFav && window.RKFav.toggle) window.RKFav.toggle(mk, pid, snap).then(function (on) {
          fav.classList.toggle("on", !!on);
          fav.setAttribute("aria-pressed", on ? "true" : "false");
        });
      });
      var buy = c.querySelector(".card-buy");
      if (buy) buy.addEventListener("click", function (e) { e.stopPropagation(); });
    });
  }

  /* ── 🔥 전 몰 할인율 TOP ────────────────── */
  function dealItem(x) {
    return {
      it: { id: x.i, rank: 0, delta: null, badges: [] },
      p: {
        id: x.i, name: x.n, price: x.p, image: x.im, brand: x.br || "",
        rating: x.r || 0, reviews: x.rv || 0, discountRate: x.d || 0, basePrice: null,
        metricText: x.mx || "", metricLabel: x.ml || "", type: x.k || "",
        category: { large: "", middle: "", small: "" }, categoryText: x.cm || "",
        summary: "", use: "", tips: [], flags: x.f || [], productUrl: "", reviewUrl: "",
        specs: [], stats: {}, extra: {}
      },
      mall: x.m,
      tab: "",
      showMall: true
    };
  }

  function renderDeals() {
    el.feedTitle.textContent = "할인율 TOP";
    el.feedSub.textContent = "수집된 상품 중 실제 할인율이 높은 상품을 모았어요.";
    el.feedDate.textContent = "";
    el.feedEmpty.hidden = true;
    el.feedMore.hidden = true;
    el.feedNote.textContent = "각 몰이 표시한 할인율 기준입니다. 할인율을 표시하지 않는 몰(다이소·이마트·유니클로·삼성·노브랜드·기아·현대)은 빠집니다. 할인율이 높다고 반드시 가성비가 좋은 것은 아니니 판매가와 후기를 함께 확인하세요.";
    el.feedList.innerHTML = '<div class="loading"><span class="spinner"></span> 불러오는 중…</div>';
    loadSearchIndex().then(function (idx) {
      if (state.mode !== "rising" || state.feedTab !== "deal") return;
      var list = [];
      (idx.items || []).forEach(function (x) {
        if ((x.d || 0) <= 0) return;
        if (state.feedCat !== "all" && mallCat(x.m) !== state.feedCat) return;
        list.push(dealItem(x));
      });
      list.sort(function (a, b) {
        return (b.p.discountRate - a.p.discountRate) || ((a.p.price || 0) - (b.p.price || 0));
      });
      list.forEach(function (x, i) { x.it.rank = i + 1; });
      state.dealList = list;
      state.dealShown = 0;
      el.feedList.innerHTML = "";
      if (!list.length) {
        el.feedEmpty.hidden = false;
        el.feedEmptyTitle.textContent = "할인 중인 상품이 없어요";
        el.feedEmptySub.textContent = "분류를 바꾸거나 다른 탭을 확인해 보세요.";
        return;
      }
      el.feedNote.textContent = "할인율이 있는 상품 " + num(list.length) + "개를 할인율 높은순으로 정렬했습니다. " +
        el.feedNote.textContent;
      renderDealChunk();
    }).catch(function () {
      el.feedList.innerHTML = "";
      el.feedEmpty.hidden = false;
      el.feedEmptyTitle.textContent = "할인 정보를 불러오지 못했어요";
      el.feedEmptySub.textContent = "잠시 후 다시 시도해 주세요.";
    });
  }

  function renderDealChunk() {
    var list = state.dealList || [];
    var start = state.dealShown;
    var end = Math.min(start + 60, list.length);
    var html = "";
    for (var i = start; i < end; i++) html += cardHTML(list[i], i);
    el.feedList.insertAdjacentHTML("beforeend", html);
    state.dealShown = end;
    bindCardNodes(el.feedList);
    el.feedMore.hidden = end >= list.length;
    el.feedMoreBtn.textContent = "더 보기 (" + num(Math.max(0, list.length - end)) + ")";
  }

  /* ── 찜 목록 정리: 정렬 · 몰 필터 · 합계 · 구매 완료 · 여러 개 선택 ──────────
     서버(user_favorites) 구조는 그대로 두고 화면에서만 정리한다.
     구매 완료 표시는 이 기기에만 저장된다(rk.favBought). */
  var LS_WISH_BOUGHT = "rk.favBought";   // { "mall:id": 구매 완료로 표시한 시각 }
  var LS_WISH_SORT = "rk.wishSort";
  var WISH_SORTS = [["added", "찜한 순"], ["drop", "찜할 때보다 많이 내린 순"], ["price", "낮은 가격순"], ["rank", "현재 순위순"]];
  var wishView = { sort: "added", mall: "", picking: false, picked: {}, all: [] };
  try {
    var savedSort = localStorage.getItem(LS_WISH_SORT);
    if (WISH_SORTS.some(function (s) { return s[0] === savedSort; })) wishView.sort = savedSort;
  } catch (e) {}

  function wishBoughtAll() {
    try { return JSON.parse(localStorage.getItem(LS_WISH_BOUGHT) || "{}") || {}; } catch (e) { return {}; }
  }
  function wishBoughtSave(o) {
    try { localStorage.setItem(LS_WISH_BOUGHT, JSON.stringify(o || {})); } catch (e) {}
  }
  function wishKey(m, i) { return m + ":" + i; }

  function wishToolsEl() {
    var t = document.getElementById("wishTools");
    if (!t && el.wishList && el.wishList.parentNode) {
      t = document.createElement("div");
      t.id = "wishTools";
      t.className = "wish-tools";
      t.hidden = true;
      el.wishList.parentNode.insertBefore(t, el.wishList);
      /* 선택 중에는 카드를 누르면 상세 대신 선택한다(캡처 단계에서 가로챈다) */
      el.wishList.addEventListener("click", wishPickClick, true);
    }
    return t;
  }

  function hideWishTools() {
    wishView.picking = false;
    wishView.picked = {};
    if (el.wishList) el.wishList.classList.remove("picking");
    var t = document.getElementById("wishTools");
    if (t) { t.hidden = true; t.innerHTML = ""; }
  }

  function wishPickClick(e) {
    if (!wishView.picking || state.mode !== "wish" || state.actTab === "recent") return;
    var c = e.target && e.target.closest ? e.target.closest(".card") : null;
    if (!c) return;
    e.preventDefault();
    e.stopPropagation();
    var k = wishKey(c.getAttribute("data-mall"), c.getAttribute("data-id"));
    if (wishView.picked[k]) delete wishView.picked[k]; else wishView.picked[k] = 1;
    c.classList.toggle("picked", !!wishView.picked[k]);
    c.setAttribute("aria-selected", wishView.picked[k] ? "true" : "false");
    renderWishBar();
  }

  /* 구매 완료는 항상 맨 아래. 같은 값이면 최근에 찜한 것이 먼저 */
  function wishArrange(list) {
    var s = wishView.sort;
    var big = Number.MAX_SAFE_INTEGER;
    return list
      .filter(function (x) { return !wishView.mall || x.mall === wishView.mall; })
      .sort(function (a, b) {
        if (a.w.bought !== b.w.bought) return a.w.bought ? 1 : -1;
        var d = 0;
        if (s === "drop") d = a.w.pct - b.w.pct;
        else if (s === "price") d = (a.p.price || big) - (b.p.price || big);
        else if (s === "rank") d = (a.it.rank || big) - (b.it.rank || big);
        return d || (b.w.ts - a.w.ts);
      });
  }

  function renderWishTools(list) {
    var t = wishToolsEl();
    if (!t) return;
    wishView.all = list;
    if (!list.length) { hideWishTools(); return; }
    var malls = {};
    list.forEach(function (x) { malls[x.mall] = (malls[x.mall] || 0) + 1; });
    if (wishView.mall && !malls[wishView.mall]) wishView.mall = "";
    Object.keys(wishView.picked).forEach(function (k) {
      if (!list.some(function (x) { return wishKey(x.mall, x.p.id) === k; })) delete wishView.picked[k];
    });
    var open = list.filter(function (x) { return !x.w.bought; });
    var total = open.reduce(function (s, x) { return s + (x.p.price || 0); }, 0);
    var bought = list.length - open.length;
    var opt = function (v, label, cur) {
      return '<option value="' + esc(v) + '"' + (v === cur ? " selected" : "") + ">" + esc(label) + "</option>";
    };
    var mallKeys = Object.keys(malls).sort(function (a, b) { return (malls[b] - malls[a]) || mallLabel(a).localeCompare(mallLabel(b), "ko"); });
    t.innerHTML =
      '<p class="wt-sum"><b>찜 ' + num(list.length) + "개</b> · " + num(mallKeys.length) + "개 몰" +
        (total ? " · 살 것 합계 " + won(total) : "") +
        (bought ? " · 구매 완료 " + num(bought) + "개" : "") + "</p>" +
      '<div class="wt-row">' +
        '<label class="wt-sel"><span class="sr-only">정렬</span><select id="wtSort">' +
          WISH_SORTS.map(function (s) { return opt(s[0], s[1], wishView.sort); }).join("") + "</select></label>" +
        (mallKeys.length > 1
          ? '<label class="wt-sel"><span class="sr-only">쇼핑몰</span><select id="wtMall">' + opt("", "전체 몰", wishView.mall) +
              mallKeys.map(function (k) { return opt(k, mallLabel(k) + " " + malls[k], wishView.mall); }).join("") + "</select></label>"
          : "") +
        '<button class="btn ghost sm" type="button" id="wtPick" aria-pressed="' + wishView.picking + '">' +
          (wishView.picking ? "선택 끝내기" : "선택") + "</button>" +
      "</div>" +
      '<div class="wt-bar" id="wtBar" hidden></div>';
    t.hidden = false;
    var so = t.querySelector("#wtSort");
    if (so) so.addEventListener("change", function () {
      wishView.sort = so.value;
      try { localStorage.setItem(LS_WISH_SORT, so.value); } catch (e) {}
      renderWishList(wishArrange(wishView.all));
    });
    var mo = t.querySelector("#wtMall");
    if (mo) mo.addEventListener("change", function () {
      wishView.mall = mo.value;
      renderWishList(wishArrange(wishView.all));
    });
    t.querySelector("#wtPick").addEventListener("click", function () {
      wishView.picking = !wishView.picking;
      wishView.picked = {};
      renderWishTools(wishView.all);
      renderWishList(wishArrange(wishView.all));
    });
    renderWishBar();
  }

  function renderWishBar() {
    var bar = document.getElementById("wtBar");
    if (!bar) return;
    if (!wishView.picking) { bar.hidden = true; bar.innerHTML = ""; return; }
    var keys = Object.keys(wishView.picked);
    var boughtMap = wishBoughtAll();
    var allBought = keys.length > 0 && keys.every(function (k) { return !!boughtMap[k]; });
    var off = keys.length ? "" : " disabled";
    bar.innerHTML =
      '<span class="wt-n" aria-live="polite">' + (keys.length ? num(keys.length) + "개 선택" : "정리할 상품을 눌러 고르세요") + "</span>" +
      '<button class="btn ghost sm" type="button" id="wtBought"' + off + ">" + (allBought ? "구매 완료 해제" : "구매 완료로 표시") + "</button>" +
      '<button class="btn ghost sm wt-del" type="button" id="wtDel"' + off + ">찜 해제</button>";
    bar.hidden = false;
    bar.querySelector("#wtBought").addEventListener("click", function () {
      if (!keys.length) return;
      var map = wishBoughtAll();
      keys.forEach(function (k) { if (allBought) delete map[k]; else map[k] = Date.now(); });
      wishBoughtSave(map);
      wishView.all.forEach(function (x) { x.w.bought = !!map[wishKey(x.mall, x.p.id)]; });
      wishView.picking = false;
      wishView.picked = {};
      renderWishTools(wishView.all);
      renderWishList(wishArrange(wishView.all));
    });
    bar.querySelector("#wtDel").addEventListener("click", function () {
      if (!keys.length || !window.RKFav || !window.RKFav.toggle) return;
      if (!window.confirm("선택한 " + keys.length + "개 상품의 찜을 해제할까요?")) return;
      var map = wishBoughtAll();
      wishView.picking = false;
      wishView.picked = {};
      /* 계정 찜은 한 건씩 지운다(동시에 보내면 순서가 꼬일 수 있다) */
      keys.reduce(function (chain, k) {
        var at = k.indexOf(":");
        var m = k.slice(0, at), i = k.slice(at + 1);
        return chain.then(function () {
          if (!window.RKFav.has(m, i)) return null;
          delete map[k];
          return window.RKFav.toggle(m, i, {}).catch(function () {});
        });
      }, Promise.resolve()).then(function () {
        wishBoughtSave(map);
        renderWish();
      });
    });
  }

  function renderWish() {
    var favs = (window.RKFav && window.RKFav.list()) || [];
    updateWishCount(favs.length);
    el.recentEmpty.hidden = true;
    el.recentActions.hidden = true;
    el.actTitle.textContent = "내 활동";
    el.wishSub.textContent = "찜한 상품의 현재 순위·가격과 어제 대비 변화를 추적합니다.";
    syncActTabs();
    var signed = !!(window.RKFav && window.RKFav.signedIn());
    el.wishNote.innerHTML = (signed
      ? "계정에 저장된 찜입니다. 다른 기기에서 로그인해도 이어집니다."
      : "로그인하지 않아 이 기기에만 저장된 찜입니다. <button type=\"button\" class=\"link-btn\" id=\"wishLoginBtn\">로그인</button>하면 다른 기기에서도 볼 수 있어요.");
    var wl = document.getElementById("wishLoginBtn");
    if (wl) wl.addEventListener("click", function () {
      if (window.RKAuth) window.RKAuth.open("login");
    });
    el.wishList.innerHTML = "";
    if (el.wishChanged) { el.wishChanged.hidden = true; el.wishChanged.innerHTML = ""; }
    renderWishKeywords();
    if (!favs.length) {
      hideWishTools();
      el.wishEmpty.hidden = false;
      return;
    }
    el.wishEmpty.hidden = true;
    var boughtMap = wishBoughtAll();
    var malls = {};
    favs.forEach(function (f) { malls[f.m] = 1; });
    var preps = Object.keys(malls).map(function (k) { return loadMall(k).catch(function () {}); })
      .concat(Object.keys(malls).map(function (k) { return loadPriceHistory(k).catch(function () {}); }));
    Promise.all(preps)
      .then(function () {
        var list = [];
        var changed = [];
        favs.forEach(function (f) {
          var d = state.data[f.m];
          var p = d && d.products[f.i];
          var ctx = findItem(f.m, f.i);
          var it = ctx ? ctx.it : null;
          var meta = (window.RKFav && window.RKFav.meta) ? window.RKFav.meta(f.m, f.i) : null;
          var wishPrice = (meta && (meta.savedPrice || meta.price)) || f.price || 0;
          var wishRank = (meta && meta.rank) || null;
          var bits = [];
          if (wishPrice && p && p.price) {
            var pdiff = p.price - wishPrice;
            var ppct = wishPrice ? (pdiff / wishPrice) * 100 : 0;
            bits.push("찜 시점 " + num(wishPrice) + "원 → 지금 " + num(p.price) + "원" +
              (pdiff === 0 ? " (변동 없음)" : " (" + (pdiff < 0 ? "▼" : "▲") + Math.abs(ppct).toFixed(1) + "%)"));
            if (pdiff < 0) {
              changed.push({ m: f.m, i: f.i, name: (p && p.name) || f.name, kind: "drop",
                             diff: pdiff, pct: ppct });
            }
          }
          if (wishRank && it && it.rank) bits.push("찜할 때 " + num(wishRank) + "위 → 지금 " + num(it.rank) + "위");
          /* 정렬·합계·구매 완료에 쓰는 값 */
          var w = {
            ts: typeof f.ts === "number" ? f.ts : (Date.parse(f.ts || "") || 0),
            pct: (wishPrice && p && p.price) ? ((p.price - wishPrice) / wishPrice) * 100 : 0,
            bought: !!boughtMap[wishKey(f.m, f.i)]
          };

          var ybadges = [];
          /* 📉 찜한 뒤 가격이 내렸으면 응답 카드와 '오늘 바뀐 상품'에 하락 표시 */
          if (wishPrice > 0 && p && p.price > 0 && p.price < wishPrice) {
            ybadges.push(["yday-down", "📉 가격 하락 (-" + num(wishPrice - p.price) + "원)"]);
          }
          var prev = histPrevPrice(state.priceHist[f.m], f.i);
          if (prev && p && p.price && prev.price !== p.price) {
            var yd = p.price - prev.price;
            ybadges.push([yd < 0 ? "yday-down" : "yday-up", "어제 " + (yd < 0 ? "▼" : "▲") + num(Math.abs(yd))]);
            changed.push({ m: f.m, i: f.i, name: (p && p.name) || f.name, kind: "price", diff: yd,
                           pct: prev.price ? (yd / prev.price) * 100 : 0 });
          }
          if (it && typeof it.delta === "number" && it.delta !== 0) {
            ybadges.push([it.delta > 0 ? "yday-up" : "yday-down", "전일 " + (it.delta > 0 ? "▲" : "▼") + num(Math.abs(it.delta)) + "위"]);
            changed.push({ m: f.m, i: f.i, name: (p && p.name) || f.name, kind: "rank", diff: it.delta, pct: 0 });
          }

          var note = "";
          if (!it) note = "현재 랭킹 밖 · 마지막 확인 가격";
          note = bits.length ? bits.join(" · ") : note;
          var cnt = window.RKCoupon && window.RKCoupon.matchCount ? window.RKCoupon.matchCount(f.m) : 0;
          if (cnt) note = (note ? note + " · " : "") + "관련 쿠폰 " + cnt + "건";
          if (!p) p = { id: f.i, name: f.name || "상품 정보 없음", price: f.price || 0, priceText: num(f.price || 0),
            image: f.image || "", brand: "", rating: 0, reviews: 0, discountRate: 0, basePrice: null,
            flags: [], category: { large: "", middle: "", small: "" }, categoryText: mallLabel(f.m),
            summary: "", use: "", tips: [], specs: [], stats: {}, extra: {}, productUrl: "", reviewUrl: "" };
          list.push({ it: it || { rank: 0, delta: null, badges: [] }, p: p, mall: f.m, tab: it ? "" : "",
                      tabKey: ctx ? ctx.tabKey : "", note: note, badges: ybadges, w: w });
        });
        if (state.mode !== "wish" || state.actTab === "recent") return;
        renderWishChanged(changed);
        renderWishTools(list);
        renderWishList(wishArrange(list));
      });
  }

  function histPrevPrice(hist, pid) {
    if (!hist) return null;
    var days = hist.days || [];
    var arr = (hist.series || {})[pid] || [];
    var today = new Date(Date.now() + 9 * 3600 * 1000).toISOString().slice(0, 10);
    var i = days.length - 1;
    if (i >= 0 && days[i] === today) i--;
    while (i >= 0) {
      var v = arr[i];
      if (typeof v === "number" && v > 0) return { price: v, day: days[i] };
      i--;
    }
    return null;
  }

  /* 찜 목록 맨 위 '오늘 바뀐 상품' */
  function renderWishChanged(changed) {
    if (!el.wishChanged) return;
    if (!changed.length) {
      el.wishChanged.innerHTML = '<div class="wc-head"><b>오늘 바뀐 상품 0</b><span>어제·전일과 달라진 찜 상품이 없어요</span></div>';
      el.wishChanged.hidden = false;
      return;
    }
    var html = '<div class="wc-head"><b>오늘 바뀐 상품 ' + changed.length + '</b><span>어제 기록·전일 순위와 달라진 찜 상품</span></div><ul class="wc-list">';
    changed.slice(0, 6).forEach(function (c) {
      var move = c.kind === "drop"
        ? "📉 찜할 때보다 " + num(Math.abs(c.diff)) + "원 내림 (" + Math.abs(c.pct).toFixed(1) + "%)"
        : c.kind === "price"
        ? "어제 " + (c.diff < 0 ? "▼" : "▲") + num(Math.abs(c.diff)) + "원 (" + c.pct.toFixed(1) + "%)"
        : "전일 대비 " + (c.diff > 0 ? "▲" : "▼") + num(Math.abs(c.diff)) + "위";
      html += '<li><button type="button" class="wc-item" data-wc="' + esc(c.m + ":" + c.i) + '">' +
        '<span class="wc-name">' + esc(c.name) + '</span>' +
        '<span class="wc-move ' + (c.diff < 0 ? "down" : "up") + '">' + move + '</span></button></li>';
    });
    html += "</ul>";
    el.wishChanged.innerHTML = html;
    el.wishChanged.hidden = false;
    el.wishChanged.querySelectorAll("[data-wc]").forEach(function (b) {
      b.addEventListener("click", function () {
        var bits = (b.getAttribute("data-wc") || "").split(":");
        var mk = bits[0], pid = bits.slice(1).join(":");
        loadMall(mk).then(function () { openSheet(mk, pid); }).catch(function () {});
      });
    });
  }

  function renderWishList(list) {
    el.wishList.innerHTML = "";
    el.wishList.classList.toggle("picking", !!wishView.picking);
    if (!list.length) {
      /* 찜은 있는데 몰 필터로 비었을 때는 '찜이 없어요' 대신 안내만 */
      if (wishView.all.length && wishView.mall) {
        el.wishList.innerHTML = '<li class="wish-filter-empty">이 몰에서 찜한 상품이 없어요.</li>';
        return;
      }
      el.wishEmpty.hidden = false;
      return;
    }
    el.wishEmpty.hidden = true;
    var html = "";
    list.forEach(function (x, i) {
      if (x.w && x.w.bought) x = Object.assign({}, x, { badges: [["bought", "구매 완료"]].concat(x.badges || []) });
      html += cardHTML(x, i);
    });
    el.wishList.innerHTML = html;
    var cards = el.wishList.querySelectorAll(".card");
    list.forEach(function (x, i) {
      var c = cards[i];
      if (!c || !x.w) return;
      c.classList.toggle("is-bought", !!x.w.bought);
      if (wishView.picking) {
        var on = !!wishView.picked[wishKey(x.mall, x.p.id)];
        c.classList.toggle("picked", on);
        c.setAttribute("aria-selected", on ? "true" : "false");
      }
    });
    bindCardNodes(el.wishList);
  }

  /* ── 내 활동: 탭 · 최근 본 상품 ──────────── */
  function syncActTabs() {
    if (!el.actTabs) return;
    el.actTabs.querySelectorAll(".feed-tab").forEach(function (b) {
      var on = b.getAttribute("data-at") === state.actTab;
      b.classList.toggle("is-on", on);
      b.setAttribute("aria-selected", on ? "true" : "false");
    });
  }

  function renderActivity() {
    if (!el.actTitle) return;
    el.actTitle.textContent = "내 활동";
    syncActTabs();
    if (state.actTab === "recent") { renderRecent(); return; }
    renderWish();
  }

  function renderRecent() {
    hideWishTools();
    var list = recentList();
    el.actTitle.textContent = "내 활동";
    el.wishSub.textContent = "최근 본 상품 " + list.length + "개 · 이 기기에만 저장됩니다.";
    el.wishNote.textContent = "상세를 열어 본 상품이 최신순으로 쌓입니다. 최대 " + RECENT_MAX + "개까지 보관하며 이 기기에만 저장됩니다.";
    el.wishEmpty.hidden = true;
    el.recentEmpty.hidden = !!list.length;
    el.recentActions.hidden = !list.length;
    if (el.wishKeywords) el.wishKeywords.hidden = true;
    el.wishList.innerHTML = "";
    if (!list.length) return;
    var malls = {};
    list.forEach(function (f) { malls[f.m] = 1; });
    Promise.all(Object.keys(malls).map(function (k) { return loadMall(k).catch(function () {}); }))
      .then(function () {
        var out = list.map(function (f) {
          var d = state.data[f.m];
          var p = d && d.products[f.i];
          var it = null;
          if (d) Object.keys(d.tabs).some(function (k) {
            it = (d.tabs[k].items || []).filter(function (z) { return z.id === f.i; })[0];
            return !!it;
          });
          if (!p) {
            p = { id: f.i, name: f.n || "상품 정보 없음", price: f.p || 0, image: f.im || "", brand: "",
              rating: f.r || 0, reviews: f.rv || 0, discountRate: f.d || 0, basePrice: null,
              metricText: f.mx || "", metricLabel: f.mxl || "", flags: [],
              category: { large: "", middle: "", small: "" }, categoryText: mallLabel(f.m),
              summary: "", use: "", tips: [], specs: [], stats: {}, extra: {}, productUrl: "", reviewUrl: "" };
          }
          var note = "최근 본 " + relTime(f.ts) + (it ? " · 지금 " + it.rank + "위" : " · 현재 랭킹 밖");
          return { it: it || { rank: 0, delta: null, badges: [] }, p: p, mall: f.m, tab: "", note: note, showMall: true };
        });
        renderRecentList(out);
      });
  }

  function renderRecentList(list) {
    el.wishList.innerHTML = "";
    if (!list.length) { el.recentEmpty.hidden = false; return; }
    el.recentEmpty.hidden = true;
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
      if (state.mode === "wish" && state.actTab === "wish") renderWish();
      refreshNotiBadge();
    },
    openProduct: function (mall, id) { loadMall(mall).then(function () { openSheet(mall, id); }); },
    mallLabel: mallLabel,
    mallCat: mallCat
  };

  /* ── 이벤트 ──────────────────────────── */
  el.malls.addEventListener("scroll", mallFade, { passive: true });
  if (el.tabs) el.tabs.addEventListener("scroll", mallFade, { passive: true });
  if (el.categoryChips) el.categoryChips.addEventListener("scroll", mallFade, { passive: true });
  if (el.categoryChips) el.categoryChips.addEventListener("click", function (e) {
    var b = e.target.closest(".chip.q");
    if (!b) return;
    toggleQuick(b.getAttribute("data-quick"));
  });
  if (el.actTabs) el.actTabs.addEventListener("click", function (e) {
    var b = e.target.closest(".feed-tab");
    if (!b) return;
    var at = b.getAttribute("data-at");
    if (at === state.actTab) return;
    state.actTab = at;
    renderActivity();
  });
  if (el.recentClear) el.recentClear.addEventListener("click", function () {
    writeJSON(LS_RECENT, []);
    renderRecent();
    appToast("최근 본 상품 기록을 지웠어요.");
  });
  if (el.recentToRank) el.recentToRank.addEventListener("click", function () { setMode("rank"); });
  if (el.feedMoreBtn) el.feedMoreBtn.addEventListener("click", function () { renderDealChunk(); });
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
  if (el.notiBtn) el.notiBtn.addEventListener("click", openNoti);
  if (el.notiClose) el.notiClose.addEventListener("click", closeNoti);
  if (el.notiDone) el.notiDone.addEventListener("click", closeNoti);
  if (el.notiBackdrop) el.notiBackdrop.addEventListener("click", closeNoti);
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

  /* ⚖️ 비교함 */
  if (el.cmpGo) el.cmpGo.addEventListener("click", openCmpSheet);
  if (el.cmpClearTray) el.cmpClearTray.addEventListener("click", function () {
    cmpWrite([]);
    renderCmpTray();
    syncCmpAddBtn();
    appToast("비교함을 비웠어요.");
  });
  if (el.cmpClear) el.cmpClear.addEventListener("click", function () {
    cmpWrite([]);
    closeCmpSheet();
    appToast("비교함을 비웠어요.");
  });
  if (el.cmpDone) el.cmpDone.addEventListener("click", function () { closeCmpSheet(); });
  if (el.cmpClose) el.cmpClose.addEventListener("click", function () { closeCmpSheet(); });
  if (el.cmpBackdrop) el.cmpBackdrop.addEventListener("click", function () { closeCmpSheet(); });
  if (el.cmpSheetBody) el.cmpSheetBody.addEventListener("click", function (e) {
    var rm = e.target.closest("[data-rm]");
    if (rm) {
      var bits = (rm.getAttribute("data-rm") || "").split(":");
      var list = cmpList().filter(function (c) { return keyOfPair(c.m, c.i) !== bits[0] + ":" + bits.slice(1).join(":"); });
      cmpWrite(list);
      if (list.length < 2) { closeCmpSheet(); appToast("비교할 상품이 1개 남아 비교를 닫았어요."); return; }
      el.cmpSheetCount.textContent = list.length + "/" + CMP_MAX;
      el.cmpSheetBody.innerHTML = cmpTableHTML(list);
      renderCmpTray();
      syncCmpAddBtn();
      return;
    }
    var open = e.target.closest("[data-open]");
    if (open) {
      var kv = (open.getAttribute("data-open") || "").split(":");
      var mk = kv[0], pid = kv.slice(1).join(":");
      closeCmpSheet();
      loadMall(mk).then(function () { openSheet(mk, pid); }).catch(function () {});
    }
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
    state.maxPrice = 0; state.extra = {}; state.view = "grid"; state.minRating = 0;
    state.searchSort = "rel";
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
    state.maxPrice = 0; state.extra = {}; state.minRating = 0;
    state.searchSort = "rel";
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
    if (!el.cmpSheet.hidden) { closeCmpSheet(); return; }
    if (!el.notiSheet.hidden) { closeNoti(); return; }
    if (!el.filterSheet.hidden) { closeFilter(); return; }
    closeSheet(false);
  });
  window.addEventListener("popstate", function () {
    var h = parseHash();
    if (h.view === "coupon" || h.view === "event") { closeSheet(true); return; }  /* 쿠폰·이벤트 모드 해시는 coupon.js·events.js가 처리 */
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
    if (h.p && state.data[h.m || state.mall]) openSheet(h.m || state.mall, h.p, { hash: false });
  });

  /* 상단바 접기: 임계값에 히스테리시스(내릴 때 140px, 올릴 때 70px)를 둬
     경계에서 손가락이 몇 px 오갈 때 깜빡이지 않게 한다. 접기는 CSS transform만
     바꾸므로 문서 높이·레이아웃이 변하지 않는다(높이를 줄이면 scrollHeight가 줄어
     스크롤이 되돌아가며 상단바가 떨린다). */
  var compactOn = false;
  function updateScrollUI() {
    var y = window.scrollY || window.pageYOffset || 0;
    el.toTop.classList.toggle("show", y > 900);
    document.body.classList.toggle("scrolled", y > 60);
    if (!appbarEl) return;
    if (!compactOn && y > 140) { compactOn = true; appbarEl.classList.add("is-compact"); }
    else if (compactOn && y < 70) { compactOn = false; appbarEl.classList.remove("is-compact"); }
  }
  var ticking = false;
  window.addEventListener("scroll", function () {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(function () {
      updateScrollUI();
      ticking = false;
    });
  }, { passive: true });
  updateScrollUI();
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
  renderCmpTray();
  /* 신규 배지는 trends.json을 받아야 붙으므로, 먼저 시도하고 결과가 오면 목록만 다시 그린다. */
  loadTrends().then(function () {
    if (!state.filtered || !state.filtered.length) return;
    if (state.mode !== "rank") return;
    el.cards.innerHTML = "";
    state.shown = 0;
    appendChunk();
  }).catch(function () {});
  loadIndex();
  /* features.js(RKWatch)가 app.js 뒤에 실행되므로 DOM 파싱이 끝난 뒤에 시작한다. */
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", function () { initNoti(); });
  } else {
    initNoti();
  }
})();
