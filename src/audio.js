// 配樂、各地的環境聲、音效與旁白。
import { store } from './store.js';

const SONGS = { night: { len: 40, v: 0.5 }, plaza: { len: 32 * 60 / 54, v: 0.42 }, vote: { len: 32 * 60 / 92, v: 0.5 } };
let ctx, master, fx, music, air;
const N = (n) => 440 * 2 ** ((n - 69) / 12);
export const context = () => ctx ?? null;

function boot() {
  if (ctx) return;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  ctx = new AC();
  master = ctx.createGain(); master.gain.value = quiet() ? 0 : 0.85;
  master.connect(ctx.createDynamicsCompressor()).connect(ctx.destination);
  fx = ctx.createGain(); fx.gain.value = fxLevel(); fx.connect(master);
  air = ctx.createGain(); air.gain.value = airLevel(); air.connect(master);
}

// ── 避免回音 ──
// 同一台裝置開兩個視窗時，只有正在用的那個出聲；開麥克風時音樂停下、音效變小、旁白不念。
let other = false, micOn = false, onQuiet = () => {};
export const quiet = () => other || document.hidden;
const tabs = window.BroadcastChannel && new BroadcastChannel('istanbul-sound');
const claim = () => { tabs?.postMessage(1); if (other) { other = false; applySound(); onQuiet(); } };
if (tabs) tabs.onmessage = () => { other = true; window.speechSynthesis?.cancel(); applySound(); onQuiet(); };
addEventListener('focus', claim); addEventListener('pointerdown', claim, true);
if (document.hasFocus()) claim();
export function setupSound(o) { onQuiet = o.onQuiet; }
export function setMic(on) { if (micOn === on) return; micOn = on; if (on) window.speechSynthesis?.cancel(); applySound(); }
const fxLevel = () => (!store.sound ? 0 : micOn ? 0.35 : 1);
const airLevel = () => (!store.sound || micOn ? 0 : 1);
const songLevel = () => (store.music && !micOn ? SONGS[mood].v : 0);
export function applySound() {
  if (ctx) { const t = ctx.currentTime; master.gain.setTargetAtTime(quiet() ? 0 : 0.85, t, 0.05); fx.gain.setTargetAtTime(fxLevel(), t, 0.05); air.gain.setTargetAtTime(airLevel(), t, 0.2); music?.g.gain.setTargetAtTime(songLevel(), t, 0.1); }
  if (!store.voice) window.speechSynthesis?.cancel();
}
export function wake() { boot(); if (ctx?.state === 'suspended') ctx.resume(); if (!music) setSong(mood, true); if (!airTimer) airLoop(); }
document.addEventListener('visibilitychange', () => { if (!ctx) return; applySound(); if (micOn) return; if (document.hidden) ctx.suspend(); else ctx.resume(); });

// ── 配樂 ──
let mood = 'night';
const buffers = {};
const load = (n) => (buffers[n] ??= fetch(`${import.meta.env.BASE_URL}music/${n}.m4a`).then((r) => r.arrayBuffer()).then((b) => ctx.decodeAudioData(b)));
export async function setSong(m, force = false) {
  if (m === mood && !force) return;
  mood = m;
  if (!ctx) return;
  let b; try { b = await load(m); } catch { return; }
  if (mood !== m || music?.m === m) return;
  if (music) { const o = music; o.g.gain.setTargetAtTime(0, ctx.currentTime, 0.5); setTimeout(() => { o.s.stop(); o.g.disconnect(); }, 3000); }
  const s = ctx.createBufferSource(), g = ctx.createGain();
  s.buffer = b; s.loop = true; s.loopStart = 0.2; s.loopEnd = 0.2 + SONGS[m].len;
  g.gain.value = 0; g.gain.setTargetAtTime(songLevel(), ctx.currentTime + 0.1, 0.6);
  s.connect(g).connect(master); s.start(0, 0.2);
  music = { m, s, g };
}

