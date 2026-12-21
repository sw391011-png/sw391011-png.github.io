/* bench-ux.js — 2026-12-21 2단계 공통 UX 보조
   - 가로로 넘치는 표를 찾아 "← 옆으로 밀어 보기" 힌트와 우측 페이드를 붙입니다.
   - 표가 넘칠 때만 힌트를 보여 주고, 리사이즈·화면 회전 때 다시 계산합니다.
   - 키보드로도 표를 가로 스크롤할 수 있게 tabindex·aria-label을 붙입니다. */
(function () {
  "use strict";
  if (window.__benchUx) return;
  window.__benchUx = true;

  function isScrollableOverflow(el) {
    if (!el || el === document.body || el === document.documentElement) return false;
    var cs = window.getComputedStyle(el);
    return /(auto|scroll)/.test(cs.overflowX);
  }

  function overflowAmount(el) {
    return el.scrollWidth - el.clientWidth;
  }

  function findScrollParent(table) {
    var el = table.parentElement;
    while (el && el !== document.body && el !== document.documentElement) {
      if (isScrollableOverflow(el)) return el;
      el = el.parentElement;
    }
    return null;
  }

  function decorate(el) {
    if (el.dataset.benchTable === "1") return;
    el.dataset.benchTable = "1";
    var wrap = document.createElement("div");
    wrap.className = "bench-scrollwrap";
    el.parentNode.insertBefore(wrap, el);
    wrap.appendChild(el);

    var hint = document.createElement("p");
    hint.className = "bench-tbl-hint";
    hint.setAttribute("aria-hidden", "true");
    hint.textContent = "← 옆으로 밀어 보기";
    wrap.insertBefore(hint, el);

    if (!el.hasAttribute("tabindex")) el.setAttribute("tabindex", "0");
    if (!el.hasAttribute("role")) el.setAttribute("role", "region");
    if (!el.hasAttribute("aria-label")) el.setAttribute("aria-label", "표 내용 · 가로로 밀어 전체 보기");
  }

  function refresh(el) {
    var wrap = el.closest(".bench-scrollwrap");
    if (!wrap) return;
    var over = overflowAmount(el) > 2;
    wrap.classList.toggle("is-overflow", over);
  }

  function scan() {
    var tables = document.querySelectorAll("table");
    for (var i = 0; i < tables.length; i++) {
      var t = tables[i];
      if (t.closest("[data-bench-skip]")) continue;
      if (t.dataset.benchTable === "1") { refresh(t); continue; }

      var sc = findScrollParent(t);
      if (sc) {
        if (sc.closest(".bench-scrollwrap")) { refresh(sc); continue; }
        if (overflowAmount(sc) > 2) { decorate(sc); refresh(sc); }
        continue;
      }
      var parent = t.parentElement;
      if (!parent) continue;
      if (t.scrollWidth > parent.clientWidth + 2 || t.getBoundingClientRect().width > parent.clientWidth + 2) {
        t.style.display = "block";
        t.style.overflowX = "auto";
        t.style.width = "100%";
        t.style.maxWidth = "100%";
        t.style.webkitOverflowScrolling = "touch";
        decorate(t);
        refresh(t);
      }
    }
  }

  var timer = null;
  function schedule() {
    if (timer) clearTimeout(timer);
    timer = setTimeout(scan, 120);
  }

  function boot() {
    scan();
    /* 비동기 렌더(날씨·데이터 로드) 후 표가 생기거나 폭이 바뀌는 경우 */
    setTimeout(scan, 500);
    setTimeout(scan, 1500);
    window.addEventListener("resize", schedule, { passive: true });
    window.addEventListener("orientationchange", schedule);
    if (window.MutationObserver) {
      var mo = new MutationObserver(function () { schedule(); });
      mo.observe(document.body, { childList: true, subtree: true });
    }
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
})();
