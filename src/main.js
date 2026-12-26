// 畫面與流程：首頁、大廳、遊戲、視訊。規則都在 engine.js，這裡只負責看見和按下。
import './style.css';
import qrcode from 'qrcode-generator';
import { World } from './scene/world.js';
import { pics, takeSnaps } from './scene/snaps.js';
import { h, icon, btn, rnd } from './dom.js';
import { svg } from './icons.js';
import { store } from './store.js';
import * as snd from './audio.js';
import { sfx, say } from './audio.js';
import { LocalSession, HostSession, GuestSession, newCode, validCode, savedRoom, claimTab } from './net.js';
import { Calls } from './rtc.js';
import { EMOTES, PACES } from './room.js';
import { lacking, total } from './engine.js';
import { GOODS, GOOD_IDS, PLACES, PLACE_IDS, TOOLS, TOOL_IDS, TIPS, SKIES, LOTS, MODES, MODE_IDS, BEATS, LOOKS, LOOK_IDS, COLORS, MAX, STOCK_MAX } from './data.js';

const $ = (s) => document.querySelector(s);
const ui = $('#ui');
const world = new World($('#view'));
const S = { screen: 'home', ses: null, lobby: null, view: null, shown: null, queue: [], busy: false, sel: null, draft: null, bid: 0, calls: null, peerId: null, streams: new Map(), peers: [], off: [], left: null, status: '', bids: null };
window.__ist = { S, world }; // 開發與測試用
let rush = false;
const wait = (ms) => (rush ? Promise.resolve() : new Promise((r) => setTimeout(r, ms)));
const img = (id, cls = '', alt = '') => h('img', { src: pics[id], alt, class: cls, draggable: 'false' });
const clamp = (n, a, b) => Math.max(a, Math.min(b, n));
const landscape = () => innerWidth > innerHeight * 1.02;

// ── 固定的幾層 ──
let pins = [], tags = [];
const L = {};
const touch = matchMedia('(pointer: coarse)').matches, small = () => Math.min(innerWidth, innerHeight) < 600;
/** 手機輕輕震一下 */
const buzz = (p) => { if (store.buzz && touch) navigator.vibrate?.(p); };
// 玩的時候螢幕不要自己關掉
let lock = null;
async function stayAwake() { const want = S.screen !== 'home' && !document.hidden; if (want && !lock) { try { lock = await navigator.wakeLock?.request('screen') ?? null; lock?.addEventListener('release', () => { lock = null; }); } catch { lock = null; } } else if (!want && lock) { lock.release(); lock = null; } }
document.addEventListener('visibilitychange', stayAwake);
const fullscreen = () => { document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen({ navigationUI: 'hide' }).catch(() => {}); };
for (const k of ['pins', 'tags', 'top', 'sheet', 'toasts', 'title', 'fade', 'modal']) { L[k] = h(`div.${k}`); ui.append(L[k]); }
L.toasts.setAttribute('role', 'status');
let modalKey = null;
function openModal(key, ...kids) { modalKey = key; L.modal.replaceChildren(h('div.back', { onclick: closeModal }), h('div.card', { role: 'dialog', 'aria-modal': 'true' }, rnd('x', '關閉', closeModal, 'close'), ...kids)); L.modal.classList.add('on'); }
function closeModal() { if (!modalKey) return; modalKey = null; L.modal.classList.remove('on'); sfx.back(); }
addEventListener('keydown', (e) => { if (e.key === 'Escape') closeModal(); });

function toast(kids, { color = null, ms = 3000 } = {}) { const t = h('div.toast', kids); if (color) t.style.setProperty('--c', color); L.toasts.append(t); while (L.toasts.children.length > 4) L.toasts.firstChild.remove(); setTimeout(() => { t.classList.add('out'); setTimeout(() => t.remove(), 300); }, ms); }
let titleNo = 0;
function title(big, small = '', { ms = 2200, cls = '', extra = null } = {}) { const n = ++titleNo; L.title.className = `title on ${cls}`; L.title.replaceChildren(h('div.tt', h('b', big), small && h('p', small), extra)); setTimeout(() => { if (n === titleNo) L.title.classList.remove('on'); }, ms); }
async function fade(fn) { L.fade.classList.add('on'); await wait(320); await fn(); await wait(80); L.fade.classList.remove('on'); }

// ══ 首頁 ══
function home() {
  S.screen = 'home'; document.body.dataset.screen = 'home';
  world.setPeople([]); world.showPlaza(true); world.setMood('dusk'); snd.setSong('night'); snd.setAir('sea');
  const code = new URLSearchParams(location.search).get('room');
  const name = h('input', { id: 'name', maxlength: 8, placeholder: '你的名字', value: store.name, autocomplete: 'nickname', 'aria-label': '你的名字', oninput: (e) => { store.name = e.target.value.trim(); } });
  const codeIn = h('input', { id: 'code', inputmode: 'numeric', maxlength: 6, placeholder: '六位數房號', 'aria-label': '六位數房號', oninput: (e) => { if (validCode(e.target.value.trim())) join(e.target.value.trim()); } });
  const joinBtn = btn('door', '加入', () => { joinBtn.replaceWith(codeIn); codeIn.focus(); });
  L.pins.replaceChildren(); L.tags.replaceChildren(); tags = []; L.top.replaceChildren(h('div.r', touch && document.fullscreenEnabled && rnd('full', '全螢幕', fullscreen), rnd('help', '怎麼玩', help), rnd('gear', '設定', settings))); stayAwake();
  const invited = validCode(code ?? '');
  setSheet('home', h('div.logo', h('small', '伊斯坦堡'), h('h1', '千燈市集')), name,
    invited ? btn('door', '加入朋友', () => join(code), 'main') : h('div.pair', btn('users', '開房間', create, 'main'), joinBtn),
    btn('play', '自己玩', solo));
  if (!store.seen) { store.seen = true; }
}
function setSheet(cls, ...kids) { const top = L.sheet.dataset.k === cls ? L.sheet.scrollTop : 0; L.sheet.dataset.k = cls; L.sheet.className = `sheet ${cls}`; L.sheet.replaceChildren(...kids.flat(3).filter(Boolean)); L.sheet.scrollTop = top; frameInset(); }
function frameInset() {
  requestAnimationFrame(() => {
    const land = landscape(), r = L.sheet.getBoundingClientRect(), up = S.screen === 'home' ? 0 : L.top.getBoundingClientRect().height;
    if (S.screen === 'home') { world.inset.top = 0; world.inset.bottom = 0; world.inset.right = land ? r.width * 0.6 : 0; return; }
    world.inset.right = land && !L.sheet.classList.contains('gone') ? r.width + 12 : 0;
    world.inset.bottom = land || L.sheet.classList.contains('gone') ? 0 : r.height;
    world.inset.top = land ? 56 : up;
  });
}
let wasSmall = small();
addEventListener('resize', () => { for (const p of pins) p.w = 0; if (wasSmall !== small()) { wasSmall = small(); if (S.shown) paintPins(S.shown); } frameInset(); });

