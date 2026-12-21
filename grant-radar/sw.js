/* 지원금 레이더 PRO Service Worker — 마감 알림 웹 푸시 수신
 * · 구독: grant-radar/app.js (버튼 한 번) → Supabase push_upsert 의 targets.__grantradar
 * · 캐시는 하지 않습니다. 배포 후 새 파일이 항상 그대로 내려오도록 fetch 핸들러를 두지 않습니다. */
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
    data = { title: "지원금 레이더 PRO", body: event.data ? event.data.text() : "" };
  }
  var title = data.title || "지원금 레이더 PRO";
  var options = {
    body: data.body || "",
    icon: "./og.png",
    badge: "./og.png",
    tag: data.tag || "grant-radar",
    renotify: true,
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
        if (c.url.indexOf("/grant-radar/") !== -1) {
          c.navigate(url).catch(function () {});
          return c.focus();
        }
      }
      return self.clients.openWindow(url);
    })
  );
});
