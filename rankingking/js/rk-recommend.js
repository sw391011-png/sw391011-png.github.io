/* 랭킹킹 PHASE 5 — 기기 안에서만 계산하는 선택형 개인화 추천.
 * 서버로 행동·관심사·찜 기록을 전송하지 않는다. 다른 모듈의 분석 이벤트와도 분리한다.
 */
(function (w, d) {
  "use strict";
  var KEY = "rk_user_prefs", DAY = 86400000, MAX_AGE = 180, MAX_BROWSE_KEYS = 60;
  var MAX_PROFILE_CHARS = 100000;
  var initialized = false, ready = false, lastView = { key: "", at: 0 };
  function map() { return Object.create(null); }
  function validKey(k) {
    return typeof k === "string" && k.length > 0 && k.length <= 180 && !["__proto__", "constructor", "prototype"].includes(k);
  }
  function cleanKey(v) {
    return typeof v === "string" ? v.trim().slice(0, 180) : "";
  }
  function amount(n) { n = Number(n); return Number.isFinite(n) && n > 0 ? Math.min(n, 1000) : 0; }
  function empty(enabled, now) {
    return {
      version: 1, enabled: !!enabled, enabledAt: enabled ? now : null, updatedAt: now,
      viewedMalls: map(), viewedCategories: map(), wishlistMalls: map(),
      reviewedProducts: [], buckets: []
    };
  }
  function readProfile(now) {
    var saved = w.RKUI.read(KEY, null);
    // Legacy/malformed records never silently authorize tracking.
    if (!saved || saved.version !== 1 || saved.enabled !== true) return empty(false, now);
    var p = empty(true, Number(saved.enabledAt) || now);
    p.updatedAt = Number(saved.updatedAt) || now;
    p.reviewedProducts = Array.isArray(saved.reviewedProducts) ?
      Array.from(new Set(saved.reviewedProducts.filter(validKey))).slice(-100) : [];
    p.buckets = [];
    (Array.isArray(saved.buckets) ? saved.buckets : []).forEach(function (b) {
      if (!b || !Number.isInteger(b.day) || b.day > Math.floor(now / DAY) ||
          Math.floor(now / DAY) - b.day >= MAX_AGE) return;
      var item = { day: b.day, malls: map(), categories: map() };
      [["malls", item.malls], ["categories", item.categories]].forEach(function (pair) {
        if (!b[pair[0]] || typeof b[pair[0]] !== "object" || Array.isArray(b[pair[0]])) return;
        Object.entries(b[pair[0]]).filter(function (x) { return validKey(x[0]) && amount(x[1]); })
          .sort(function (a, z) { return amount(z[1]) - amount(a[1]); }).slice(0, MAX_BROWSE_KEYS)
          .forEach(function (x) { pair[1][x[0]] = amount(x[1]); });
      });
      p.buckets.push(item);
    });
    p.buckets.sort(function (a, b) { return a.day - b.day; });
    p.buckets = p.buckets.slice(-MAX_AGE);
    return p;
  }
  function decay(days) {
    return days < 0 || days >= MAX_AGE ? 0 : Math.pow(0.5, Math.floor(days / 30));
  }
  function add(m, k, count) {
    if (validKey(k) && count > 0) m[k] = (m[k] || 0) + count;
  }
  function trim(m, n) {
    return Object.entries(m).sort(function (a, b) { return b[1] - a[1]; }).slice(0, n).reduce(function (out, x) {
      out[x[0]] = Math.round(x[1] * 10000) / 10000; return out;
    }, map());
  }
  function wishlistRows() {
    try {
      var list = w.RKWishlist && w.RKWishlist.list();
      return Array.isArray(list) ? list : [];
    } catch (_) { return []; }
  }
  function recalc(p, now, wishlist) {
    if (!p.enabled) return p;
    var today = Math.floor(now / DAY), malls = map(), cats = map(), wishes = map();
    p.buckets = p.buckets.filter(function (b) { return decay(today - b.day) > 0; });
    p.buckets.forEach(function (b) {
      var factor = decay(today - b.day);
      Object.entries(b.malls || {}).forEach(function (x) { add(malls, x[0], amount(x[1]) * factor); });
      Object.entries(b.categories || {}).forEach(function (x) { add(cats, x[0], amount(x[1]) * factor); });
    });
    var seen = new Set();
    (wishlist || []).forEach(function (item) {
      if (!item || typeof item !== "object") return;
      var mall = cleanKey(item.mall || item.m);
      var id = item.productId || item.i || item.id;
      var key = item.key || (mall && id != null ? mall + ":" + id : "");
      if (!mall && typeof key === "string") mall = key.split(":")[0];
      if (!validKey(mall) || !key || seen.has(key)) return;
      seen.add(key);
      var when = item.addedAt || item.ts;
      var at = typeof when === "number" ? when : Date.parse(when);
      if (!Number.isFinite(at) || at <= 0) at = p.enabledAt || now;
      add(wishes, mall, decay(Math.max(0, Math.floor((now - at) / DAY))));
    });
    p.viewedMalls = trim(malls, MAX_BROWSE_KEYS);
    p.viewedCategories = trim(cats, MAX_BROWSE_KEYS);
    p.wishlistMalls = trim(wishes, MAX_BROWSE_KEYS);
    return p;
  }
  function getProfile(now) {
    now = Number.isFinite(now) ? now : Date.now();
    return recalc(readProfile(now), now, wishlistRows());
  }
  function saveProfile(p, now) {
    p.updatedAt = now;
    recalc(p, now, wishlistRows());
    // Bound this optional cache even when browsing many distinct categories each day.
    // Oldest observations are expendable; preferences for other modules are untouched.
    while (JSON.stringify(p, null, 2).length > MAX_PROFILE_CHARS && p.buckets.length > 1) {
      p.buckets.shift(); recalc(p, now, wishlistRows());
    }
    return w.RKUI.write(KEY, p) !== false;
  }
  function setEnabled(on) {
    var now = Date.now(), prev = readProfile(now);
    if (prev.enabled === !!on) return true;
    // Turning off removes historic interest data; re-enabling starts fresh.
    var ok = saveProfile(empty(!!on, now), now);
    if (!ok) w.RKUI.toast("저장 공간을 확인해주세요.");
    lastView = { key: "", at: 0 };
    render();
    return ok;
  }
  function reset() {
    // Reset also disables tracking so existing wishlist does not immediately refill it.
    return setEnabled(false);
  }
  function categoryOf(product) {
    if (!product) return "";
    var c = product.category;
    return cleanKey(typeof c === "object" && c !== null ? (c.middle || c.large || c.small) : c);
  }
  function recordView(key, now) {
    now = Number.isFinite(now) ? now : Date.now();
    var p = readProfile(now);
    if (!p.enabled || !validKey(key)) return false;
    var product = w.RKData.getProduct(key);
    if (!product) return false;
    // A tap can trigger both inner and outer handlers. Count it just once.
    if (lastView.key === key && now - lastView.at < 1500 && now >= lastView.at) return false;
    lastView = { key: key, at: now };
    var day = Math.floor(now / DAY);
    var bucket = p.buckets.find(function (b) { return b.day === day; });
    if (!bucket) { bucket = { day: day, malls: map(), categories: map() }; p.buckets.push(bucket); }
    add(bucket.malls, cleanKey(product.mall), 1);
    add(bucket.categories, categoryOf(product), 1);
    bucket.malls = trim(bucket.malls, MAX_BROWSE_KEYS);
    bucket.categories = trim(bucket.categories, MAX_BROWSE_KEYS);
    return saveProfile(p, now);
  }
  function recordReview(key, action) {
    var now = Date.now(), p = readProfile(now);
    if (!p.enabled || !validKey(key)) return false;
    p.reviewedProducts = p.reviewedProducts.filter(function (k) { return k !== key; });
    if (action !== "delete" && action !== "remove") p.reviewedProducts.push(key);
    p.reviewedProducts = p.reviewedProducts.slice(-100);
    return saveProfile(p, now);
  }
  function maxCount(m) {
    return Math.max(0, ...Object.values(m || {}).map(amount));
  }
  function relative(m, k, max) {
    return max && validKey(k) && Object.prototype.hasOwnProperty.call(m || {}, k) ? amount(m[k]) / max : 0;
  }
  function recommend(products, profile, limit) {
    if (!profile || !profile.enabled || !Array.isArray(products)) return [];
    var malls = profile.viewedMalls || {}, cats = profile.viewedCategories || {}, wishes = profile.wishlistMalls || {};
    var mMax = maxCount(malls), cMax = maxCount(cats), wMax = maxCount(wishes);
    if (!mMax && !cMax && !wMax) return [];
    var rows = [], seen = new Set(), reviewed = new Set(profile.reviewedProducts || []);
    products.forEach(function (product) {
      if (!product || !validKey(product.key) || seen.has(product.key) || !validKey(product.mall) ||
          !product.name || reviewed.has(product.key) ||
          ["hyundai", "kia", "ott"].includes(product.mall)) return;
      seen.add(product.key);
      var category = categoryOf(product), label = product.mallName || product.mall;
      var factors = [
        { weight: relative(malls, product.mall, mMax) * 0.3, reason: label + " 인기 상품을 자주 보셨어요." },
        { weight: relative(cats, category, cMax) * 0.4, reason: category + " 상품을 자주 보셨어요." },
        { weight: relative(wishes, product.mall, wMax) * 0.3, reason: label + " 상품을 찜하셨어요." }
      ];
      var score = factors.reduce(function (sum, v) { return sum + v.weight; }, 0);
      if (score > 0) {
        factors.sort(function (a, b) { return b.weight - a.weight; });
        rows.push({ product: product, score: score, reason: factors[0].reason });
      }
    });
    return rows.sort(function (a, b) {
      return b.score - a.score ||
        (Number.isFinite(Number(a.product.rank)) && Number(a.product.rank) > 0 ? Number(a.product.rank) : 9999) - (Number.isFinite(Number(b.product.rank)) && Number(b.product.rank) > 0 ? Number(b.product.rank) : 9999) ||
        a.product.key.localeCompare(b.product.key);
    }).slice(0, Math.max(0, Math.min(10, limit == null ? 10 : limit)));
  }
  function card(row) {
    var u = w.RKUI, p = row.product, esc = u.escape;
    var official = u.safeUrl(p.url), url = official || u.safeUrl(p.detailUrl), price = Number(p.price);
    return '<li class="rk-rec-card"><p class="rk-rec-meta">' + esc(p.mallName || p.mall) +
      (Number.isFinite(Number(p.rank)) && Number(p.rank) > 0 ? ' · 수집 순위 ' + esc(p.rank) + '위' : '') + '</p>' +
      '<h3>' + esc(p.name) + '</h3><p class="rk-rec-price">' +
      (Number.isFinite(price) && price > 0 ? (p.currency && p.currency !== 'KRW' ? '환산 표시가 ' : '') + esc(u.won(price)) : '가격 정보 없음') +
      '</p><p class="rk-rec-reason">💡 ' + esc(row.reason) + '</p>' +
      (p.date ? '<p class="rk-rec-date">수집 기준 ' + esc(p.date) + (p.stale ? ' (이전 수집)' : '') + '</p>' : '') +
      (url ? '<a href="' + esc(url) + '" target="_blank" rel="noopener noreferrer" class="rk-rec-link" data-rk-rec-view="' +
        esc(p.key) + '">' + (official ? '공식몰 가격 확인 ↗' : '상품 상세 보기 ↗') + '</a>' : '') + '</li>';
  }
  function render() {
    var el = d.getElementById("recommend-section");
    if (!el || !w.RKUI) return;
    var profile = getProfile(), rows = ready && profile.enabled ? recommend(w.RKData.getProducts(), profile) : [];
    var status;
    if (!profile.enabled) status = '<div class="rk-rec-empty"><strong>상품을 둘러보면 추천이 시작돼요</strong>' +
      '<p>개인화는 선택 사항입니다. 켜면 이 기기에 몰·카테고리 열람 횟수와 현재 찜 상품의 몰만 기억하며, 작성한 리뷰는 상품 ID만 기억해 이미 평가한 상품의 재추천을 줄여요. 서버로 전송하지 않습니다.</p>' +
      '<button type="button" class="rk-rec-btn rk-rec-primary" data-rk-rec-action="enable">개인화 추천 켜기</button></div>';
    else if (!ready) status = '<p class="rk-rec-empty" role="status">최신 랭킹 데이터를 확인하는 중이에요.</p>';
    else if (!rows.length) status = '<div class="rk-rec-empty"><strong>상품을 둘러보면 추천이 시작돼요</strong>' +
      '<p>상품 상세 보기나 찜 활동을 통해 관심사를 알려주세요. 아직 맞춤 추천에 사용할 정보가 없습니다.</p></div>';
    else status = '<ul class="rk-rec-grid" aria-label="개인화 추천 상품">' + rows.map(card).join("") + '</ul>';
    el.innerHTML = '<div class="rk-rec-head"><div><h2>🎯 회원님을 위한 추천</h2><p>회원가입 없이 이용할 수 있는 기기별 추천이에요.</p></div>' +
      (profile.enabled ? '<div class="rk-rec-actions"><span class="rk-rec-on">개인화 켜짐</span>' +
        '<button type="button" class="rk-rec-btn" data-rk-rec-action="disable">관심사 초기화 · 끄기</button></div>' : '') +
      '</div>' + status + '<p class="rk-rec-note">열람 30% · 카테고리 40% · 찜 30%의 상대 관심 점수로 현재 수집 상품을 정렬합니다. ' +
      '30일마다 오래된 기록의 가중치를 절반으로 줄이고 180일 이상 기록은 제외합니다. 실제 가격·재고·혜택은 해당 쇼핑몰에서 확인하세요.</p>';
  }
  function handleClick(e) {
    var button = e.target.closest("[data-rk-rec-action]");
    if (button) {
      if (button.dataset.rkRecAction === "enable") { if (setEnabled(true)) w.RKUI.toast("기기별 개인화 추천을 켰어요."); }
      else { if (reset()) w.RKUI.toast("관심사 기록을 초기화하고 개인화를 껐어요."); }
    }
    var link = e.target.closest("[data-rk-rec-view]");
    if (link) { recordView(link.dataset.rkRecView); }
  }
  function handleWish() {
    var now = Date.now(), p = readProfile(now);
    if (!p.enabled) return;
    saveProfile(p, now); render();
  }
  function init() {
    if (initialized || !d.getElementById("recommend-section")) return;
    initialized = true;
    d.getElementById("recommend-section").addEventListener("click", handleClick);
    d.addEventListener("rk:product-view", function (e) {
      if (recordView(e.detail && e.detail.key)) render();
    });
    d.addEventListener("rk:wishlist-changed", handleWish);
    d.addEventListener("rk:review-changed", function (e) {
      var detail = e.detail || {};
      if (recordReview(detail.key, detail.action)) render();
    });
    w.addEventListener("storage", function (e) { if (e.key === KEY || e.key === "rk_wishlist") render(); });
    d.addEventListener("rk:data-changed", function () { ready = true; render(); });
    var now = Date.now(), profile = readProfile(now);
    if (profile.enabled) saveProfile(profile, now);
    render();
    Promise.resolve(w.RKData.ready()).then(function () { ready = true; render(); })
      .catch(function () { ready = true; render(); });
  }
  w.RKRecommend = {
    init: init, render: render, getProfile: getProfile, recordView: recordView,
    recordReview: recordReview, setEnabled: setEnabled, reset: reset,
    recommend: recommend, decay: decay, recalc: recalc, STORAGE_KEY: KEY
  };
})(window, document);
