/* 랭킹킹 셀러용 소싱 보드 — seller.js
   data/index.json 과 각 몰의 daily JSON(products·tabs)을 읽어
   시장 요약 · 카테고리 진입장벽 · 키워드 TOP 30 · 셀러 표를 만듭니다.
   data/ 폴더는 매일 아침 8시쯤 자동 갱신되므로 읽기만 합니다. */
(function () {
  "use strict";

  var $ = function (id) { return document.getElementById(id); };
  var PAGE = 60;

  var DATA = {
    index: null,
    order: [],
    info: {},
    malls: {},
    failed: [],
    rising: null,
    trends: null,
    allRows: [],
    vehicleIds: {},
    keywords: []
  };

  var state = {
    mall: "all",
    cat: "all",
    preset: "",
    source: "rank",     // rank | trend
    q: "",
    minP: null,
    maxP: null,
    maxRev: null,
    maxRank: null,
    minRating: null,
    minDisc: null,
    sort: "rank",
    shown: 0,
    catAll: false,
    filtered: []
  };
  var CAT_LIMIT = 18;

  /* ── 공통 유틸 ─────────────────────────── */
  function esc(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
  }
  function fmtN(n) {
    if (n === null || n === undefined || n === "" || isNaN(n)) return "–";
    return Number(n).toLocaleString("ko-KR");
  }
  function won(n) { return n > 0 ? fmtN(n) + "원" : "–"; }
  function one(n) {
    if (!n) return "–";
    return (Math.round(n * 10) / 10).toFixed(1);
  }
  function onePct(n) {
    if (n === null || n === undefined || isNaN(n)) return "–";
    return (Math.round(n * 10) / 10).toFixed(1);
  }
  // 원자료의 0은 실제 0건인지 미수집인지 구분되지 않으므로 확인 불가(null)로 처리.
  function observedReviews(value) {
    return typeof value === "number" && Number.isFinite(value) && value > 0 ? value : null;
  }
  function compareReviews(a, b, descending) {
    if (a.reviews === null || b.reviews === null) return Number(a.reviews === null) - Number(b.reviews === null);
    return descending ? b.reviews - a.reviews : a.reviews - b.reviews;
  }
  function mean(arr) {
    if (!arr.length) return 0;
    var s = 0;
    for (var i = 0; i < arr.length; i++) s += arr[i];
    return s / arr.length;
  }
  function median(arr) {
    if (!arr.length) return 0;
    var a = arr.slice().sort(function (x, y) { return x - y; });
    var m = a.length >> 1;
    return a.length % 2 ? a[m] : (a[m - 1] + a[m]) / 2;
  }
  function safeUrl(u) {
    return /^https?:\/\//i.test(String(u || "")) ? u : "";
  }
  function debounce(fn, ms) {
    var t;
    return function () {
      var ctx = this, args = arguments;
      clearTimeout(t);
      t = setTimeout(function () { fn.apply(ctx, args); }, ms);
    };
  }
  var toastTimer;
  function toast(msg) {
    var el = $("toast");
    el.textContent = msg;
    el.classList.add("on");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.classList.remove("on"); }, 2200);
  }

  /* ── 유튜브 검색어 (본 사이트 app.js와 같은 규칙) ── */
  var YT_NO_PREFIX = { naver: 1, kakao: 1, musinsa: 1, yes24: 1, aladin: 1 };
  var YT_FILLER = {
    "특가": 1, "단독": 1, "초특가": 1, "핫딜": 1, "역대급": 1, "증정": 1, "증정품": 1,
    "사은품": 1, "무료배송": 1, "무료": 1, "세일": 1, "할인": 1, "최대": 1, "한정": 1,
    "기획": 1, "리뉴얼": 1, "행사": 1, "쿠폰": 1, "카드": 1, "적립": 1, "1+1": 1, "2+1": 1, "3+1": 1
  };
  function mallCat(key) {
    var m = DATA.info[key];
    return m && m.cat ? m.cat : "";
  }
  function ytQueryFor(row) {
    var info = DATA.info[row.mallKey] || {};
    var name = String(row.name || "")
      .replace(/\[[^\]]*\]|\([^)]*\)|【[^】]*】|\{[^}]*\}/g, " ");
    var cut = name.split(/\s+[-–—]\s+/);
    if (cut.length > 1 && cut[0].replace(/\s+/g, "").length >= 4) name = cut[0];
    var words = [];
    name.split(/\s+/).forEach(function (w) {
      w.split(/[_\/]/).forEach(function (raw) {
        var t = raw.replace(/^[,·~!?*"'’“”\-–—:\/]+|[,·~!?*"'’“”:\/]+$/g, "");
        if (!t) return;
        if (YT_FILLER[t]) return;
        if (t.indexOf(":") !== -1) return;
        if (/^\d+\s*[+×x]\s*\d+$/i.test(t)) return;
        if (/\d(?:[.,]\d+)?\s*(?:g|kg|mg|ml|l|cm|mm|m|매|개|입|롤|팩|병|정|구|겹|인치)$/i.test(t)) { words.push(t); return; }
        if (/^[A-Za-z0-9][A-Za-z0-9.\-]{4,}$/.test(t) && (t.match(/\d/g) || []).length >= 2) return;
        words.push(t);
      });
    });
    var base = words.join(" ")
      .replace(/(\d)\s+(g|kg|mg|ml|cm|mm|m|l)(?=\s|$)/gi, "$1$2")
      .replace(/\s+/g, " ").replace(/^[\s\-–—·,\/]+|[\s\-–—·,\/]+$/g, "")
      .replace(/["'’“”]/g, "").trim();
    if (base.length > 45) base = base.slice(0, 45).replace(/\s+\S*$/, "").trim();
    var label = info.label || row.mall || "";
    var prefix = (!YT_NO_PREFIX[row.mallKey] && label && base.indexOf(label) !== 0) ? label : "";
    var cat = mallCat(row.mallKey);
    var suffix = cat === "book" ? "리뷰" : cat === "auto" ? "후기 시승기" : "후기";
    return [prefix, base || label, suffix].filter(Boolean).join(" ").replace(/\s+/g, " ").trim();
  }
  function ytUrl(row) {
    return "https://www.youtube.com/results?search_query=" + encodeURIComponent(ytQueryFor(row));
  }

  /* ── 데이터 로드 ───────────────────────── */
  function fetchJson(url) {
    return fetch(url, { cache: "no-store" }).then(function (r) {
      if (!r.ok) throw new Error(url + " HTTP " + r.status);
      return r.json();
    });
  }

  function boot() {
    fetchJson("/rankingking/data/index.json").then(function (idx) {
      DATA.index = idx;
      (idx.malls || []).forEach(function (m) {
        DATA.order.push(m.key);
        DATA.info[m.key] = m;
      });
      fillMallSelect();
      var total = DATA.order.length, done = 0;
      var jobs = DATA.order.map(function (key) {
        return fetchJson("/rankingking/data/" + key + ".json")
          .then(function (d) { DATA.malls[key] = d; })
          .catch(function () { DATA.failed.push(key); })
          .then(function () { done++; progress(done, total); });
      });
      jobs.push(fetchJson("/rankingking/data/rising.json").then(function (d) { DATA.rising = d; }).catch(function () {}));
      jobs.push(fetchJson("/rankingking/data/trends.json").then(function (d) { DATA.trends = d; }).catch(function () {}));
      return Promise.all(jobs);
    }).then(afterLoad).catch(function () {
      $("scopeLine").textContent = "데이터를 불러오지 못했어요. 잠시 뒤 새로고침해 주세요.";
      $("catBody").innerHTML = '<tr><td colspan="7" class="cell-empty">데이터를 불러오지 못했어요</td></tr>';
      $("mainBody").innerHTML = '<tr><td colspan="10" class="cell-empty">데이터를 불러오지 못했어요</td></tr>';
    });
  }

  function progress(done, total) {
    if (done < total) $("scopeLine").textContent = "몰 데이터 불러오는 중… (" + done + "/" + total + ")";
  }

  function shoppingMallCount() {
    return DATA.order.filter(function (key) { return (DATA.info[key] || {}).cat !== "auto"; }).length;
  }
  function fillMallSelect() {
    var sel = $("mallSel");
    var html = '<option value="all">전체 ' + shoppingMallCount() + "개 쇼핑몰</option>";
    DATA.order.forEach(function (key) {
      var m = DATA.info[key];
      if (m.cat === "auto") return;
      var emoji = m.emoji ? m.emoji + " " : "";
      html += '<option value="' + esc(key) + '">' + esc(emoji + (m.label || key)) + "</option>";
    });
    sel.innerHTML = html;
  }

  function afterLoad() {
    buildRows();
    buildCatSelect();
    bind();
    syncControls();
    render();
    if (DATA.failed.length) {
      toast("일부 몰 데이터를 불러오지 못했어요: " + DATA.failed.join(", "));
    }
  }

  /* ── 행 만들기 (탭 중복 제거) ────────────── */
  function buildRows() {
    var rows = [];
    DATA.order.forEach(function (key, mallIdx) {
      var d = DATA.malls[key];
      if (!d || !d.tabs || !d.products) return;
      var meta = d.meta || {};
      var seen = {};
      Object.keys(d.tabs).forEach(function (tk) {
        var tab = d.tabs[tk];
        if (!tab || !tab.items) return;
        tab.items.forEach(function (it) {
          var p = d.products[it.id];
          if (!p) return;
          if (p.type === "vehicle") { DATA.vehicleIds[key + "|" + it.id] = 1; return; }
          var r = seen[it.id];
          if (r) {
            if (it.rank && it.rank < r.rank) r.rank = it.rank;
            if (r.tabs.indexOf(tab.label) < 0) r.tabs.push(tab.label);
            return;
          }
          seen[it.id] = {
            mallKey: key,
            mall: d.label || (DATA.info[key] || {}).label || key,
            mallIdx: mallIdx,
            id: it.id,
            name: p.name || String(it.id),
            brand: p.brand || "",
            price: p.price > 0 ? p.price : 0,
            basePrice: p.basePrice > 0 ? p.basePrice : 0,
            discount: p.discountRate || 0,
            rating: p.rating || 0,
            reviews: observedReviews(p.reviews),
            category: (p.category && p.category.large) || "미분류",
            url: safeUrl(p.productUrl),
            rank: it.rank || 999,
            tab: tab.label || "",
            tabs: tab.label ? [tab.label] : [],
            updated: meta.updatedLabel || ""
          };
        });
      });
      Object.keys(seen).forEach(function (k) { rows.push(seen[k]); });
    });
    DATA.allRows = rows;
  }

  /* ── 범위(몰·카테고리) ──────────────────── */
  function mallRows() {
    if (state.mall === "all") return DATA.allRows;
    return DATA.allRows.filter(function (r) { return r.mallKey === state.mall; });
  }
  function scopeRows() {
    var base = mallRows();
    if (state.cat === "all") return base;
    return base.filter(function (r) { return r.category === state.cat; });
  }

  function buildCatSelect() {
    var base = mallRows();
    var counts = {};
    base.forEach(function (r) { counts[r.category] = (counts[r.category] || 0) + 1; });
    var cats = Object.keys(counts).sort(function (a, b) {
      return (counts[b] - counts[a]) || a.localeCompare(b, "ko");
    });
    if (cats.indexOf(state.cat) < 0) state.cat = "all";
    var html = '<option value="all">전체 카테고리 (' + fmtN(base.length) + ")</option>";
    cats.forEach(function (c) {
      html += '<option value="' + esc(c) + '">' + esc(c) + " (" + fmtN(counts[c]) + ")</option>";
    });
    $("catSel").innerHTML = html;
    $("catSel").value = state.cat;
  }

  /* ── 전체 렌더 ──────────────────────────── */
  function render() {
    var scope = scopeRows();
    renderScopeLine(scope);
    renderKpis(scope);
    renderCatTable(scope);
    renderKeywords(scope);
    renderTable(true);
    renderNotes(scope);
  }

  function renderScopeLine(scope) {
    var mallLabel = state.mall === "all"
      ? "전체 " + shoppingMallCount() + "개 쇼핑몰"
      : (DATA.info[state.mall] || {}).label || state.mall;
    var catLabel = state.cat === "all" ? "전체 카테고리" : state.cat;
    var when = "";
    if (state.mall !== "all" && DATA.malls[state.mall] && DATA.malls[state.mall].meta) {
      when = DATA.malls[state.mall].meta.updatedLabel || "";
    } else if (DATA.index) {
      when = DATA.index.updatedLabel || "";
    }
    if (when) $("stamp").innerHTML = '매일 아침 8시쯤 갱신<span class="stamp-date"> · ' + esc(when.replace(/^\d{4}년 /, "")) + "</span>";
    $("footUpdated").textContent = when || "–";
    $("scopeLine").innerHTML = "선택 범위: <b>" + esc(mallLabel) + "</b> · " + esc(catLabel) +
      " · <b>" + fmtN(scope.length) + "개 상품</b>" + (when ? " · " + esc(when) + " 기준" : "");
  }

  /* ── KPI ───────────────────────────────── */
  function renderKpis(scope) {
    var priced = scope.filter(function (r) { return r.price > 0; });
    var prices = priced.map(function (r) { return r.price; });
    var discounted = scope.filter(function (r) { return r.discount > 0; });
    var discs = discounted.map(function (r) { return r.discount; });
    var revs = scope.filter(function (r) { return r.reviews !== null; }).map(function (r) { return r.reviews; });
    var revMed = median(revs);
    var share = priced.length ? (discounted.length / priced.length) * 100 : 0;
    var level = revMed < 50 ? "낮음" : revMed < 300 ? "보통" : "높음";

    var cards = [
      { k: "총 상품", v: fmtN(scope.length), u: "개", s: state.mall === "all" ? shoppingMallCount() + "개 쇼핑몰 · 탭 중복 제거" : "선택한 몰 · 탭 중복 제거" },
      { k: "평균가", v: fmtN(Math.round(mean(prices))), u: "원", s: "가격 표시 " + fmtN(priced.length) + "개 기준" },
      { k: "중앙가격", v: fmtN(Math.round(median(prices))), u: "원", s: "가격 순 가운데 값" },
      { k: "평균 할인율", v: onePct(mean(discs)), u: "%", s: "할인 표시 " + fmtN(discounted.length) + "개 기준" },
      { k: "할인 상품 비중", v: onePct(share), u: "%", s: "가격 표시 상품 대비" },
      { k: "평균 리뷰 수", v: revs.length ? fmtN(Math.round(mean(revs))) : "–", u: revs.length ? "개" : "", s: revs.length ? "확인 " + fmtN(revs.length) + "/" + fmtN(scope.length) + "개 · 중앙 " + fmtN(Math.round(revMed)) + " · 리뷰 규모 " + level : "확인된 리뷰 수 없음" }
    ];
    $("kpis").innerHTML = cards.map(function (c) {
      return '<article class="kpi"><p class="kpi-k">' + esc(c.k) + '</p>' +
        '<p class="kpi-v">' + c.v + '<span class="u">' + esc(c.u) + '</span></p>' +
        '<p class="kpi-s">' + esc(c.s) + "</p></article>";
    }).join("");
  }

  /* ── 카테고리 표 ────────────────────────── */
  function renderCatTable(scope) {
    var map = {};
    scope.forEach(function (r) {
      var c = r.category || "미분류";
      var g = map[c] || (map[c] = { cat: c, n: 0, prices: [], revs: [] });
      g.n++;
      if (r.price > 0) g.prices.push(r.price);
      if (r.reviews !== null) g.revs.push(r.reviews);
    });
    var list = Object.keys(map).map(function (k) { return map[k]; });
    list.sort(function (a, b) { return (b.n - a.n) || a.cat.localeCompare(b.cat, "ko"); });

    if (!list.length) {
      $("catBody").innerHTML = '<tr><td colspan="7" class="cell-empty">조건에 맞는 카테고리가 없어요</td></tr>';
      $("catMoreBtn").hidden = true;
      return;
    }
    var maxN = list[0].n;
    var shown = state.catAll ? list : list.slice(0, CAT_LIMIT);
    var rows = shown.map(function (g) {
      var avgRev = Math.round(mean(g.revs));
      var known = g.revs.length > 0;
      var level = !known ? ["none", "확인 불가"]
        : avgRev < 50 ? ["low", "낮음"] : avgRev < 300 ? ["mid", "보통"] : ["high", "높음"];
      var width = Math.max(4, Math.round((g.n / maxN) * 100));
      var min = g.prices.length ? Math.min.apply(null, g.prices) : 0;
      var max = g.prices.length ? Math.max.apply(null, g.prices) : 0;
      return "<tr>" +
        '<td class="cat-cell">' + esc(g.cat) + "</td>" +
        '<td class="num bar-cell"><span>' + fmtN(g.n) + '</span><i aria-hidden="true"><b style="width:' + width + '%"></b></i></td>' +
        '<td class="num">' + won(Math.round(mean(g.prices))) + "</td>" +
        '<td class="num">' + won(Math.round(median(g.prices))) + "</td>" +
        '<td class="num">' + (g.prices.length ? fmtN(min) + "~" + fmtN(max) : "–") + "</td>" +
        '<td class="num">' + (known ? fmtN(avgRev) + '<small title="리뷰 확인 상품 수"> (' + fmtN(g.revs.length) + "/" + fmtN(g.n) + ')</small>' : '<span class="none">–</span>') + "</td>" +
        '<td><span class="badge ' + level[0] + '">' + level[1] + "</span></td>" +
        "</tr>";
    });
    $("catBody").innerHTML = rows.join("");
    var btn = $("catMoreBtn");
    btn.hidden = list.length <= CAT_LIMIT;
    btn.textContent = state.catAll ? "접기" : "전체 카테고리 보기 (" + list.length + "개)";
  }

  /* ── 키워드 TOP 30 ──────────────────────── */
  var STOPWORDS = {};
  ("특가 초특가 단독 핫딜 역대급 최저가 최대 최소 할인 무료배송 무료 사은품 증정 증정품 기획 리뉴얼 " +
    "한정 행사 쿠폰 카드 적립 세일 정품 공식 국내 정식 발송 당일 출고 예약 판매 가격 구성 모음 묶음 " +
    "인기 신상 신제품 추천 무상 as a/s 공식몰 공식스토어 스토어 몰 ver 버전 컬러 색상 사이즈 옵션 " +
    "추가 선택 택1 택일 외 등 용 형 개입 상품 제품 배송 정가 할인가 특별 스페셜 한정판 리미티드 " +
    "에디션 패키지 박스 증량 대용량 소용량 낱개 벌크 총집합 모음전 기획전 단품 1개 2개 3개 " +
    "무료증정 이벤트 사전예약 런칭 출시 신규 가성비 프리미엄 고급형 기본형 " +
    "ml g kg mg l cm mm m ea 개 매 입 롤 팩 병 정 구 겹 인치 호 w v ah mah gb tb mb hz pk set pcs " +
    "화이트 블랙 그레이 실버 " +
    "용량 세트구성 수량 중량 규격").split(/\s+/).forEach(function (w) {
      if (w) STOPWORDS[w] = 1;
    });

  var UNITS = /^\d+(?:[.,]\d+)?\s*(?:g|kg|mg|ml|l|cm|mm|m|ea|개|개입|매|입|롤|팩|병|정|구|겹|인치|호|w|v|ah|mah|gb|tb|mb|hz|p|pk|set)$/i;

  function tokenize(name) {
    var s = String(name || "")
      .replace(/\[[^\]]*\]|\([^)]*\)|【[^】]*】|\{[^}]*\}/g, " ")
      .replace(/[+*#&@|<>{}\[\]()]/g, " ")
      .replace(/[,·\/~!?"'’“”:;]/g, " ");
    var out = [];
    s.split(/[\s\-–—_]+/).forEach(function (raw) {
      var t = raw.replace(/^[.,·~!?*"'’“”\-–—:]+|[.,·~!?*"'’“”\-–—:]+$/g, "").trim();
      if (!t) return;
      if (t.length < 2) return;
      if (/^[\d.,%]+$/.test(t)) return;
      if (UNITS.test(t)) return;
      if (/^\d/.test(t) && t.replace(/[^a-zA-Z]/g, "").length < 2) return;
      if (/^[a-zA-Z]$/.test(t)) return;
      out.push(t);
    });
    return out;
  }

  function renderKeywords(scope) {
    var exclude = {};
    scope.forEach(function (r) {
      if (r.brand) exclude[r.brand.toLowerCase()] = 1;
      if (r.mall) exclude[r.mall.toLowerCase()] = 1;
    });
    var counts = {}, label = {};
    scope.forEach(function (r) {
      var seen = {};
      tokenize(r.name).forEach(function (t) {
        var k = t.toLowerCase();
        if (seen[k] || STOPWORDS[k] || exclude[k]) return;
        seen[k] = 1;
        counts[k] = (counts[k] || 0) + 1;
        if (!label[k]) label[k] = t;
      });
    });
    var list = Object.keys(counts).map(function (k) {
      return { key: k, word: label[k], n: counts[k] };
    }).filter(function (x) { return x.n > 1; });
    list.sort(function (a, b) { return (b.n - a.n) || a.word.localeCompare(b.word, "ko"); });
    list = list.slice(0, 30);
    DATA.keywords = list;

    if (!list.length) {
      $("kwCloud").innerHTML = '<p class="cell-empty">이 범위에서는 반복되는 키워드가 없어요. 더 넓은 범위를 골라 보세요.</p>';
      $("kwHint").textContent = "";
      return;
    }
    $("kwCloud").innerHTML = list.map(function (x, i) {
      return '<button class="kw' + (i < 5 ? " top" : "") + '" type="button" data-kw="' + esc(x.word) + '" ' +
        'aria-label="' + esc(x.word) + " 상품만 보기\">" + esc(x.word) +
        "<b>" + fmtN(x.n) + "</b></button>";
    }).join("");
    $("kwHint").textContent = "상품 1개당 1회 집계 · 단어를 누르면 표가 걸러집니다";
  }

  /* ── 급상승·가격변동 소스 ───────────────── */
  function trendRows() {
    var out = [], seen = {};
    function catOf(m, id) {
      var d = DATA.malls[m];
      var p = d && d.products ? d.products[id] : null;
      return (p && p.category && p.category.large) || "미분류";
    }
    function inScope(m, cat) {
      if (state.mall !== "all" && m !== state.mall) return false;
      if (state.cat !== "all" && cat !== state.cat) return false;
      return true;
    }
    function make(x, cat) {
      var d = DATA.malls[x.m];
      var p = d && d.products ? d.products[x.i] : null;
      var info = DATA.info[x.m] || {};
      return {
        mallKey: x.m,
        mall: info.label || x.ml || x.m,
        mallIdx: DATA.order.indexOf(x.m),
        id: x.i,
        name: (p && p.name) || x.n || "",
        brand: (p && p.brand) || x.br || "",
        price: p && p.price > 0 ? p.price : (x.p > 0 ? x.p : 0),
        basePrice: p && p.basePrice > 0 ? p.basePrice : (x.bp || 0),
        discount: (p && p.discountRate) || x.dr || 0,
        rating: (p && p.rating) || x.r || 0,
        reviews: p ? observedReviews(p.reviews) : observedReviews(x.rv),
        category: cat,
        url: safeUrl(p && p.productUrl),
        rank: x.rk || 999,
        tab: x.tl || "",
        tabs: x.tl ? [x.tl] : [],
        rise: 0,
        pct: 0,
        note: ""
      };
    }

    var items = (DATA.rising && DATA.rising.items) || [];
    items.forEach(function (x) {
      if (!x || !x.m || !x.i) return;
      if (!(x.d > 0)) return;
      var cat = catOf(x.m, x.i);
      if (!inScope(x.m, cat)) return;
      var r = make(x, cat);
      r.rise = x.d;
      r.note = "▲" + fmtN(x.d) + "계단";
      seen[x.m + "|" + x.i] = r;
      out.push(r);
    });

    var downs = (DATA.trends && DATA.trends.priceDown) || [];
    downs.forEach(function (x) {
      if (!x || !x.m || !x.i) return;
      var cat = catOf(x.m, x.i);
      if (!inScope(x.m, cat)) return;
      var r = seen[x.m + "|" + x.i];
      var note = "가격 " + (x.pct < 0 ? "-" + Math.abs(Math.round(x.pct)) + "%" : "인하");
      if (r) {
        if (r.note.indexOf("가격") < 0 && r.note.indexOf("▼") < 0) r.note += " · " + note;
        r.pct = x.pct || 0;
        return;
      }
      r = make(x, cat);
      r.note = note;
      r.pct = x.pct || 0;
      seen[x.m + "|" + x.i] = r;
      out.push(r);
    });
    return out;
  }

  /* ── 필터·정렬·표 ───────────────────────── */
  function filteredRows() {
    var rows = state.source === "trend" ? trendRows() : scopeRows();
    var q = state.q.trim().toLowerCase();
    var words = q ? q.split(/\s+/).filter(Boolean) : [];
    rows = rows.filter(function (r) {
      if (state.minP !== null && r.price < state.minP) return false;
      if (state.maxP !== null && r.price > state.maxP) return false;
      if (state.maxRev !== null && (r.reviews === null || r.reviews >= state.maxRev)) return false;
      if (state.maxRank !== null && r.rank > state.maxRank) return false;
      if (state.minRating !== null && r.rating < state.minRating) return false;
      if (state.minDisc !== null && r.discount < state.minDisc) return false;
      if (words.length) {
        var hay = (r.name + " " + r.brand + " " + r.category).toLowerCase();
        for (var i = 0; i < words.length; i++) {
          if (hay.indexOf(words[i]) < 0) return false;
        }
      }
      return true;
    });
    return sortRows(rows);
  }

  function sortRows(rows) {
    var byRank = function (a, b) { return (a.rank - b.rank) || (a.mallIdx - b.mallIdx); };
    if (state.source === "trend" && state.sort === "rank") {
      rows.sort(function (a, b) {
        return ((b.rise || 0) - (a.rise || 0)) || ((a.pct || 0) - (b.pct || 0)) || byRank(a, b);
      });
      return rows;
    }
    if (state.sort === "reviewsAsc") rows.sort(function (a, b) { return compareReviews(a, b, false) || (b.discount - a.discount) || byRank(a, b); });
    else if (state.sort === "reviewsDesc") rows.sort(function (a, b) { return compareReviews(a, b, true) || byRank(a, b); });
    else if (state.sort === "discountDesc") rows.sort(function (a, b) { return (b.discount - a.discount) || (a.price - b.price) || byRank(a, b); });
    else if (state.sort === "priceAsc") rows.sort(function (a, b) { return (a.price - b.price) || byRank(a, b); });
    else if (state.sort === "priceDesc") rows.sort(function (a, b) { return (b.price - a.price) || byRank(a, b); });
    else if (state.sort === "ratingDesc") rows.sort(function (a, b) { return (b.rating - a.rating) || compareReviews(a, b, false); });
    else rows.sort(byRank);
    return rows;
  }

  function rowHtml(r) {
    var url = r.url;
    var yt = ytUrl(r);
    var emoji = (DATA.info[r.mallKey] || {}).emoji || "";
    var noteClass = r.note && r.note.indexOf("가격") === 0 ? " down" : "";
    return '<tr data-mall="' + esc(r.mallKey) + '" data-id="' + esc(r.id) + '">' +
      '<td class="td-rank">' + (r.rank && r.rank < 999 ? r.rank : "–") +
        (r.note ? '<small class="' + noteClass.trim() + '">' + esc(r.note) + "</small>" : "") + "</td>" +
      '<td class="c-mall"><span class="mall-tag">' + esc((emoji ? emoji + " " : "") + r.mall) + "</span></td>" +
      '<td class="c-cat">' + esc(r.category) + "</td>" +
      '<td class="td-name">' +
        (url ? '<a class="pname" href="' + esc(url) + '" rel="noopener noreferrer">' + esc(r.name) + "</a>"
             : '<span class="pname">' + esc(r.name) + "</span>") +
        '<span class="pmeta"><span class="pmall">' + esc((emoji ? emoji + " " : "") + r.mall) + '</span>' +
          '<span class="pcat">' + esc(r.category) + "</span>" +
          (r.brand ? '<span class="dot">·</span><span>' + esc(r.brand) + "</span>" : "") +
        "</span>" +
      "</td>" +
      '<td class="num"><span class="price">' + won(r.price) + "</span>" +
        (r.basePrice && r.discount ? '<span class="was">' + fmtN(r.basePrice) + "원</span>" : "") + "</td>" +
      '<td class="num">' + (r.discount ? '<span class="disc">' + r.discount + "%</span>" : '<span class="none">–</span>') + "</td>" +
      '<td class="num"><span class="rate">' + (r.rating ? one(r.rating) : "–") + "</span></td>" +
      '<td class="num"><span class="rev">' + (r.reviews ? fmtN(r.reviews) : '<span class="none">–</span>') + "</span></td>" +
      '<td class="c-link">' + (url ? '<a href="' + esc(url) + '" rel="noopener noreferrer" aria-label="공식몰에서 보기"><span class="lk">공식몰 </span>↗</a>' : '<span class="none">–</span>') + "</td>" +
      '<td class="c-link"><a class="yt" href="' + esc(yt) + '" rel="noopener noreferrer" aria-label="유튜브에서 후기 검색"><span class="lk">▶ </span>후기</a></td>' +
      "</tr>";
  }

  function renderTable(reset) {
    var rows = filteredRows();
    state.filtered = rows;
    if (reset) state.shown = 0;
    var body = $("mainBody");
    if (!rows.length) {
      body.innerHTML = '<tr><td colspan="10" class="cell-empty">조건에 맞는 상품이 없어요. 프리셋을 바꾸거나 필터를 지워 보세요.</td></tr>';
      $("moreBtn").hidden = true;
    } else {
      var next = Math.min(rows.length, state.shown + PAGE);
      var html = rows.slice(state.shown, next).map(rowHtml).join("");
      if (state.shown > 0) body.insertAdjacentHTML("beforeend", html);
      else body.innerHTML = html;
      state.shown = next;
      $("moreBtn").hidden = next >= rows.length;
      $("moreBtn").textContent = "더 보기 (" + fmtN(rows.length - next) + "개 남음)";
    }
    renderResultLine(rows);
  }

  function renderResultLine(rows) {
    var out = ['<strong>' + fmtN(rows.length) + "개</strong>"];
    if (state.source === "trend") {
      out.push('<span class="chip">🔥 급상승·가격변동<button type="button" id="chipTrendOff" aria-label="급상승 조건 끄기">✕</button></span>');
    }
    if (state.preset && state.preset !== "hot") {
      var names = { blue: "💎 블루오션", deal: "🏷️ 고할인", gem: "⭐ 고평점 저리뷰" };
      out.push('<span class="chip">' + (names[state.preset] || "") + "<button type=\"button\" id=\"chipPresetOff\" aria-label=\"프리셋 조건 끄기\">✕</button></span>");
    }
    var conds = [];
    if (state.minP !== null || state.maxP !== null) {
      conds.push((state.minP !== null ? fmtN(state.minP) : "0") + "~" + (state.maxP !== null ? fmtN(state.maxP) : "∞") + "원");
    }
    if (state.maxRev !== null) conds.push("리뷰 " + fmtN(state.maxRev) + "개 미만");
    if (state.maxRank !== null) conds.push(state.maxRank + "위 이내");
    if (state.minRating !== null) conds.push("평점 " + state.minRating + "+");
    if (state.minDisc !== null) conds.push("할인 " + state.minDisc + "%+");
    if (state.q.trim()) conds.push("‘" + state.q.trim() + "’");
    if (conds.length) out.push('<span class="muted">' + esc(conds.join(" · ")) + "</span>");
    if (state.source === "trend") {
      var riser = ((DATA.rising && DATA.rising.items) || []).filter(function (x) { return x.d > 0; }).length;
      var down = ((DATA.trends && DATA.trends.priceDown) || []).length;
      out.push('<span class="muted">전일 대비 상승 ' + fmtN(riser) + "개 · 가격 인하 " + fmtN(down) + "개</span>");
    }
    if (state.maxRev !== null) {
      out.push('<span class="chip warn">리뷰 수 확인 불가 상품 제외</span>');
    } else {
      var unknown = rows.filter(function (r) { return r.reviews === null; }).length;
      if (unknown) out.push('<span class="chip warn">리뷰 수 확인 불가 ' + fmtN(unknown) + '개</span>');
    }
    if (state.preset || conds.length || state.source === "trend") {
      out.push('<button class="btn sm" type="button" id="clearFilters" style="height:28px;padding:0 9px;font-size:11px">조건 초기화</button>');
    }
    $("resultLine").innerHTML = out.join("");
  }

  function renderNotes(scope) {
    var noReview = [];
    var keys = state.mall === "all" ? DATA.order.slice() : [state.mall];
    keys.forEach(function (k) {
      var d = DATA.malls[k];
      if (!d || !d.products) return;
      var ps = Object.keys(d.products).map(function (id) { return d.products[id]; })
        .filter(function (p) { return p.type !== "vehicle"; });
      if (!ps.length) return;
      if (ps.every(function (p) { return !p.reviews; })) noReview.push((DATA.info[k] || {}).label || k);
    });
    var notes = [];
    notes.push("<b>계산 기준</b> 각 몰이 공개한 랭킹에 오른 상품만 셉니다. 한 상품이 여러 탭(급상승·일간·주간 등)에 있어도 한 번만 담고, 가장 높은 순위를 표시합니다.");
    if (noReview.length) {
      notes.push("<b>리뷰 수 미공개</b> " + noReview.join("·") + "의 리뷰 수는 확인되지 않습니다.");
    }
    var unknownReviews = scope.filter(function (r) { return r.reviews === null; }).length;
    if (unknownReviews) notes.push("<b>리뷰 표본</b> 0 또는 미수집인 " + fmtN(unknownReviews) + "개는 확인 불가로 분류해 평균·중앙값 및 저리뷰 필터에서 제외합니다.");
    if (scope.some(function (r) { return r.reviews >= 99999; })) {
      notes.push("<b>리뷰 수 주의</b> 네이버·이마트 등은 리뷰를 99,999+처럼 상한으로 표시하고 집계 기준도 몰마다 달라, 평균 리뷰 수가 부풀 수 있습니다. 중앙값과 확인 상품 수를 함께 비교하세요.");
    }
    if (scope.some(function (r) { return r.category === "미분류"; })) {
      notes.push("<b>미분류</b> 상품 분류를 공개하지 않는 몰(네이버·이마트몰·마켓컬리 등)은 ‘미분류’로 묶었습니다.");
    }
    var vCount = Object.keys(DATA.vehicleIds).length;
    if (vCount) {
      notes.push("<b>분석 제외</b> 기아·현대처럼 차종별 판매 대수만 공개하는 " + vCount + "개 항목은 가격·리뷰가 없어 표와 통계에서 뺐습니다.");
    }
    $("dataNotes").innerHTML = notes.map(function (t) { return "· " + t; }).join("<br>");
  }

  /* ── 컨트롤 ─────────────────────────────── */
  function numVal(el) {
    var v = String(el.value || "").trim();
    if (!v) return null;
    var n = Number(v);
    return isNaN(n) ? null : n;
  }

  function syncControls() {
    $("fMinP").value = state.minP === null ? "" : state.minP;
    $("fMaxP").value = state.maxP === null ? "" : state.maxP;
    $("fMaxRev").value = state.maxRev === null ? "" : state.maxRev;
    $("fMaxRank").value = state.maxRank === null ? "" : state.maxRank;
    $("fMinRating").value = state.minRating === null ? "" : state.minRating;
    $("fMinDisc").value = state.minDisc === null ? "" : state.minDisc;
    $("fQ").value = state.q;
    $("fSort").value = state.sort;
    document.querySelectorAll(".preset").forEach(function (b) {
      b.classList.toggle("is-on", b.getAttribute("data-preset") === state.preset);
    });
  }

  function clearFilters() {
    state.preset = "";
    state.source = "rank";
    state.q = "";
    state.minP = state.maxP = state.maxRev = state.maxRank = state.minRating = state.minDisc = null;
    state.sort = "rank";
    syncControls();
    renderTable(true);
  }

  var PRESETS = {
    blue: { maxRank: 50, maxRev: 50, sort: "rank", source: "rank" },
    hot: { sort: "rank", source: "trend" },
    deal: { minDisc: 30, sort: "discountDesc", source: "rank" },
    gem: { minRating: 4.7, maxRev: 100, sort: "reviewsAsc", source: "rank" }
  };

  function applyPreset(name) {
    var p = PRESETS[name];
    if (!p) return;
    if (state.preset === name) { clearFilters(); return; }
    state.preset = name;
    state.source = p.source || "rank";
    state.q = "";
    state.minP = null; state.maxP = null;
    state.maxRev = p.maxRev === undefined ? null : p.maxRev;
    state.maxRank = p.maxRank === undefined ? null : p.maxRank;
    state.minRating = p.minRating === undefined ? null : p.minRating;
    state.minDisc = p.minDisc === undefined ? null : p.minDisc;
    state.sort = p.sort || "rank";
    syncControls();
    renderTable(true);
    var target = $("sellerTable");
    if (target) target.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function readControls() {
    state.minP = numVal($("fMinP"));
    state.maxP = numVal($("fMaxP"));
    state.maxRev = numVal($("fMaxRev"));
    state.maxRank = numVal($("fMaxRank"));
    state.minRating = numVal($("fMinRating"));
    state.minDisc = numVal($("fMinDisc"));
    state.q = $("fQ").value || "";
    state.sort = $("fSort").value || "rank";
    state.preset = "";
    syncControls();
    renderTable(true);
  }

  /* ── 내보내기 ───────────────────────────── */
  function exportHead() {
    return ["몰", "순위", "카테고리", "상품명", "브랜드", "판매가(원)", "정가(원)", "할인율(%)", "평점", "리뷰수", "기준랭킹", "공식몰 링크", "유튜브 검색 링크", "변동"];
  }
  function exportRow(r) {
    return [
      r.mall,
      r.rank && r.rank < 999 ? r.rank : "",
      r.category,
      r.name,
      r.brand,
      r.price > 0 ? r.price : "",
      r.basePrice > 0 ? r.basePrice : "",
      r.discount || "",
      r.rating || "",
      r.reviews || "",
      r.tab,
      r.url || "",
      ytUrl(r),
      r.note || ""
    ];
  }
  function csvCell(v) {
    var s = String(v == null ? "" : v);
    return /[",\r\n\t]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
  }
  function tsvCell(v) {
    return String(v == null ? "" : v).replace(/[\t\r\n]+/g, " ");
  }

  function downloadCsv() {
    var rows = state.filtered;
    if (!rows.length) { toast("내보낼 상품이 없어요"); return; }
    var lines = [exportHead().map(csvCell).join(",")];
    rows.forEach(function (r) { lines.push(exportRow(r).map(csvCell).join(",")); });
    var blob = new Blob(["\uFEFF" + lines.join("\r\n")], { type: "text/csv;charset=utf-8;" });
    var d = new Date();
    var stamp = d.getFullYear() + String(d.getMonth() + 1).padStart(2, "0") + String(d.getDate()).padStart(2, "0");
    var mall = state.mall === "all" ? "all" : state.mall;
    var a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "rankingking_seller_" + stamp + "_" + mall + ".csv";
    document.body.appendChild(a);
    a.click();
    setTimeout(function () {
      URL.revokeObjectURL(a.href);
      a.remove();
    }, 1500);
    toast(fmtN(rows.length) + "개 상품을 CSV로 저장했어요");
  }

  function copyTsv() {
    var rows = state.filtered;
    if (!rows.length) { toast("복사할 상품이 없어요"); return; }
    var lines = [exportHead().map(tsvCell).join("\t")];
    rows.forEach(function (r) { lines.push(exportRow(r).map(tsvCell).join("\t")); });
    copyText(lines.join("\n")).then(function () {
      toast(fmtN(rows.length) + "개 상품을 표로 복사했어요. 시트에 붙여넣으세요.");
    }).catch(function () {
      toast("복사하지 못했어요. CSV 다운로드를 이용해 주세요.");
    });
  }

  function copyKeywords() {
    var list = DATA.keywords;
    if (!list.length) { toast("복사할 키워드가 없어요"); return; }
    var lines = ["키워드\t등장 상품 수"];
    list.forEach(function (x) { lines.push(x.word + "\t" + x.n); });
    copyText(lines.join("\n")).then(function () {
      toast("키워드 " + list.length + "개를 복사했어요");
    }).catch(function () {
      toast("복사하지 못했어요");
    });
  }

  function copyText(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(text);
    }
    return new Promise(function (resolve, reject) {
      var ta = document.createElement("textarea");
      ta.value = text;
      ta.setAttribute("readonly", "");
      ta.style.position = "fixed";
      ta.style.top = "-1000px";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      var ok = false;
      try { ok = document.execCommand("copy"); } catch (e) { ok = false; }
      ta.remove();
      if (ok) resolve(); else reject(new Error("copy failed"));
    });
  }

  /* ── 이벤트 ─────────────────────────────── */
  function bind() {
    $("mallSel").addEventListener("change", function () {
      state.mall = this.value || "all";
      state.cat = "all";
      state.preset = "";
      state.source = "rank";
      state.catAll = false;
      buildCatSelect();
      render();
    });
    $("catSel").addEventListener("change", function () {
      state.cat = this.value || "all";
      state.preset = "";
      render();
    });
    $("scopeReset").addEventListener("click", function () {
      state.mall = "all";
      state.cat = "all";
      $("mallSel").value = "all";
      buildCatSelect();
      clearFilters();
      render();
    });

    document.querySelectorAll(".preset").forEach(function (b) {
      b.addEventListener("click", function () { applyPreset(b.getAttribute("data-preset")); });
    });

    var inputs = ["fMinP", "fMaxP", "fMaxRev", "fMaxRank", "fMinRating", "fMinDisc", "fQ"];
    var onChange = debounce(readControls, 220);
    inputs.forEach(function (id) {
      $(id).addEventListener("input", onChange);
      $(id).addEventListener("change", onChange);
    });
    $("fSort").addEventListener("change", readControls);

    $("moreBtn").addEventListener("click", function () { renderTable(false); });
    $("catMoreBtn").addEventListener("click", function () {
      state.catAll = !state.catAll;
      renderCatTable(scopeRows());
    });
    $("csvBtn").addEventListener("click", downloadCsv);
    $("tsvBtn").addEventListener("click", copyTsv);
    $("kwCopy").addEventListener("click", copyKeywords);

    $("kwCloud").addEventListener("click", function (e) {
      var btn = e.target.closest("[data-kw]");
      if (!btn) return;
      var word = btn.getAttribute("data-kw");
      state.source = "rank";
      state.preset = "";
      state.q = word;
      $("fQ").value = word;
      syncControls();
      renderTable(true);
      $("sellerTable").scrollIntoView({ behavior: "smooth", block: "start" });
    });

    $("resultLine").addEventListener("click", function (e) {
      if (e.target.closest("#clearFilters") || e.target.closest("#chipPresetOff")) {
        clearFilters();
      } else if (e.target.closest("#chipTrendOff")) {
        state.source = "rank";
        state.preset = "";
        syncControls();
        renderTable(true);
      }
    });
  }

  boot();
})();
