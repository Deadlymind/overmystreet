const name='street-shell-3'
const files=['/','/index.html','/404.html','/trial.html','/style.css','/icon.svg','/sky.svg','/moon.svg','/vendor/earcut.js',
  '/flight.webp',...['app','audio','echo','en','example','flight','night','render','resume','scene','trial','map/search','map/tiles','map/town','map/shape'].map(path=>'/src/'+path+'.js')]
self.addEventListener('install',e=>e.waitUntil((async()=>{
  const cache=await caches.open(name)
  await cache.addAll(files.map(path=>new Request(path,{cache:'reload'})))
  await self.skipWaiting()
})()))
self.addEventListener('activate',e=>e.waitUntil((async()=>{
  for(const key of await caches.keys())if(key.startsWith('street-shell-')&&key!==name)await caches.delete(key)
  await self.clients.claim()
})()))
self.addEventListener('fetch',e=>{
  const url=new URL(e.request.url)
  if(e.request.method==='GET'&&url.origin===location.origin&&files.includes(url.pathname))
    e.respondWith(caches.open(name).then(cache=>cache.match(url.pathname)).then(saved=>saved||fetch(e.request)))
})
