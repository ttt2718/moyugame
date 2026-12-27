import {icon,tile,tileName,tileKey,series,suits,tileDefs,logo,winds} from './art.js'
import {act,names,title,choices,strip,ranking,analysisDetail,readBoard,num,modes,progress,taketile,board,actionFor,waitsBox,labels} from './ui.js'
import {school,manual,historyPage,review,rivers,outcome} from './pages.js'
import {lessons} from './lessons.js'

const $=s=>document.querySelector(s)
const get=(k,v)=>{try{return JSON.parse(localStorage.getItem('queyan.'+k))??v}catch{return v}}
const put=(k,v)=>{try{localStorage.setItem('queyan.'+k,JSON.stringify(v))}catch{toast('存储空间不足，进度可能无法保存')}}
let toastTimer
function toast(t){clearTimeout(toastTimer);$('#toast').textContent=t;$('#toast').classList.add('visible');toastTimer=setTimeout(()=>$('#toast').classList.remove('visible'),2600)}
$('#symbols').innerHTML=tileDefs
const prefs={sound:true,show:true,speed:'standard',dora:true,...get('prefs',{})}
const u={tab:'play',dialog:'',lesson:-1,answer:-1,done:get('done',{}),fromLesson:false,
 manual:get('manual',{hand:[],dora:[],visible:[],which:'hand',wind:1,round:0}),mi:0,ma:null,
 stats:get('stats',{rounds:0,wins:0,loss:0,gain:0}),reviews:get('reviews',[]),onlyDiff:false,ri:0,ra:null,
 config:{mode:'east',difficulty:'strong',dealer:0},rival:1}
