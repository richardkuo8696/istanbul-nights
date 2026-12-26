import test from 'node:test';
import assert from 'node:assert/strict';
import { Game, route, fare, lacking } from '../src/engine.js';
import { Room } from '../src/room.js';
import { choose } from '../src/bots.js';
import { LOOK_IDS, MODES, PLACE_IDS, GOOD_IDS } from '../src/data.js';

const make = (n = 2, o = {}) => new Game({ players: LOOK_IDS.slice(0, n).map((l) => ({ name: l, look: l })), seed: 5, ...o });
const go = (g, ...to) => to.forEach((t, i) => assert.ok(g.act(i, { type: 'go', to: t }), `${i} 去 ${t}`));

test('每個地方都走得到；起霧時渡輪停駛要繞路', () => {
  for (const a of PLACE_IDS) for (const b of PLACE_IDS) assert.ok(route(a, b));
  assert.equal(route('palace', 'caravan').length, 2);
  assert.equal(route('palace', 'caravan', true), null);
  const p = { at: 'palace', tools: [], coins: 9 };
  assert.equal(fare(p, 'rose', 'clear'), 1);
  assert.equal(fare(p, 'rose', 'rain'), 2);
  assert.equal(fare(p, 'rose', 'fog'), null);
});
test('同時抵達產地要平分，錢與車位不夠就少拿', () => {
  const g = make(2); g.drain(); g.stock.coffee = 5; g.cat = 'rug'; g.P[1].coins = 1;
  go(g, 'port', 'port');
  g.act(0, { type: 'do', take: 9 }); g.act(1, { type: 'do', take: 9 });
  assert.equal(g.P[0].goods.coffee, 2);
  assert.equal(g.P[1].goods.coffee, 1);
  assert.equal(g.stock.coffee, 5 - 3 + 1);
});
test('暗號的人先拿而且免費', () => {
  const g = make(2); g.stock.coffee = 5; g.cat = 'rose'; g.P[1].tips = ['early'];
  go(g, 'port', 'port');
  g.act(0, { type: 'do', take: 9 }); g.act(1, { type: 'do', take: 4, tips: ['early'] });
  assert.equal(g.P[1].goods.coffee, 4); assert.equal(g.P[1].coins, 5); assert.equal(g.P[0].goods.coffee, 1);
  assert.deepEqual(g.P[1].tips, []);
});
test('一起賣同一種貨會壓低價錢', () => {
  const g = make(2); g.price.rug = 6;
  for (const p of g.P) p.goods.rug = 2;
  go(g, 'bazaar', 'bazaar');
  for (const i of [0, 1]) g.act(i, { type: 'do', sell: { rug: 2 } });
  assert.equal(g.P[0].coins, 5 + 2 * 5);
  assert.equal(g.price.rug, 4);
});
test('兩人搶同一位客人，燈少的先交；沒交成的貨還在，拿 1 元車馬費', () => {
  const g = make(2); g.cat = 'rose'; g.guests[0] = { id: 99, at: 'port', look: 'oud', want: { coffee: 0, tile: 1, rose: 1, rug: 0 }, lamps: 1, coins: 3, days: 0 };
  g.guests.length = 1; g.P[0].lamps = 3;
  for (const p of g.P) Object.assign(p.goods, { tile: 1, rose: 1 });
  go(g, 'port', 'port');
  g.act(0, { type: 'do', serve: true }); g.act(1, { type: 'do', serve: true });
  assert.equal(g.P[1].lamps, 1); assert.equal(g.P[1].coins, 8);
  assert.equal(g.P[0].lamps, 3); assert.equal(g.P[0].goods.tile, 1); assert.equal(g.P[0].coins, 6);
});
test('換貨要兩邊都有東西、站在同一個地方，而且報價沒變', () => {
  const g = make(3); g.cat = 'rose'; g.P[0].goods.coffee = 1; g.P[1].goods.rug = 1; g.P[2].goods.rug = 1;
  go(g, 'port', 'port', 'palace');
  assert.ok(g.act(0, { type: 'offer', give: 'coffee', get: 'rug' }));
  assert.ok(!g.act(2, { type: 'accept', from: 0, give: 'coffee', get: 'rug' }));
  assert.ok(!g.act(1, { type: 'accept', from: 0, give: 'coffee', get: 'tile' }));
  assert.ok(g.act(1, { type: 'accept', from: 0, give: 'coffee', get: 'rug' }));
  assert.equal(g.P[0].goods.rug, 1); assert.equal(g.P[1].goods.coffee, 1);
  assert.ok(!g.act(1, { type: 'accept', from: 0, give: 'coffee', get: 'rug' }));
});
test('拍賣：出價最高的付錢，同價給燈少的', () => {
  const g = make(3); g.phase = 'bid'; g.lot = 'twin'; g.P[0].lamps = 4;
  [4, 4, 2].forEach((n, i) => g.act(i, { type: 'bid', n }));
  assert.equal(g.P[1].lamps, 2); assert.equal(g.P[1].coins, 1); assert.equal(g.P[0].coins, 5);
});
test('不合規則的動作會被擋下', () => {
  const g = make(2);
  for (const a of [null, {}, { type: 'go', to: 'moon' }, { type: 'bid', n: 1 }, { type: 'do' }]) assert.ok(!g.act(0, a));
  go(g, 'lamps', 'bazaar');
  assert.ok(!g.act(0, { type: 'do', buy: 'cart' }));
  assert.ok(!g.act(0, { type: 'do', serve: true }) || lacking(g.P[0].goods, g.wantAt('lamps').want) === 0);
  for (const n of [-1, 1.5, NaN, '1', 1e9]) assert.ok(!g.act(1, { type: 'do', sell: { coffee: n } }));
});
test('看不到別人的選擇、出價與人情', () => {
  const g = make(3); g.P[1].tips = ['smith'];
  g.act(1, { type: 'go', to: 'cafe' });
  const s = JSON.stringify(g.view(0));
  assert.ok(!s.includes('smith')); assert.ok(!s.includes('"to"')); assert.equal(g.view(0).players[1].done, true);
});
test('電腦互打：每種玩法、每種人數都能打完，數字不會變成負的', () => {
  for (const mode of Object.keys(MODES)) for (let n = 2; n <= 6; n++) for (let s = 0; s < 6; s++) {
    const g = make(n, { mode, seed: s * 97 + n }); let k = 0;
    while (!g.winner && k++ < 1500) { const i = g.waiting()[0]; assert.ok(g.act(i, choose(g.view(i)))); for (const p of g.P) { assert.ok(p.coins >= 0); for (const q of GOOD_IDS) assert.ok(p.goods[q] >= 0 && g.stock[q] >= 0); } }
    assert.ok(g.winner);
  }
});
test('每一步都重新整理：從存檔接回來的遊戲一樣能打到最後', () => {
  for (const mode of Object.keys(MODES)) {
    const r = new Room({ code: 'ABCD', speed: 1e6 }); r.join({ token: 'aaaaaaaa', name: '甲', look: 'fez', send() {} }); r.configure({ mode, size: 4 }); r.start(11); r.stop();
    let json = r.snapshot(), g = r.game, k = 0;
    while (!g.winner && k++ < 1500) { const back = Room.restore(json, null); g = back.game; const i = g.waiting()[0]; assert.ok(g.act(i, choose(g.view(i)))); json = back.snapshot(); }
    assert.ok(g.winner, mode);
  }
});
test('房間：加入、設定、開局、斷線由電腦代打、存檔接著玩', async () => {
  const out = []; let saved;
  const r = new Room({ code: 'ABCD', speed: 0.0005, save: (j) => { saved = j; } });
  const a = r.join({ token: 'aaaaaaaa', name: '甲<b>', look: 'fez', send: (m) => out.push(m) });
  const b = r.join({ token: 'bbbbbbbb', name: '', look: 'fez', send: () => {} });
  assert.equal(a.name, '甲b'); assert.notEqual(b.look, 'fez');
  r.configure({ mode: 'blitz', size: 99, pace: 'x' }); assert.equal(r.set.size, 6); assert.equal(r.set.pace, 'normal');
  r.start(3); assert.equal(r.game.P.length, 6);
  const back = Room.restore(saved, null); assert.equal(back.game.phase, 'plan'); back.stop();
  r.leave(b);
  r.leave(a);
  await new Promise((ok) => { const t = setInterval(() => { if (r.game.winner) { clearInterval(t); ok(); } }, 20); setTimeout(ok, 9000); });
  assert.ok(r.game.winner, '全由電腦代打也會打完');
  r.stop();
});
