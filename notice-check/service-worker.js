'use strict';
const VERSION='notice-check-v1-20261225', PREFIX='notice-check-v1-';
const PRECACHE=['./','./index.html','./notice.css?v=4','./notice.js?v=4','./manifest.json','./assets/app-icon.svg','./assets/WantedSansVariable.woff2','./assets/icon-192.png','./assets/icon-512.png','./pdf-example.html','./pdf-example-photo.jpg',...['design-system','dashboard','deadline','notif-settings','detail','pwa'].map(x=>'./css/'+x+'.css?v=4'),...['notice-store','notice-dashboard','notice-deadline','notice-notif-settings','notice-detail','notice-backup','notice-backup-ui','notice-pwa','init'].map(x=>'./js/'+x+'.js?v=4')];
self.addEventListener('install',e=>e.waitUntil(caches.open(VERSION).then(c=>c.addAll(PRECACHE)).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k.startsWith(PREFIX)&&k!==VERSION).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{
 const r=e.request,u=new URL(r.url),scope=new URL(self.registration.scope);
 if(r.method!=='GET'||u.origin!==scope.origin||!u.pathname.startsWith(scope.pathname))return;
 if(r.mode==='navigate'){e.respondWith((async()=>{const cache=await caches.open(VERSION);try{const response=await fetch(r);if(response.ok&&[scope.pathname,scope.pathname+'index.html',scope.pathname+'pdf-example.html'].includes(u.pathname))await cache.put(u.pathname,response.clone());return response}catch{return await cache.match(u.pathname)||await cache.match('./index.html')||Response.error()}})());return;}
 if(!PRECACHE.some(p=>new URL(p,scope).href===u.href))return;
 e.respondWith(caches.open(VERSION).then(async c=>(await c.match(r))||fetch(r)));
});
self.addEventListener('notificationclick',e=>{e.notification.close();const fallback=new URL('./',self.registration.scope);let url;try{url=new URL(e.notification.data?.url||fallback.href);if(url.origin!==fallback.origin||url.pathname!==fallback.pathname)url=fallback;}catch{url=fallback;}e.waitUntil(clients.matchAll({type:'window',includeUncontrolled:true}).then(async cs=>{for(const c of cs){if(c.url===url.href){await c.focus();return}}await clients.openWindow(url.href)}));});
