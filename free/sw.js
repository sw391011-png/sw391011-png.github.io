/* 오늘 뭐 받지?는 쿠폰픽(/coupon/free/)으로 합쳐졌어요.
   예전에 설치된 서비스워커가 옛 화면을 계속 보여 주지 않도록, 이 도구의 캐시만 지우고 스스로 해제합니다. */
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter((k) => k.startsWith('oneul-mwo-badji-')).map((k) => caches.delete(k)));
    await self.registration.unregister();
    const clients = await self.clients.matchAll({ type: 'window' });
    clients.forEach((c) => c.navigate(c.url));
  })());
});
