// Only installed by browsers updating the retired offline worker.
self.addEventListener('install',e=>e.waitUntil(self.skipWaiting()));
self.addEventListener('activate',e=>e.waitUntil((async()=>{
  const prefix='yu7:'+self.registration.scope+'build-';
  try{
    for(const key of await caches.keys())if(key.startsWith(prefix))await caches.delete(key);
    if(await caches.has('yu7-model')){
      const cache=await caches.open('yu7-model');
      const path=new URL('assets/models/yu7-lite.dat',self.registration.scope).pathname;
      for(const req of await cache.keys())if(new URL(req.url).pathname===path)await cache.delete(req);
    }
  }finally{await self.registration.unregister()}
})()));
