/* 랭킹킹 서비스 워커 — 기존 등록 경로/푸시 유지 + 공개 정적 자료 오프라인 캐시.
   앱을 변경하면 VERSION도 함께 올려 이전 앱 셸을 교체하세요. */
"use strict";

const VERSION = "rankingking-v1";
const ROOT = "/rankingking/";
const CACHE = {
  shell: VERSION + "-shell",
  html: VERSION + "-html",
  data: VERSION + "-data",
  static: VERSION + "-static"
};
const LIMIT = { html: 24, data: 40, static: 48 };
const MAX_BYTES = 2 * 1024 * 1024;
const PRECACHE = [
  "index.html", "total.html", "manifest.webmanifest", "manifest.json",
  "icon-192.png", "icon-512.png",
  "style.css", "total.css", "home-vote.css",
  "app.js", "total.js", "coupon.js", "coupon-plus.js", "events.js",
  "comments.js", "home-vote.js", "features.js", "visit.js", "share.js",
  "fresh.js", "pwa.js",
  "css/compare.css", "css/history.css", "css/wishlist.css", "css/reviews.css",
  "css/recommend.css", "css/community.css", "css/pwa.css", "css/seo-analytics.css",
  "js/rk-data-bridge.js", "js/rk-compare.js", "js/rk-history.js", "js/rk-wishlist.js",
  "js/rk-reviews.js", "js/rk-recommend.js", "js/rk-community.js", "js/rk-pwa.js",
  "js/rk-seo.js", "js/rk-init.js"
];

const INITIAL_DATA = [
  "data/index.json", "data/search-index.json", "data/daiso.json", "data/rising.json",
  "data/rising-why.json", "data/events.json", "data/deal-signals.json", "data/cross-mall.json",
  "data/price-history/daiso.json"
];

const absolute = path => new URL(path, self.location.origin).href;
const shellRequest = file => new Request(absolute(ROOT + file));
function isCacheable(response) {
  return response && response.ok && !response.redirected && response.type !== "opaque" &&
    !/\b(?:private|no-store)\b/i.test(response.headers.get("Cache-Control") || "") &&
    !response.headers.has("WWW-Authenticate") && !response.headers.has("Content-Range");
}
function classify(request) {
  if (request.method !== "GET" || request.headers.has("Authorization") ||
      request.headers.has("Range")) return null;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin || !url.pathname.startsWith(ROOT)) return null;
  // Public GitHub Pages resources only. Never cache cross-origin requests,
  // writes, or URLs with access tokens/other sensitive query parameters.
  const sensitive = [...url.searchParams.keys()].some(k => /token|secret|auth|session|password|api.?key|signature/i.test(k));
  if (sensitive) return null;
  const path = url.pathname;
  if (request.mode === "navigate" && (path.endsWith("/") || /\.html$/i.test(path))) {
    const canonical = path.endsWith("/") ? path + "index.html" : path;
    return { kind: "html", key: absolute(canonical), path: canonical };
  }
  if (/^\/rankingking\/data\/[\w./-]+\.json$/i.test(path) &&
      [...url.searchParams.keys()].every(k => k === "v" || k === "_")) {
    return { kind: "data", key: absolute(path), path };
  }
  if (/\.(?:css|js|mjs|png|ico|svg|webp|woff2?|webmanifest)$/i.test(path) ||
      /^\/rankingking\/manifest\.json$/.test(path)) {
    if ([...url.searchParams.keys()].every(k => k === "v")) {
      return { kind: "static", key: url.href, path };
    }
  }
  return null;
}
async function putBounded(kind, key, response) {
  if (!isCacheable(response)) return;
  try {
    const declared = Number(response.headers.get("Content-Length")) || 0;
    if (declared > MAX_BYTES || (await response.clone().blob()).size > MAX_BYTES) return;
    const cache = await caches.open(CACHE[kind]);
    await cache.delete(key);
    await cache.put(key, response);
    const keys = await cache.keys();
    for (const k of keys.slice(0, Math.max(0, keys.length - LIMIT[kind]))) await cache.delete(k);
  } catch (_) { /* Quota/permission failures never block a live response. */ }
}
async function shellMatch(path) {
  return (await caches.open(CACHE.shell)).match(absolute(path));
}
async function sendFallback(event, path, kind) {
  // A navigation's resulting client is not execution-ready until its
  // response completes. Awaiting clients.get(resultingClientId) can deadlock.
  // The HTML fallback itself carries a visible warning.
  if (kind === "html") return;
  const id = event.clientId;
  if (!id) return;
  try {
    const client = await self.clients.get(id);
    if (client) client.postMessage({ type: "rk:pwa-cache-fallback", path, kind });
  } catch (_) {}
}
async function tagged(response, info) {
  const headers = new Headers(response.headers);
  headers.set("X-RK-Offline", "1");
  headers.set("Cache-Control", "no-store");
  headers.delete("Content-Length");
  headers.delete("Content-Encoding");
  headers.delete("Transfer-Encoding");
  let body = response.body;
  if (info.kind === "html") {
    // Cached public landing pages may not load our PWA script; show the
    // warning in the returned HTML itself, without JavaScript or a redirect.
    body = (await response.text()).replace(/<body\b[^>]*>/i, tag => tag +
      '<div id="rk-pwa-offline" class="rk-pwa-status" data-cached-html="1" role="status" style="padding:12px;background:#fff4d9;color:#543a0f;text-align:center;font:14px/1.5 system-ui">⚠ 저장된 페이지입니다. 현재 가격·재고·혜택은 공식몰에서 확인하세요.</div>');
    headers.delete("ETag");
    headers.delete("Last-Modified");
  }
  return new Response(body, { status: response.status, statusText: response.statusText, headers });
}
async function fallback(event, info) {
  let cached = await (await caches.open(CACHE[info.kind])).match(info.key);
  if (!cached) cached = await shellMatch(info.path);
  if (cached) {
    await sendFallback(event, info.path, info.kind);
    return tagged(cached, info);
  }
  if (info.kind === "html") {
    // Do not render another page under a missing URL. Keep the URL honest and
    // provide a path back to the cached home shell.
    return new Response('<!doctype html><html lang="ko"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>랭킹킹 오프라인</title><body style="padding:24px;font-family:system-ui"><h1>인터넷 연결이 필요해요</h1><p>이 페이지는 아직 기기에 저장되지 않았어요. 연결 후 다시 시도해 주세요.</p><a href="/rankingking/">저장된 랭킹킹 홈으로</a></body></html>', {
      status: 503,
      headers: { "Content-Type": "text/html; charset=utf-8", "X-RK-Offline": "1" }
    });
  }
  return new Response("", { status: 503, headers: { "X-RK-Offline": "1" } });
}
async function networkFirst(event, info) {
  try {
    const response = await fetch(event.request);
    if (response.status >= 500) {
      const cached = await (await caches.open(CACHE[info.kind])).match(info.key) || await shellMatch(info.path);
      if (cached) {
        await sendFallback(event, info.path, info.kind);
        return tagged(cached, info);
      }
    }
    if (isCacheable(response)) {
      // Cache and trim before returning: important for first visit/offline use.
      await putBounded(info.kind, info.key, response.clone());
    }
    // A 404/410 is authoritative, not an offline result.
    return response;
  } catch (_) {
    return fallback(event, info);
  }
}
async function staticFirst(event, info) {
  const cache = await caches.open(CACHE.static);
  let cached = await cache.match(info.key);
  // Unversioned shell assets represent this service-worker release only.
  // A fresh explicit ?v= is never satisfied from an older unversioned shell
  // while online; attempt the network first.
  if (!cached && !new URL(info.key).search) cached = await shellMatch(info.path);
  if (cached) return cached;
  try {
    const response = await fetch(event.request);
    if (isCacheable(response)) await putBounded("static", info.key, response.clone());
    return response;
  } catch (_) {
    return fallback(event, info);
  }
}

