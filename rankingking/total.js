/* 랭킹킹 — total.js
   17개 쇼핑몰 공개 랭킹을 하나의 점수로 모은 통합 랭킹(total.html) 전용 스크립트.
   · data/index.json + data/{몰}.json 을 읽어 통합 점수를 계산합니다 (data/*.json 은 읽기만).
   · 단위가격 계산은 app.js와 같은 규칙(100g·100ml·개당·매당)을 그대로 옮겼습니다.
   · 구매 타이밍 신호등은 data/price-history/{몰}.json 의 실제 기록으로 판정합니다. */
(function () {
  "use strict";

  var DATA_URL = "/rankingking/data/";
  var HIST_URL = "/rankingking/data/price-history/";
  var TOP_N = 100;
  var CAP_TOP20 = 3;    /* TOP 20에서는 몰당 최대 3개 */
  var CAP_TOP100 = 10;  /* TOP 100에서는 몰당 최대 10개 */
  var CAP_OFF_KEY = "rk_cap_off";
  var CONCURRENCY = 4;

  /* 통합 점수 가중치 (합계 100점) */
  var W = { rank: 45, rating: 18, review: 12, rise: 15, disc: 4, drop: 6 };

  var state = {
    index: null,
    malls: {},
    hist: {},
    failed: [],
    caps: {},
    items: [],
    byKey: {},
    theme: "all",
    preset: "",
    sort: "score",
    capOn: capOnFromStore(),
    duelBase: null,
    totalMall: 0,
    totalDone: 0
  };

  var el = {};

  /* '몰 상한 끄기' 토글 기억 — 기본은 켜짐(몰당 상한 적용) */
  function capOnFromStore() {
    try { return localStorage.getItem(CAP_OFF_KEY) !== "1"; } catch (e) { return true; }
  }
  function saveCap(on) {
    state.capOn = on;
    try { if (on) localStorage.removeItem(CAP_OFF_KEY); else localStorage.setItem(CAP_OFF_KEY, "1"); } catch (e) {}
  }

  /* ══ 유틸 ═════════════════════════════════ */
  function $(id) { return document.getElementById(id); }
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function num(v) { var n = Number(v); return isFinite(n) ? n : 0; }
  function fmt(v) { return num(v).toLocaleString("ko-KR"); }
  function won(v) { return num(v) > 0 ? fmt(v) + "원" : "가격 정보 없음"; }
  function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }
  function fetchJSON(url) {
    return fetch(url, { cache: "no-cache" }).then(function (r) {
      if (!r.ok) throw new Error("HTTP " + r.status);
      return r.json();
    });
  }

  /* ══ 단위 가격 (app.js와 동일 규칙) ═════════ */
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
  var UNIT_PACK_C_RE = new RegExp("(\\d+(?:[.,]\\d+)?)\\s*(" + UNIT_ALT + ")\\s+(\\d{1,3})\\s*(?:개|입)(?![\\uAC00-\\uD7A3])");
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
      badges.push({ label: "100g당", value: Math.round(price / total * 100), kind: "mass" });
    }
    if (!isCount && info.kind === "vol" && total >= 10 && one < 20000) {
      badges.push({ label: "100ml당", value: Math.round(price / total * 100), kind: "vol" });
    }
    if (isCount && total >= 2) {
      badges.push({ label: unitCountLabel(unit), value: Math.round(price / total), kind: "count" });
    }
    if (perPack) {
      var pl;
      if (isCount) pl = "묶음당";
      else if (!qtyUnit || qtyUnit === "개" || qtyUnit === "ea" || qtyUnit === "EA") pl = "개당";
      else if (qtyUnit === "개입") pl = "개당";
      else pl = qtyUnit + "당";
      badges.push({ label: pl, value: Math.round(price / perPack), kind: "count" });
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
          if (unit === "G" && /\s/.test(after) && !/\s/.test(o[0])) continue;
          if (/^\s*(?:증정|사은품|서비스)/.test(s.slice(UNIT_ONE_RE.lastIndex))) continue;
        } else if (unit === "ea" || unit === "EA") {
          if (/[A-Za-z]/.test(s.charAt(UNIT_ONE_RE.lastIndex))) continue;
        } else if (unit !== "개입" && unit !== "매입") {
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

  /* ══ 구매 타이밍 신호등 (app.js와 동일 기준) ═══ */
  function seriesOf(mall, id) {
    var h = state.hist[mall];
    if (!h || !h.series) return null;
    var s = h.series[id];
    return s || null;
  }
  function signalStats(mall, id) {
    var series = seriesOf(mall, id);
    if (!series) return null;
    var vals = [];
    for (var i = 0; i < series.length; i++) {
      var v = series[i];
      if (typeof v === "number" && v > 0) vals.push(v);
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
    if (!s) return '<span class="sig-badge neutral">가격 기록 없음</span>';
    if (s.days < 2) return '<span class="sig-badge neutral">기록 1일차 · 기준가 수집 중</span>';
    if (!s.varies) return '<span class="sig-badge neutral">가격 변동 없음 · 기준가 수집 중</span>';
    if (s.cur <= s.min) return '<span class="sig-badge good">🟢 지금이 관측 최저가! 구매 타이밍</span>';
    if (s.cur < s.avg) {
      return '<span class="sig-badge good">🟢 평균가(' + won(s.avg) + ')보다 ' +
        Math.round((s.avg - s.cur) / s.avg * 100) + "% 저렴</span>";
    }
    if (s.cur > s.avg) {
      return '<span class="sig-badge warn">🟠 평균가보다 ' +
        Math.round((s.cur - s.avg) / s.avg * 100) + "% 높음 · 관망 추천</span>";
    }
    return '<span class="sig-badge neutral">평균가와 같은 가격이에요</span>';
  }
  /* 마지막 두 기록일 사이의 가격 변화 (오늘 가격 내림 판정) */
  function priceChange(mall, id) {
    var h = state.hist[mall];
    var series = seriesOf(mall, id);
    if (!h || !series) return null;
    var idx = [];
    for (var i = 0; i < series.length; i++) {
      if (typeof series[i] === "number" && series[i] > 0) idx.push(i);
    }
    if (idx.length < 2) return null;
    var a = series[idx[idx.length - 2]], b = series[idx[idx.length - 1]];
    var lastDay = idx[idx.length - 1];
    return {
      from: a, to: b, diff: b - a,
      pct: a ? ((b - a) / a) * 100 : 0,
      isToday: !!h.days && lastDay === h.days.length - 1
    };
  }

  /* ══ 테마 분류 ═══════════════════════════ */
  var THEMES = [
    { key: "all", label: "전체" },
    { key: "living", label: "생활·주방" },
    { key: "beauty", label: "뷰티·헬스" },
    { key: "grocery", label: "마트·식품" },
    { key: "fashion", label: "패션·리빙" },
    { key: "digital", label: "디지털·가전" },
    { key: "book", label: "도서·문화" },
    { key: "auto", label: "자동차" }
  ];
  var THEME_RULES = [
    { key: "beauty", words: ["뷰티", "스킨", "토너", "로션", "크림", "세럼", "앰플", "에센스", "마스크", "팩", "립", "틴트", "메이크업", "파운데이션", "쿠션", "컨실러", "섀도", "아이브로우", "클렌징", "선크림", "선케어", "헤어", "샴푸", "트리트먼트", "바디", "향수", "네일", "화장", "미스트", "패치", "비타민", "유산균", "영양제", "건강기능", "단백질", "다이어트"] },
    { key: "grocery", words: ["식품", "과일", "채소", "정육", "수산", "음료", "커피", "간식", "과자", "라면", "즉석", "냉동", "유제품", "우유", "계란", "쌀", "소스", "오일", "김치", "반찬", "디저트", "베이커리", "주류", "맥주", "와인", "생수", "샐러드", "밀키트", "햄", "치즈"] },
    { key: "book", words: ["도서", "소설", "에세이", "만화", "책", "베스트셀러", "문고", "수필", "시집"] },
    { key: "digital", words: ["스마트폰", "휴대폰", "노트북", "태블릿", "모니터", "이어폰", "헤드폰", "스피커", "카메라", "충전기", "케이블", "키보드", "마우스", "usb", "워치", "tv", "냉장고", "세탁기", "건조기", "에어컨", "청소기", "가전", "무전기", "드론", "ssd", "hdd", "공유기"] },
    { key: "fashion", words: ["의류", "티셔츠", "셔츠", "팬츠", "바지", "아우터", "패딩", "자켓", "재킷", "코트", "니트", "가디건", "원피스", "스커트", "후드", "맨투맨", "신발", "운동화", "스니커즈", "부츠", "샌들", "가방", "백팩", "모자", "양말", "속옷", "이너웨어", "패션", "잡화", "액세서리", "시계", "안경", "선글라스", "주얼리", "목걸이", "귀걸이"] },
    { key: "living", words: ["주방", "키친", "청소", "욕실", "수납", "정리", "세제", "생활", "위생", "문구", "팬시", "반려", "유아", "완구", "공구", "스포츠", "레저", "취미", "캠핑", "침구", "가구", "소파", "침대", "매트리스", "커튼", "조명", "인테리어", "러그", "식기", "그릇", "냄비", "프라이팬", "텀블러", "수건", "휴지", "티슈"] }
  ];
  var MALL_CAT_THEME = {
    living: "living", beauty: "beauty", grocery: "grocery",
    fashion: "fashion", home: "fashion", digital: "digital",
    book: "book", auto: "auto"
  };
  function themeOf(it) {
    if (it.vehicle) return "auto";
    var hay = (it.name + " " + (it.catText || "") + " " + (it.cat || "") + " " + (it.catMid || "")).toLowerCase();
    for (var i = 0; i < THEME_RULES.length; i++) {
      var r = THEME_RULES[i];
      for (var j = 0; j < r.words.length; j++) {
        if (hay.indexOf(r.words[j]) >= 0) return r.key;
      }
    }
    return MALL_CAT_THEME[it.mallCat] || "living";
  }

  /* ══ 데이터 로드 ═════════════════════════ */
  function loadIndex() {
    return fetchJSON(DATA_URL + "index.json").then(function (idx) {
      state.index = idx;
      state.totalMall = (idx.malls || []).length;
      return idx;
    });
  }

  function loadMall(key) {
    return fetchJSON(DATA_URL + key + ".json").then(function (d) {
      state.malls[key] = d;
    }).catch(function () {
      state.failed.push(key);
    });
  }

  function loadAllMalls(keys) {
    return new Promise(function (resolve) {
      var queue = keys.slice();
      var active = 0;
      function next() {
        if (!queue.length && active === 0) { resolve(); return; }
        while (active < CONCURRENCY && queue.length) {
          active++;
          var k = queue.shift();
          loadMall(k).then(function () {
            active--;
            state.totalDone++;
            paintProgress();
            next();
          });
        }
      }
      next();
    });
  }

  function loadHist(keys) {
    var jobs = keys.map(function (k) {
      return fetchJSON(HIST_URL + k + ".json").then(function (h) {
        state.hist[k] = h;
      }).catch(function () { /* 기록이 없는 몰은 신호등을 '기록 없음'으로 */ });
    });
    return Promise.all(jobs);
  }

  function paintProgress() {
    if (!el.loadingText) return;
    var pct = state.totalMall ? Math.round(state.totalDone / state.totalMall * 100) : 0;
    el.loadingText.textContent = "몰별 랭킹을 불러오는 중… (" + state.totalDone + "/" + state.totalMall + ")";
    el.loadingBar.style.width = pct + "%";
  }

  /* ══ 상품 색인 + 점수 ═════════════════════ */
  function mallCapabilities(d) {
    var prods = d.products || {};
    var ids = Object.keys(prods);
    var n = 0, rating = 0, review = 0, disc = 0;
    ids.forEach(function (id) {
      var p = prods[id];
      n++;
      if (num(p.rating) > 0) rating++;
      if (num(p.reviews) > 0) review++;
      if (num(p.discountRate) > 0) disc++;
    });
    var tabs = d.tabs || {};
    var changed = 0, seen = 0;
    Object.keys(tabs).forEach(function (tk) {
      (tabs[tk].items || []).forEach(function (it) {
        seen++;
        if (typeof it.delta === "number" && it.delta !== 0) changed++;
        else if (num(it.rise) > 0) changed++;
        else if ((it.badges || []).indexOf("NEW") >= 0) changed++;
      });
    });
    return {
      rating: n ? rating / n > 0.3 : false,
      review: n ? review / n > 0.3 : false,
      disc: n ? disc / n > 0.3 : false,
      change: seen ? changed / seen > 0.05 : false,
      drop: false /* 가격기록을 읽은 뒤 채웁니다 */
    };
  }

  function buildItems() {
    var idx = state.index;
    var items = [];
    (idx.malls || []).forEach(function (mm) {
      var d = state.malls[mm.key];
      state.caps[mm.key] = state.caps[mm.key] || {};
      if (!d) return;
      var caps = mallCapabilities(d);
      var h = state.hist[mm.key];
      caps.drop = !!(h && h.days && h.days.length >= 2);
      state.caps[mm.key] = caps;
      var tabs = d.tabs || {};
      var perProduct = {};
      Object.keys(tabs).forEach(function (tk) {
        var tab = tabs[tk] || {};
        var list = tab.items || [];
        var n = list.length;
        list.forEach(function (it) {
          if (!it || it.id == null) return;
          var id = String(it.id);
          var rec = perProduct[id];
          if (!rec) {
            rec = perProduct[id] = { id: id, best: null, ranks: [] };
          }
          var entry = {
            tab: tk, label: tab.label || tk, rank: num(it.rank), n: n,
            delta: (typeof it.delta === "number") ? it.delta : null,
            rise: num(it.rise),
            isNew: (it.badges || []).indexOf("NEW") >= 0
          };
          rec.ranks.push(entry);
          if (!rec.best || entry.rank < rec.best.rank) rec.best = entry;
        });
      });

      Object.keys(perProduct).forEach(function (id) {
        var rec = perProduct[id];
        var p = (d.products || {})[id];
        if (!p || !rec.best) return;
        var it = {
          m: mm.key, ml: mm.label, emoji: mm.emoji || "🛍️",
          mallCat: mm.cat || "living",
          id: id,
          name: p.name || "",
          brand: p.brand || "",
          price: num(p.price),
          basePrice: num(p.basePrice),
          discount: num(p.discountRate),
          rating: num(p.rating),
          reviews: num(p.reviews),
          image: p.image || "",
          url: p.productUrl || "",
          cat: (p.category && p.category.large) || "",
          catMid: (p.category && p.category.middle) || "",
          catText: p.categoryText || "",
          vehicle: p.type === "vehicle",
          metric: p.metricText || "",
          rank: rec.best.rank,
          rankN: rec.best.n,
          tabKey: rec.best.tab,
          tabLabel: rec.best.label,
          delta: rec.best.delta,
          rise: rec.best.rise,
          isNew: rec.best.isNew,
          ranks: rec.ranks,
          unit: null,
          score: 0,
          parts: []
        };
        it.unit = p.type === "vehicle" ? null : unitParse(it.name, it.price);
        it.theme = themeOf(it);
        it.key = it.m + ":" + it.id;
        items.push(it);
      });
    });
    state.items = items;
    var by = {};
    items.forEach(function (it) { by[it.key] = it; });
    state.byKey = by;
  }

  /* ══ 몰 안 백분위 ════════════════════════
     평점·후기 수·할인율은 몰마다 눈금이 달라(다이소 4.8~4.9, 어떤 몰은 4.2~4.6) 절대값으로 비교하면
     특정 몰이 늘 유리해집니다. 그래서 '그 몰 안에서 상위 몇 %'인지로 바꿔 씁니다. */
  function pctMaker(values) {
    var arr = values.filter(function (v) { return v > 0; }).sort(function (a, b) { return a - b; });
    var n = arr.length;
    function bound(v, strict) {
      var lo = 0, hi = n;
      while (lo < hi) {
        var mid = (lo + hi) >> 1;
        if (strict ? arr[mid] < v : arr[mid] <= v) lo = mid + 1;
        else hi = mid;
      }
      return lo;
    }
    return function (v) {
      if (!(v > 0) || !n) return 0;
      if (n === 1) return 0.5;
      var low = bound(v, true), up = bound(v, false);
      var eq = up - low;
      return clamp((low + (eq - 1) / 2) / (n - 1), 0, 1);
    };
  }
  /* 0(몰 안 최하위)~1(몰 안 1위) → '몰 안 상위 12%' 같은 문구 */
  function pctNote(p) {
    if (p >= 0.995) return "몰 안 1위";
    if (p <= 0.005) return "몰 안 최하위";
    return "몰 안 상위 " + Math.max(1, Math.round((1 - p) * 100)) + "%";
  }

  function computeScores() {
    var NEUTRAL = 0.5; /* 몰이 공개하지 않은 항목은 만점의 50%로 채우는 중립값 */

    /* 1) 몰별로 지표 값들을 모아 백분위 기준표를 만든다 */
    var pool = {};
    state.items.forEach(function (it) {
      var b = pool[it.m] || (pool[it.m] = { rating: [], review: [], disc: [] });
      if (it.rating > 0) b.rating.push(it.rating);
      if (it.reviews > 0) b.review.push(it.reviews);
      if (it.discount > 0) b.disc.push(it.discount);
    });
    var pct = {};
    Object.keys(pool).forEach(function (k) {
      pct[k] = {
        rating: pctMaker(pool[k].rating),
        review: pctMaker(pool[k].review),
        disc: pctMaker(pool[k].disc)
      };
    });
    function pctOf(mall, kind, v) {
      var t = pct[mall];
      return t && t[kind] ? t[kind](v) : 0;
    }

    /* 2) 점수 = 몰 내 순위 + (몰 안 백분위로 환산한 평점·후기·할인) + 급상승·가격 내림 */
    state.items.forEach(function (it) {
      var caps = state.caps[it.m] || {};
      var parts = [], got = 0;

      var rankPct = it.rankN > 1 ? (it.rankN - it.rank) / (it.rankN - 1) : 1;
      rankPct = clamp(rankPct, 0, 1);
      parts.push({ k: "rank", label: "몰 내 순위", got: W.rank * rankPct, max: W.rank, on: true, note: it.rank + "위 / " + it.rankN + "개" });

      if (caps.rating) {
        var rp = pctOf(it.m, "rating", it.rating);
        parts.push({ k: "rating", label: "평점", got: W.rating * rp, max: W.rating, on: true, note: it.rating > 0 ? it.rating.toFixed(1) + "점 · " + pctNote(rp) : "평점 없음" });
      } else {
        parts.push({ k: "rating", label: "평점", got: W.rating * NEUTRAL, max: W.rating, on: true, neutral: true, note: "이 몰은 평점을 공개하지 않아 중립값(50%) 적용" });
      }

      if (caps.review) {
        var vp = pctOf(it.m, "review", it.reviews);
        parts.push({ k: "review", label: "후기 수", got: W.review * vp, max: W.review, on: true, note: it.reviews > 0 ? fmt(it.reviews) + "개 · " + pctNote(vp) : "후기 없음" });
      } else {
        parts.push({ k: "review", label: "후기 수", got: W.review * NEUTRAL, max: W.review, on: true, neutral: true, note: "이 몰은 후기 수를 공개하지 않아 중립값(50%) 적용" });
      }

      if (caps.change) {
        var riseVal = (it.delta != null && it.delta > 0) ? it.delta * 5 : it.rise;
        var gp = riseVal > 0 ? clamp(Math.log10(1 + riseVal) / Math.log10(501), 0, 1) : 0;
        var gnote = "변동 없음";
        if (it.delta != null && it.delta > 0) gnote = "전일 대비 ▲" + it.delta + "계단";
        else if (it.rise > 0) gnote = "급상승폭 +" + it.rise;
        if (!riseVal && it.isNew) { gp = 0.5; gnote = "NEW 신규 진입"; }
        parts.push({ k: "rise", label: "급상승·신규", got: W.rise * gp, max: W.rise, on: true, note: gnote });
      } else {
        parts.push({ k: "rise", label: "급상승·신규", got: W.rise * NEUTRAL, max: W.rise, on: true, neutral: true, note: "이 몰은 순위 변동을 공개하지 않아 중립값(50%) 적용" });
      }

      if (caps.disc) {
        var dp = pctOf(it.m, "disc", it.discount);
        parts.push({ k: "disc", label: "할인율", got: W.disc * dp, max: W.disc, on: true, note: it.discount > 0 ? it.discount + "% 할인 · " + pctNote(dp) : "할인 없음" });
      } else {
        parts.push({ k: "disc", label: "할인율", got: W.disc * NEUTRAL, max: W.disc, on: true, neutral: true, note: "이 몰은 할인율을 공개하지 않아 중립값(50%) 적용" });
      }

      var ch = null;
      if (caps.drop) {
        ch = priceChange(it.m, it.id);
        var down = !!(ch && ch.diff < 0 && ch.isToday);
        var pnote = !ch ? "가격 기록 없음" : (ch.diff < 0 ? (ch.isToday ? "오늘 " + fmt(-ch.diff) + "원 내림" : "최근 기록 " + fmt(-ch.diff) + "원 내림") : (ch.diff > 0 ? "가격 올라 있음" : "변동 없음"));
        parts.push({ k: "drop", label: "오늘 가격 내림", got: down ? W.drop : 0, max: W.drop, on: true, note: pnote });
      } else {
        parts.push({ k: "drop", label: "오늘 가격 내림", got: W.drop * NEUTRAL, max: W.drop, on: true, neutral: true, note: "가격 기록이 하루치뿐이라 중립값(50%) 적용" });
      }

      parts.forEach(function (p) { got += p.got; });
      it.priceChange = ch;
      it.parts = parts;
      it.score = clamp(got, 0, 100);
      it.maxTotal = 100;
      it.gotTotal = it.score;
    });
  }

  /* ══ 렌더: 공통 ═════════════════════════ */
  /* 빌드가 total.html 안에 넣어 둔 '있는 페이지' 목록(rkPageLinks). 목록에 있는 상품에만
     '가격 기록'·'몰별 비교'를 단다 — 페이지가 없는 상품에는 링크를 만들지 않는다(404 방지). */
  var PAGE_LINKS = null;
  function pageLinks() {
    if (PAGE_LINKS) return PAGE_LINKS;
    PAGE_LINKS = {};
    var node = document.getElementById("rkPageLinks");
    if (node) {
      try { PAGE_LINKS = JSON.parse(node.textContent) || {}; } catch (e) { PAGE_LINKS = {}; }
    }
    return PAGE_LINKS;
  }
  function goLinksHTML(it) {
    var paths = pageLinks()[it.m + ":" + it.id];
    if (!paths || !paths.length) return "";
    return '<p class="rk-go-row">' + paths.map(function (path) {
      var label = path.indexOf("item/") === 0 ? "가격 기록" : "몰별 비교";
      return '<a class="rk-go" href="' + esc(path) + '">' + label + "</a>";
    }).join("") + "</p>";
  }
  function detailHash(it) {
    return "./#m=" + encodeURIComponent(it.m) + "&t=" + encodeURIComponent(it.tabKey) + "&p=" + encodeURIComponent(it.id);
  }
  /* 순위 변동은 몰이 공개한 값이 명확한 경우(화해 전일 대비 등)만 보여주고,
     다이소의 급상승폭처럼 단위가 다른 값은 점수 근거 시트에서 설명합니다. */
  function deltaHTML(it) {
    if (it.delta != null && it.delta !== 0) {
      return it.delta > 0
        ? '<span class="lb-delta up" title="전일 대비 순위 상승" aria-label="' + esc(it.delta + "계단 상승") + '">▲' + it.delta + "</span>"
        : '<span class="lb-delta down" title="전일 대비 순위 하락" aria-label="' + esc((-it.delta) + "계단 하락") + '">▼' + (-it.delta) + "</span>";
    }
    if (it.isNew) return '<span class="lb-delta new">NEW</span>';
    return '<span class="lb-delta same">–</span>';
  }
  function unitBadgeHTML(it) {
    if (!it.unit || !it.unit.badges.length) return "";
    var b = it.unit.badges[0];
    return '<span class="unit-badge">' + esc(b.label) + " " + won(b.value) + "</span>";
  }
  function priceHTML(it) {
    if (it.vehicle) {
      return '<b>' + esc(it.metric || "판매 실적") + "</b>";
    }
    var bits = [];
    bits.push("<b>" + won(it.price) + "</b>");
    if (it.discount > 0) {
      bits.push('<span class="lb-wasline"><span class="disc">' + it.discount + '%</span>' +
        (it.basePrice > it.price ? '<span class="was">' + fmt(it.basePrice) + "원</span>" : "") + "</span>");
    } else if (it.basePrice > it.price) {
      bits.push('<span class="lb-wasline"><span class="was">' + fmt(it.basePrice) + "원</span></span>");
    }
    return bits.join("");
  }

  /* ══ 렌더: 히어로 통계 ═══════════════════ */
  function renderStats() {
    var idx = state.index;
    var box = el.totStats;
    if (!box || !idx) return;
    /* 자동차 2개 브랜드는 TOP 100에서 빠지므로 '쇼핑몰' 수는 차량 상품이 있는 몰을 뺀다 */
    var cats = {};
    state.items.forEach(function (it) { if (!it.vehicle) cats[it.m] = 1; });
    if (!Object.keys(cats).length) (idx.malls || []).forEach(function (m) { cats[m.key] = 1; });
    var total = state.items.length;
    box.innerHTML =
      '<div class="tot-stat"><b>' + Object.keys(cats).length + "개</b><span>쇼핑몰</span></div>" +
      '<div class="tot-stat"><b>' + fmt(total) + "개</b><span>랭킹 상품</span></div>" +
      '<div class="tot-stat"><b>' + esc(idx.updatedLabel || "–") + "</b><span>기준 (매일 아침 8시쯤 갱신)</span></div>";
    if (el.updatedLabel) el.updatedLabel.textContent = idx.updatedLabel || "";
    if (el.footUpdated) el.footUpdated.textContent = idx.updatedLabel || "–";
  }

  /* ══ 렌더: 필터 UI ═══════════════════════ */
  function themeCounts() {
    var c = {};
    state.items.forEach(function (it) { c[it.theme] = (c[it.theme] || 0) + 1; });
    return c;
  }
  function renderThemeChips() {
    if (!el.themeChips) return;
    var counts = themeCounts();
    var html = THEMES.map(function (t) {
      var n = t.key === "all" ? state.items.filter(function (it) { return !it.vehicle; }).length : (counts[t.key] || 0);
      if (t.key !== "all" && !n) return "";
      return '<button class="chip' + (state.theme === t.key ? " is-on" : "") + '" type="button" data-theme="' + t.key + '"' +
        ' aria-pressed="' + (state.theme === t.key) + '">' + esc(t.label) + '<span class="n">' + fmt(n) + "</span></button>";
    }).join("");
    el.themeChips.innerHTML = html;
  }

  var PRESETS = [
    { key: "", label: "전체" },
    { key: "under3000", label: "3,000원 이하" },
    { key: "under5000", label: "5,000원 이하" },
    { key: "unit", label: "단위가격 최저" },
    { key: "trust", label: "평점 4.8+ · 리뷰 500+" },
    { key: "drop", label: "오늘 가격 내림" },
    { key: "rankup", label: "어제보다 순위↑" }
  ];

  function passTheme(it) { return state.theme === "all" || it.theme === state.theme; }
  function passPresetKey(it, key) {
    switch (key) {
      case "under3000": return it.price > 0 && it.price <= 3000;
      case "under5000": return it.price > 0 && it.price <= 5000;
      case "unit": return !!(it.unit && it.unit.badges.length);
      case "trust": return it.rating >= 4.8 && it.reviews >= 500;
      case "drop": return !!(it.priceChange && it.priceChange.diff < 0 && it.priceChange.isToday);
      case "rankup": return (it.delta != null && it.delta > 0) || it.rise > 0;
      default: return true;
    }
  }
  function passPreset(it) { return passPresetKey(it, state.preset); }

  function renderPresets() {
    if (!el.presets) return;
    var counts = {};
    PRESETS.forEach(function (p) { counts[p.key] = 0; });
    state.items.forEach(function (it) {
      if (it.vehicle) return;
      if (!passTheme(it)) return;
      PRESETS.forEach(function (p) {
        if (passPresetKey(it, p.key)) counts[p.key]++;
      });
    });
    el.presets.innerHTML = PRESETS.map(function (p) {
      return '<button class="pr' + (state.preset === p.key ? " is-on" : "") + '" type="button" data-preset="' + p.key + '"' +
        ' aria-pressed="' + (state.preset === p.key) + '">' + esc(p.label) + '<span class="n">' + fmt(counts[p.key]) + "</span></button>";
    }).join("");
  }

  function sortItems(arr) {
    var sort = state.sort;
    var copy = arr.slice();
    if (sort === "price") {
      copy = copy.filter(function (it) { return it.price > 0; });
      copy.sort(function (a, b) { return a.price - b.price; });
    } else if (sort === "discount") {
      copy = copy.filter(function (it) { return it.discount > 0; });
      copy.sort(function (a, b) { return b.discount - a.discount || b.score - a.score; });
    } else if (sort === "unit") {
      copy = copy.filter(function (it) { return it.unit && it.unit.badges.length; });
      copy.sort(function (a, b) {
        var av = a.unit.badges[0].value, bv = b.unit.badges[0].value;
        return av - bv || a.price - b.price;
      });
    } else if (sort === "review") {
      copy = copy.filter(function (it) { return it.reviews > 0; });
      copy.sort(function (a, b) { return b.reviews - a.reviews || b.rating - a.rating; });
    } else {
      copy.sort(function (a, b) { return b.score - a.score || a.rank - b.rank; });
    }
    return copy;
  }

  var SORT_NOTE = {
    score: "통합 점수순입니다. 점수 숫자를 누르면 그 상품의 계산 근거를 볼 수 있어요. (몰 상한을 켜면 한 몰이 이어지지 않게 섞기 때문에 바로 위 행보다 점수가 높은 경우가 있어요.)",
    price: "가격이 공개된 상품만 낮은 가격순으로 정렬했습니다. 차량처럼 가격 대신 판매 대수로 공개되는 상품은 빠집니다.",
    discount: "각 몰이 화면에 표시한 실제 할인율이 있는 상품만 모았습니다. 할인율을 표시하지 않는 몰은 빠집니다.",
    unit: "상품명에 적힌 용량·수량으로 계산한 단위가격(100g·100ml·1개당)이 낮은 순입니다. 단위 종류가 다르면 참고용으로만 보세요.",
    review: "후기 수가 공개된 상품만 후기 많은순으로 정렬했습니다."
  };

  /* ── 몰 상한·다양성 재정렬 ────────────────
     같은 몰 상품이 목록을 독차지하지 않게, ① 몰당 개수 상한 → ② 같은 몰이 연속 두 번
     나오지 않도록 다른 몰 상품을 끼워 넣는 순서로 정리합니다. */
  function capPerMall(list, cap) {
    var counts = {}, out = [];
    for (var i = 0; i < list.length; i++) {
      var k = list[i].m;
      var c = counts[k] || 0;
      if (c >= cap) continue;
      counts[k] = c + 1;
      out.push(list[i]);
    }
    return out;
  }
  function interleave(list) {
    var pool = list.slice(), out = [], last = null;
    while (pool.length) {
      var pick = 0;
      if (last) {
        for (var i = 0; i < pool.length; i++) {
          if (pool[i].m !== last) { pick = i; break; }
        }
      }
      var it = pool.splice(pick, 1)[0];
      out.push(it);
      last = it.m;
    }
    return out;
  }
  /* 목록 하나를 만들 때 쓰는 공통 규칙: 점수순 → (상한 적용) → 몰 번갈기 */
  function rankRows(list, n, cap, capped) {
    var sorted = sortItems(list);
    if (!capped) return sorted.slice(0, n);
    return interleave(capPerMall(sorted, cap).slice(0, n));
  }
  /* 상한을 적용하는 조건: 통합점수순 + 카테고리·퀵필터를 걸지 않은 전체 보기 + 토글이 켜져 있음 */
  function capsApply() {
    return state.capOn && state.sort === "score" && state.theme === "all" && !state.preset;
  }

  function renderList() {
    if (!el.lbList) return;
    var filtered = state.items.filter(function (it) { return !it.vehicle && passTheme(it) && passPreset(it); });
    var capped = capsApply();
    var rows = rankRows(filtered, TOP_N, CAP_TOP100, capped);

    el.listCount.textContent = fmt(rows.length) + "개";
    var desc = [];
    var t = THEMES.filter(function (x) { return x.key === state.theme; })[0];
    if (t && t.key !== "all") desc.push(t.label);
    if (state.preset) {
      var p = PRESETS.filter(function (x) { return x.key === state.preset; })[0];
      if (p) desc.push(p.label);
    }
    if (state.sort === "score") desc.push(capped ? "몰당 최대 " + CAP_TOP100 + "개" : "몰 상한 없이 순수 점수순");
    desc.push(filtered.length > TOP_N
      ? "조건에 맞는 " + fmt(filtered.length) + "개 중 상위 " + fmt(rows.length) + "개"
      : "조건에 맞는 " + fmt(filtered.length) + "개");
    el.listDesc.textContent = desc.join(" · ");
    if (el.capToggle) { el.capToggle.checked = !state.capOn; }

    if (el.sortNote) {
      var extra = "";
      if (state.sort !== "score") extra = " (총 " + fmt(filtered.length) + "개 중 정렬 가능한 " + fmt(sorted.length) + "개)";
      el.sortNote.hidden = false;
      el.sortNote.textContent = (SORT_NOTE[state.sort] || "") + extra;
    }
    if (el.sortSel) el.sortSel.value = state.sort;

    if (!rows.length) {
      el.lbList.innerHTML = "";
      el.lbEmpty.hidden = false;
      return;
    }
    el.lbEmpty.hidden = true;
    el.lbList.innerHTML = rows.map(function (it, i) { return rowHTML(it, i); }).join("");
  }

  function rowHTML(it, i) {
    var sig = signalOf(it);
    var sub = [];
    if (it.rating > 0 && it.reviews > 0) sub.push("★ " + it.rating.toFixed(1) + " · 후기 " + fmt(it.reviews));
    else if (it.reviews > 0) sub.push("후기 " + fmt(it.reviews));
    else if (it.rating > 0) sub.push("★ " + it.rating.toFixed(1));
    sub.push(esc(it.ml) + " " + esc(it.tabLabel) + " " + it.rank + "위");
    var unit = unitBadgeHTML(it);
    var img = it.image
      ? '<img src="' + esc(it.image) + '" alt="" loading="lazy" decoding="async" onerror="this.remove()">'
      : "";
    return '<li class="lb-row" data-key="' + esc(it.key) + '">' +
      '<div class="lb-rank' + (i < 3 ? " top" : "") + '"><b>' + (i + 1) + "</b>" + deltaHTML(it) + "</div>" +
      '<a class="lb-thumb" href="' + esc(detailHash(it)) + '" aria-label="' + esc(it.name + " 상세 보기") + '">' + img + "</a>" +
      '<div class="lb-main">' +
        '<div class="lb-tags"><span class="lb-mall">' + esc(it.emoji) + " " + esc(it.ml) + "</span>" +
          (it.catText ? '<span class="lb-cat">' + esc(it.catText) + "</span>" : "") + "</div>" +
        '<a class="lb-name" href="' + esc(detailHash(it)) + '">' + esc(it.name) + "</a>" +
        '<div class="lb-sub">' + sub.join('<span class="sep">·</span>') + (unit ? " " + unit : "") +
          (sig ? '<span class="sep">·</span><span class="st">' + signalShort(sig) + "</span>" : "") +
        "</div>" + goLinksHTML(it) +
      "</div>" +
      '<div class="lb-meta">' +
        '<div class="lb-price">' + priceHTML(it) + "</div>" +
        '<button class="lb-score" type="button" data-score="' + esc(it.key) + '" title="통합 점수 근거 보기" aria-label="통합 점수 ' + it.score.toFixed(1) + '점, 근거 보기">' +
          "<b>" + it.score.toFixed(1) + "</b><span>통합점수</span></button>" +
        '<span class="lb-conf' + (metricCount(it) <= 3 ? " low" : "") + '" title="6개 지표 중 이 몰이 실제로 공개한 지표 수. 나머지는 중립값(50%)">지표 ' + metricCount(it) + "/6</span>" +
        '<div class="lb-acts">' +
          (it.url ? '<a class="lb-ico" href="' + esc(it.url) + '" target="_blank" rel="noopener noreferrer" title="공식몰에서 보기" aria-label="' + esc(it.ml + " 공식몰에서 보기") + '">↗</a>' : "") +
          '<button class="lb-ico" type="button" data-cmp="' + esc(it.key) + '" title="다른 몰 대체템 비교" aria-label="다른 몰 대체템 비교">⚖️</button>' +
        "</div>" +
      "</div>" +
    "</li>";
  }

  /* ══ 렌더: TOP 20 ═════════════════════════
     갱신 때 HTML에 미리 넣어 둔 블록(검색엔진·JS 꺼진 환경용)을 실제 자료로 다시 그립니다.
     TOP 20은 몰당 최대 3개 + 같은 몰 연속 배치 없음 규칙을 씁니다. */
  function renderTop20() {
    var box = document.getElementById("totalStatic");
    if (!box || !state.index || !state.items.length) return;
    var pool = state.items.filter(function (it) { return !it.vehicle; });
    var sorted = pool.slice().sort(function (a, b) { return b.score - a.score || a.rank - b.rank; });
    var rows = state.capOn
      ? interleave(capPerMall(sorted, CAP_TOP20).slice(0, 20))
      : sorted.slice(0, 20);
    var ol = box.querySelector(".ts-list");
    if (ol) ol.innerHTML = rows.map(top20RowHTML).join("");
    var small = box.querySelector("#tsTitle small");
    if (small && state.index.updatedLabel) small.textContent = state.index.updatedLabel + " 기준";
    var note = box.querySelector(".ts-note");
    if (note) {
      note.textContent = (state.capOn
        ? "몰당 최대 " + CAP_TOP20 + "개로 제한하고 같은 몰이 연속 나오지 않게 섞은 "
        : "몰 상한 없이 순수 점수로만 줄 세운 ") +
        "TOP 20입니다. " + (state.capOn ? "섞은 순서라 바로 아래 행보다 점수가 높을 수 있어요. " : "") +
        "\"지표 n/6\"은 그 몰이 실제로 공개한 지표 수예요.";
    }
    var kingsStatic = document.getElementById("tsKingsStatic");
    if (kingsStatic) kingsStatic.remove();
  }

  function top20RowHTML(it, i) {
    var sub = [];
    if (it.rating > 0 && it.reviews > 0) sub.push("★ " + it.rating.toFixed(1) + " · 후기 " + fmt(it.reviews));
    else if (it.reviews > 0) sub.push("후기 " + fmt(it.reviews));
    else if (it.rating > 0) sub.push("★ " + it.rating.toFixed(1));
    sub.push(esc(it.ml) + " " + esc(it.tabLabel) + " " + it.rank + "위");
    var link = (it.url && /^https:/i.test(it.url)) ? it.url : detailHash(it);
    var img = it.image
      ? '<img src="' + esc(it.image) + '" alt="" width="48" height="48" loading="lazy" decoding="async" onerror="this.parentNode.remove()">'
      : "";
    return '<li><span class="ts-no">' + (i + 1) + "</span>" +
      '<span class="ts-thumb">' + img + "</span>" +
      '<div class="ts-main"><p class="ts-name"><a href="' + esc(link) + '" rel="noreferrer">' + esc(it.name) + "</a></p>" +
        '<p class="ts-sub">' + sub.join('<span class="sep">·</span>') + "</p>" + goLinksHTML(it) + "</div>" +
      '<div class="ts-meta"><b>' + (it.vehicle ? esc(it.metric || "판매 실적") : won(it.price)) + "</b>" +
        "<span>" + it.score.toFixed(1) + "점 · 지표 " + metricCount(it) + "/6</span></div></li>";
  }

  /* 중립값(50%)이 아닌, 몰이 실제로 공개한 지표 수 */
  function metricCount(it) {
    return (it.parts || []).filter(function (p) { return !p.neutral; }).length;
  }

  function signalShort(s) {
    if (!s) return "";
    if (s.days < 2) return "가격 기록 1일차";
    if (!s.varies) return "가격 변동 없음";
    if (s.cur <= s.min) return "🟢 관측 최저가";
    if (s.cur < s.avg) return "🟢 평균가보다 " + Math.round((s.avg - s.cur) / s.avg * 100) + "% 저렴";
    if (s.cur > s.avg) return "🟠 평균가보다 " + Math.round((s.cur - s.avg) / s.avg * 100) + "% 높음";
    return "평균가와 같음";
  }
  function signalOf(it) {
    if (!state.hist[it.m]) return null;
    return signalStats(it.m, it.id);
  }

  /* ══ 렌더: 왕중왕전 ═══════════════════════ */
  function renderKings() {
    if (!el.kingsBoard) return;
    var idx = state.index;
    var cards = [];
    (idx.malls || []).forEach(function (mm) {
      var d = state.malls[mm.key];
      if (!d) return;
      var tabs = d.tabs || {};
      var firstKey = Object.keys(tabs)[0];
      var tab = tabs[firstKey];
      if (!tab) return;
      var no1 = (tab.items || []).filter(function (x) { return num(x.rank) === 1; })[0] || (tab.items || [])[0];
      if (!no1) return;
      var it = state.byKey[mm.key + ":" + String(no1.id)];
      if (!it) return;
      cards.push({ it: it, mall: mm, tab: tab });
    });
    if (!cards.length) { el.kingsBoard.innerHTML = ""; return; }
    el.kingsBoard.innerHTML = cards.map(function (c) {
      var it = c.it, sig = signalOf(it);
      var img = it.image ? '<img src="' + esc(it.image) + '" alt="" loading="lazy" decoding="async" onerror="this.remove()">' : "";
      var meta = [];
      if (it.rating > 0 && it.reviews > 0) meta.push("★ " + it.rating.toFixed(1) + " · 후기 " + fmt(it.reviews));
      else if (it.reviews > 0) meta.push("후기 " + fmt(it.reviews));
      else if (it.rating > 0) meta.push("★ " + it.rating.toFixed(1));
      else meta.push("평점 미공개");
      return '<article class="king">' +
        '<div class="king-top"><span class="king-mall">' + esc(it.emoji) + " " + esc(it.ml) + "</span>" +
          '<span class="king-no">' + esc(c.tab.label || "1위") + " 1위</span></div>" +
        '<a class="king-thumb" href="' + esc(detailHash(it)) + '" aria-label="' + esc(it.name + " 상세 보기") + '">' + img + "</a>" +
        '<a class="king-name" href="' + esc(detailHash(it)) + '">' + esc(it.name) + "</a>" +
        '<div class="king-price">' + priceHTML(it) + "</div>" +
        '<div class="king-meta">' + meta.map(esc).join('<span class="sep">·</span>') + (unitBadgeHTML(it) ? " " + unitBadgeHTML(it) : "") + "</div>" +
        '<div class="king-sig">' + (it.vehicle ? '<span class="sig-badge neutral">' + esc(it.metric || "판매 실적 기준") + " · 가격 미공개</span>" : signalBadgeHTML(sig)) + "</div>" +
        '<div class="king-links">' +
          (it.url ? '<a href="' + esc(it.url) + '" target="_blank" rel="noopener noreferrer">공식몰 ↗</a>' : "") +
          '<button type="button" data-cmp="' + esc(it.key) + '">⚖️ 비교</button>' +
        "</div>" +
      "</article>";
    }).join("");
  }

  /* ══ 같은 품목(키워드) 매칭 ═══════════════
     상품명에 실제로 붙은 품목 낱말로만 묶습니다. 몰마다 부르는 이름이 달라
     (시트팩·마스크팩 등) 아래 사전에 같은 품목의 여러 이름을 함께 적었습니다. */
  var CONCEPTS = [
    { name: "마스크팩", keys: ["마스크팩", "마스크시트", "시트팩", "페이셜팩", "시트마스크"] },
    { name: "물티슈", keys: ["물티슈"] },
    { name: "화장지", keys: ["화장지", "두루마리"] },
    { name: "키친타월", keys: ["키친타월", "키친타올"] },
    { name: "미용티슈", keys: ["미용티슈", "각티슈"] },
    { name: "칫솔", keys: ["칫솔"] },
    { name: "치약", keys: ["치약"] },
    { name: "세탁세제", keys: ["세탁세제", "액체세제"] },
    { name: "주방세제", keys: ["주방세제", "설거지"] },
    { name: "섬유유연제", keys: ["섬유유연제"] },
    { name: "수세미", keys: ["수세미"] },
    { name: "행주", keys: ["행주"] },
    { name: "제습제", keys: ["제습제", "습기제거"] },
    { name: "디퓨저", keys: ["디퓨저"] },
    { name: "방향제", keys: ["방향제", "탈취제"] },
    { name: "밀폐용기", keys: ["밀폐용기", "밀폐", "찬통"] },
    { name: "텀블러", keys: ["텀블러", "보온병"] },
    { name: "종이컵", keys: ["종이컵"] },
    { name: "프라이팬", keys: ["프라이팬"] },
    { name: "냄비", keys: ["냄비"] },
    { name: "지퍼백", keys: ["지퍼백"] },
    { name: "비닐봉투", keys: ["비닐봉투", "비닐봉지"] },
    { name: "테이프", keys: ["테이프"] },
    { name: "휴지통", keys: ["휴지통", "쓰레기통"] },
    { name: "옷걸이", keys: ["옷걸이"] },
    { name: "후크", keys: ["후크"] },
    { name: "아이스팩", keys: ["아이스팩", "보냉팩"] },
    { name: "핸드크림", keys: ["핸드크림"] },
    { name: "로션", keys: ["로션"] },
    { name: "립밤", keys: ["립밤", "립스틱", "틴트"] },
    { name: "선크림", keys: ["선크림", "선스틱"] },
    { name: "샴푸", keys: ["샴푸"] },
    { name: "바디워시", keys: ["바디워시", "바디클렌저"] },
    { name: "건전지", keys: ["건전지", "배터리"] },
    { name: "우산", keys: ["우산", "양산"] },
    { name: "장갑", keys: ["장갑"] },
    { name: "양말", keys: ["양말", "삭스"] },
    { name: "수납함", keys: ["수납함", "정리함", "리빙박스"] },
    { name: "세럼", keys: ["세럼", "앰플"] },
    { name: "클렌징", keys: ["클렌징폼", "폼클렌저", "클렌징"] },
    { name: "생리대", keys: ["생리대", "오버나이트"] }
  ];
  var CONCEPT_BY_KEY = (function () {
    var m = {};
    CONCEPTS.forEach(function (c) {
      c.keys.forEach(function (k) { m[k] = c.name; });
    });
    return m;
  })();

  function nameTokens(name) {
    var s = String(name || "").toLowerCase()
      .replace(/\[[^\]]*\]/g, " ")
      .replace(/\([^)]*\)/g, " ")
      .replace(/<[^>]*>/g, " ")
      .replace(/&[a-z]+;/g, " ")
      .replace(/[^0-9a-z가-힣]+/g, " ");
    var seen = {}, out = [];
    s.split(" ").forEach(function (w) {
      if (!w || w.length < 2) return;
      if (/[0-9]/.test(w)) return;
      if (seen[w]) return;
      seen[w] = 1;
      out.push(w);
    });
    return out;
  }
  function tokenHasKey(tokens, key) {
    for (var i = 0; i < tokens.length; i++) {
      var t = tokens[i];
      if (t === key) return key;
      if (t.length > key.length && t.length - key.length <= 2 && t.indexOf(key) === 0) return key;
    }
    return "";
  }
  function conceptOf(it) {
    if (it.concept !== undefined) return it.concept;
    it.nt = it.nt || nameTokens(it.name);
    var found = "";
    for (var i = 0; i < CONCEPTS.length && !found; i++) {
      for (var j = 0; j < CONCEPTS[i].keys.length; j++) {
        if (tokenHasKey(it.nt, CONCEPTS[i].keys[j])) { found = CONCEPTS[i].name; break; }
      }
    }
    it.concept = found;
    return found;
  }
  /* 같은 품목의 다른 몰 상품 — 몰마다 1개, 기준 상품과 같은 대분류를 먼저 */
  function conceptPeers(base, concept, limit) {
    limit = limit || 6;
    var best = {};
    for (var i = 0; i < state.items.length; i++) {
      var c = state.items[i];
      if (c.m === base.m || c.price <= 0) continue;
      if (conceptOf(c) !== concept) continue;
      if (c.mallCat === "book" || c.mallCat === "auto") continue;
      var sameCat = (base.cat && c.cat === base.cat) ? 1 : 0;
      var cur = best[c.m];
      if (!cur || sameCat > cur.sameCat || (sameCat === cur.sameCat && c.price < cur.item.price)) {
        best[c.m] = { item: c, sameCat: sameCat, keyword: tokenHasBase(c, base) || concept };
      }
    }
    return Object.keys(best).map(function (k) { return best[k]; }).sort(function (a, b) {
      return b.sameCat - a.sameCat || a.item.price - b.item.price;
    }).slice(0, limit);
  }
  function tokenHasBase(cand, base) {
    for (var i = 0; i < base.nt.length; i++) {
      if (tokenHasKey(cand.nt || (cand.nt = nameTokens(cand.name)), base.nt[i])) return base.nt[i];
    }
    return "";
  }
  /* 사전에 없는 상품은 이름 낱말이 겹치는 상품으로 (보수적으로) 찾습니다 */
  function keywordPeers(base, limit) {
    limit = limit || 4;
    base.nt = base.nt || nameTokens(base.name);
    var best = {};
    var cands = state.items;
    for (var i = 0; i < cands.length; i++) {
      var c = cands[i];
      if (c.m === base.m || c.price <= 0) continue;
      if (c.mallCat === "book" || c.mallCat === "auto") continue;
      c.nt = c.nt || nameTokens(c.name);
      var matched = [], sum = 0;
      for (var j = 0; j < base.nt.length; j++) {
        var t = base.nt[j];
        if (t.length < 2) continue;
        if (tokenHasKey(c.nt, t)) { matched.push(t); sum += (t.length >= 3 ? 3 : 2); }
      }
      if (!matched.length) continue;
      var bonus = 0;
      if (base.mid && c.mid && base.mid === c.mid && base.mid !== "기타") bonus += 2;
      if (base.cat && c.cat === base.cat) bonus += 1;
      var confident = matched.length >= 2 || (matched[0].length >= 4 && bonus >= 1);
      if (!confident) continue;
      var score = sum + bonus;
      if (!best[c.m] || score > best[c.m].score) best[c.m] = { item: c, score: score, matched: matched, keyword: matched[0] };
    }
    return Object.keys(best).map(function (k) { return best[k]; }).sort(function (a, b) {
      return b.score - a.score || a.item.price - b.item.price;
    }).slice(0, limit);
  }

  /* ══ 렌더: 다이소 vs 다른 몰 ═══════════════ */
  function renderDuel() {
    if (!el.duelList) return;
    var dTab = state.malls.daiso && state.malls.daiso.tabs;
    if (!dTab) {
      el.duelList.innerHTML = '<li class="duel-none">다이소 랭킹을 불러오지 못해 대체템 비교를 만들지 못했어요. 새로고침하면 다시 시도합니다.</li>';
      return;
    }
    var pick = Object.keys(dTab)[0];
    var groups = {};
    state.items.forEach(function (it) {
      if (it.m !== "daiso" || it.tabKey !== pick) return;
      var cp = conceptOf(it);
      if (!cp) return;
      if (!groups[cp] || it.rank < groups[cp].rank) groups[cp] = it;
    });
    var rows = [];
    Object.keys(groups).forEach(function (cp) {
      var base = groups[cp];
      var peers = conceptPeers(base, cp, 1);
      if (!peers.length) return;
      rows.push({ base: base, concept: cp, peer: peers[0].item });
    });
    rows.sort(function (a, b) { return a.base.rank - b.base.rank; });
    rows = rows.slice(0, 8);
    if (!rows.length) {
      el.duelList.innerHTML = '<li class="duel-none">오늘 랭킹에서는 다이소 상품과 같은 품목을 다른 몰에서 찾지 못했어요. 상품 행의 ⚖️ 버튼으로 직접 비교해 보세요.</li>';
      return;
    }
    el.duelList.innerHTML = rows.map(function (r) {
      var b = r.base, c = r.peer;
      var img = b.image ? '<img src="' + esc(b.image) + '" alt="" loading="lazy" decoding="async" onerror="this.remove()">' : "";
      var diff = (b.price > 0 && c.price > 0) ? c.price - b.price : 0;
      var diffTxt = diff === 0 ? "같은 가격" : (diff > 0 ? "+" + fmt(diff) + "원" : fmt(diff) + "원");
      return '<li class="duel">' +
        '<div class="duel-base">' +
          '<a class="duel-thumb" href="' + esc(detailHash(b)) + '" aria-label="' + esc(b.name) + '">' + img + "</a>" +
          '<div class="duel-info"><span class="duel-tag">🛒 다이소 ' + esc(b.tabLabel) + " " + b.rank + "위 · 같은 품목 " + esc(r.concept) + "</span>" +
          '<a class="duel-name" href="' + esc(detailHash(b)) + '">' + esc(b.name) + "</a>" +
          '<p class="duel-price">' + won(b.price) + (unitBadgeHTML(b) ? " · " + unitBadgeHTML(b) : "") + "</p></div>" +
        "</div>" +
        '<div class="duel-alt">' +
          '<span class="duel-alt-tag">' + esc(c.emoji) + " " + esc(c.ml) + " 같은 품목</span>" +
          '<p class="duel-alt-name">' + esc(c.name) + "</p>" +
          '<p class="duel-alt-meta"><b class="' + (diff > 0 ? "up" : (diff < 0 ? "down" : "")) + '">' + won(c.price) + " (" + diffTxt + ")</b>" +
            (unitBadgeHTML(c) ? " · " + unitBadgeHTML(c) : "") + "</p>" +
        "</div>" +
        '<button class="duel-go" type="button" data-cmp="' + esc(b.key) + '">비교 열기</button>' +
      "</li>";
    }).join("");
  }

  /* ══ 시트: 대체템 비교 ═══════════════════ */
  function openCompare(key) {
    var base = state.byKey[key];
    if (!base) return;
    var concept = conceptOf(base);
    var peers = [];
    if (concept) peers = conceptPeers(base, concept, 6);
    var mode = concept ? "concept" : "keyword";
    if (!peers.length) {
      var kw = keywordPeers(base, 4);
      if (kw.length) { peers = kw; mode = "keyword"; } else if (concept) { peers = []; }
    }
    var rows = [{ item: base, base: true }].concat(peers.map(function (p) {
      return { item: p.item, base: false, matched: p.matched || [], keyword: p.keyword || concept };
    }));
    var cheapest = null, unitBest = null;
    var baseLabel = (base.unit && base.unit.badges[0]) ? base.unit.badges[0].label : "";
    rows.forEach(function (r) {
      var it = r.item;
      if (it.price <= 0) return;
      if (!cheapest || it.price < cheapest.price) cheapest = it;
      var u = it.unit && it.unit.badges[0];
      if (u && u.label === baseLabel && (unitBest === null || u.value < unitBest.value)) {
        unitBest = { value: u.value, item: it };
      }
    });

    var baseImg = base.image ? '<img src="' + esc(base.image) + '" alt="" onerror="this.remove()">' : "";
    var head = '<div class="cmp-base">' +
      '<span class="duel-thumb">' + baseImg + "</span>" +
      "<div><p class=\"cmp-base-name\">" + esc(base.name) + "</p>" +
      '<p class="cmp-base-meta">' + esc(base.emoji) + " " + esc(base.ml) + " · " + esc(base.tabLabel) + " " + base.rank + "위 · <b>" + won(base.price) + "</b>" +
        (unitBadgeHTML(base) ? " · " + unitBadgeHTML(base) : "") + "</p></div></div>";

    var what = concept
      ? '같은 품목 <b>' + esc(concept) + "</b> 상품을 다른 몰에서 모았어요."
      : (peers.length ? "이름 낱말이 겹치는 다른 몰 상품이에요." : "");

    var table = '<div class="cmp-h"><h3>다른 몰의 같은 품목 인기 상품</h3><span>' + (rows.length - 1) + "개</span></div>" +
      (what ? '<p class="cmp-why" style="padding:0 16px 4px">' + what + "</p>" : "") +
      '<div class="cmp-rows"><table class="cmp-table"><thead><tr>' +
        "<th>몰 / 상품</th><th>가격</th><th>단위가격</th><th>평점·후기</th>" +
      "</tr></thead><tbody>" +
      rows.map(function (r) {
        var it = r.item;
        var tags = "";
        if (cheapest && it === cheapest && rows.length > 1) tags += '<span class="cmp-best">최저가</span>';
        if (unitBest && it === unitBest.item && rows.length > 2) tags += '<span class="cmp-best">단위가격</span>';
        var u = it.unit && it.unit.badges[0];
        var rating = (it.rating > 0 && it.reviews > 0) ? "★ " + it.rating.toFixed(1) + " · " + fmt(it.reviews)
          : (it.reviews > 0 ? "후기 " + fmt(it.reviews) : (it.rating > 0 ? "★ " + it.rating.toFixed(1) : "–"));
        var link = it.url || detailHash(it);
        return '<tr' + (r.base ? ' class="is-base"' : "") + ">" +
          '<td class="name"><span class="cmp-mall">' + esc(it.emoji) + " " + esc(it.ml) + "</span><br>" +
            '<a href="' + esc(link) + '"' + (it.url ? ' target="_blank" rel="noopener noreferrer"' : "") + ">" + esc(it.name) + "</a>" + tags + "</td>" +
          '<td class="num">' + won(it.price) + "</td>" +
          '<td class="num">' + (u ? esc(u.label) + " " + won(u.value) : "–") + "</td>" +
          '<td class="num">' + esc(rating) + "</td>" +
        "</tr>";
      }).join("") + "</tbody></table></div>";

    var foot = peers.length
      ? '<p class="cmp-why">같은 상품이 아니라 <b>같은 품목(키워드)</b>으로 묶은 인기 상품입니다. 용량·구성이 다르면 단위가격으로 비교하세요.</p>'
      : '<p class="cmp-why">이 상품과 같은 품목의 다른 몰 인기 상품을 찾지 못했어요. 상품명에 있는 낱말(<b>용량·개수·재질</b>)로 검색하면 더 정확히 찾을 수 있습니다.</p>';

    el.cmpBody.innerHTML = head + table + foot;
    el.cmpGo.href = base.url || detailHash(base);
    el.cmpGo.setAttribute("rel", "noopener noreferrer");
    if (base.url) el.cmpGo.setAttribute("target", "_blank");
    else el.cmpGo.removeAttribute("target");
    el.cmpGo.textContent = base.url ? "기준 상품 공식몰 ↗" : "기준 상품 상세 보기";
    showSheet(el.cmpSheet, el.cmpBackdrop);
  }

  /* ══ 시트: 점수 근거 ═════════════════════ */
  function openScore(key) {
    var it = state.byKey[key];
    if (!it) return;
    var parts = it.parts.map(function (p) {
      var pct = p.max ? clamp(p.got / p.max * 100, 0, 100) : 0;
      return '<div class="sc-part' + (p.neutral ? " off" : "") + '">' +
        '<span class="k">' + esc(p.label) + (p.neutral ? " · 중립값" : "") + "</span>" +
        '<span class="v">' + p.got.toFixed(1) + " / " + p.max + "점</span>" +
        '<span class="sc-bar"><i style="width:' + pct.toFixed(1) + '%"></i></span>' +
        '<span class="k" style="grid-column:1 / -1;font-weight:600;color:var(--muted);font-size:10.5px">' + esc(p.note) + "</span>" +
      "</div>";
    }).join("");
    el.scoreBody.innerHTML =
      '<div class="sc-head"><p class="sc-name">' + esc(it.emoji) + " " + esc(it.ml) + " · " + esc(it.name) + "</p>" +
      '<p class="sc-total"><b>' + it.score.toFixed(1) + "</b><span>통합점수 / 100<br>공개 지표 " + (it.parts.length - it.parts.filter(function (p) { return p.neutral; }).length) + "개 + 중립값 " + it.parts.filter(function (p) { return p.neutral; }).length + "개로 계산</span></p></div>" +
      '<div class="sc-parts">' + parts + "</div>" +
      '<p class="sc-note">몰이 공개하지 않은 항목은 만점의 50%(중립값)로 채워, 공개 항목이 적은 몰이 불리하거나 유리해지지 않게 했습니다. 쿠폰·회원가·배송비는 반영하지 않습니다.</p>';
    showSheet(el.scoreSheet, el.scoreBackdrop);
  }

  /* ══ 시트 공통 ═══════════════════════════ */
  var openSheetEl = null;
  function showSheet(sheet, backdrop) {
    closeSheets();
    backdrop.hidden = false;
    sheet.hidden = false;
    openSheetEl = sheet;
    document.body.classList.add("no-scroll");
    var focusable = sheet.querySelector(".sheet-close");
    if (focusable) focusable.focus({ preventScroll: true });
  }
  function closeSheets() {
    [el.cmpSheet, el.scoreSheet].forEach(function (s) { if (s) s.hidden = true; });
    [el.cmpBackdrop, el.scoreBackdrop].forEach(function (b) { if (b) b.hidden = true; });
    document.body.classList.remove("no-scroll");
    openSheetEl = null;
  }

  /* ══ 이벤트 ═════════════════════════════ */
  function bindEvents() {
    document.addEventListener("click", function (e) {
      var t = e.target;
      if (!t || !t.closest) return;
      var chip = t.closest("[data-theme]");
      if (chip) {
        state.theme = chip.getAttribute("data-theme");
        renderThemeChips();
        renderPresets();
        renderList();
        return;
      }
      var pr = t.closest("[data-preset]");
      if (pr) {
        var key = pr.getAttribute("data-preset");
        state.preset = state.preset === key ? "" : key;
        if (state.preset === "unit") state.sort = "unit";
        renderPresets();
        renderList();
        return;
      }
      var cmp = t.closest("[data-cmp]");
      if (cmp) {
        openCompare(cmp.getAttribute("data-cmp"));
        return;
      }
      var sc = t.closest("[data-score]");
      if (sc) {
        openScore(sc.getAttribute("data-score"));
        return;
      }
      if (t.closest("#cmpClose") || t.closest("#cmpDone") || t.id === "cmpBackdrop") { closeSheets(); return; }
      if (t.closest("#scoreClose") || t.closest("#scoreDone") || t.id === "scoreBackdrop") { closeSheets(); return; }
      if (t.closest("#lbReset")) {
        state.theme = "all"; state.preset = ""; state.sort = "score";
        renderThemeChips(); renderPresets(); renderList();
        return;
      }
      if (t.closest("#toTop")) { window.scrollTo({ top: 0, behavior: "smooth" }); return; }
      var scrollBtn = t.closest("#kingsPrev, #kingsNext");
      if (scrollBtn) {
        var dir = scrollBtn.id === "kingsNext" ? 1 : -1;
        var board = el.kingsBoard;
        if (board) board.scrollBy({ left: dir * Math.max(220, board.clientWidth * 0.8), behavior: "smooth" });
        return;
      }
      if (t.closest("#reloadBtn")) { window.location.reload(); return; }
    });

    if (el.sortSel) {
      el.sortSel.addEventListener("change", function () {
        state.sort = el.sortSel.value;
        renderList();
      });
    }
    if (el.capToggle) {
      el.capToggle.addEventListener("change", function () {
        saveCap(!el.capToggle.checked);
        renderList();
        renderTop20();
      });
    }
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && openSheetEl) closeSheets();
    });

    var toTop = el.toTop;
    if (toTop) {
      window.addEventListener("scroll", function () {
        if (window.scrollY > 600) toTop.classList.add("show");
        else toTop.classList.remove("show");
      }, { passive: true });
    }
  }

  /* ══ 시작 ═══════════════════════════════ */
  function collectEls() {
    ["updatedLabel", "footUpdated", "totStats", "totLoading", "loadingText", "loadingBar",
      "topList", "topSub", "themeChips", "presets", "listCount", "listDesc", "sortSel", "sortNote", "capToggle",
      "lbList", "lbEmpty", "kings", "kingsBoard", "duel", "duelList", "cmpSheet", "cmpBackdrop",
      "cmpBody", "cmpClose", "cmpDone", "cmpGo", "scoreSheet", "scoreBackdrop", "scoreBody",
      "scoreClose", "scoreDone", "toTop", "reloadBtn"].forEach(function (id) {
      el[id] = $(id);
    });
  }

  function boot() {
    collectEls();
    bindEvents();
    loadIndex().then(function (idx) {
      var keys = (idx.malls || []).map(function (m) { return m.key; });
      state.totalMall = keys.length;
      var mallsP = loadAllMalls(keys);
      /* 가격 기록은 쇼핑몰에만 있다(자동차는 가격 대신 판대 대수라 기록 없음 → 404 요청을 만들지 않는다) */
      var histKeys = (idx.malls || []).filter(function (m) { return m.cat !== "auto"; }).map(function (m) { return m.key; });
      var histP = loadHist(histKeys);
      return Promise.all([mallsP, histP]);
    }).then(function () {
      buildItems();
      computeScores();
      if (el.totLoading) el.totLoading.hidden = true;
      /* 갱신 때 HTML에 미리 넣어 둔 TOP 20(검색엔진·JS 꺼진 환경용)은 실제 자료로 다시 그린다.
         몰별 1위·자동차 블록은 아래 #kings 보드가 그리므로 정적 블록에서는 치운다. */
      renderTop20();
      ["topList", "kings", "duel"].forEach(function (id) { if (el[id]) el[id].hidden = false; });
      renderStats();
      renderThemeChips();
      renderPresets();
      renderList();
      renderTop20();
      renderKings();
      renderDuel();
      if (state.failed.length) {
        if (el.topSub) el.topSub.textContent = state.failed.length + "개 몰 데이터를 불러오지 못해 일부 상품이 빠졌어요. 새로고침하면 다시 시도합니다.";
      }
    }).catch(function (err) {
      if (el.loadingText) {
        el.loadingText.innerHTML = "랭킹 데이터를 불러오지 못했어요. <button class=\"btn ghost sm\" type=\"button\" onclick=\"location.reload()\">다시 시도</button>";
      }
      if (el.loadingBar) el.loadingBar.style.width = "0%";
      if (window.console && console.warn) console.warn("[랭킹킹 통합랭킹] 데이터 로드 실패", err);
    });
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
})();
