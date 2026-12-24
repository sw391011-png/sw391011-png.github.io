/* 보이스노트 서비스워커 — 앱 껍데기를 캐시해 오프라인에서도 열립니다.
   새 버전을 배포할 때는 CACHE 이름의 버전을 올려 주세요. */
const CACHE = 'voicenote-v1.1.1';
const ASSETS = [
  './',
  './index.html',
  './style.css?v=1.1.0',
  './sum.js?v=1.1.0',
  './db.js?v=1.1.0',
  './app.js?v=1.1.0',
  './manifest.webmanifest',
  './icon-192.png',
  './icon-512.png',
  './icon-180.png',
  './favicon.svg',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE)
      .then((cache) => Promise.all(ASSETS.map((url) => cache.add(url).catch(() => null))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith("voicenote-") && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  // 페이지 이동: 네트워크 우선, 실패하면 캐시된 앱 껍데기
  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req)
        .then((pres) => {
          const copy = pres.clone();
          caches.open(CACHE).then((c) => c.put('./index.html', copy)).catch(() => {});
          return pres;
        })
        .catch(() => caches.match('./index.html').then((r) => r || caches.match('./')))
    );
    return;
  }

  // 정적 자원: 캐시 우선 + 백그라운드 갱신
  event.respondWith(
    caches.match(req).then((cached) => {
      const network = fetch(req)
        .then((pres) => {
          if (pres && pres.status === 200 && pres.type === 'basic') {
            const copy = pres.clone();
            caches.open(CACHE).then((c) => c.put(req, copy)).catch(() => {});
          }
          return pres;
        })
        .catch(() => cached);
      return cached || network;
    })
  );
});
