/* PLC 닥터 service worker — 오프라인 현장 사용 */
var CACHE = 'plc-doctor-v3.5.0';
var ASSETS = [
  './',
  './index.html',
  './assets/style.css?v=3.4.0',
  './assets/data.js?v=3.4.0',
  './assets/drivecodes.js?v=3.4.0',
  './assets/app.js?v=3.5.0',
  './assets/v3data.js?v=3.4.0',
  './assets/v3.js?v=3.4.0',
  './assets/cam.js?v=3.4.0',
  './assets/cam.css?v=3.4.0',
  './assets/hmi.js?v=3.4.0',
  './assets/hmi.css?v=3.4.0',
  './assets/hw.js?v=3.4.0',
  './assets/drive-tools.js?v=3.4.0',
  './assets/conv.js?v=3.5.0',
  './assets/conv.css?v=3.5.0',
  './assets/hw.css?v=3.4.0',
  './css/design-system.css?v=1',
  './css/models.css?v=1',
  './css/languages.css?v=1',
  './css/instructions.css?v=1',
  './css/datatypes.css?v=1',
  './css/communication.css?v=1',
  './css/diagnostics.css?v=1',
  './css/tia.css?v=1',
  './css/search-home.css?v=1',
  './js/init.js?v=1',
  './js/data-plc-models.js?v=1',
  './js/data-languages.js?v=1',
  './js/data-instructions.js?v=1',
  './js/data-datatypes.js?v=1',
  './js/data-communication.js?v=1',
  './js/data-diagnostics.js?v=1',
  './js/data-tia.js?v=1',
  './js/section-models.js?v=1',
  './js/section-languages.js?v=1',
  './js/section-instructions.js?v=1',
  './js/section-datatypes.js?v=1',
  './js/section-communication.js?v=1',
  './js/section-diagnostics.js?v=1',
  './js/section-tia.js?v=1',
  './js/global-search.js?v=1',
  './js/home.js?v=1',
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
    var root = new URL('./', self.registration.scope).pathname;
    var shell = url.pathname === root || url.pathname === root + 'index.html';
    var key = shell ? new URL('./index.html', self.registration.scope).href : req;
    e.respondWith(fetch(req).then(function (res) {
      if (res.ok) {
        var copy = res.clone();
        caches.open(CACHE).then(function (c) { c.put(key, copy); });
      }
      return res;
    }).catch(function () { return caches.match(key).then(function (hit) {
      return hit || new Response('오프라인 상태입니다. 연결 후 다시 시도하세요.', {status: 503, headers:{'Content-Type':'text/plain;charset=UTF-8'}});
    }); }));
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
