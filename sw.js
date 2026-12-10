var CACHE="habits-v15";
self.addEventListener("install",e=>{e.waitUntil(caches.open(CACHE).then(c=>c.add(location.href).catch(()=>{})).then(()=>self.skipWaiting()))});
self.addEventListener("activate",e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim()))});
self.addEventListener("fetch",e=>{
  var u=e.request.url;
  if(e.request.method!=="GET"||u.indexOf("supabase.co")!==-1||u.startsWith("chrome-extension://")||u.startsWith("blob:"))return;
  try{if(new URL(u).origin!==location.origin)return;}catch(err){return;}
  e.respondWith(caches.match(e.request).then(cached=>{const fresh=fetch(e.request.clone()).then(r=>{if(r&&r.status===200){const clone=r.clone();caches.open(CACHE).then(c=>c.put(e.request,clone));}return r;}).catch(()=>caches.match(location.href));return cached||fresh;}));
});
