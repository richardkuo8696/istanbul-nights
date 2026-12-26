// 房主端：誰在房間、開局、電腦玩家、倒數。不綁定網路，方便測試。
import { Game, makeRng } from './engine.js';
import { choose, wouldSwap } from './bots.js';
import { MIN, MAX, MODES, LOOK_IDS, LOOKS, GOOD_IDS, eventMs } from './data.js';

export const EMOTES = ['😂', '😱', '🤝', '👏', '🫖', '🐈'];
export const PACES = { quick: { name: '快', sec: 25 }, normal: { name: '普通', sec: 45 }, slow: { name: '慢慢來', sec: 120 } };
export const cleanName = (s) => (typeof s === 'string' ? [...s.replace(/[\u0000-\u001f<>]/g, '').trim()].slice(0, 8).join('') : '');

export class Room {
  constructor({ code = '', save = null, solo = false, speed = 1 } = {}) {
    Object.assign(this, { code, save, solo, speed });
    this.members = []; // {token,name,look,on,send,peer}
    this.set = { mode: 'classic', pace: 'normal', size: 4, together: false };
    this.game = null;
    this.timers = new Set();
    this.busy = 0;
    this.stars = {};
  }

  // ── 進出 ──
  join({ token, name, look, send, peer = null }) {
    if (typeof token !== 'string' || token.length < 8 || token.length > 64) return null;
    let m = this.members.find((x) => x.token === token);
    if (!m) {
      if (this.game) { send({ k: 'bye', why: 'started' }); return null; }
      if (this.members.length >= MAX) { send({ k: 'bye', why: 'full' }); return null; }
      m = { token, name: '', look: '' };
      this.members.push(m);
    }
    Object.assign(m, { send, peer, on: true });
    this.profile(m, { name, look }, true);
    this.pushLobby();
    if (this.game) { this.schedule(); this.push([], m); }
    return m;
  }
  profile(m, { name, look }, quiet) {
    if (this.game) return;
    const taken = this.members.filter((x) => x !== m).map((x) => x.look);
    const free = (l) => LOOK_IDS.includes(l) && !taken.includes(l);
    m.look = free(look) ? look : free(m.look) ? m.look : LOOK_IDS.find(free);
    if (name !== undefined) m.raw = cleanName(name);
    m.name = m.raw || LOOKS[m.look];
    if (!quiet) this.pushLobby();
  }
  leave(m, gone = false) {
    if (!this.members.includes(m)) return;
    m.on = false;
    if (!this.game && gone) this.members = this.members.filter((x) => x !== m);
    this.pushLobby();
    if (this.game) { this.schedule(); this.push([]); }
  }
  kick(i) {
    const m = this.members[i];
    if (!m || i === 0 || this.game) return;
    m.send({ k: 'bye', why: 'kick' });
    this.members.splice(i, 1);
    this.pushLobby();
  }

  // ── 大廳 ──
  configure(o) {
    if (this.game || !o) return;
    if (MODES[o.mode]) this.set.mode = o.mode;
    if (PACES[o.pace]) this.set.pace = o.pace;
    if (Number.isInteger(o.size)) this.set.size = Math.max(MIN, Math.min(MAX, o.size));
    if (typeof o.together === 'boolean') this.set.together = o.together;
    this.pushLobby();
  }
  size() { return Math.max(this.set.size, this.members.length, MIN); }
  pushLobby() {
    const members = this.members.map((m) => ({ name: m.name, look: m.look, on: m.on, peer: m.peer, stars: this.stars[m.token] ?? 0 }));
    this.members.forEach((m, i) => m.on && m.send({ k: 'lobby', you: i, members, set: this.set, size: this.size(), code: this.code, playing: !!this.game }));
    if (!this.game && this.members.length) this.save?.(this.snapshot());
  }

  // ── 遊戲 ──
  start(seed = crypto.getRandomValues(new Uint32Array(1))[0]) {
    if (this.game) return;
    const rng = makeRng(seed ^ 0x5bd1e995);
    const free = LOOK_IDS.filter((l) => !this.members.some((m) => m.look === l)).sort(() => rng() - 0.5);
    const used = new Set(this.members.map((m) => m.name));
    const players = this.members.map((m) => ({ name: m.name, look: m.look }));
    while (players.length < this.size()) { const look = free.pop(); players.push({ name: used.has(LOOKS[look]) ? `${LOOKS[look]}二號` : LOOKS[look], look }); }
    this.seed = seed;
    this.game = new Game({ players, mode: this.set.mode, seed });
    this.busy = 0;
    this.pushLobby();
    this.flush();
  }
  again() {
    this.stop();
    this.game = null;
    this.members = this.members.filter((m) => m.on);
    this.pushLobby();
  }
  isBot(i) { return !this.members[i]?.on; }
  act(m, a) {
    const i = this.members.indexOf(m);
    if (!this.game || i < 0) return;
    const step = this.game.stepNo;
    if (!this.game.act(i, a)) return this.push([], m);
    if (this.game.stepNo === step && !this.game.events.length) { this.push([]); this.nudge(); } else this.flush();
    if (a.type === 'offer' && a.give) this.botAnswer(i, step);
  }
  emote(m, e) {
    const i = this.members.indexOf(m);
    const now = Date.now();
    if (!EMOTES.includes(e) || now - (m.emotedAt ?? 0) < 600) return;
    m.emotedAt = now;
    for (const x of this.members) if (x.on) x.send({ k: 'emote', seat: i, e });
  }
  /** 視訊接線的訊號由房主轉送 */
  relay(m, to, d) { const x = this.members.find((y) => y.peer === to); if (x?.on && x !== m) x.send({ k: 'sig', from: m.peer, d }); }

