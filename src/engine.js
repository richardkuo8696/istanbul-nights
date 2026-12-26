// 規則引擎：純邏輯，不碰畫面、網路和計時器。只在房主端執行。
import { ROLES, isRiver, NIGHT_ORDER, MODES, deckFor, placesFor, PLACES, TEAMS } from './roles.js';

export function makeRng(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const shuffle = (list, rng) => { const a = [...list]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

const TALKS = ['suspect', 'trust', 'role', 'seen', 'read', 'where'];

export class Game {
  constructor({ players, mode = 'classic', kill = 'blade', seed = 1, deck = null }) {
    const rng = makeRng(seed);
    this.seed = seed;
    this.mode = MODES[mode] ? mode : 'classic';
    this.kill = kill;
    this.n = players.length;
    const roles = shuffle(deck ?? deckFor(this.n), rng);
    this.P = players.map((p, i) => ({ name: p.name, look: p.look, role: roles[i], alive: true, open: false, crown: false, stars: 0, notes: [], last: null, uses: ROLES[roles[i]].uses ?? 0, hush: 0 }));
    this.deck = [...roles].sort((a, b) => Object.keys(ROLES).indexOf(a) - Object.keys(ROLES).indexOf(b));
    this.places = MODES[this.mode].places ? placesFor(this.n) : [];
    this.round = 0;
    this.stepNo = 0;
    this.log = [];
    this.logId = 0;
    this.events = [];
    this.winner = null;
    this.phase = 'deal';
    this.done = [];
    this.votes = {};
    this.point = {};
    this.night = null;
    this.draws = 0;
  }

  rng() { return makeRng(this.seed + 7919 * ++this.draws)(); }
  drain() { const e = this.events; this.events = []; return e; }
  emit(t, o = {}) { this.events.push({ t, ...o }); }
  living() { return this.P.flatMap((p, i) => (p.alive ? [i] : [])); }
  #go(phase) { this.phase = phase; this.stepNo++; this.done = []; }
  #say(o) { this.log.push({ id: ++this.logId, round: this.round, ...o }); if (this.log.length > 240) this.log.shift(); }

  /** 現在還在等誰 */
  waiting() {
    if (this.winner) return [];
    if (this.phase === 'deal') return this.P.map((_, i) => i).filter((i) => !this.done.includes(i));
    if (this.phase === 'shot') return [this.shooter];
    return this.living().filter((i) => !this.done.includes(i));
  }

  // ── 夜晚 ──
  #startNight() {
    this.round++;
    this.night = { place: {}, pick: {}, order: [] };
    this.votes = {};
    this.point = {};
    this.#go('night');
    this.emit('night', { n: this.round });
  }
  canKill() { return this.round > 1 || MODES[this.mode].firstBlood; }
  /** 今晚這個人要做什麼。沒有技能的人猜誰可疑，所以每個人點的次數都一樣。 */
  duty(i) {
    const p = this.P[i];
    const r = p.role;
    if (r === 'shade' || r === 'masker') return this.canKill() ? 'kill' : 'guess';
    if (r === 'spicer') return this.canKill() && !this.living().some((k) => k !== i && isRiver(this.P[k].role)) ? 'kill' : 'hush';
    if (r === 'ferry') return p.uses > 0 ? 'ferry' : 'guess';
    return ['reader', 'lamper', 'cat'].includes(r) ? r : 'guess';
  }
  prompt(i) {
    const p = this.P[i];
    if (this.winner) return null;
    if (this.phase === 'deal') return this.done.includes(i) ? null : { kind: 'ready' };
    if (this.phase === 'shot') return i === this.shooter ? { kind: 'shot', targets: this.living() } : null;
    if (!p.alive || this.done.includes(i)) return null;
    const others = this.living().filter((k) => k !== i);
    if (this.phase === 'vote') return { kind: 'vote', targets: others, skip: true };
    if (this.phase !== 'night') return null;
    if (this.places.length && !this.night.place[i]) return { kind: 'place', places: this.places };
    const duty = this.duty(i);
    let targets = others;
    if (duty === 'kill') targets = others.filter((k) => !isRiver(this.P[k].role));
    if (duty === 'hush') targets = others.filter((k) => !isRiver(this.P[k].role) && k !== p.last);
    if (duty === 'lamper') targets = this.living().filter((k) => k !== p.last);
    if (duty === 'ferry') targets = others.filter((k) => k !== p.last);
    return { kind: 'pick', duty, targets, skip: duty === 'ferry' || duty === 'hush' || !targets.length, uses: duty === 'ferry' ? p.uses : undefined };
  }

  #resolveNight() {
    const { pick, place } = this.night;
    const alive = this.living();
    const duty = Object.fromEntries(alive.map((i) => [i, this.duty(i)]));
    const visit = {};
    const away = new Set();
    const note = (i, o) => this.P[i].notes.push({ round: this.round, ...o });
    const by = (d) => alive.filter((i) => duty[i] === d && Number.isInteger(pick[i]));

    for (const i of by('ferry')) {
      const t = pick[i];
      away.add(t);
      visit[i] = t;
      this.P[i].uses--;
      this.P[i].last = t;
      note(i, { k: 'ferry', who: t });
      note(t, { k: 'ferried' });
    }
    const able = (i) => !away.has(i);
    // 暗河：最多人選的那位；一樣多時看誰先被選
    let dead = null;
    let killer = null;
    const hands = by('kill').filter(able);
    if (hands.length) {
      const count = {};
      for (const i of hands) count[pick[i]] = (count[pick[i]] ?? 0) + 1;
      const top = Math.max(...Object.values(count));
      hands.sort((a, b) => this.night.order.indexOf(a) - this.night.order.indexOf(b));
      killer = hands.find((i) => count[pick[i]] === top);
      dead = pick[killer];
      visit[killer] = dead;
      if (away.has(dead)) dead = null;
    }
    for (const i of by('hush').filter(able)) { const t = pick[i]; visit[i] = t; this.P[i].last = t; if (!away.has(t)) { this.P[t].hush = this.round; note(t, { k: 'hushed' }); note(i, { k: 'hush', who: t }); } }
    let saved = false;
    for (const i of alive.filter((k) => duty[k] === 'lamper')) {
      if (!Number.isInteger(pick[i]) || !able(i)) { this.P[i].last = null; continue; }
      visit[i] = pick[i];
      this.P[i].last = pick[i];
      note(i, { k: 'lamp', who: pick[i] });
      if (dead === pick[i]) { dead = null; saved = true; }
    }
    for (const i of by('reader')) { const t = pick[i]; note(i, able(i) ? { k: 'read', who: t, river: isRiver(this.P[t].role) && this.P[t].role !== 'masker' } : { k: 'blocked' }); }
    for (const i of by('cat')) { if (able(i)) visit[i] = pick[i]; }
    for (const i of by('cat')) note(i, able(i) ? { k: 'follow', who: pick[i], to: visit[pick[i]] ?? null } : { k: 'blocked' });
    for (const i of alive) if (away.has(i) && !['reader', 'cat', 'guess'].includes(duty[i])) note(i, { k: 'blocked' });
    for (const i of by('guess')) { const t = pick[i]; note(i, { k: 'guess', who: t }); if (isRiver(this.P[t].role) && !isRiver(this.P[i].role)) this.P[i].stars++; }
    if (this.places.length) {
      for (const i of alive) {
        const here = visit[i] === undefined && able(i);
        note(i, { k: 'place', at: place[i], out: !here, with: here ? alive.filter((k) => k !== i && place[k] === place[i] && visit[k] === undefined && able(k)) : [] });
      }
    }
    this.lastVisit = visit; // 只供測試與結局回顧
    this.emit('beats', { order: NIGHT_ORDER.filter((r) => this.deck.includes(r) || (r === 'shade' && this.deck.some(isRiver))) });
    this.emit('dawn', { n: this.round });
    if (dead !== null) this.#out(dead, 'kill', { at: place[dead] ?? null, style: this.kill });
    else if (saved) { this.emit('saved'); this.#say({ k: 'saved' }); } else { this.emit('calm'); this.#say({ k: 'calm' }); }
    this.#settle('day');
  }

  // ── 離開與勝負 ──
  #out(i, how, extra = {}) {
    const p = this.P[i];
    p.alive = false;
    p.open = true;
    p.how = how;
    p.gone = this.round;
    this.emit(how, { who: i, role: p.role, ...extra });
    this.#say({ k: how, who: i, role: p.role, at: extra.at ?? undefined });
    if (p.role === 'captain') this.pending = i;
  }
  #settle(next) {
    if (this.pending !== undefined && this.pending !== null) {
      this.shooter = this.pending;
      this.pending = null;
      this.after = next;
      if (this.living().length) return this.#go('shot');
    }
    if (this.#judge()) return;
    if (next === 'day') this.#go('day'); else this.#startNight();
  }
  #judge() {
    const alive = this.living();
    const river = alive.filter((i) => isRiver(this.P[i].role)).length;
    if (!river) return this.#end('light');
    if (river >= alive.length - river) return this.#end('river');
    return false;
  }
  #end(team) {
    this.winner = team;
    this.#go('end');
    for (const p of this.P) { p.won = ROLES[p.role].team === team; if (p.won) p.stars += 2; }
    this.emit('end', { team });
    return true;
  }

  // ── 動作 ──
  /** 收到玩家的動作；不合規則就回傳 false。 */
  act(i, a) {
    const p = this.P[i];
    if (!p || !a || typeof a !== 'object') return false;
    switch (a.type) {
      case 'say': return this.#talk(i, a);
      case 'point': return this.#point(i, a);
      case 'crown': return this.#crown(i);
      case 'ready': return this.#ready(i);
      case 'pick': return this.#pick(i, a);
      default: return false;
    }
  }
  #ready(i) {
    if (!['deal', 'day'].includes(this.phase) || !this.waiting().includes(i)) return false;
    this.done.push(i);
    if (!this.waiting().length) { if (this.phase === 'deal') this.#startNight(); else this.openVote(); }
    return true;
  }
  /** 討論時間到，或大家都準備好 */
  openVote() { if (this.phase !== 'day') return; this.votes = {}; this.#go('vote'); }

  #pick(i, a) {
    const q = this.prompt(i);
    if (!q || q.kind === 'ready') return false;
    if (q.kind === 'place') { if (!q.places.includes(a.place)) return false; this.night.place[i] = a.place; return true; }
    const t = a.target;
    if (t === null || t === undefined) { if (!q.skip) return false; } else if (!Number.isInteger(t) || !q.targets.includes(t)) return false;
    const target = t ?? null;
    if (q.kind === 'shot') return this.#shoot(target);
    this.done.push(i);
    if (q.kind === 'vote') {
      this.votes[i] = target;
      if (!this.waiting().length) this.#count();
    } else {
      this.night.pick[i] = target;
      this.night.order.push(i);
      if (!this.waiting().length) this.#resolveNight();
    }
    return true;
  }
  #shoot(t) {
    const by = this.shooter;
    this.shooter = null;
    this.stepNo++;
    this.#out(t, 'flare', { by });
    this.#settle(this.after);
    return true;
  }
  #count() {
    const sum = {};
    for (const [i, t] of Object.entries(this.votes)) if (t !== null) sum[t] = (sum[t] ?? 0) + (this.P[i].crown ? 2 : 1);
    const blank = Object.entries(this.votes).reduce((n, [i, t]) => n + (t === null ? (this.P[i].crown ? 2 : 1) : 0), 0);
    const top = Math.max(0, ...Object.values(sum));
    const lead = Object.keys(sum).filter((k) => sum[k] === top).map(Number);
    this.emit('tally', { votes: { ...this.votes }, sum });
    this.#say({ k: 'tally', votes: { ...this.votes } });
    if (lead.length !== 1 || top <= blank) { this.emit('stay'); this.#say({ k: 'stay' }); return this.#settle('night'); }
    this.#out(lead[0], 'boat');
    if (this.P[lead[0]].role === 'puppet') return this.#end('puppet');
    this.#settle('night');
  }
  hushed(i) { return this.P[i].hush === this.round && this.round > 0 && ['day', 'vote'].includes(this.phase); }
  #crown(i) {
    const p = this.P[i];
    if (this.phase !== 'day' || p.role !== 'teller' || p.crown || !p.alive) return false;
    p.crown = p.open = true;
    this.emit('crown', { who: i });
    this.#say({ k: 'crown', who: i });
    return true;
  }
  #point(i, a) {
    if (this.phase !== 'day' || !this.P[i].alive) return false;
    if (a.target !== null && !(Number.isInteger(a.target) && this.P[a.target]?.alive && a.target !== i)) return false;
    this.point[i] = a.target;
    return true;
  }
  /** 說話：白天公開；晚上只有暗河同伴聽得到；離開的人只跟離開的人聊。 */
  #talk(i, a) {
    const p = this.P[i];
    let to = null;
    if (!this.winner) {
      if (!p.alive) to = 'out';
      else if (this.phase === 'night') { if (!isRiver(p.role)) return false; to = 'river'; } else if (!['day', 'vote', 'deal', 'shot'].includes(this.phase) || this.hushed(i)) return false;
    }
    const o = { k: 'say', from: i, to };
    if (typeof a.text === 'string') { const text = [...a.text.replace(/[\u0000-\u001f]/g, ' ').trim()].slice(0, 80).join(''); if (!text) return false; o.text = text; }
    if (a.claim && TALKS.includes(a.claim.k)) {
      const c = { k: a.claim.k };
      if (Number.isInteger(a.claim.who) && this.P[a.claim.who]) c.who = a.claim.who;
      if (ROLES[a.claim.role]) c.role = a.claim.role;
      if (PLACES[a.claim.at]) c.at = a.claim.at;
      if (typeof a.claim.river === 'boolean') c.river = a.claim.river;
      if (Array.isArray(a.claim.with)) c.with = a.claim.with.filter((x) => Number.isInteger(x) && this.P[x]).slice(0, 12);
      o.claim = c;
    }
    if (!o.text && !o.claim) return false;
    this.#say(o);
    return true;
  }

  // ── 每個人看得到的部分 ──
  view(i) {
    const me = this.P[i];
    const river = me && isRiver(me.role);
    const all = !!this.winner || (me && !me.alive); // 離開的人看得到全部
    const hear = (l) => !l.to || this.winner || (l.to === 'out' ? !me.alive : river || !me.alive);
    const mates = river ? this.P.flatMap((p, k) => (k !== i && isRiver(p.role) ? [k] : [])) : [];
    const peek = this.phase === 'night' && river ? Object.fromEntries(mates.filter((k) => this.night.pick[k] !== undefined && this.duty(k) === 'kill').map((k) => [k, this.night.pick[k]])) : {};
    return {
      you: i, phase: this.phase, round: this.round, step: this.stepNo, mode: this.mode, deck: this.deck, places: this.places, winner: this.winner,
      me: { role: me.role, notes: me.notes, mates, hushed: this.hushed(i), crown: me.crown, uses: me.uses, place: this.night?.place[i] ?? null, pick: this.phase === 'night' ? this.night.pick[i] : undefined, voted: this.phase === 'vote' ? this.votes[i] : undefined },
      players: this.P.map((p, k) => ({
        name: p.name, look: p.look, alive: p.alive, how: p.how ?? null, crown: p.crown,
        role: p.open || all || k === i || mates.includes(k) ? p.role : null, open: p.open || !!this.winner,
        done: this.done.includes(k), hushed: this.hushed(k), point: this.point[k] ?? null, stars: this.winner ? p.stars : null, won: this.winner ? p.won : null,
      })),
      peek, prompt: this.prompt(i), waiting: this.waiting().length,
      log: this.log.filter(hear),
      talk: this.talkRights(i),
      endNotes: this.winner ? this.P.map((p) => p.notes) : null,
    };
  }
  /** 誰可以說話、聽得到誰。晚上活著的人互相聽不到。 */
  talkRights(i) {
    const open = !!this.winner || ['deal', 'day', 'vote', 'shot'].includes(this.phase);
    const can = (k) => (this.winner ? true : this.P[k].alive || (this.phase === 'shot' && k === this.shooter) ? open && !this.hushed(k) : true);
    const same = (k) => !!this.winner || this.P[k].alive || !this.P[i].alive || (this.phase === 'shot' && k === this.shooter);
    return { speak: can(i), text: can(i) || (this.phase === 'night' && isRiver(this.P[i].role)), hear: this.P.flatMap((_, k) => (k !== i && can(k) && same(k) ? [k] : [])) };
  }
}
export { TEAMS };
