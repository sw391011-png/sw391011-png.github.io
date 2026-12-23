/* 랭킹킹 — 다이소 품번 검색 (/rankingking/daiso-code/)
   data/daiso.json 의 실제 products(extra.품번)와 tabs(급상승·일간·주간)만 읽어
   품번·상품명 검색 결과를 즉시 렌더링합니다. */
(function () {
  "use strict";

  var DATA_URL = "../data/daiso.json";
  var TAB_ORDER = ["daily", "weekly", "rising"];
  var TAB_CLASS = { daily: "daily", weekly: "weekly", rising: "rising" };
  var DEFAULT_LIMIT = 12;
  var HOT_LIMIT = 10;

  var state = { mall: null, products: [], byId: {}, loading: false, q: "", composing: false };

  var $ = function (id) { return document.getElementById(id); };
  var el = {
    updated: $("updatedLabel"), basis: $("basisText"), ledeCount: $("ledeCount"),
    statCodes: $("statCodes"), statCats: $("statCats"), statPickup: $("statPickup"),
    form: $("searchForm"), input: $("codeSearch"), clear: $("clearBtn"),
    hot: $("hotChips"), hotRow: document.querySelector(".hot-row"), resCount: $("resCount"), resHint: $("resHint"), resultInfo: $("resultInfo"),
    loading: $("loading"), error: $("error"), retry: $("retryBtn"), results: $("results"), empty: $("empty"),
    toast: $("toast")
  };

  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (ch) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch];
    });
  }
  function escRe(s) { return String(s).replace(/[.*+?^${}()|[\]\\]/g, "\\$&"); }
  function won(n) { return (Number(n) || 0).toLocaleString("ko-KR") + "원"; }
  function num(n) { return (Number(n) || 0).toLocaleString("ko-KR"); }

  var toastTimer = null;
  function toast(msg) {
    if (!el.toast) return;
    el.toast.textContent = msg;
    el.toast.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.toast.classList.remove("show"); }, 1800);
  }

  function fetchJSON(url) {
    return fetch(url, { cache: "no-cache" }).then(function (r) {
      if (!r.ok) throw new Error("HTTP " + r.status);
      return r.json();
    });
  }

  function prepare(mall) {
    var products = [];
    var byId = {};
    var rankMap = {}; // id -> { daily, weekly, rising }
    var badgeMap = {}; // id -> ["NEW"]
    var tabKeys = Object.keys(mall.tabs || {});
    tabKeys.forEach(function (tk) {
      var tab = mall.tabs[tk];
      (tab.items || []).forEach(function (it) {
        var id = String(it.id);
        if (!rankMap[id]) rankMap[id] = {};
        rankMap[id][tk] = Number(it.rank) || 0;
        if (it.badges && it.badges.length) {
          badgeMap[id] = (badgeMap[id] || []).concat(it.badges);
        }
      });
    });
    Object.keys(mall.products || {}).forEach(function (id) {
      var p = mall.products[id];
      var code = String((p.extra && p.extra["품번"]) || p.id || id);
      var ranks = rankMap[p.id] || {};
      var best = Infinity;
      TAB_ORDER.forEach(function (tk) { if (ranks[tk]) best = Math.min(best, ranks[tk]); });
      var item = {
        id: String(p.id), code: code, name: p.name || "", brand: p.brand || "",
        price: Number(p.price) || 0, image: p.image || "", productUrl: p.productUrl || "",
        category: p.category || {}, categoryText: p.categoryText || "",
        rating: Number(p.rating) || 0, reviews: Number(p.reviews) || 0,
        stats: p.stats || {}, pickup: String((p.extra && p.extra["픽업"]) || ""),
        summary: p.summary || "", flags: p.flags || [],
        ranks: ranks, badges: badgeMap[p.id] || [], bestRank: best === Infinity ? 9999 : best
      };
      item.nameLower = item.name.toLowerCase();
      item.hayLower = [item.name, item.brand, item.categoryText, item.code, item.summary].join(" ").toLowerCase();
      products.push(item);
      byId[item.id] = item;
    });
    return { products: products, byId: byId };
  }

  function tabBadges(p) {
    var out = [];
    if (p.badges.indexOf("NEW") !== -1) out.push('<span class="rb new">NEW</span>');
    TAB_ORDER.forEach(function (tk) {
      var r = p.ranks[tk];
      if (!r) return;
      var label = tk === "daily" ? "일간" : tk === "weekly" ? "주간" : "급상승";
      out.push('<span class="rb ' + TAB_CLASS[tk] + '">' + label + " " + r + "위</span>");
    });
    if (p.pickup === "가능") out.push('<span class="rb pick">픽업 가능</span>');
    else out.push('<span class="rb off">픽업 정보 없음</span>');
    return out.join("");
  }

  function highlight(text, tokens) {
    var list = (tokens || []).filter(function (t) { return t && t.length >= 1; })
      .sort(function (a, b) { return b.length - a.length; });
    if (!list.length) return esc(text);
    var re;
    try { re = new RegExp("(" + list.map(escRe).join("|") + ")", "gi"); } catch (e) { return esc(text); }
    var out = "", last = 0, m;
    while ((m = re.exec(text)) !== null) {
      if (m.index === re.lastIndex) re.lastIndex++;
      out += esc(text.slice(last, m.index)) + "<mark>" + esc(m[0]) + "</mark>";
      last = m.index + m[0].length;
    }
    return out + esc(text.slice(last));
  }

  function cardHTML(p, tokens, exact) {
    var nameHtml = highlight(p.name, tokens);
    var codeHtml = esc(p.code);
    if (tokens && tokens.length === 1 && /^[0-9]+$/.test(tokens[0]) && p.code.indexOf(tokens[0]) !== -1) {
      codeHtml = esc(p.code).replace(tokens[0], "<mark>" + esc(tokens[0]) + "</mark>");
    }
    var img = p.image
      ? '<img src="' + esc(p.image) + '" alt="' + esc(p.name) + '" width="92" height="92" loading="lazy" decoding="async" referrerpolicy="no-referrer" onerror="this.remove()">'
      : "";
    var linkOpen = p.productUrl
      ? '<a href="' + esc(p.productUrl) + '" target="_blank" rel="noreferrer noopener">'
      : "<span>";
    var linkClose = p.productUrl ? "</a>" : "</span>";
    var meta = [];
    if (p.rating > 0) meta.push("★ " + p.rating.toFixed(1));
    if (p.reviews > 0) meta.push("후기 " + num(p.reviews));
    if (p.stats && p.stats.purchases) meta.push("구매 " + num(p.stats.purchases));
    return (
      '<article class="code-card' + (exact ? " is-exact" : "") + '" data-id="' + esc(p.id) + '">' +
        '<a class="cc-thumb" href="' + esc(p.productUrl || "#") + '" target="_blank" rel="noreferrer noopener" aria-label="' + esc(p.name) + ' 다이소몰 상품 페이지">' + img + "</a>" +
        '<div class="cc-body">' +
          '<div class="cc-top"><span class="cc-code">품번 <b>' + codeHtml + "</b></span>" +
            '<button class="copy-btn" type="button" data-code="' + esc(p.code) + '" aria-label="품번 ' + esc(p.code) + ' 복사">복사</button></div>' +
          '<h3 class="cc-name">' + linkOpen + nameHtml + linkClose + "</h3>" +
          '<p class="cc-price"><b>' + esc(won(p.price)) + "</b><span>" + esc(p.brand || "다이소") + "</span></p>" +
          '<p class="cc-cat">' + esc(p.categoryText) + "</p>" +
          '<div class="cc-tags">' + tabBadges(p) + "</div>" +
          (meta.length ? '<p class="cc-meta">' + esc(meta.join(" · ")) + "</p>" : "") +
        "</div>" +
      "</article>"
    );
  }

  function scoreProduct(p, q) {
    var compact = q.replace(/\s+/g, "");
    var digits = compact.replace(/[^0-9]/g, "");
    var tokens = q.split(/\s+/).filter(Boolean);
    var score = 0;
    var exact = false;
    if (compact === p.code) { score = 1200; exact = true; }
    else if (/^[0-9]+$/.test(compact) && compact.length >= 2 && p.code.indexOf(compact) === 0) {
      score = 960 - Math.min(60, p.code.length - compact.length);
    } else if (digits.length >= 3 && p.code.indexOf(digits) !== -1) { score = 850; }
    if (p.nameLower === q) score = Math.max(score, 1100);
    else if (q.length >= 2 && p.nameLower.indexOf(q) === 0) score = Math.max(score, 1000);
    else if (q.length >= 2 && p.nameLower.indexOf(q) !== -1) score = Math.max(score, 820);

    var allTokens = tokens.every(function (t) {
      if (p.hayLower.indexOf(t) !== -1) return true;
      var td = t.replace(/[^0-9]/g, "");
      return /[0-9]/.test(t) && td.length >= 2 && p.code.indexOf(td) !== -1;
    });
    if (!allTokens) return 0;
    var nameHasAll = tokens.every(function (t) { return p.nameLower.indexOf(t) !== -1; });
    if (nameHasAll) score = Math.max(score, 700);
    else if (score === 0) score = 500;
    if (score === 0) return 0;
    return { score: score, exact: exact };
  }

  function search(qRaw) {
    var q = qRaw.trim().toLowerCase();
    var list = [];
    if (!q) {
      var daily = (state.mall.tabs.daily && state.mall.tabs.daily.items) ||
                  (state.mall.tabs.weekly && state.mall.tabs.weekly.items) ||
                  (state.mall.tabs.rising && state.mall.tabs.rising.items) || [];
      daily.slice(0, DEFAULT_LIMIT).forEach(function (it) {
        var p = state.byId[String(it.id)];
        if (p) list.push({ p: p, exact: false });
      });
      return { q: "", list: list, tokens: [] };
    }
    var tokens = q.split(/\s+/).filter(Boolean);
    state.products.forEach(function (p) {
      var s = scoreProduct(p, q);
      if (s) list.push({ p: p, score: s.score, exact: s.exact });
    });
    list.sort(function (a, b) {
      return b.score - a.score || a.p.bestRank - b.p.bestRank || a.p.name.localeCompare(b.p.name, "ko");
    });
    return { q: q, list: list, tokens: tokens };
  }

  function syncURL(q) {
    try {
      var url = location.pathname + (q ? "?q=" + encodeURIComponent(q) : "");
      history.replaceState(null, "", url);
    } catch (e) { /* noop */ }
  }

  function render() {
    if (!state.mall) return;
    var res = search(state.q);
    var list = res.list;
    el.results.innerHTML = list.map(function (x) { return cardHTML(x.p, res.tokens, x.exact); }).join("");
    el.results.hidden = list.length === 0;
    el.empty.hidden = list.length !== 0;
    el.resCount.textContent = list.length + "개";
    if (res.q) {
      el.resHint.textContent = "품번·이름 일치 순";
      el.resultInfo.textContent = list.length
        ? "‘" + state.q.trim() + "’에 맞는 상품 " + list.length + "개를 찾았어요."
        : "‘" + state.q.trim() + "’에 맞는 상품이 없어요.";
    } else {
      el.resHint.textContent = "오늘 일간 순위순";
      el.resultInfo.textContent = "오늘 일간 인기 상품 " + list.length + "개를 먼저 보여 드려요. 품번이나 상품명을 검색해 보세요.";
    }
    el.clear.hidden = !state.q;
    // 검색 중에는 인기 품번 줄을 접어 결과 카드가 검색창 바로 아래에 오게 한다.
    if (el.hotRow) el.hotRow.hidden = !!res.q;
  }

  function renderHot() {
    var daily = (state.mall.tabs.daily && state.mall.tabs.daily.items) || [];
    var items = daily.slice(0, HOT_LIMIT);
    el.hot.innerHTML = items.map(function (it) {
      var p = state.byId[String(it.id)];
      if (!p) return "";
      var short = p.name.replace(/^\[[^\]]*\]\s*/g, "").slice(0, 14);
      return '<button class="fchip" type="button" data-code="' + esc(p.code) + '" title="' + esc(p.name) + '">' +
        "<b>" + esc(p.code) + '</b><span class="n">' + esc(short) + "</span></button>";
    }).join("");
  }

  function fillMeta() {
    var mall = state.mall;
    var meta = mall.meta || {};
    var codes = state.products.length;
    var pickup = state.products.filter(function (p) { return p.pickup === "가능"; }).length;
    var cats = (meta.categories || []).length;
    el.updated.textContent = "갱신 " + (meta.updatedLabel || "");
    el.basis.textContent = meta.updatedLabel || "";
    el.ledeCount.textContent = codes + "개";
    el.statCodes.textContent = codes + "개";
    el.statCats.textContent = cats + "개";
    el.statPickup.textContent = pickup + "개";
  }

  function load() {
    if (state.loading) return;
    state.loading = true;
    el.loading.hidden = false;
    el.error.hidden = true;
    el.results.hidden = true;
    el.empty.hidden = true;
    fetchJSON(DATA_URL).then(function (mall) {
      state.mall = mall;
      var prep = prepare(mall);
      state.products = prep.products;
      state.byId = prep.byId;
      fillMeta();
      renderHot();
      render();
      el.loading.hidden = true;
      window.__rkDaisoCode = { total: state.products.length, state: state };
    }).catch(function (err) {
      el.loading.hidden = true;
      el.error.hidden = false;
      el.resultInfo.textContent = "다이소 랭킹을 불러오지 못했어요.";
      if (window.console) console.warn("[daiso-code] load failed", err);
    }).finally(function () {
      state.loading = false;
    });
  }

  function applyQuery(q, sync) {
    state.q = q || "";
    render();
    if (sync) syncURL(state.q.trim());
  }

  function copyText(txt) {
    if (navigator.clipboard && window.isSecureContext) {
      return navigator.clipboard.writeText(txt).then(function () { return true; }).catch(function () { return legacyCopy(txt); });
    }
    return Promise.resolve(legacyCopy(txt));
  }
  function legacyCopy(txt) {
    try {
      var ta = document.createElement("textarea");
      ta.value = txt;
      ta.setAttribute("readonly", "");
      ta.style.position = "fixed";
      ta.style.top = "-1000px";
      document.body.appendChild(ta);
      ta.select();
      var ok = document.execCommand("copy");
      ta.remove();
      return ok;
    } catch (e) { return false; }
  }

  function bind() {
    el.input.addEventListener("compositionstart", function () { state.composing = true; });
    el.input.addEventListener("compositionend", function () {
      state.composing = false;
      applyQuery(el.input.value, true);
    });
    el.input.addEventListener("input", function () {
      if (state.composing) return;
      applyQuery(el.input.value, true);
    });
    el.clear.addEventListener("click", function () {
      el.input.value = "";
      applyQuery("", true);
      el.input.focus();
    });
    el.form.addEventListener("submit", function (e) {
      e.preventDefault();
      applyQuery(el.input.value, true);
      el.input.blur();
    });
    el.hot.addEventListener("click", function (e) {
      var chip = e.target.closest(".fchip");
      if (!chip) return;
      var code = chip.getAttribute("data-code") || "";
      el.input.value = code;
      applyQuery(code, true);
      el.input.scrollIntoView({ behavior: "smooth", block: "center" });
      el.results.scrollIntoView({ behavior: "smooth", block: "start" });
    });
    el.results.addEventListener("click", function (e) {
      var btn = e.target.closest(".copy-btn");
      if (!btn) return;
      var code = btn.getAttribute("data-code") || "";
      copyText(code).then(function (ok) {
        if (ok) {
          var old = btn.textContent;
          btn.textContent = "복사됨";
          btn.classList.add("is-done");
          setTimeout(function () {
            if (btn.isConnected) { btn.textContent = old || "복사"; btn.classList.remove("is-done"); }
          }, 1500);
          toast("품번 " + code + "를 복사했어요");
        } else {
          toast("복사가 안 됐어요. 품번을 길게 눌러 선택해 주세요.");
        }
      });
    });
    el.retry.addEventListener("click", load);
  }

  function init() {
    bind();
    var q = "";
    try { q = new URLSearchParams(location.search).get("q") || ""; } catch (e) { q = ""; }
    if (q) el.input.value = q;
    applyQuery(q, false);
    load();
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