const profile = () => ({ name: store.name, look: store.look });
function begin(make) {
  snd.wake(); sfx.go();
  S.queue = []; S.view = S.shown = S.lobby = null; S.status = ''; litBy = [];
  world.clearLamps();
  S.ses?.close();
  S.ses = make({ profile: profile(), onMsg, onStatus, onPeer });
}
function solo() { begin(({ profile: p }) => new LocalSession(onMsg, p)); }
function create() { begin((o) => new HostSession({ ...o, code: newCode() })); }
function join(code) { if (!validCode(code)) { toast('房號是六位數字'); $('#code')?.focus(); return; } sessionStorage.setItem('ist-join', code); begin((o) => new GuestSession({ ...o, code })); }
/** 網址帶著房號，重新整理或分享都能回到同一間；本機測試用的 peer 參數也留著 */
function address(code) { const q = new URLSearchParams(location.search); if (code) q.set('room', code); else q.delete('room'); history.replaceState(null, '', location.pathname + (q.size ? `?${q}` : '')); }
function leave() {
  sessionStorage.removeItem('ist-join'); hangUp(); S.ses?.close(); S.ses = null; S.queue = []; S.lobby = S.view = S.shown = null; world.gen++; world.dropLot(); world.weather = null;
  address(); closeModal(); fade(home);
}
const WHY = { started: '這個房間已經開始玩了', full: '這個房間滿了', kick: '房主請你離開房間', closed: '房主關閉了房間', noroom: '找不到這個房間，看看房號對不對', failed: '連線失敗，請檢查網路再試一次' };
function onStatus(s) {
  S.status = s;
  if (WHY[s]) { const t = WHY[s]; leave(); setTimeout(() => toast(t, { ms: 5000 }), 500); return; }
  if (s === 'connecting' && !S.lobby && !S.view) setSheet('note', h('div.spin'), h('b', '連線中…'), btn('x', '取消', leave, 'ghost'));
  document.body.classList.toggle('lost', s === 'reconnecting');
}

// ══ 視訊與語音 ══
function onPeer(peer) {
  if (S.peerId === peer.id && S.calls) return;
  const had = S.calls ? { mic: !!S.calls.mic, cam: !!S.calls.cam } : {};
  S.calls?.close(); S.peerId = peer.id;
  S.calls = new Calls({ me: peer.id, signal: (to, d) => S.ses?.signal(to, d), onStream, onLost: callsChanged, audio: snd.context });
  S.calls.roster(S.peers.filter(Boolean));
  if (had.mic) S.calls.toggle('audio').then(callsChanged, () => {}); if (had.cam) S.calls.toggle('video').then(callsChanged, () => {});
}
const ears = new Map(); // 每位朋友一個播放聲音的元件
function onStream(id, stream) {
  let a = ears.get(id);
  if (!stream) { S.streams.delete(id); if (a) { a.srcObject = null; a.remove(); ears.delete(id); } } else {
    S.streams.set(id, stream);
    if (!a) { a = h('audio', { autoplay: true }); a.dataset.peer = id; ears.set(id, a); document.body.append(a); }
    if (a.srcObject !== stream) a.srcObject = stream;
    a.muted = snd.quiet(); a.play().catch(() => {});
  }
  bindVideos();
}
function hangUp() { S.calls?.close(); S.calls = null; S.peerId = null; S.peers = []; for (const a of ears.values()) a.remove(); ears.clear(); S.streams.clear(); snd.setMic(false); }
function callsChanged() { snd.setMic(!!S.calls?.mic); renderTop(); bindVideos(); }
const asking = new Set(); let askLine = Promise.resolve();
async function toggle(kind) {
  if (!S.calls || asking.has(kind)) return;
  snd.wake(); asking.add(kind);
  // 麥克風和鏡頭連著按時，一個問完權限再問下一個
  const job = askLine.then(() => S.calls?.toggle(kind)); askLine = job.catch(() => {}); job.finally(() => asking.delete(kind)).catch(() => {});
  try { await job; sfx.pop(); } catch (e) { toast(e.name === 'NotAllowedError' ? `瀏覽器沒有允許使用${kind === 'audio' ? '麥克風' : '鏡頭'}，請到網址列旁的設定打開` : `找不到可以用的${kind === 'audio' ? '麥克風' : '鏡頭'}`, { ms: 5000 }); }
  callsChanged();
}
snd.setupSound({ onQuiet: () => { for (const a of ears.values()) a.muted = snd.quiet(); } });
/** 有畫面就把頭像換成視訊 */
function bindVideos() {
  for (const v of document.querySelectorAll('video[data-seat]')) {
    const seat = +v.dataset.seat, mine = seat === mySeat(), s = mine ? (S.calls?.cam ? S.calls.local : null) : S.streams.get(S.peers[seat]), on = !!s?.getVideoTracks().some((t) => t.readyState === 'live' && (mine || !t.muted));
    if (on && v.srcObject !== s) { v.srcObject = s; v.play().catch(() => {}); }
    if (!on && v.srcObject) v.srcObject = null;
    v.parentElement.classList.toggle('live', on); v.classList.toggle('mine', mine);
  }
}
const mySeat = () => S.shown?.you ?? S.view?.you ?? S.lobby?.you ?? 0;
setInterval(() => {
  if (!S.calls) return;
  const say = (i, on) => { document.querySelectorAll(`[data-face="${i}"]`).forEach((e) => e.classList.toggle('talk', on)); const f = (world.stage === 'plaza' ? world.person(i) : world.walkers[i])?.folk; if (on && f && !f.act) f.play('talk'); };
  S.peers.forEach((id, i) => { if (!id) return; if (i === mySeat()) say(i, !!S.calls.mic?.enabled && S.calls.myLevel > 0.03); else say(i, S.calls.level(id) > 0.02); });
}, 160);

// ══ 收到房主的消息 ══
function onMsg(m) {
  if (m.k === 'lobby') {
    S.lobby = m; setPeers(m.members.map((x) => (x.on ? x.peer : null)), m.set.together);
    if (!m.playing) { S.view = S.shown = null; S.queue = []; if (S.screen !== 'lobby') fade(showLobby); else renderLobby(); }
  } else if (m.k === 'game') {
    setPeers(m.peers, S.lobby?.set.together); S.off = m.off;
    S.deadline = m.left === null ? null : Date.now() + m.left;
    S.queue.push(m); pump();
  } else if (m.k === 'sig') S.calls?.signalIn(m.from, m.d);
  else if (m.k === 'emote') emote(m.seat, m.e);
  else if (m.k === 'shrug') { const v = S.shown; if (v?.players[v.you].offer) toast([face(m.seat), h('span', `${v.players[m.seat].name}搖搖頭，不想換`)]); }
  else if (m.k === 'bye') onStatus(m.why);
}
function setPeers(list, together) { S.peers = list; S.together = together; if (together && (S.calls?.mic || S.calls?.cam)) { if (S.calls.mic) toggle('audio'); if (S.calls.cam) toggle('video'); } S.calls?.roster(together ? [] : list.filter(Boolean)); }
const look = (i) => S.shown?.players[i]?.look ?? S.view?.players[i]?.look ?? S.lobby?.members[i]?.look;
const nameOf = (i) => (i === mySeat() ? '你' : S.view?.players[i]?.name ?? S.lobby?.members[i]?.name ?? '');
function face(i, video = false, cls = '') { const el = h('span', { 'data-face': i }, look(i) && img(look(i)), video && h('video', { 'data-seat': i, playsinline: true, muted: true, autoplay: true })); el.className = `face ${cls}`; if (video) el.lastChild.muted = true; el.style.setProperty('--c', COLORS[i]); return el; }
function emote(i, e) { sfx.pop(); const box = L.top.querySelector(`[data-face="${i}"]`), r = box?.getBoundingClientRect(); const b = h('div.emo', e); if (r) { b.style.left = `${r.left + r.width / 2}px`; b.style.top = `${r.bottom}px`; } ui.append(b); setTimeout(() => b.remove(), 2200); world.act(i, 'hop'); }

