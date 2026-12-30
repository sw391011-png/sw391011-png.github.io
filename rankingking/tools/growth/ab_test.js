/* 랭킹킹 경량 A/B 테스트 — 페이지 안 문구(제목 아래 큰 글씨·버튼 문구 등) 변형 비교용.
 *
 * 쓰는 법(정적 HTML에 그대로 넣음, 기본 문구는 A로 HTML에 이미 있어 검색봇·JS 꺼진 환경도 같은 화면):
 *   <p data-ab="mall_hero" data-ab-b="다이소 인기 상품 TOP 30 — 오늘 아침 기준">오늘의 다이소 1위</p>
 *   <a data-ab-goal="mall_hero" href="...">전체 보기</a>
 *   <script src="/rankingking/tools/growth/ab_test.js" defer></script>
 *
 * - 방문자마다 localStorage 에 A/B 를 한 번 정해 두고(50:50) 계속 같은 쪽을 보여 줍니다.
 * - 노출 때 ab_exposure, 목표 링크를 누르면 ab_click 이벤트를 window.rkTrack(visit.js)로 보냅니다.
 *   GA4 에서 이벤트 매개변수 ab_test·ab_variant 로 나눠 클릭률(ab_click ÷ ab_exposure)을 비교하세요.
 * - 검색 결과에 보이는 <title> 자체는 JS로 바꾸면 검색엔진이 읽지 않으므로 이 스크립트로 시험하지 않습니다.
 *   제목 시험은 docs/rankingking/measurement.md 의 '기간을 나눠 비교' 방법을 쓰세요.
 * - ?ab=a / ?ab=b 로 한쪽을 강제로 볼 수 있습니다(확인용, 저장하지 않음).
 */
(function (root) {
  "use strict";
  var KEY = "rk_ab";

  function store() {
    try { return JSON.parse(root.localStorage.getItem(KEY) || "{}") || {}; } catch (e) { return {}; }
  }
  function save(s) {
    try { root.localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) {}
  }
  function forced() {
    var m = /[?&]ab=(a|b)(?:&|$)/i.exec((root.location && root.location.search) || "");
    return m ? m[1].toLowerCase() : "";
  }
  function variant(test, rand) {
    var f = forced();
    if (f) return f;
    var s = store();
    if (s[test] !== "a" && s[test] !== "b") {
      s[test] = (rand || Math.random)() < 0.5 ? "a" : "b";
      save(s);
    }
    return s[test];
  }
  function track(name, params) {
    if (typeof root.rkTrack === "function") root.rkTrack(name, params);
  }

  function run(doc, rand) {
    var seen = {};
    var nodes = doc.querySelectorAll("[data-ab]");
    for (var i = 0; i < nodes.length; i++) {
      var el = nodes[i];
      var test = el.getAttribute("data-ab");
      var v = variant(test, rand);
      if (v === "b" && el.getAttribute("data-ab-b") !== null) el.textContent = el.getAttribute("data-ab-b");
      el.setAttribute("data-ab-variant", v);
      if (!seen[test]) { seen[test] = v; track("ab_exposure", { ab_test: test, ab_variant: v }); }
    }
    doc.addEventListener("click", function (e) {
      var t = e.target && e.target.closest ? e.target.closest("[data-ab-goal]") : null;
      if (!t) return;
      var test = t.getAttribute("data-ab-goal");
      track("ab_click", { ab_test: test, ab_variant: seen[test] || variant(test, rand) });
    }, true);
    return seen;
  }

  root.RKAB = { variant: variant, run: run };
  if (root.document && root.document.querySelectorAll) {
    if (root.document.readyState === "loading") root.document.addEventListener("DOMContentLoaded", function () { run(root.document); });
    else run(root.document);
  }
})(typeof window !== "undefined" ? window : this);
