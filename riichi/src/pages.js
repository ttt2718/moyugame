import {lessons} from './lessons.js'
import {icon,tile,tileName,series,meld,suits,winds} from './art.js'
import {act,av,names,title,choices,strip,ranking,analysisDetail,waitsBox,num,modes,progress,taketile} from './ui.js'
const number=i=>String(i+1).padStart(2,'0')
export function school(u){
 let l=lessons[u.lesson]
 if(!l){
   const groups=[...new Set(lessons.map(l=>l.group))]
   const n=Object.keys(u.done).length
   return `<div class="page"><div class="banner"><div><small>RIICHI ACADEMY</small><h1>进阶课</h1><p>从第一组面子，到最后一局的顺位判断。</p></div><div class="complete"><b>${n}</b> / ${lessons.length} 课<progress max="${lessons.length}" value="${n}"></progress></div></div>
   <div class="courses">${groups.map((g,k)=>`<section class="sheet"><h3><small>${number(k)}</small>${g}</h3>${lessons.map((l,j)=>l.group===g?act('lesson:'+j,`<span>${number(j)}</span>${l.title}${u.done[j]?icon('check',18):icon('right',15)}`,'course '+(u.done[j]?'done':'')):'').join('')}</section>`).join('')}</div></div>`
 }
 const q=l.quiz
 const illustration=(o,i)=>o.tiles?`${strip(o.tiles)}${o.tiles.length>=13&&![2,11,20].includes(u.lesson+1)?act('example:'+i,'在读牌器中练习 '+icon('right',14),'inlineLink'):''}`:''
 return `<article class="page narrow"><div class="between">${act('lesson:-1',icon('left',16)+' 课程目录','plain')}<small>第 ${u.lesson+1} / ${lessons.length} 课</small></div>
 <div class="banner"><div><small>${l.group}　/　${number(u.lesson)}</small><h1>${l.title}</h1><p>${l.intro}</p></div></div>
 <section class="sheet lesson">${l.blocks.map((b,i)=>`<div><h3>${b.title}</h3><p>${b.text}</p>${illustration(b,i)}</div>`).join('')}</section>
 <section class="sheet quiz" id="quiz"><h3>试一手</h3><p>${q.question}</p>${q.tiles?strip(q.tiles):''}
 ${q.options.map((o,i)=>act('answer:'+i,'ABC'[i]+'　'+o,'option '+(u.answer===i?(i===q.answer?'correct':'wrong'):''))).join('')}
 ${u.answer!==-1?`<p class="response">${u.answer===q.answer?'答对了。'+q.explain:'再想一步。可以回看上面的牌例后重试。'}</p>`:''}
 ${u.answer===q.answer||u.done[u.lesson]?act('lesson:'+(u.lesson+1===lessons.length?-1:u.lesson+1),(u.lesson+1===lessons.length?'返回目录':'下一课')+icon('right',16),'gold wide'):''}</section></article>`
}
export function manual(u) {
 const m=u.manual,a=u.ma,which=m.which
 const fields={hand:'手牌',dora:'宝牌指示',visible:'其他已见'}
 const order=t=>'mpsz'.indexOf(t[0])*10+(Number(t[1])||5)
 const keys=[...suits.slice(0,3).map(s=>[...s,s[0][0]+'0']),suits[3]]
 return `<section class="page">
 <div class="between"><h1>读牌器</h1>${act('live',icon('play',17)+' 读取当前对局','secondary')}</div>
 <div class="cols"><div class="sheet entry">
 <div class="between"><h3>手动录牌</h3>${act('sample','载入示例','inlineLink')}</div>
 <p class="sub">录入 13 张看进张，14 张比较切牌。手动录入按门清分析，点已录入的牌可移除。</p>
 ${choices('field',Object.fromEntries(Object.keys(fields).map(k=>[k,fields[k]+' '+m[k].length])),which)}
 <div class="inputbox">${m[which].map((t,i)=>({t,i})).sort((a,b)=>order(a.t)-order(b.t)).map(({t,i})=>act('remove:'+i,tile(t),'','移除'+tileName(t))).join('')||'<span>点下方牌面添加'+fields[which]+'</span>'}</div>
 <div class="between edit">${act('undo',icon('left',15)+'撤回','plain')}${a?act('analysisjump','查看分析'+icon('down',14),'inlineLink jump'):''}${act('clear','清空当前栏','plain')}</div>
 <div class="keypad">${keys.map(row=>'<div>'+row.map(t=>act('add:'+t,tile(t),'',tileName(t))).join('')+'</div>').join('')}</div>
 <div class="windset">场风 ${choices('round',['东','南','西','北'],m.round)}</div>
 <div class="windset">自风 ${choices('wind',['东','南','西','北'],m.wind)}</div>
 ${u.fromLesson?act('backlesson',icon('left',15)+' 回到例题','secondary wide'):''}
 </div>
 <div class="sheet manualAnalysis"><h3>${icon('ai')} 牌形分析</h3>
 ${which!=='hand'&&m.hand.length?strip(m.hand):''}
 ${m.dora.length?'<h4>宝牌</h4>'+strip(m.dora.map(taketile)):''}
 ${a?`<p>${a.advice}</p>${ranking(a,u.mi,'manualrank')}${analysisDetail(a,u.mi)}`:`<div class="emptyState">${icon('scan',46)}<h3>${m.hand.length} / 14 张</h3><p>${u.maError||(m.hand.length<13?'再录入 '+(13-m.hand.length)+' 张，开始计算进张。':'正在分析…')}</p></div>`}
 </div></div></section>`
}
export function historyPage(u) {
 const s=u.stats
 return `<section class="page narrow"><div class="banner"><div><small>REVIEW</small><h1>实战复盘</h1><p>按出牌当时可见的信息，逐手对比。</p></div></div>
 <div class="stats sheet">${[['完成局数',s.rounds],['和牌',s.wins],['放铳',s.loss],['累计得点',(s.gain>0?'+':'')+num(s.gain)]].map(([n,v])=>`<div><b>${v}</b><span>${n}</span></div>`).join('')}</div>
 <div class="between"><h3>最近出牌</h3>${act('togglemiss',u.onlyDiff?'查看全部':'只看与首选不同','secondary')}</div>
 <div class="sheet reviewlist">${u.reviews.map((r,i)=>{
    if(u.onlyDiff&&r.same)return ''
    return act('review:'+i,`<span class="reviewhead">${r.label} · 第 ${r.turn} 巡<small>${r.same?'与首选一致':'有其他选择'}</small></span>
    <span>你切 ${tile(r.pick.tile)} ${r.pick.type==='riichi'?'立直':''}</span><span>AI 首选 ${tile(r.best.tile)} ${r.best.riichi?'立直':''}</span>${icon('right',15)}`,'reviewrow')
 }).join('')||`<div class="emptyState">${icon('replay',42)}<h3>暂无${u.onlyDiff?'不同选择':'记录'}</h3><p>每次切牌后自动保留，最多 80 手。</p>${act('tab:play','回到牌桌','gold')}</div>`}</div>
 <p class="sub">仅保存在这台设备上。AI 首选是一种参考，也可以结合你自己的顺位目标和风险判断。</p></section>`
}
export function review(u){
 const r=u.reviews[u.review],a=u.ra
 if(!r)return ''
 const picked=a?.rows.find(row=>row.tile===r.pick.tile)
 return `<h3>${r.label} · 第 ${r.turn} 巡</h3>${strip(r.state.hand)}
 ${r.state.players[0].melds.map(meld).join('')}
 <p>你选择了${r.pick.type==='riichi'?'立直':''}切${tileName(r.pick.tile)}。AI 建议${r.best.riichi?'立直':''}切${tileName(r.best.tile)}。</p>
 ${a?`${picked?`<div class="reason"><strong>你的切牌 · ${progress(picked.shanten)} · ${picked.total} 枚</strong><p>${picked.reason}。</p></div>`:''}
 ${ranking(a,u.ri,'reviewrank')}${analysisDetail(a,u.ri)}`:'<p>正在复算…</p>'}
 <h3>当时的牌河</h3>${rivers(r.state)}`
}
export function rivers(g,ids=[0,1,2,3]){
 return ids.map(i=>{
 const p=g.players[i]
 return `<div class="log"><div class="between"><b>${winds[p.wind]} · ${names[i]}　${p.riichi?'立直':''}</b><span>${num(p.score)}</span></div>
 <div class="logriver">${p.river.map(t=>tile(t,(t.includes('*')?'declaration ':'')+(/[+=-]$/.test(t)?'claimed':'')+(t.includes('_')?' tsumogiri':''))).join('')||'<small>还没有打牌</small>'}</div>
 ${p.melds.length?'<div class="showmelds">'+p.melds.map(meld).join('')+'</div>':''}</div>`
 }).join('')+'<p class="sub">红线表示立直宣言，蓝点表示摸切。半透明牌已被鸣走。</p>'
}
export function outcome(g) {
 const r=g.result,e=g.end
 const scores=r?.scores||e.scores
 return `<div class="outcome"><div class="resultTitle"><small>${modes[g.mode]} · ${title(g)}</small><h2>${r?(r.winner!=null?names[r.winner]+' ':'')+r.name:'终局 · 第 '+e.rank[0]+' 名'}</h2>
 ${r&&r.type!=='draw'?`<h3>${r.yakuman?r.yakuman+' 倍役满':r.fan+' 番 '+(r.fu?r.fu+' 符':'')}　${num(r.points)} 点</h3>${strip(r.hand)}<div class="showmelds">${r.melds.map(meld).join('')}</div>
 <div class="yakus">${r.yaku.map(y=>`<span>${y.name} ${typeof y.fan==='number'?y.fan+'番':'役满'}</span>`).join('')}</div>
 <div class="indicators">指示牌 ${series(g.dora)}${r.ura.length?'　里指示牌 '+series(r.ura):''}</div>`:''}</div>
 ${[0,1,2,3].sort((i,j)=>e?e.rank[i]-e.rank[j]:scores[j]-scores[i]).map(i=>{
 const net=r?r.delta[i]:e.points[i]
 return `<div class="scorerow">${av(i)}<strong>${names[i]}</strong><small>${e?'第 '+e.rank[i]+' 名':r.from===i?'放铳':r.winner===i?r.name:r.tenpai.includes(i)?'听牌':''}</small><b>${num(scores[i])}</b><span class="${net>0?'positive':net<0?'negative':''}">${net>0?'+':''}${num(net)}${e?'pt':''}</span></div>`
 }).join('')}
 <div class="buttons">${act('tab:replay','复盘','secondary')}${act(r?'next':'new',r?r.more?'下一家和牌':'继续':'再来一场','gold')}</div></div>`
}