// ══ 大廳 ══
function showLobby() { S.screen = 'lobby'; document.body.dataset.screen = 'lobby'; stayAwake(); world.gen++; world.dropLot(); world.clearLamps(); litBy = []; world.weather = null; world.showPlaza(); world.setMood('dusk', true); snd.setSong('plaza'); snd.setAir('plaza'); if (S.ses?.code) address(S.ses.code); closeModal(); renderLobby(); }
const link = () => `${location.origin}${location.pathname}?room=${S.ses?.code ?? S.lobby?.code}`;
async function invite() { const url = link(); try { if (navigator.share && world.mobile) return await navigator.share({ title: '千燈市集', text: '來伊斯坦堡一起做生意', url }); await navigator.clipboard.writeText(url); toast('連結複製好了，傳給朋友就能加入'); } catch { showQr(); } }
function showQr() { const q = qrcode(0, 'M'); q.addData(link()); q.make(); const box = h('div.qr'); box.innerHTML = q.createSvgTag({ cellSize: 5, margin: 2, scalable: true }); openModal('qr', box, h('p.code', S.lobby?.code), btn('link', '傳給朋友', invite, 'main')); }
/** 換造型 */
function wardrobe() {
  sfx.tap(); const m = S.lobby, mine = m.members[m.you].look, taken = m.members.map((x) => x.look);
  openModal('look', h('div.looks', LOOK_IDS.map((l) => h('button', { 'aria-label': LOOKS[l], 'aria-pressed': mine === l, disabled: taken.includes(l) && mine !== l, onclick: () => { store.look = l; S.ses.profile(profile()); closeModal(); sfx.pop(); } }, img(l)))));
}
/** 少用的選項收在這裡 */
function more() {
  const m = S.lobby, host = m.you === 0; modalKey ?? sfx.tap();
  openModal('more', h('h2', '房間'),
    h('div.row', icon('clock'), h('span', '思考時間'), h('div.seg', Object.entries(PACES).map(([k, p]) => h('button', { 'aria-pressed': m.set.pace === k, disabled: !host, onclick: () => { sfx.tap(); S.ses.configure({ pace: k }); } }, p.name)))),
    h('label.row', icon('micoff'), h('span', '大家坐在一起，不用通話'), h('input', { type: 'checkbox', role: 'switch', checked: m.set.together, disabled: !host, onchange: (e) => { sfx.tap(); S.ses.configure({ together: e.target.checked }); } })));
}
function renderLobby() {
  const m = S.lobby; if (!m || S.screen !== 'lobby') return;
  const host = m.you === 0, solo = !m.code;
  world.setPeople(m.members.map((x, i) => ({ key: `${x.look}${i}`, look: x.look, lamps: Math.min(12, x.stars) })));
  renderTop(); makeTags(m.members.map((x, i) => i));
  const set = (o) => { sfx.tap(); S.ses.configure(o); }, count = m.size;
  if (modalKey === 'more') more();
  setSheet('lobby',
    !solo && h('div.room', h('b', m.code), btn('users', '邀請', showQr, 'small main')),
    h('div.modes', MODE_IDS.map((k) => h('button.mode', { 'aria-pressed': m.set.mode === k, disabled: !host, onclick: () => set({ mode: k }) }, h('b', MODES[k].name), h('span.lp', icon('lamp'), MODES[k].goal)))),
    h('div.opts', h('button.myface', { 'aria-label': '換造型', onclick: wardrobe }, img(m.members[m.you].look)),
      h('div.stepper', h('button', { 'aria-label': '減少人數', disabled: !host || count <= Math.max(2, m.members.length), onclick: () => set({ size: count - 1 }) }, icon('minus')), h('b', icon('users'), count), h('button', { 'aria-label': '增加人數', disabled: !host || count >= MAX, onclick: () => set({ size: count + 1 }) }, icon('plus'))),
      !solo && rnd('tune', '更多', more)),
    h('div.stick', host ? btn('play', '開始', () => { sfx.go(); S.ses.start(); }, 'main wide') : h('div.waiting', h('div.spin'), '等房主開始')));
}

