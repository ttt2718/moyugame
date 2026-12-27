// All inputs come from the local seat's view. Numbers of tiles left mean "unseen",
// including tiles held by rivals and in the dead wall. The order is a strategy
// heuristic. It does not represent a measured win rate or a calibrated EV.
import M from '@kobalab/majiang-core'

const kinds = [...'mpsz'].flatMap(s => Array.from({length: s === 'z' ? 7 : 9}, (_, i) => s + (i + 1)))
const key = t => t[0] + (Number(t[1]) || 5)
const names = {m:'万',p:'筒',s:'索'}
const label = t => t[0] === 'z' ? ' 东南西北白发中'[t[1]] : (t[1] === '0' ? '赤五' : t[1]) + names[t[0]]
const digits = meld => (meld.match(/\d/g) || []).map(n => meld[0] + n)
const sum = (list, fn) => list.reduce((a,x) => a + fn(x), 0)
const {xiangting, tingpai, hule, hule_param} = M.Util
const rules = M.rule()
const simple = t => t[0] !== 'z' && !/[19]/.test(t[1])
const valueHonor = (t, round, wind) => t[0] === 'z' && (+t[1] >= 5 || +t[1] === round+1 || +t[1] === wind+1)
const progress = n => n === 0 ? '听牌' : n + ' 向听'

export function manualState(hand, dora=[], opts={}) {
    const visible = opts.visible || []
    const seen = {}
    for (const t of [...hand, ...dora, ...visible]) {
        if (!/^(?:[mps]\d|z[1-7])$/.test(t)) throw Error('请输入有效牌面')
        seen[key(t)] = (seen[key(t)] || 0) + 1
        if (seen[key(t)] > 4) throw Error(label(key(t)) + '最多四枚，赤五也计入')
        if (t[1] === '0' && seen[t]) throw Error(label(t) + '最多一枚')
        if (t[1] === '0') seen[t] = 1
    }
    if (hand.length > 14) throw Error('手牌最多十四枚')
    const players = [0,1,2,3].map(id => ({
        wind: (Number(opts.wind ?? 0) + id) % 4, score:25000, riichi:false,
        river:[], melds:[], count:id ? 13 : hand.length
    }))
    const draw = hand.length === 14 ? hand[13] : null
    const sp = new M.Shoupai(hand.slice(0,13))
    const actions = []
    if (draw) {
        sp.zimo(draw)
        for (const p of new Set(hand)) actions.push({type:'discard',tile:p,draw:p === draw})
        for (const p of M.Game.allow_lizhi(rules,sp,null,69,25000) || []) {
            if (!actions.some(a => a.type==='riichi' && a.tile===p.slice(0,2)))
                actions.push({type:'riichi',tile:p.slice(0,2),draw:p.endsWith('_')})
        }
        if (xiangting(sp) === -1) actions.push({type:'tsumo'})
    }
    return {phase:draw?'discard':'auto', manual:true, turn:0, round:Number(opts.round ?? 0),
        handNo:1,honba:0,sticks:0,left:69,dora:[...dora],hand:[...hand],visible:[...visible],
        draw,shoupai:sp.toString(),players,actions,last:null}
}

function context(state) {
    const hero = state.players[0]
    const remaining = Object.fromEntries(kinds.map(t => [t,4]))
    const red = {m:1,p:1,s:1}
    const account = t => {
        const k = key(t)
        remaining[k] = Math.max(0, remaining[k] - 1)
        if (t[1] === '0') red[t[0]] = 0
    }
    state.hand.forEach(account)
    state.dora.forEach(account)
    state.visible?.forEach(account)
    for (const p of state.players) {
        // A taken discard remains marked in the river. It is now in the meld.
        for (const t of p.river) if (!/[+=-]$/.test(t)) account(t)
        for (const m of p.melds) digits(m).forEach(account)
    }
    const dora = state.dora.map(t => M.Shan.zhenbaopai(t))
    const bonus = t => Number(t[1]==='0') + sum(dora, d => Number(key(t) === d))
    const final = state.mode==='single' || state.handNo===4 && state.round >= (state.mode==='east' ? 0:1)
    const gap = hero.score - Math.max(...state.players.slice(1).map(p=>p.score))
    const params = [0,1].map(lizhi => hule_param({rule:rules, menfeng:hero.wind,
        zhuangfeng:state.round, baopai:state.dora, lizhi}))
    const ctx = {state,hero,remaining,red,bonus,final,gap,params,
        river:new Set(hero.river.map(key)), frontier:new Map()}
    ctx.rivals = [1,2,3].map(i => readRival(ctx,i))
    ctx.pressure = Math.max(...ctx.rivals.map(r => r.weight))
    return ctx
}

