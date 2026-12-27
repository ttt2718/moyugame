// Four-player riichi. The core is the only authority on legal moves, scoring,
// furiten, simultaneous claims, dealer repeats, and match termination.
import M from '@kobalab/majiang-core';
import AI from '@kobalab/majiang-ai';

const IDS = [0, 1, 2, 3];
const MODES = {single: 0, east: 1, south: 2};
const copy = v => JSON.parse(JSON.stringify(v));

function concealed(paistr) {
  return (paistr.split(',')[0].match(/[mpsz]\d+/g) || [])
    .flatMap(g => [...g.slice(1)].map(n => g[0] + n));
}

function localize(s) {
  const words = {
    'ダブル立直':'双立直', '一発':'一发', '河底撈魚':'河底捞鱼',
    '嶺上開花':'岭上开花','槍槓':'抢杠','門前清自摸和':'门前清自摸和',
    '対々和':'对对和','一気通貫':'一气通贯','純正九蓮宝燈':'纯正九莲宝灯',
    '九蓮宝燈':'九莲宝灯', 'ドラ':'宝牌','赤ドラ':'红宝牌','裏ドラ':'里宝牌',
    '荒牌平局':'荒牌流局','三家和':'三家和流局','流し満貫':'流局满贯',
    '四家立直':'四家立直','九種九牌':'九种九牌','四開槓':'四杠散了','四風連打':'四风连打'
  };
  const map = {'場':'场','風':'风','東':'东','發':'发','盃':'杯','順':'顺','帯':'带','対':'对',
    '槓':'杠','頭':'头','純':'纯','無':'无','単':'单','騎':'骑','緑':'绿'};
  return words[s] ?? s.replace(/翻牌/g, '役牌').replace(/[場風東發盃順帯対槓頭純無単騎緑]/g, x => map[x]);
}

// A drawn regular five next to a held red five must be marked tsumogiri
// if there is no other regular five in hand. The core groups their counts.
function physicalChoices(hand, choices) {
  const p = hand._zimo;
  if (p?.length !== 2 || p[1] !== '5' || p[0] === 'z') return choices;
  const counts = hand._bingpai[p[0]];
  return counts[5]-counts[0] === 1 ? choices.filter(t => t !== p) : choices;
}

// Normal uses one-ply efficiency and yaku-aware calls. Strong uses the full
// kobalab evaluator including score search, backtracking and riichi defense.
class StrongBot extends AI {
  get_dapai(hand) { return physicalChoices(hand, super.get_dapai(hand)); }
}

class NormalBot extends StrongBot {
  select_dapai() {
    const value = this._suanpai.make_paijia(this.shoupai);
    let best = -Infinity, chosen;
    for (const p of this.get_dapai(this.shoupai).reverse()) {
      const h = this.shoupai.clone().dapai(p);
      const n = M.Util.xiangting(h);
      const live = M.Util.tingpai(h).reduce((sum,t) =>
        sum + this._suanpai._paishu[t[0]][t[1]], 0);
      const score = -200*n + live - value(p)/32;
      if (score > best) { best = score; chosen = p; }
    }
    return chosen + (this.allow_lizhi(this.shoupai, chosen) ? '*' : '');
  }
  select_fulou(d) {
    const h = this.shoupai;
    const p = d.p.slice(0,2) + '_+=-'[(d.l + 4 - this._menfeng) % 4];
    const calls = this.get_peng_mianzi(h, p).concat(this.get_chi_mianzi(h, p));
    if (calls.length === 0) return;
    const before = this.xiangting(h);
    return calls.find(m => this.xiangting(h.clone().fulou(m)) < before);
  }
  select_gang() {
    const h = this.shoupai;
    return this.get_gang_mianzi(h).find(m => M.Util.xiangting(h.clone().gang(m)) <= M.Util.xiangting(h));
  }
}

