// 規則引擎：純邏輯，不碰畫面和網路。所有人同時決定，一起揭曉。
import { GOODS, GOOD_IDS, PLACES, PLACE_IDS, ROADS, TOOLS, TOOL_IDS, TIPS, TIP_IDS, SKY_IDS, LOTS, MODES, LOOK_IDS, CART, START_COINS, STOCK_MAX, TIP_MAX } from './data.js';

export function makeRng(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const none = () => ({ coffee: 0, tile: 0, rose: 0, rug: 0 });
export const total = (g) => GOOD_IDS.reduce((n, k) => n + (g[k] ?? 0), 0);
const isCount = (n) => Number.isInteger(n) && n >= 0 && n < 1000;

/** 最短路徑（含起點）。fog 時渡輪停駛。 */
export function route(from, to, fog = false) {
  const prev = { [from]: null }, q = [from];
  while (q.length) {
    const a = q.shift();
    if (a === to) break;
    for (const [x, y, k] of ROADS) { if (fog && k === 'ferry') continue; const b = x === a ? y : y === a ? x : null; if (b && !(b in prev)) { prev[b] = a; q.push(b); } }
  }
  if (!(to in prev)) return null;
  const out = []; for (let n = to; n; n = prev[n]) out.unshift(n);
  return out;
}
export const capacity = (p) => CART + (p.tools.includes('cart') ? 4 : 0);
export const toolPrice = (p) => 6 + p.tools.length * 2;
/** 走過去的車錢：第一站免費，之後每站 1 元 */
export function fare(p, to, sky) {
  const r = route(p.at, to, sky === 'fog');
  if (!r) return null;
  const extra = Math.max(0, r.length - 2 - (p.tools.includes('pony') ? 1 : 0));
  return extra * (sky === 'rain' ? 2 : 1);
}
/** 還缺幾件 */
export const lacking = (goods, want) => GOOD_IDS.reduce((n, k) => n + Math.max(0, (want[k] ?? 0) - goods[k]), 0);

export class Game {
  constructor({ players, mode = 'classic', seed = 1 }) {
    this.mode = MODES[mode] ? mode : 'classic';
    this.seed = seed >>> 0; this.rolls = 0;
    this.goal = MODES[this.mode].goal;
    this.P = players.map((p) => ({ name: p.name, look: p.look, at: 'bazaar', coins: MODES[this.mode].coins ?? START_COINS, goods: none(), tools: [], tips: [], lamps: 0, choice: null, offer: null, stat: { served: 0, sold: 0, steps: 0, won: 0, cats: 0, swaps: 0 } }));
    this.day = 0; this.beat = 0; this.stepNo = 0;
    this.stock = none(); this.price = none();
    for (const g of GOOD_IDS) { this.stock[g] = 3 + Math.ceil(this.P.length / 2); this.price[g] = GOODS[g].base; }
    this.guests = []; this.guestNo = 0;
    this.palace = this._order(4);
    this.phase = 'plan'; this.winner = null; this.events = [];
    this._newDay();
  }
  // 這個類別不用 # 私有方法：房主重新整理後，遊戲是從存檔的純資料接回來的，私有方法會叫不動
  /** 亂數可以存檔後接著走 */
  rnd() { return makeRng(this.seed + this.rolls++ * 7919)(); }
  _pick(a) { return a[Math.floor(this.rnd() * a.length)]; }
  _order(n) {
    const w = none();
    const kinds = [...GOOD_IDS].sort(() => this.rnd() - 0.5).slice(0, n === 2 ? 2 - (this.rnd() < 0.25) : n - 1 - (n === 3 && this.rnd() < 0.2));
    for (const k of kinds) w[k]++;
    while (total(w) < n) w[this._pick(kinds)]++;
    return w;
  }
  _newGuest() {
    const busy = this.guests.map((g) => g.at), looks = [...this.guests.map((g) => g.look), ...this.P.map((p) => p.look)];
    const spots = PLACE_IDS.filter((p) => p !== 'palace' && p !== 'bazaar' && !busy.includes(p));
    const n = this.rnd() < 0.5 ? 2 : 3;
    const at = this._pick(spots);
    let want = this._order(n);
    // 站在產地的客人不會只要當地的貨
    if (PLACES[at].good && want[PLACES[at].good] === n) want = { ...none(), [this._pick(GOOD_IDS.filter((g) => g !== PLACES[at].good))]: n };
    this.guests.push({ id: ++this.guestNo, at, look: this._pick(LOOK_IDS.filter((l) => !looks.includes(l))), want, lamps: n - 1, coins: n === 2 ? 3 : 2, days: 0 });
  }
  _fillGuests() { const n = MODES[this.mode].guests ?? 3; while (this.guests.length < n) this._newGuest(); }

  _newDay() {
    this.day++; this.beat = 0; this.phase = 'plan'; this.stepNo++;
    const special = this.day > 1 && this.rnd() < MODES[this.mode].sky;
    let sky = 'clear';
    if (special) do sky = this._pick(SKY_IDS.slice(1)); while (sky === this.sky);
    this.sky = sky; this.hot = null;
    this.guests.forEach((g) => g.days++);
    const old = this.guests.findIndex((g) => g.days >= 3);
    if (old >= 0) this.guests.splice(old, 1);
    this._fillGuests();
    for (const g of GOOD_IDS) { const b = GOODS[g].base, d = Math.sign(b - this.price[g]) * 2 + (Math.floor(this.rnd() * 3) - 1); this.price[g] = Math.max(1, Math.min(b + 2, this.price[g] + d)); }
    if (sky === 'craze') { this.hot = this._pick(GOOD_IDS); this.price[this.hot] = GOODS[this.hot].base + 3; }
    if (sky === 'fleet') for (const g of GOOD_IDS) this.stock[g] = STOCK_MAX;
    this.lot = this.day % 3 === 0 ? 'twin' : this.rnd() < 0.4 ? 'gift' : 'old';
    this.cat = this._pick(PLACE_IDS.filter((p) => p !== 'bazaar'));
    const tea = this.P.map((p, i) => { if (this.day > 1 && p.tools.includes('teapot')) { p.coins += 3; return i; } return -1; }).filter((i) => i >= 0);
    this.events.push({ t: 'day', day: this.day, sky, hot: this.hot, lot: this.lot, tea });
  }

  waiting() { return this.winner ? [] : this.P.flatMap((p, i) => (p.choice === null ? [i] : [])); }
  /** 某人現在能去的地方與車錢 */
  goes(i) {
    const p = this.P[i];
    return Object.fromEntries(PLACE_IDS.map((k) => [k, fare(p, k, this.sky)]).filter(([, c]) => c !== null && c <= p.coins));
  }

  act(i, a) {
    const p = this.P[i];
    if (!p || !a || this.winner) return false;
    if (this.phase === 'act' && (a.type === 'offer' || a.type === 'accept')) return this._swap(i, a);
    if (p.choice !== null) return false;
    if (this.phase === 'plan' && a.type === 'go') {
      if (!PLACES[a.to]) return false;
      const ride = a.tip === 'carriage' && p.tips.includes('carriage');
      const cost = ride ? 0 : this.goes(i)[a.to];
      if (cost === undefined) return false;
      p.choice = { to: a.to, cost, ride };
    } else if (this.phase === 'act' && a.type === 'do') {
      const c = this._check(p, a);
      if (!c) return false;
      p.choice = c; p.offer = null;
    } else if (this.phase === 'bid' && a.type === 'bid') {
      if (!isCount(a.n) || a.n > p.coins) return false;
      p.choice = { bid: a.n };
    } else return false;
    if (!this.waiting().length) this._resolve();
    return true;
  }

  /** 檢查到站後的選擇；多要的部分不算錯，結算時會自動減到能拿的量 */
  _check(p, a) {
    const kind = PLACES[p.at].kind, c = {};
    const tips = Array.isArray(a.tips) ? a.tips.filter((t, i, s) => p.tips.includes(t) && s.indexOf(t) === i) : [];
    c.tips = tips;
    if (kind === 'source') { if (a.take !== undefined && !isCount(a.take)) return null; c.take = a.take ?? 0; }
    if (kind === 'sell') { c.sell = none(); for (const g of GOOD_IDS) { const n = a.sell?.[g] ?? 0; if (!isCount(n) || n > p.goods[g]) return null; c.sell[g] = n; } }
    if (kind === 'tips') { if (a.pick && !p.draw?.includes(a.pick)) return null; c.pick = a.pick ?? null; }
    c.serve = !!a.serve;
    if (c.serve) { const w = this.wantAt(p.at); if (!w || lacking(p.goods, w.want) > (tips.includes('friend') ? 1 : 0)) return null; }
    // 交貨拿到的錢可以馬上拿來買工具
    const pay = c.serve ? this.wantAt(p.at).coins + (this.sky === 'feast' ? 3 : 0) : 0;
    if (kind === 'shop' && a.buy) { if (!TOOLS[a.buy] || p.tools.includes(a.buy) || p.coins + pay < toolPrice(p) - (tips.includes('smith') ? 4 : 0)) return null; c.buy = a.buy; }
    return c;
  }
  wantAt(at) { return at === 'palace' ? { id: 0, at, look: null, want: this.palace, lamps: 3, coins: 2, palace: true } : this.guests.find((g) => g.at === at) ?? null; }

  /** 同一個地方的人可以當面換貨：我的一件（或 3 元）換你的一件（或 3 元） */
  _swap(i, a) {
    const p = this.P[i];
    const has = (q, x) => (x === 'coins' ? q.coins >= 3 : (q.goods[x] ?? 0) > 0);
    const valid = (x) => x === 'coins' || GOODS[x];
    if (a.type === 'offer') {
      if (a.give === undefined) { p.offer = null; return true; }
      if (p.choice !== null || !valid(a.give) || !valid(a.get) || a.give === a.get || !has(p, a.give)) return false;
      p.offer = { give: a.give, get: a.get };
      return true;
    }
    const q = this.P[a.from];
    if (!q || q === p || q.at !== p.at || !q.offer || q.choice !== null || p.choice !== null || q.offer.give !== a.give || q.offer.get !== a.get) return false;
    const { give, get } = q.offer;
    if (!has(q, give) || !has(p, get)) return false;
    const room = (x, inn, out) => total(x.goods) + (inn === 'coins' ? 0 : 1) - (out === 'coins' ? 0 : 1) <= capacity(x);
    if (!room(p, give, get) || !room(q, get, give)) return false;
    const move = (x, k, n) => { if (k === 'coins') x.coins += 3 * n; else x.goods[k] += n; };
    move(q, give, -1); move(p, give, 1); move(p, get, -1); move(q, get, 1);
    q.offer = null; if (p.offer && !has(p, p.offer.give)) p.offer = null;
    p.stat.swaps++; q.stat.swaps++;
    this.events.push({ t: 'swap', a: a.from, b: i, give, get, at: p.at });
    return true;
  }

  _resolve() {
    this.stepNo++;
    if (this.phase === 'plan') this._walk();
    else if (this.phase === 'act') this._deeds();
    else this._auction();
  }
  _clear() { for (const p of this.P) { p.choice = null; p.offer = null; } }
  _walk() {
    const cats = [];
    const list = this.P.map((p, i) => {
      const { to, cost, ride } = p.choice;
      const path = route(p.at, to, this.sky === 'fog' && !ride) ?? [p.at];
      if (ride) p.tips.splice(p.tips.indexOf('carriage'), 1);
      p.coins -= cost; p.at = to; p.stat.steps += path.length - 1;
      if (to === this.cat && path.length > 1) { p.coins += 2; p.stat.cats++; cats.push(i); }
      return { i, path, cost, ride };
    });
    this.events.push({ t: 'walk', list, cats, cat: cats.length ? this.cat : null });
    if (cats.length) this.cat = this._pick(PLACE_IDS.filter((k) => k !== this.cat));
    this._clear();
    for (const p of this.P) p.draw = PLACES[p.at].kind === 'tips' && p.tips.length < TIP_MAX ? [...TIP_IDS].sort(() => this.rnd() - 0.5).slice(0, 2) : null;
    this.phase = 'act';
  }
  _deeds() {
    const list = [];
    const use = (p, t) => { const on = p.choice.tips.includes(t) && p.tips.includes(t); if (on) p.tips.splice(p.tips.indexOf(t), 1); return on; };
    // 一、交貨。燈少的人先交，讓落後的人有機會追上。
    for (const at of PLACE_IDS) {
      const w = this.wantAt(at);
      const who = this.P.map((p, i) => i).filter((i) => this.P[i].at === at && this.P[i].choice.serve);
      if (!w || !who.length) continue;
      const rank = new Map(who.map((i) => [i, this.rnd()]));
      who.sort((a, b) => this.P[a].lamps - this.P[b].lamps || this.P[a].coins - this.P[b].coins || rank.get(a) - rank.get(b));
      const p = this.P[who[0]];
      if (lacking(p.goods, w.want)) use(p, 'friend');
      for (const g of GOOD_IDS) p.goods[g] = Math.max(0, p.goods[g] - w.want[g]);
      const coins = w.coins + (this.sky === 'feast' ? 3 : 0);
      p.lamps += w.lamps; p.coins += coins; p.stat.served++;
      list.push({ k: 'serve', i: who[0], at, id: w.id, look: w.look, want: w.want, lamps: w.lamps, coins, late: who.slice(1) });
      for (const i of who.slice(1)) this.P[i].coins += 1;
      if (w.palace) this.palace = this._order(4); else this.guests = this.guests.filter((g) => g.id !== w.id);
    }
    // 二、進貨：到場的人平分，有暗號的人先拿
    for (const at of PLACE_IDS) {
      const good = PLACES[at].good;
      if (!good) continue;
      const here = this.P.map((p, i) => i).filter((i) => this.P[i].at === at && this.P[i].choice.take > 0);
      const room = (p) => capacity(p) - total(p.goods);
      const get = (i, max, free) => {
        const p = this.P[i], help = p.tools.includes('helper');
        const n = Math.max(0, Math.min(p.choice.take, max, room(p), free || help ? 99 : p.coins));
        const bonus = help && n > 0 && room(p) > n ? 1 : 0;
        p.goods[good] += n + bonus; if (!free && !help) p.coins -= n;
        list.push({ k: 'take', i, at, good, n: n + bonus, crowd: here.length });
        return n;
      };
      for (const i of here.filter((j) => use(this.P[j], 'early'))) { this.stock[good] -= get(i, this.stock[good], true); here.splice(here.indexOf(i), 1); }
      if (here.length) { const share = Math.floor(this.stock[good] / here.length); let used = 0; for (const i of here) used += get(i, share, false); this.stock[good] -= used; }
    }
    // 三、賣貨：同時賣同一種貨的人越多，價錢越低
    const sellers = this.P.map((p, i) => i).filter((i) => PLACES[this.P[i].at].kind === 'sell' && total(this.P[i].choice.sell) > 0);
    const sold = none();
    for (const i of sellers) {
      const p = this.P[i], plus = (p.tools.includes('sign') ? 1 : 0) + (use(p, 'tongue') ? 2 : 0);
      let coins = 0;
      for (const g of GOOD_IDS) { const n = p.choice.sell[g]; if (!n) continue; const rivals = sellers.filter((j) => j !== i && this.P[j].choice.sell[g] > 0).length; coins += n * (Math.max(1, this.price[g] - rivals) + plus); sold[g] += n; p.goods[g] -= n; }
      p.coins += coins; p.stat.sold += coins;
      list.push({ k: 'sell', i, at: p.at, goods: { ...p.choice.sell }, coins });
    }
    for (const g of GOOD_IDS) this.price[g] = Math.max(1, this.price[g] - Math.ceil(sold[g] / 2));
    // 四、買工具、聽人情
    this.P.forEach((p, i) => {
      const smith = p.choice.tips.includes('smith') ? 4 : 0, cost = Math.max(0, toolPrice(p) - smith);
      if (p.choice.buy && p.coins >= cost) { if (smith) use(p, 'smith'); p.coins -= cost; p.tools.push(p.choice.buy); p.lamps++; list.push({ k: 'buy', i, at: p.at, tool: p.choice.buy, cost }); }
      if (p.choice.pick && p.tips.length < TIP_MAX) { p.tips.push(p.choice.pick); list.push({ k: 'tip', i, at: p.at }); }
      p.draw = null;
    });
    this.events.push({ t: 'deeds', list });
    // 產地慢慢補貨
    for (const g of GOOD_IDS) this.stock[g] = Math.min(STOCK_MAX, this.stock[g] + Math.ceil(this.P.length / 3));
    this._clear();
    this.beat++;
    if (this.beat < 3) { this._fillGuests(); this.phase = 'plan'; return; }
    this.phase = 'bid';
    this.events.push({ t: 'sunset', lot: this.lot });
  }
  _auction() {
    const bids = this.P.map((p) => p.choice.bid), top = Math.max(...bids);
    let win = null;
    if (top > 0) {
      const tied = bids.flatMap((b, i) => (b === top ? [i] : []));
      const low = Math.min(...tied.map((i) => this.P[i].lamps));
      win = this._pick(tied.filter((i) => this.P[i].lamps === low));
      const p = this.P[win], lot = LOTS[this.lot];
      p.coins -= top; p.lamps += lot.lamps; p.stat.won++;
      if (lot.tip && p.tips.length < TIP_MAX) p.tips.push(this._pick(TIP_IDS));
    }
    this.events.push({ t: 'auction', bids, win, lot: this.lot });
    this._clear();
    if (this.P.some((p) => p.lamps >= this.goal) || this.day >= 20) {
      const rank = this.P.map((_, i) => i).sort((a, b) => this.P[b].lamps - this.P[a].lamps || this.P[b].coins - this.P[a].coins || total(this.P[b].goods) - total(this.P[a].goods));
      this.winner = rank; this.phase = 'end';
      this.events.push({ t: 'end', rank });
    } else this._newDay();
  }

  drain() { const e = this.events; this.events = []; return e; }

  /** 某人看得到的一切。別人的選擇、出價和人情都不會送出去。 */
  view(i) {
    const p = this.P[i];
    const w = this.phase === 'act' && p ? this.wantAt(p.at) : null;
    return {
      you: i, phase: this.phase, day: this.day, beat: this.beat, step: this.stepNo, mode: this.mode, goal: this.goal,
      sky: this.sky, hot: this.hot, lot: this.lot, cat: this.cat, stock: { ...this.stock }, price: { ...this.price }, palace: { ...this.palace },
      guests: this.guests.map((g) => ({ ...g })),
      players: this.P.map((q) => ({ name: q.name, look: q.look, at: q.at, coins: q.coins, goods: { ...q.goods }, tools: [...q.tools], tips: q.tips.length, lamps: q.lamps, done: q.choice !== null, offer: q.offer, stat: this.winner ? q.stat : null })),
      me: p ? { tips: [...p.tips], draw: p.draw ?? null, choice: p.choice, cap: capacity(p), toolPrice: toolPrice(p), goes: this.phase === 'plan' ? this.goes(i) : null } : null,
      here: w ? { id: w.id, want: w.want, lamps: w.lamps, coins: w.coins + (this.sky === 'feast' ? 3 : 0) } : null,
      winner: this.winner, waiting: this.waiting(),
    };
  }
}
export { TOOL_IDS, TIPS };