function readRival({state, remaining, bonus}, id) {
    const p = state.players[id]
    const safe = new Set(p.river.map(key))
    const riichi = p.riichi || p.river.some(t => t.includes('*'))
    // Only passed tiles AFTER a riichi declaration are added to genbutsu.
    // Do not infer order by aligning rows, because calls can skip turns.
    if (riichi && state.discards) {
        let locked = false
        for (let i=0; i<state.discards.length; i++) {
            const d = state.discards[i]
            if (d.player === id && d.riichi) locked = true
            if (locked && (i+1 < state.discards.length || d.called || state.last?.type!=='discard'))
                safe.add(key(d.tile))
        }
    }
    const calls = p.melds.length
    const meldTiles = p.melds.flatMap(digits)
    const exposedDora = sum(meldTiles,bonus)
    const meldSuits = [...new Set(p.melds.map(m => m[0]).filter(t => t !== 'z'))]
    const flush = calls >= 2 && meldSuits.length === 1 && p.river.filter(t=>t[0]===meldSuits[0]).length < 2 ? meldSuits[0] : null
    const late = state.left < 24 || p.river.length >= 12
    const threat = riichi || calls >= 3 || calls >= 2 && (late || exposedDora>=2)
        ? '高' : late || calls>=2 || calls===1 && (state.left<40 || exposedDora>=2) ? '中' : '低'
    const weight = (riichi ? 1 : threat==='高' ? .72 : threat==='中' ? .36 : .06)
        * (p.wind===0 ? 1.22 : 1) * (1 + Math.min(exposedDora,3)*.08)
    const suji=[], danger={}, risk={}
    for (const t of kinds) {
        if (safe.has(t)) {
            danger[t]='现物'
            risk[t]=0
            continue
        }
        const s=t[0], n=+t[1]
        const isHonor = s==='z'
        const unseen = remaining[t]
        // Each possible ryanmen side vanishes independently by suji or a wall.
        const knownLeft = n<=3 || safe.has(s+(n-3))
        const knownRight = n>=7 || safe.has(s+(n+3))
        if (!isHonor && knownLeft && knownRight) suji.push(t)
        const possible = (a,b) => remaining[s+(n+a)]>0 && remaining[s+(n+b)]>0
        let raw
        if (isHonor) {
            raw = [0.04,.12,.37,.65,.75][unseen]
            if (valueHonor(t,state.round,p.wind) && unseen >= 2) raw += .13
        } else {
            raw = [0.03,.07,.15,.21,.23][unseen]
            if (possible(-2,-1)) raw += n===3 ? .14 : knownLeft ? 0 : .40
            if (possible(1,2)) raw += n===7 ? .14 : knownRight ? 0 : .40
            if (possible(-1,1)) raw += .14
        }
        if (flush) raw *= (isHonor || s===flush) ? 1.36 : .61
        if (bonus(t)) raw *= 1.13
        risk[t] = Math.min(raw,1.3)
        danger[t] = risk[t] < .39 ? '低' : risk[t]<.74 ? '中' : '高'
    }
    const summary = []
    if (riichi) summary.push(p.wind===0?'庄家立直':'已立直')
    if (flush) summary.push('可能在做' + names[flush] + '子染手')
    else if (calls) summary.push('已亮 ' + calls + ' 组')
    if (exposedDora) summary.push('亮出 ' + exposedDora + ' 枚宝牌')
    if (riichi) summary.push('优先打现物，筋仍可能放铳')
    else if (calls>=3) summary.push('手牌很短，按接近听牌处理')
    else if (late) summary.push('已到后段，留意默听')
    else if (!summary.length) summary.push('门清，暂未见明显攻势')
    return {id,threat,note:summary.join('，'),safe:[...safe],suji,danger,risk,weight,riichi:!!riichi}
}

