/* 랭킹킹 — 다이소 매장용 체크리스트 (/rankingking/daiso-checklist/)
   data/daiso.json 의 실제 상품(품번·가격·카테고리·순위)만 사용합니다.
   담은 상품(picked)과 매장 체크(checked)는 이 기기 localStorage 에만 저장합니다. */
(function () {
  "use strict";

  var DATA_URL = "../data/daiso.json";
  var TAB_ORDER = ["daily", "weekly", "rising"];
  var TAB_LABEL = { daily: "일간", weekly: "주간", rising: "급상승" };
  var STORE_PICK = "rk_daiso_checklist_v1";
  var STORE_CHECK = "rk_daiso_checklist_checked_v1";

  var state = {
    mall: null, products: [], byId: {}, tab: "daily", cat: "", q: "",
    picked: [], checked: [], updatedLabel: "", loading: false, composing: false
  };

  var $ = function (id) { return document.getElementById(id); };
  var el = {
    updated: $("updatedLabel"), basis: $("basisText"), printUpdated: $("printUpdated"),
    statPicked: $("statPicked"), statTotal: $("statTotal"), statPickup: $("statPickup"),
    tabSeg: $("tabSeg"), search: $("pickSearch"), searchClear: $("pickClear"),
    catChips: $("catChips"), presetTop10: $("presetTop10"), clearPick: $("clearPick"), resetCheck: $("resetCheck"),
    loading: $("loading"), error: $("error"), retry: $("retryBtn"), layout: $("layout"),
    pickCount: $("pickCount"), listCount: $("listCount"), pickList: $("pickList"), pickEmpty: $("pickEmpty"),
    printBtn: $("printBtn"), sideCount: $("sideCount"), myCount: $("myCount"), printMeta: $("printMeta"),
    checkItems: $("checkItems"), checkEmpty: $("checkEmpty"), sumCount: $("sumCount"), sumPrice: $("sumPrice"),
    mbGo: $("mbGo"), mbPrint: $("mbPrint"), mbCount: $("mbCount"), toast: $("toast")
  };
  var toolsSec = el.tabSeg.closest("section");

  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (ch) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch];
    });
  }
  function num(n) { return (Number(n) || 0).toLocaleString("ko-KR"); }
  function won(n) { return num(n) + "원"; }

  var toastTimer = null;
  function toast(msg) {
    if (!el.toast) return;
    el.toast.textContent = msg;
    el.toast.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.toast.classList.remove("show"); }, 1900);
  }

  function readStore(key) {
    try {
      var v = JSON.parse(localStorage.getItem(key) || "[]");
      return Array.isArray(v) ? v.map(String) : [];
    } catch (e) { return []; }
  }
  function writeStore(key, val) {
    try { localStorage.setItem(key, JSON.stringify(val)); } catch (e) { /* 저장 불가 브라우저는 이번 화면에서만 유지 */ }
  }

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
    var products = [], byId = {};
    Object.keys(mall.products || {}).forEach(function (id) {
      var p = mall.products[id];
      var ranks = rankMap[p.id] || {};
      var bestTab = null;
      TAB_ORDER.forEach(function (tk) { if (ranks[tk] && (!bestTab || ranks[tk] < ranks[bestTab])) bestTab = tk; });
      var item = {
        id: String(p.id), code: String((p.extra && p.extra["품번"]) || p.id || id),
        name: p.name || "", brand: p.brand || "",
        price: Number(p.price) || 0, priceText: p.priceText || "",
        image: p.image || "", productUrl: p.productUrl || "",
        category: p.category || {}, categoryText: p.categoryText || "",
        rating: Number(p.rating) || 0, reviews: Number(p.reviews) || 0,
        pickup: String((p.extra && p.extra["픽업"]) || ""),
        ranks: ranks, bestTab: bestTab, bestRank: bestTab ? ranks[bestTab] : 9999,
        badges: badgeMap[p.id] || []
      };
      item.hay = [item.name, item.brand, item.code, item.categoryText].join(" ").toLowerCase();
      products.push(item);
      byId[item.id] = item;
    });
    return { products: products, byId: byId };
  }

  function productRankBadge(p) {
    var r = p.ranks[state.tab];
    if (r) return '<span class="rb ' + state.tab + '">' + TAB_LABEL[state.tab] + " " + r + "위</span>";
    if (p.bestTab) return '<span class="rb off" title="' + TAB_LABEL[state.tab] + ' 목록 밖">' + TAB_LABEL[p.bestTab] + " " + p.ranks[p.bestTab] + "위</span>";
    return "";
  }

  function pickerList() {
    var q = state.q.trim().toLowerCase();
    var tokens = q.split(/\s+/).filter(Boolean);
    var list = state.products.filter(function (p) {
      if (state.cat && p.category.large !== state.cat) return false;
      if (tokens.length && !tokens.every(function (t) { return p.hay.indexOf(t) !== -1; })) return false;
      return true;
    });
    list.sort(function (a, b) {
      var ra = a.ranks[state.tab] || Infinity, rb = b.ranks[state.tab] || Infinity;
      if (ra !== rb) return ra - rb;
      if (a.bestRank !== b.bestRank) return a.bestRank - b.bestRank;
      return a.name.localeCompare(b.name, "ko");
    });
    return list;
  }

  function renderTabs() {
    el.tabSeg.innerHTML = TAB_ORDER.map(function (tk) {
      var tab = (state.mall.tabs || {})[tk] || {};
      var on = state.tab === tk;
      return '<button type="button" role="tab" aria-selected="' + on + '" class="' + (on ? "is-on" : "") + '" data-tab="' + tk + '">' + esc(tab.label || TAB_LABEL[tk]) + "</button>";
    }).join("");
  }

  function renderCats() {
    var counts = {};
    state.products.forEach(function (p) { var k = p.category.large || "기타"; counts[k] = (counts[k] || 0) + 1; });
    var names = ((state.mall.meta && state.mall.meta.categories) || []).map(function (c) { return c[0]; });
    Object.keys(counts).forEach(function (n) { if (names.indexOf(n) === -1) names.push(n); });
    var chips = ['<button type="button" class="fchip' + (state.cat === "" ? " is-on" : "") + '" data-cat="" aria-pressed="' + (state.cat === "") + '">전체 <span class="n">' + state.products.length + "</span></button>"];
    names.forEach(function (n) {
      if (!counts[n]) return;
      var on = state.cat === n;
      chips.push('<button type="button" class="fchip' + (on ? " is-on" : "") + '" data-cat="' + esc(n) + '" aria-pressed="' + on + '">' + esc(n) + ' <span class="n">' + counts[n] + "</span></button>");
    });
    el.catChips.innerHTML = chips.join("");
  }

  function updateCounts(shown) {
    var picked = state.picked.length;
    el.pickCount.textContent = "담은 상품 " + picked + "개";
    el.sideCount.textContent = picked;
    el.mbCount.textContent = picked;
    el.listCount.textContent = shown + "개 상품" + (state.q.trim() ? " · 검색어 ‘" + state.q.trim() + "’" : "");
  }

  function renderPicker() {
    var list = pickerList();
    el.pickList.innerHTML = list.map(function (p) {
      var on = state.picked.indexOf(p.id) !== -1;
      var img = p.image
        ? '<img class="pick-thumb" src="' + esc(p.image) + '" alt="" width="46" height="46" loading="lazy" decoding="async" onerror="this.remove()">'
        : '<span class="pick-thumb" aria-hidden="true"></span>';
      var sub = "품번 " + p.code + " · " + (p.categoryText || "");
      var badges = [];
      if (p.badges.indexOf("NEW") !== -1) badges.push('<span class="rb new">NEW</span>');
      var rb = productRankBadge(p);
      if (rb) badges.push(rb);
      if (state.picked.indexOf(p.id) !== -1) badges.push('<span class="rb pick">담음</span>');
      return '<li class="pick-row' + (on ? " is-picked" : "") + '" data-id="' + esc(p.id) + '">' +
        '<label class="pick-label">' +
          '<input class="pick-cb" type="checkbox" data-id="' + esc(p.id) + '"' + (on ? " checked" : "") + ' aria-label="' + esc(p.name) + ' 담기">' +
          '<span class="pick-box" aria-hidden="true"></span>' + img +
          '<span class="pick-main"><span class="pick-name">' + esc(p.name) + '</span><span class="pick-sub" title="' + esc(sub) + '">' + esc(sub) + "</span></span>" +
          '<span class="pick-side"><b>' + esc(won(p.price)) + "</b>" + badges.join("") + "</span>" +
        "</label></li>";
    }).join("");
    var isEmpty = list.length === 0;
    el.pickEmpty.hidden = !isEmpty;
    el.pickList.hidden = isEmpty;
    el.searchClear.hidden = !state.q;
    updateCounts(list.length);
  }

  function syncPicker() {
    var cbs = el.pickList.querySelectorAll(".pick-cb");
    Array.prototype.forEach.call(cbs, function (cb) {
      var id = cb.getAttribute("data-id");
      var on = state.picked.indexOf(id) !== -1;
      cb.checked = on;
      var row = cb.closest(".pick-row");
      if (row) row.classList.toggle("is-picked", on);
      var side = row ? row.querySelector(".pick-side") : null;
      if (side) {
        var tag = side.querySelector(".rb.pick");
        if (on && !tag) {
          var s = document.createElement("span");
          s.className = "rb pick"; s.textContent = "담음";
          side.appendChild(s);
        } else if (!on && tag) {
          tag.remove();
        }
      }
    });
    el.searchClear.hidden = !state.q;
    updateCounts(el.pickList.querySelectorAll(".pick-row").length);
  }

  function renderChecklist() {
    var items = state.picked.map(function (id) { return state.byId[id]; }).filter(Boolean);
    var total = items.reduce(function (s, p) { return s + p.price; }, 0);
    var pickup = items.filter(function (p) { return p.pickup === "가능"; }).length;
    var n = items.length;

    el.myCount.textContent = n;
    el.sideCount.textContent = n;
    el.mbCount.textContent = n;
    el.sumCount.textContent = n;
    el.sumPrice.textContent = won(total);
    el.statPicked.textContent = n + "개";
    el.statTotal.textContent = won(total);
    el.statPickup.textContent = pickup + "개";
    el.printMeta.innerHTML = esc(state.updatedLabel) + " 기준 · 담은 상품 <b>" + n + "</b>개 · 표시가 합계 <b>" + esc(won(total)) + "</b>";
    el.checkEmpty.hidden = n > 0;
    el.checkItems.innerHTML = items.map(function (p) {
      var on = state.checked.indexOf(p.id) !== -1;
      return '<li class="cl-item' + (on ? " is-checked" : "") + '" data-id="' + esc(p.id) + '">' +
        '<button type="button" class="cl-tick' + (on ? " is-on" : "") + '" data-act="check" aria-pressed="' + on + '" aria-label="' + esc(p.name) + ' 매장에서 담음 표시"></button>' +
        '<div class="cl-item-main"><span class="cl-code">' + esc(p.code) + '</span><span class="cl-name">' + esc(p.name) + "</span></div>" +
        '<span class="cl-price">' + esc(won(p.price)) + "</span>" +
        '<button type="button" class="cl-remove" data-act="remove" aria-label="' + esc(p.name) + ' 체크리스트에서 빼기">✕</button></li>';
    }).join("");
    el.checkItems.hidden = n === 0;
  }

  function addPick(id) {
    if (state.picked.indexOf(id) === -1) state.picked.push(id);
  }
  function removePick(id) {
    state.picked = state.picked.filter(function (x) { return x !== id; });
    state.checked = state.checked.filter(function (x) { return x !== id; });
  }
  function saveAll() {
    writeStore(STORE_PICK, state.picked);
    writeStore(STORE_CHECK, state.checked);
  }

  function syncURL() { /* 체크리스트 상태는 URL에 싣지 않고 이 기기 저장소에만 둔다. */ }

  function fillMeta() {
    var meta = state.mall.meta || {};
    state.updatedLabel = meta.updatedLabel || "";
    el.updated.textContent = "갱신 " + state.updatedLabel;
    el.basis.textContent = state.updatedLabel;
    el.printUpdated.textContent = state.updatedLabel;
  }

  function load() {
    if (state.loading) return;
    state.loading = true;
    el.loading.hidden = false; el.error.hidden = true; el.layout.hidden = true;
    if (toolsSec) toolsSec.hidden = true;
    fetchJSON(DATA_URL).then(function (mall) {
      state.mall = mall;
      var prep = prepare(mall);
      state.products = prep.products;
      state.byId = prep.byId;
      state.picked = readStore(STORE_PICK).filter(function (id) { return !!state.byId[id]; });
      state.checked = readStore(STORE_CHECK).filter(function (id) { return state.picked.indexOf(id) !== -1; });
      saveAll();
      fillMeta();
      renderTabs();
      renderCats();
      renderPicker();
      renderChecklist();
      if (toolsSec) toolsSec.hidden = false;
      el.layout.hidden = false;
      el.loading.hidden = true;
      window.__rkDaisoChecklist = { state: state };
    }).catch(function (err) {
      el.loading.hidden = true;
      el.error.hidden = false;
      if (window.console) console.warn("[daiso-checklist] load failed", err);
    }).finally(function () { state.loading = false; });
  }

  function focusChecklistButton(id, act) {
    var rows = el.checkItems.querySelectorAll(".cl-item");
    for (var i = 0; i < rows.length; i++) {
      if (rows[i].getAttribute("data-id") === id) {
        var b = rows[i].querySelector('[data-act="' + act + '"]');
        if (b) b.focus();
        return;
      }
    }
  }

  var clearArmed = false, clearTimer = null;
  function disarmClear() {
    clearArmed = false;
    clearTimeout(clearTimer);
    el.clearPick.textContent = "담은 상품 비우기";
    el.clearPick.classList.remove("is-danger");
  }

  function doPrint() {
    if (!state.picked.length) {
      toast("담은 상품이 없어요. 먼저 상품을 담아 주세요.");
      return;
    }
    renderChecklist();
    window.print();
  }

  function bind() {
    el.tabSeg.addEventListener("click", function (e) {
      var b = e.target.closest("button[data-tab]");
      if (!b) return;
      state.tab = b.getAttribute("data-tab");
      renderTabs(); renderPicker();
    });
    el.catChips.addEventListener("click", function (e) {
      var b = e.target.closest("button[data-cat]");
      if (!b) return;
      state.cat = b.getAttribute("data-cat") || "";
      renderCats(); renderPicker();
    });
    el.search.addEventListener("compositionstart", function () { state.composing = true; });
    el.search.addEventListener("compositionend", function () {
      state.composing = false; state.q = el.search.value; renderPicker();
    });
    el.search.addEventListener("input", function () {
      if (state.composing) return;
      state.q = el.search.value;
      renderPicker();
    });
    el.searchClear.addEventListener("click", function () {
      el.search.value = ""; state.q = ""; renderPicker(); el.search.focus();
    });

    el.pickList.addEventListener("change", function (e) {
      var cb = e.target.closest(".pick-cb");
      if (!cb) return;
      var id = cb.getAttribute("data-id");
      if (cb.checked) addPick(id);
      else removePick(id);
      saveAll();
      syncPicker();
      renderChecklist();
    });

    el.checkItems.addEventListener("click", function (e) {
      var btn = e.target.closest("button[data-act]");
      if (!btn) return;
      var li = btn.closest(".cl-item");
      if (!li) return;
      var id = li.getAttribute("data-id");
      var act = btn.getAttribute("data-act");
      if (act === "check") {
        if (state.checked.indexOf(id) === -1) state.checked.push(id);
        else state.checked = state.checked.filter(function (x) { return x !== id; });
        saveAll();
        renderChecklist();
        focusChecklistButton(id, "check");
      } else if (act === "remove") {
        removePick(id);
        saveAll();
        syncPicker();
        renderChecklist();
        toast("체크리스트에서 뺐어요");
      }
    });

    el.presetTop10.addEventListener("click", function () {
      var items = (state.mall.tabs.daily && state.mall.tabs.daily.items) || [];
      var added = 0;
      items.slice(0, 10).forEach(function (it) {
        var id = String(it.id);
        if (state.byId[id] && state.picked.indexOf(id) === -1) { state.picked.push(id); added++; }
      });
      if (!added) { toast("오늘 일간 인기 10개가 이미 모두 담겨 있어요"); return; }
      saveAll();
      syncPicker();
      renderChecklist();
      toast("오늘 일간 인기 10개 중 " + added + "개를 담았어요");
      if (window.matchMedia("(max-width: 939px)").matches) {
        var panel = document.getElementById("printArea");
        if (panel) panel.scrollIntoView({ behavior: "smooth", block: "start" });
      }
    });

    el.clearPick.addEventListener("click", function () {
      if (!state.picked.length) { toast("담은 상품이 없어요"); return; }
      if (!clearArmed) {
        clearArmed = true;
        el.clearPick.textContent = "한 번 더 누르면 비워요";
        el.clearPick.classList.add("is-danger");
        clearTimer = setTimeout(disarmClear, 2600);
        return;
      }
      disarmClear();
      state.picked = []; state.checked = [];
      saveAll(); syncPicker(); renderChecklist();
      toast("담은 상품을 비웠어요");
    });

    el.resetCheck.addEventListener("click", function () {
      if (!state.checked.length) { toast("매장에서 체크한 상품이 없어요"); return; }
      state.checked = [];
      saveAll(); renderChecklist();
      toast("매장 체크를 초기화했어요");
    });

    el.printBtn.addEventListener("click", doPrint);
    el.mbPrint.addEventListener("click", doPrint);
    el.mbGo.addEventListener("click", function () {
      var panel = document.getElementById("printArea");
      if (panel) panel.scrollIntoView({ behavior: "smooth", block: "start" });
    });
    el.retry.addEventListener("click", load);
  }

  function init() {
    bind();
    load();
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