  push(events, only = null) {
    const left = this.deadline ? Math.max(0, this.deadline - Date.now()) : null;
    this.members.forEach((m, i) => {
      if (!m.on || (only && only !== m)) return;
      m.send({ k: 'game', view: this.game.view(i), events, left, peers: this.members.map((x) => (x.on ? x.peer : null)), off: this.members.map((x) => !x.on) });
    });
  }
  flush() {
    const g = this.game;
    const events = g.drain();
    const ms = events.reduce((n, e) => n + eventMs(e), 0) * this.speed;
    this.busy = Math.max(this.busy, Date.now()) + ms;
    if (g.winner && events.some((e) => e.t === 'end')) this.members.forEach((m, i) => { this.stars[m.token] = (this.stars[m.token] ?? 0) + (g.winner[0] === i ? 1 : 0); });
    this.schedule();
    this.push(events);
    this.save?.(this.snapshot());
  }

  stop() { for (const t of this.timers) clearTimeout(t); this.timers.clear(); this.deadline = 0; this.stepOf = -1; }
  later(ms, fn) {
    const t = setTimeout(() => { this.timers.delete(t); fn(); }, Math.max(0, ms));
    this.timers.add(t);
  }
  humans() { return this.game.waiting().filter((i) => !this.isBot(i)); }
  schedule() {
    const g = this.game;
    const keep = this.stepOf === g?.stepNo ? this.deadline : 0;
    this.stop();
    if (!g || g.winner) return;
    this.stepOf = g.stepNo;
    const no = g.stepNo, sp = this.speed;
    const wait = Math.max(0, this.busy - Date.now());
    const humans = this.humans();
    for (const i of g.waiting()) if (this.isBot(i)) {
      const hold = g.phase === 'act' && humans.some((h) => g.P[h].at === g.P[i].at); // 身邊有真人就等等，看要不要換貨
      if (hold) { this.later(wait + (1200 + Math.random() * 1500) * sp, () => this.botOffer(i, no)); if (this.solo || !keep) continue; }
      this.later(wait + (500 + Math.random() * 1800) * sp, () => this.botAct(i, no));
    }
    // 自己玩沒有倒數，可以慢慢想
    if (humans.length && !this.solo) {
      this.deadline = keep || Date.now() + wait + PACES[this.set.pace].sec * 1000;
      this.later(this.deadline - Date.now(), () => { for (const i of [...g.waiting()]) this.botAct(i, no); });
    }
    this.nudge();
  }
  /** 真人都決定好了，還在等人換貨的電腦就跟著決定 */
  nudge() {
    const g = this.game;
    if (!g || g.winner || this.humans().length) return;
    const no = g.stepNo;
    for (const i of g.waiting()) this.later(250 * this.speed, () => this.botAct(i, no));
  }
  botAct(i, no) {
    const g = this.game;
    if (!g || g.stepNo !== no || !g.waiting().includes(i)) return;
    if (!g.act(i, choose(g.view(i)))) g.act(i, g.phase === 'bid' ? { type: 'bid', n: 0 } : g.phase === 'plan' ? { type: 'go', to: g.P[i].at } : { type: 'do' });
    if (g.stepNo === no && !g.events.length) this.push([]); else this.flush();
  }
  /** 電腦商人會主動開口：拿自己多的，換自己缺的 */
  botOffer(i, no) {
    const g = this.game;
    if (!g || g.stepNo !== no || g.phase !== 'act' || g.P[i].choice || g.P[i].offer) return;
    const v = g.view(i), near = g.P.filter((q, j) => !this.isBot(j) && q.at === g.P[i].at);
    const pairs = [];
    for (const give of GOOD_IDS) for (const get of GOOD_IDS) if (give !== get && g.P[i].goods[give] && near.some((q) => q.goods[get]) && wouldSwap(v, { give: get, get: give })) pairs.push({ give, get });
    if (!pairs.length || Math.random() < 0.3) return;
    g.act(i, { type: 'offer', ...pairs[Math.floor(Math.random() * pairs.length)] });
    this.push([]);
  }
  /** 真人開口換貨，旁邊的電腦想一下 */
  botAnswer(i, no) {
    const g = this.game;
    for (let j = 0; j < g.P.length; j++) {
      if (!this.isBot(j) || g.P[j].at !== g.P[i].at || g.P[j].choice) continue;
      this.later((900 + Math.random() * 900) * this.speed, () => {
        const o = g.P[i].offer;
        if (this.game !== g || g.stepNo !== no || !o || !wouldSwap(g.view(j), o)) return;
        if (g.act(j, { type: 'accept', from: i, ...o })) this.flush();
      });
      this.later(2600 * this.speed, () => { if (this.game === g && g.stepNo === no && g.P[i].offer) { this.members[i]?.send({ k: 'shrug', seat: j }); } });
    }
  }

  // ── 房主重新整理後可以接著玩 ──
  snapshot() {
    return JSON.stringify({ code: this.code, set: this.set, stars: this.stars, seed: this.seed, at: Date.now(), game: this.game, members: this.members.map(({ token, name, raw, look }) => ({ token, name, raw, look })) });
  }
  static restore(json, save) {
    const d = JSON.parse(json);
    const r = new Room({ code: d.code, save });
    Object.assign(r, { set: d.set, stars: d.stars ?? {}, seed: d.seed });
    r.members = d.members.slice(0, d.game ? undefined : 1).map((m) => ({ ...m, on: false, peer: null, send() {} }));
    if (d.game) r.game = Object.assign(Object.create(Game.prototype), d.game, { events: [] });
    r.busy = Date.now() + 6000;
    return r;
  }
}