// Keep a resumable journal for the active hand. Bot actions receive only the
// redacted per-seat messages emitted by M.Game. During restore, the same
// messages rebuild each bot's board and visible counts without rerunning search.
class Table extends M.Game {
  constructor({difficulty, mode}, restore) {
    const Bot = difficulty === 'normal' ? NormalBot : StrongBot;
    const players = IDS.map(id => {
      const bot = id ? new Bot() : null;
      return {action: (msg, reply) => {
        if (!bot) return reply?.();
        if (this.replaying) {
          bot.action(msg);
          reply?.();
        } else botAction(bot, msg, reply);
      }};
    });
    super(players, null, M.rule({'場数': MODES[mode]}), 'Riichi');
    this._sync = true;
    this.replaying = !!restore;
    this.resume = restore;
  }

  qipai() {
    const m = this.model, wall = new M.Shan(this._rule);
    if (this.resume) {
      const {tiles, round, hand, honba, sticks, scores, max} = this.resume;
      if (!Array.isArray(tiles) || tiles.length !== 136) throw new Error('牌山存档无效');
      wall._pai = tiles.slice();
      wall._baopai = [tiles[4]];
      wall._fubaopai = [tiles[9]];
      Object.assign(m, {zhuangfeng:round, jushu:hand, changbang:honba, lizhibang:sticks, defen:scores.slice()});
      this._max_jushu = max;
      this.resume = null;
    }
    this.startHand = {
      tiles:wall._pai.slice(), round:m.zhuangfeng, hand:m.jushu,
      honba:m.changbang, sticks:m.lizhibang, scores:m.defen.slice(), max:this._max_jushu
    };
    this.trail = [];
    this._paipu.log = [];
    super.qipai(wall);
  }

  last() {
    // In single-hand practice, stop even on an exhaustive or abortive draw.
    if (this._rule['場数'] === 0) {
      this.model.lunban = -1;
      this.jieju();
    } else super.last();
  }

  advance(reply) {
    if (reply) this._reply[0] = reply;
    this.trail.push(this._reply);
    this.next();
    if (this._status === 'qipai') this.next();
  }
}

function options(g, wind) {
  const st = g._status, mine = g.model.lunban === wind;
  const a = [];
  if (mine && (st === 'zimo' || st === 'gangzimo' || (st === 'fulou' && !g._gang))) {
    if (st !== 'fulou') {
      if (g.allow_hule()) a.push({type:'tsumo'});
      if (g.allow_pingju()) a.push({type:'abort'});
      for (const meld of g.get_gang_mianzi()) a.push({type:'kan',meld});
    }
    const riichi = g.allow_lizhi() || [];
    for (const p of physicalChoices(g.model.shoupai[wind], g.get_dapai())) {
      const bits = {tile:p.slice(0,2), draw:p.endsWith('_')};
      a.push({type:'discard', ...bits});
      if (riichi.includes(p)) a.push({type:'riichi', ...bits});
    }
  }
  if (!mine && (st === 'dapai' || (st === 'gang' && !/\d{4}$/.test(g._gang)))) {
    if (g.allow_hule(wind)) a.push({type:'ron'});
    if (st === 'dapai') {
      for (const meld of g.get_gang_mianzi(wind)) a.push({type:'kan',meld});
      for (const meld of g.get_peng_mianzi(wind)) a.push({type:'pon',meld});
      for (const meld of g.get_chi_mianzi(wind)) a.push({type:'chi',meld});
    }
    if (a.length) a.push({type:'pass'});
  }
  return a;
}

function toReply(a, phase) {
  switch (a.type) {
  case 'discard': case 'riichi':
    return {dapai:a.tile + (a.draw ? '_' : '') + (a.type === 'riichi' ? '*' : '')};
  case 'chi': case 'pon': return {fulou:a.meld};
  case 'kan': return phase === 'call' ? {fulou:a.meld} : {gang:a.meld};
  case 'tsumo': case 'ron': return {hule:'-'};
  case 'abort': return {daopai:'-'};
  case 'pass': return {};
  default: throw new Error('未知动作');
  }
}