self.addEventListener("install", event => {
  event.waitUntil((async () => {
    const shell = await caches.open(CACHE.shell);
    // Missing optional/generated resources must not break existing push
    // registration. Batch downloads to avoid a burst of connections.
    for (let i = 0; i < PRECACHE.length; i += 6) {
      await Promise.allSettled(PRECACHE.slice(i, i + 6).map(async file => {
        const key = shellRequest(file);
        const response = await fetch(key, { cache: "reload" });
        if (isCacheable(response)) await shell.put(key, response);
      }));
    }
    // Prime essential public ranking data even when the first visit occurred
    // before this worker took control. Network refresh always wins later.
    for (let i = 0; i < INITIAL_DATA.length; i += 3) {
      await Promise.allSettled(INITIAL_DATA.slice(i, i + 3).map(async file => {
        const key = shellRequest(file);
        const response = await fetch(key, { cache: "reload" });
        await putBounded("data", key.url, response);
      }));
    }
    await self.skipWaiting();
  })());
});
self.addEventListener("activate", event => {
  event.waitUntil((async () => {
    const keep = new Set(Object.values(CACHE));
    for (const key of await caches.keys()) {
      if (key.startsWith("rankingking-v") && !keep.has(key)) await caches.delete(key);
    }
    await self.clients.claim();
  })());
});
self.addEventListener("fetch", event => {
  const info = classify(event.request);
  if (!info) return;
  event.respondWith(info.kind === "static" ? staticFirst(event, info) : networkFirst(event, info));
});

// Keep existing remote push wiring, registration and payload unchanged.
self.addEventListener("push", event => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch (_) {
    data = { title: "랭킹킹 알림", body: event.data ? event.data.text() : "" };
  }
  data = data && typeof data === "object" ? data : {};
  const title = data.title || "랭킹킹 알림";
  event.waitUntil(self.registration.showNotification(title, {
    body: data.body || "오늘의 랭킹·가격 알림이 도착했어요.",
    icon: ROOT + "icon-192.png",
    badge: ROOT + "icon-192.png",
    tag: data.tag || "rankingking",
    renotify: true,
    data: { url: data.url || ROOT + "?noti=1", items: data.items || [] }
  }));
});

self.addEventListener("notificationclick", event => {
  event.notification.close();
  const requested = (event.notification.data && event.notification.data.url) || ROOT + "?noti=1";
  let url = absolute(ROOT + "?noti=1");
  try {
    const target = new URL(requested, self.location.origin);
    if (target.origin === self.location.origin && target.pathname.startsWith(ROOT)) url = target.href;
  } catch (_) {}
  event.waitUntil((async () => {
    const list = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    for (const client of list) {
      const target = new URL(client.url);
      if (target.origin === self.location.origin && target.pathname.startsWith(ROOT)) {
        try { const navigated = await client.navigate(url); return (navigated || client).focus(); }
        catch (_) { return client.focus(); }
      }
    }
    return self.clients.openWindow(url);
  })());
});