function dangerFor(ctx,t) {
    const risks = ctx.rivals.map(r=>r.risk[key(t)] * r.weight)
    const risk = .82 * Math.max(...risks) + .18 * sum(risks,x=>x)
    const danger = risk===0 ? '现物' : risk<.27 ? '低' : risk<.66 ? '中' : '高'
    return {risk,danger}
}

// Cached suit partitions keep near-tenpai lookahead inexpensive on mobile.
// The base-five index ignores red status. Each frontier entry packs a pair
// (64), complete melds (8 each), and up to seven incomplete groups (1 each).
// Pairs can also serve as incomplete groups. Combine the four frontiers,
// rejecting combinations with more than one head. Keep special hands separate.
const cache = [new Map([[0,[0]]]),new Map([[0,[0]]])]
function groups(c, honor) {
    let id=0
    for (let i=c.length-1;i>0;i--) id=id*5+c[i]
    const table=cache[+honor]
    if(table.has(id))return table.get(id)
    let n=1
    while (!c[n]) n++
    const best = new Int8Array(16).fill(-1)
    const add = (data, bonus) => {
        for (let i=0; i<data.length; i++) {
            const x = data[i] + bonus
            if (x<128 && (x&7)>best[x>>3]) best[x>>3] = x&7
        }
    }
    c[n]--
    add(groups(c,honor),0)
    if(c[n]) {
        c[n]--
        const tail=groups(c,honor)
        add(tail,1)
        add(tail,64)
        if(c[n]) {
            c[n]--
            add(groups(c,honor),8)
            c[n]++
        }
        c[n]++
    }
    if(!honor) {
        if(c[n+1]) {
            c[n+1]--
            add(groups(c,honor),1)
            if(c[n+2]) {
                c[n+2]--
                add(groups(c,honor),8)
                c[n+2]++
            }
            c[n+1]++
        }
        if(c[n+2]) {
            c[n+2]--
            add(groups(c,honor),1)
            c[n+2]++
        }
    }
    c[n]++
    // Drop any decomposition dominated on both meld and partial counts.
    const list=[]
    for(const head of [0,8]) {
        let high=-1
        for(let i=head+4; i>=head; i--) if(best[i]>high) {
            list.push(i*8+best[i]); high=best[i]
        }
    }
    if(table.size>12000) {table.clear(); table.set(0,[0])}
    table.set(id,list)
    return list
}
function distance(sp) {
  const c=sp._bingpai
  const m=groups(c.m,false),p=groups(c.p,false),s=groups(c.s,false),z=groups(c.z,true)
  let min=8
  for(let a=0;a<m.length;a++)for(let b=0;b<p.length;b++)for(let d=0;d<s.length;d++)for(let e=0;e<z.length;e++) {
     const x=m[a]+p[b]+s[d]+z[e]
     if(x>=128) continue
     const meld=(x>>3&7)+sp._fulou.length
     const n=8-2*meld-Math.min(4-meld,x&7)-(x>>6)
     if(n<min)min=n
  }
  if(!sp._fulou.length) min=Math.min(min,M.Util.xiangting_qidui(sp),M.Util.xiangting_guoshi(sp))
  return min
}

function structure(sp,ctx,extra=[]) {
    const shanten = xiangting(sp)
    const all = tingpai(sp,distance) || []
    const furiten = shanten===0 && (ctx.state.tempFuriten && (ctx.hero.riichi || !extra.length)
        || all.some(t => ctx.river.has(t) || extra.includes(t)))
    const waits = all.map(tile => ({tile,count:ctx.remaining[tile]})).filter(w=>w.count>0)
    return {shanten,waits,furiten:!!furiten,total:sum(waits,w=>w.count)}
}