function history(g) {
  const {player_id:ids} = g.model;
  const discards = [];
  let last = null;
  for (const e of g._paipu.log[0]) {
    const draw = e.zimo || e.gangzimo;
    if (draw) {
      const player = ids[draw.l];
      last = {type:'draw', player};
      if (player === 0) last.tile = draw.p;
    } else if (e.dapai) {
      const {l,p} = e.dapai;
      const d = {player:ids[l], tile:p.slice(0,2), riichi:p.includes('*'), draw:p.includes('_'), called:false};
      discards.push(d);
      last = {type:'discard', ...d};
    } else if (e.fulou || e.gang) {
      const {l,m} = e.fulou || e.gang;
      if (e.fulou) discards[discards.length-1].called = true;
      const type = e.gang || /\d{4}/.test(m) ? 'kan' : /^(\w)(\d)\2\2/.test(m.replace(/0/g,'5')) ? 'pon' : 'chi';
      last = {type,player:ids[l],meld:m,tile:e.fulou ? m[0] + m.match(/\d(?=[+=-])/)[0] : m[0] + m.slice(-1)};
    }
  }
  return {last,discards};
}

function outcome(g) {
  const m = g.model, ids = m.player_id;
  const log = g._paipu.log[0];
  const {hule:h, pingju:d} = log[log.length-1];
  const delta = IDS.map(id => (h || d).fenpei[ids.indexOf(id)]);
  const type = !h ? 'draw' : h.baojia == null ? 'tsumo' : 'ron';
  return {
    type,
    name:d ? localize(d.name) : type === 'tsumo' ? '自摸' : '荣和',
    winner:h ? ids[h.l] : null, from:type === 'ron' ? ids[h.baojia] : null,
    hand:h ? concealed(h.shoupai) : [],
    melds:h ? h.shoupai.split(',').slice(1).filter(Boolean) : [],
    ura:h?.fubaopai?.slice() ?? [],
    yaku:h?.hupai?.map(y => ({name:localize(y.name),fan:y.fanshu})) ?? [],
    fan:h?.fanshu ?? 0, fu:h?.fu ?? 0, yakuman:h?.damanguan ?? 0, points:h?.defen ?? 0,
    delta, scores:IDS.map(id => m.defen[id] + delta[id]),
    tenpai:d?.name === '荒牌平局' ? ids.filter((id,l) => !!d.shoupai[l]) : [],
    more:g._hule.length > 0
  };
}

export class Engine {
  constructor({mode = 'east', dealer = 0, difficulty = 'strong'} = {}, resume = null) {
    if (!Object.hasOwn(MODES, mode) || !IDS.includes(dealer) || !['normal','strong'].includes(difficulty))
      throw new Error('对局设置无效');
    this.config = {mode, dealer, difficulty};
    const g = this.game = new Table(this.config, resume?.start);
    g.kaiju(dealer);
    g.next(); // Deal
    g.next(); // Initial draw
    if (resume) {
      if (!Array.isArray(resume.trail) || resume.trail.length > 200) throw new Error('对局记录无效');
      for (const reply of resume.trail) {
        g._reply = reply;
        g.advance();
      }
      g._reply = resume.pending;
      g.replaying = false;
    }
    this.update();
  }

  save() {
    const g = this.game;
    return copy({version:1, config:this.config, start:g.startHand, trail:g.trail, pending:g._reply});
  }

  static restore(snapshot) {
    if (snapshot?.version !== 1 || !snapshot.start || !snapshot.pending) throw new Error('对局存档无效');
    return new Engine(snapshot.config, copy(snapshot));
  }

