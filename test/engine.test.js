import test from 'node:test';
import assert from 'node:assert/strict';
import { Game, advance, capacity, route, total, toolPrice, victim, wayTo } from '../src/engine.js';
import { Room } from '../src/room.js';
import { think } from '../src/bots.js';
import { LOOK_IDS, MODES, PLACE_IDS, GOOD_IDS, T } from '../src/data.js';

const make = (n = 2, o = {}) => new Game({ players: LOOK_IDS.slice(0, n).map((l) => ({ name: l, look: l })), seed: 5, ...o });
const run = (g, sec) => { for (let t = 0; t < sec - 1e-9; t += 0.1) g.step(0.1); };
const opened = (n, o) => { const g = make(n, o); run(g, T.ready + 0.1); assert.equal(g.phase, 'run'); g.guests = []; g.drain(); return g; };
const bag = (o) => ({ coffee: 0, tile: 0, rose: 0, rug: 0, ...o });
/** 讓電腦替每個人玩 dt 秒 */
const auto = (g, dt) => { g.step(dt); g.P.forEach((_, i) => { if (g.rnd() < dt) { const a = think(g.view(i)); if (a) g.act(i, a); } }); };

test('每個地方都走得到，走一趟真的會抵達', () => {
  for (const a of PLACE_IDS) for (const b of PLACE_IDS) {
    const p = { at: a, seg: null, s: 0, path: route(a, b).path.slice(1), goods: bag(), tools: [], boost: 0, frozen: 0 };
    let t = 0; while (p.at !== b && t < 40) { advance(p, 0.1, 'fog'); t += 0.1; }
    assert.equal(p.at, b, `${a} 到 ${b}`);
  }
});
test('跑到一半可以回頭；在渡輪上只能到岸再說', () => {
  const g = opened(); assert.ok(g.act(0, { type: 'go', to: 'port' })); run(g, 1); assert.equal(g.P[0].at, null);
  assert.ok(wayTo(g.P[0], 'bazaar').back); g.act(0, { type: 'go', to: 'bazaar' }); run(g, 1.3); assert.equal(g.P[0].at, 'bazaar');
  Object.assign(g.P[0], { at: null, seg: ['cafe', 'lamps'], s: 12, path: [] }); assert.ok(!wayTo(g.P[0], 'cafe').back);
});
test('站在產地自動裝貨，裝滿或賣完就停', () => {
  const g = opened(); g.P[0].at = 'port'; g.stock.coffee = 2; g.grow = -99; run(g, 4); assert.equal(g.P[0].goods.coffee, 2); assert.equal(g.stock.coffee, 0);
  g.stock.coffee = 9; run(g, 6); assert.equal(total(g.P[0].goods), capacity(g.P[0]));
});
test('客人的單只有第一個送到的人拿得到', () => {
  const g = opened(); g.guests = [{ id: 7, at: 'cafe', want: bag({ tile: 1 }), lamps: 1, ttl: 40, max: 40 }];
  for (const p of g.P) { p.goods.tile = 1; p.at = 'cafe'; }
  g.step(0.1); assert.deepEqual(g.P.map((p) => p.lamps), [1, 0]); assert.equal(g.P[1].goods.tile, 1);
});
test('連續送單到第三單多一盞；停太久就重來', () => {
  const g = opened(), p = g.P[0]; p.at = 'lamps'; const once = () => { p.goods.tile = 1; g.guests = [{ id: 1, at: 'lamps', want: bag({ tile: 1 }), lamps: 1, ttl: 40, max: 40 }]; const n = p.lamps; g.step(0.1); return p.lamps - n; };
  assert.deepEqual([once(), once(), once()], [1, 1, 2]); run(g, T.combo + 0.2); assert.equal(once(), 1);
});
test('賣得越多價錢掉得越快', () => {
  const g = opened(), p = g.P[0]; p.goods.rug = 5; const start = g.price.rug; run(g, T.sell + 0.2);
  assert.equal(total(p.goods), 0); assert.ok(p.coins > T.coins + 5); assert.ok(g.price.rug < start);
});
test('順走貨：要夠近，之後對方有保護，自己要等一下', () => {
  const g = opened(3); g.P[1].goods.rose = 2; g.P[1].at = 'cafe'; assert.ok(!g.act(0, { type: 'rob' }));
  g.P[0].at = 'cafe'; assert.equal(victim(g.P, 0), 1); assert.ok(g.act(0, { type: 'rob' })); assert.equal(g.P[0].goods.rose, 1);
  assert.ok(!g.act(0, { type: 'rob' })); g.P[2].at = 'cafe'; assert.notEqual(victim(g.P, 2), 1); g.P[0].tools.push('teapot'); assert.equal(victim(g.P, 2), -1);
});
test('買工具要在燈匠街、錢要夠、不能重複', () => {
  const g = opened(), p = g.P[0]; p.coins = 99; assert.ok(!g.act(0, { type: 'buy', tool: 'cart' })); p.at = 'lamps';
  const cost = toolPrice(p); assert.ok(g.act(0, { type: 'buy', tool: 'cart' })); assert.equal(p.coins, 99 - cost); assert.equal(p.lamps, 2); assert.ok(!g.act(0, { type: 'buy', tool: 'cart' }));
});
test('絕招：辣椒粉讓領先的人停下來', () => {
  const g = opened(3); g.P[2].lamps = 9; g.P[0].skill = 'spice'; assert.ok(g.act(0, { type: 'skill' })); g.act(2, { type: 'go', to: 'port' }); run(g, 1); assert.equal(g.P[2].at, 'bazaar'); assert.ok(!g.act(0, { type: 'skill' }));
});
test('拍賣：出價最高的付錢，同價給燈少的；出價不外洩；沒出價算 0', () => {
  const g = opened(3); run(g, T.day); assert.equal(g.phase, 'bid'); g.P.forEach((p) => { p.coins = 9; }); g.P[0].lamps = 5; g.P[1].lamps = 1;
  assert.ok(!g.act(0, { type: 'bid', n: 10 }) && !g.act(0, { type: 'bid', n: 1.5 })); g.act(0, { type: 'bid', n: 6 }); g.act(1, { type: 'bid', n: 6 });
  assert.ok(!JSON.stringify(g.view(2)).includes('"bid":')); g.drain(); run(g, T.bid + 0.1); assert.equal(g.drain().find((e) => e.t === 'auction').win, 1); assert.equal(g.P[1].coins, 3);
});
test('不合規則的動作會被擋下', () => {
  const g = opened(); for (const a of [null, {}, { type: 'go' }, { type: 'go', to: '__proto__' }, { type: 'go', to: 'constructor' }, { type: 'buy', tool: 'constructor' }, { type: 'bid', n: 1 }, { type: 'skill' }]) assert.ok(!g.act(0, a), JSON.stringify(a));
  assert.ok(!g.act(9, { type: 'go', to: 'port' }));
});
test('電腦互打：每種玩法、每種人數都能打完，數字不會變成負的', () => {
  for (const mode of Object.keys(MODES)) for (let n = 2; n <= 6; n++) {
    const g = make(n, { mode, seed: n * 31 }); let k = 0;
    while (!g.winner && k++ < 9000) { auto(g, 0.1); for (const p of g.P) assert.ok(p.coins >= 0 && total(p.goods) <= capacity(p) && GOOD_IDS.every((x) => p.goods[x] >= 0)); }
    assert.ok(g.winner, `${mode} ${n} 人`); assert.equal(g.day, MODES[mode].days); assert.ok(g.P[g.winner[0]].lamps > 5);
  }
});
test('隨時重新整理：從存檔接回來的遊戲一樣能打到最後', () => {
  let g = make(3, { mode: 'blitz' }), k = 0;
  while (!g.winner && k++ < 3000) { auto(g, 0.1); if (k % 40 === 0) g = Object.assign(Object.create(Game.prototype), JSON.parse(JSON.stringify(g))); }
  assert.ok(g.winner);
});
test('房間：加入、設定、開局、暫停、斷線由電腦代打、存檔接著玩', async () => {
  const got = [], mk = (token) => ({ token, name: token, look: null, peer: null, send: (m) => got.push([token, m]) }), wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const r = new Room({ code: 'AAAAA' }); r.speed = 40; const a = r.join(mk('a-token-long')), b = r.join(mk('b-token-long'));
  r.configure({ mode: 'blitz', size: 3 }); r.start(); assert.ok(r.game); await wait(400); assert.notEqual(r.game.phase, 'ready');
  r.paused = true; await wait(150); const left = r.game.left; await wait(300); assert.equal(r.game.left, left); r.paused = false;
  r.leave(b); const saved = JSON.parse(JSON.stringify(r.snapshot())); r.stop();
  const s = Room.restore(saved, null, null); s.speed = 40; s.join(mk('a-token-long')); for (let i = 0; i < 80 && !s.game.winner; i++) await wait(100);
  assert.ok(s.game.winner, '電腦代打到最後'); s.stop(); assert.ok(got.some(([, m]) => m.k === 'game')); void a;
});
