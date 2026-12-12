/* 약체크 MEDCHECK Service Worker — 복용 알람 웹 푸시 수신
   · 구독: medcheck/app.js (버튼 한 번) · 발송: .github/scripts/send_medcheck_push.py (GitHub Actions, 5분마다)
   · 캐시는 하지 않습니다. 배포 후 새 파일이 항상 그대로 내려오도록 fetch 핸들러를 두지 않습니다. */
"use strict";

self.addEventListener("install", function () {
  self.skipWaiting();
});

self.addEventListener("activate", function (event) {
  event.waitUntil(self.clients.claim());
});

self.addEventListener("push", function (event) {
  var data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch (e) {
    data = { title: "약체크", body: event.data ? event.data.text() : "" };
  }
  var title = data.title || "약체크";
  var options = {
    body: data.body || "",
    icon: "./og.png",
    badge: "./og.png",
    tag: data.tag || "medcheck",
    renotify: true,
    requireInteraction: true,
    vibrate: [220, 120, 220, 120, 320],
    lang: data.lang || "ko",
    data: { url: data.url || "./?noti=1" }
  };
  event.waitUntil(self.registration.showNotification(title, options));
});

self.addEventListener("notificationclick", function (event) {
  event.notification.close();
  var url = (event.notification.data && event.notification.data.url) || "./?noti=1";
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then(function (list) {
      for (var i = 0; i < list.length; i++) {
        var c = list[i];
        if (c.url.indexOf("/medcheck/") !== -1) {
          c.navigate(url).catch(function () {});
          return c.focus();
        }
      }
      return self.clients.openWindow(url);
    })
  );
});