  update() {
    const g = this.game, m = g.model;
    const wind = m.player_id.indexOf(0), my = m.shoupai[wind];
    const actions = options(g, wind);
    const forced = my.lizhi && actions.length === 1 && actions[0].type === 'discard';
    const phase = g._status === 'jieju' ? 'end'
      : ['hule','pingju'].includes(g._status) ? 'result'
      : !actions.length || forced ? 'auto'
      : m.lunban === wind ? 'discard' : 'call';
    const players = IDS.map(id => {
      const w = m.player_id.indexOf(id), h = m.shoupai[w];
      return {wind:w,score:m.defen[id],riichi:h.lizhi,melds:h._fulou.slice(),
        river:m.he[w]._pai.slice(),count:concealed(h.toString()).length};
    });
    const shoupai = my.toString();
    const draw = my._zimo?.length === 2 ? my._zimo : null;
    const furiten = !g._neng_rong[wind];
    const before = draw ? my.clone().dapai(draw) : my;
    const structural = furiten && !before._zimo && M.Util.xiangting(before) === 0 &&
      M.Util.tingpai(before).some(p => m.he[wind].find(p));
    this.forced = forced ? actions[0] : null;
    this.current = {
      ...this.config, phase, turn:m.player_id[m.lunban] ?? -1, round:g.startHand.round, handNo:g.startHand.hand+1,
      honba:m.changbang, sticks:phase === 'end' ? 0 : m.lizhibang, left:m.shan.paishu, dora:m.shan.baopai,
      hand:concealed(shoupai), draw, shoupai, players, actions:forced ? [] : actions,
      furiten, tempFuriten:furiten && !structural, ...history(g),
      result:phase === 'result' ? outcome(g) : null,
      end:phase === 'end' ? {rank:g._paipu.rank.slice(),scores:m.defen.slice(),points:g._paipu.point.map(Number)} : null
    };
    return this.state();
  }

  state() { return copy(this.current); }

  act(action) {
    const {phase, actions} = this.current;
    const pick = actions.find(a => a.type === action?.type && a.tile === action.tile
      && a.meld === action.meld && !!a.draw === !!action.draw);
    if (!pick) throw new Error('当前无法执行这个动作');
    this.game.advance(toReply(pick, phase));
    return this.update();
  }

  step() {
    const phase = this.current.phase;
    if (phase !== 'auto' && phase !== 'result') throw new Error('当前无法自动推进');
    this.game.advance(this.forced ? toReply(this.forced, phase) : null);
    return this.update();
  }
}

// Accelerate only the bots' very hot search loop. Rules, scoring and the public
// move list always use the library implementation. The two suit decompositions
// follow @kobalab/majiang-core's xiangting.js (Satoshi Kobayashi, MIT).
// Each packed candidate stores number of complete groups, partial groups and
// loose tiles in three nibbles. No component exceeds 14 in an actual hand.
const suitCache = new Map();
const powers = [0,1,5,25,125,625,3125,15625,78125,390625];

