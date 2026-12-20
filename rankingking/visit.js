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

  function send() {
    var body;
    try {
      body = JSON.stringify({
        p_site: "daiso",
        p_page: pageKey(),
        p_visitor_id: visitorId()
      });
    } catch (e) { return; }

    try {
      var p = fetch(ENDPOINT, {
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
      if (p && typeof p.catch === "function") p.catch(function () {});
    } catch (e) { /* 집계 실패는 조용히 무시 */ }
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

  /* 테스트 페이지에서는 GA가 결과 공유 URL이나 SPA 전환을 읽지 않도록
     경로와 기존 익명 ID만 보내는 자체 집계만 사용합니다. */
  var trackerScript = document.currentScript;
  if (!trackerScript || !trackerScript.hasAttribute("data-rk-first-party-only")) loadGA();
  /* 화면 표시를 막지 않도록 load 이후에 한 번만 보냅니다. */
  if (document.readyState === "complete") setTimeout(send, 0);
  else window.addEventListener("load", function () { setTimeout(send, 0); });
})();
