const cacheName="safw-offline-reader-5";
const paths=["/offline/index.html","/offline/reader.css","/offline/reader.js","/offline/store.js","/offline/naskh.woff2","/offline/OFL.txt"];
self.addEventListener("install",event=>event.waitUntil((async()=>{
  const cache=await caches.open(cacheName);
  await cache.addAll(paths.map(path=>new Request(path,{credentials:"omit",cache:"reload"})));
  await self.skipWaiting();
})()));
self.addEventListener("activate",event=>event.waitUntil((async()=>{
  for(const name of await caches.keys())if(name.startsWith("safw-offline-reader-") && name!==cacheName)await caches.delete(name);
  await self.clients.claim();
})()));
self.addEventListener("fetch",event=>{
  const u=new URL(event.request.url);
  if(event.request.method!=="GET" || u.origin!==self.location.origin || !paths.includes(u.pathname))return;
  event.respondWith(caches.open(cacheName).then(async cache=>(await cache.match(u.pathname)) || fetch(event.request)));
});