function suitInfo(a, honor, key) {
  const cacheKey = honor ? -key-1 : key;
  const known = suitCache.get(cacheKey);
  if (known) return known;
  let singles = 0, pairs = 0, melds = 0, orphans = 0, orphanPair = 0;
  let loose = 0, partial = 0, segment = 0;
  for (let i=1; i<a.length; ++i) {
    const n = a[i];
    if (n && (honor || i === 1 || i === 9)) {
      orphans++;
      if (n >= 2) orphanPair = 1;
    }
    if (n >= 2) pairs++;
    if (n === 1) singles++;
    if (n >= 3) melds++;
    if (honor) continue;
    segment += n;
    if (i <= 7 && !a[i+1] && !a[i+2]) {
      partial += segment >> 1;
      loose += segment & 1;
      segment = 0;
    }
  }
  let most = honor ? (melds<<8) + ((pairs-melds)<<4) + singles
    : ((partial + (segment >> 1))<<4) + loose + (segment & 1);
  let fewest = most;
  const heads = [];
  for (let i=1; i<a.length; ++i) {
    if (a[i] >= 2) {
      a[i] -= 2;
      const sub = suitInfo(a, honor, key-2*powers[i]);
      a[i] += 2;
      for (const candidate of sub.free) if (!heads.includes(candidate)) heads.push(candidate);
    }
    if (honor || !a[i]) continue;
    const triple = a[i] >= 3;
    const run = i <= 7 && a[i+1] && a[i+2];
    if (!triple && !run) continue;
    for (let choice=0; choice<=1; ++choice) {
      let sub;
      if (!choice && triple) {
        a[i] -= 3;
        sub = suitInfo(a, false, key-3*powers[i]);
        a[i] += 3;
      } else if (choice && run) {
        a[i]--; a[i+1]--; a[i+2]--;
        sub = suitInfo(a, false, key-31*powers[i]);
        a[i]++; a[i+1]++; a[i+2]++;
      } else continue;
      for (const x of sub.free) {
        const candidate = x+256;
        if ((candidate>>4) > (most>>4)) most = candidate;
        if ((candidate&15) < (fewest&15)
          || ((candidate&15) === (fewest&15) && (candidate&240) < (fewest&240)))
          fewest = candidate;
      }
    }
  }
  const value = {free:most === fewest ? [most] : [most,fewest],heads,singles,pairs,orphans,orphanPair};
  if (suitCache.size >= 40000) suitCache.clear();
  suitCache.set(cacheKey, value);
  return value;
}

function readSuit(a) {
  let key = 0;
  for (let i=a.length-1; i>0; i--) key = key*5 + a[i];
  return suitInfo(a, a.length === 8, key);
}

function combine(a,b,c,d,open,head,best) {
  for (let i=0; i<a.length; ++i)
    for (let j=0; j<b.length; ++j)
      for (let k=0; k<c.length; ++k)
        for (let l=0; l<d.length; ++l) {
          const v = a[i]+b[j]+c[k]+d[l];
          let m = (v>>8)+open, t = (v>>4)&15, g = v&15;
          if (m > 4) { t += m-4; m = 4; }
          if (m+t > 4) { g += m+t-4; t = 4-m; }
          g = Math.min(g,5-head-m-t);
          best = Math.min(best,13-3*m-2*(t+head)-g);
        }
  return best;
}

export function aiShanten(h) {
  const {m,p,s,z} = h._bingpai, n = h._fulou.length;
  const a=readSuit(m), b=readSuit(p), c=readSuit(s), d=readSuit(z);
  let x = combine(a.free,b.free,c.free,d.free,n,0,13);
  if (a.heads.length) x = combine(a.heads,b.free,c.free,d.free,n,1,x);
  if (b.heads.length) x = combine(a.free,b.heads,c.free,d.free,n,1,x);
  if (c.heads.length) x = combine(a.free,b.free,c.heads,d.free,n,1,x);
  if (d.heads.length) x = combine(a.free,b.free,c.free,d.heads,n,1,x);
  if (x === -1 && h._zimo?.length > 2) x = 0;
  if (n) return x;
  const singles = a.singles+b.singles+c.singles+d.singles;
  const pairs = Math.min(7,a.pairs+b.pairs+c.pairs+d.pairs);
  const kokushi = 13-a.orphans-b.orphans-c.orphans-d.orphans
    - (a.orphanPair | b.orphanPair | c.orphanPair | d.orphanPair);
  return Math.min(x,kokushi,13-pairs-Math.min(7,singles+pairs));
}

const coreTingpai = M.Util.tingpai;
function botImprovements(hand, distance = aiShanten) {
  return coreTingpai(hand, distance);
}

// Synchronous scoped override, restored before the next seat or UI can run.
function botAction(bot, msg, reply) {
  const u = M.Util, {xiangting, tingpai} = u;
  u.xiangting = aiShanten;
  u.tingpai = botImprovements;
  try { bot.action(msg, reply); }
  finally { u.xiangting = xiangting; u.tingpai = tingpai; }
}
