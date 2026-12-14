/* 예전 주소(/daiso/)에서 알림을 구독한 기기용. 알림을 누르면 새 주소(/rankingking/)로 엽니다. */
/* 랭킹킹 Service Worker — 웹 푸시 수신/클릭 처리
   사이트를 닫아 둔 상태에서도 매일 08:00 자동 갱신 뒤 발송되는 알림을 받습니다.
   (발송: work/daiso-ranking/send_web_push.py · 구독: features.js RKPush) */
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
    data = { title: "랭킹킹 알림", body: event.data ? event.data.text() : "" };
  }
  var title = data.title || "랭킹킹 알림";
  var options = {
    body: data.body || "오늘의 랭킹·가격 알림이 도착했어요.",
    icon: "/rankingking/icon-192.png",
    badge: "/rankingking/icon-192.png",
    tag: data.tag || "rankingking",
    renotify: true,
    data: { url: data.url || "/rankingking/?noti=1", items: data.items || [] }
  };
  event.waitUntil(self.registration.showNotification(title, options));
});

self.addEventListener("notificationclick", function (event) {
  event.notification.close();
  var url = (event.notification.data && event.notification.data.url) || "/rankingking/?noti=1";
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then(function (list) {
      for (var i = 0; i < list.length; i++) {
        var c = list[i];
        if (c.url.indexOf("/rankingking/") !== -1) {
          c.navigate(url).catch(function () {});
          return c.focus();
        }
      }
      return self.clients.openWindow(url);
    })
  );
});
