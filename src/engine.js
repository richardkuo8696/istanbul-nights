// 規則引擎：即時的一天。純邏輯，不碰畫面和網路；房主每 0.1 秒推進一次。
import { GOODS, GOOD_IDS, PLACES, PLACE_IDS, ROADS, TOOL_IDS, SKILL_IDS, SKY_IDS, LOTS, MODES, LOOK_IDS, T } from './data.js';

export function makeRng(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const none = () => ({ coffee: 0, tile: 0, rose: 0, rug: 0 });
export const total = (g) => GOOD_IDS.reduce((n, k) => n + (g[k] ?? 0), 0);
export const lacking = (goods, want) => GOOD_IDS.reduce((n, k) => n + Math.max(0, (want[k] ?? 0) - goods[k]), 0);
export const capacity = (p) => T.cart + (p.tools.includes('cart') ? 3 : 0);
export const toolPrice = (p) => 8 + p.tools.length * 4;

// ── 路與位置 ──
const EDGE = {};
for (const [a, b, legs] of ROADS) { const len = legs.reduce((n, l) => n + l[1], 0); EDGE[`${a}-${b}`] = { len, legs }; EDGE[`${b}-${a}`] = { len, legs: [...legs].reverse() }; }
export const edge = (a, b) => EDGE[`${a}-${b}`];
/** 走到這段路的 s 時，腳下是路、橋還是渡輪 */
export function ground([a, b], s) { for (const [kind, len] of edge(a, b).legs) { if (s <= len) return kind; s -= len; } return 'walk'; }
/** 最短的路（含起點）和總長 */
export function route(from, to) {
  const far = { [from]: 0 }, prev = {}, open = new Set([from]);
  while (open.size) {
    const a = [...open].reduce((x, y) => (far[x] <= far[y] ? x : y)); open.delete(a);
    if (a === to) break;
    for (const b of PLACE_IDS) { const e = edge(a, b); if (!e) continue; const d = far[a] + e.len; if (d < (far[b] ?? 1e9)) { far[b] = d; prev[b] = a; open.add(b); } }
  }
  if (far[to] === undefined) return null;
  const path = [to]; while (path[0] !== from) path.unshift(prev[path[0]]);
  return { path, len: far[to] };
}
/** 從現在的位置到某地：在路上可以往前也可以回頭，挑近的 */
export function wayTo(p, to) {
  if (p.at) { const r = route(p.at, to); return r && { ...r, path: r.path.slice(1) }; }
  const [a, b] = p.seg, len = edge(a, b).len, on = route(b, to), back = ground(p.seg, p.s) === 'ferry' ? null : route(a, to);
  const x = on && on.len + len - p.s, y = back && back.len + p.s;
  if (back && (!on || y < x)) return { back: true, path: back.path.slice(1), len: y };
  return on && { path: on.path.slice(1), len: x };
}
export function speed(p, kind, sky) {
  if (p.frozen > 0) return 0;
  if (kind === 'ferry') return T.ferry * (sky === 'fog' ? 0.5 : 1);
  return T.speed * (1 - total(p.goods) * 0.03) * (p.tools.includes('pony') ? 1.25 : 1) * (p.boost > 0 ? 1.8 : 1) * (sky === 'rain' ? 0.8 : 1);
}
/** 往前走 dt 秒。房主和每個人的畫面都用這一段，所以大家看到的一樣。 */
export function advance(p, dt, sky) {
  for (const k of ['boost', 'frozen', 'safe', 'cd', 'comboT']) if (p[k] > 0) p[k] = Math.max(0, p[k] - dt);
  if (p.frozen > 0) return;
  if (p.at && p.path.length) { p.seg = [p.at, p.path.shift()]; p.s = 0; p.at = null; p.work = 0; }
  if (!p.seg) return;
  p.s += speed(p, ground(p.seg, p.s), sky) * dt;
  while (p.seg && p.s >= edge(...p.seg).len) {
    const over = p.s - edge(...p.seg).len, here = p.seg[1];
    if (p.path.length) { p.seg = [here, p.path.shift()]; p.s = over; } else { p.at = here; p.seg = null; p.s = 0; p.work = 0; }
  }
}
/** 兩個人靠得夠近嗎 */
export function close(p, q, reach = T.reach) {
  if (p.at && q.at) return p.at === q.at;
  if (!p.seg) return q.seg ? close(q, p, reach) : false;
  const [a, b] = p.seg, len = edge(a, b).len;
  if (q.at) return (q.at === a && p.s < reach) || (q.at === b && len - p.s < reach);
  if (q.seg[0] === a && q.seg[1] === b) return Math.abs(p.s - q.s) < reach;
  if (q.seg[0] === b && q.seg[1] === a) return Math.abs(p.s - (len - q.s)) < reach;
  return false;
}
/** 現在能順走誰的貨 */
export function victim(P, i) {
  const p = P[i];
  if (p.cd > 0 || p.frozen > 0 || total(p.goods) >= capacity(p)) return -1;
  return P.findIndex((q, j) => j !== i && q.safe <= 0 && total(q.goods) > 0 && !q.tools.includes('teapot') && close(p, q));
}

export class Game {
  constructor({ players, mode = 'classic', seed = 1 }) {
    this.mode = MODES[mode] ? mode : 'classic';
    this.seed = seed >>> 0; this.rolls = 0; this.days = MODES[this.mode].days;
    this.P = players.map((p) => ({ name: p.name, look: p.look, at: 'bazaar', seg: null, s: 0, path: [], goods: none(), coins: T.coins, lamps: 0, tools: [], skill: null, lucky: false, boost: 0, frozen: 0, safe: 0, cd: 0, work: 0, sip: 0, combo: 0, comboT: 0, bid: null, stat: { served: 0, robbed: 0, sold: 0 } }));
    this.stock = none(); this.price = none(); this.grow = 0; this.cool = 0;
    for (const g of GOOD_IDS) this.stock[g] = T.stock;
    this.guests = []; this.guestNo = 0; this.next = 0;
    this.palace = this.order(4);
    this.day = 0; this.winner = null; this.events = [];
    this.newDay();
  }
  // 沒有用 # 私有方法：房主重新整理後，遊戲是從存檔的純資料接回來的
  rnd() { return makeRng(this.seed + this.rolls++ * 7919)(); }
  pick(a) { return a[Math.floor(this.rnd() * a.length)]; }
  emit(t, o = {}) { this.events.push({ t, ...o }); }
  drain() { const e = this.events; this.events = []; return e; }

  order(n, not) {
    const w = none(), kinds = GOOD_IDS.filter((g) => g !== not).sort(() => this.rnd() - 0.5).slice(0, Math.max(1, n - 1));
    for (const k of kinds) w[k]++;
    while (total(w) < n) w[this.pick(kinds)]++;
    return w;
  }
  spawn(gold = false) {
    const busy = this.guests.map((g) => g.at), spots = PLACE_IDS.filter((p) => p !== 'palace' && p !== 'bazaar' && !busy.includes(p));
    if (!spots.length) return;
    const looks = [...this.guests.map((g) => g.look), ...this.P.map((p) => p.look)], at = this.pick(spots), n = gold ? 3 : this.rnd() < 0.3 ? 1 : this.rnd() < 0.6 ? 2 : 3;
    const max = gold ? this.left : T.wait + n * 4;
    const g = { id: ++this.guestNo, at, look: this.pick(LOOK_IDS.filter((l) => !looks.includes(l))), want: this.order(n, PLACES[at].good), lamps: gold ? 5 : n, ttl: max, max, gold };
    this.guests.push(g); this.emit(gold ? 'gold' : 'guest', { id: g.id, at });
  }
  crowd() { return Math.min(6, this.P.length + 1); }
  newDay() {
    this.day++; this.phase = 'ready'; this.left = T.ready; this.goldDone = false;
    const m = MODES[this.mode];
    this.sky = this.day > 1 && this.rnd() < m.sky ? this.pick(SKY_IDS.filter((s) => s !== 'clear' && s !== this.sky)) : 'clear';
    this.hot = this.sky === 'craze' ? this.pick(GOOD_IDS) : null;
    for (const g of GOOD_IDS) this.price[g] = this.base(g);
    this.guests = []; for (let i = 0; i < this.crowd(); i++) this.spawn();
    this.lot = this.pick(this.day === this.days ? ['twin'] : ['old', 'gift']);
    for (const p of this.P) { p.bid = null; p.combo = 0; }
    this.emit('day', { day: this.day, sky: this.sky, hot: this.hot });
  }
  base(g) { return GOODS[g].base + (this.hot === g ? 4 : 0); }

  // ── 玩家的動作 ──
  act(i, a) {
    const p = this.P[i];
    if (!p || !a || this.winner) return false;
    if (a.type === 'bid') { if (this.phase !== 'bid' || p.bid !== null || !Number.isInteger(a.n) || a.n < 0 || a.n > p.coins) return false; p.bid = a.n; if (this.P.every((q) => q.bid !== null)) this.auction(); return true; }
    if (a.type === 'go') {
      if (!PLACE_IDS.includes(a.to) || !['run', 'ready'].includes(this.phase)) return false;
      const w = wayTo(p, a.to);
      if (!w) return false;
      if (w.back) { p.s = edge(...p.seg).len - p.s; p.seg = [p.seg[1], p.seg[0]]; }
      p.path = w.path; return true;
    }
    if (this.phase !== 'run') return false;
    if (a.type === 'buy') {
      const cost = toolPrice(p);
      if (p.at !== 'lamps' || !TOOL_IDS.includes(a.tool) || p.tools.includes(a.tool) || p.coins < cost) return false;
      p.coins -= cost; p.tools.push(a.tool); p.lamps += 2; this.emit('buy', { i, tool: a.tool, lamps: 2, at: 'lamps' }); return true;
    }
    if (a.type === 'rob') {
      const j = victim(this.P, i); if (j < 0) return false;
      const q = this.P[j], bag = GOOD_IDS.flatMap((g) => Array(q.goods[g]).fill(g)), good = this.pick(bag);
      q.goods[good]--; p.goods[good]++; p.cd = T.rob; q.safe = T.safe; q.frozen = Math.max(q.frozen, 0.5); p.stat.robbed++;
      this.emit('rob', { i, j, good }); return true;
    }
    if (a.type === 'skill') {
      const k = p.skill; if (!k) return false;
      let j = null;
      if (k === 'dash') p.boost = T.dash;
      if (k === 'lucky') p.lucky = true;
      if (k === 'spice') { j = this.P.map((_, n) => n).filter((n) => n !== i).sort((x, y) => this.P[y].lamps - this.P[x].lamps)[0]; this.P[j].frozen = T.freeze; }
      p.skill = null; this.emit('skill', { i, k, j }); return true;
    }
    return false;
  }

  // ── 時間往前 ──
  step(dt) {
    if (this.winner) return;
    this.left -= dt;
    if (this.phase === 'ready') { if (this.left <= 0) { this.phase = 'run'; this.left = T.day; this.emit('open'); } return; }
    if (this.phase === 'bid') { if (this.left <= 0) { for (const p of this.P) p.bid ??= 0; this.auction(); } return; }
    if (this.phase === 'show') { if (this.left <= 0) this.dawn(); return; }
    this.grow += dt * this.P.length / (this.sky === 'fleet' ? 1.3 : 3.2);
    while (this.grow >= 1) { this.grow--; const low = GOOD_IDS.filter((g) => this.stock[g] < T.stock + 1); if (low.length) this.stock[this.pick(low)]++; }
    this.cool += dt; if (this.cool > 7) { this.cool = 0; for (const g of GOOD_IDS) if (this.price[g] < this.base(g)) this.price[g]++; }
    for (const g of [...this.guests]) { g.ttl -= dt; if (g.ttl <= 0) { this.guests.splice(this.guests.indexOf(g), 1); this.emit('leave', { id: g.id, at: g.at }); } }
    if (this.guests.length < this.crowd() && this.left > 8) { this.next += dt; if (this.next > 1.4) { this.next = 0; this.spawn(); } }
    if (!this.goldDone && this.left <= T.gold) { this.goldDone = true; if (this.guests.length >= 6) this.guests.shift(); this.spawn(true); }
    this.P.forEach((p, i) => { advance(p, dt, this.sky); if (p.at && p.frozen <= 0) this.work(p, i, dt); if (p.sip > 0) p.sip -= dt; if (p.comboT <= 0) p.combo = 0; });
    if (this.left <= 0) { this.phase = 'bid'; this.left = T.bid; for (const p of this.P) { p.path = []; p.boost = p.frozen = 0; } this.emit('sunset', { lot: this.lot }); }
  }
  /** 站在某個地方就會自己做事 */
  work(p, i, dt) {
    const at = p.at, kind = PLACES[at].kind;
    if (at === 'palace') { if (!lacking(p.goods, this.palace)) { const want = this.palace; this.serve(p, i, { id: 0, at, want, lamps: 4 }); this.palace = this.order(4); } return; }
    const g = this.guests.find((x) => x.at === at && !lacking(p.goods, x.want));
    if (g) { this.guests.splice(this.guests.indexOf(g), 1); this.serve(p, i, g); }
    p.work += dt;
    if (kind === 'source') {
      const good = PLACES[at].good, pace = T.load / (p.tools.includes('helper') ? 2 : 1);
      if (p.work >= pace) { p.work = 0; if (this.stock[good] > 0 && total(p.goods) < capacity(p)) { this.stock[good]--; p.goods[good]++; this.emit('take', { i, good, at }); } }
    } else if (kind === 'sell' && p.work >= T.sell && total(p.goods)) {
      const sold = { ...p.goods }, plus = p.tools.includes('sign') ? 1 : 0; let sum = 0;
      for (const k of GOOD_IDS) for (let n = 0; n < sold[k]; n++) { sum += this.price[k] + plus; if (n % 2) this.price[k] = Math.max(1, this.price[k] - 1); }
      p.goods = none(); p.coins += sum; p.stat.sold += sum; this.emit('sell', { i, goods: sold, coins: sum, at });
    } else if (kind === 'tips' && p.work >= T.sip && !p.skill && p.sip <= 0) { p.skill = this.pick(SKILL_IDS); p.sip = T.cafe; this.emit('sip', { i, k: p.skill, at }); }
  }
  serve(p, i, g) {
    for (const k of GOOD_IDS) p.goods[k] -= g.want[k];
    p.combo = p.comboT > 0 ? p.combo + 1 : 1; p.comboT = T.combo;
    const lamps = g.lamps + (p.lucky ? 1 : 0) + (p.combo >= 3 ? 1 : 0), coins = (1 + total(g.want)) * (this.sky === 'feast' ? 2 : 1);
    p.lucky = false; p.lamps += lamps; p.coins += coins; p.stat.served++;
    this.emit('serve', { i, id: g.id, at: g.at, want: g.want, lamps, coins, combo: p.combo, gold: !!g.gold });
  }
  auction() {
    const top = Math.max(...this.P.map((p) => p.bid)), L = LOTS[this.lot];
    const win = top > 0 ? this.P.map((_, i) => i).filter((i) => this.P[i].bid === top).sort((a, b) => this.P[a].lamps - this.P[b].lamps)[0] : null;
    this.emit('auction', { bids: this.P.map((p) => p.bid), win, lot: this.lot, lamps: L.lamps });
    if (win !== null) { const p = this.P[win]; p.coins -= top; p.lamps += L.lamps; if (L.tip && !p.skill) p.skill = this.pick(SKILL_IDS); }
    this.phase = 'show'; this.left = T.show;
  }
  dawn() {
    if (this.day < this.days) { this.newDay(); return; }
    this.winner = this.P.map((_, i) => i).sort((a, b) => this.P[b].lamps - this.P[a].lamps || this.P[b].coins - this.P[a].coins || a - b);
    this.phase = 'end'; this.left = 0; this.emit('end', { rank: this.winner });
  }
  /** 送給玩家的畫面資料。只有出價要保密。 */
  view(i) {
    return { you: i, phase: this.phase, left: this.left, day: this.day, days: this.days, mode: this.mode, sky: this.sky, hot: this.hot, lot: this.lot, stock: { ...this.stock }, price: { ...this.price }, palace: { ...this.palace }, guests: this.guests.map((g) => ({ ...g })), players: this.P.map((q) => ({ ...q, goods: { ...q.goods }, path: [...q.path], seg: q.seg && [...q.seg], tools: [...q.tools], bid: undefined, done: q.bid !== null, stat: undefined })), winner: this.winner };
  }
}
export { TOOL_IDS };
