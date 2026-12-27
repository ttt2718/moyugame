import {icon,tile,tileName,series,suits,winds,tileKey,meld} from './art.js'
export const names=['你','枫','凛','宗介'], modes={single:'一局战',east:'东风战',south:'半庄战'}, labels={pon:'碰',chi:'吃',kan:'杠',ron:'荣和',tsumo:'自摸',abort:'九种九牌',pass:'过',discard:'切',riichi:'立直'}
export const num=n=>Number(n).toLocaleString('en-US'), progress=n=>n<0?'已成形':n===0?'听牌':n+' 向听'
export const act=(name,txt,cls='',hint='')=>`<button type="button" data-do="${name}" class="${cls}"${hint?' aria-label="'+hint+'" title="'+hint+'"':''}>${txt}</button>`
export const av=i=>`<span class="avatar av${i}"></span>`
export const title=g=>winds[g.round]+(' 一二三四'[g.handNo])+'局'
export const taketile=t=>t[0]+(t[0]==='z'?(+t[1]<5?+t[1]%4+1:(+t[1]-4)%3+5):(+t[1]||5)%9+1)
export const strip=a=>`<div class="strip" style="--n:${a.length}">${series(a)}</div>`
export const hint=t=>`<span class="risk r${t}">${t==='现物'?t:t+'危'}</span>`
export const choices=(what,arr,current)=>`<div class="choices">${Object.entries(arr).map(([k,v])=>act(what+':'+k,v,k==current?'on':'')).join('')}</div>`
export function actionFor(g,i,riichi=false) {
  const t=g.hand[i],draw=!!g.draw&&i===g.hand.length-1
  return g.actions.find(a=>a.type===(riichi?'riichi':'discard')&&a.tile===t&&!!a.draw===draw)
}
function player(g,i) {
  const p=g.players[i],active=(g.phase==='call'?0:g.turn)===i
  return act('player:'+i,`${av(i)}<span class="nametag"><span><b class="wind ${p.wind===0?'oya':''}">${winds[p.wind]}</b>${names[i]}</span><strong>${num(p.score)}</strong></span>${p.riichi?'<i class="riitag">立直</i>':''}`,`player seat${i} ${active?'active':''}`,names[i]+' · 查看牌河')
}
function backs(g,i) {
  const p=g.players[i]
  return `<div class="rack side${i}" aria-hidden="true">${'<span class="back"></span>'.repeat(p.count)}${p.melds.map(meld).join('')}</div>`
}
function river(g,i,pick) {
  const p=g.players[i],last=g.last, list=p.river
  return `<div class="river pos${i} ${list.length>18?'tight':''}">${list.map((t,k)=>tile(t,[(t.includes('*')?'declaration':''),(/[+=-]$/.test(t)?'claimed':''),(pick&&tileKey(t)===tileKey(pick)?'matching':''),(k===list.length-1&&last?.type==='discard'&&last.player===i?'latest':'')].join(' '))).join('')}</div>`
}
function compass(g) {
  return `<div class="compass"><div class="inner"><div class="round">${title(g)}</div>
   <span class="wall">余 <b>${g.left}</b> 枚</span>
   <div class="counters"><i></i>${g.honba}<i></i>${g.sticks}</div></div>
   ${g.players.map((p,i)=>`<span class="compassWind cw${i} ${(g.phase==='call'?0:g.turn)===i?'active':''}">${winds[p.wind]}</span>`).join('')}</div>`
}
export function handView(g,selected,riichi,prefs) {
  const dora=g.dora.map(taketile)
  return `<div class="hand ${g.phase==='discard'?'myturn':''}">${g.hand.map((t,i)=>{
    const draw=g.draw&&i===g.hand.length-1
    const legal=actionFor(g,i,riichi)
    return act('tile:'+i,tile(t,(prefs.dora&&(t[1]==='0'||dora.includes(tileKey(t)))?'bonus':'')),`piece ${draw?'draw':''} ${selected===i?'selected':''} ${legal?'legal':'locked'}`,(draw?'摸牌 ':'')+tileName(t))
  }).join('')}${g.players[0].melds.map(meld).join('')}</div>`
}
export function controls(g,selected,riichi,busy) {
  let line='', buttons=''
  if(g.phase==='discard') {
    line=riichi?'选择立直宣言牌':selected!==-1?'再点一次打出'+tileName(g.hand[selected]):'请选择要打出的牌'
    if(g.actions.some(a=>a.type==='riichi'))buttons+=act('riichi',riichi?'取消立直':'立直',riichi?'secondary':'danger')
    if(selected!==-1)buttons+=act('confirm',riichi?'立直 · 打出':'打出 '+tileName(g.hand[selected]),'gold')
  }else if(g.phase==='call'){
    line=names[g.last.player]+(g.last.type==='kan'?' 加杠 ':' 打出 ')+tileName(g.last.tile)
  }else if(g.phase==='auto'){
    line=(g.players[0].riichi?'立直中 · ':'')+(g.last?.riichi?names[g.last.player]+' 立直':g.last?.type==='draw'?names[g.turn]+' 摸牌中':names[g.turn]+' '+(labels[g.last?.type]||'')+(g.last?.tile?tileName(g.last.tile):''))
  }
  if(!riichi)g.actions.forEach((a,k)=>{
    if(!['discard','riichi'].includes(a.type))
      buttons+=act('action:'+k,labels[a.type]+(a.meld?meld(a.meld):''),a.type==='pass'?'secondary':a.type==='ron'||a.type==='tsumo'?'danger':'gold')
  })
  return `<div class="controls ${buttons?'hasbuttons':''}"><span class="prompt">${g.phase==='discard'&&!riichi&&selected<0?'<b>轮到你了</b><em></em>':''}${busy?'思考中…':line}</span>${buttons?'<div class="actions">'+buttons+'</div>':''}</div>`
}
export function board(g,selected,riichi,prefs,busy){
 return `<section class="board" aria-label="日麻牌桌">
  <div class="frame"></div>
  ${act('new',modes[g.mode]+'<span>·</span>'+(g.difficulty==='strong'?'强档':'标准')+icon('down',14),'mode')}
  ${act('dora','<span>宝牌指示</span><span class="strip">'+series(g.dora)+'<span class="back"></span>'.repeat(5-g.dora.length)+'</span>','dora')}
  ${[1,2,3].map(i=>backs(g,i)).join('')}
  ${compass(g)}
  ${[0,1,2,3].map(i=>river(g,i,g.hand[selected])).join('')}
  ${[0,1,2,3].map(i=>player(g,i)).join('')}
  ${g.furiten?'<div class="furiten">'+(g.tempFuriten?'同巡振听':'振听')+'</div>':''}
  ${controls(g,selected,riichi,busy)}
  ${handView(g,selected,riichi,prefs)}
  ${act('log',icon('replay',17)+'<span>本局记录</span>','logbtn','本局记录')}
 </section>`
}
export function waitsBox(row){
 if(!row)return ''
 return `<div class="waits"><div class="between"><strong>${row.shanten===0?'待牌':'有效进张'}</strong><span>${row.waits.length} 种 · ${row.total} 枚未见</span></div><div class="tiles">${row.waits.map(w=>`<span>${tile(w.tile)}<small>×${w.count}</small></span>`).join('')||'<small>暂无未见进张</small>'}</div></div>`
}
export function ranking(a,idx=0,action='rank',compact=false) {
  const rows=a.rows.slice(0,5)
  if(!rows.length)return ''
  return `<div class="ranking ${compact?'compact':''}">
    <div class="rankhead"><span>推荐切牌</span><span>向听</span><span>进张</span><span>风险</span></div>
    ${rows.map((r,i)=>act(action+':'+i,`<span class="ranktile"><i>${i+1}</i>${tile(r.tile)}<strong>${r.riichi?'立直':tileName(r.tile)}</strong></span><span>${progress(r.shanten)}</span><span>${r.total}<small> 枚</small></span>${a.manual?"<span>—</span>":hint(r.danger)}`,`rankrow ${i===idx?'chosen':''}`)).join('')}
  </div>`
}
export function analysisDetail(a,index,more=true) {
 const row=a.rows[index]||a.rows[0]||a
 return `<div class="reason"><div class="between"><strong>${row.tile?('切'+tileName(row.tile)+(row.riichi?' · 立直':'')):progress(row.shanten)}${row.furiten?' · 振听':''}</strong><span>${row.waits.length} 种进张</span></div><p>${row.reason?row.reason+'。':a.advice}</p></div>${more?waitsBox(row):''}`
}
export function readBoard(g,a,id) {
 if(!a)return '<p>正在分析牌面…</p>'
 const rival=a.rivals.find(r=>r.id===id)
 return `<div class="reader">
 <h3>未见牌计数</h3><p class="sub">已扣除你的手牌、牌河、副露和指示牌。未见牌包括对手手牌和王牌，赤五与普通五合计。</p>
 <div class="counter">${suits.map(s=>`<div>${s.map(t=>`<span class="${!a.remaining[t]?'empty':''}">${tile(t)}<b>${a.remaining[t]}</b></span>`).join('')}</div>`).join('')}</div>
 <h3>对手判断</h3>
 ${choices('focus',Object.fromEntries(a.rivals.map(r=>[r.id,names[r.id]+' · '+r.threat+'威胁'])),id)}
 <p>${rival.note}。</p><p class="sub">下面按这家已经听牌估算每张牌的放铳风险。</p>
 <div class="deftiles">${g.hand.map(t=>`<span>${tile(t)}${hint(rival.danger[tileKey(t)])}</span>`).join('')}</div>
 <h4>现物</h4>${rival.safe.length?strip(rival.safe):'<p>尚无现物。</p>'}
 <h4>筋</h4>${rival.suji.length?strip(rival.suji):'<p>暂时没有可参考的筋。</p>'}
 <p class="sub">现物可防这家的荣和。筋主要防两面，仍可能遇到嵌张、边张、双碰或单骑。风险等级根据公开信息推算。</p></div>`
}
