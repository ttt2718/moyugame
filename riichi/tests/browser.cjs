// Run with Playwright installed against a built static server.
const {chromium,webkit}=require('playwright')
const assert=require('node:assert/strict')
const wk=process.argv.includes('webkit')
const url=process.env.TABLE_URL||'http://127.0.0.1:5173/'
;(async()=>{
 const b=await (wk?webkit:chromium).launch(!wk&&process.env.CHROME?{executablePath:process.env.CHROME}:{})
 try {
 const ctx=await b.newContext({isMobile:true,hasTouch:true,viewport:{width:390,height:844}})
 const p=await ctx.newPage(),errors=[]
 p.setDefaultTimeout(20000)
 p.on('pageerror',e=>errors.push(e.message))
 p.on('console',m=>{if(m.type()==='error')console.log('console',m.text())})
 const shot=async n=>{if(process.env.SHOTS)await p.screenshot({path:process.env.SHOTS+(wk?'wk':'cr')+n+'.jpg',quality:90})}
 const tap=k=>p.locator('button[data-do="'+k+'"]:visible').first().tap()
 const visible=s=>p.locator(s).first().waitFor({state:'visible'})
 const seen=s=>p.locator(s).first().waitFor({state:'attached'})
 await p.goto(url);await seen('.rankrow')
 const hand=()=>p.locator('.piece').evaluateAll(a=>a.map(x=>x.title))
 const dealt=await hand()
 assert.equal(dealt.length,14)
 assert.equal(await p.locator('#coach .rankrow').count(),5)
 await shot('game')
 console.log('opened',wk?'webkit':'chromium',dealt.length)
 await tap('coach');await visible('.modal .rankrow');await shot('coach')
 await tap('rank:1');await tap('choose');await visible('.selected');await shot('select')
 await tap('settings');await tap('speed:fast');await tap('close')
 await tap('confirm');await seen('.pos0 .tile')
 await p.waitForFunction(()=>document.querySelector('.actions button')||document.querySelector('.myturn .legal')||document.querySelector('.outcome'))
 await tap('tab:replay');await visible('.reviewrow');await tap('review:0');await visible('.modal .rankrow');await shot('review')
 await tap('close');await tap('tab:scan');await tap('sample')
 await visible('.manualAnalysis .rankrow');await shot('manual')
 await tap('remove:1');await visible('.waits');await tap('add:z6');await visible('.manualAnalysis .rankrow')
 await tap('live');await visible('.reader');await tap('focus:2');await shot('defense')
 await tap('close');await tap('tab:lessons');assert.equal(await p.locator('.course').count(),24)
 await tap('lesson:0');await shot('lesson');await tap('example:1');await visible('.waits')
 await tap('backlesson');await tap('answer:0');await visible('.wrong');await tap('answer:1');await visible('.correct');await tap('lesson:1')
 await tap('tab:play');await visible('.piece');await shot('next')
 await tap('new');await tap('difficulty:normal');await tap('mode:single');await tap('start')
 await p.waitForFunction(()=>document.querySelector('.mode')?.textContent.includes('一局战'))
 const initial=await hand()
 await visible('.ready')
 await p.waitForFunction(()=>navigator.serviceWorker.controller!==null)
 console.log('manual, review, lessons, game settings passed')
 if(!wk){
    await ctx.setOffline(true);await p.reload({waitUntil:'domcontentloaded'})
    await seen('.rankrow')
    assert.deepEqual(await hand(),initial)
    assert.equal(await p.evaluate(()=>JSON.parse(localStorage['queyan.done'])[0]),true)
    await shot('offline')
    console.log('offline reload and same hand verified')
 }
 if(process.argv.includes('full')){
   let count=0,called=0
   while(count<60){
     await p.waitForFunction(()=>document.querySelector('.actions button')||document.querySelector('.myturn .legal')||document.querySelector('.outcome'))
     if(await p.locator('.outcome').count())break
     const btn=p.locator('.actions button[data-do^="action:"]').first()
     if(await btn.count()){
        await shot('call')
        await btn.tap()
        called++
     }else{
        await seen('.rankrow')
        await tap('coach');await visible('.modal .rankrow');await tap('rank:0');await tap('choose');await tap('confirm')
     }
     count++
     await p.waitForFunction(()=>!document.body.classList.contains('moving'))
     if(count===10)await shot('mid')
   }
   await visible('.outcome');await shot('result');await tap('next')
   await p.waitForFunction(()=>!document.querySelector('[data-do="next"]')||document.querySelector('[data-do="next"]').textContent==='继续')
   if(await p.locator('[data-do="next"]').count())await tap('next')
   await visible('[data-do="new"].gold')
   assert.equal(await p.evaluate(()=>JSON.parse(localStorage['queyan.stats']).rounds),1)
   console.log('full game',count,'moves, special actions',called)
 }
 assert.deepEqual(errors,[])
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exit(1)})
