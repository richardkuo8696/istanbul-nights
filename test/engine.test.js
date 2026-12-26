import test from 'node:test';
import assert from 'node:assert/strict';
import { Game } from '../src/engine.js';
const people = (n) => Array.from({ length: n }, (_, i) => ({ name: `P${i}`, look: 'fez' }));
const ready = (g) => { for (const i of g.waiting()) g.act(i, { type: 'ready' }); };
const at = (g, r) => g.P.findIndex((p) => p.role === r);
/** 沒指定的人選第一個可以選的 */
const all = (g, choose = {}) => { for (const i of [...g.waiting()]) { const q = g.prompt(i); if (q.kind === 'place') { g.act(i, { type: 'pick', place: q.places[0] }); } const p = g.prompt(i); const t = i in choose ? choose[i] : p.targets[0] ?? null; assert.ok(g.act(i, { type: 'pick', target: t }), `${i} ${JSON.stringify(p)} ${t}`); } };
const setup = (deck, o = {}) => { const g = new Game({ players: people(deck.length), deck, seed: 3, ...o }); ready(g); return g; };

test('抽身分後入夜，第一晚沒有人消失', () => {
  const g = setup(['shade', 'reader', 'lamper', 'captain', 'folk']);
  assert.equal(g.phase, 'night');
  all(g);
  assert.equal(g.phase, 'day');
  assert.equal(g.living().length, 5);
});
test('點燈人擋住影子；占卜師看得到暗河', () => {
  const g = setup(['shade', 'reader', 'lamper', 'captain', 'folk'], { mode: 'blitz' });
  const [s, r, l, f] = ['shade', 'reader', 'lamper', 'folk'].map((x) => at(g, x));
  all(g, { [s]: f, [r]: s, [l]: f });
  assert.equal(g.living().length, 5);
  assert.ok(g.drain().some((e) => e.t === 'saved'));
  assert.equal(g.P[r].notes.find((n) => n.k === 'read').river, true);
  ready(g);
  all(g, Object.fromEntries(g.living().map((i) => [i, i === s ? f : s])));
  assert.equal(g.winner, 'light');
});
test('面具商騙過占卜師；貓看得到誰去找誰', () => {
  const g = setup(['shade', 'masker', 'reader', 'cat', 'folk', 'folk', 'folk'], { mode: 'blitz' });
  const [s, m, r, c, f] = ['shade', 'masker', 'reader', 'cat', 'folk'].map((x) => at(g, x));
  all(g, { [s]: f, [m]: f, [r]: m, [c]: Math.min(s, m) }); // 先選的那位親自動手
  assert.equal(g.P[r].notes.find((n) => n.k === 'read').river, false);
  assert.equal(g.P[c].notes.find((n) => n.k === 'follow').to, f);
  assert.equal(g.P[f].alive, false);
});
test('渡船夫載走影子，那晚沒事；載走的人也不會出事', () => {
  const g = setup(['shade', 'ferry', 'reader', 'lamper', 'folk'], { mode: 'blitz' });
  const [s, y, f] = ['shade', 'ferry', 'folk'].map((x) => at(g, x));
  all(g, { [s]: f, [y]: s });
  assert.equal(g.living().length, 5);
  assert.equal(g.P[y].uses, 1);
});
test('老船長被送走時帶走一個人', () => {
  const g = setup(['shade', 'reader', 'lamper', 'captain', 'folk']);
  all(g); ready(g);
  const [s, c] = ['shade', 'captain'].map((x) => at(g, x));
  all(g, Object.fromEntries(g.living().map((i) => [i, i === c ? s : c])));
  assert.equal(g.phase, 'shot');
  g.act(c, { type: 'pick', target: s });
  assert.equal(g.winner, 'light');
});
test('皮影師被投出去就獨贏；平手沒有人離開', () => {
  const g = setup(['shade', 'puppet', 'reader', 'lamper', 'folk', 'folk']);
  all(g); ready(g);
  const v = g.living();
  all(g, Object.fromEntries(v.map((i, k) => [i, v[(k + 1) % v.length]])));
  assert.equal(g.living().length, 6);
  all(g, { [at(g, 'shade')]: at(g, 'folk') }); ready(g);
  const u = at(g, 'puppet');
  all(g, Object.fromEntries(g.living().map((i) => [i, i === u ? at(g, 'shade') : u])));
  assert.equal(g.winner, 'puppet');
});
test('香料商讓人說不出話；晚上只有暗河能互傳訊息', () => {
  const g = setup(['shade', 'spicer', 'reader', 'lamper', 'folk', 'folk', 'folk']);
  const [s, p, r, f] = ['shade', 'spicer', 'reader', 'folk'].map((x) => at(g, x));
  assert.equal(g.act(f, { type: 'say', text: '嗨' }), false);
  assert.equal(g.act(s, { type: 'say', text: '先帶走誰' }), true);
  assert.ok(g.view(p).log.some((l) => l.text));
  assert.ok(!g.view(r).log.some((l) => l.text));
  all(g, { [p]: r });
  assert.equal(g.act(r, { type: 'say', text: '我' }), false);
  assert.ok(!g.view(f).talk.hear.includes(r));
});
test('每個人只看得到自己該知道的事', () => {
  const g = setup(['shade', 'masker', 'reader', 'lamper', 'cat', 'folk', 'folk'], { mode: 'roam' });
  const f = at(g, 'folk');
  assert.equal(g.view(f).players.filter((p) => p.role).length, 1);
  assert.equal(g.view(at(g, 'shade')).players.filter((p) => p.role).length, 2);
  all(g);
  assert.ok(g.P[f].notes.some((n) => n.k === 'place'));
  assert.ok(!JSON.stringify(g.view(f)).includes('"lastVisit"'));
});
test('不合規則的動作會被擋下', () => {
  const g = setup(['shade', 'reader', 'lamper', 'captain', 'folk'], { mode: 'blitz' });
  const s = at(g, 'shade');
  assert.equal(g.act(s, { type: 'pick', target: s }), false);
  assert.equal(g.act(s, { type: 'pick', target: 99 }), false);
  assert.equal(g.act(s, { type: 'pick', target: '1' }), false);
  assert.equal(g.act(s, null), false);
});
