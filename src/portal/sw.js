const cacheName='kalem-public-v1';
const offlinePages=new Set(['/','/en/','/tr/','/kontakt/','/en/kontakt/','/tr/kontakt/','/site.css']);
self.addEventListener('install',event=>event.waitUntil(caches.open(cacheName).then(cache=>cache.addAll([...offlinePages]))));
self.addEventListener('activate',event=>event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('kalem-public-')&&k!==cacheName).map(k=>caches.delete(k))))));
self.addEventListener('fetch',event=>{
 const req=event.request,u=new URL(req.url);
 if(req.method!=='GET'||u.origin!==location.origin||u.search||!offlinePages.has(u.pathname))return;
 event.respondWith((async()=>{const cache=await caches.open(cacheName);try{const response=await fetch(req);if(response.ok)await cache.put(req,response.clone());return response;}catch{ return await cache.match(req)||Response.error();}})());
});