let g=null,a=null,busy=false,riichi=false,selected=-1,timer,offline=false,rankIndex=0,scene=0
let audio
function sound(kind){
 if(!prefs.sound)return
 try{
   audio??=new (window.AudioContext||window.webkitAudioContext)()
   if(audio.state==='suspended')audio.resume()
   if(!kind)return
   const d=kind==='place'?.09:.045
   const b=audio.createBuffer(1,Math.floor(audio.sampleRate*d),audio.sampleRate),arr=b.getChannelData(0)
   for(let i=0;i<arr.length;i++){
     const t=i/audio.sampleRate
     arr[i]=(.45*(Math.random()-.5)+.55*Math.sin(t*(kind==='place'?6200:9600))+.28*Math.sin(t*14860))*Math.exp(-t*95)*.34
   }
   const src=audio.createBufferSource();src.buffer=b;src.connect(audio.destination);src.start()
 }catch{}
}
const worker=new Worker('./worker.js')
let seq=0
const callbacks=new Map()
worker.onmessage=({data})=>{const cb=callbacks.get(data.id);callbacks.delete(data.id);cb?.(data)}
worker.onerror=()=>{busy=false;toast('计算模块加载失败，联网刷新后重试')}
function ask(type,payload,cb){const id=++seq;callbacks.set(id,cb);worker.postMessage({id,type,payload})}
function schedule(){
 clearTimeout(timer)
 if(!g||g.phase!=='auto'||busy||u.dialog||u.tab!=='play'||document.hidden)return
 const delay={slow:1250,standard:620,fast:115}[prefs.speed]
 timer=setTimeout(()=>move('step'),g.last?.type==='draw'?delay*.26:delay)
}
function move(type,payload){
 if(busy)return
 busy=true;clearTimeout(timer)
 if(type==='act'){selected=-1;riichi=false;document.body.classList.add('moving')}
 ask(type,payload,data=>{
   busy=false
   document.body.classList.remove('moving')
   if(data.error){
    if(type==='restore'){toast('未能读取旧对局，已另开新局');move('new',u.config);return}
    toast(data.error);paint();return
   }
   const previous=g
   g=data.state
   const count=++scene
   put('table',data.save)
   a=null;rankIndex=0;selected=-1;riichi=false
   if(type!=='restore'&&g.last?.type==='discard')sound('place')
   if(g.result&&type!=='restore'){
     const s=u.stats,r=g.result
     if(!r.more)s.rounds++
     if(r.winner===0)s.wins++
     if(r.from===0&&!r.more)s.loss++
     // Include the riichi deposit, and in double ron book the net change once.
     if(!r.more)s.gain+=r.scores[0]-data.save.start.scores[0]
     put('stats',s)
   }else if(g.end&&previous?.result&&type==='step'){
     u.stats.gain+=g.end.scores[0]-previous.result.scores[0]
     put('stats',u.stats)
   }
   if(!g.result&&!g.end)ask('analyze',g,d=>{
     if(scene!==count)return
     if(d.error){toast(d.error);return}
     a=d.analysis
     if(selected!==-1)rankIndex=a.rows.findIndex(r=>r.tile===g.hand[selected])
     if(u.tab==='play')paintCoach()
     if(['coach','live'].includes(u.dialog))paintDialog(true)
   })
   if(u.tab==='play')paint()
   schedule()
 })
}
function send(action){
 if(!action||busy)return
 if(['discard','riichi'].includes(action.type)){
   const record=analysis=>{
   const best=analysis?.rows[0]
   if(!best)return
   u.reviews.unshift({label:title(g)+' · '+g.honba+' 本场',turn:g.players[0].river.length+1,state:g,pick:action,
    best:{tile:best.tile,riichi:best.riichi},same:best.tile===action.tile&&best.riichi===(action.type==='riichi')})
   u.reviews.length=Math.min(u.reviews.length,80);put('reviews',u.reviews)
   }
   if(a)record(a)
   else ask('analyze',g,d=>record(d.analysis))
 }
 move('act',action)
}
function header(){
 const buttons={play:'对局',scan:'读牌器',lessons:'进阶课',replay:'复盘'}
 $('#header').innerHTML=`<div class="top">
 ${act('tab:play',logo+'<span>雀研<small>RIICHI LAB</small></span>','brand','雀研 · 返回牌桌')}
 <nav>${Object.entries(buttons).map(([k,t])=>act('tab:'+k,icon(k,19)+t,k===u.tab?'on':'')).join('')}</nav>
 <div class="tools">${act('offline','<i></i>'+(offline?'离线就绪':'离线安装'),'offline '+(offline?'ready':''))}
 ${act('sound',icon(prefs.sound?'sound':'mute',21),'icon',prefs.sound?'静音':'打开音效')}${act('settings',icon('gear',22),'icon','设置')}
 ${act('new',icon('plus',17)+' 新对局','newgame')}</div></div>`
}
function coach(full=false){
 if(!prefs.show&&!full)return `<div class="emptyState">${icon('eyeoff',38)}<h3>自主练习中</h3><p>推荐已隐藏，每次选择仍会记入复盘。</p>${act('toggle','显示 AI 建议','secondary')}</div>`
 if(!a)return '<div class="emptyState">'+(g?.result||g?.end?'本局已结束':'正在读牌…')+'</div>'
 const row=a.rows[rankIndex]||a.rows[0]
 const top=a.rows[0]||a
 const message=!row||g.actions.some(x=>['tsumo','ron','abort','kan'].includes(x.type))&&rankIndex===0?a.advice:row.reason+'。'
 return `<div class="metrics"><div><span>当前牌形</span><b>${progress(a.shanten)}</b></div><div><span>${a.rows.length?'首选进张':'有效进张'}</span><b>${top.total}<small> 枚</small></b></div><div><span>巡目</span><b>${g.players[0].river.length+(g.phase==='discard'?1:0)}<small> 巡</small></b></div></div>
 ${a.rows.length?`<div class="between ranktitle"><h3>推荐打法 <small>TOP ${Math.min(5,a.rows.length)}</small></h3>${act('method',icon('info',17),'icon','分析方法')}</div>${ranking(a,rankIndex,'rank',true)}`:''}
 <div class="reason"><div class="between"><strong>${icon('ai',16)} ${row?(row.riichi?'立直 · ':'')+'切'+tileName(row.tile)+(row.furiten?' · 振听':''):'局面分析'}</strong>${!full?act('coach','查看进张'+icon('right',13),'inlineLink'):''}</div><p>${message}</p></div>
 ${full?waitsBox(row||a):''}
 ${full&&row?act('choose',row.riichi?'选择立直切'+tileName(row.tile):'选中'+tileName(row.tile),'gold wide'):''}
 ${act('live',icon('scan',18)+' 读牌器 <span>余牌与防守</span>'+icon('right',16),'readbtn')}`
}
function paintCoach(){
 if(!g||!$('#coach'))return
 const t=a?.rows[0]
 const outcomeHint=g.actions.some(x=>x.type==='tsumo'||x.type==='ron')?'可以和牌':a?.advice?.startsWith('可考虑')?'查看杠牌建议':''
 $('#coach').innerHTML=`<div class="between coachheading"><h2>${icon('ai',23)} AI 教练</h2>${act('toggle',icon(prefs.show?'eye':'eyeoff',20),'icon',prefs.show?'隐藏推荐':'展开推荐')}</div>${coach()}`
 $('#quick').innerHTML=act('coach',icon('ai',19)+'<strong>AI 教练</strong>'+(prefs.show&&a?(outcomeHint?'<b>'+outcomeHint+'</b>':t?tile(t.tile)+'<b>'+(t.riichi?'立直':'切')+tileName(t.tile)+'</b><span>'+progress(t.shanten)+' · '+t.total+' 枚</span>':'<span>'+a.advice+'</span>'):'<span>查看推荐</span>')+icon('up',16),'quickbar')+act('live',icon('scan',19),'icon','实时读牌器')
}
function paint(){
 document.body.dataset.tab=u.tab
 header()
 if(u.tab==='play'){
  if(!g)return
  $('#main').innerHTML=`<div class="tablewrap">${board(g,selected,riichi,prefs,busy)}<aside id="coach"></aside><div id="quick"></div></div>`
  paintCoach()
 }else $('#main').innerHTML=u.tab==='lessons'?school(u):u.tab==='scan'?manual(u):historyPage(u)
 paintDialog()
}
function dialogContent(){
 switch(u.dialog){
 case 'new':return ['新对局',`<h3>对局长度</h3>${choices('mode',modes,u.config.mode)}<p class="sub">一局战打完一手结算。东风战打东场，半庄战打东、南两场。连庄或延长会增加局数。</p>
 <h3>对手强度</h3>${choices('difficulty',{normal:'标准',strong:'强档'},u.config.difficulty)}
 <p class="sub">${u.config.difficulty==='strong'?'三家 AI 会向后搜索牌形变化，考虑和牌价值与防守。':'按一巡牌效和役种路线出牌，适合熟悉规则。'}</p>
 <h3>开局庄家</h3>${choices('dealer',{0:'自己',random:'随机'},u.config.dealer)}
 <p class="sub">开始后会替换当前牌局，保留已记录的复盘与进度。</p>${act('start','开始对局','gold wide')}`]
 case 'settings':return ['设置',`<h3>对手出牌速度</h3>${choices('speed',{slow:'慢速',standard:'标准',fast:'快速'},prefs.speed)}
 ${[['sound','牌桌音效'],['toggle','实时 AI 推荐'],['doraSwitch','高亮手中宝牌']].map(([k,t],i)=>act(k,t+'<i class="switch '+([prefs.sound,prefs.show,prefs.dora][i]?'on':'')+'"></i>','setting')).join('')}
 ${act('help','打法与规则'+icon('right',17),'setting')}${act('method','AI 如何判断'+icon('right',17),'setting')}${act('offline','安装与离线使用'+icon('right',17),'setting')}
 <p class="sub">雀研 1.0 · 本机存档<br>规则与对手基于 Satoshi Kobayashi 的 majiang-core 和 majiang-ai。<a href="./LICENSE-majiang.txt" target="_blank" rel="noopener">MIT 许可</a></p>`]
 case 'offline':return ['安装到 iPhone',`<h3>${offline?'已缓存，可离线使用':'正在检查离线缓存'}</h3>
 <p>在 Safari 中打开当前页面，点分享菜单，选择「添加到主屏幕」，如有「作为网页 App 打开」请开启。</p><p>从主屏幕打开一次，保持联网直到右上角显示「离线就绪」。起飞前可以开飞行模式，关闭再打开确认。</p>
 <p class="sub">对局、课程和读牌器都在本机运行。浏览器与主屏幕应用的进度可能分开保存。清除网站数据或系统回收空间会影响缓存和存档。</p>`]
 case 'help':return ['打法与规则',`<p>点牌选中，再点一次或按「打出」确认。手机上可以长按手牌放大，左右滑动挑牌，松手只选中。摸到的牌单独放在最右侧。点击对手可查看牌河和副露。鸣牌时选择组合，点「过」放弃。</p>
 <p>集齐四组面子和一对雀头，或完成七对子、国士无双。和牌必须有役。门清听牌可先点「立直」，再选择亮起的宣言牌。立直后自动摸切，能自摸、荣和或合法暗杠时停下。</p>
 <p>每家 25,000 点，有赤五、食断、里宝牌和一发。禁止食替，可双响，三家和流局。流局听牌连庄，有击飞与延长。</p>${act('tab:lessons','开始学习','gold wide')}`]
 case 'method':return ['如何读懂推荐',`<p>按打出不同牌种后的向听、未见进张、听牌质量、役种、宝牌与防守风险排序。相同牌种合并，最多列出五种合法切牌。点击一行可以对照手牌。</p>
 <p>向听越小，离听牌越近。进张是能使向听下降的未见牌，还可能在对手手里或王牌中。听牌后列出的是形状上的待牌，需另看是否有役和振听。</p>
 <p>推荐栏风险综合三家的实际威胁。读牌器中每家的风险按假设对方听牌时评估。AI 只用当前视角可见的信息，按规则和启发式估计，不代表实测胜率。</p>`]
 case 'coach':return ['AI 教练',coach(true)]
 case 'live':return ['实时读牌器',readBoard(g,a,u.rival)]
 case 'dora':return ['宝牌指示',`<p>每枚指示牌的下一张是宝牌。数牌 9 接 1，风牌东南西北循环，三元牌白发中循环。</p><h3>指示牌</h3>${strip(g.dora)}<h3>本局宝牌</h3>${strip(g.dora.map(taketile))}<p class="sub">手中的金色标记表示宝牌或赤五。宝牌加番，单独不能构成役。</p>`]
 case 'log':return ['本局记录',rivers(g)]
 case 'player':return [names[u.player]+'的牌河',rivers(g,[u.player])+(u.player?act('live','分析这家风险','gold wide'):'')]
 case 'review':return ['出牌复盘',review(u)]
 default:return []
 }
}
function paintDialog(keep=false){
 const layer=$('#layer')
 const y=keep?$('.modal')?.scrollTop||0:0
 const result=!u.dialog&&u.tab==='play'&&(g?.result||g?.end)
 if(!u.dialog&&!result){layer.innerHTML='';return}
 const [heading,content]=result?['',outcome(g)]:dialogContent()
 layer.innerHTML=`<div class="shade" ${result?'':'data-do="close"'}></div><section role="dialog" aria-modal="true" aria-label="${heading||'结算'}" class="modal ${u.dialog==='coach'?'coachdial':''}">${result?'':`<div class="between modalhead"><h2>${heading}</h2>${act('close',icon('close',20),'icon','关闭')}</div>`}${content}</section>`
 $('.modal').scrollTop=y
}
function open(name){u.dialog=name;paintDialog();schedule()}
function setTab(t){
 u.tab=t;u.dialog=''
 if(t==='lessons')u.lesson=-1
 if(t==='scan'){u.fromLesson=false;manualCalc()}
 paint();$('#main').scrollTop=0;schedule()
}
let manualId=0
function manualCalc(){
 const id=++manualId
 u.ma=null;u.mi=0;u.maError='';put('manual',u.manual)
 if(u.manual.hand.length<13)return
 ask('manual',u.manual,d=>{
    if(id!==manualId)return
    u.ma=d.analysis;u.maError=d.error
    if(u.tab==='scan')paint()
 })
}
function useHand(hand,example=false) {
 u.manual={hand:[...hand],which:'hand',dora:[],visible:[],wind:1,round:0}
 u.fromLesson=example;u.tab='scan';manualCalc();paint();$('#main').scrollTop=0
}
function select(i){
 if(g.phase!=='discard'||!actionFor(g,i,riichi))return
 if(i===selected){send(actionFor(g,i,riichi));return}
 selected=i;rankIndex=a?.rows.findIndex(r=>r.tile===g.hand[i])??0
 sound('tap');paint()
}
function selectRow(i,close=false){
 const row=a?.rows[i]
 if(!row)return
 const idx=g.hand.findIndex((t,n)=>t===row.tile&&!!(g.draw&&n===g.hand.length-1)===!!row.action.draw)
 if(idx<0)return
 rankIndex=i;selected=idx;riichi=!!row.riichi
 if(close)u.dialog=''
 paint();schedule()
}
function prefsChange(){put('prefs',prefs);paint()}
function handle(k,v){
 const n=Number(v),m=u.manual
 switch(k) {
 case 'tab':if(g)setTab(v);return
 case 'close':return open('')
 case 'new':u.config={mode:g?.mode||'east',difficulty:g?.difficulty||'strong',dealer:'0'};return open('new')
 case 'start':if(busy)return;u.dialog='';u.tab='play';paintDialog();return move('new',{...u.config,dealer:u.config.dealer==='random'?Math.floor(Math.random()*4):0})
 case 'mode':case 'dealer':case 'difficulty':u.config[k]=v;return paintDialog(true)
 case 'sound':prefs.sound=!prefs.sound;sound('tap');return prefsChange()
 case 'speed':prefs.speed=v;return prefsChange()
 case 'toggle':prefs.show=!prefs.show;return prefsChange()
 case 'doraSwitch':prefs.dora=!prefs.dora;return prefsChange()
 case 'live':if(u.dialog!=='player')u.rival=a?.rivals.find(r=>r.threat==='高')?.id||1;return open(k)
 case 'player':u.player=n;u.rival=n||1;return open(k)
 case 'settings':case 'offline':case 'method':case 'help':case 'log':case 'dora':case 'coach':return open(k)
 case 'focus':u.rival=n;return paintDialog(true)
 case 'rank':return selectRow(n)
 case 'choose':return selectRow(rankIndex,true)
 case 'tile':if(!busy)return select(n);return
 case 'riichi':riichi=!riichi;selected=-1;rankIndex=0;return paint()
 case 'confirm':return send(actionFor(g,selected,riichi))
 case 'action':return send(g.actions[n])
 case 'next':return move('step')
 case 'lesson':u.lesson=n;u.answer=-1;paint();$('#main').scrollTop=0;return
 case 'example':return useHand(lessons[u.lesson].blocks[n].tiles,true)
 case 'backlesson':u.tab='lessons';u.fromLesson=false;paint();$('#main').scrollTop=0;return
 case 'answer':u.answer=n
   if(n===lessons[u.lesson].quiz.answer){u.done[u.lesson]=true;put('done',u.done)}
   paint();$('#quiz').scrollIntoView({block:'nearest'});return
 case 'sample':return useHand(['m2','m3','m4','m6','m7','m9','p1','p2','p3','p5','p5','s3','s4','s6'])
 case 'analysisjump':$('.manualAnalysis')?.scrollIntoView({block:'start',behavior:'smooth'});return
 case 'manualrank':u.mi=n;return paint()
 case 'field':m.which=v;return paint()
 case 'wind':case 'round':m[k]=n;break
 case 'remove':m[m.which].splice(n,1);break
 case 'undo':m[m.which].pop();break
 case 'clear':m[m.which]=[];break
 case 'add':{
    const all=[...m.hand,...m.dora,...m.visible]
    if(m[m.which].length>={hand:14,dora:5,visible:123}[m.which])return toast('当前栏已满，点已有牌面移除')
    if(all.filter(t=>tileKey(t)===tileKey(v)).length>=4)return toast('同一种牌最多四枚')
    if(v[1]==='0'&&all.includes(v))return toast('每个花色只有一枚赤五')
    m[m.which].push(v);sound('tap');break
 }
 case 'togglemiss':u.onlyDiff=!u.onlyDiff;return paint()
 case 'review':u.review=n;u.ri=0;u.ra=null;open('review')
   return ask('analyze',u.reviews[n].state,d=>{if(u.review===n){u.ra=d.analysis;paintDialog(true)}})
 case 'reviewrank':u.ri=n;return paintDialog(true)
 default:return
 }
 manualCalc();paint()
}

