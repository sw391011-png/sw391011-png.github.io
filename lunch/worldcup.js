/* 메뉴 이상형 월드컵 — 16강·32강 */
(function () {
  "use strict";

  var MENUS = (window.LUNCH_MENUS || []).map(function (m) {
    return {
      n: m.n, e: m.e, t: m.t, p: m.p, k: m.k, s: (m.s || []).slice(), x: (m.x || []).slice(),
      r: m.r, slug: m.slug || "", price: m.price || "", similar: m.similar || []
    };
  });
  var BY_NAME = {};
  MENUS.forEach(function (m) { BY_NAME[m.n] = m; });
  var TYPES = ["한식", "중식", "일식", "양식", "분식·패스트", "아시안", "카페·간식"];
  var BAND = { low: "6천~1만원", mid: "1~2만원", high: "2만원 이상" };

  var st = { size: 16, type: "", queue: [], winners: [], match: 0, done: 0, total: 0, champion: null, running: false };

  var $ = function (id) { return document.getElementById(id); };

  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function shuffle(a) {
    var arr = a.slice();
    for (var i = arr.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var t = arr[i]; arr[i] = arr[j]; arr[j] = t;
    }
    return arr;
  }
  function artUrl(m) { return m && m.slug ? "illus/" + m.slug + ".svg?v=2.1" : "illus/_default.svg?v=2.1"; }
  function toast(msg) {
    var el = $("toast");
    el.textContent = msg;
    el.hidden = false;
    requestAnimationFrame(function () { el.classList.add("show"); });
    clearTimeout(toast._t);
    toast._t = setTimeout(function () {
      el.classList.remove("show");
      setTimeout(function () { el.hidden = true; }, 240);
    }, 2200);
  }
  function baseUrl() {
    var u = location.origin + location.pathname;
    if (!/^https?:/.test(u)) return "https://sw391011-png.github.io/lunch/worldcup.html";
    if (/worldcup\.html$/.test(u)) return u;
    return u.replace(/\/?$/, "/") + "worldcup.html";
  }
  function roundName(n) {
    return n >= 32 ? "32강" : n >= 16 ? "16강" : n === 8 ? "8강" : n === 4 ? "4강" : n === 2 ? "결승" : "우승";
  }
  function priceLabel(m) { return m.price || BAND[m.p] || ""; }

  function poolFor() {
    if (!st.type) return MENUS;
    return MENUS.filter(function (m) { return m.t === st.type; });
  }

  function renderSetup() {
    $("poolCount").textContent = "메뉴 " + poolFor().length + "종";
    Array.prototype.forEach.call($("sizeChips").children, function (b) {
      var on = parseInt(b.getAttribute("data-size"), 10) === st.size;
      b.classList.toggle("on", on);
      b.setAttribute("aria-pressed", String(on));
    });
    Array.prototype.forEach.call($("typeChips").children, function (b) {
      var v = b.getAttribute("data-type") || "";
      var on = v === st.type;
      b.classList.toggle("on", on);
      b.setAttribute("aria-pressed", String(on));
    });
    var n = poolFor().length;
    $("setupNote").textContent = n >= st.size
      ? "대진은 시작할 때마다 새로 섞입니다. 지금은 " + (st.type || "전체") + " " + n + "종 중에서 " + st.size + "개가 올라갑니다."
      : "이 종류는 " + n + "종뿐이라 " + st.size + "강을 채울 수 없어요. 종류를 바꾸거나 규모를 낮춰 주세요.";
  }

  function buildTypeChips() {
    var box = $("typeChips");
    box.innerHTML = '<button type="button" class="chip on" data-type="" aria-pressed="true">전체</button>' +
      TYPES.map(function (t) {
        return '<button type="button" class="chip" data-type="' + esc(t) + '" aria-pressed="false">' + esc(t) + "</button>";
      }).join("");
  }

  function start() {
    var pool = poolFor();
    var size = st.size;
    while (size > 4 && pool.length < size) size = size / 2;
    if (pool.length < 4) { toast("이 종류는 메뉴가 너무 적어요. 종류를 바꿔 주세요."); return; }
    st.size = size;
    st.queue = shuffle(pool).slice(0, size);
    st.winners = [];
    st.match = 0;
    st.done = 0;
    st.total = size - 1;
    st.champion = null;
    st.running = true;
    $("setupCard").hidden = true;
    $("resultCard").hidden = true;
    $("gameCard").hidden = false;
    renderMatch();
    try { $("gameCard").scrollIntoView({ behavior: "smooth", block: "start" }); } catch (e) {}
  }

  function pickCard(m) {
    var tags = (m.s || []).slice(0, 2).join(" · ");
    return '<button type="button" class="wc-pick" data-pick="' + esc(m.n) + '" aria-label="' + esc(m.n) + ' 선택">' +
      '<span class="wc-pick-art"><img src="' + artUrl(m) + '" alt="' + esc(m.n) + ' 일러스트" width="200" height="200"></span>' +
      '<b>' + esc(m.n) + "</b>" +
      '<small>' + esc(m.t) + " · " + esc(priceLabel(m)) + "</small>" +
      '<small>약 ' + (m.k ? m.k.toLocaleString("ko-KR") : "-") + "kcal</small>" +
      (tags ? '<span class="wc-tags">' + esc(tags) + "</span>" : "") +
      '<span class="wc-cta">이 메뉴 ✓</span></button>';
  }

  function renderMatch() {
    var q = st.queue;
    $("wcBar").style.width = (st.total ? Math.round(st.done / st.total * 100) : 0) + "%";
    if (q.length === 1) { finish(q[0]); return; }
    var a = q[st.match * 2], b = q[st.match * 2 + 1];
    $("wcRound").textContent = roundName(q.length);
    $("wcStep").textContent = (st.match + 1) + " / " + (q.length / 2);
    $("wcMatch").innerHTML = pickCard(a) + '<div class="wc-vs" aria-hidden="true"><span>VS</span></div>' + pickCard(b);
  }

  function pick(name) {
    var q = st.queue;
    if (q.length < 2) return;
    var a = q[st.match * 2], b = q[st.match * 2 + 1];
    var chosen = name === (a && a.n) ? a : name === (b && b.n) ? b : null;
    if (!chosen) return;
    st.winners.push(chosen);
    st.match++;
    st.done++;
    if (st.match * 2 >= q.length) {
      st.queue = st.winners;
      st.winners = [];
      st.match = 0;
    }
    if (st.queue.length === 1) { finish(st.queue[0]); return; }
    renderMatch();
  }

  function finish(champ) {
    st.champion = champ;
    st.running = false;
    $("gameCard").hidden = true;
    $("resultCard").hidden = false;
    $("wcChamp").innerHTML =
      '<span class="wc-champ-art"><img src="' + artUrl(champ) + '" alt="' + esc(champ.n) + ' 일러스트" width="264" height="264"></span>' +
      "<b>" + esc(champ.n) + "</b>" +
      "<small>" + esc(champ.t) + " · " + esc(priceLabel(champ)) + " · 약 " + (champ.k ? champ.k.toLocaleString("ko-KR") : "-") + "kcal</small>" +
      '<span class="wc-champ-note">' + st.size + "강 " + st.done + "경기 끝에 우승</span>";
    var items = [champ].concat((champ.similar || []).map(function (n) { return BY_NAME[n]; }).filter(Boolean));
    var seen = {};
    items = items.filter(function (m) { if (seen[m.n]) return false; seen[m.n] = 1; return true; });
    $("wcRoulette").href = "./?items=" + items.map(function (m) { return encodeURIComponent(m.n); }).join(",");
    $("wcShareText").textContent = shareText();
    syncUrl();
    try { $("resultCard").scrollIntoView({ behavior: "smooth", block: "center" }); } catch (e) {}
  }

  function shareText() {
    var c = st.champion;
    if (!c) return "";
    return "🏆 메뉴 이상형 월드컵 우승: " + c.n + "! " + st.size + "강에서 살아남은 오늘의 메뉴 → 너도 해보기 " + shareUrl();
  }
  function shareUrl() {
    var q = "?size=" + st.size + (st.type ? "&type=" + encodeURIComponent(st.type) : "") +
      (st.champion ? "&champ=" + encodeURIComponent(st.champion.n) : "");
    return baseUrl() + q;
  }
  function syncUrl() {
    try { history.replaceState(null, "", shareUrl()); } catch (e) {}
  }

  function copyText(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(text).then(function () { toast("복사했어요. 단톡방에 붙여넣으세요 📋"); })
        .catch(function () { legacy(text); });
    }
    legacy(text);
  }
  function legacy(text) {
    try {
      var ta = document.createElement("textarea");
      ta.value = text;
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      var ok = document.execCommand("copy");
      document.body.removeChild(ta);
      if (ok) { toast("복사했어요. 단톡방에 붙여넣으세요 📋"); return; }
    } catch (e) {}
    $("wcShareBox").hidden = false;
    $("wcNote").textContent = "자동 복사가 막혀 있어요. 아래 문구를 길게 눌러 복사해 주세요.";
  }
  function nativeShare() {
    var text = shareText();
    if (navigator.share) {
      navigator.share({ title: "메뉴 이상형 월드컵", text: text, url: shareUrl() }).then(function () {
        $("wcNote").textContent = "공유 창을 열었어요.";
      }).catch(function (err) {
        if (err && err.name === "AbortError") return;
        copyText(text);
      });
    } else {
      copyText(text);
      $("wcNote").textContent = "이 브라우저는 공유 창을 지원하지 않아 문구를 복사했어요.";
    }
  }

  function reset() {
    st.running = false;
    st.champion = null;
    st.queue = [];
    st.winners = [];
    st.match = 0;
    st.done = 0;
    st.total = 0;
    $("gameCard").hidden = true;
    $("resultCard").hidden = true;
    $("setupCard").hidden = false;
    try { history.replaceState(null, "", location.pathname); } catch (e) {}
    renderSetup();
    try { $("setupCard").scrollIntoView({ behavior: "smooth", block: "center" }); } catch (e) {}
  }

  function readUrl() {
    var p = new URLSearchParams(location.search);
    var size = parseInt(p.get("size"), 10);
    if (size === 16 || size === 32) st.size = size;
    var type = p.get("type");
    if (type && TYPES.indexOf(type) !== -1) st.type = type;
    var champ = p.get("champ");
    if (champ && BY_NAME[champ]) {
      st.champion = BY_NAME[champ];
      st.size = size === 32 ? 32 : 16;
      st.done = st.size - 1;
      st.total = st.size - 1;
      $("setupCard").hidden = true;
      $("gameCard").hidden = true;
      $("resultCard").hidden = false;
      finish(st.champion);
    }
  }

  function bind() {
    $("sizeChips").addEventListener("click", function (e) {
      var b = e.target.closest("button[data-size]");
      if (!b) return;
      st.size = parseInt(b.getAttribute("data-size"), 10);
      renderSetup();
    });
    $("typeChips").addEventListener("click", function (e) {
      var b = e.target.closest("button[data-type]");
      if (!b) return;
      st.type = b.getAttribute("data-type") || "";
      renderSetup();
    });
    $("startBtn").addEventListener("click", start);
    $("wcMatch").addEventListener("click", function (e) {
      var b = e.target.closest("button[data-pick]");
      if (b) pick(b.getAttribute("data-pick"));
    });
    $("quitBtn").addEventListener("click", reset);
    $("wcAgain").addEventListener("click", start);
    $("wcCopy").addEventListener("click", function () { copyText(shareText()); });
    $("wcShare").addEventListener("click", nativeShare);
    document.addEventListener("keydown", function (e) {
      if (!st.running || $("gameCard").hidden) return;
      if (e.key === "1" || e.key === "2") {
        var q = st.queue;
        var m = q[st.match * 2 + (e.key === "1" ? 0 : 1)];
        if (m) { pick(m.n); e.preventDefault(); }
      }
    });
    window.addEventListener("load", function () {
      try {
        var slots = document.querySelectorAll("ins.adsbygoogle");
        for (var i = 0; i < slots.length; i++) (window.adsbygoogle = window.adsbygoogle || []).push({});
      } catch (e) {}
    });
  }

  function init() {
    $("poolCount").textContent = "메뉴 " + MENUS.length + "종";
    buildTypeChips();
    bind();
    renderSetup();
    readUrl();
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
