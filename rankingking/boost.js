/* 랭킹킹 — 빠른 이동과 실제 속도 기록 (오픈소스 두 가지, 모두 이 저장소의 vendor/ 에 복사해 둔 파일만 씁니다)
   1) instant.page 5.2.0 (MIT): 링크에 손가락이나 마우스를 올리는 순간 다음 페이지를 미리 받아 와,
      눌렀을 때 거의 바로 열리게 합니다. 쇼핑몰 같은 바깥 링크와 ?가 붙은 주소는 미리 받지 않습니다.
   2) web-vitals 6.2.3 (Apache-2.0): 실제 방문자 화면에서 잰 LCP·INP·CLS 를 GA4 이벤트(web_vitals)로 보냅니다.
      visit.js 가 GA4를 켠 경우(봇·?notrack=1 이 아닐 때)에만 보내고, 개인정보는 담지 않습니다.
   어느 쪽이 실패해도 화면 동작에는 영향이 없습니다. */
(function () {
  "use strict";

  var base = (function () {
    var s = document.currentScript && document.currentScript.src;
    return s ? s.replace(/[^\/]*$/, "") : "/rankingking/";
  })();

  function add(src, module) {
    try {
      var s = document.createElement("script");
      s.src = base + src;
      if (module) s.type = "module";
      else s.async = true;
      document.head.appendChild(s);
      return s;
    } catch (e) { return null; }
  }

  /* 데이터 절약 모드에서는 미리 받기를 하지 않습니다. */
  var saveData = false;
  try { saveData = !!(navigator.connection && navigator.connection.saveData); } catch (e) {}
  if (!saveData) add("vendor/instantpage-5.2.0.js", true);

  function sendVitals() {
    if (!window.webVitals || typeof window.gtag !== "function") return;
    function report(m) {
      try {
        window.gtag("event", "web_vitals", {
          metric_name: m.name,
          metric_value: Math.round(m.name === "CLS" ? m.value * 1000 : m.value),
          metric_rating: m.rating,
          metric_id: m.id,
          page_path: location.pathname,
          non_interaction: true
        });
      } catch (e) {}
    }
    try {
      window.webVitals.onLCP(report);
      window.webVitals.onINP(report);
      window.webVitals.onCLS(report);
    } catch (e) {}
  }

  var wv = add("vendor/web-vitals-6.2.3.iife.js", false);
  if (wv) wv.onload = sendVitals;
})();
