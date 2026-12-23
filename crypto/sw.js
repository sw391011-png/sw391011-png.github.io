/* 코인 터미널 — service worker
   · 코드(HTML/JS/CSS)는 네트워크 우선(no-cache 재검증) → 오프라인일 때만 캐시
   · 이미지·아이콘은 캐시 우선(stale-while-revalidate)
   · 시세 API(다른 도메인)는 건드리지 않습니다.
   · 가격 알림은 알림 클릭 시 열려 있는 탭으로 이동합니다. */
const VERSION = 'v1.0.44';
const CACHE = `coin-terminal-${VERSION}`;
const CORE = [
  './',
  './index.html',
  './style.css?v=1.0.44',
  './app.js?v=1.0.44',
  './js/api.js?v=1.0.44',
  './js/chart.js?v=1.0.44',
  './js/funnest-chart.js?v=1.0.44',
  './vendor/funnest-core-0.11.112.js',
  './js/indicators.js?v=1.0.44',
  './js/holders.js?v=1.0.44',
  './js/trade.js?v=1.0.44',
  './manifest.webmanifest',
  './favicon.svg',
  './icon-192.png',
  './icon-512.png',
  './icon-maskable-512.png',
  './apple-touch-icon.png',
  './og-image.png'
];

const abs = (path) => new URL(path, self.location).href;
const isCode = (pathname) => /\.(?:js|mjs|css|html|webmanifest)$/i.test(pathname) || pathname.endsWith('/');

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE)
      .then((cache) => cache.addAll(CORE.map(abs)))
      .catch(() => undefined)
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(
        keys.filter((key) => key.startsWith('coin-terminal-') && key !== CACHE).map((key) => caches.delete(key))
      ))
      .then(() => self.clients.claim())
  );
});

/* 가격 알림 클릭 → 기존 창 포커스 또는 새 창 열기 */
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const target = (event.notification.data && event.notification.data.url) || abs('./');
  event.waitUntil((async () => {
    try {
      const all = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
      const match = all.find((c) => c.url.startsWith(abs('./')));
      if (match && 'focus' in match) return match.focus();
      if (all.length && 'focus' in all[0]) return all[0].focus();
      if (self.clients.openWindow) return self.clients.openWindow(target);
    } catch (e) { /* noop */ }
  })());
});

async function networkFirst(request, { revalidate = false } = {}) {
  const cache = await caches.open(CACHE);
  try {
    const response = await fetch(request, revalidate ? { cache: 'no-cache' } : undefined);
    if (response && response.ok) cache.put(request, response.clone());
    return response;
  } catch (err) {
    const cached = (await cache.match(request)) || (await cache.match(request, { ignoreSearch: true }));
    if (cached) return cached;
    if (request.mode === 'navigate') {
      const shell = await cache.match(abs('./index.html'));
      if (shell) return shell;
    }
    return new Response('오프라인 상태입니다. 연결 후 다시 열어 주세요.', {
      status: 503,
      headers: { 'Content-Type': 'text/plain; charset=utf-8' }
    });
  }
}

async function staleWhileRevalidate(request) {
  const cache = await caches.open(CACHE);
  const cached = await cache.match(request);
  const network = fetch(request)
    .then((response) => {
      if (response && response.ok) cache.put(request, response.clone());
      return response;
    })
    .catch(() => cached);
  return cached || network;
}

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (!url.pathname.startsWith(new URL('./', self.location).pathname)) return;

  if (request.mode === 'navigate' || isCode(url.pathname)) {
    event.respondWith(networkFirst(request, { revalidate: isCode(url.pathname) }));
    return;
  }
  event.respondWith(staleWhileRevalidate(request));
});
