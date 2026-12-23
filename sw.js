const CACHE='karen-fuse-v0.7.5-language1';
const ROOT = new URL(self.registration.scope).pathname;
const ASSETS=['./','./index.html','./style.css?v=0.7.5','./calc.js?v=0.7.5','./app.js?v=0.7.5','./manifest.webmanifest','./icon.svg?v=0.7.2','./invoice.html','./invoice.js?v=5','./invoice.css?v=3','./language.js?v=1','./visit.js','./notice-client.mjs','./owner-public.mjs'];

self.addEventListener('install',event=>{
  event.waitUntil(caches.open(CACHE).then(cache=>cache.addAll(ASSETS.map(path => new Request(new URL(path, self.registration.scope), {cache:'reload'})))).then(()=>self.skipWaiting()));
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
    const match = await cache.match(request);
    if (match) return match;
    const path = new URL(request.url).pathname;
    if (path === ROOT + 'invoice.html') return (await cache.match('./invoice.html')) || Response.error();
    if (request.mode === 'navigate' && (path === ROOT || path === ROOT + 'index.html')) return (await cache.match('./index.html')) || Response.error();
    return Response.error();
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
  if(url.origin!==location.origin || event.request.method!=='GET' || !url.pathname.startsWith(ROOT)) return;
  const name = url.pathname.slice(ROOT.length);
  // The owner dashboard, keys, and its own manifest are never served from the Fuse app cache.
  if (/^stats(?:[.-]|$)/.test(name)) return;
  const isCore=name==="notice-client.mjs" || name==="owner-public.mjs" || event.request.mode==='navigate' || /\/invoice\.(?:html|js|css)$/.test(url.pathname) ||
    /\/(?:index\.html|app\.js|calc\.js|language\.js|style\.css|manifest\.webmanifest)$/.test(url.pathname);
  event.respondWith(isCore?networkFirst(event.request):cacheFirst(event.request));
});