// ── 小樂器 ──
function tone(f, { t = 0, d = 0.3, type = 'sine', v = 0.3, to = null, a = 0.005, out = fx } = {}) {
  if (!ctx) return;
  const s = ctx.currentTime + t, o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.setValueAtTime(f, s); if (to) o.frequency.exponentialRampToValueAtTime(to, s + d);
  g.gain.setValueAtTime(0, s); g.gain.linearRampToValueAtTime(v, s + a); g.gain.exponentialRampToValueAtTime(0.0008, s + d);
  o.connect(g).connect(out); o.start(s); o.stop(s + d + 0.05);
}
let hiss;
function noise({ t = 0, d = 0.2, v = 0.3, f = 1200, to = null, q = 1, type = 'bandpass', a = 0, out = fx } = {}) {
  if (!ctx) return;
  if (!hiss) { hiss = ctx.createBuffer(1, ctx.sampleRate * 3, ctx.sampleRate); const x = hiss.getChannelData(0); for (let i = 0; i < x.length; i++) x[i] = Math.random() * 2 - 1; }
  const s = ctx.currentTime + t, src = ctx.createBufferSource(), fl = ctx.createBiquadFilter(), g = ctx.createGain();
  src.buffer = hiss; src.loop = true; fl.type = type; fl.Q.value = q; fl.frequency.setValueAtTime(f, s); if (to) fl.frequency.exponentialRampToValueAtTime(to, s + d);
  g.gain.setValueAtTime(a ? 0.0001 : v, s); if (a) g.gain.linearRampToValueAtTime(v, s + a); g.gain.exponentialRampToValueAtTime(0.001, s + d);
  src.connect(fl).connect(g).connect(out); src.start(s, Math.random() * 2); src.stop(s + d + 0.05);
}
const bell = (n, t = 0, v = 0.2, d = 1.1, out = fx) => { tone(N(n), { t, d, v, out }); tone(N(n) * 2.01, { t, d: d * 0.6, v: v * 0.35, out }); tone(N(n) * 3.9, { t, d: d * 0.25, v: v * 0.15, out }); };
const pluck = (n, t = 0, v = 0.2, d = 0.7, out = fx) => { tone(N(n), { t, d, v, type: 'triangle', out }); tone(N(n) * 2, { t, d: d * 0.5, v: v * 0.4, type: 'sawtooth', out }); };
const drum = (t = 0, v = 0.7, f = 130) => { tone(f, { t, d: 0.3, v, to: f * 0.42 }); noise({ t, d: 0.05, v: v * 0.3, f: 900 }); };
// 希賈茲音階：D E♭ F♯ G A B♭ C
const HIJAZ = [62, 63, 66, 67, 69, 70, 72, 74, 75, 78, 79, 81];

