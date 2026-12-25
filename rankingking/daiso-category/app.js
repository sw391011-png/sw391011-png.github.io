/* 랭킹킹 — 다이소 카테고리별 1등 (/rankingking/daiso-category/)
   data/daiso.json 의 products(category.large/middle/small)와 tabs(급상승·일간·주간)만 읽어
   11개 대분류와 중분류·소분류별 1위를 렌더링합니다. */
(function () {
  "use strict";

  var DATA_URL = "../data/daiso.json";
  var TAB_ORDER = ["daily", "weekly", "rising"];
  var TAB_LABEL = { daily: "일간", weekly: "주간", rising: "급상승" };

  var state = {
    mall: null, products: [], byLarge: {}, largeNames: [], tabs: {},
    tab: "daily", large: "", mid: "", small: "",
    loading: false
  };

  var $ = function (id) { return document.getElementById(id); };
  var el = {
    updated: $("updatedLabel"), basis: $("basisText"), ledeCount: $("ledeCount"),
    statLarge: $("statLarge"), statMid: $("statMid"), statSmall: $("statSmall"),
    tabSeg: $("tabSeg"), tabDesc: $("tabDesc"), catChips: $("catChips"),
    midRow: $("midRow"), midChips: $("midChips"), smallRow: $("smallRow"), smallChips: $("smallChips"),
    loading: $("loading"), error: $("error"), retry: $("retryBtn"),
    viewAll: $("viewAll"), viewOne: $("viewOne"),
    catTitle: $("catTitle"), catCount: $("catCount"), catWinner: $("catWinner"),
    subWinTitle: $("subWinTitle"), subWinCount: $("subWinCount"), subWinners: $("subWinners"),
    catListTitle: $("catListTitle"), catListCount: $("catListCount"), catList: $("catList")
  };
  var filterSec = el.tabSeg.closest("section");

  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (ch) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch];
    });
  }
  function num(n) { return (Number(n) || 0).toLocaleString("ko-KR"); }
  function won(n) { return (Number(n) || 0).toLocaleString("ko-KR") + "원"; }
  function uniq(arr) { return arr.filter(function (v, i) { return arr.indexOf(v) === i; }); }

  function fetchJSON(url) {
    return fetch(url, { cache: "no-cache" }).then(function (r) {
      if (!r.ok) throw new Error("HTTP " + r.status);
      return r.json();
    });
  }

  function prepare(mall) {
    var rankMap = {}, badgeMap = {};
    Object.keys(mall.tabs || {}).forEach(function (tk) {
      (mall.tabs[tk].items || []).forEach(function (it) {
        var id = String(it.id);
        if (!rankMap[id]) rankMap[id] = {};
        rankMap[id][tk] = Number(it.rank) || 0;
        if (it.badges && it.badges.length) badgeMap[id] = (badgeMap[id] || []).concat(it.badges);
      });
    });
    var products = [];
    Object.keys(mall.products || {}).forEach(function (id) {
      var p = mall.products[id];
      var cat = p.category || {};
      var ranks = rankMap[p.id] || {};
      var bestTab = null;
      TAB_ORDER.forEach(function (tk) {
        if (ranks[tk] && (!bestTab || ranks[tk] < ranks[bestTab])) bestTab = tk;
      });
      var item = {
        id: String(p.id), code: String((p.extra && p.extra["품번"]) || p.id || id),
        name: p.name || "", brand: p.brand || "", price: Number(p.price) || 0,
        image: p.image || "", productUrl: p.productUrl || "",
        category: { large: cat.large || "", middle: cat.middle || "", small: cat.small || "" },
        categoryText: p.categoryText || "",
        rating: Number(p.rating) || 0, reviews: Number(p.reviews) || 0,
        stats: p.stats || {}, summary: p.summary || "", pickup: String((p.extra && p.extra["픽업"]) || ""),
        ranks: ranks, bestTab: bestTab, bestRank: bestTab ? ranks[bestTab] : 9999,
        badges: badgeMap[p.id] || []
      };
      products.push(item);
    });
    var byLarge = {};
    products.forEach(function (p) {
      var k = p.category.large || "기타";
      (byLarge[k] = byLarge[k] || []).push(p);
    });
    var names = (mall.meta && mall.meta.categories ? mall.meta.categories.map(function (c) { return c[0]; }) : Object.keys(byLarge));
    names = names.filter(function (n) { return byLarge[n] && byLarge[n].length; });
    Object.keys(byLarge).forEach(function (n) { if (names.indexOf(n) === -1) names.push(n); });
    return { products: products, byLarge: byLarge, largeNames: names };
  }

  function rankSorted(list, tab) {
    return list.slice().sort(function (a, b) {
      var ra = a.ranks[tab] || Infinity, rb = b.ranks[tab] || Infinity;
      if (ra !== rb) return ra - rb;
      if (a.bestRank !== b.bestRank) return a.bestRank - b.bestRank;
      return a.name.localeCompare(b.name, "ko");
    });
  }

  function winnerOf(list, tab) {
    if (!list || !list.length) return null;
    var sorted = rankSorted(list, tab);
    var p = sorted[0];
    if (p.ranks[tab]) return { p: p, tab: tab, rank: p.ranks[tab], fallback: false };
    if (p.bestTab) return { p: p, tab: p.bestTab, rank: p.ranks[p.bestTab], fallback: true };
    return { p: p, tab: null, rank: 0, fallback: false };
  }

  function badgeHTML(win, fallbackTab) {
    if (!win || !win.tab) return '<span class="rb off">순위 정보 없음</span>';
    var html = '<span class="rb ' + win.tab + '">' + TAB_LABEL[win.tab] + " " + win.rank + "위</span>";
    if (win.fallback && fallbackTab) {
      html += ' <span class="rb off" title="' + TAB_LABEL[fallbackTab] + ' 상위 목록에 이 카테고리 상품이 없어 다른 탭 순위를 보여 줍니다">' + TAB_LABEL[fallbackTab] + " 목록 밖</span>";
    }
    return html;
  }

  function imageTag(src, cls, w, h) {
    if (!src) return '<span class="' + cls + '" aria-hidden="true"></span>';
    return '<span class="' + cls + '"><img src="' + esc(src) + '" alt="" width="' + w + '" height="' + h + '" loading="lazy" decoding="async" referrerpolicy="no-referrer" onerror="this.remove()"></span>';
  }

  function midEntries(large) {
    var map = {};
    (state.byLarge[large] || []).forEach(function (p) {
      var m = p.category.middle || "기타";
      (map[m] = map[m] || []).push(p);
    });
    return Object.keys(map).map(function (m) { return { name: m, products: map[m], count: map[m].length }; })
      .sort(function (a, b) { return b.count - a.count || a.name.localeCompare(b.name, "ko"); });
  }
  function smallEntries(large, mid) {
    var map = {};
    (state.byLarge[large] || []).forEach(function (p) {
      if (p.category.middle !== mid) return;
      var s = p.category.small || "기타";
      (map[s] = map[s] || []).push(p);
    });
    return Object.keys(map).map(function (s) { return { name: s, products: map[s], count: map[s].length }; })
      .sort(function (a, b) { return b.count - a.count || a.name.localeCompare(b.name, "ko"); });
  }
  function countSmalls(large) {
    var set = {};
    (state.byLarge[large] || []).forEach(function (p) { set[p.category.middle + "|" + p.category.small] = 1; });
    return Object.keys(set).length;
  }

  function renderControls() {
    el.tabSeg.innerHTML = TAB_ORDER.map(function (tk) {
      var tab = state.tabs[tk] || {};
      return '<button type="button" role="tab" aria-selected="' + (state.tab === tk) + '" class="' + (state.tab === tk ? "is-on" : "") + '" data-tab="' + tk + '">' + esc(tab.label || TAB_LABEL[tk]) + "</button>";
    }).join("");
    var curTab = state.tabs[state.tab] || {};
    el.tabDesc.textContent = (curTab.desc || "") + (curTab.basis ? " · " + curTab.basis : "");

    var chips = ['<button type="button" class="fchip' + (state.large === "" ? " is-on" : "") + '" data-large="" aria-pressed="' + (state.large === "") + '">전체 <span class="n">' + state.largeNames.length + "</span></button>"];
    state.largeNames.forEach(function (name) {
      var on = state.large === name;
      chips.push('<button type="button" class="fchip' + (on ? " is-on" : "") + '" data-large="' + esc(name) + '" aria-pressed="' + on + '">' + esc(name) + ' <span class="n">' + state.byLarge[name].length + "</span></button>");
    });
    el.catChips.innerHTML = chips.join("");

    if (!state.large) {
      el.midRow.hidden = true; el.smallRow.hidden = true;
      return;
    }
    var mids = midEntries(state.large);
    var midChips = ['<button type="button" class="fchip' + (state.mid === "" ? " is-on" : "") + '" data-mid="" aria-pressed="' + (state.mid === "") + '">전체 <span class="n">' + (state.byLarge[state.large] || []).length + "</span></button>"];
    mids.forEach(function (m) {
      var on = state.mid === m.name;
      midChips.push('<button type="button" class="fchip' + (on ? " is-on" : "") + '" data-mid="' + esc(m.name) + '" aria-pressed="' + on + '">' + esc(m.name) + ' <span class="n">' + m.count + "</span></button>");
    });
    el.midChips.innerHTML = midChips.join("");
    el.midRow.hidden = false;

    if (!state.mid) { el.smallRow.hidden = true; return; }
    var smalls = smallEntries(state.large, state.mid);
    var sChips = ['<button type="button" class="fchip' + (state.small === "" ? " is-on" : "") + '" data-small="" aria-pressed="' + (state.small === "") + '">전체 <span class="n">' + smalls.reduce(function (n, x) { return n + x.count; }, 0) + "</span></button>"];
    smalls.forEach(function (s) {
      var on = state.small === s.name;
      sChips.push('<button type="button" class="fchip' + (on ? " is-on" : "") + '" data-small="' + esc(s.name) + '" aria-pressed="' + on + '">' + esc(s.name) + ' <span class="n">' + s.count + "</span></button>");
    });
    el.smallChips.innerHTML = sChips.join("");
    el.smallRow.hidden = false;
  }

  function renderViewAll() {
    var html = ['<div class="pg-sec-head"><h2>11개 대분류 ' + esc(TAB_LABEL[state.tab]) + ' 1위 <small>' + esc(state.tabs[state.tab] ? state.tabs[state.tab].desc || "" : "") + '</small></h2><span class="pg-side">카테고리를 누르면 세부 순위</span></div><div class="cat-grid">'];
    state.largeNames.forEach(function (large) {
      var group = state.byLarge[large];
      var win = winnerOf(group, state.tab);
      var sorted = rankSorted(group, state.tab);
      var mids = midEntries(large);
      var p = win.p;
      var rest = sorted.slice(1, 5);
      html.push('<article class="cat-card" data-large="' + esc(large) + '">' +
        '<div class="cat-head"><div><h3>' + esc(large) + '</h3><p>' + group.length + "개 상품 · 중분류 " + mids.length + " · 소분류 " + countSmalls(large) + '개</p></div>' +
        '<button type="button" class="cat-more" data-large="' + esc(large) + '">자세히 보기 →</button></div>' +
        '<div class="cat-win">' + imageTag(p.image, "thumb", 76, 76) +
          '<div class="body"><div class="tags">' + badgeHTML(win, state.tab) + (p.badges.indexOf("NEW") !== -1 ? ' <span class="rb new">NEW</span>' : "") + "</div>" +
          '<h4><a href="' + esc(p.productUrl || "#") + '" target="_blank" rel="noreferrer noopener">' + esc(p.name) + "</a></h4>" +
          '<p class="price">' + esc(won(p.price)) + "<small>품번 " + esc(p.code) + "</small></p></div></div>");
      if (rest.length) {
        html.push('<ol class="cat-top">' + rest.map(function (x) {
          var r = x.ranks[state.tab];
          var note = r ? TAB_LABEL[state.tab] + " " + r + "위" : (x.bestTab ? TAB_LABEL[x.bestTab] + " " + x.ranks[x.bestTab] + "위" : "순위 없음");
          return '<li><span class="no" title="' + esc(note) + '">' + (r ? r + "위" : "–") + '</span><span class="nm"><a href="' + esc(x.productUrl || "#") + '" target="_blank" rel="noreferrer noopener">' + esc(x.name) + '</a></span><span class="pr">' + esc(won(x.price)) + "</span></li>";
        }).join("") + "</ol>");
      }
      html.push('<div class="cat-mids">' + mids.map(function (m) {
        return '<button type="button" class="mid-chip" data-large="' + esc(large) + '" data-mid="' + esc(m.name) + '">' + esc(m.name) + '<span class="c">' + m.count + "</span></button>";
      }).join("") + "</div></article>");
    });
    html.push("</div>");
    el.viewAll.innerHTML = html.join("");
    el.viewAll.hidden = false;
    el.viewOne.hidden = true;
  }

  function renderViewOne() {
    var large = state.large;
    var group = state.byLarge[large] || [];
    var filtered = group.filter(function (p) {
      if (state.mid && p.category.middle !== state.mid) return false;
      if (state.small && p.category.small !== state.small) return false;
      return true;
    });
    var mids = midEntries(large);
    el.catTitle.innerHTML = esc(large) + " <small>" + esc(TAB_LABEL[state.tab]) + " 기준</small>";
    el.catCount.textContent = group.length + "개 상품 · 중분류 " + mids.length + "개 · 소분류 " + countSmalls(large) + "개";

    var win = winnerOf(filtered, state.tab);
    if (win) {
      var p = win.p;
      var metaBits = [];
      if (p.rating > 0) metaBits.push("★ " + p.rating.toFixed(1));
      if (p.reviews > 0) metaBits.push("후기 " + num(p.reviews));
      if (p.stats && p.stats.purchases) metaBits.push("구매 " + num(p.stats.purchases));
      if (p.pickup === "가능") metaBits.push("픽업 가능");
      if (p.categoryText) metaBits.push(p.categoryText);
      var appUrl = "../#m=daiso&t=" + encodeURIComponent(state.tab) + "&p=" + encodeURIComponent(p.id);
      el.catWinner.innerHTML =
        '<a class="wc-thumb" href="' + esc(p.productUrl || "#") + '" target="_blank" rel="noreferrer noopener" aria-label="' + esc(p.name) + ' 다이소몰 상품 페이지">' +
          (p.image ? '<img src="' + esc(p.image) + '" alt="' + esc(p.name) + '" width="132" height="132" loading="lazy" decoding="async" referrerpolicy="no-referrer" onerror="this.remove()">' : "") + "</a>" +
        '<div class="wc-body"><div class="wc-tags">' + badgeHTML(win, state.tab) +
          (p.badges.indexOf("NEW") !== -1 ? ' <span class="rb new">NEW</span>' : "") +
          (p.pickup === "가능" ? ' <span class="rb pick">픽업 가능</span>' : "") + "</div>" +
        '<h3 class="wc-name"><a href="' + esc(p.productUrl || "#") + '" target="_blank" rel="noreferrer noopener">' + esc(p.name) + "</a></h3>" +
        '<p class="wc-price"><b>' + esc(won(p.price)) + "</b><span>" + esc(p.brand || "다이소") + " · 품번 " + esc(p.code) + "</span></p>" +
        (p.summary ? '<p class="wc-summary">' + esc(p.summary) + "</p>" : "") +
        '<div class="wc-meta">' + metaBits.map(function (b) { return "<span>" + esc(b) + "</span>"; }).join("") + "</div>" +
        '<div class="wc-links"><a class="primary" href="' + esc(p.productUrl || "#") + '" target="_blank" rel="noreferrer noopener">다이소몰에서 보기 ↗</a>' +
        '<a href="../daiso-code/?q=' + encodeURIComponent(p.code) + '">품번으로 검색</a>' +
        '<a href="' + appUrl + '">랭킹킹 앱에서 보기</a></div></div>';
    } else {
      el.catWinner.innerHTML = '<div class="pg-empty" style="width:100%"><b>이 조건에 맞는 상품이 없어요</b><p>위의 중분류·소분류 선택을 바꿔 보세요.</p></div>';
    }

    // 중분류별 / 소분류별 1위 카드
    var entries, kind;
    if (state.mid) {
      entries = smallEntries(large, state.mid).map(function (e) { return { name: e.name, products: e.products, count: e.count, kind: "small" }; });
      kind = "small";
      el.subWinTitle.innerHTML = "소분류별 1위 <small>" + esc(state.mid) + "</small>";
    } else {
      entries = mids.map(function (e) { return { name: e.name, products: e.products, count: e.count, kind: "mid" }; });
      kind = "mid";
      el.subWinTitle.innerHTML = "중분류별 1위 <small>" + esc(large) + "</small>";
    }
    el.subWinCount.textContent = entries.length + "개";
    el.subWinners.innerHTML = entries.map(function (e) {
      var w = winnerOf(e.products, state.tab);
      if (!w) return "";
      var on = kind === "small" ? state.small === e.name : false;
      var im = w.p.image ? '<img src="' + esc(w.p.image) + '" alt="' + esc(w.p.name) + '" width="40" height="40" loading="lazy" decoding="async" referrerpolicy="no-referrer" onerror="this.remove()">' : "";
      return '<button type="button" class="sw-card' + (on ? " is-on" : "") + '" data-kind="' + kind + '" data-name="' + esc(e.name) + '" aria-pressed="' + on + '">' +
        '<span class="sw-title">' + esc(e.name) + "<i>" + e.count + "개</i></span>" +
        '<span class="sw-prod">' + im + "<b>" + esc(w.p.name) + "</b></span>" +
        '<span class="sw-meta">' + badgeHTML(w, state.tab) + " " + esc(won(w.p.price)) + "</span></button>";
    }).join("");

    var sorted = rankSorted(filtered, state.tab);
    el.catListTitle.innerHTML = "이 카테고리 전체 상품";
    el.catListCount.textContent = sorted.length + "개 · " + TAB_LABEL[state.tab] + " 순위 기준";
    el.catList.innerHTML = sorted.map(function (x) {
      var r = x.ranks[state.tab];
      var badge;
      if (r) badge = '<span class="rb ' + state.tab + '">' + TAB_LABEL[state.tab] + " " + r + "위</span>";
      else if (x.bestTab) badge = '<span class="rb off" title="' + TAB_LABEL[state.tab] + ' 순위 목록 밖">' + TAB_LABEL[x.bestTab] + " " + x.ranks[x.bestTab] + "위</span>";
      else badge = '<span class="rb off">순위 없음</span>';
      var sub = ["품번 " + x.code, x.category.small || x.category.middle];
      if (x.rating > 0) sub.push("★ " + x.rating.toFixed(1));
      if (x.reviews > 0) sub.push("후기 " + num(x.reviews));
      if (x.pickup === "가능") sub.push("픽업 가능");
      return '<li class="cl-row">' +
        '<span class="cl-rank' + (r && r <= 3 ? " is-top" : "") + (r ? "" : " is-off") + '">' + (r || "—") + "</span>" +
        imageTag(x.image, "cl-thumb", 48, 48) +
        '<div class="cl-main"><a class="cl-name" href="' + esc(x.productUrl || "#") + '" target="_blank" rel="noreferrer noopener">' + esc(x.name) + "</a>" +
        '<p class="cl-sub">' + esc(sub.join(" · ")) + "</p></div>" +
        '<div class="cl-side"><b>' + esc(won(x.price)) + "</b>" + badge + "</div></li>";
    }).join("");

    el.viewAll.hidden = true;
    el.viewOne.hidden = false;
  }

  function render() {
    if (!state.mall) return;
    renderControls();
    if (state.large) renderViewOne();
    else renderViewAll();
  }

  function syncURL() {
    try {
      var q = new URLSearchParams();
      if (state.tab !== "daily") q.set("tab", state.tab);
      if (state.large) q.set("large", state.large);
      if (state.mid) q.set("mid", state.mid);
      if (state.small) q.set("small", state.small);
      var s = q.toString();
      history.replaceState(null, "", location.pathname + (s ? "?" + s : ""));
    } catch (e) { /* noop */ }
  }

  function selectLarge(large, mid, opts) {
    state.large = large || "";
    state.mid = state.large ? (mid || "") : "";
    state.small = "";
    if (state.large && state.mid) {
      var ok = midEntries(state.large).some(function (m) { return m.name === state.mid; });
      if (!ok) state.mid = "";
    }
    render();
    syncURL();
    if (opts && opts.scroll) {
      var target = document.querySelector(".filter-card");
      if (target) target.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }

  function fillMeta() {
    var mall = state.mall;
    var meta = mall.meta || {};
    var mids = {}, smalls = {};
    state.products.forEach(function (p) {
      mids[p.category.large + "|" + p.category.middle] = 1;
      smalls[p.category.large + "|" + p.category.middle + "|" + p.category.small] = 1;
    });
    el.updated.textContent = "갱신 " + (meta.updatedLabel || "");
    el.basis.textContent = meta.updatedLabel || "";
    el.ledeCount.textContent = state.products.length + "개";
    el.statLarge.textContent = state.largeNames.length + "개";
    el.statMid.textContent = Object.keys(mids).length + "개";
    el.statSmall.textContent = Object.keys(smalls).length + "개";
  }

  function load() {
    if (state.loading) return;
    state.loading = true;
    el.loading.hidden = false;
    el.error.hidden = true;
    el.viewAll.hidden = true;
    el.viewOne.hidden = true;
    filterSec.hidden = true;
    fetchJSON(DATA_URL).then(function (mall) {
      state.mall = mall;
      state.tabs = mall.tabs || {};
      var prep = prepare(mall);
      state.products = prep.products;
      state.byLarge = prep.byLarge;
      state.largeNames = prep.largeNames;
      if (state.large && state.largeNames.indexOf(state.large) === -1) { state.large = ""; state.mid = ""; state.small = ""; }
      if (state.mid) {
        var mids = midEntries(state.large).map(function (m) { return m.name; });
        if (mids.indexOf(state.mid) === -1) { state.mid = ""; state.small = ""; }
      }
      if (state.small) {
        var smalls = state.mid ? smallEntries(state.large, state.mid).map(function (s) { return s.name; }) : [];
        if (smalls.indexOf(state.small) === -1) state.small = "";
      }
      fillMeta();
      filterSec.hidden = false;
      render();
      el.loading.hidden = true;
      window.__rkDaisoCategory = { state: state };
    }).catch(function (err) {
      el.loading.hidden = true;
      el.error.hidden = false;
      if (window.console) console.warn("[daiso-category] load failed", err);
    }).finally(function () { state.loading = false; });
  }

  function bind() {
    el.tabSeg.addEventListener("click", function (e) {
      var b = e.target.closest("button[data-tab]");
      if (!b) return;
      state.tab = b.getAttribute("data-tab");
      render(); syncURL();
    });
    el.catChips.addEventListener("click", function (e) {
      var b = e.target.closest("button[data-large]");
      if (!b) return;
      selectLarge(b.getAttribute("data-large"));
    });
    el.midChips.addEventListener("click", function (e) {
      var b = e.target.closest("button[data-mid]");
      if (!b) return;
      state.mid = b.getAttribute("data-mid") || "";
      state.small = "";
      render(); syncURL();
    });
    el.smallChips.addEventListener("click", function (e) {
      var b = e.target.closest("button[data-small]");
      if (!b) return;
      state.small = b.getAttribute("data-small") || "";
      render(); syncURL();
    });
    el.viewAll.addEventListener("click", function (e) {
      var midBtn = e.target.closest(".mid-chip");
      if (midBtn) {
        selectLarge(midBtn.getAttribute("data-large"), midBtn.getAttribute("data-mid"), { scroll: true });
        return;
      }
      var more = e.target.closest(".cat-more");
      if (more) selectLarge(more.getAttribute("data-large"), "", { scroll: true });
    });
    el.subWinners.addEventListener("click", function (e) {
      var card = e.target.closest(".sw-card");
      if (!card) return;
      var kind = card.getAttribute("data-kind");
      var name = card.getAttribute("data-name") || "";
      if (kind === "mid") {
        state.mid = name; state.small = "";
      } else if (kind === "small") {
        state.small = state.small === name ? "" : name;
      }
      render(); syncURL();
    });
    el.retry.addEventListener("click", load);
  }

  function init() {
    bind();
    try {
      var q = new URLSearchParams(location.search);
      var t = q.get("tab");
      if (t && TAB_ORDER.indexOf(t) !== -1) state.tab = t;
      state.large = q.get("large") || "";
      state.mid = q.get("mid") || "";
      state.small = q.get("small") || "";
    } catch (e) { /* noop */ }
    load();
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
