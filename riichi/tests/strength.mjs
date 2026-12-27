// Offline benchmark: node tests/strength.mjs [maximum matched pairs] [CPU seconds]
// One of four seats changes policy. First seat wind rotates across matched pairs.
// The same dealing order and wall are reused, but actual draws diverge after calls.
import {readFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
import M from '@kobalab/majiang-core';

// Expose module-private policies in memory only. Shipped code stays untouched.
const source = (await readFile(new URL('../src/engine.js',import.meta.url),'utf8'))
  .replaceAll(/from '(@kobalab\/majiang-(?:core|ai))'/g,(_,p) => 'from '+JSON.stringify(import.meta.resolve(p)))
  + '\nexport { StrongBot, NormalBot, botAction };';
const {StrongBot,NormalBot,botAction} = await import('data:text/javascript;base64,' + Buffer.from(source).toString('base64'));

const limit = Number(process.argv[2] || 192);
const budget = Number(process.argv[3] || Infinity);
const start = process.cpuUsage(), t0=performance.now();
function cpu(){
  const t=process.cpuUsage(start);
  return (t.user+t.system)/1e6;
}

function wall(seed){
  // Mulberry32 and Fisher–Yates; each wall is independent of prior play.
  function random() {
    let x = seed += 0x6d2b79f5;
    x = Math.imul(x ^ x >>> 15, x | 1);
    x ^= x + Math.imul(x ^ x >>> 7, x | 61);
    return ((x ^ x >>> 14) >>> 0) / 4294967296;
  }
  const a = [];
  for (const s of 'mpsz') for (let n=1;n<=(s==='z'?7:9);n++) {
    for(let k=0;k<4;k++) a.push(s + (s!=='z' && n===5 && !k ? 0 : n));
  }
  for(let j=a.length-1;j>0;j--) {
    const k = Math.floor(random()*(j+1));
    [a[j],a[k]]=[a[k],a[j]];
  }
  return a;
}

function play(Bot, tiles, dealer) {
  const rule = M.rule({'場数':0});
  const bots = [new Bot(),new NormalBot(),new NormalBot(),new NormalBot()];
  const players = bots.map(bot => ({action:(msg,reply) => botAction(bot,msg,reply)}));
  class Match extends M.Game {
    last(){ this.model.lunban=-1; this.jieju(); }
    qipai(){
      const shan = new M.Shan(this._rule);
      shan._pai=tiles.slice();
      shan._baopai=[tiles[4]];
      shan._fubaopai=[tiles[9]];
      super.qipai(shan);
    }
  }
  const match = new Match(players, null, rule, 'Benchmark');
  match._sync=true;
  match.kaiju(dealer);
  let steps=0;
  while(match._status !== 'jieju') {
    match.next();
    assert(++steps<200);
  }
  const log=match._paipu.log[0];
  const id=(4-dealer)%4;
  assert.equal(match.model.defen.reduce((a,b)=>a+b),100000);
  return {
    win:+log.some(e=>e.hule?.l===id),
    deal:+log.some(e=>e.hule?.baojia===id),
    draw:+log.some(e=>e.pingju),
    net:match.model.defen[0]-25000
  };
}
const rows=[];
function summary(){
  const n=rows.length;
  const total = k => rows.reduce((x,r)=>x+k(r),0);
  const side = key => ({
    wins:total(r=>r[key].win), dealIns:total(r=>r[key].deal),
    draws:total(r=>r[key].draw), net:total(r=>r[key].net)
  });
  const diff = r => r.strong.net-r.normal.net;
  const mean=total(diff)/n;
  const se=Math.sqrt(total(r=>(diff(r)-mean)**2)/n/(n-1));
  console.log(JSON.stringify({n, strong:side('strong'),normal:side('normal'),
    better:total(r=>+(diff(r)>0)),worse:total(r=>+(diff(r)<0)),tied:total(r=>+(diff(r)===0)),
    meanDelta:Math.round(mean),pairedSE:Math.round(se),cpu:Math.round(cpu()),wall:Math.round((performance.now()-t0)/1000)}));
}
for(let i=0;i<limit;i++){
  const tiles=wall(0x20261227+i);
  const normal=play(NormalBot, tiles,i%4);
  const strong=play(StrongBot, tiles,i%4);
  rows.push({normal,strong});
  if(rows.length%4===0) {
    summary();
    if(cpu()>=budget)break;
  }
}
if(rows.length%4)summary();
