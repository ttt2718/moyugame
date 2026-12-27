import test from 'node:test'
import assert from 'node:assert/strict'
import M from '@kobalab/majiang-core'
import {analyze, manualState} from '../src/analysis.js'

const hand = str => str.match(/[mpsz]\d+/g).flatMap(g=>[...g.slice(1)].map(c=>g[0]+c))
const state = (s,dora=[],options={}) => manualState(hand(s),dora,options)

test('Current waits combine red fives and subtract indicators, calls, marked discards and own tiles once', () => {
    const s = state('m123p234s3406z555',['s2'],{visible:['s7']})
    s.players[1].river = ['p0_-','s7_']
    s.players[2].melds = ['p340-','z4444+']
    s.players[3].river = ['z4+','p5']
    const a = analyze(s)
    assert.equal(a.remaining.p5,2)
    assert.equal(a.remaining.p3,2)
    assert.equal(a.remaining.s5,3)
    assert.equal(a.remaining.s2,3)
    assert.equal(a.remaining.s7,2)
    assert.equal(a.remaining.z4,0)
    assert.equal(Object.keys(a.remaining).length,34)
})

test('13 tiles support kokushi, seven pairs, ordinary three-way waits and open calls', () => {
    const k = analyze(state('m19p19s19z1234567'))
    assert.equal(k.shanten,0)
    assert.equal(k.total,39)
    assert.equal(k.waits.length,13)
    assert.deepEqual(analyze(state('m1122p3344s5577z1')).waits,[{tile:'z1',count:3}])
    const f = analyze(state('m12345678p234s22',['m3']))
    assert.deepEqual(f.waits,[{tile:'m3',count:2},{tile:'m6',count:3},{tile:'m9',count:4}])
    assert.equal(f.total,9)
    const s = state('m123p234s45z77')
    s.manual=false
    s.shoupai += ',s789-'
    s.players[0].melds = ['s789-']
    s.players[3].river=['s9-']
    assert.equal(analyze(s).shanten,0)
    assert.match(analyze(s).advice,/无役/)
})

test('Furiten checks the whole theoretical wait even when the offending tile is exhausted', () => {
    const s = state('m12345678p234s22')
    s.players[0].river = ['m3_','m3','m3']
    const a = analyze(s)
    assert.equal(a.furiten,true)
    assert.equal(a.total,7)
    assert(!a.waits.some(w=>w.tile==='m3'))
    const b = state('m12345678p234s22z1')
    b.players[0].river = ['m3']
    const row = analyze(b).rows.find(r=>r.tile==='z1')
    assert.equal(row.furiten,true)
    assert.equal(row.riichi,false)
})

test('Top choices are executable actions, red and ordinary fives remain distinct', () => {
    const s = state('m12345678p234s22z1')
    const a = analyze(s)
    assert.equal(a.rows[0].tile,'z1')
    assert.equal(a.rows[0].riichi,true)
    assert.equal(a.rows[0].action.type,'riichi')
    assert.equal(a.rows[0].total,10)
    for (const r of a.rows) assert(s.actions.includes(r.action))
    const red = analyze(state('m123p123s3405z1123')).rows
    assert(red.findIndex(r=>r.tile==='s5') < red.findIndex(r=>r.tile==='s0'))
    const b = analyze(state('m11223344556677'))
    assert.match(b.advice,/自摸/)
    assert.equal(b.shanten,-1)
    assert.throws(()=>manualState(['m0','m0']))
    assert.throws(()=>manualState(['m0','m5','m5'],['m5'],{visible:['m5']}))
    assert.throws(()=>manualState(['z8']))
})

test('Genbutsu includes post-riichi passed tiles, no partial suji on 4 through 6', () => {
    const s = state('m113p359s269z12567')
    s.manual=false
    s.players[1].river=['m1','p0*']
    s.players[1].riichi=true
    s.players[2].river=['m9','s6']
    s.discards=[{player:2,tile:'m9'},{player:1,tile:'p0',riichi:true},{player:2,tile:'s6'}]
    s.last={type:'draw',player:0}
    const a=analyze(s)
    const p=a.rivals[0]
    assert.equal(p.threat,'高')
    assert.equal(p.danger.p5,'现物')
    assert.equal(p.danger.s6,'现物')
    assert.notEqual(p.danger.m9,'现物')
    assert(p.suji.includes('s3') && p.suji.includes('s9') && !p.suji.includes('m4'))
    assert(p.safe.includes(a.rows[0].tile.replace('0','5')))
    s.players[1].river.push('m7_')
    assert(analyze(s).rivals[0].suji.includes('m4'))
})

test('Decision input is immutable, blind to opponent hands and wall', () => {
    const s = state('m123456p5578s1346')
    const before = JSON.parse(JSON.stringify(s))
    const a=analyze(s)
    assert.deepEqual(s,before)
    s.players[1].hand=hand('m123456789p1234')
    s.wall=['s2','p8']
    assert.deepEqual(analyze(s),a)
})

test('Calls respect legal kuikae choices, value honors and immediate wins', () => {
    const s=state('m123p456s34466z55')
    s.phase='call'
    s.actions=[{type:'pon',meld:'z555-'},{type:'pass'}]
    s.players[3].river=['z5']
    assert.match(analyze(s).advice,/碰白/)
    s.actions.unshift({type:'ron'})
    assert.match(analyze(s).advice,/荣和/)
})

test('Suit cache matches independent library shanten and waits across 128 seeded draws', () => {
    let rng=327
    const rand = n => (rng = Math.imul(rng,1664525)+1013904223 >>> 0) % n
    const all = hand('m123456789p123456789s123456789z1234567').flatMap(t=>[t,t,t,t])
    for(let i=0; i<128; i++) {
        const wall=all.filter(t=>i%3===0 || (i%3===1 ? t[0]==='p' : 'ms'.includes(t[0])))
        const drawn=Array.from({length:13},()=>wall.splice(rand(wall.length),1)[0])
        const a=analyze(manualState(drawn))
        const sp=new M.Shoupai(drawn)
        assert.equal(a.shanten,M.Util.xiangting(sp))
        assert.deepEqual(a.waits.map(w=>w.tile),M.Util.tingpai(sp),sp.toString())
    }
})

test('Kan advice preserves waits and open discard options honor the game legal list', () => {
    const s=state('m123p234s45z555566')
    s.manual=false
    s.actions.push({type:'kan',meld:'z5555'})
    assert.match(analyze(s).advice,/暗杠白/)
    const post=state('m123p234s456z55')
    post.manual=false
    post.phase='discard'
    post.shoupai+=',s789-,'
    post.players[0].melds=['s789-']
    post.players[3].river=['s9-']
    post.actions=M.Shoupai.fromString(post.shoupai).get_dapai().map(t=>({tile:t,type:'discard'}))
    const rows=analyze(post).rows
    assert(rows.length>0)
    assert(!rows.some(r=>r.tile==='s6'))
    assert(!rows.some(r=>r.riichi))
})

test('Leading on the last hand can choose dama, and ron estimates account for seat wind', () => {
    const s=state('m12345678p234s22z1')
    s.mode='south'
    s.round=1
    s.handNo=4
    s.players[0].score=35000
    const r=analyze(s).rows[0]
    assert.equal(r.riichi,false)
    assert.match(r.reason,/默听/)
    const h='m12345678p234s22'
    assert.match(analyze(state(h,[],{wind:0})).advice,/1500/)
    assert.match(analyze(state(h,[],{wind:1})).advice,/1000/)
})
