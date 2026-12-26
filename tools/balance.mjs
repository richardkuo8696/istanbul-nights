// 電腦互打，檢查得分來源、連擊與勝負差距：node tools/balance.mjs [局數]
import { Game } from '../src/engine.js';
import { think } from '../src/bots.js';
import { MODES, LOOK_IDS } from '../src/data.js';
const N = +(process.argv[2] ?? 30);
for (const mode of Object.keys(MODES)) for (const n of [2, 4, 6]) {
  const src = { guest: 0, gold: 0, palace: 0, tool: 0, bid: 0 }, ev = {}; let gap = 0, dry = 0, first = 0, lead = 0, one = 0;
  for (let s = 0; s < N; s++) {
    const g = new Game({ players: LOOK_IDS.slice(0, n).map((l) => ({ name: l, look: l })), mode, seed: s * 31 + 7 }), at = Array(n).fill(0), last = Array(n).fill(0); let t = 0, boss = -1;
    while (!g.winner && t < 2000) {
      g.step(0.1); t += 0.1;
      for (let i = 0; i < n; i++) if (t >= at[i]) { at[i] = t + 0.6 + Math.random() * 0.9; const a = think(g.view(i)); if (a) { const ok = g.act(i, a); ev[ok ? a.type : `x${a.type}`] = (ev[ok ? a.type : `x${a.type}`] ?? 0) + 1; } }
      for (const e of g.drain()) { ev[e.t] = (ev[e.t] ?? 0) + (['go', 'rob', 'buy', 'skill'].includes(e.t) ? 0 : 1); if (e.t === 'serve') { src[e.gold ? 'gold' : e.id ? 'guest' : 'palace'] += e.lamps; } if (e.t === 'buy') src.tool += e.lamps; if (e.t === 'auction' && e.win !== null) src.bid += e.lamps; if (['serve', 'buy'].includes(e.t) && e.i === 0) { one++; } }
      if (g.phase === 'run') { const L = g.P.map((p) => p.lamps), m = Math.max(...L); if (L.filter((x) => x === m).length === 1 && L.indexOf(m) !== boss) { boss = L.indexOf(m); lead++; } }
    }
    gap += g.P[g.winner[0]].lamps - g.P[g.winner[1]].lamps; first += g.P[g.winner[0]].lamps;
  }
  const sum = Object.values(src).reduce((a, b) => a + b, 0);
  console.log(`${MODES[mode].name} ${n} 人：冠軍 ${(first / N).toFixed(1)} 盞，贏第二名 ${(gap / N).toFixed(1)}；換人領先 ${(lead / N).toFixed(1)} 次；每人每天點燈 ${(one / N / MODES[mode].days).toFixed(1)} 次；` + Object.entries(src).map(([k, x]) => `${k} ${Math.round(x / sum * 100)}%`).join(' '), JSON.stringify(Object.fromEntries(Object.entries(ev).map(([k, x]) => [k, +(x / N).toFixed(1)]))));
}
