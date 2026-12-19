/* 선물 금액 판정소 — 상황별 정적 페이지용 랭킹킹 인기 선물 연동 (읽기 전용)
   gift/s/<slug>/index.html 의 #rkGiftCard[data-sit][data-budget] 를 읽어
   해당 상황 기본 예산 이하의 오늘 인기 상품을 클라이언트에서 불러옵니다.
   실패해도 페이지 본문·판정에는 영향이 없고, 카드만 안내 문구로 바뀝니다. */
(function () {
  "use strict";
  var card = document.getElementById("rkGiftCard");
  var list = document.getElementById("rkGiftList");
  var note = document.getElementById("rkGiftNote");
  if (!card || !list || !note) return;

  var RK_BASE = "../../../rankingking/data/";
  var RK_HOME = "/rankingking/";
  var RK_UTM = "?utm_source=gift&utm_medium=referral&utm_content=static_";
  var MALLS = [
    { key: "kakao", badge: "카카오 선물하기", emoji: "🎁", tab: "ranking" },
    { key: "oliveyoung", badge: "올리브영", emoji: "🧴", tab: "selling" },
    { key: "daiso", badge: "다이소", emoji: "🛒", tab: "daily" },
    { key: "kurly", badge: "마켓컬리", emoji: "🥬", tab: "ranking" },
    { key: "emart", badge: "이마트", emoji: "🟠", tab: "all" }
  ];
  var BONUS = { kakao: 1.5, oliveyoung: 0.6, daiso: 0, kurly: -0.2, emart: -0.4 };
  var SKIP = ["화장지", "휴지", "물티슈", "키친타월", "키친타올", "주방티슈", "세제", "쓰레기", "봉투", "건전지", "생수", "두부", "계란", "달걀", "라면", "즉석밥", "생리대", "기저귀", "리필", "티슈", "고양이", "강아지", "사료", "반려", "배변", "화장솜", "면봉", "치약", "칫솔", "수세미", "행주", "고무장갑", "호일", "이쑤시개", "빨대", "스펀지", "걸레", "대걸레", "섬유유연제", "제습", "탈취", "벌레", "우산"];
  var GIFT_WORDS = ["선물", "세트", "기프트", "케이크", "과일", "한우", "갈비", "홍삼", "비타민", "유산균", "영양", "견과", "꿀", "초콜릿", "쿠키", "커피", "원두", "티백", "향수", "퍼퓸", "디퓨저", "캔들", "핸드크림", "크림", "세럼", "에센스", "립", "틴트", "쿠션", "마스크팩", "선크림", "바디", "샴푸", "헤어", "텀블러", "머그", "보틀", "키링", "파우치", "양말", "머플러", "장갑", "무드등", "가습", "담요", "이불", "와인", "떡", "빵", "꽃", "화분", "목걸이", "귀걸이", "팔찌", "시계", "지갑", "가방", "레고", "퍼즐", "보드게임", "키즈", "아동", "입욕", "배쓰", "홍차", "녹차", "볼펜", "다이어리", "노트", "스티커", "인형", "장난감", "피규어", "블록", "문구"];
  var GROCERY_WORDS = ["선물", "세트", "한우", "과일", "홍삼", "견과", "꿀", "케이크", "초콜릿", "와인", "갈비", "스테이크", "굴비", "참치", "오메가", "유산균", "비타민", "영양", "커피", "원두", "티백", "떡", "빵", "샴페인", "막걸리", "전복", "장어", "안심", "등심", "채끝", "불고기", "치즈", "버터", "대추", "곶감", "사과", "귤", "딸기", "샤인머스캣", "포도", "멜론"];

  var sit = card.getAttribute("data-sit") || "";
  var budget = Number(card.getAttribute("data-budget")) || 0;
  var label = card.getAttribute("data-budget-label") || "";
  var allLink = document.getElementById("rkGiftAll");
  if (allLink) allLink.href = RK_HOME + RK_UTM + encodeURIComponent(sit || "all");
  if (sit) card.setAttribute("data-sit", sit);

  function hasAny(text, words) {
    for (var i = 0; i < words.length; i++) if (text.indexOf(words[i]) >= 0) return true;
    return false;
  }
  function countWords(text, words) {
    var n = 0;
    for (var i = 0; i < words.length; i++) if (text.indexOf(words[i]) >= 0) n++;
    return n;
  }
  function fetchJson(url) {
    var opts = { cache: "default" };
    var ctrl = typeof AbortController !== "undefined" ? new AbortController() : null;
    var timer = ctrl ? setTimeout(function () { try { ctrl.abort(); } catch (e) {} }, 6000) : null;
    if (ctrl) opts.signal = ctrl.signal;
    function done() { if (timer) clearTimeout(timer); }
    return fetch(url, opts).then(function (res) {
      done();
      if (!res.ok) throw new Error("HTTP " + res.status);
      return res.json();
    }, function (err) { done(); throw err; });
  }
  function flatten(meta, d) {
    if (!d || !d.tabs || !d.products || typeof d.products !== "object") return null;
    var tabKey = d.tabs[meta.tab] ? meta.tab : Object.keys(d.tabs)[0];
    if (!tabKey) return null;
    var tab = d.tabs[tabKey] || {}, rows = Array.isArray(tab.items) ? tab.items : [];
    var count = Number(tab.count) || rows.length || 100;
    var out = [];
    rows.forEach(function (row) {
      var id = row && row.id != null ? String(row.id) : "";
      var p = d.products[id];
      var rank = Number(row && row.rank);
      if (!p || typeof p.name !== "string" || typeof p.price !== "number" || !(p.price > 0) || !(rank >= 1)) return;
      var cat = p.category && typeof p.category === "object" ? [p.category.large, p.category.middle, p.category.small].filter(Boolean).join(" ") : "";
      var catText = cat + " " + (p.categoryText || "");
      out.push({
        mall: meta.key, badge: meta.badge, emoji: meta.emoji, tab: tabKey,
        id: id, rank: rank, count: count, name: p.name.replace(/\s+/g, " ").trim(),
        price: p.price, image: typeof p.image === "string" ? p.image : "",
        text: (p.name + " " + catText + " " + (p.summary || "")), cats: catText
      });
    });
    return out.length ? out : null;
  }
  function eligible(x) {
    if (!(x.price > 0) || x.price > budget) return false;
    if (hasAny(x.text, SKIP)) return false;
    if (x.mall === "kurly" || x.mall === "emart") {
      if (!hasAny(x.text, GROCERY_WORDS)) return false;
    }
    if (x.mall === "daiso") {
      if (/청소\/욕실|반려동물|공구\/디지털/.test(x.cats)) return false;
    }
    if (x.mall === "oliveyoung" && x.rank > 30 && !hasAny(x.text, GIFT_WORDS)) return false;
    return true;
  }
  function score(x) {
    var fit = Math.min(1, x.price / budget);
    var rank = 1 - Math.min(x.rank, x.count) / (x.count + 1);
    var gw = countWords(x.text, GIFT_WORDS);
    return rank * 3 + fit * 3 + Math.min(gw, 2) * 1.2 + (BONUS[x.mall] || 0);
  }
  function pick(malls) {
    var strict = [], loose = [], all = [];
    malls.forEach(function (items) {
      items.forEach(function (x) {
        if (x.price > budget) return;
        if (hasAny(x.text, SKIP)) return;
        all.push(x);
        if (eligible(x)) strict.push({ x: x, s: score(x) });
        else loose.push({ x: x, s: score(x) });
      });
    });
    strict.sort(function (a, b) { return b.s - a.s; });
    var out = [], used = {}, per = {};
    function take(row, cap) {
      var k = row.x.mall + ":" + row.x.id;
      if (used[k]) return false;
      if (cap && (per[row.x.mall] || 0) >= 2) return false;
      used[k] = 1; per[row.x.mall] = (per[row.x.mall] || 0) + 1; out.push(row.x); return true;
    }
    strict.forEach(function (row) { if (out.length < 4) take(row, true); });
    if (out.length < 3) strict.forEach(function (row) { if (out.length < 4) take(row, false); });
    if (out.length < 3) {
      loose.sort(function (a, b) { return b.s - a.s; });
      per = {};
      loose.forEach(function (row) { if (out.length < 4) take(row, true); });
    }
    if (out.length < 3) {
      all.sort(function (a, b) { return (a.rank / a.count) - (b.rank / b.count) || b.price - a.price; });
      per = {};
      all.forEach(function (x) {
        if (out.length >= 4) return;
        var k = x.mall + ":" + x.id;
        if (!used[k] && (per[x.mall] || 0) < 2) { used[k] = 1; per[x.mall] = (per[x.mall] || 0) + 1; out.push(x); }
      });
    }
    return out;
  }
  function won(n) { return String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ",") + "원"; }
  function cardEl(x) {
    var li = document.createElement("li");
    li.className = "rk-gift";
    var a = document.createElement("a");
    a.className = "rk-gift-link";
    a.href = RK_HOME + RK_UTM + encodeURIComponent(sit || "all") + "#m=" + encodeURIComponent(x.mall) + "&t=" + encodeURIComponent(x.tab) + "&p=" + encodeURIComponent(x.id);
    a.setAttribute("data-mall", x.mall);
    a.setAttribute("data-id", x.id);
    var thumb = document.createElement("span");
    thumb.className = "rk-thumb";
    var src = "";
    try { var u = new URL(x.image, location.href); if (u.protocol === "https:") src = u.href; } catch (e) {}
    if (src) {
      var img = document.createElement("img");
      img.src = src; img.alt = ""; img.loading = "lazy"; img.decoding = "async"; img.referrerPolicy = "no-referrer";
      img.addEventListener("error", function () {
        var ph = document.createElement("span"); ph.className = "rk-ph"; ph.setAttribute("aria-hidden", "true"); ph.textContent = x.emoji || "🎁";
        if (img.parentNode) img.parentNode.replaceChild(ph, img);
      }, { once: true });
      thumb.appendChild(img);
    } else {
      var ph2 = document.createElement("span"); ph2.className = "rk-ph"; ph2.setAttribute("aria-hidden", "true"); ph2.textContent = x.emoji || "🎁";
      thumb.appendChild(ph2);
    }
    var body = document.createElement("span"); body.className = "rk-body";
    var badge = document.createElement("span"); badge.className = "rk-badge rk-mall-" + x.mall;
    badge.textContent = (x.emoji ? x.emoji + " " : "") + x.badge;
    var name = document.createElement("strong"); name.className = "rk-name"; name.textContent = x.name;
    var meta = document.createElement("span"); meta.className = "rk-meta";
    var price = document.createElement("b"); price.className = "rk-price"; price.textContent = won(x.price);
    var rank = document.createElement("span"); rank.className = "rk-rank"; rank.textContent = x.rank + "위";
    meta.appendChild(price); meta.appendChild(rank);
    body.appendChild(badge); body.appendChild(name); body.appendChild(meta);
    a.appendChild(thumb); a.appendChild(body);
    li.appendChild(a);
    return li;
  }

  if (!(budget > 0)) { note.textContent = "랭킹킹에서 오늘 인기 선물을 둘러보세요."; card.hidden = false; return; }
  card.hidden = false;
  note.textContent = "친구 기준 적정 예산 " + label + " 이하 · 오늘 인기 상품을 불러오는 중…";
  var reqs = MALLS.map(function (m) {
    return fetchJson(RK_BASE + m.key + ".json").then(function (d) { return flatten(m, d); }).catch(function () { return null; });
  });
  Promise.all(reqs).then(function (arr) {
    var malls = arr.filter(Boolean);
    list.innerHTML = "";
    var picked = malls.length ? pick(malls) : [];
    if (!picked.length) {
      note.textContent = malls.length
        ? "이 예산에 맞는 인기 선물을 찾지 못했어요. 랭킹킹에서 직접 둘러보세요."
        : "인기 선물 순위를 불러오지 못했어요. 랭킹킹에서 직접 둘러보세요.";
      return;
    }
    note.textContent = "친구 기준 적정 예산 " + label + " 이하 · 랭킹킹 오늘 순위 상위 상품이에요." +
      (malls.length < MALLS.length ? " · 일부 쇼핑몰은 불러오지 못했어요" : "");
    picked.forEach(function (x) { list.appendChild(cardEl(x)); });
  }).catch(function () {
    list.innerHTML = "";
    note.textContent = "인기 선물 순위를 불러오지 못했어요. 랭킹킹에서 직접 둘러보세요.";
  });
})();
