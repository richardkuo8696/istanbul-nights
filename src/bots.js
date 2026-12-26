// 電腦商人：從自己看得到的資訊往前想三站，挑收穫最好的一步。
import { GOOD_IDS, PLACES, PLACE_IDS, TOOL_IDS, LOTS } from './data.js';
import { capacity, fare, lacking, toolPrice, total } from './engine.js';

const KEEP = [0.9, 0.82, 0.74];
const lampWorth = (v) => 6 + Math.min(4, Math.max(...v.players.map((p) => p.lamps)) * 0.4);
const wants = (v) => [{ at: 'palace', want: v.palace, lamps: 3, coins: 2 }, ...v.guests];
const clone = (p) => ({ ...p, goods: { ...p.goods }, tools: [...p.tools], tips: [...p.tips] });
const self = (v) => { const p = v.players[v.you]; return clone({ ...p, tips: v.me.tips, done: [] }); };

/** 手上的貨值多少：離訂單越近越值錢 */
function goodsWorth(v, p) {
  let n = GOOD_IDS.reduce((s, g) => s + p.goods[g] * v.price[g] * 0.62, 0);
  const L = lampWorth(v);
  let best = 0;
  for (const w of wants(v)) { if (p.done.includes(w.at)) continue; const need = total(w.want), miss = lacking(p.goods, w.want); best = Math.max(best, (w.lamps * L + w.coins) * ((need - miss) / need) ** 2 * 0.55); }
  return n + best;
}
/** 到了某地能做的最好的事，直接改在 p 上，回傳多賺的價值 */
function visit(v, p, at, depth) {
  const kind = PLACES[at].kind, L = lampWorth(v);
  let gain = 0;
  const plan = { type: 'do', tips: [] };
  const w = p.done.includes(at) ? null : wants(v).find((x) => x.at === at);
  if (w) {
    const miss = lacking(p.goods, w.want), friend = miss === 1 && p.tips.includes('friend');
    if (!miss || friend) { gain += w.lamps * L + w.coins; plan.serve = true; if (friend) { plan.tips.push('friend'); p.tips.splice(p.tips.indexOf('friend'), 1); } for (const g of GOOD_IDS) p.goods[g] = Math.max(0, p.goods[g] - w.want[g]); p.coins += w.coins; p.done.push(at); }
  }
  if (kind === 'source') {
    const g = PLACES[at].good, help = p.tools.includes('helper');
    const others = v.players.filter((q, i) => i !== v.you && (depth ? false : q.at === at && v.phase === 'act')).length;
    const crowd = v.phase === 'act' && !depth ? others : (v.players.length - 1) * 0.22;
    const share = Math.floor((v.stock[g] - (p.done.includes('s' + at) ? 5 : 0)) / (1 + crowd));
    const n = Math.max(0, Math.min(share, capacity(p) - total(p.goods), help ? 99 : p.coins));
    if (others && !depth && p.tips.includes('early')) plan.tips.push('early');
    p.goods[g] += n; if (!help) p.coins -= n;
    p.done.push('s' + at);
    plan.take = v.phase === 'act' && !depth ? Math.min(n + (plan.tips.includes('early') ? 9 : 0), capacity(p)) : n;
  } else if (kind === 'sell') {
    plan.sell = {};
    // 留下接近完成的訂單要用的貨
    let keep = {}, score = 0;
    for (const x of wants(v)) { if (p.done.includes(x.at)) continue; const need = total(x.want), miss = lacking(p.goods, x.want), s = (x.lamps * L) * ((need - miss) / need) ** 2; if (miss <= 1 && s > score) { score = s; keep = x.want; } }
    const plus = p.tools.includes('sign') ? 1 : 0;
    for (const g of GOOD_IDS) { const n = Math.max(0, p.goods[g] - (keep[g] ?? 0)); if (v.price[g] + plus < 2) continue; plan.sell[g] = n; p.goods[g] -= n; p.coins += n * (v.price[g] + plus); gain += n * (v.price[g] + plus); }
    if (p.tips.includes('tongue') && Object.values(plan.sell).reduce((a, b) => a + b, 0) >= 3) plan.tips.push('tongue');
  } else if (kind === 'shop') {
    const smith = p.tips.includes('smith') ? 4 : 0, cost = toolPrice(p) - smith;
    const t = ['cart', 'helper', 'sign', 'pony', 'teapot'].find((x) => !p.tools.includes(x));
    if (t && p.coins >= cost) { gain += L + 2.5 - cost * 0; p.coins -= cost; plan.buy = t; p.tools.push(t); if (smith) plan.tips.push('smith'); }
  } else if (kind === 'tips') gain += p.tips.length < 3 ? 2.2 : 0;
  return { gain, plan };
}
function search(v, p, depth) {
  if (depth >= 3) return goodsWorth(v, p) + coinWorth(p.coins);
  let best = -1e9;
  for (const to of PLACE_IDS) {
    const c = fare(p, to, v.sky);
    if (c === null || c > p.coins) continue;
    if (to === p.at && depth) continue;
    const q = clone(p); q.done = [...p.done]; q.coins -= c; q.at = to;
    const { gain } = visit(v, q, to, depth);
    const lamps = PLACES[to].kind === 'sell' ? 0 : gain;
    best = Math.max(best, lamps * KEEP[depth] + search(v, q, depth + 1));
  }
  return best;
}
const coinWorth = (c) => (c < 14 ? c * 0.85 : 11.9 + (c - 14) * 0.45);

