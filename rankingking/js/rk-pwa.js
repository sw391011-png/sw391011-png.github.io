/* 정적 PWA — 기존 푸시 등록 경로 유지, 설치·오프라인·버전 안내 */
(function () {
  "use strict";
  const KEY = "rk_install_dismissed";
  const OLD_KEY = "rk_pwa_dismissed_at";
  const DAYS7 = 7 * 86400000;
  const SCOPE = "/rankingking/";
  let initialized = false, installEvent = null, installTimer = null;
  let stale = false, updateAvailable = false;
  const standalone = () => (window.matchMedia && matchMedia("(display-mode: standalone)").matches) || navigator.standalone === true;
  function dismissed() {
    try {
      const last = Math.max(Number(localStorage.getItem(KEY)) || 0, Number(localStorage.getItem(OLD_KEY)) || 0);
      return last > 0 && Date.now() >= last && Date.now() - last < DAYS7;
    } catch (_) { return false; }
  }
  function remember() {
    try { localStorage.setItem(KEY, String(Date.now())); } catch (_) {}
  }
  function button(label, cls, action, aria) {
    const b = document.createElement("button");
    b.type = "button"; b.textContent = label;
    if (cls) b.className = cls;
    if (aria) b.setAttribute("aria-label", aria);
    b.addEventListener("click", action);
    return b;
  }
  function remove(id) { const el = document.getElementById(id); if (el) el.remove(); }
  function refreshStatus() {
    if (!document.body) return;
    let banner = document.getElementById("rk-pwa-offline");
    if (!banner) {
      banner = document.createElement("div");
      banner.id = "rk-pwa-offline";
      banner.className = "rk-pwa-status";
      banner.setAttribute("role", "status");
      banner.setAttribute("aria-live", "polite");
      document.body.prepend(banner);
    }
    if (banner.dataset.cachedHtml === "1") stale = true;
    const offline = navigator.onLine === false;
    banner.hidden = !offline && !stale;
    banner.textContent = offline
      ? "⚠ 오프라인 — 기기에 저장했던 자료만 표시돼요. 실제 가격·재고·혜택은 공식몰에서 확인하세요."
      : stale ? "⚠ 일부 최신 자료를 불러오지 못해 저장했던 자료를 표시해요. 연결 후 새로고침하세요." : "";
  }
  function showInstall() {
    if (!document.body || dismissed() || standalone() || updateAvailable || document.getElementById("rk-pwa-install")) return;
    const ios = /iphone|ipad|ipod/i.test(navigator.userAgent || "") || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
    if (!installEvent && !ios) return;
    const bar = document.createElement("aside");
    bar.id = "rk-pwa-install";
    bar.className = "rk-pwa-install";
    bar.setAttribute("aria-label", "홈 화면에 추가");
    const msg = document.createElement("div");
    msg.className = "rk-pwa-install__text";
    msg.textContent = installEvent ? "홈 화면에 추가하면 랭킹과 가격 비교를 빠르게 열 수 있어요." : "Safari 공유 메뉴의 ‘홈 화면에 추가’를 선택하면 랭킹킹을 설치할 수 있어요.";
    bar.append(msg);
    if (installEvent) bar.append(button("설치", "", async () => {
      const ev = installEvent; installEvent = null;
      try {
        await ev.prompt();
        const choice = await ev.userChoice;
        if (!choice || choice.outcome !== "accepted") remember();
      } catch (_) { remember(); }
      remove(bar.id);
    }));
    bar.append(button("닫기", "rk-pwa-close", () => { remember(); remove(bar.id); }, "7일간 설치 안내 닫기"));
    document.body.append(bar);
  }
  function showUpdate() {
    if (updateAvailable || !document.body) return;
    updateAvailable = true;
    remove("rk-pwa-install");
    const bar = document.createElement("aside");
    bar.id = "rk-pwa-update";
    bar.className = "rk-pwa-update";
    bar.setAttribute("role", "status");
    const msg = document.createElement("div");
    msg.className = "rk-pwa-update__text";
    msg.textContent = "랭킹킹 새 버전이 준비됐어요. 저장된 찜은 그대로 유지돼요.";
    bar.append(msg, button("새로고침", "", () => location.reload()), button("나중에", "rk-pwa-close", () => remove(bar.id)));
    document.body.append(bar);
  }
  // Attach as soon as this script is loaded, before async data initialization.
  window.addEventListener("beforeinstallprompt", e => {
    e.preventDefault();
    installEvent = e;
    clearTimeout(installTimer);
    installTimer = setTimeout(showInstall, 3000);
  });
  window.addEventListener("appinstalled", () => { installEvent = null; remove("rk-pwa-install"); });
  if (navigator.serviceWorker) navigator.serviceWorker.addEventListener("message", e => {
    const d = e.data;
    if (d && d.type === "rk:pwa-cache-fallback" && (d.kind === "html" || d.kind === "data")) {
      stale = true;
      refreshStatus();
      document.dispatchEvent(new CustomEvent("rk:pwa-stale", { detail: { path: d.path } }));
    }
  });
  async function registerSW() {
    if (!navigator.serviceWorker || window.isSecureContext === false || !location.pathname.startsWith(SCOPE)) return null;
    const hadController = !!navigator.serviceWorker.controller;
    navigator.serviceWorker.addEventListener("controllerchange", () => {
      if (hadController) showUpdate();
    });
    try {
      // Existing web push uses this exact registration; never reserve a new scope.
      const reg = await navigator.serviceWorker.register(SCOPE + "sw.js", { scope: SCOPE });
      function watch() {
        const worker = reg.installing;
        if (worker) worker.addEventListener("statechange", () => {
          if (worker.state === "installed" && hadController) showUpdate();
        });
      }
      reg.addEventListener("updatefound", watch);
      watch();
      if (reg.waiting && hadController) showUpdate();
      return reg;
    } catch (_) { return null; }
  }
  function init() {
    if (initialized) return;
    initialized = true;
    refreshStatus();
    window.addEventListener("offline", refreshStatus);
    window.addEventListener("online", refreshStatus);
    // A bridge may independently detect cached source data.
    document.addEventListener("rk:data-stale", () => { stale = true; refreshStatus(); });
    setTimeout(showInstall, 3000);
    registerSW();
  }
  window.RKPWA = { init, registerSW, isStandalone: standalone, dismissed, markStale() { stale = true; refreshStatus(); } };
})();
