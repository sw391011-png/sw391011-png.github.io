/* 랭킹킹 방문 집계 — 익명 방문 ID만 보냅니다. IP·개인정보는 저장하지 않습니다.
   수집이 실패해도 화면 동작에는 영향이 없습니다. */
(function () {
  "use strict";

  var ENDPOINT = "https://tzhbjhojehlomjwqyufi.supabase.co/rest/v1/rpc/record_visit";
  var KEY = "sb_publishable_pirg3EnA1JhTNSN9CVRE7g_MhNz2Niu";
  var VID_KEY = "rk_vid";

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

  /* 'index' · 'seller.html' · 'ott.html' · 'guide.html' · 'privacy.html' */
  function pageKey() {
    var m = (location.pathname || "/").match(/([^/]+\.html?)$/i);
    return m ? m[1].toLowerCase() : "index";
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

  /* 화면 표시를 막지 않도록 load 이후에 한 번만 보냅니다. */
  if (document.readyState === "complete") setTimeout(send, 0);
  else window.addEventListener("load", function () { setTimeout(send, 0); });
})();