// Long press or scrub on a touch screen to preview a full-size tile.
// Releasing only selects it. Confirm requires another deliberate action.
let touch=null, ignoreOnce=false
function preview(index){
 if(!touch)return
 const b=$('.piece[data-do="tile:'+index+'"]')
 if(!b)return
 touch.index=index;touch.shown=true
 let zoom=$('#zoom')
 if(!zoom){zoom=document.createElement('div');zoom.id='zoom';document.body.appendChild(zoom)}
 const rect=b.getBoundingClientRect(),t=g.hand[index]
 zoom.innerHTML=tile(t)+'<b>'+tileName(t)+'</b>'
 zoom.style.left=Math.max(40,Math.min(innerWidth-40,rect.x+rect.width/2))+'px'
 zoom.style.top=(rect.top-13)+'px'
}
document.addEventListener('pointerdown',e=>{
 ignoreOnce=false
 const b=e.target.closest('.piece.legal')
 if(!b||e.pointerType!=='touch'||busy||!e.isPrimary)return
 touch={x:e.clientX,index:+b.dataset.do.split(':')[1],id:e.pointerId}
 touch.timer=setTimeout(()=>{if(touch)preview(touch.index)},225)
})
document.addEventListener('pointermove',e=>{
 if(!touch||e.pointerId!==touch.id||(!touch.shown&&Math.abs(e.clientX-touch.x)<5))return
 const pieces=[...document.querySelectorAll('.piece.legal')]
 let closest=Infinity,idx=touch.index
 for(const b of pieces){
  const r=b.getBoundingClientRect(),d=Math.abs(r.left+r.width/2-e.clientX)
  if(d<closest){closest=d;idx=+b.dataset.do.split(':')[1]}
 }
 if(!touch.shown||idx!==touch.index)preview(idx)
})
function endTouch(e){
 if(!touch||e.pointerId!==touch.id)return
 const {index,shown,timer}=touch;touch=null;clearTimeout(timer);$('#zoom')?.remove()
 if(shown&&e.type==='pointerup'){
  ignoreOnce=true
  if(selected!==index)select(index)
 }
}
document.addEventListener('pointerup',endTouch)
document.addEventListener('pointercancel',endTouch)
document.addEventListener('click',e=>{
 if(ignoreOnce){ignoreOnce=false;return}

 const b=e.target.closest('[data-do]');if(!b)return
 sound();handle(...b.dataset.do.split(':'))
})
document.addEventListener('keydown',e=>{
 if(e.key==='Escape'){if(u.dialog)open('');else {selected=-1;riichi=false;rankIndex=0;paint()}}
 if(u.dialog||u.tab!=='play'||busy||!g)return
 if(e.key==='Enter'&&selected>=0&&e.target===document.body)send(actionFor(g,selected,riichi))
})
document.addEventListener('visibilitychange',schedule)
if('serviceWorker'in navigator){
 navigator.serviceWorker.register('./sw.js',{scope:'./',updateViaCache:'none'}).then(()=>navigator.serviceWorker.ready).then(()=>{
  offline=true;header();if(u.dialog==='offline')paintDialog()
 }).catch(()=>toast('未能缓存离线资源，联网后请刷新'))
}
header()
const save=get('table',null)
move(save?'restore':'new',save||u.config)
