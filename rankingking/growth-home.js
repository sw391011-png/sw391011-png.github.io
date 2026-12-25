/* Mount only on explicit visitor interaction. Existing notification center handles permission. */
(function () {
  "use strict";
  function init() {
    var root = document.getElementById("rkGrowthHome");
    if (!root) return;
    function bind(panelId, containerId, module) {
      var panel = document.getElementById(panelId);
      var container = document.getElementById(containerId);
      if (!panel || !container || !module || typeof module.mount !== "function") {
        if (panel) panel.hidden = true;
        return;
      }
      var mounted = false;
      function open() {
        if (!panel.open || mounted) return;
        mounted = true;
        try {
          Promise.resolve(module.mount(container)).catch(function () {
            mounted = false;
            container.textContent = "불러오지 못했어요. 접었다가 다시 열어 주세요.";
          });
        } catch (e) {
          mounted = false;
          container.textContent = "불러오지 못했어요. 접었다가 다시 열어 주세요.";
        }
      }
      panel.addEventListener("toggle", open);
      open();
    }
    bind("rkGrowthPicksPanel", "rkGrowthPicks", window.RKGrowthPicks);
    bind("rkGrowthCardPanel", "rkGrowthCard", window.RKGrowthCard);
    var button = document.getElementById("rkGrowthNoti");
    var status = document.getElementById("rkGrowthNotiStatus");
    var original = document.getElementById("notiBtn");
    function update() {
      if (!status) return;
      var p = window.RKPush;
      var st = p && typeof p.state === "function" ? p.state() : "unsupported";
      status.textContent = ({
        on: "구독 정보 저장 완료 · 실제 수신은 조건에 따라 달라요",
        "sync-error": "구독 저장 실패 · 알림 센터에서 재시도",
        syncing: "구독 정보 저장 중",
        checking: "구독 상태 확인 중",
        "check-error": "구독 상태 확인 실패 · 다시 확인",
        denied: "알림 권한 차단됨 · 브라우저 설정 확인",
        unsupported: "이 환경은 푸시 미지원 · 사이트 알림 센터 이용",
        off: "관심 상품·키워드 조건을 설정해요"
      })[st] || "기존 알림 센터에서 구독 관리";
    }
    if (button && original) {
      button.addEventListener("click", function () { original.click(); });
      window.addEventListener("rkpushchange", update);
      update();
    } else if (button) button.hidden = true;
    root.hidden = false;
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
