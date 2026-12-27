// Replaced by the build. Each release only caches this game's own files.
const key='queyan-'+"a6ba2c3b5470"
const base=self.registration.scope
const files=["LICENSE-majiang.txt","app.js","assets/icon-180.png","assets/icon-192.png","assets/icon-512.png","assets/mark.svg","assets/seats.webp","assets/table.webp","index.html","manifest.webmanifest","style.css","worker.js"].map(path=>new URL(path,base).href)
self.addEventListener('install',e=>e.waitUntil((async()=>{
  const c=await caches.open(key)
  await c.addAll(files.map(url=>new Request(url,{cache:'reload'})))
  await self.skipWaiting()
})()))
self.addEventListener('activate',e=>e.waitUntil((async()=>{
  await self.clients.claim()
  await Promise.all((await caches.keys()).filter(k=>k.startsWith('queyan-')&&k!==key).map(k=>caches.delete(k)))
})()))
self.addEventListener('fetch',e=>{
  const url=new URL(e.request.url)
  if(e.request.method!=='GET'||!url.href.startsWith(base))return
  url.search=''
  if(url.href===base) url.pathname+='index.html'
  if(!files.includes(url.href))return
  e.respondWith(caches.open(key).then(async c=>(await c.match(url.href))||fetch(e.request)))
})