// Compute score separately for every wait and red/ordinary variation. No
// speculative ura, ippatsu or last-tile yaku. A structurally valid wait can have
// zero legal ron value, e.g. after calling without a yaku.
function readyValue(sp, info, ctx, canRiichi) {
    let dama=0, declared=0, legal=0, tsumo=0, tsumoDeclared=0
    const plainScores=[], declaredScores=[], misses=[]
    for (const {tile,count} of info.waits) {
        const red = tile[0]!=='z' && tile[1]==='5' ? ctx.red[tile[0]] : 0
        const variants = red ? [[tile,count-1],[tile[0]+0,1]] : [[tile,count]]
        for (const [p,n] of variants) if (n>0) {
            const complete = sp.clone().zimo(p)
            const ron = hule(sp,p+'+',ctx.params[+!!ctx.hero.riichi])?.defen || 0
            if (ron) { legal += n; plainScores.push(ron) }
            else if (!misses.includes(tile)) misses.push(tile)
            dama += ron*n
            tsumo += (hule(complete,null,ctx.params[+!!ctx.hero.riichi])?.defen || 0)*n
            if (canRiichi) {
                const score = hule(sp,p+'+',ctx.params[1])?.defen || 0
                declared += score*n
                declaredScores.push(score)
                tsumoDeclared += (hule(complete,null,ctx.params[1])?.defen || 0)*n
            }
        }
    }
    const total = info.total || 1
    const allYaku = legal>0 && legal===info.total
    const late = ctx.state.left < 12
    const highEnough = dama/total >= (ctx.hero.wind===0 ? 11600 : 7700)
    const lead = ctx.final && ctx.gap>0
    const weak = total<=3 && (late || ctx.pressure>.7)
    const riichi = !!(canRiichi && info.total && !info.furiten &&
        !(allYaku && (highEnough || lead || weak || late)) &&
        !(weak && late && total<3 && !lead))
    const value = ((riichi ? tsumoDeclared : tsumo)*.36 +
        (info.furiten ? 0 : (riichi ? declared : dama)*.64)) / total
    const scores = riichi ? declaredScores : plainScores
    const lo = Math.min(...scores), hi = Math.max(...scores)
    const range = !scores.length || info.furiten ? '' : (lo===hi ? String(lo) : lo+'–'+hi)
    return {riichi,value,legal,highEnough,allYaku,lead,range,misses}
}

// For a one-away hand, enumerate its effective next draws and choose the best
// resulting tenpai discard for each. Cache identical follow-up shapes, but
// subtract the simulated draw and detect new furiten separately for each path.
function tenpaiOutlook(sp, info, ctx, discarded) {
    let quality = 0
    for (const {tile,count} of info.waits) {
        const next = sp.clone().zimo(tile)
        let best = 0
        for (const p of new Set(next.get_dapai().map(t=>t.slice(0,2)))) {
            const b = next.clone().dapai(p)
            const k = b.toString()
            let options = ctx.frontier.get(k)
            if (options===undefined) {
                options = null
                if (distance(b)===0) {
                    options = tingpai(b,distance).map(t => ({
                        t, pts: hule(b,t+'+',ctx.params[+(b.menqian && ctx.state.left>=8 && ctx.hero.score>=1000)])?.defen || 0
                    }))
                }
                ctx.frontier.set(k,options)
            }
            if (!options) continue
            const furiten = options.some(({t})=>ctx.river.has(t) || key(p)===t || t===discarded)
            const worth = sum(options,({t,pts}) =>
                Math.max(0,ctx.remaining[t]-Number(t===tile)) * Math.log2(1+pts/1500))
            best = Math.max(best,worth*(furiten ? .42 : 1))
        }
        quality += best*count
    }
    return quality / Math.max(1,info.total)
}

