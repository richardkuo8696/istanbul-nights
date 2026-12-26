// 電腦互打，檢查局長與勝負差距：node tools/balance.mjs [局數]
import { Game } from '../src/engine.js';
import { choose } from '../src/bots.js';
import { MODES, LOOK_IDS } from '../src/data.js';
const N = +(process.argv[2] ?? 40);
for (const mode of Object.keys(MODES)) for (const n of [2, 3, 4, 5, 6]) {
  let days = 0, gap = 0, src = { guest: 0, palace: 0, tool: 0, bid: 0 }, max = 0, min = 99, late = 0, won = Array(n).fill(0), swing = 0;
  for (let s = 0; s < N; s++) {
    const g = new Game({ players: LOOK_IDS.slice(0, n).map((l) => ({ name: l, look: l })), mode, seed: s * 31 + 7 });
    let guard = 0, lead = null;
    while (!g.winner && guard++ < 2000) {
      const i = g.waiting()[0];
      if (!g.act(i, choose(g.view(i)))) throw new Error(`不合規則 ${JSON.stringify(choose(g.view(i)))} ${g.phase} ${g.P[i].at}`);
      for (const e of g.drain()) { if (e.t === 'deeds') for (const d of e.list) { if (d.k === 'serve') { src[d.id ? 'guest' : 'palace'] += d.lamps; late += d.late.length; } if (d.k === 'buy') src.tool++; } if (e.t === 'auction' && e.win !== null) src.bid++; }
      const L = g.P.map((p) => p.lamps), m = Math.max(...L); if (L.filter((x) => x === m).length === 1 && L.indexOf(m) !== lead) { lead = L.indexOf(m); swing++; }
    }
    days += g.day; max = Math.max(max, g.day); min = Math.min(min, g.day); won[g.winner[0]]++;
    gap += g.P[g.winner[0]].lamps - g.P[g.winner.at(-1)].lamps;
  }
  const sum = Object.values(src).reduce((a, b) => a + b);
  console.log(mode, `${n}人`, '天數', (days / N).toFixed(1), `(${min}–${max})`, '首末差', (gap / N).toFixed(1), '領先換手', (swing / N).toFixed(1), '搶輸', (late / N).toFixed(1), Object.entries(src).map(([k, v]) => `${k} ${Math.round(v / sum * 100)}%`).join(' '), '座位勝場', won.join('/'));
}
