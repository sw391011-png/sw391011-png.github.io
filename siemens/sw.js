/* PLC 닥터 service worker — 오프라인 현장 사용 */
var CACHE = 'plc-doctor-v3.3.2';
var ASSETS = [
  './',
  './index.html',
  './assets/style.css?v=3.3.1',
  './assets/data.js?v=3.3.0',
  './assets/drivecodes.js?v=3.3.0',
  './assets/app.js?v=3.3.2',
  './assets/v3data.js?v=3.3.0',
  './assets/v3.js?v=3.3.0',
  './assets/cam.js?v=3.3.0',
  './assets/cam.css?v=3.3.0',
  './assets/hmi.js?v=3.3.0',
  './assets/hmi.css?v=3.3.1',
  './assets/hw.js?v=3.3.0',
  './assets/drive-tools.js?v=3.3.0',
  './assets/hw.css?v=3.3.0',
  './manifest.webmanifest',
  './icon-192.png',
  './icon-512.png'
];

self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(CACHE).then(function (c) {
    return Promise.all(ASSETS.map(function (a) { return c.add(a).catch(function () {}); }));
  }).then(function () { return self.skipWaiting(); }));
});

self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (keys) {
    return Promise.all(keys.filter(function (k) { return k.indexOf('plc-doctor-') === 0 && k !== CACHE; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});

self.addEventListener('fetch', function (e) {
  var req = e.request;
  if (req.method !== 'GET') return;
  var url = new URL(req.url);
  if (url.origin !== location.origin) return;
  if (req.mode === 'navigate') {
    e.respondWith(fetch(req).then(function (res) {
      var copy = res.clone();
      caches.open(CACHE).then(function (c) { c.put('./index.html', copy); });
      return res;
    }).catch(function () { return caches.match('./index.html'); }));
    return;
  }
  e.respondWith(caches.match(req).then(function (hit) {
    return hit || fetch(req).then(function (res) {
      var copy = res.clone();
      caches.open(CACHE).then(function (c) { c.put(req, copy); });
      return res;
    });
  }).catch(function () { return caches.match(req); }));
});
