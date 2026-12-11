const CACHE='karen-fuse-v0.6.3';
const ASSETS=['./','./index.html','./style.css?v=0.6.3','./calc.js?v=0.6.3','./app.js?v=0.6.3','./manifest.webmanifest','./icon.svg'];

self.addEventListener('install',event=>{
  event.waitUntil(caches.open(CACHE).then(cache=>cache.addAll(ASSETS)).then(()=>self.skipWaiting()));
});

self.addEventListener('activate',event=>{
  event.waitUntil(
    caches.keys()
      .then(keys=>Promise.all(// Cache Storage is shared by all PWAs on this github.io origin.
      // Only remove obsolete Karen Fuse caches, never caches of other apps.
      keys.filter(key=>key.startsWith('karen-fuse-') && key!==CACHE).map(key=>caches.delete(key))))
      .then(()=>self.clients.claim())
  );
});

async function networkFirst(request){
  const cache=await caches.open(CACHE);
  try{
    const response=await fetch(request,{cache:'no-store'});
    if(response && response.ok) cache.put(request,response.clone());
    return response;
  }catch{
    return (await cache.match(request)) || (await cache.match('./index.html'));
  }
}

async function cacheFirst(request){
  const cache=await caches.open(CACHE);
  const cached=await cache.match(request);
  if(cached) return cached;
  const response=await fetch(request);
  if(response && response.ok) cache.put(request,response.clone());
  return response;
}

self.addEventListener('fetch',event=>{
  const url=new URL(event.request.url);
  if(url.origin!==location.origin || event.request.method!=='GET') return;
  const isCore=event.request.mode==='navigate' ||
    /\/(?:index\.html|app\.js|calc\.js|style\.css|manifest\.webmanifest)$/.test(url.pathname);
  event.respondWith(isCore?networkFirst(event.request):cacheFirst(event.request));
});