function potential(sp,ctx) {
    const b = sp._bingpai
    const counts={m:0,p:0,s:0,z:0}
    let honor=0,pairs=0,outside=0,dora=0,links=0,triplet=0,fixedHonor=false,livePair=false
    for (const t of kinds) {
        const s=t[0], n=+t[1], c=b[s][n]
        if (!c) continue
        counts[s] += c
        dora += ctx.bonus(t)*c
        if (!simple(t)) outside += c
        if (c>=2) pairs++
        if (c>=3) triplet++
        if (s==='z') {
            if (valueHonor(t,ctx.state.round,ctx.hero.wind)) {
                if (c>=3) { honor++; fixedHonor=true }
                else if (c===2 && ctx.remaining[t]) { honor += .53; livePair=true }
                else if (c===1 && ctx.remaining[t]>=2) honor += .12
            }
        } else {
            if (n>=2 && n<=7 && b[s][n+1]) links+=.77
            if (n>=3 && n<=7) links+=.26
            else if (n===2 || n===8) links+=.13
            if (n<8 && b[s][n+2]) links+=.22
        }
    }
    dora += b.m[0]+b.p[0]+b.s[0]
    for (const m of sp._fulou) {
        const ts = digits(m)
        counts[m[0]] += 3
        dora += sum(ts,ctx.bonus)
        if (valueHonor(ts[0],ctx.state.round,ctx.hero.wind)) { honor++; fixedHonor=true }
        if (ts.some(t => !simple(t))) outside+=3
        if (key(ts[0])===key(ts[1])) triplet++
    }
    const suited = Math.max(counts.m,counts.p,counts.s)
    const flush = suited>=7 && suited+counts.z>=11
        && sp._fulou.every(m => m[0]==='z' || counts[m[0]]===suited)
    const trips = triplet>=2 && triplet+pairs>=4
        && sp._fulou.every(m => /^(\w)(\d)\2\2/.test(m.replace(/0/g,'5')))
    const plausible = fixedHonor || livePair || outside===0 || flush || trips
    const shape = links + (pairs>=5 && !sp._fulou.length ? 2 : 0)
    const bonus = Math.min(dora,5)*3.2 + honor*3 + Number(flush)*2.2 + Number(trips)*1.6
        + (outside===0 ? 2.4 : 0) + shape - (!sp.menqian && !plausible ? 5 : 0)
    return {bonus,dora,plausible,flush,fixedHonor,livePair,trips,outside}
}

