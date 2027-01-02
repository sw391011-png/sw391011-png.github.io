/* 랭킹킹 방문 집계 — 익명 방문 ID만 보냅니다. IP·개인정보는 저장하지 않습니다.
   수집이 실패해도 화면 동작에는 영향이 없습니다. */
(function () {
  "use strict";

  var ENDPOINT = "https://tzhbjhojehlomjwqyufi.supabase.co/rest/v1/rpc/record_visit";
  var KEY = "sb_publishable_pirg3EnA1JhTNSN9CVRE7g_MhNz2Niu";
  var VID_KEY = "rk_vid";

  /* GA4: 측정 ID(예: "G-ABC123XYZ")를 넣으면 이 스크립트를 쓰는 모든 페이지에서 GA4가 켜집니다.
     비어 있으면 아무것도 불러오지 않습니다. */
  var GA_ID = "G-VT48Q4WBN4";

  function loadGA() {
    if (!/^G-[A-Z0-9]+$/.test(GA_ID)) return;
    try {
      window.dataLayer = window.dataLayer || [];
      window.gtag = window.gtag || function () { window.dataLayer.push(arguments); };
      window.gtag("js", new Date());
      window.gtag("config", GA_ID);
      var s = document.createElement("script");
      s.async = true;
      s.src = "https://www.googletagmanager.com/gtag/js?id=" + encodeURIComponent(GA_ID);
      document.head.appendChild(s);
    } catch (e) { /* GA 실패는 화면에 영향 없음 */ }
  }

  function makeId() {
    try {
      if (window.crypto && typeof window.crypto.randomUUID === "function") {
        return window.crypto.randomUUID();
      }
    } catch (e) {}
    var s = "";
    for (var i = 0; i < 4; i++) s += Math.random().toString(36).slice(2, 10);
    return "rk-" + s;
  }

  function visitorId() {
    try {
      var v = localStorage.getItem(VID_KEY);
      if (!v || v.length < 8) {
        v = makeId();
        localStorage.setItem(VID_KEY, v);
      }
      return v;
    } catch (e) {
      /* 저장소를 못 쓰는 브라우저에서는 이번 방문만 임시 ID로 집계 */
      return makeId();
    }
  }

  /* 'index' · 'seller.html' · 'malls/daiso.html' · 'weekly/index' · 'weekly/2026-w51.html' */
  function pageKey() {
    var m = (location.pathname || "/").match(/\/(?:rankingking|daiso)\/(.*)$/i);
    var rest = m ? m[1] : (location.pathname || "").replace(/^.*\//, "");
    if (!rest) return "index";
    if (/\/$/.test(rest)) rest += "index";
    return rest.toLowerCase().slice(0, 120);
  }

  /* 유입 경로: document.referrer 의 호스트명만(경로·쿼리 제외, 자기 도메인 제외) */
  function referrerHost() {
    try {
      var ref = document.referrer || "";
      if (!ref) return "";
      var u = new URL(ref);
      if (!/^https?:$/.test(u.protocol)) return "";
      var host = (u.hostname || "").toLowerCase();
      if (!host || host === (location.hostname || "").toLowerCase()) return "";
      return host.slice(0, 80);
    } catch (e) { return ""; }
  }

  function postVisit(payload) {
    try {
      var req = fetch(ENDPOINT, {
        method: "POST",
        mode: "cors",
        keepalive: true,
        cache: "no-store",
        headers: {
          "apikey": KEY,
          "Authorization": "Bearer " + KEY,
          "Content-Type": "application/json"
        },
        body: JSON.stringify(payload)
      });
      if (req && typeof req.catch === "function") req.catch(function () {});
      return req;
    } catch (e) { return null; }
  }

  function send() {
    var payload = {
      p_site: "daiso",
      p_page: pageKey(),
      p_visitor_id: visitorId()
    };
    var ref = referrerHost();
    if (!ref) { postVisit(payload); return; }
    payload.p_referrer = ref;
    var req = postVisit(payload);
    if (!req || typeof req.then !== "function") return;
    /* p_referrer 인자를 아직 만들지 않았으면(RPC 실패) referrer 없이 다시 보내 기존 방문 집계가 끊기지 않게 한다 */
    req.then(function (res) {
      if (!res || !res.ok) postVisit({ p_site: payload.p_site, p_page: payload.p_page, p_visitor_id: payload.p_visitor_id });
    }).catch(function () {
      postVisit({ p_site: payload.p_site, p_page: payload.p_page, p_visitor_id: payload.p_visitor_id });
    });
  }

  /* ── 맞춤 이벤트(GA4) ─────────────────────────────
     window.rkTrack(name, params) 하나로 보냅니다. 집계를 끈 기기·봇에서는 아무것도 하지 않습니다.
     정의(docs/rankingking/measurement.md):
       outbound_click  쇼핑몰 링크 클릭 (mall, item_name, link_domain)
       search          검색어 (search_term)
       wishlist_add    찜 추가 (features.js)
       price_alert_set 목표가 알림 설정 (app.js)
       report_view     주간·월간·연말 리포트 조회 (report_type)
       archive_view    날짜별 기록·주간 스냅샷 조회 (archive_type, archive_date)
       landing_view    몰별 랭킹 페이지 조회 (mall)
     개인정보는 보내지 않습니다(검색어는 40자까지, 이메일·전화번호처럼 보이면 보내지 않음). */
  window.rkTrack = window.rkTrack || function () {};

  var MALL_HOSTS = [
    ["daisomall", "daiso"], ["oliveyoung", "oliveyoung"], ["musinsa", "musinsa"], ["kurly", "kurly"],
    ["emart", "emart"], ["ssg.com", "emart"], ["costco", "costco"], ["naver", "naver"], ["kakao", "kakao"],
    ["uniqlo", "uniqlo"], ["topten", "topten"], ["nike", "nike"], ["samsung", "samsung"], ["yes24", "yes24"],
    ["aladin", "aladin"], ["hwahae", "hwahae"], ["hanssem", "hanssem"], ["aliexpress", "aliexpress"],
    ["kia.com", "kia"], ["hyundai", "hyundai"], ["muji", "muji"], ["nobrand", "nobrand"], ["coupang", "coupang"], ["10x10", "tenbyten"], ["a-rt.com", "abcmart"]
  ];
  function mallOfHost(host) {
    for (var i = 0; i < MALL_HOSTS.length; i++) if (host.indexOf(MALL_HOSTS[i][0]) !== -1) return MALL_HOSTS[i][1];
    return "";
  }
  function clip(text, n) { return String(text || "").replace(/\s+/g, " ").trim().slice(0, n); }
  function looksPersonal(t) { return /@|\d{3,4}[-\s]?\d{3,4}[-\s]?\d{4}/.test(t); }

  function wireEvents() {
    function track(name, params) {
      try { if (typeof window.gtag === "function") window.gtag("event", name, params || {}); } catch (e) {}
    }
    window.rkTrack = track;

    /* 페이지 종류: 몰별 랭킹 랜딩 · 리포트 */
    var path = (location.pathname || "").toLowerCase();
    var lm = path.match(/\/rankingking\/malls\/([a-z0-9-]+)\.html$/);
    if (lm) track("landing_view", { mall: lm[1], page_type: "mall_ranking" });
    else if (/\/rankingking\/(?:daiso-category|daiso-beauty|daily-top1)\//.test(path)) track("landing_view", { mall: "daiso", page_type: "topic" });
    var rm = path.match(/\/rankingking\/(weekly|yearend|report)\//);
    if (rm) track("report_view", { report_type: rm[1] === "report" && path.indexOf("/monthly/") !== -1 ? "monthly" : rm[1] });
    var am = path.match(/\/rankingking\/(history|archive)\/(\d{4}-\d{2}-[\dw]+)?/);
    if (am) track("archive_view", { archive_type: am[1], archive_date: am[2] || "index" });

    /* 쇼핑몰로 나가는 링크: 링크 하나에 한 번만, 어느 페이지든 같은 기준 */
    document.addEventListener("click", function (e) {
      var a = e.target && e.target.closest ? e.target.closest("a[href]") : null;
      if (!a) return;
      var u;
      try { u = new URL(a.href, location.href); } catch (err) { return; }
      if (!/^https?:$/.test(u.protocol)) return;
      if (u.origin === location.origin && /^\/rankingking\/test\/(?:index\.html)?$/.test(u.pathname)) {
        // GA4가 켜진 일반 페이지에서만 테스트 입구 클릭을 집계.
        // 유형·응답·쿼리·사용자 값 없음. 테스트 페이지 자체는 first-party-only 유지.
        var home = /^\/rankingking\/(?:index\.html)?$/.test(path);
        track("quiz_entry_click", { entry: home ? "home" : "other" });
        return;
      }
      if (u.hostname === location.hostname) return;
      var mall = mallOfHost(u.hostname);
      if (!mall) return;
      var card = a.closest("li, article, .card, .ranking-row, tr");
      var name = a.getAttribute("data-name") || a.getAttribute("aria-label") || "";
      if (!name && card) {
        var t = card.querySelector(".ranking-name, .card-name, .name, h3, .hr-name, .cx-name");
        name = t ? t.textContent : "";
      }
      if (!name) name = a.textContent;
      track("outbound_click", { mall: mall, item_name: clip(name, 100), link_domain: u.hostname, transport_type: "beacon" });
    }, true);

    /* 검색: 입력을 멈춘 뒤 1.2초, 또는 Enter. 같은 말은 한 번만 */
    var lastTerm = "", timer = null;
    function sendSearch(el) {
      var term = clip(el.value, 40);
      if (term.length < 2 || term === lastTerm || looksPersonal(term)) return;
      lastTerm = term;
      track("search", { search_term: term, search_place: path.indexOf("search.html") !== -1 ? "pagefind" : "app" });
    }
    function isSearchBox(el) {
      return el && el.tagName === "INPUT" &&
        (el.type === "search" || el.id === "q" || /pagefind|search/i.test(el.className || ""));
    }
    document.addEventListener("input", function (e) {
      if (!isSearchBox(e.target)) return;
      clearTimeout(timer);
      var el = e.target;
      timer = setTimeout(function () { sendSearch(el); }, 1200);
    }, true);
    document.addEventListener("keydown", function (e) {
      if (e.key === "Enter" && isSearchBox(e.target)) { clearTimeout(timer); sendSearch(e.target); }
    }, true);
  }

  /* 자동화 브라우저(navigator.webdriver: 아침 점검·검수 봇 등)와 ?notrack=1 은 집계하지 않습니다.
     사이트 공통 visit.js 와 같은 기준이라 하루 방문자 수에 봇 방문이 섞이지 않습니다.
     ?notrack=1 은 그 탭에서 계속 유지되고, localStorage.hub_track_off='1' 이면 이 기기는 늘 빠집니다. */
  function disabled() {
    try { if (navigator.webdriver) return true; } catch (e) {}
    try {
      if (/[?&](?:notrack|nolog)=1(?:&|$)/.test(location.search)) {
        try { sessionStorage.setItem("hub_notrack", "1"); } catch (e2) {}
        return true;
      }
      if (sessionStorage.getItem("hub_notrack") === "1") return true;
      if (localStorage.getItem("hub_track_off") === "1") return true;
    } catch (e3) {}
    return false;
  }
  if (disabled()) return;

  /* 공유 테스트 주소의 결과 쿼리를 GA에 보내지 않습니다. */
  var trackerScript = document.currentScript;
  if (!trackerScript || !trackerScript.hasAttribute("data-rk-first-party-only")) { loadGA(); wireEvents(); }
  /* 화면 표시를 막지 않도록 load 이후에 한 번만 보냅니다. */
  if (document.readyState === "complete") setTimeout(send, 0);
  else window.addEventListener("load", function () { setTimeout(send, 0); });
})();
