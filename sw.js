// Backrooms caches only these public app files, scoped to this installation.
const base=new URL(self.registration.scope);
const prefix='backrooms:'+base.pathname+':shell:';
const cacheName=prefix+'2ae6c8bc954a0931';
const paths=['index.html','manifest.webmanifest','favicon.ico','backrooms-apple.png','backrooms-192.png','backrooms-512.png','backrooms-maskable.png'];
const urls=paths.map(p=>new URL(p,base).href);
self.addEventListener('install',event=>event.waitUntil((async()=>{
  const cache=await caches.open(cacheName);
  await cache.addAll(urls.map(url=>new Request(url,{cache:'reload'})));
  await self.skipWaiting();
})()));
self.addEventListener('activate',event=>event.waitUntil((async()=>{
  const keys=await caches.keys();
  await Promise.all(keys.filter(k=>k.startsWith(prefix)&&k!==cacheName).map(k=>caches.delete(k)));
  await self.clients.claim();
})()));
self.addEventListener('fetch',event=>{
  const req=event.request;
  if(req.method!=='GET'||req.headers.has('range'))return;
  const url=new URL(req.url);
  if(url.origin!==base.origin)return;
  url.search='';url.hash='';
  const path=url.href===base.href?urls[0]:url.href;
  if(!urls.includes(path))return;
  event.respondWith((async()=>{
    const cache=await caches.open(cacheName);
    const saved=await cache.match(path);
    if(saved && path!==urls[0])return saved;
    try{
      const response=await fetch(path,{cache:'no-cache',signal:AbortSignal.timeout(9500)});
      if(response.ok&&!response.redirected&&(path!==urls[0]||/text\/html/i.test(response.headers.get('content-type')||''))){
        if(!saved||!response.headers.get('etag')||response.headers.get('etag')!==saved.headers.get('etag')){
          try{await cache.put(path,response.clone())}catch{}
        }
        return response;
      }
      return saved||response;
    }catch{
      return saved||fetch(req);
    }
  })());
});
self.addEventListener('message',event=>{
  if(event.data!=='check-page')return;
  event.waitUntil((async()=>{
    const saved=await (await caches.open(cacheName)).match(urls[0]);
    if(!saved)return;
    const head=await fetch(urls[0],{method:'HEAD',cache:'no-store'});
    if(!head.ok||head.redirected)return;
    for(const key of ['etag','last-modified']){
      const prev=saved.headers.get(key),now=head.headers.get(key);
      if(prev&&now){if(prev!==now)event.source?.postMessage('new-page');break}
    }
  })().catch(()=>{}));
});