function plan(sp,ctx) {
    const {state,hero,pressure} = ctx
    const actions = new Map()
    const declarations = new Map()
    for (const a of state.actions) {
        if (a.type==='discard' || a.type==='riichi') {
            const choices = a.type==='discard' ? actions : declarations
            if (!choices.has(a.tile) || a.draw) choices.set(a.tile,a)
        }
    }
    const rows = []
    for (const [tile,action] of actions) {
        const kept = sp.clone().dapai(tile)
        const info = structure(kept,ctx,[key(tile)])
        const value = potential(kept,ctx)
        const risk = dangerFor(ctx,tile)
        const ready = !info.shanten ? readyValue(kept,info,ctx,declarations.has(tile)) : null
        const riichi = !!ready?.riichi
        rows.push({tile,action:riichi ? declarations.get(tile) : action,...info,...risk,riichi,kept,value,ready})
    }
    if (!rows.length) return []
    const min = Math.min(...rows.map(r=>r.shanten))
    const bestDora = Math.max(...rows.filter(r=>r.shanten===min).map(r=>r.value.dora))
    const lead = ctx.final && ctx.gap>=4000
    const goal = ctx.final && ctx.gap<0 && hero.score<Math.min(...state.players.slice(1).map(p=>p.score))
    const retreat = ((min===0 ? 14 : min===1 ? 29 : 46) + (lead?9:0) + (state.left<15?6:0))
        * (goal ? .55 : 1) * (min<=1 && bestDora>=2 ? .78:1)
    const maxTotal = Math.max(...rows.filter(r=>r.shanten===min).map(r=>r.total))
    for (const row of rows) {
        const {shanten:n,total,risk,ready,value,kept,tile,furiten} = row
        const signals = []
        let points = -20*n
        if (ready) {
            // Wait quality, ordinary yaku restrictions and points are evaluated
            // separately. A completely dead wait is rarely worth preserving.
            points += 10*Math.log1p(total) + 5.4*Math.log2(1+ready.value/1600)
                - (furiten ? 6 : 0) - (!ready.value && state.left>=4 ? 22 : 0)
            if (total===0) signals.push('待牌已全部可见')
            else if (furiten) signals.push('振听，只能自摸')
            else if (row.riichi) signals.push(ready.legal===0 ? '立直补役' : '立直增加打点')
            else if (hero.riichi) signals.push('立直后摸切')
            else if (!ready.legal) signals.push(kept.menqian ? '无役，留待自摸或改良' : '常规和牌无役，需改良')
            else if (!ready.allYaku) signals.push(ready.misses.map(label).join('、')+'无役')
            else if (kept.menqian) signals.push(ready.highEnough?'已有高打点，默听':ready.lead?'领先可默听收局':'默听保留改良')
            else signals.push('副露后有役听牌')
            if (ready.range) signals.push('常规荣和 '+ready.range+' 点')
        } else {
            points += 10*Math.log1p(total/(n===1 ? 4 : 8)) + value.bonus
            if (min===1 && n===1) {
                const quality = tenpaiOutlook(kept,row,ctx,key(tile))
                points += 4.4*Math.log1p(quality) - 8
                if (quality>=10 && total>0) signals.push('改良后听牌质量好')
            }
            if (!kept.menqian && !value.plausible) signals.push('副露后需留意役种')
            else if (n>min) signals.push('退至 '+progress(n))
            else if (total===maxTotal) signals.push('同向听中进张最多')
            else if (total<maxTotal) signals.push('比最宽选择少 '+(maxTotal-total)+' 枚')
            if (M.Util.xiangting_guoshi(kept)===n) signals.push('可走国士无双')
            else if (M.Util.xiangting_qidui(kept)===n && n<=2) signals.push('可走七对子')
            else if (value.fixedHonor) signals.push('保留役牌刻子')
            else if (value.livePair) signals.push('保留役牌对子')
            else if (value.flush) signals.push('有染手空间')
            else if (!value.outside) signals.push('保留断幺九路线')
            else if (value.dora && !ctx.bonus(tile)) signals.push('保留宝牌')
            if (signals.length<2 && !ctx.bonus(tile)) {
                const s=tile[0], i=+tile[1]||5, b=kept._bingpai[s]
                const distance = s==='z' ? Infinity : [1,2].find(k=>b[i-k] || b[i+k]) || Infinity
                if (b[i]) signals.push(b[i]===1 ? '拆开对子' : b[i]===2 ? '拆刻留对' : '保留刻子')
                else if (distance===Infinity) signals.push(s==='z' ? '先处理单张字牌' : '先处理孤张')
                else if (distance===1 && i>=2 && i<=8 && (i>2 && b[i-1] || i<8 && b[i+1])) signals.push('会拆开相邻的中张')
            }
        }
        if (ctx.bonus(tile)) signals.push(tile[1]==='0'?'会损失赤宝牌':'会损失宝牌')
        if (pressure>.6) {
            const targets = ctx.rivals.filter(r=>r.weight>.6)
            if (targets.every(r=>r.safe.includes(key(tile)))) signals.unshift('对主要威胁是现物')
            else if (row.danger==='高') signals.unshift('放铳风险高')
            else if (row.danger==='低') signals.unshift('相对安全')
        }
        if (n>0 && !total && state.left>=4) points-=20
        if (!state.manual) points -= retreat*risk
        if (tile[1]==='0') points-=.1
        row.reason = signals.slice(0,3).join('，')
        row.score = points
    }
    rows.sort((a,b)=>b.score-a.score || b.total-a.total || Number(b.action.draw)-Number(a.action.draw))
    return rows.map(({kept,value,ready,risk,score,...r})=>r)
}

