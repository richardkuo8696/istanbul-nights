// 房主端：誰在房間、開局、電腦玩家、推進時間。不綁定網路，方便測試。
import { Game, makeRng } from './engine.js';
import { think } from './bots.js';
import { MIN, MAX, MODES, LOOK_IDS, LOOKS } from './data.js';

export const EMOTES = ['😂', '😱', '🤝', '👏', '🫖', '🐈'];
export const cleanName = (s) => (typeof s === 'string' ? [...s.replace(/[\u0000-\u001f<>]/g, '').trim()].slice(0, 8).join('') : '');

export class Room {
  constructor({ code = '', save = null, solo = false, speed = 1 } = {}) {
    Object.assign(this, { code, save, solo, speed });
    this.members = []; // {token,name,look,on,send,peer}
    this.set = { mode: 'classic', size: 4, together: false };
    this.game = null;
    this.clock = 0; this.paused = false;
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
    if (this.game) this.push([], m);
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
    if (this.game) this.push([]);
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
    this.think = [];
    this.pushLobby();
    this.run();
    this.push(this.game.drain());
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
    this.game.act(i, a); this.flush(true);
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
    this.sent = Date.now();
    this.members.forEach((m, i) => { if (m.on && (!only || only === m)) m.send({ k: 'game', view: this.game.view(i), events, peers: this.members.map((x) => (x.on ? x.peer : null)), off: this.members.map((x) => !x.on) }); });
  }
  /** 有事發生就馬上送；沒事也每 1.2 秒對一次位置 */
  flush(now = false) {
    const g = this.game, events = g.drain();
    if (g.winner && events.some((e) => e.t === 'end')) { const m = this.members[g.winner[0]]; if (m) this.stars[m.token] = (this.stars[m.token] ?? 0) + 1; this.halt(); }
    if (now || events.length || Date.now() - this.sent > 1200) this.push(events);
    if (this.save && (Date.now() - (this.kept ?? 0) > 1500 || g.winner)) { this.kept = Date.now(); this.save(this.snapshot()); }
  }

  // ── 時間 ──
  run() { this.halt(); this.last = Date.now(); this.clock = setInterval(() => this.tick(), 100); }
  halt() { clearInterval(this.clock); this.clock = 0; }
  stop() { this.halt(); }
  tick() {
    const g = this.game, now = Date.now(); let dt = Math.min(1.5, (now - this.last) / 1000) * this.speed; this.last = now;
    if (!g || g.winner || this.paused) return;
    let acted = false;
    while (dt > 0 && !g.winner) { const d = Math.min(0.1, dt); dt -= d; g.step(d); acted = this.bots(d) || acted; }
    this.flush(acted);
  }
  /** 電腦大約每秒想一次，不會比人快太多 */
  bots(dt) {
    const g = this.game; let acted = false;
    for (let i = 0; i < g.P.length; i++) {
      if (!this.isBot(i)) continue;
      this.think[i] = (this.think[i] ?? 0.4 + Math.random() * (g.phase === 'ready' ? 2 : 1)) - dt;
      if (this.think[i] > 0) continue;
      this.think[i] = 0.8 + Math.random() * 1.1;
      const a = think(g.view(i)); if (a) acted = g.act(i, a) || acted;
    }
    return acted;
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
    r.think = []; if (r.game) r.run();
    return r;
  }
}