export function choose(v, rng = Math.random) {
  if (v.phase === 'plan') {
    const me = self(v);
    let best = null;
    for (const [to, c] of Object.entries(v.me.goes)) {
      const q = clone(me); q.done = []; q.coins -= c; q.at = to;
      if (to === v.cat && to !== me.at) q.coins += 2;
      const { gain } = visit(v, q, to, 0);
      // 別人已經站在旁邊又湊齊了貨，就有可能被搶先
      const w = wants(v).find((x) => x.at === to);
      const rival = w ? v.players.filter((p, i) => i !== v.you && !lacking(p.goods, w.want) && fare(p, to, v.sky) === 0 && p.lamps < me.lamps).length : 0;
      const s = (PLACES[to].kind === 'sell' ? 0 : gain) * KEEP[0] ** rival + search(v, q, 1) + rng() * 3.2 - (to === me.at ? 1.5 : 0);
      if (!best || s > best.s) best = { s, to };
    }
    return { type: 'go', to: best.to };
  }
  if (v.phase === 'act') {
    const me = self(v);
    const { plan } = visit(v, me, me.at, 0);
    if (v.me.draw) plan.pick = ['friend', 'smith', 'tongue', 'early', 'carriage'].find((t) => v.me.draw.includes(t) && !v.me.tips.includes(t)) ?? v.me.draw[0];
    return plan;
  }
  // 拍賣：看燈有多重要，也看對手口袋
  const p = v.players[v.you], L = LOTS[v.lot];
  const rich = Math.max(...v.players.filter((_, i) => i !== v.you).map((q) => q.coins));
  const finish = p.lamps + L.lamps >= v.goal ? 1.6 : 1;
  const threat = v.players.some((q, i) => i !== v.you && q.lamps + L.lamps >= v.goal) ? 1.35 : 1;
  const top = L.lamps * lampWorth(v) * (0.55 + rng() * 0.55) * finish * threat + (L.tip ? 2 : 0);
  return { type: 'bid', n: Math.max(0, Math.min(p.coins, rich + 1, Math.round(top))) };
}
/** 有人開口換貨時，電腦願不願意 */
export function wouldSwap(v, offer) {
  const me = self(v), before = goodsWorth(v, me) + coinWorth(me.coins);
  const mv = (k, n) => { if (k === 'coins') me.coins += 3 * n; else me.goods[k] += n; };
  mv(offer.give, 1); mv(offer.get, -1);
  if (Math.min(me.coins, ...GOOD_IDS.map((g) => me.goods[g])) < 0 || total(me.goods) > v.me.cap) return false;
  return goodsWorth(v, me) + coinWorth(me.coins) > before + 0.3;
}
export { TOOL_IDS };
