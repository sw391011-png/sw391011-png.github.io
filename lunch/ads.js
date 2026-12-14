/* 정적 페이지 광고 초기화 */
(function () {
  function push() {
    try {
      var slots = document.querySelectorAll("ins.adsbygoogle");
      for (var i = 0; i < slots.length; i++) (window.adsbygoogle = window.adsbygoogle || []).push({});
    } catch (e) {}
  }
  if (document.readyState === "complete") push();
  else window.addEventListener("load", push);
})();
