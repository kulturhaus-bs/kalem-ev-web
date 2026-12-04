const scope=new URL(self.registration.scope).pathname;
const cachePrefix=scope==='/app/'?'mein-kalem-public-':'kalem-public-';
const styleRevision='__KALEM_STYLE_REVISION__';
const cacheName=cachePrefix+styleRevision;
const offlinePages=new Set(['','en/','tr/','kontakt/','en/kontakt/','tr/kontakt/','site.css?v='+styleRevision].map(path=>scope+path));
self.addEventListener('install',event=>event.waitUntil(caches.open(cacheName).then(cache=>cache.addAll([...offlinePages]))));
self.addEventListener('activate',event=>event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith(cachePrefix)&&k!==cacheName).map(k=>caches.delete(k))))));
self.addEventListener('fetch',event=>{
 const req=event.request,u=new URL(req.url);
 if(req.method!=='GET'||u.origin!==location.origin||!offlinePages.has(u.pathname+u.search))return;
 event.respondWith((async()=>{const cache=await caches.open(cacheName);try{const response=await fetch(req);if(response.ok)await cache.put(req,response.clone());return response;}catch{ return await cache.match(req)||Response.error();}})());
});

self.addEventListener('push', event => {
 const message = event.data?.json();
 if (!message) return;
 event.waitUntil(self.registration.showNotification(message.title, {
  body:message.body, icon:'/android-chrome-192x192.png', tag:message.tag,
  data:{path:message.path}
 }));
});

self.addEventListener('notificationclick', event => {
 event.notification.close();
 const path = event.notification.data?.path || scope+'veranstaltungen/';
 const url = new URL(path, self.location.origin);
 if (url.origin !== self.location.origin || !url.pathname.startsWith(scope)) return;
 event.waitUntil((async () => {
  for (const client of await self.clients.matchAll({type:'window', includeUncontrolled:true})) {
   if (client.url === url.href) return client.focus();
  }
  return self.clients.openWindow(url.href);
 })());
});
