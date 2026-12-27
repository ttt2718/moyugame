import {test} from 'node:test';
import assert from 'node:assert/strict';
import M from '@kobalab/majiang-core';
import {Engine,aiShanten} from '../src/engine.js';

const sum = a => a.reduce((x,y) => x+y,0);
const blank = () => [{},{},{},{}];
const tiles = s => s.match(/[mpsz]\d+/g).flatMap(g => [...g.slice(1)].map(n => g[0]+n));

function seeded(seed, f) {
  const original = Math.random;
  Math.random = () => ((seed = (Math.imul(1664525,seed)+1013904223)>>>0) / 2**32);
  try { return f(); }
  finally { Math.random = original; }
}

// Construct a legal wall. The core still deals, consumes each draw, and tests
// every claim. No direct writes to the active model or the bots' hidden state.
function fixture(hands, draws, trail=[], options={}) {
  const s = new Engine({mode:'single', difficulty:'normal', ...options}).save();
  const pool = s.start.tiles.slice().sort();
  hands = hands.map(tiles);
  for (const h of hands) assert.equal(h.length,13);
  for (const p of [...hands.flat(), ...draws]) {
    const i = pool.indexOf(p);
    assert.notEqual(i,-1,'too many '+p);
    pool.splice(i,1);
  }
  while (hands.length<4) hands.push(pool.splice(0,13));
  s.start.tiles = [...pool, ...[...hands.flat(),...draws].reverse()];
  s.trail = trail;
  s.pending = blank();
  return Engine.restore(s);
}

const take = (game,type, props={}) => {
  const found = game.state().actions.find(a => a.type === type && Object.keys(props).every(k => props[k]===a[k]));
  assert.ok(found, 'missing '+type+' '+JSON.stringify(props));
  return game.act(found);
};

const discardTrail = (...list) => list.flatMap((tile,i) => {
  const r = blank();
  r[i%4] = {dapai:tile};
  return i ? [blank(),r] : [r];
});

const reload = g => {
  const clone = Engine.restore(JSON.parse(JSON.stringify(g.save())));
  assert.deepEqual(clone.state(),g.state());
  return clone;
};

test('initial board, legal selection and no private draws in public state', () => {
  const game = new Engine();
  const s = game.state();
  assert.equal(s.hand.length,14);
  assert.equal(s.left,69);
  assert.equal(s.draw,s.hand.at(-1));
  assert(!s.players.some(p=> 'hand' in p));
  assert.throws(() => game.step());
  assert.throws(() => game.act({type:'discard',tile:'z9'}));
  assert.deepEqual(s,game.state());
  const g = new Engine({difficulty:'normal',dealer:2});
  const other = g.state();
  assert.equal(other.turn,2);
  assert.equal(other.players[0].wind,2);
  assert.equal(other.hand.length,13);
  assert.equal(other.draw,null);
  assert(!('tile' in other.last));
  reload(g);
});

test('Tenhou is scored as yakuman and single-hand practice stops on a dealer win', () => {
  const g = fixture(['m123p123s123z1112'], ['z2']);
  const {result:r} = take(g,'tsumo');
  assert.equal(r.type,'tsumo');
  assert.equal(r.winner,0);
  assert.equal(r.hand.at(-1),'z2');
  assert.equal(r.yakuman,1);
  assert(r.yaku.some(y => y.name === '天和'));
  assert.equal(r.points,48000);
  assert.equal(sum(r.scores),100000);
  assert.equal(reload(g).step().end.rank[0],1);
  assert.equal(g.step().phase,'end');
  reload(g);
});

test('double riichi, ura, ron, temporary furiten and post-riichi pass', () => {
  const hand = ['m123p123s12345z55'];
  const g = fixture(hand,['z4','s3']);
  const after = take(g,'riichi',{tile:'z4'});
  assert.equal(after.players[0].river[0],'z4_*');
  assert.equal(after.players[0].riichi,true);
  const call = fixture(hand,['z4','s3'],discardTrail('z4_*','s3_'));
  assert.equal(call.state().phase,'call');
  assert.equal(call.state().players[0].score,24000);
  const pass = reload(call);
  const {result:r} = take(call,'ron');
  assert.equal(r.type,'ron');
  assert.equal(r.winner,0);
  assert.equal(r.from,1);
  assert.equal(r.ura.length,1);
  assert(r.yaku.some(y=>y.name==='双立直'));
  assert.equal(sum(r.scores),100000);
  assert.equal(r.hand.at(-1),'s3');
  assert.equal(take(pass,'pass').tempFuriten,true);
  const locked = fixture(hand,['z4','s3','z6','s6'],discardTrail('z4_*','s3_','z6_','s6_'));
  assert(locked.state().furiten);
  assert(!locked.state().actions.some(a=>a.type==='ron'));
  const regular = fixture(hand,['z4','s3','z6','s6','z7','s6'],discardTrail('z4_','s3_','z6_','s6_','z7_','s6_'));
  assert(!regular.state().furiten);
  assert(regular.state().actions.some(a=>a.type==='ron'));
});

test('discarding one wait prevents ron on all waits', () => {
  const g = fixture(['m123p123s12345z55'], ['s3','s6'], discardTrail('s3_','s6_'));
  assert(g.state().furiten);
  assert(!g.state().tempFuriten);
  assert(!g.state().actions.some(a => a.type==='ron'));
});