// ══ 上方：日子、玩家、按鈕 ══
let topKey = '';
function renderTop(force = false) {
  const v = S.shown, m = S.lobby, calls = S.calls && !S.together, inGame = S.screen === 'game' && v;
  const list = inGame ? v.players : m?.members ?? [];
  const key = JSON.stringify([S.screen, list.map((p) => [p.look, p.name]), !!calls, v?.goal]);
  if (key !== topKey || force) {
    topKey = key;
    const row = h('div.people', list.map((p, i) => h('button.p', { 'aria-label': p.name, onclick: () => person(i) }, face(i, true), h('span.s'))));
    L.top.replaceChildren(h('div.day'), row, h('div.r', calls && rnd('micoff', '麥克風', () => toggle('audio'), 'mic'), calls && rnd('camoff', '鏡頭', () => toggle('video'), 'cam'), S.screen === 'game' && m?.code && rnd('smile', '表情', emotes, 'em'), rnd('gear', '設定', settings)));
    for (const [k, on] of [['mic', S.calls?.mic], ['cam', S.calls?.cam]]) paintCall(k, on);
    bindVideos(); frameInset();
  }
  for (const [k, on] of [['mic', S.calls?.mic], ['cam', S.calls?.cam]]) paintCall(k, on);
  const day = L.top.querySelector('.day');
  if (inGame) {
    const beat = v.phase === 'bid' || v.phase === 'end' ? 3 : v.beat;
    day.replaceChildren(...[h('span.beats', ['dawn', 'noon', 'dusk', 'night'].map((k, i) => { const e = icon(k); e.classList.toggle('on', i === beat); e.classList.toggle('past', i < beat); return e; })), v.sky !== 'clear' && h('button.sky', { onclick: () => toast([icon(v.sky), h('span', SKIES[v.sky].line)]) }, icon(v.sky))].filter(Boolean));
    list.forEach((p, i) => { const el = L.top.querySelectorAll('.p')[i]; el.querySelector('.s').replaceChildren(icon('lamp'), h('b', p.lamps)); el.classList.toggle('done', p.done && ['plan', 'act', 'bid'].includes(v.phase) && !S.busy); el.classList.toggle('off', !!S.off[i] && i < (S.lobby?.members.length ?? 0)); el.style.setProperty('--full', `${Math.min(1, p.lamps / v.goal) * 100}%`); });
  } else day.replaceChildren();
}
function paintCall(k, on) { const b = L.top.querySelector(`.${k}`); if (!b) return; b.classList.toggle('on', !!on); b.firstChild.innerHTML = svg(on ? k : `${k}off`); b.setAttribute('aria-pressed', !!on); }
function emotes() { openModal('emo', h('div.emos', EMOTES.map((e) => h('button', { onclick: () => { S.ses.emote(e); modalKey = null; L.modal.classList.remove('on'); } }, e)))); }
function person(i) {
  sfx.tap();
  const v = S.shown, p = v?.players[i], m = S.lobby?.members[i];
  if (!p && !m) return;
  const host = S.lobby?.you === 0 && !v && i > 0;
  openModal('person', h('div.who', face(i, true, 'xl'), h('h2', p?.name ?? m.name)),
    p && h('div.nums', h('span', icon('lamp'), h('b', `${p.lamps} / ${v.goal}`)), h('span', icon('coin'), h('b', p.coins)), h('span', icon('map'), h('b', PLACES[p.at].name))),
    p && h('div.goods', total(p.goods) ? GOOD_IDS.flatMap((g) => Array(p.goods[g]).fill(0).map(() => img(g, '', GOODS[g].name))) : h('p.dim', '推車是空的')),
    p?.tools.length ? h('div.tools', p.tools.map((t) => h('div.tool', img(t), h('b', TOOLS[t].name)))) : null,
    host && btn('exit', '請他離開', () => { S.ses.kick(i); closeModal(); }, 'ghost'));
  bindVideos();
}

