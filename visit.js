/* 웹서비스 공통 방문 집계 (2026-12-08)
   - 익명 방문 ID(localStorage 'rk_vid', 랭킹킹과 같은 값)만 보냅니다. IP·이름·연락처는 저장하지 않습니다.
   - 서비스 구분은 주소의 첫 경로 조각입니다. 예) /coupon/ → site 'coupon' · page 'index'
     /daiso/total.html → site 'daiso' · page 'total.html', / → site 'terms-watch' · page 'root'
   - 기록이 실패해도 화면 동작에는 영향이 없습니다.
   - 집계를 끄는 방법: 주소에 ?notrack=1 (그 탭에서 유지) 또는 브라우저에서 localStorage.hub_track_off='1'
   - 자동화 브라우저(navigator.webdriver)와 관리자 미리보기는 집계하지 않습니다. */
(function () {
  "use strict";

  var ENDPOINT = "https://tzhbjhojehlomjwqyufi.supabase.co/rest/v1/rpc/record_visit";
  var KEY = "sb_publishable_pirg3EnA1JhTNSN9CVRE7g_MhNz2Niu";
  var VID_KEY = "rk_vid";
  var OPT_KEY = "hub_track_off";
  var SESSION_OFF = "hub_notrack";
  var ROOT_SITE = "terms-watch";   /* 뭐가 바뀌었지? 는 저장소 루트에서도 열립니다 */

  function store(kind) {
    try { return window[kind]; } catch (e) { return null; }
  }

  function disabled() {
    try { if (navigator.webdriver) return true; } catch (e) {}
    try {
      if (/[?&](?:notrack|nolog)=1(?:&|$)/.test(location.search)) {
        try { sessionStorage.setItem(SESSION_OFF, "1"); } catch (e2) {}
        return true;
      }
      var s = store("sessionStorage");
      if (s && s.getItem(SESSION_OFF) === "1") return true;
      var l = store("localStorage");
      if (l && l.getItem(OPT_KEY) === "1") return true;
    } catch (e3) {}
    return false;
  }

  /* GA4: 측정 ID(예: "G-ABC123XYZ")를 넣으면 이 스크립트를 쓰는 모든 페이지에서 GA4가 켜집니다.
     비어 있으면 아무것도 불러오지 않습니다. 랭킹킹(rankingking/visit.js)과 같은 측정 ID입니다. */
  var GA_ID = "G-VT48Q4WBN4";

  /* 페이지가 이미 같은 ID로 GA4를 켜 두었으면(직접 넣은 측정 태그 등) 한 번 더 보내지 않습니다.
     gtag('config')는 부를 때마다 조회를 하나씩 세므로, 두 번 부르면 방문이 두 번 잡힙니다. */
  function gaAlreadyOn() {
    try {
      var dl = window.dataLayer;
      if (!dl || !dl.length) return false;
      for (var i = 0; i < dl.length; i++) {
        var a = dl[i];
        if (a && a[0] === "config" && a[1] === GA_ID) return true;
      }
    } catch (e) {}
    return false;
  }

  function loadGA() {
    if (!/^G-[A-Z0-9]+$/.test(GA_ID)) return;
    if (gaAlreadyOn()) return;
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
      if (window.crypto && typeof window.crypto.randomUUID === "function") return window.crypto.randomUUID();
    } catch (e) {}
    var s = "";
    for (var i = 0; i < 4; i++) s += Math.random().toString(36).slice(2, 10);
    return "v-" + s;
  }

  function visitorId() {
    try {
      var l = window.localStorage;
      var v = l.getItem(VID_KEY);
      if (!v || v.length < 8) {
        v = makeId();
        l.setItem(VID_KEY, v);
      }
      return v;
    } catch (e) {
      return makeId();
    }
  }

  /* 주소 → 서비스(site)와 페이지(page) */
  function parts() {
    var raw = (location.pathname || "/").split("/").filter(Boolean);
    if (!raw.length) return { site: ROOT_SITE, page: "root" };
    if (raw.length === 1 && /\.html?$/i.test(raw[0])) {
      return { site: ROOT_SITE, page: raw[0].toLowerCase() };
    }
    var site = raw[0].toLowerCase().replace(/\.html?$/i, "");
    var page = raw.slice(1).join("/") || "index";
    return { site: site, page: page.toLowerCase() };
  }

  function send() {
    var p = parts();
    var body;
    try {
      body = JSON.stringify({
        p_site: p.site.slice(0, 40),
        p_page: p.page.slice(0, 120),
        p_visitor_id: visitorId()
      });
    } catch (e) { return; }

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
        body: body
      });
      if (req && typeof req.catch === "function") req.catch(function () {});
    } catch (e2) { /* 집계 실패는 조용히 무시 */ }
  }

  if (disabled()) return;
  loadGA();
  /* 화면 표시를 막지 않도록 load 이후에 한 번만 보냅니다. */
  if (document.readyState === "complete") setTimeout(send, 0);
  else window.addEventListener("load", function () { setTimeout(send, 0); });
})();
