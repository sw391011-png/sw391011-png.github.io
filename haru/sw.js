const cacheName = 'haru-end-shell-v5';
const base = new URL('./',self.location);
const files = ['./','index.html','style.css','app.js?v=5','db.js','sound.js','insight.js','questions.js','config.js','manifest.json','icon-192.png','icon-512.png','twilight.webp'];
const paths = new Set(files.map(file => new URL(file,base).href));
self.addEventListener('install',event => {
  event.waitUntil(caches.open(cacheName).then(cache=>cache.addAll(files)));
});
self.addEventListener('activate',event => {
  event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(key=>key.startsWith('haru-end-shell-')&&key!==cacheName).map(key=>caches.delete(key)))).then(()=>self.clients.claim()));
});
self.addEventListener('message',event => {
  if (event.data?.type === 'skip') self.skipWaiting();
});
self.addEventListener('fetch',event => {
  const request = event.request;
  if (request.method !== 'GET') return;
  if (request.mode === 'navigate' && new URL(request.url).pathname.startsWith(base.pathname)) {
    event.respondWith(fetch(request).catch(()=>caches.open(cacheName).then(cache=>cache.match(new URL('index.html',base).href))));
  } else if (request.url === new URL('config.js',base).href) {
    event.respondWith(fetch(request).catch(()=>caches.open(cacheName).then(cache=>cache.match(request))));
  } else if (paths.has(request.url)) {
    event.respondWith(caches.open(cacheName).then(cache=>cache.match(request)).then(result=>result??fetch(request)));
  }
});