// ══ 遊戲：演出一段一段播 ══
let litBy = [];
async function pump() {
  if (S.busy) return;
  S.busy = true;
  while (S.queue.length) {
    const m = S.queue.shift(); rush = S.queue.length > 1 || document.hidden;
    S.view = m.view;
    const fresh = !S.shown || S.screen !== 'game';
    try {
      if (fresh) { await enterGame(m); if (m.events.some((e) => e.t === 'day')) for (const e of m.events) await play(e, m.view); }
      else for (const e of m.events) await play(e, m.view);
    } catch (e) { console.error(e); }
    if (!S.ses) break;
    const step = S.shown?.step !== m.view.step || fresh;
    S.shown = m.view;
    settle(m.view, step);
  }
  S.busy = false; renderTop(); if (S.screen === 'game') renderSheet();
}
async function enterGame(m) {
  S.screen = 'game'; document.body.dataset.screen = 'game'; closeModal(); stayAwake();
  await fade(() => { const v = m.view; world.gen++; world.dropLot(); S.shown = v; world.setTown(v); world.showMap(true); mood(v, true); hideSheet(); renderTop(true); makePins(); syncLamps(v); });
}
function hideSheet() { L.sheet.classList.add('gone'); frameInset(); }
function mood(v, snap = false) { const night = v.phase === 'bid' || v.phase === 'end'; world.weather = v.sky; world.setMood(night ? 'night' : v.beat === 2 ? 'dusk' : v.sky === 'fog' ? 'fog' : v.sky === 'rain' ? 'rain' : v.beat === 0 ? 'dawn' : 'day', snap); }
function syncLamps(v) { v.players.forEach((p, i) => { litBy[i] ??= 0; while (litBy[i] < p.lamps) { world.lightLamp(i, PLACE_IDS[(litBy[i] * 3 + i) % 8], true); litBy[i]++; } }); }
function plazaPeople(v, lamps = v.players.map((p) => p.lamps)) { world.setPeople(v.players.map((p, i) => ({ key: `g${i}${p.look}`, look: p.look, lamps: lamps[i] }))); }
/** 演出結束後，把場景擺到這個階段該有的樣子 */
function settle(v, step) {
  syncLamps(v); mood(v);
  if (step) { if (modalKey === 'swap') closeModal(); S.sel = null; S.draft = null; S.bid = 0; S.bids = null; S.swap = null; S.sent = false; }
  if (v.phase === 'plan') { world.setTown(v); if (world.view !== 'map') world.showMap(); makeTags([]); snd.setSong('plaza'); snd.setAir('sea'); } else if (v.phase === 'act') { world.setTown(v); world.showPlace(v.players[v.you].at); makeTags(v.players.map((_, i) => i).filter((i) => v.players[i].at === v.players[v.you].at), true); snd.setAir(v.players[v.you].at); } else {
    if (world.stage !== 'plaza') world.showPlaza(); plazaPeople(v); makeTags(v.players.map((_, i) => i)); snd.setAir('plaza');
    if (v.phase === 'bid') { if (!world.lotG) world.raiseLot(v.lot); snd.setSong('vote'); }
  }
  if (step && v.waiting.includes(v.you)) { sfx.turn(); buzz(18); }
}
const P = {
  async day(e, v) {
    if (world.stage !== 'town') await fade(() => { world.dropLot(); world.setTown(v); world.showMap(true); mood(v, true); makeTags([]); }); else { world.setTown(v); world.showMap(); mood(v); }
    hideSheet(); snd.setSong('plaza'); snd.setAir('sea'); S.shown = v; renderTop();
    if (e.sky === 'fleet') world.fireworks(3, wait, sfx.firework); if (e.sky === 'feast') world.fireworks(5, wait, sfx.firework);
    sfx.day();
    const quiet = e.sky === 'clear', line = quiet ? '' : e.sky === 'craze' ? `${GOODS[e.hot].name}漲價` : SKIES[e.sky].line;
    title(`第 ${e.day} 天`, line, { ms: quiet ? 1700 : 2800 });
    say(`第${e.day}天。${line}`);
    await wait(quiet ? 1900 : 3000); return;
  },
  async walk(e, v) {
    hideSheet(); makeTags([]); world.mark(null); sfx.go();
    await world.walk(e.list, v.you, wait, (c) => sfx[c]?.());
if (e.cats.includes(v.you)) { sfx.meow(); toast([icon('cat', 'catty'), h('b', '+2'), icon('coin')]); }
  },
  async swap(e, v) {
    const here = e.at === v.players[v.you].at; const mine = [e.a, e.b].includes(v.you);
    if (here) { sfx.swap(); const one = (k, a, b) => world.toss(k === 'coins' ? 'coin' : k, world.cartAt(a), world.cartAt(b), k === 'coins' ? 3 : 1, wait); one(e.give, e.a, e.b); one(e.get, e.b, e.a); world.act(e.a, 'cheer'); world.act(e.b, 'cheer'); await wait(900); }
    if (here || mine) toast([face(e.a), what(e.give), icon('swap'), what(e.get), face(e.b)]);
  },
  async deeds(e, v) {
    hideSheet(); makeTags([]);
    const at = S.shown.players[v.you].at, me = v.you, near = e.list.filter((d) => d.at === at), far = e.list.filter((d) => d.at !== at);
    const small = near.filter((d) => !['serve', 'buy'].includes(d.k)), big = near.filter((d) => ['serve', 'buy'].includes(d.k));
    const gold = (i, n, plus = true) => { if (i === me) float(world.head(i), [icon('coin'), `${plus ? '+' : '−'}${n}`]); };
    for (const d of big) {
      const mine = d.i === me, c = COLORS[d.i];
      if (d.k === 'serve') {
        const to = d.id ? world.spot(at, 3.1, 1, -0.5) : world.spot(at, 0, 1.4, -2.8);
        const goods = GOOD_IDS.flatMap((g) => Array(d.want[g]).fill(g)).slice(0, 4);
        for (const g of goods) { world.toss(g, world.cartAt(d.i), to, 1); sfx.take(); await wait(170); }
        await wait(450); world.guestAt(at)?.folk.play('cheer');
      } else { sfx.tool(); await wait(300); }
      const n = d.lamps ?? 1;
      if (mine) { world.close = me; title(`點亮 ${n} 盞燈`, d.k === 'serve' ? '' : TOOLS[d.tool].line, { ms: 1900, cls: 'lit' }); say(`點亮${n}盞燈`); } else toast(lit(d), { color: c });
      world.act(d.i, 'cheer');
      for (let k = 0; k < n; k++) { if (mine) { sfx.lamp(); buzz([30, 40, 60]); } else sfx.other(); world.lightLamp(d.i, at); litBy[d.i] = (litBy[d.i] ?? 0) + 1; await wait(330); }
      if (d.late?.includes(me)) { sfx.sad(); world.act(me, 'sad'); toast([h('span', '客人被搶走了'), h('b', '+1'), icon('coin')]); }
      await wait(mine ? 900 : 350); world.close = null;
    }
    await Promise.all(small.map(async (d, k) => {
      await wait(k * 160);
      if (d.k === 'take') { if (d.i === me) sfx.take(); if (d.n) await world.toss(d.good, world.spot(at, 2.6, 0.5, -1.9), world.cartAt(d.i), Math.min(6, d.n), wait); } else if (d.k === 'sell') { for (const g of GOOD_IDS) if (d.goods[g]) await world.toss(g, world.cartAt(d.i), world.spot(at, 0, 1.4, -2.6), Math.min(4, d.goods[g]), wait); if (d.i === me) { sfx.coins(); gold(me, d.coins); } world.toss('coin', world.spot(at, 0, 1.4, -2.6), world.cartAt(d.i), Math.min(5, Math.ceil(d.coins / 4)), wait); } else if (d.k === 'tip') { if (d.i === me) { sfx.tip(); } }
    }));
    for (const d of far) if (d.k === 'serve' || d.k === 'buy') { litBy[d.i] = (litBy[d.i] ?? 0) + (d.lamps ?? 1); for (let k = 0; k < (d.lamps ?? 1); k++) world.lightLamp(d.i, d.at, true); sfx.other(); toast(lit(d), { color: COLORS[d.i] }); await wait(260); }
    S.shown = { ...v, phase: 'act', players: v.players.map((p, i) => ({ ...p, at: S.shown.players[i].at })) }; renderTop();
    world.setTown(v, { keep: true });
    await wait(1100);
  },
  async sunset(e, v) {
    hideSheet();
    await fade(() => { plazaPeople(v); world.showPlaza(); mood(v, true); makeTags(v.players.map((_, i) => i)); });
    S.shown = v; renderTop(); snd.setSong('vote'); snd.setAir('plaza'); sfx.sunset();
    title('夜市拍賣', '', { ms: 2100 }); say(`夜市拍賣，${LOTS[e.lot].name}`);
    world.raiseLot(e.lot); await wait(2300);
  },
  async auction(e, v) {
    hideSheet(); const before = S.shown.players.map((p) => p.lamps);
    S.bids = {}; const order = e.bids.map((b, i) => i).sort((a, b) => e.bids[a] - e.bids[b]);
    await wait(500);
    for (const i of order) { S.bids[i] = e.bids[i]; sfx.bid(); world.act(i, e.bids[i] ? 'raise' : 'sad'); makeTags(v.players.map((_, k) => k)); await wait(560); }
    if (e.win === null) { sfx.sad(); title('沒有人出價', '', { ms: 1800 }); await world.giveLot(-1, wait); } else {
      sfx.roll(); await wait(1500); sfx.gavel(); buzz(45); S.won = e.win; makeTags(v.players.map((_, k) => k));
      title(e.win === v.you ? '你得標了' : `${nameOf(e.win)}得標`, '', { ms: 2000, cls: e.win === v.you ? 'lit' : '' });
      await world.giveLot(e.win, wait); sfx.lamp();
      before[e.win] += LOTS[e.lot].lamps; plazaPeople(v, before); litBy[e.win] = (litBy[e.win] ?? 0) + LOTS[e.lot].lamps; for (let k = 0; k < LOTS[e.lot].lamps; k++) world.lightLamp(e.win, 'palace', true);
      await wait(900);
    }
    S.won = null; S.bids = null;
  },
  async end(e, v) {
    S.shown = v; renderTop(); makeTags([]); hideSheet(); plazaPeople(v);
    const w = e.rank[0]; buzz([40, 60, 40, 60, 120]); snd.setSong('plaza'); sfx.win();
    title(w === v.you ? '你點亮了整座市集' : `${nameOf(w)}點亮了整座市集`, `${v.players[w].lamps} 盞燈`, { ms: 3600, cls: 'lit' }); say(`${v.players[w].name}獲勝`);
    world.zoomOn(w); world.act(w, 'cheer', true); world.fireworks(14, (ms) => new Promise((r) => setTimeout(r, ms)), sfx.firework);
    await wait(3600); world.zoomOn(null);
  },
};
/** 別人點燈：頭像、工具或客人、加幾盞 */
const lit = (d) => [face(d.i), d.tool && img(d.tool), h('b', `+${d.lamps ?? 1}`), icon('lamp')];
const play = (e, v) => P[e.t]?.(e, v);
const what = (k) => (k === 'coins' ? h('span.w', icon('coin'), '3') : img(k, '', GOODS[k].name));
function float(p, kids) { if (!p) return; const f = h('div.float', kids); f.style.left = `${p.x}px`; f.style.top = `${p.y}px`; ui.append(f); setTimeout(() => f.remove(), 1600); }