export const sfx = {
  tap() { tone(620, { d: 0.08, v: 0.2, to: 900, type: 'triangle' }); },
  back() { tone(520, { d: 0.1, v: 0.18, to: 340, type: 'triangle' }); },
  pick() { pluck(74, 0, 0.18); pluck(78, 0.06, 0.16); },
  go() { drum(0, 0.6); drum(0.12, 0.35, 200); pluck(74, 0.02, 0.18); pluck(79, 0.14, 0.18); },
  steps() { for (let i = 0; i < 14; i++) { noise({ t: i * 0.185, d: 0.05, f: i % 2 ? 900 : 700, v: 0.16, q: 2 }); if (i % 2) noise({ t: i * 0.185 + 0.05, d: 0.09, f: 2400, v: 0.03, q: 6 }); } },
  board() { tone(196, { d: 0.9, v: 0.13, type: 'sawtooth', a: 0.06 }); tone(147, { d: 0.9, v: 0.13, type: 'sawtooth', a: 0.06 }); noise({ d: 2, f: 500, to: 900, v: 0.2, a: 0.3 }); },
  land() { noise({ d: 0.4, f: 700, to: 300, v: 0.25 }); drum(0.05, 0.35, 170); },
  day() { [0, 2, 3, 4, 7].forEach((k, i) => pluck(HIJAZ[k], i * 0.13, 0.22, 1.1)); drum(0, 0.6); drum(0.52, 0.5); },
  sunset() { [7, 6, 4, 3, 1, 0].forEach((k, i) => pluck(HIJAZ[k], i * 0.2, 0.2, 1.4)); drum(0, 0.5, 100); },
  coins() { [88, 91, 95, 91, 96].forEach((n, i) => bell(n, i * 0.055, 0.12, 0.25)); },
  take() { for (let i = 0; i < 3; i++) { noise({ t: i * 0.11, d: 0.08, f: 420, v: 0.45, type: 'lowpass' }); tone(170 + i * 30, { t: i * 0.11, d: 0.1, v: 0.25, to: 100 }); } },
  lamp() { noise({ d: 0.35, f: 900, to: 3600, v: 0.18 }); [0, 2, 4, 7, 9].forEach((k, i) => bell(HIJAZ[k] + 12, 0.12 + i * 0.085, 0.2, 1.4)); },
  other() { bell(HIJAZ[4] + 12, 0, 0.09, 0.9); bell(HIJAZ[7] + 12, 0.09, 0.08, 0.9); },
  tool() { for (let i = 0; i < 3; i++) { tone(1900, { t: i * 0.16, d: 0.16, v: 0.13, type: 'square', to: 1300 }); noise({ t: i * 0.16, d: 0.04, f: 3600, v: 0.3 }); } sfx.lamp(); },
  tip() { noise({ d: 0.12, f: 2600, to: 5000, v: 0.16 }); pluck(79, 0.06, 0.16); pluck(75, 0.16, 0.14); },
  swap() { pluck(67, 0, 0.2); pluck(74, 0.1, 0.2); pluck(70, 0.2, 0.18); pluck(78, 0.3, 0.2); },
  offer() { pluck(74, 0, 0.16); pluck(75, 0.12, 0.16); },
  meow() { tone(620, { d: 0.45, v: 0.18, to: 480, type: 'sawtooth', a: 0.08 }); tone(930, { d: 0.4, v: 0.09, to: 700, a: 0.08 }); },
  sad() { pluck(70, 0, 0.18); pluck(67, 0.16, 0.18); pluck(63, 0.32, 0.18, 1); },
  roll() { for (let i = 0; i < 22; i++) { drum(i * 0.075, 0.12 + i * 0.018, 210); } },
  bid() { noise({ d: 0.1, f: 1800, to: 4200, v: 0.22 }); drum(0, 0.35, 190); },
  gavel() { for (const t of [0, 0.24]) { noise({ t, d: 0.09, f: 700, v: 0.7, type: 'lowpass' }); tone(190, { t, d: 0.13, v: 0.55, to: 90, type: 'triangle' }); } },
  tick() { tone(1050, { d: 0.05, v: 0.12, type: 'square', to: 800 }); },
  turn() { pluck(74, 0, 0.14); pluck(79, 0.1, 0.14); },
  pop() { tone(420, { d: 0.12, v: 0.22, to: 880 }); },
  firework() { tone(500, { d: 0.35, v: 0.05, to: 1500 }); noise({ t: 0.35, d: 0.9, f: 1400, to: 300, v: 0.3, q: 0.6 }); for (let i = 0; i < 8; i++) noise({ t: 0.5 + Math.random() * 0.6, d: 0.03, f: 4200, v: 0.12 }); },
  win() { [0, 2, 4, 7, 4, 7, 9, 11].forEach((k, i) => { pluck(HIJAZ[k], i * 0.14, 0.26, 1.1); bell(HIJAZ[k] + 12, i * 0.14, 0.12, 1); }); for (let i = 0; i < 8; i++) drum(i * 0.28, i % 2 ? 0.35 : 0.65, i % 2 ? 210 : 120); },
};

