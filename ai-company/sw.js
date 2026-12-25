/* AI 회사 단톡방 서비스 워커 (v81): 앱 화면 파일만 캐시해 오프라인에서도 열리게 한다.
   GitHub API 호출은 다른 주소라 건드리지 않는다. 새 버전은 네트워크 우선으로 받는다. */
const CACHE = 'ai-company-v82-orchestration';
const SHELL = ['./', 'index.html', 'style.css?v=81', 'story.js?v=81', 'review-patch.js?v=81', 'jarvis-core.js?v=81', 'jarvis-live.js?v=81', "app.js?v=82", "assets/logo.png", "js/orchestration.bundle.js?v=82", "css/orchestration.bundle.css?v=82", 'manifest.webmanifest', 'jarvis.webmanifest', 'icon-192.png', 'icon-512.png', 'euagi.jpg'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k.startsWith('ai-company-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});

self.addEventListener('message', e => {
  if (e.data && e.data.type === 'SKIP_WAITING') self.skipWaiting();
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin || !url.pathname.startsWith(new URL('./', self.registration.scope).pathname)) return;
  e.respondWith(
    /* v77: 화면(index.html)은 HTTP 캐시를 건너뛰고 서버에 새 버전을 확인한다 — 폰에 옛 버전이 오래 남지 않게 */
    (req.mode === 'navigate' || /\/(index\.html)?$/.test(url.pathname) ? fetch(req.url, { cache: 'no-cache', credentials: 'same-origin' }) : fetch(req)).then(res => {
      if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); }
      return res;
    }).catch(() => caches.match(req).then(r => r || (req.mode === 'navigate' ? caches.match('index.html') : new Response('Offline: resource not cached', {status:503,headers:{'Content-Type':'text/plain'}}))))
  );
});
