// Retirement worker: remove only this app's old offline resources, then unregister.
self.addEventListener("install", event => event.waitUntil(self.skipWaiting()));
self.addEventListener("activate", event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(key => key.startsWith("friend-view-")).map(key => caches.delete(key)));
    await self.clients.claim();
    await self.registration.unregister();
  })());
});