test('chi only from left, kuikae is forbidden and claimed discard is marked', () => {
  const hand = ['m123p246s3478z225'];
  const right = fixture(hand,['z4','m4'],discardTrail('z4_','m4_'));
  assert(!right.state().actions.some(a=>a.type==='chi'));
  const g = fixture(hand,['z4','z6','z7','m4'],discardTrail('z4_','z6_','z7_','m4_'));
  const s = take(g,'chi',{meld:'m234-'});
  assert.equal(s.phase,'discard');
  assert.equal(s.draw,null);
  assert.equal(s.hand.length,11);
  assert.equal(s.discards.at(-1).called,true);
  assert(!s.actions.some(a=>a.tile==='m1'));
  assert(!s.actions.some(a=>a.type==='riichi'));
  assert.deepEqual(s.players[0].melds,['m234-']);
  reload(g);
});

test('pon with alternative red usage and concealed kan with extra dora', () => {
  const pon = fixture(['m055p246s3478z225'],['z4','m5'],discardTrail('z4_','m5_'));
  assert.equal(pon.state().actions.filter(a=>a.type==='pon').length,2);
  const after = take(pon,'pon');
  assert.equal(after.last.type,'pon');
  assert.equal(after.draw,null);
  const g = fixture(['m111p123s123z2255'],['m1']);
  assert.equal(take(g,'kan').last.type,'kan');
  const s = g.step();
  assert.equal(s.dora.length,2);
  assert.equal(s.hand.length,11);
  assert.equal(s.players[0].melds[0],'m1111');
  reload(g);
});

test('two independent winners settle the same discard', () => {
  const g = fixture(['m136p156s24z11224','m123p123s12345z55','m789p789s45789z66'],['s3']);
  take(g,'discard',{tile:'s3'});
  const a = g.step();
  assert.equal(a.result.winner,1);
  assert.equal(a.result.more,true);
  const b = reload(g).step();
  assert.equal(b.result.winner,2);
  assert.equal(b.result.more,false);
  assert.equal(b.result.scores[0],25000+a.result.delta[0]+b.result.delta[0]);
  assert.equal(sum(b.result.scores),100000);
});

test('abortive draw in one-hand practice reaches final standings', () => {
  const g = fixture(['m19p19s19z1122345'],['z6']);
  const s = take(g,'abort');
  assert.equal(s.result.type,'draw');
  assert.equal(s.result.name,'九种九牌');
  assert.deepEqual(g.step().end.scores,[25000,25000,25000,25000]);
});

test('fast evaluator agrees with core across open, closed and concentrated shapes', () => seeded(99, () => {
  for (let i=0; i<8000; ++i) {
    const count=i%5, h = new M.Shoupai();
    const suits=i%11===1?'m':i%7===2?'mz':'mpsz';
    h._fulou = Array(count).fill('m111-');
    for (let j=0; j<13+(i%2)-3*count;) {
      const s=suits[Math.random()*suits.length|0], n=(Math.random()*(s==='z'?7:9)|0)+1;
      if (h._bingpai[s][n]>=4) continue;
      h._bingpai[s][n]++;
      ++j;
    }
    assert.equal(aiShanten(h),M.Util.xiangting(h),h.toString());
  }
}));

test('full east, south and strong single-hand play with resumable transitions', {timeout:120000}, () => seeded(12345, () => {
  for (const mode of ['east','south','single']) {
    let g = new Engine({mode,difficulty:mode==='single'?'strong':'normal',dealer:mode==='east'?3:0});
    let s = g.state(), n=0, hands=0;
    for (;s.phase!=='end';n++) {
      assert(n<5000);
      assert.equal(sum(s.players.map(p=>p.score))+s.sticks*1000,100000);
      assert.equal(s.hand.length,s.players[0].count);
      if (s.last?.type === 'draw' && s.turn !== 0) assert(!('tile' in s.last));
      if (s.phase === 'result' || n%41===0 || s.phase === 'call') g=reload(g);
      if (s.phase==='result') {
        hands++;
        const expected = s.result.scores;
        s = g.step();
        if (s.phase!=='end') assert.deepEqual(s.players.map(p=>p.score),expected);
      } else if (!s.actions.length) s = g.step();
      else {
        const a = ['tsumo','ron','riichi','kan','pon','chi','pass','discard']
          .map(t=>s.actions.find(a=>a.type===t)).find(Boolean);
        s=g.act(a);
      }
    }
    assert.equal(sum(s.end.scores),100000);
    assert.equal(sum(s.end.rank),10);
    if (mode==='single') assert.equal(hands,1);
    reload(g);
  }
}));

test('red and ordinary five are distinct when one is the drawn tile', () => {
  const g = fixture(['m012p123s12345z55'], ['m5']);
  assert.deepEqual(g.state().actions.filter(a=>a.type==='discard' && a.tile==='m5'),
    [{type:'discard',tile:'m5',draw:true}]);
  assert(!g.state().actions.find(a=>a.type==='discard' && a.tile==='m0').draw);
});

test('forced riichi tsumogiri resumes automatically after a reload', () => {
  const g = fixture(['m123p123s12345z55'], ['z4','z6','p4','p7','z7'],
    [...discardTrail('z4_*','z6_','p4_','p7_'),blank()]);
  assert.equal(g.state().turn,0);
  assert.equal(g.state().phase,'auto');
  assert.equal(g.state().actions.length,0);
  const s = reload(g).step();
  assert.equal(s.players[0].river.at(-1),'z7_');
  assert.equal(s.players[0].score,24000);
  assert.equal(s.sticks,1);
});