function callPlan(sp,ctx,current) {
    let best
    for (const action of ctx.state.actions) {
        if (!['chi','pon'].includes(action.type)) continue
        const open = sp.clone().fulou(action.meld)
        for (const p of open.get_dapai()) {
            const tile = p.slice(0,2)
            const kept = open.clone().dapai(p)
            if (xiangting(kept)>=current.shanten) continue
            const info = structure(kept,ctx,[key(tile)])
            if (!info.total) continue
            const val = potential(kept,ctx)
            const ready = info.shanten===0 && readyValue(kept,info,ctx,false)
            if (ready ? !ready.value || info.furiten : !val.plausible) continue
            const {risk} = dangerFor(ctx,tile)
            if (risk>.65 && (!ready || ready.value<3900)) continue
            if (sp.menqian && !ready && !val.fixedHonor && !val.flush && ctx.state.left>32) continue
            const score = Math.log1p(info.total)+val.bonus*.08-risk*4 + Math.log1p((ready?.value || 0)/2000)
            if (!best || score>best.score) best={score,action,tile,info}
        }
    }
    if (!best) return '建议过。先保留牌形，避免鸣牌后打点不足或失去防守空间。'
    const act = best.action.type==='chi' ? '吃' : '碰'
    const group = digits(best.action.meld).map(t=>t[1]==='0'?'5':t[1]).join('')
    const meld = best.action.meld[0]==='z' ? label(best.action.meld) : group+names[best.action.meld[0]]
    return '可'+act+meld+'，再切'+label(best.tile)+'，进入'+progress(best.info.shanten)+'，未见进张 '+best.info.total+' 枚。'
}

function guidance(sp,ctx,rows,current) {
    const {actions,phase,left} = ctx.state
    if (ctx.state.manual && ctx.state.hand.length<13) return '输入 13 枚牌可查进张，输入 14 枚牌可比较切牌。'
    if (actions.some(a=>a.type==='ron')) return '可以荣和。跳过会造成振听，立直后将持续到本局结束。'
    if (actions.some(a=>a.type==='tsumo')) return '建议自摸和牌。下列切牌仅供比较。'
    if (actions.some(a=>a.type==='abort') && current.shanten>=4) return '起手较远，可宣告九种九牌流局。'
    if (phase==='call') return callPlan(sp,ctx,current)
    // For self-kan, recompute waits BEFORE the replacement draw. Do not
    // assign a made-up benefit to an unknown indicator or rinshan tile.
    if (phase==='discard' && ctx.pressure<.6 && left>=12) {
        for (const a of actions) {
            if (a.type!=='kan') continue
            const kept = sp.clone().gang(a.meld)
            const info = structure(kept,ctx)
            if (info.shanten>1 || info.shanten>current.shanten || !info.total || info.furiten) continue
            if (info.shanten===rows[0]?.shanten && info.total<rows[0].total) continue
            if (!kept.menqian && !(info.shanten ? potential(kept,ctx).plausible : readyValue(kept,info,ctx,false).value)) continue
            const dark = /\d{4}$/.test(a.meld)
            return '可考虑'+(dark?'暗杠':'加杠')+label(key(a.meld))+'，补牌前为'+progress(info.shanten)+'。新宝牌也可能帮助对手。'
        }
    }
    if (rows.length) {
        const best=rows[0]
        const prefix = best.riichi ? '建议立直，切' : '建议切'
        return prefix+label(best.tile)+'，'+best.reason+'。'
    }
    if (current.furiten) return '当前振听，所有待牌都不能荣和，仍可自摸。'
    if (current.shanten===0) {
        if (!current.total) return '已听牌，但和牌已全部可见。可考虑改听。'
        const {legal,allYaku,misses,range} = readyValue(sp,current,ctx,false)
        if (!legal) return sp.menqian ? '默听暂时无役，可自摸或在下次摸牌时考虑立直。' : '已听牌但常规和牌无役，需调整牌形。'
        if (!allYaku) return misses.map(label).join('、')+'无役，其他有役待牌可荣和。'
        return '已经听牌，常规荣和 '+range+' 点，不含本场和供托。'
    }
    if (left<16 && ctx.pressure>.65) return '牌山将尽，先检查对手的现物，再决定是否追听。'
    return '进张按未见牌统计，包括对手手牌和王牌中的牌。'
}

export function analyze(state) {
    const ctx = context(state)
    const sp = M.Shoupai.fromString(state.shoupai)
    const rows = plan(sp,ctx)
    const shanten = xiangting(sp)
    const current = sp._zimo ? rows[0] || {waits:[],total:0,furiten:state.furiten} : structure(sp,ctx)
    const advice = guidance(sp,ctx,rows,{...current,shanten})
    return {manual:!!state.manual,shanten,waits:current.waits,total:current.total,furiten:!!current.furiten,rows,
        remaining:ctx.remaining,rivals:ctx.rivals.map(({weight,risk,...r})=>r),advice}
}
