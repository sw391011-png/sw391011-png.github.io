/* AI 회사 서비스 워커: 앱 화면 파일만 캐시해 오프라인에서도 열리게 한다.
   AI 회사 API 호출(다른 주소)은 건드리지 않는다. 새 버전은 네트워크 우선으로 받는다. */
const CACHE = 'ai-company-v39';
const SHELL = ['./', 'index.html', 'vault.js?v=39', 'qr.js?v=39', 'app.js?v=39', 'style.css?v=39', 'models.json', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png', 'sample-card.png', 'intro.js?v=39', 'work.js?v=39', 'intro-team.png', 'intro-work.png', 'euagi.jpg'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k.startsWith('ai-company-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin || !url.pathname.startsWith(new URL('./', self.registration.scope).pathname)) return;
  e.respondWith(
    fetch(req).then(res => {
      if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); }
      return res;
    }).catch(() => caches.match(req).then(r => r || caches.match('index.html')))
  );
});
