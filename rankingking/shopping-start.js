/* 기존 랭킹킹 모드 버튼을 재사용하고 링크 클릭만 기존 GA4 경로로 집계한다. */
(function () {
  "use strict";
  var nav = document.getElementById("rkShoppingStart");
  if (!nav) return;
  var modeBar = document.getElementById("modes");
  function modeButton(mode) {
    if (mode !== "coupon" && mode !== "event") return null;
    return modeBar && modeBar.querySelector('button[data-mode="' + mode + '"]');
  }
  function usable(btn) { return btn && !btn.hidden && !btn.disabled && btn.getAttribute("aria-hidden") !== "true"; }
  function syncModes() {
    nav.querySelectorAll("[data-rks-mode]").forEach(function (a) {
      a.hidden = !usable(modeButton(a.getAttribute("data-rks-mode")));
    });
  }
  syncModes();
  if (modeBar && window.MutationObserver) new MutationObserver(syncModes).observe(modeBar, {
    childList: true, subtree: true, attributes: true, attributeFilter: ["hidden", "disabled", "aria-hidden"]
  });
  nav.addEventListener("click", function (ev) {
    var a = ev.target.closest("a[data-rks-action]");
    if (!a || !nav.contains(a) || ev.defaultPrevented) return;
    try {
      if (typeof window.rkTrack === "function") window.rkTrack("shopping_precheck_click", {
        destination: a.getAttribute("data-rks-action"), transport_type: "beacon"
      });
    } catch (_) {}
    if (ev.button !== 0 || ev.ctrlKey || ev.metaKey || ev.shiftKey || ev.altKey) return;
    var mode = a.getAttribute("data-rks-mode"), btn = modeButton(mode);
    if (usable(btn)) { ev.preventDefault(); btn.click(); }
  });
})();