// ══ 地圖上的地名牌與頭上的名牌 ══
function makePins() { pins = PLACE_IDS.map((id) => { const b = h('button.pin', { onclick: () => pick(id) }); b.dataset.at = id; return { id, b }; }); L.pins.replaceChildren(...pins.map((p) => p.b)); }
const wantRow = (want, have) => { const left = { ...have }; return h('span.want', GOOD_IDS.flatMap((g) => Array(want[g]).fill(0).map(() => { const ok = have && left[g]-- > 0; const e = img(g, '', GOODS[g].name); return h(`span.g${ok ? '.ok' : ''}`, e, ok && icon('check')); }))); };
/** 每個地方一個圖示：產地是貨，其他是能做的事 */
const badge = (id) => PLACES[id].good ? img(PLACES[id].good) : icon({ bazaar: 'coin', lamps: 'smith', palace: 'crown', cafe: 'cup' }[id]);
function paintPins(v) {
  const me = v.players[v.you];
  for (const pin of pins) {
    const { id, b } = pin; pin.w = 0;
    const p = PLACES[id], g = id === 'palace' ? { want: v.palace } : v.guests.find((q) => q.at === id), cost = v.me.goes?.[id];
    b.replaceChildren(h('span.dot', badge(id)), g ? h(`span.ask${!lacking(me.goods, g.want) ? '.ready' : ''}`, wantRow(g.want, me.goods)) : '');
    b.classList.toggle('sel', S.sel === id); b.classList.toggle('far', v.phase === 'plan' && cost === undefined); b.disabled = v.phase !== 'plan' || !v.waiting.includes(v.you);
    b.setAttribute('aria-label', `${p.name}，${p.line}`);
  }
}
function makeTags(seats, guest = false) {
  const v = S.shown, src = S.screen === 'lobby' ? S.lobby?.members : v?.players;
  tags = seats.map((i) => {
    const q = src?.[i]; if (!q) return null;
    const bid = S.bids?.[i], el = h('div.tag', { 'data-face': i }, bid !== undefined ? h('b.offer-n', icon('coin'), `${bid}`) : null, S.screen === 'lobby' ? h('span', i === mySeat() ? '你' : q.name) : null, v?.phase === 'act' && q.done && S.screen === 'game' ? icon('check') : null);
    el.style.setProperty('--c', COLORS[i]); if (S.won === i) el.classList.add('won');
    return { el, at: () => world.head(i) };
  }).filter(Boolean);
  if (guest && v?.here) { const at = v.players[v.you].at, el = h('div.tag.guest', wantRow(v.here.want, v.players[v.you].goods)); tags.push({ el, pad: 92, at: () => { const q = world.guestHead(at); if (q && world.crowd > 2) q.y -= 30; return q; } }); }
  L.tags.replaceChildren(...tags.map((t) => t.el));
}
const put = (el, p) => { const on = p && p.z < 1; el.style.display = on ? '' : 'none'; if (on) el.style.transform = `translate(${p.x.toFixed(1)}px,${p.y.toFixed(1)}px)`; };
let secs = null;
world.onFrame = () => {
  const map = world.view === 'map' && S.screen === 'game';
  L.pins.classList.toggle('on', map && !S.busy); L.tags.classList.toggle('on', !map && world.view !== 'walk');
  if (map) {
    // 名牌互相讓開，不會疊在一起
    const R = innerWidth - world.inset.right, qs = pins.map((p) => { const q = world.pin(p.id); if (!p.w) { p.w = Math.max(...[...p.b.children].map((c) => c.getBoundingClientRect().width)) + 5; p.h = p.b.getBoundingClientRect().height + 4; } return q; });
    for (let n = 0; n < 7; n++) for (let i = 0; i < qs.length; i++) { const a = qs[i], A = pins[i]; if (a.x > -40 && a.x < R + 40) a.x = clamp(a.x, A.w / 2 + 3, R - A.w / 2 - 3); for (let j = i + 1; j < qs.length; j++) { const b = qs[j], B = pins[j], ox = (A.w + B.w) / 2 - Math.abs(a.x - b.x), ay = a.y + A.h / 2, by = b.y + B.h / 2, oy = (A.h + B.h) / 2 - Math.abs(ay - by); if (ox <= 0 || oy <= 0) continue; if (ox < oy * 1.4) { const d = (ox / 2) * (a.x < b.x ? -1 : 1); a.x += d; b.x -= d; } else { const d = (oy / 2) * (ay < by ? -1 : 1); a.y += d; b.y -= d; } } }
    const low = innerHeight - (landscape() ? 0 : world.inset.bottom);
    pins.forEach((p, i) => { const q = qs[i]; if (q.y < low + 30) q.y = Math.min(q.y, low - p.h - 4); put(p.b, q); });
  }
  else for (const t of tags) { const q = t.at(); if (q) q.x = clamp(q.x, t.pad ?? 34, innerWidth - world.inset.right - (t.pad ?? 34)); put(t.el, q); }
  const n = S.deadline && !S.busy && S.screen === 'game' ? Math.max(0, Math.ceil((S.deadline - Date.now()) / 1000)) : null;
  if (n !== secs) { secs = n; const c = L.sheet.querySelector('.time'); if (c) { c.textContent = n === null ? '' : `${n}`; c.classList.toggle('hurry', n !== null && n <= 10); } if (n !== null && n <= 5 && n > 0 && S.shown?.waiting.includes(S.shown.you)) sfx.tick(); }
};

// ══ 下方：你現在要做的事 ══
function pick(id) { if (S.sent) return; if (world.moved > 12) return; S.sel = S.sel === id ? null : id; S.ride = false; world.mark(S.sel); world.focus(small() ? S.sel : null); sfx.pick(); buzz(10); renderSheet(); }
world.onTap = () => { if (S.sel && !S.sent && S.shown?.phase === 'plan') pick(S.sel); };
function send(a) { if (S.sent) return; S.sent = true; sfx.go(); S.ses.act(a); setTimeout(() => { if (S.sent && S.shown?.waiting.includes(S.shown.you) && !S.busy) { S.sent = false; renderSheet(); } }, 6000); renderSheet(); }
const meRow = (v) => { const p = v.players[v.you], idle = !v.waiting.includes(v.you) || S.sent;
  return h('div.me', h('span.k', icon('lamp'), h('b', p.lamps), h('small', `/${v.goal}`)), h('span.k', icon('coin'), h('b', p.coins)), h('span.load', GOOD_IDS.filter((g) => p.goods[g]).map((g) => h('span.g', img(g, '', GOODS[g].name), h('b', p.goods[g]))), h('small', `${total(p.goods)}/${v.me.cap}`), icon('cart')), idle ? h('div.spin') : h('span.time')); };