// ── 各地的環境聲 ──
let place = null, airTimer = 0, sea;
export function setAir(p) { place = p; }
const chirp = (f, v) => { for (let i = 0; i < 3 + Math.random() * 3; i++) tone(f * (0.9 + Math.random() * 0.3), { t: i * 0.09, d: 0.07, v, to: f * 1.35, out: air }); };
const gull = () => { for (let i = 0; i < 3; i++) tone(1250, { t: i * 0.24, d: 0.2, v: 0.028, to: 820, type: 'sawtooth', a: 0.04, out: air }); };
const AIR = {
  sea: () => Math.random() < 0.3 && gull(), port: () => (Math.random() < 0.5 ? gull() : tone(120, { d: 0.35, v: 0.05, to: 95, type: 'sawtooth', out: air })),
  bazaar: () => { for (let i = 0; i < 5; i++) noise({ t: Math.random() * 1.6, d: 0.24, f: 320 + Math.random() * 500, v: 0.05, q: 6, a: 0.05, out: air }); if (Math.random() < 0.3) bell(90, 0, 0.02, 0.4, air); },
  lamps: () => bell(HIJAZ[Math.floor(Math.random() * 12)] + 24, Math.random(), 0.025, 1.4, air),
  palace: () => Math.random() < 0.4 && chirp(2600, 0.02), cafe: () => { bell(96 + Math.random() * 6, Math.random(), 0.025, 0.25, air); noise({ t: Math.random(), d: 0.3, f: 420, v: 0.04, q: 6, a: 0.06, out: air }); },
  tiles: () => { for (let i = 0; i < 9; i++) noise({ t: Math.random() * 1.7, d: 0.03, f: 1500 + Math.random() * 2000, v: 0.08, out: air }); },
  rose: () => chirp(2900 + Math.random() * 900, 0.028), caravan: () => { bell(76, 0, 0.03, 0.5, air); bell(76, 0.35, 0.025, 0.5, air); if (Math.random() < 0.15) tone(150, { d: 0.8, v: 0.05, to: 110, type: 'sawtooth', a: 0.2, out: air }); },
};
function airLoop() {
  airTimer = setTimeout(airLoop, 1900 + Math.random() * 1500);
  if (!ctx || ctx.state !== 'running' || quiet() || !airLevel()) return;
  const wet = place === 'sea' || place === 'port' || place === 'plaza';
  if (!sea) { noise({ d: 0.01, v: 0.001 }); const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), l = ctx.createOscillator(), lg = ctx.createGain(); sea = ctx.createGain(); sea.gain.value = 0; s.buffer = hiss; s.loop = true; f.type = 'lowpass'; f.frequency.value = 480; l.frequency.value = 0.13; lg.gain.value = 220; l.connect(lg).connect(f.frequency); s.connect(f).connect(sea).connect(air); s.start(); l.start(); }
  sea.gain.setTargetAtTime(wet ? 0.05 : place ? 0.015 : 0.03, ctx.currentTime, 0.8);
  AIR[place]?.();
}

// ── 旁白 ──
let voice = null;
function findVoice() { const zh = (window.speechSynthesis?.getVoices() || []).filter((v) => /^(zh|cmn)/i.test(v.lang)), tw = zh.filter((v) => /TW|Hant/i.test(v.lang)), nice = (l) => l.find((v) => /natural|online|premium|enhanced|google|mei-?jia|美佳/i.test(v.name)) || l[0]; voice = nice(tw) || nice(zh) || null; }
if (window.speechSynthesis) { findVoice(); speechSynthesis.onvoiceschanged = findVoice; }
export function say(text) {
  if (!window.speechSynthesis || !store.voice || !text || quiet() || micOn) return;
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text); u.lang = 'zh-TW'; if (voice) u.voice = voice; u.rate = 1; u.pitch = 1.05;
  const low = (k) => music?.g.gain.setTargetAtTime(songLevel() * k, ctx.currentTime, 0.2);
  u.onstart = () => low(0.35); u.onend = u.onerror = () => low(1);
  speechSynthesis.speak(u);
}
