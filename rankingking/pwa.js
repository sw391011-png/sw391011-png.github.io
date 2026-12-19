/* 랭킹킹 홈 화면 추가 안내 — 닫으면 14일 숨김, standalone이면 숨김 */
(function () {
  "use strict";
  var KEY = "rk_pwa_dismissed_at";
  var DAY = 86400000;
  function ga(name) { try { if (window.gtag) window.gtag("event", name); } catch (e) {} }
  function standalone() {
    return (window.matchMedia && window.matchMedia("(display-mode: standalone)").matches) ||
      window.navigator.standalone === true;
  }
  function dismissed() {
    try {
      var t = parseInt(localStorage.getItem(KEY) || "0", 10);
      return t && (Date.now() - t < 14 * DAY);
    } catch (e) { return false; }
  }
  if (standalone() || dismissed()) return;
  var deferred = null;
  var isIOS = /iphone|ipad|ipod/i.test(navigator.userAgent) && !window.MSStream;
  var shown = false;
  function show() {
    if (shown || standalone() || dismissed()) return;
    if (!deferred && !isIOS) return;
    shown = true;
    var bar = document.createElement("div");
    bar.setAttribute("role", "region");
    bar.setAttribute("aria-label", "홈 화면에 추가 안내");
    bar.style.cssText = "position:fixed;left:12px;right:12px;bottom:12px;z-index:9998;background:#111113;color:#fff;border-radius:14px;padding:12px 14px;display:flex;gap:10px;align-items:center;box-shadow:0 8px 28px rgba(0,0,0,.28);font-size:14px;line-height:1.45";
    var text = document.createElement("div");
    text.style.flex = "1";
    text.textContent = isIOS && !deferred
      ? "홈 화면에 추가하면 매일 아침 순위를 한 번에 확인해요. 공유 → 홈 화면에 추가를 눌러주세요."
      : "홈 화면에 추가하면 매일 아침 순위를 한 번에 확인해요.";
    bar.appendChild(text);
    if (deferred) {
      var btn = document.createElement("button");
      btn.type = "button"; btn.textContent = "추가";
      btn.style.cssText = "background:#fff;color:#111113;border:0;border-radius:10px;padding:8px 14px;font-weight:700;cursor:pointer";
      btn.addEventListener("click", function () {
        ga("pwa_prompt_click");
        deferred.prompt();
        deferred.userChoice.then(function () { deferred = null; bar.remove(); }).catch(function () {});
      });
      bar.appendChild(btn);
    }
    var close = document.createElement("button");
    close.type = "button"; close.textContent = "✕"; close.setAttribute("aria-label", "닫기");
    close.style.cssText = "background:transparent;color:#fff;border:0;font-size:16px;cursor:pointer;padding:6px";
    close.addEventListener("click", function () {
      try { localStorage.setItem(KEY, String(Date.now())); } catch (e) {}
      bar.remove();
    });
    bar.appendChild(close);
    document.body.appendChild(bar);
    ga("pwa_prompt_shown");
  }
  window.addEventListener("beforeinstallprompt", function (e) {
    e.preventDefault(); deferred = e;
    setTimeout(show, 3000);
  });
  window.addEventListener("appinstalled", function () { ga("pwa_installed"); });
  if (isIOS) setTimeout(show, 3000);
})();