function renderSheet() {
  const v = S.shown; if (!v || S.busy || S.screen !== 'game') return;
  secs = undefined; paintPins(v); renderTop();
  const mine = v.waiting.includes(v.you) && !S.sent;
  const body = v.phase === 'end' ? endSheet(v) : !mine ? null : { plan: planSheet, act: actSheet, bid: bidSheet }[v.phase](v);
  setSheet(`game ${v.phase}${mine || v.phase === 'end' ? '' : ' idle'}`, v.phase !== 'end' && meRow(v), body);
}
/** 用得上的人情才出現，按一下就用 */
const chip = (k, on, set) => h('button.chip', { 'aria-pressed': on, onclick: () => { sfx.tap(); set(!on); } }, icon(k), h('span', TIPS[k].name));
const main = (kids, fn, disabled = false) => h('button.btn.main.wide', { onclick: fn, disabled }, kids);
const order = (g, have, props) => h(props ? 'button.order' : 'div.order', props ?? {}, wantRow(g.want, have), h('span.to'), h('span.lp', icon('lamp'), `+${g.lamps}`), h('span.lp', icon('coin'), `+${g.coins}`));
/** 第一次玩的幾句提示，之後就不再出現 */
const HINTS = ['客人想要泡泡裡的貨。先點一個產地去拿。', '湊齊了就送過去，點亮一盞燈。', '缺錢就去大市集賣貨。'];
const hint = (v) => { const n = store.hints; if (n >= HINTS.length) return null; if (S.hintAt !== v.step) { if (S.hintAt) store.hints = n + 1; S.hintAt = v.step; } return HINTS[store.hints] ? h('p.hint', HINTS[store.hints]) : null; };

const prices = (v, plus = 0) => h('div.prices', GOOD_IDS.map((g) => h(`span.pr${v.hot === g ? '.hot' : ''}`, img(g, '', GOODS[g].name), h('b', v.price[g] + plus))));
function planSheet(v) {
  const id = S.sel, me = v.players[v.you];
  if (!id) return hint(v);
  const p = PLACES[id], cost = v.me.goes[id], stay = id === me.at, canRide = v.me.tips.includes('carriage') && !stay && cost !== 0, ride = S.ride && canRide, ok = cost !== undefined || ride;
  const g = id === 'palace' ? { want: v.palace, lamps: 3, coins: 2 } : v.guests.find((q) => q.at === id);
  const get = p.kind === 'source' ? h('span.lp', img(p.good), `×${v.stock[p.good]}`) : p.kind === 'shop' ? h('span.lp', icon('coin'), v.me.toolPrice, h('span.to'), icon('lamp'), '+1') : null;
  return [h('div.dest', h('b.nm', p.name), get), p.kind === 'sell' && prices(v), g && order(g, me.goods), canRide && h('div.chips', chip('carriage', ride, (x) => { S.ride = x; renderSheet(); })),
    main([h('span', !ok ? (v.sky === 'fog' ? '渡輪停駛' : '車錢不夠') : stay ? '留下' : '出發'), ok && !ride && cost > 0 && h('span.cost', icon('coin'), cost)], () => send({ type: 'go', to: id, tip: ride ? 'carriage' : undefined }), !ok)];
}

function draft(v) {
  if (S.draft) return S.draft;
  const me = v.players[v.you], at = me.at, p = PLACES[at], d = { take: 99, sell: { coffee: 0, tile: 0, rose: 0, rug: 0 }, buy: null, pick: null, tips: new Set(), serve: false };
  if (v.here) d.serve = !lacking(me.goods, v.here.want);
  if (p.kind === 'tips' && v.me.draw) d.pick = v.me.draw[0];
  return (S.draft = d);
}
function actSheet(v) {
  const me = v.players[v.you], at = me.at, p = PLACES[at], d = draft(v), T = v.me.tips, again = () => renderSheet();
  const use = (k) => T.includes(k) && chip(k, d.tips.has(k), (on) => { on ? d.tips.add(k) : d.tips.delete(k); if (k === 'friend') d.serve = on; again(); });
  const out = [], chips = [], verbs = [], left = { ...me.goods }, w = v.here;
  let coins = 0;
  if (w) {
    const miss = lacking(me.goods, w.want), can = !miss || (miss === 1 && d.tips.has('friend'));
    if (!can) d.serve = false;
    if (miss === 1) chips.push(use('friend'));
    out.push(order(w, me.goods, can ? { 'aria-pressed': d.serve, onclick: () => { d.serve = !d.serve; sfx.tap(); again(); } } : null));
    if (d.serve) { verbs.push('交貨'); coins += w.coins; for (const g of GOOD_IDS) left[g] = Math.max(0, left[g] - w.want[g]); }
  }
  const room = v.me.cap - total(left), purse = me.coins + coins;
  if (p.kind === 'source') {
    const here = v.players.filter((q) => q.at === at).length, early = d.tips.has('early'), free = me.tools.includes('helper') || early, stock = v.stock[p.good];
    const most = Math.max(0, Math.min(stock, room, free ? 99 : purse)); d.take = clamp(d.take, 0, most);
    out.push(h('div.take', img(p.good), h('b', `×${stock}`), here > 1 && !early && h('small', `${here} 人平分`), stepper(d.take, 0, most, (n) => { d.take = n; again(); })));
    chips.push(use('early')); if (d.take) { verbs.push(`拿 ${d.take}`); if (!free) coins -= d.take; }
  } else if (p.kind === 'sell') {
    const plus = (me.tools.includes('sign') ? 1 : 0) + (d.tips.has('tongue') ? 2 : 0), own = GOOD_IDS.filter((g) => left[g] > 0); let sum = 0;
    for (const g of GOOD_IDS) { d.sell[g] = Math.min(d.sell[g], left[g]); sum += d.sell[g] * (v.price[g] + plus); }
    // 點一下多賣一件，賣滿再點就歸零
    out.push(own.length ? h('div.sells', own.map((g) => h('button.sell', { 'aria-pressed': d.sell[g] > 0, 'aria-label': `賣${GOODS[g].name}`, onclick: () => { d.sell[g] = (d.sell[g] + 1) % (left[g] + 1); sfx.pick(); again(); } }, img(g), h('span.lp', icon('coin'), v.price[g] + plus), h('b', `${d.sell[g]}/${left[g]}`))), h('button.sell.all', { onclick: () => { const full = own.every((g) => d.sell[g] === left[g]); for (const g of own) d.sell[g] = full ? 0 : left[g]; sfx.pick(); again(); } }, '全部')) : prices(v, plus));
    if (own.length) chips.push(use('tongue')); if (sum) { verbs.push('賣出'); coins += sum; }
  } else if (p.kind === 'shop') {
    const cost = Math.max(0, v.me.toolPrice - (d.tips.has('smith') ? 4 : 0)), can = purse >= cost; if (!can) d.buy = null;
    out.push(h('div.shop', TOOL_IDS.map((t) => h('button.tool', { disabled: me.tools.includes(t) || !can, 'aria-pressed': d.buy === t, 'aria-label': `${TOOLS[t].name}，${TOOLS[t].line}`, onclick: () => { d.buy = d.buy === t ? null : t; sfx.pick(); again(); } }, img(t), me.tools.includes(t) && icon('check')))),
      h('p.hint', d.buy ? TOOLS[d.buy].line : can ? '每件工具都點亮一盞燈' : h('span.lp', icon('coin'), `還差 ${cost - purse}`)));
    chips.push(use('smith')); if (d.buy) { verbs.push('買下'); coins -= cost; }
  } else if (p.kind === 'tips' && v.me.draw) {
    out.push(h('div.shop.two', v.me.draw.map((t) => h('button.tool', { 'aria-pressed': d.pick === t, onclick: () => { d.pick = t; sfx.pick(); again(); } }, icon(t), h('small', TIPS[t].line))))); verbs.push('記住');
  }
  const used = chips.filter(Boolean), near = neighbours(v), offers = near.filter((i) => v.players[i].offer);
  return [out, used.length > 0 && h('div.chips', used),
    offers.map((i) => { const o = v.players[i].offer; return h('div.offer', face(i), what(o.give), icon('swap'), what(o.get), h('button.btn.small.main', { disabled: !has(me, o.get), onclick: () => { sfx.tap(); S.ses.act({ type: 'accept', from: i, ...o }); } }, '換')); }),
    h('div.stick', near.length > 0 && rnd('swap', '換貨', swapBox, me.offer ? 'on' : ''), main([h('span', verbs.join('、') || '繼續'), coins !== 0 && h('span.cost', icon('coin'), coins > 0 ? `+${coins}` : `−${-coins}`)], () => send({ type: 'do', take: p.kind === 'source' ? d.take : undefined, sell: d.sell, buy: d.buy, pick: d.pick, serve: d.serve, tips: [...d.tips] })))];
}
function stepper(n, min, max, set) { const b = (id, l, k, off) => h('button', { 'aria-label': l, disabled: off, onclick: () => { sfx.tap(); set(k); } }, icon(id)); return h('div.stepper', b('minus', '少一件', n - 1, n <= min), h('b', n), b('plus', '多一件', n + 1, n >= max)); }
const has = (q, k) => (k === 'coins' ? q.coins >= 3 : q.goods[k] > 0);
const neighbours = (v) => v.players.map((_, i) => i).filter((i) => i !== v.you && v.players[i].at === v.players[v.you].at && !v.players[i].done);
/** 面對面換貨：上面選我給的，下面選我要的 */
function swapBox() {
  const v = S.shown, me = v.players[v.you], near = neighbours(v), KS = [...GOOD_IDS, 'coins'], s = (S.swap ??= {});
  if (me.offer) { sfx.back(); S.ses.act({ type: 'offer' }); return; }
  const row = (list, key) => h('div.pickrow', list.map((k) => h('button', { 'aria-pressed': s[key] === k, 'aria-label': k === 'coins' ? '3 元' : GOODS[k].name, onclick: () => { s[key] = s[key] === k ? null : k; if (key === 'give' && s.get === k) s.get = null; sfx.tap(); swapBox(); } }, what(k))));
  openModal('swap', row(KS.filter((k) => has(me, k)), 'give'), icon('swap', 'mid'), row(KS.filter((k) => k !== s.give && near.some((i) => has(v.players[i], k))), 'get'),
    main('問問看', () => { sfx.offer(); S.ses.act({ type: 'offer', give: s.give, get: s.get }); closeModal(); }, !s.give || !s.get));
}

