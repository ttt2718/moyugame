const fs=require('node:fs'),http=require('node:http'),{webkit,chromium}=require('playwright'), assert=require('node:assert/strict')
const mime={webp:'image/webp',svg:'image/svg+xml',html:'text/html',js:'application/javascript',css:'text/css',webmanifest:'application/manifest+json',png:'image/png'}
;(async()=>{
 for(const browser of [webkit,chromium]){
 let requests=0
 const server=http.createServer((req,res)=>{
 requests++
 const name=req.url.replace('/demo/riichi/','')||'index.html'
 res.setHeader('Content-Type',mime[name.split('.').pop()]||'text/plain')
 if(!/^[a-zA-Z0-9_.\/-]+$/.test(name)||name.includes('..')){res.statusCode=400;return res.end()}
 const path='dist/'+name
 if(fs.existsSync(path))res.end(fs.readFileSync(path))
 else{res.statusCode=404;res.end('not found')}
 })
 await new Promise(done=>server.listen(8096,'127.0.0.1',done))
 const b=await browser.launch(browser===chromium&&process.env.CHROME?{executablePath:process.env.CHROME}:{})
 const ctx=await b.newContext({isMobile:true,hasTouch:true,viewport:{width:390,height:844}})
 const p=await ctx.newPage()
 p.on('console',m=>console.log(m.text()))
 p.on('pageerror',m=>console.log(m))
 const url='http://127.0.0.1:8096/demo/riichi/'
 await p.goto(url)
 await p.waitForFunction(()=>!!navigator.serviceWorker.controller && document.querySelectorAll('.rankrow').length===5)
 const original=await p.evaluate(()=>localStorage['queyan.table'])
 console.log(browser.name(),'registered',await p.evaluate(async()=>[navigator.serviceWorker.controller.scriptURL,await caches.keys(),(await (await caches.open((await caches.keys())[0])).keys()).length]))
 server.closeAllConnections();server.close()
 const done=requests
 await p.reload({waitUntil:'domcontentloaded'})
 await p.waitForFunction(()=>document.querySelectorAll('.rankrow').length===5)
 assert.equal(original,await p.evaluate(()=>localStorage['queyan.table']))
 const fresh=await ctx.newPage()
 await fresh.goto(url)
 await fresh.waitForFunction(()=>document.querySelectorAll('.rankrow').length===5)
 assert.equal(original,await fresh.evaluate(()=>localStorage['queyan.table']))
 assert.equal(done,requests)
 console.log(browser.name(),'Reload + new tab OK with origin server turned off. Identical save.')
 await b.close()
 }
})().catch(e=>{console.error(e);process.exit(1)})
