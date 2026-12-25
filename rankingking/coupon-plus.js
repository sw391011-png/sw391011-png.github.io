/* 랭킹킹 — coupon-plus.js
   「오늘 바로 쓸 수 있는 할인」 패널 위에 붙는 도구 줄(#rkCouponEnhance)
   1) 마감 임박 알림: 카드의 🔕 버튼으로 켠 쿠폰이 오늘·내일 마감이면, 랭킹킹을 열 때 알려 준다.
      (Notification API + localStorage. 서버로 보내는 것은 없고 이 기기 브라우저에만 저장된다.)
   2) 오늘의 쿠폰 소셜 카드: 400px 폭 카드를 html2canvas 로 PNG(1080px 폭)로 만든다.
      html2canvas 는 카드를 처음 열 때만 vendor/ 에서 불러온다.
   3) 공유: Web Share API(이미지 파일 → 링크 순), 안 되면 클립보드 복사.
   자료는 coupon.js 의 window.RKCoupon.active() 를 그대로 쓴다(쿠폰픽 coupons.json). */
(function () {
  "use strict";

  var ROOT = document.getElementById("rkCouponEnhance");
  if (!ROOT) return;

  var ALERT_KEY = "rk_cp_alerts";
  var SEEN_KEY = "rk_cp_alert_seen";
  var SITE_URL = "https://sw391011-png.github.io/rankingking/";
  var SHARE_URL = SITE_URL + "#view=coupon";
  var H2C_SRC = "vendor/html2canvas-1.4.1.min.js";

  function RK() { return window.RKCoupon || null; }
  function esc(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
  }
  function toast(msg) { var r = RK(); if (r && r.toast) r.toast(msg); }
  function track(name, params) {
    try { if (window.rkTrack) window.rkTrack(name, params || {}); } catch (e) {}
  }
  function readJSON(key, fallback) {
    try { var v = JSON.parse(localStorage.getItem(key) || "null"); return v == null ? fallback : v; }
    catch (e) { return fallback; }
  }
  function writeJSON(key, val) {
    try { localStorage.setItem(key, JSON.stringify(val)); return true; } catch (e) { return false; }
  }
  function korDate(iso) {
    var p = String(iso || "").split("-");
    return p.length === 3 ? (+p[1]) + "월 " + (+p[2]) + "일" : "";
  }
  function compactDate(iso) { return String(iso || "").replace(/-/g, ""); }
  function shortTitle(c) {
    /* 카드·공유 문구용: 제목에서 '— ' 앞 부분(행사명)보다 혜택이 드러나는 쪽을 고른다 */
    var t = String(c.title || "");
    var parts = t.split(/\s+[—-]\s+/);
    var pick = parts[0];
    for (var k = 0; k < parts.length; k++) {
      if (/\d\s*(원|%|만원)|1\+1|할인|적립|무료/.test(parts[k])) { pick = parts[k]; break; }
    }
    pick = pick.replace(/\s*\([^)]*\)\s*$/, "");
    return pick.length > 34 ? pick.slice(0, 33) + "…" : pick;
  }

  /* ── 마감 임박 알림 ───────────────────── */
  function alertIds() { var v = readJSON(ALERT_KEY, []); return Array.isArray(v) ? v : []; }
  function notifySupported() { return "Notification" in window; }

  function showSystemNotice(title, body) {
    if (!notifySupported() || Notification.permission !== "granted") return Promise.resolve(false);
    var opts = {
      body: body,
      icon: "icon-192.png",
      badge: "icon-192.png",
      tag: "rk-coupon-deadline",
      data: { url: "/rankingking/#view=coupon&when=today" }
    };
    /* 안드로이드 크롬은 new Notification 을 막으므로 서비스워커가 있으면 그쪽으로 띄운다 */
    var viaSW = (navigator.serviceWorker && navigator.serviceWorker.getRegistration)
      ? navigator.serviceWorker.getRegistration().then(function (reg) {
          if (reg && reg.showNotification) return reg.showNotification(title, opts).then(function () { return true; });
          return false;
        }).catch(function () { return false; })
      : Promise.resolve(false);
    return viaSW.then(function (ok) {
      if (ok) return true;
      try { new Notification(title, opts); return true; } catch (e) { return false; }
    });
  }

  function dueAlerts() {
    var r = RK(); if (!r || !r.loaded()) return [];
    var ids = alertIds();
    if (!ids.length) return [];
    return r.active().filter(function (i) { return ids.indexOf(i.data.id) !== -1 && i.dDay <= 1; });
  }

  function pruneAlerts() {
    var r = RK(); if (!r || !r.loaded()) return;
    var liveIds = r.active().map(function (i) { return i.data.id; });
    var ids = alertIds();
    var kept = ids.filter(function (id) { return liveIds.indexOf(id) !== -1; });
    if (kept.length !== ids.length) writeJSON(ALERT_KEY, kept);
  }

  function checkAlerts() {
    var r = RK(); if (!r || !r.loaded()) return;
    pruneAlerts();
    var due = dueAlerts();
    renderBar();
    if (!due.length) return;
    var today = r.today();
    var seen = readJSON(SEEN_KEY, {});
    var seenIds = seen && seen.d === today && Array.isArray(seen.ids) ? seen.ids : [];
    var fresh = due.filter(function (i) { return seenIds.indexOf(i.data.id) === -1; });
    if (!fresh.length) return;
    writeJSON(SEEN_KEY, { d: today, ids: seenIds.concat(fresh.map(function (i) { return i.data.id; })) });
    var first = fresh[0];
    var title = "⏰ 알림 켠 쿠폰 " + fresh.length + "개가 곧 마감돼요";
    var body = first.data.brand + " · " + first.label + (fresh.length > 1 ? " 외 " + (fresh.length - 1) + "개" : "") +
      " · 조건은 공식 안내에서 다시 확인하세요";
    showSystemNotice(title, body).then(function (shown) {
      if (!shown) toast(title);
    });
  }

  function toggleAlert(id) {
    var r = RK(); if (!r) return;
    var c = r.find(id);
    if (!c) return;
    var ids = alertIds();
    var on = ids.indexOf(id) !== -1;
    if (on) {
      writeJSON(ALERT_KEY, ids.filter(function (x) { return x !== id; }));
      toast(c.brand + " 마감 알림을 껐어요");
      r.rerender(); renderBar();
      return;
    }
    ids.push(id);
    if (!writeJSON(ALERT_KEY, ids)) { toast("이 브라우저에서는 알림을 저장할 수 없어요"); return; }
    track("coupon_alert_on", { coupon_id: String(id), brand: String(c.brand || "") });
    r.rerender(); renderBar();
    var done = function (perm) {
      if (perm === "granted") toast(c.brand + " 마감 하루 전·당일에 알려 드려요 (랭킹킹을 열 때)");
      else toast(c.brand + " 알림을 저장했어요. 브라우저 알림이 꺼져 있으면 랭킹킹 화면 안에서 알려 드려요");
      checkAlerts();
    };
    if (notifySupported() && Notification.permission === "default") {
      try {
        var p = Notification.requestPermission(done);
        if (p && p.then) p.then(done, function () { done("denied"); });
      } catch (e) { done("denied"); }
    } else {
      done(notifySupported() ? Notification.permission : "unsupported");
    }
  }

  /* ── 도구 줄 ──────────────────────────── */
  function renderBar() {
    var r = RK();
    var n = alertIds().length;
    var due = dueAlerts().length;
    var alertBtn = ROOT.querySelector("[data-rk-act='alerts']");
    if (alertBtn) {
      alertBtn.innerHTML = (n ? "🔔 마감 알림 " + n + "개" : "🔕 마감 알림") +
        (due ? ' <span class="rk-due">곧 마감 ' + due + "</span>" : "");
      alertBtn.setAttribute("aria-label", n ? "마감 알림 켠 쿠폰 " + n + "개 보기" : "마감 알림 사용법");
    }
    var note = ROOT.querySelector(".rk-ce-note");
    if (note) {
      var count = r && r.loaded() ? r.active().length : 0;
      note.textContent = count
        ? "진행 중 " + count + "개 · 쿠폰 카드의 🔕를 누르면 마감 하루 전·당일에 알려 드려요"
        : "쿠폰 카드의 🔕를 누르면 마감 하루 전·당일에 알려 드려요";
    }
  }

  function showAlertList() {
    var r = RK(); if (!r || !r.loaded()) return;
    var ids = alertIds();
    if (!ids.length) {
      toast("쿠폰 카드의 🔕 마감 알림을 누르면 이 기기에 저장돼요");
      return;
    }
    var names = r.active().filter(function (i) { return ids.indexOf(i.data.id) !== -1; })
      .map(function (i) { return i.data.brand + "(" + i.label + ")"; });
    toast("알림 켠 쿠폰: " + names.join(", "));
  }

  /* ── 공유 ─────────────────────────────── */
  function shareText(list) {
    var r = RK();
    var count = list.length;
    var week = list.filter(function (i) { return i.dDay > 0 && i.dDay <= 7; }).length;
    var lines = ["오늘 바로 쓸 수 있는 할인 " + count + "개" + (week ? " · 이번 주 마감 " + week + "개" : "") + " (랭킹킹)"];
    list.slice(0, 3).forEach(function (i) { lines.push("· " + i.data.brand + " " + shortTitle(i.data) + " (" + i.label + ")"); });
    lines.push("조건·기간은 각 브랜드 공식 안내에서 다시 확인하세요.");
    if (r && r.config().lastUpdated) lines.push(korDate(r.config().lastUpdated) + " 확인 기준");
    return lines.join("\n");
  }

  function shareLink() {
    var r = RK();
    var list = r && r.loaded() ? r.active() : [];
    var text = shareText(list);
    var title = "오늘 바로 쓸 수 있는 할인쿠폰 " + list.length + "개 — 랭킹킹";
    if (navigator.share) {
      navigator.share({ title: title, text: text, url: SHARE_URL }).then(function () {
        track("coupon_share", { method: "web_share", content: "link" });
      }).catch(function (e) {
        if (e && e.name === "AbortError") return;
        copyFallback(text);
      });
      return;
    }
    copyFallback(text);
  }

  function copyFallback(text) {
    var r = RK();
    var full = text + "\n" + SHARE_URL;
    (r ? r.copy(full) : Promise.reject()).then(function () {
      toast("공유 문구와 링크를 복사했어요");
      track("coupon_share", { method: "clipboard", content: "link" });
    }).catch(function () {
      toast("복사가 안 되면 주소창의 링크를 직접 복사해 주세요");
    });
  }

  /* ── 소셜 카드 ────────────────────────── */
  var h2cLoading = null;
  function loadH2C() {
    if (window.html2canvas) return Promise.resolve(window.html2canvas);
    if (h2cLoading) return h2cLoading;
    h2cLoading = new Promise(function (resolve, reject) {
      var s = document.createElement("script");
      s.src = H2C_SRC;
      s.async = true;
      s.onload = function () { window.html2canvas ? resolve(window.html2canvas) : reject(new Error("html2canvas")); };
      s.onerror = function () { h2cLoading = null; reject(new Error("html2canvas load")); };
      document.head.appendChild(s);
    });
    return h2cLoading;
  }

  var modal = null;
  var cardBlob = null;
  var cardURL = "";

  function cardHTML(list) {
    var r = RK();
    var conf = r ? r.config() : {};
    var today = r ? r.today() : "";
    var todayN = list.filter(function (i) { return i.dDay === 0; }).length;
    var weekN = list.filter(function (i) { return i.dDay > 0 && i.dDay <= 7; }).length;
    var rows = list.slice(0, 5).map(function (i) {
      return '<li><span class="e" aria-hidden="true">' + esc(i.data.emoji || "🏷️") + "</span>" +
        '<span class="t"><b>' + esc(i.data.brand) + "</b><em>" + esc(shortTitle(i.data)) + "</em></span>" +
        '<span class="d ' + esc(i.cls) + '">' + esc(i.label) + "</span></li>";
    }).join("");
    return '<div class="rk-sc" id="rkSocialCard">' +
      '<div class="rk-sc-top"><span class="rk-sc-logo">👑 랭킹킹</span><span class="rk-sc-date">' + esc(korDate(today)) + "</span></div>" +
      '<h3 class="rk-sc-h">오늘 바로 쓸 수 있는<br>할인쿠폰 <span>' + list.length + "개</span></h3>" +
      '<div class="rk-sc-stats"><span><b>' + list.length + "</b>진행 중</span><span><b>" + todayN + "</b>오늘 마감</span><span><b>" + weekN + "</b>이번 주 마감</span></div>" +
      '<ol class="rk-sc-list">' + rows + "</ol>" +
      '<p class="rk-sc-foot">sw391011-png.github.io/rankingking<br>' +
      "<small>공개된 할인 정보 모음 · " + esc(korDate(conf.lastUpdated || today)) + " 확인 · 조건·기간은 공식 안내에서 다시 확인</small></p>" +
      "</div>";
  }

  function closeModal() {
    if (!modal) return;
    modal.hidden = true;
    document.removeEventListener("keydown", onKey);
    if (lastFocus) { try { lastFocus.focus({ preventScroll: true }); } catch (e) {} }
  }
  function onKey(e) { if (e.key === "Escape") closeModal(); }
  var lastFocus = null;

  function setBusy(msg) {
    var st = modal.querySelector(".rk-cm-status");
    st.textContent = msg || "";
    modal.querySelectorAll("[data-cm='share'],[data-cm='save']").forEach(function (b) { b.disabled = !!msg; });
  }

  function openCard() {
    var r = RK();
    if (!r || !r.loaded()) { toast("쿠폰을 불러오는 중이에요. 잠시 뒤 다시 눌러 주세요"); return; }
    var list = r.active();
    if (!list.length) { toast("지금 진행 중인 쿠폰이 없어요"); return; }
    if (!modal) {
      modal = document.createElement("div");
      modal.id = "rkCpCardModal";
      modal.hidden = true;
      modal.innerHTML =
        '<div class="rk-cm-back" data-cm="close"></div>' +
        '<div class="rk-cm-box" role="dialog" aria-modal="true" aria-labelledby="rkCmTitle">' +
          '<div class="rk-cm-head"><h2 id="rkCmTitle">오늘의 쿠폰 카드</h2>' +
            '<button type="button" class="rk-cm-x" data-cm="close" aria-label="닫기">✕</button></div>' +
          '<div class="rk-cm-stage"></div>' +
          '<p class="rk-cm-status" aria-live="polite"></p>' +
          '<div class="rk-cm-acts">' +
            '<button type="button" class="rk-cm-btn primary" data-cm="share">이미지 공유</button>' +
            '<button type="button" class="rk-cm-btn" data-cm="save">이미지 저장</button>' +
            '<button type="button" class="rk-cm-btn" data-cm="copy">문구·링크 복사</button>' +
          "</div>" +
        "</div>";
      document.body.appendChild(modal);
      modal.addEventListener("click", function (e) {
        var b = e.target.closest("[data-cm]");
        if (!b) return;
        var act = b.getAttribute("data-cm");
        if (act === "close") closeModal();
        else if (act === "save") saveCard();
        else if (act === "share") shareCard();
        else if (act === "copy") copyFallback(shareText(RK().active()));
      });
    }
    lastFocus = document.activeElement;
    cardBlob = null;
    if (cardURL) { try { URL.revokeObjectURL(cardURL); } catch (e) {} cardURL = ""; }
    modal.querySelector(".rk-cm-stage").innerHTML = cardHTML(list);
    modal.hidden = false;
    document.addEventListener("keydown", onKey);
    try { modal.querySelector(".rk-cm-x").focus({ preventScroll: true }); } catch (e) {}
    track("coupon_card_open", { count: list.length });
    renderImage();
  }

  /* 공유 버튼은 사용자의 탭 직후에 불려야 하므로, 카드를 열자마자 미리 이미지를 만들어 둔다 */
  function renderImage() {
    setBusy("이미지를 만드는 중…");
    var node = modal.querySelector("#rkSocialCard");
    var fontsReady = (document.fonts && document.fonts.ready) ? document.fonts.ready.catch(function () {}) : Promise.resolve();
    return fontsReady.then(loadH2C).then(function (h2c) {
      return h2c(node, { scale: 1080 / 400, backgroundColor: "#ffffff", logging: false, useCORS: false });
    }).then(function (canvas) {
      return new Promise(function (resolve, reject) {
        if (canvas.toBlob) canvas.toBlob(function (b) { b ? resolve(b) : reject(new Error("blob")); }, "image/png");
        else reject(new Error("toBlob"));
      });
    }).then(function (blob) {
      cardBlob = blob;
      cardURL = URL.createObjectURL(blob);
      /* 미리보기를 실제로 저장·공유될 이미지로 바꿔 보여 준다 */
      var img = new Image();
      img.className = "rk-sc-img";
      img.alt = "오늘의 쿠폰 카드 이미지";
      img.src = cardURL;
      modal.querySelector(".rk-cm-stage").innerHTML = "";
      modal.querySelector(".rk-cm-stage").appendChild(img);
      setBusy("");
      modal.querySelector(".rk-cm-status").textContent = "이미지 준비 완료 (1080px)";
    }).catch(function () {
      cardBlob = null;
      setBusy("");
      modal.querySelector(".rk-cm-status").textContent = "이미지를 만들지 못했어요. 화면을 캡처하거나 문구·링크 복사를 써 주세요.";
    });
  }

  function fileName() { return "rankingking-coupons-" + compactDate(RK().today()) + ".png"; }

  function saveCard() {
    if (!cardBlob) { toast("이미지를 만드는 중이에요"); return; }
    var a = document.createElement("a");
    a.href = cardURL;
    a.download = fileName();
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    track("coupon_share", { method: "download", content: "card" });
    toast("이미지를 저장했어요");
  }

  function shareCard() {
    var list = RK().active();
    var text = shareText(list);
    if (cardBlob && navigator.share && window.File) {
      var file = null;
      try { file = new File([cardBlob], fileName(), { type: "image/png" }); } catch (e) { file = null; }
      if (file && navigator.canShare && navigator.canShare({ files: [file] })) {
        navigator.share({ files: [file], title: "오늘의 할인쿠폰 — 랭킹킹", text: text + "\n" + SHARE_URL }).then(function () {
          track("coupon_share", { method: "web_share", content: "card" });
        }).catch(function (e) {
          if (e && e.name === "AbortError") return;
          shareLink();
        });
        return;
      }
    }
    /* 이미지 공유가 안 되는 브라우저: 링크 공유로 넘기고 이미지는 저장 버튼으로 */
    shareLink();
  }

  /* ── 시작 ─────────────────────────────── */
  function bind() {
    ROOT.addEventListener("click", function (e) {
      var b = e.target.closest("[data-rk-act]");
      if (!b) return;
      var act = b.getAttribute("data-rk-act");
      if (act === "card") openCard();
      else if (act === "share") shareLink();
      else if (act === "alerts") showAlertList();
    });
    document.addEventListener("rk:coupons-loaded", checkAlerts);
  }

  window.RKCouponPlus = { toggleAlert: toggleAlert, check: checkAlerts };
  bind();
  renderBar();
  var r = RK();
  if (r && r.loaded()) checkAlerts();
})();
