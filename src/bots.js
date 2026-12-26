// 電腦商人：估算每張單要花幾秒、能點幾盞燈，挑最划算的跑。
import { GOOD_IDS, PLACES, PLACE_IDS, TOOL_IDS, LOTS, T } from './data.js';
import { capacity, lacking, route, speed, toolPrice, total, victim, wayTo } from './engine.js';

const SOURCE = Object.fromEntries(PLACE_IDS.filter((p) => PLACES[p].good).map((p) => [PLACES[p].good, p]));
const perms = (a) => (a.length < 2 ? [a] : a.flatMap((x, i) => perms([...a.slice(0, i), ...a.slice(i + 1)]).map((r) => [x, ...r])));
const spare = (p) => capacity(p) - total(p.goods);

/** 回傳一個動作，或 null（繼續原來的事） */
export function think(v, rng = Math.random) {
  const me = v.players[v.you];
  if (v.phase === 'bid') return me.done ? null : { type: 'bid', n: bid(v, rng) };
  if (v.phase !== 'run' && v.phase !== 'ready') return null;
  if (v.phase === 'run') {
    if (rng() < 0.4 && victim(v.players, v.you) >= 0) return { type: 'rob' };
    if (me.skill && rng() < 0.35) return { type: 'skill' };
    if (me.at === 'lamps' && me.coins >= toolPrice(me)) { const t = ['pony', 'helper', 'cart', 'teapot', 'sign'].filter((x) => !me.tools.includes(x)); if (t.length) return { type: 'buy', tool: t[rng() < 0.7 ? 0 : Math.floor(rng() * t.length)] }; }
  }
  const pace = speed({ ...me, frozen: 0, boost: 0 }, 'walk', v.sky), dest = me.path.at(-1) ?? me.seg?.[1] ?? me.at;
  const start = (to) => { const w = wayTo(me, to); return w ? w.len / pace : 1e9; }, leg = (a, b) => { const r = route(a, b); return r ? r.len / pace : 1e9; };
  const tour = (stops) => stops.reduce((n, s, i) => n + (i ? leg(stops[i - 1], s) : start(s)), 0);
  const load = T.load / (me.tools.includes('helper') ? 2 : 1), left = v.left + (v.phase === 'ready' ? T.day : 0);
  let best = null;
  const offer = (worth, sec, to) => { if (sec > left + 1) return; const s = (worth / (sec + 2.5)) * (0.75 + rng() * 0.5) * (to === dest ? 1.35 : 1); if (!best || s > best.s) best = { s, to }; };
  for (const o of [{ at: 'palace', want: v.palace, lamps: 4, ttl: 1e9 }, ...v.guests]) {
    const need = GOOD_IDS.filter((g) => o.want[g] > me.goods[g]), miss = lacking(me.goods, o.want);
    if (miss > spare(me) || need.some((g) => v.stock[g] < 1)) continue;
    for (const p of need.length > 2 ? perms(need).slice(0, 6) : perms(need)) { const stops = [...p.map((g) => SOURCE[g]), o.at], sec = tour(stops) + miss * load; if (sec > o.ttl) continue; offer(o.lamps + 0.6, sec, stops[0] === me.at && !me.path.length && !need.length ? o.at : stops[0]); }
  }
  // 空手的時候順便多拿一點
  const cash = GOOD_IDS.reduce((n, g) => n + me.goods[g] * v.price[g], 0);
  if (cash > 9 || spare(me) === 0) offer(cash * 0.2 + (spare(me) === 0 ? 1.5 : 0), tour(['bazaar']) + 1, 'bazaar');
  if (me.coins >= toolPrice(me) && me.tools.length < TOOL_IDS.length) offer(3.6, tour(['lamps']) + 1, 'lamps');
  if (!me.skill && me.sip <= 0) offer(0.9, tour(['cafe']) + 1, 'cafe');
  if (!best) return null;
  return best.to === dest ? null : { type: 'go', to: best.to };
}
function bid(v, rng) {
  const p = v.players[v.you], rich = Math.max(...v.players.filter((_, i) => i !== v.you).map((q) => q.coins)), last = v.day === v.days;
  const top = last ? p.coins : p.coins * (0.35 + rng() * 0.5) + LOTS[v.lot].lamps;
  return Math.max(0, Math.min(p.coins, rich + 1, Math.round(top * (0.75 + rng() * 0.35))));
}