function bidSheet(v) {
  const me = v.players[v.you], lot = LOTS[v.lot]; S.bid = clamp(S.bid, 0, me.coins);
  const num = h('b.bidn', S.bid), go = main('出價', () => send({ type: 'bid', n: S.bid }));
  const set = (n) => { S.bid = clamp(n, 0, me.coins); num.textContent = S.bid; range.value = S.bid; go.textContent = S.bid ? '出價' : '跳過'; };
  const range = h('input', { type: 'range', min: 0, max: me.coins, step: 1, value: S.bid, 'aria-label': '出價', oninput: (e) => { set(+e.target.value); sfx.tap(); } });
  if (!S.bid) go.textContent = '跳過';
  return [h('div.dest', h('b.nm', lot.name), h('span.lp.big', icon('lamp'), `+${lot.lamps}`, lot.tip && icon('friend'))),
    h('div.bidrow', h('button', { 'aria-label': '少 1 元', onclick: () => { set(S.bid - 1); sfx.tap(); } }, icon('minus')), h('div', icon('coin'), num), h('button', { 'aria-label': '多 1 元', onclick: () => { set(S.bid + 1); sfx.tap(); } }, icon('plus'))), range, go];
}
function endSheet(v) {
  const host = S.lobby?.you === 0 || !S.lobby;
  return [h('ol.rank', v.winner.map((i, r) => { const li = h('li', h('b.no', r + 1), face(i), h('b', v.players[i].name), h('span.lp.big', icon('lamp'), v.players[i].lamps)); li.style.setProperty('--c', COLORS[i]); if (i === v.you) li.className = 'mine'; return li; })), h('div.stick', host ? btn('play', '再玩一局', () => { sfx.go(); S.ses.again(); }, 'main wide') : h('div.waiting', h('div.spin'), '等房主再開一局'))];
}

// ══ 說明與設定 ══
function help() {
  sfx.tap();
  const step = (pic, t, d) => h('div.how', h('div.pic', pic), h('div', h('b', t), h('p', d)));
  openModal('help', step(img('rug'), '去產地拿貨', '一件 1 元'), step(img('flower'), '送給客人', '湊齊泡泡裡的貨就點亮燈'), step(icon('coin'), '賣掉多的', '到大市集換錢'), step(img('teapot'), '買工具', '每件也點亮一盞燈'), step(icon('lamp'), '先點滿的人贏', '晚上還能競標老燈'));
}
function settings() {
  sfx.tap();
  const sw = (k, ic, label, note) => h('label.row', icon(ic), h('span', label), note && h('small', note), h('input', { type: 'checkbox', role: 'switch', checked: store[k], onchange: (e) => { store[k] = e.target.checked; snd.wake(); snd.applySound(); world.setSave(store.save); sfx.tap(); buzz(20); } }));
  openModal('set', sw('music', 'note', '音樂'), sw('sound', 'play', '音效'), sw('voice', 'tongue', '旁白'), touch && navigator.vibrate && sw('buzz', 'bell', '震動'), sw('save', 'battery', '省電'),
    document.fullscreenEnabled && btn('full', document.fullscreenElement ? '離開全螢幕' : '全螢幕', () => { fullscreen(); closeModal(); }), btn('help', '怎麼玩', help), S.ses && btn('exit', '離開房間', leave, 'ghost'));
}

// ══ 開場 ══
async function boot() {
  world.setSave(store.save); world.build();
  await takeSnaps(world.renderer);
  await document.fonts.ready.catch(() => {});
  if (!store.look) store.look = LOOK_IDS[Math.floor(Math.random() * LOOK_IDS.length)];
  home();
  $('#load').classList.add('out'); setTimeout(() => $('#load')?.remove(), 600);
  addEventListener('pointerdown', () => snd.wake(), { once: false });
  const saved = savedRoom(), rejoin = sessionStorage.getItem('ist-join');
  if (saved) begin((o) => new HostSession({ ...o, resume: saved })); else if (rejoin && validCode(rejoin) && performance.getEntriesByType('navigation')[0]?.type === 'reload') join(rejoin); else sessionStorage.removeItem('ist-join');
}
addEventListener('beforeunload', (e) => { if (S.ses?.host && S.ses.code && S.screen === 'game' && S.shown?.phase !== 'end') e.preventDefault(); });
claimTab().then(boot, boot);
