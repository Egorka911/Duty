self.addEventListener('install',event=>event.waitUntil(self.skipWaiting()));
self.addEventListener('activate',event=>event.waitUntil(self.clients.claim()));
self.addEventListener('notificationclick',event=>{
 event.notification.close();
 event.waitUntil((async()=>{
 const pages=await self.clients.matchAll({type:'window'});
 const page=pages.find(c=>c.url.startsWith(self.registration.scope));
 return page?page.focus():self.clients.openWindow(self.registration.scope);
 })());
});
