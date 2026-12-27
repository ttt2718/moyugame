const prefix='jiuge:'+self.registration.scope+':'
const version=prefix+'v1'
const core=['./','./index.html','./styles.css','./app.js','./icons.js','./engine.js','./import.js','./game.js','./puzzles.js','./mark.svg','./manifest.webmanifest','./icon-192.png','./icon-512.png']
const assets=core.map(file=>new URL(file,self.registration.scope).href)
self.addEventListener('install',event=>{
  event.waitUntil(caches.open(version).then(cache=>cache.addAll(assets.map(url=>new Request(url,{cache:'reload'})))))
})
self.addEventListener('activate',event=>{
  event.waitUntil((async()=>{
    for(const name of await caches.keys()) if(name.startsWith(prefix) && name!==version) await caches.delete(name)
    await self.clients.claim()
  })())
})
self.addEventListener('fetch',event=>{
  const url=new URL(event.request.url)
  url.search=''
  if(event.request.method!=='GET'||!assets.includes(url.href)) return
  event.respondWith(caches.open(version).then(async cache=>(await cache.match(url.href)) || fetch(event.request)))
})
