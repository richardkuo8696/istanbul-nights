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
  const joinBox = h('form.join', { onsubmit: (e) => { e.preventDefault(); join(codeIn.value.trim()); } });
  const codeIn = h('input', { id: 'code', inputmode: 'numeric', maxlength: 6, placeholder: '房號', 'aria-label': '六位數房號', value: validCode(code ?? '') ? code : '' });
  joinBox.append(codeIn, h('button.btn', { type: 'submit' }, icon('door'), h('span', '加入')));
  joinBox.lastChild.type = 'submit';
  L.pins.replaceChildren(); L.tags.replaceChildren(); tags = []; L.top.replaceChildren(h('div.r', touch && document.fullscreenEnabled && rnd('full', '全螢幕', fullscreen), rnd('help', '怎麼玩', help), rnd('gear', '設定', settings))); stayAwake();
  const invited = validCode(code ?? '');
  setSheet('home', h('div.logo', h('small', '伊斯坦堡'), h('h1', '千燈市集'), h('p', '進貨、賣貨、搶客人，搶先點亮你的店。')), name,
    invited ? btn('door', `加入房間 ${code}`, () => join(code), 'main') : btn('users', '開房間', create, 'main'),
    invited ? btn('users', '自己開房間', create) : joinBox,
    btn('play', '自己玩，對手是電腦', solo));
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
function showQr() { const q = qrcode(0, 'M'); q.addData(link()); q.make(); const box = h('div.qr'); box.innerHTML = q.createSvgTag({ cellSize: 5, margin: 2, scalable: true }); openModal('qr', h('h2', '掃描加入'), box, h('p.code', S.lobby?.code), h('p.dim.url', link())); }
function renderLobby() {
  const m = S.lobby; if (!m || S.screen !== 'lobby') return;
  const host = m.you === 0, solo = !m.code;
  world.setPeople(m.members.map((x, i) => ({ key: `${x.look}${i}`, look: x.look, lamps: Math.min(12, x.stars) })));
  renderTop(); makeTags(m.members.map((x, i) => i));
  const taken = m.members.map((x) => x.look);
  const set = (o) => { sfx.tap(); S.ses.configure(o); };
  setSheet('lobby',
    !solo && h('div.room', h('div', h('small', '房號'), h('b', m.code)), btn('link', '邀請朋友', invite, 'main'), rnd('qr', '顯示 QR 碼', showQr)),
    h('h3', '玩法'), h('div.modes', MODE_IDS.map((k) => h('button.mode', { 'aria-pressed': m.set.mode === k, disabled: !host, onclick: () => set({ mode: k }) }, h('i.big', MODES[k].goal), h('b', MODES[k].name), h('span', MODES[k].line), h('small', MODES[k].sub)))),
    h('div.opts', stepRow('users', '幾個人玩', `${m.size} 人`, host && m.size > Math.max(2, m.members.length) ? () => set({ size: m.size - 1 }) : null, host && m.size < MAX ? () => set({ size: m.size + 1 }) : null, m.size > m.members.length ? `${m.size - m.members.length} 位由電腦扮演` : ''),
      !solo && h('div.row', icon('clock'), h('span', '思考時間'), h('div.seg', Object.entries(PACES).map(([k, p]) => h('button', { 'aria-pressed': m.set.pace === k, disabled: !host, onclick: () => set({ pace: k }) }, p.name)))),
      !solo && h('label.row', icon('mic'), h('span', '大家在同一個房間'), h('small', '關掉通話，不會有回音'), h('input', { type: 'checkbox', role: 'switch', checked: m.set.together, disabled: !host, onchange: (e) => set({ together: e.target.checked }) }))),
    h('h3', '選你的樣子'), h('div.looks', LOOK_IDS.map((l) => h('button', { 'aria-label': LOOKS[l], 'aria-pressed': m.members[m.you]?.look === l, disabled: taken.includes(l) && m.members[m.you]?.look !== l, onclick: () => { sfx.pop(); store.look = l; S.ses.profile(profile()); } }, img(l)))),
    h('div.stick', host ? btn('play', '開始', () => { sfx.go(); S.ses.start(); }, 'main wide') : h('p.dim', '等房主開始…'), btn('exit', '離開', leave, 'ghost')));
}
const stepRow = (ic, label, val, minus, plus, note) => h('div.row', icon(ic), h('span', label), note && h('small', note), h('div.stepper', h('button', { 'aria-label': '減少', disabled: !minus, onclick: minus }, icon('minus')), h('b', val), h('button', { 'aria-label': '增加', disabled: !plus, onclick: plus }, icon('plus'))));

// ══ 上方：日子、玩家、按鈕 ══
let topKey = '';
function renderTop(force = false) {
  const v = S.shown, m = S.lobby, calls = S.calls && !S.together, inGame = S.screen === 'game' && v;
  const list = inGame ? v.players : m?.members ?? [];
  const key = JSON.stringify([S.screen, list.map((p) => [p.look, p.name]), !!calls, v?.goal]);
  if (key !== topKey || force) {
    topKey = key;
    const row = h('div.people', list.map((p, i) => h('button.p', { 'aria-label': p.name, onclick: () => person(i) }, face(i, true), h('span.n', i === mySeat() ? '你' : p.name), h('span.s'))));
    L.top.replaceChildren(h('div.day'), row, h('div.r', calls && rnd('micoff', '麥克風', () => toggle('audio'), 'mic'), calls && rnd('camoff', '鏡頭', () => toggle('video'), 'cam'), S.screen === 'game' && rnd('smile', '表情', emotes, 'em'), rnd('gear', '設定', settings)));
    for (const [k, on] of [['mic', S.calls?.mic], ['cam', S.calls?.cam]]) paintCall(k, on);
    bindVideos(); frameInset();
  }
  for (const [k, on] of [['mic', S.calls?.mic], ['cam', S.calls?.cam]]) paintCall(k, on);
  const day = L.top.querySelector('.day');
  if (inGame) {
    const beat = v.phase === 'bid' || v.phase === 'end' ? 3 : v.beat;
    day.replaceChildren(...[h('b', `第 ${v.day} 天`), h('span.beats', ['dawn', 'noon', 'dusk', 'night'].map((k, i) => { const e = icon(k); e.classList.toggle('on', i === beat); e.classList.toggle('past', i < beat); return e; })), v.sky !== 'clear' && h('button.sky', { onclick: () => toast([icon(v.sky), h('span', SKIES[v.sky].line)]) }, icon(v.sky), h('span', SKIES[v.sky].name))].filter(Boolean));
    list.forEach((p, i) => { const el = L.top.querySelectorAll('.p')[i]; el.querySelector('.s').replaceChildren(icon('lamp'), h('b', p.lamps), icon('coin'), h('b', p.coins)); el.classList.toggle('done', p.done && ['plan', 'act', 'bid'].includes(v.phase) && !S.busy); el.classList.toggle('off', !!S.off[i] && i < (S.lobby?.members.length ?? 0)); el.style.setProperty('--full', `${Math.min(1, p.lamps / v.goal) * 100}%`); });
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
    p?.tools.length ? h('div.tools', p.tools.map((t) => h('div.tool', img(t), h('b', TOOLS[t].name), h('small', TOOLS[t].line)))) : null,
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
  if (step) { S.sel = null; S.draft = null; S.bid = 0; S.bids = null; S.swap = null; S.sent = false; }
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
    const line = e.sky === 'craze' ? `今天大家搶著買${GOODS[e.hot].name}，賣價大漲。` : SKIES[e.sky].line;
    title(`第 ${e.day} 天`, e.sky === 'clear' ? line : `${SKIES[e.sky].name}　${line}`, { ms: 3300, extra: h('div.lot', icon('night'), `今晚拍賣：${LOTS[e.lot].name}`) });
    say(`第${e.day}天，${SKIES[e.sky].name}。${line}`);
    for (const i of e.tea) if (i === v.you) toast([img('teapot'), h('span', '銅茶壺賣了一早上的茶，多 3 元')]);
    await wait(3700);
  },
  async walk(e, v) {
    hideSheet(); makeTags([]); world.mark(null); sfx.go();
    await world.walk(e.list, v.you, wait, (c) => sfx[c]?.());
if (e.cats.includes(v.you)) { sfx.meow(); toast([icon('cat', 'catty'), h('span', '貓咪帶你找到 2 元')]); }
    const others = e.cats.filter((i) => i !== v.you); if (others.length) toast([others.map((i) => face(i)), h('span', '跟著貓咪找到 2 元')]);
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
      } else { sfx.tool(); toast([img(d.tool), h('span', mine ? `買到${TOOLS[d.tool].name}：${TOOLS[d.tool].line}` : `${nameOf(d.i)}買了${TOOLS[d.tool].name}`)], { color: c }); await wait(300); }
      const n = d.lamps ?? 1;
      if (mine) { world.close = me; title(`點亮 ${n} 盞燈`, d.k === 'serve' ? `客人很滿意，多給 ${d.coins} 元` : `${TOOLS[d.tool].name}上工了`, { ms: 1900, cls: 'lit' }); say(`點亮${n}盞燈`); } else toast([face(d.i), h('span', `${nameOf(d.i)}點亮 ${n} 盞燈`)], { color: c });
      world.act(d.i, 'cheer');
      for (let k = 0; k < n; k++) { if (mine) { sfx.lamp(); buzz([30, 40, 60]); } else sfx.other(); world.lightLamp(d.i, at); litBy[d.i] = (litBy[d.i] ?? 0) + 1; await wait(330); }
      if (d.late?.includes(me)) { sfx.sad(); world.act(me, 'sad'); toast([icon('friend'), h('span', '客人被搶走了，貨還在，拿到 1 元車馬費')]); }
      await wait(mine ? 900 : 350); world.close = null;
    }
    await Promise.all(small.map(async (d, k) => {
      await wait(k * 160);
      if (d.k === 'take') { if (d.i === me) sfx.take(); if (d.n) await world.toss(d.good, world.spot(at, 2.6, 0.5, -1.9), world.cartAt(d.i), Math.min(6, d.n), wait); if (d.i === me) toast([img(d.good), h('span', d.n ? `拿到 ${d.n} ${GOODS[d.good].unit}${GOODS[d.good].name}${d.crowd > 1 ? `，和 ${d.crowd - 1} 人平分` : ''}` : '一件也沒拿到')]); } else if (d.k === 'sell') { for (const g of GOOD_IDS) if (d.goods[g]) await world.toss(g, world.cartAt(d.i), world.spot(at, 0, 1.4, -2.6), Math.min(4, d.goods[g]), wait); if (d.i === me) { sfx.coins(); gold(me, d.coins); toast([icon('coin'), h('span', `賣了 ${d.coins} 元`)]); } else toast([face(d.i), h('span', `${nameOf(d.i)}賣了 ${d.coins} 元`)]); world.toss('coin', world.spot(at, 0, 1.4, -2.6), world.cartAt(d.i), Math.min(5, Math.ceil(d.coins / 4)), wait); } else if (d.k === 'tip') { if (d.i === me) { sfx.tip(); toast([icon('friend'), h('span', '收下一張人情')]); } }
    }));
    for (const d of far) if (d.k === 'serve' || d.k === 'buy') { litBy[d.i] = (litBy[d.i] ?? 0) + (d.lamps ?? 1); for (let k = 0; k < (d.lamps ?? 1); k++) world.lightLamp(d.i, d.at, true); sfx.other(); toast([face(d.i), h('span', d.k === 'serve' ? `${nameOf(d.i)}在${PLACES[d.at].name}交貨，點亮 ${d.lamps} 盞燈` : `${nameOf(d.i)}買了${TOOLS[d.tool].name}，點亮 1 盞燈`)], { color: COLORS[d.i], ms: 3600 }); await wait(260); }
    S.shown = { ...v, phase: 'act', players: v.players.map((p, i) => ({ ...p, at: S.shown.players[i].at })) }; renderTop();
    world.setTown(v, { keep: true });
    await wait(1100);
  },
  async sunset(e, v) {
    hideSheet();
    await fade(() => { plazaPeople(v); world.showPlaza(); mood(v, true); makeTags(v.players.map((_, i) => i)); });
    S.shown = v; renderTop(); snd.setSong('vote'); snd.setAir('plaza'); sfx.sunset();
    title('夜市拍賣', `${LOTS[e.lot].name}：${LOTS[e.lot].line}`, { ms: 2100 }); say(`夜市拍賣，${LOTS[e.lot].name}`);
    world.raiseLot(e.lot); await wait(2300);
  },
  async auction(e, v) {
    hideSheet(); const before = S.shown.players.map((p) => p.lamps);
    S.bids = {}; const order = e.bids.map((b, i) => i).sort((a, b) => e.bids[a] - e.bids[b]);
    await wait(500);
    for (const i of order) { S.bids[i] = e.bids[i]; sfx.bid(); world.act(i, e.bids[i] ? 'raise' : 'sad'); makeTags(v.players.map((_, k) => k)); await wait(560); }
    if (e.win === null) { sfx.sad(); title('沒有人出價', '老燈收回倉庫了', { ms: 1800 }); await world.giveLot(-1, wait); } else {
      sfx.roll(); await wait(1500); sfx.gavel(); buzz(45); S.won = e.win; makeTags(v.players.map((_, k) => k));
      title(e.win === v.you ? '你得標了' : `${nameOf(e.win)}得標`, `${e.bids[e.win]} 元`, { ms: 2000, cls: e.win === v.you ? 'lit' : '' });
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
const play = (e, v) => P[e.t]?.(e, v);
const what = (k) => (k === 'coins' ? h('span.w', icon('coin'), '3') : img(k, '', GOODS[k].name));
function float(p, kids) { if (!p) return; const f = h('div.float', kids); f.style.left = `${p.x}px`; f.style.top = `${p.y}px`; ui.append(f); setTimeout(() => f.remove(), 1600); }

// ══ 地圖上的地名牌與頭上的名牌 ══
function makePins() { pins = PLACE_IDS.map((id) => { const b = h('button.pin', { onclick: () => pick(id) }); b.dataset.at = id; return { id, b }; }); L.pins.replaceChildren(...pins.map((p) => p.b)); }
const wantRow = (want, have) => { const left = { ...have }; return h('span.want', GOOD_IDS.flatMap((g) => Array(want[g]).fill(0).map(() => { const ok = have && left[g]-- > 0; const e = img(g, '', GOODS[g].name); return h(`span.g${ok ? '.ok' : ''}`, e, ok && icon('check')); }))); };
function paintPins(v) {
  const me = v.players[v.you];
  for (const pin of pins) {
    const { id, b } = pin; pin.w = 0;
    const p = PLACES[id], g = id === 'palace' ? { want: v.palace, lamps: 3 } : v.guests.find((q) => q.at === id), cost = v.me.goes?.[id];
    const who = v.players.flatMap((q, i) => (q.at === id ? [i] : []));
    const mini = small();
    const info = mini ? null : p.kind === 'source' ? h('span.stock', img(p.good), h('b', `×${v.stock[p.good]}`)) : p.kind === 'sell' ? h('span.stock', GOOD_IDS.map((k) => h(`span.pr${v.hot === k ? '.hot' : ''}`, img(k), h('b', v.price[k])))) : null;
    b.replaceChildren(h('b.nm', p.name, mini && p.kind === 'source' && h('span.in', img(p.good), `${v.stock[p.good]}`), v.cat === id && icon('cat', 'catty')), info ?? '', g ? h(`span.ask${!lacking(me.goods, g.want) ? '.ready' : ''}`, g.look ? img(g.look, 'fc') : icon('crown'), wantRow(g.want, me.goods), h('span.lp', icon('lamp'), g.lamps)) : '', who.length ? h('span.whos', who.map((i) => { const s = h('span'); s.style.background = COLORS[i]; if (i === v.you) s.className = 'you'; return s; })) : '');
    b.classList.toggle('sel', S.sel === id); b.classList.toggle('far', v.phase === 'plan' && cost === undefined); b.disabled = v.phase !== 'plan' || !v.waiting.includes(v.you);
    b.setAttribute('aria-label', `${p.name}，${p.line}`);
  }
}
function makeTags(seats, guest = false) {
  const v = S.shown, src = S.screen === 'lobby' ? S.lobby?.members : v?.players;
  tags = seats.map((i) => {
    const q = src?.[i]; if (!q) return null;
    const bid = S.bids?.[i], el = h('div.tag', { 'data-face': i }, bid !== undefined ? h('b.offer-n', bid ? [icon('coin'), `${bid}`] : '沒出價') : null, h('span', i === mySeat() ? '你' : q.name), v?.phase === 'act' && q.offer && S.screen === 'game' ? h('span.off', what(q.offer.give), icon('swap'), what(q.offer.get)) : null, v?.phase === 'act' && q.done && S.screen === 'game' ? icon('check') : null);
    el.style.setProperty('--c', COLORS[i]); if (S.won === i) el.classList.add('won');
    return { el, at: () => world.head(i) };
  }).filter(Boolean);
  if (guest && v?.here) { const at = v.players[v.you].at, el = h('div.tag.guest', wantRow(v.here.want, v.players[v.you].goods), h('span.lp', icon('lamp'), v.here.lamps)); tags.push({ el, pad: 92, at: () => { const q = world.guestHead(at); if (q && world.crowd > 2) q.y -= 30; return q; } }); }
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
    pins.forEach((p, i) => put(p.b, qs[i]));
  }
  else for (const t of tags) { const q = t.at(); if (q) q.x = clamp(q.x, t.pad ?? 34, innerWidth - world.inset.right - (t.pad ?? 34)); put(t.el, q); }
  const n = S.deadline && !S.busy && S.screen === 'game' ? Math.max(0, Math.ceil((S.deadline - Date.now()) / 1000)) : null;
  if (n !== secs) { secs = n; const c = L.sheet.querySelector('.time'); if (c) { c.textContent = n === null ? '' : `${n}`; c.classList.toggle('hurry', n !== null && n <= 10); } if (n !== null && n <= 5 && n > 0 && S.shown?.waiting.includes(S.shown.you)) sfx.tick(); }
};

// ══ 下方：你現在要做的事 ══
function pick(id) { if (S.sent) return; if (world.moved > 12) return; S.sel = S.sel === id ? null : id; S.ride = false; world.mark(S.sel); world.focus(small() ? S.sel : null); sfx.pick(); buzz(10); renderSheet(); }
world.onTap = () => { if (S.sel && !S.sent && S.shown?.phase === 'plan') pick(S.sel); };
function send(a) { if (S.sent) return; S.sent = true; sfx.go(); S.ses.act(a); setTimeout(() => { if (S.sent && S.shown?.waiting.includes(S.shown.you) && !S.busy) { S.sent = false; renderSheet(); } }, 6000); renderSheet(); }
const meRow = (v) => { const p = v.players[v.you], n = total(p.goods); return h('div.me', h('span.k', icon('lamp'), h('b', p.lamps), h('small', `/${v.goal}`)), h('span.k', icon('coin'), h('b', p.coins)), h('span.load', icon('cart'), h('b', `${n}/${v.me.cap}`), n > 0 && GOOD_IDS.filter((g) => p.goods[g]).map((g) => h('span.g', img(g, '', GOODS[g].name), h('b', p.goods[g])))), h('span.time')); };
function renderSheet() {
  const v = S.shown; if (!v || S.busy || S.screen !== 'game') return;
  secs = undefined; paintPins(v); renderTop();
  const mine = v.waiting.includes(v.you) && !S.sent;
  const body = v.phase === 'end' ? endSheet(v) : !mine ? waitSheet(v) : { plan: planSheet, act: actSheet, bid: bidSheet }[v.phase](v);
  setSheet(`game ${v.phase}${mine || v.phase === 'end' ? '' : ' idle'}`, v.phase !== 'end' && meRow(v), body);
}
function waitSheet(v) { const w = v.waiting.filter((i) => i !== v.you); return h('div.waiting', h('div.spin'), h('span', w.length ? `等${w.slice(0, 3).map(nameOf).join('、')}${w.length > 3 ? '等人' : ''}決定` : '馬上揭曉')); }
const tipSwitch = (k, on, set) => h('label.tipsw', icon(k), h('span', h('b', TIPS[k].name), h('small', TIPS[k].line)), h('input', { type: 'checkbox', role: 'switch', checked: on, onchange: (e) => { sfx.tap(); set(e.target.checked); } }));
const tipChips = (v) => v.me.tips.length > 0 && h('div.tipchips', v.me.tips.map((t) => h('button', { onclick: () => toast([icon(t), h('span', `${TIPS[t].name}：${TIPS[t].line}`)], { ms: 4000 }) }, icon(t), TIPS[t].name)));

/** 小螢幕的地圖放不下市價，改放在紙板上 */
const priceRow = (v) => small() && h('div.prices', h('span', '市價'), GOOD_IDS.map((g) => h(`span.pr${v.hot === g ? '.hot' : ''}`, img(g, '', GOODS[g].name), h('b', v.price[g]))));
function planSheet(v) {
  const id = S.sel, me = v.players[v.you];
  if (!id) return [h('div.ask0', h('b', `${BEATS[v.beat]}要去哪裡？`), h('span', small() ? '點地圖上的地方，大家同時出發。' : '點地圖上的地方。大家同時出發，猜猜誰會跟你撞在一起。')), priceRow(v), tipChips(v)];
  const p = PLACES[id], cost = v.me.goes[id], stay = id === me.at, canRide = v.me.tips.includes('carriage'), ride = S.ride && canRide;
  const g = id === 'palace' ? { want: v.palace, lamps: 3, coins: 2 } : v.guests.find((q) => q.at === id);
  const miss = g ? lacking(me.goods, g.want) : 0;
  const ok = cost !== undefined || ride;
  return [h('div.dest', h('div', h('b.nm', p.name), h('p', p.line)), h('span.fare', stay ? '留在原地' : ride ? '免費' : cost === undefined ? (v.sky === 'fog' ? '渡輪停駛' : '車錢不夠') : cost ? [icon('coin'), `${cost}`] : '走路就到')),
    g && h('div.order', g.look ? img(g.look, 'fc') : icon('crown'), wantRow(g.want, me.goods), h('span', miss ? `還缺 ${miss} 件` : '可以交貨'), h('span.lp', icon('lamp'), `${g.lamps}`)),
    id === 'bazaar' && priceRow(v),
    v.cat === id && !stay && h('div.order', icon('cat', 'catty'), h('span', '貓咪在這裡，跟著牠能找到 2 元')),
    canRide && !stay && tipSwitch('carriage', ride, (x) => { S.ride = x; renderSheet(); }),
    h('div.stick', btn('walk', stay ? '留在這裡' : '出發', () => send({ type: 'go', to: id, tip: ride ? 'carriage' : undefined }), 'main wide', { disabled: !ok }))];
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
  const flip = (k, on) => { on ? d.tips.add(k) : d.tips.delete(k); again(); };
  const out = [h('div.dest', h('div', h('b.nm', p.name), h('p', p.line)))], w = v.here;
  let label = '離開', what0 = [];
  let left = { ...me.goods };
  if (w) {
    const miss = lacking(me.goods, w.want), friend = T.includes('friend') && miss === 1, can = !miss || (friend && d.tips.has('friend'));
    if (!can) d.serve = false;
    out.push(h('div.order.big', wantRow(w.want, me.goods), h('span.lp', icon('lamp'), w.lamps), h('span.lp', icon('coin'), w.coins), can ? h('label.tick', '交貨', h('input', { type: 'checkbox', role: 'switch', checked: d.serve, onchange: (e) => { d.serve = e.target.checked; sfx.tap(); again(); } })) : h('span.dim', `還缺 ${miss} 件`)));
    if (friend) out.push(tipSwitch('friend', d.tips.has('friend'), (x) => { if (x) d.serve = true; flip('friend', x); }));
    if (d.serve) { what0.push('交貨'); for (const g of GOOD_IDS) left[g] = Math.max(0, left[g] - w.want[g]); }
  }
  const room = v.me.cap - total(left), purse = me.coins + (d.serve ? w.coins : 0);
  if (p.kind === 'source') {
    const here = v.players.filter((q) => q.at === at).length, early = d.tips.has('early'), free = me.tools.includes('helper') || early, share = early ? v.stock[p.good] : Math.floor(v.stock[p.good] / here);
    const most = Math.max(0, Math.min(v.stock[p.good], room, free ? 99 : purse)); d.take = clamp(d.take, 0, most);
    out.push(h('div.take', img(p.good), h('div', h('b', `${GOODS[p.good].name} ${v.stock[p.good]} ${GOODS[p.good].unit}`), h('p', here > 1 && !early ? `這裡有 ${here} 人，都要拿的話每人 ${share} ${GOODS[p.good].unit}` : '全都是你的')), stepper(d.take, 0, most, (n) => { d.take = n; again(); })));
    if (room <= 0) out.push(h('p.dim', '推車滿了'));
    if (T.includes('early')) out.push(tipSwitch('early', early, (x) => flip('early', x)));
    if (d.take) what0.push(free ? `拿 ${d.take} ${GOODS[p.good].unit}` : d.take > share ? `最多拿 ${d.take} ${GOODS[p.good].unit}，每${GOODS[p.good].unit} 1 元` : `買 ${d.take} ${GOODS[p.good].unit}，付 ${d.take} 元`);
  } else if (p.kind === 'sell') {
    const plus = (me.tools.includes('sign') ? 1 : 0) + (d.tips.has('tongue') ? 2 : 0), rivals = v.players.filter((q, i) => i !== v.you && q.at === at && total(q.goods)).length;
    const own = GOOD_IDS.filter((g) => left[g] > 0); let sum = 0;
    for (const g of GOOD_IDS) { d.sell[g] = Math.min(d.sell[g], left[g]); sum += d.sell[g] * (v.price[g] + plus); }
    if (own.length) out.push(h('div.sells', own.map((g) => h('div.take', img(g), h('div', h('b', GOODS[g].name), h('p', `每件 ${v.price[g] + plus} 元`)), stepper(d.sell[g], 0, left[g], (n) => { d.sell[g] = n; again(); })))), h('div.quick', btn('', '全部賣掉', () => { for (const g of GOOD_IDS) d.sell[g] = left[g]; sfx.pick(); again(); }, 'small'), rivals > 0 && h('small', `旁邊有 ${rivals} 人，賣同一種貨會互相壓價`)));
    else out.push(h('p.dim', '推車裡沒有可以賣的貨'));
    if (T.includes('tongue') && own.length) out.push(tipSwitch('tongue', d.tips.has('tongue'), (x) => flip('tongue', x)));
    if (sum) what0.push(`賣 ${sum} 元`);
  } else if (p.kind === 'shop') {
    const smith = d.tips.has('smith') ? 4 : 0, cost = Math.max(0, v.me.toolPrice - smith), can = purse >= cost; if (!can) d.buy = null;
    out.push(h('p.line', h('span', '每件工具都會點亮一盞燈'), h('span.lp', icon('coin'), `${cost}`)), h('div.shop', TOOL_IDS.map((t) => { const have = me.tools.includes(t); return h('button.tool', { disabled: have || !can, 'aria-pressed': d.buy === t, onclick: () => { d.buy = d.buy === t ? null : t; sfx.pick(); again(); } }, img(t), h('b', TOOLS[t].name), h('small', have ? '已經有了' : TOOLS[t].line)); })));
    if (!can) out.push(h('p.dim', `還差 ${cost - purse} 元`));
    if (T.includes('smith')) out.push(tipSwitch('smith', d.tips.has('smith'), (x) => flip('smith', x)));
    if (d.buy) what0.push(`買${TOOLS[d.buy].name}`);
  } else if (p.kind === 'tips') {
    if (v.me.draw) { out.push(h('p.line', '老闆說了兩個人情，記住一個')); out.push(h('div.shop.two', v.me.draw.map((t) => h('button.tool', { 'aria-pressed': d.pick === t, onclick: () => { d.pick = t; sfx.pick(); again(); } }, icon(t), h('b', TIPS[t].name), h('small', TIPS[t].line))))); what0.push('記住了'); } else out.push(h('p.dim', '你已經有 3 張人情，先用掉再來'));
  }
  out.push(swapBox(v, d));
  if (what0.length) label = what0.join('，');
  out.push(h('div.stick', btn('check', what0.length ? label : '什麼都不做', () => { const s = d.serve; send({ type: 'do', take: p.kind === 'source' ? d.take : undefined, sell: d.sell, buy: d.buy, pick: d.pick, serve: s, tips: [...d.tips] }); }, 'main wide')));
  return out;
}
function stepper(n, min, max, set) { const b = (id, l, k, off) => h('button', { 'aria-label': l, disabled: off, onclick: () => { sfx.tap(); set(k); } }, icon(id)); return h('div.stepper', b('minus', '少一件', n - 1, n <= min), h('b', n), b('plus', '多一件', n + 1, n >= max)); }
/** 面對面換貨 */
function swapBox(v) {
  const me = v.players[v.you], near = v.players.map((_, i) => i).filter((i) => i !== v.you && v.players[i].at === me.at && !v.players[i].done);
  if (!near.length) return null;
  const has = (q, k) => (k === 'coins' ? q.coins >= 3 : q.goods[k] > 0), KS = [...GOOD_IDS, 'coins'];
  const offers = near.filter((i) => v.players[i].offer).map((i) => { const o = v.players[i].offer, ok = has(me, o.get); return h('div.offer', face(i), h('span', '給'), what(o.give), h('span', '換'), what(o.get), h('button.btn.small.main', { disabled: !ok, onclick: () => { sfx.tap(); S.ses.act({ type: 'accept', from: i, ...o }); } }, ok ? '成交' : '你沒有')); });
  const s = (S.swap ??= {});
  const giveable = KS.filter((k) => has(me, k)), wanted = KS.filter((k) => k !== s.give && near.some((i) => has(v.players[i], k)));
  if (!giveable.length) return offers;
  const rowOf = (label, list, key) => h('div.pickrow', h('span', label), list.map((k) => h('button', { 'aria-pressed': s[key] === k, 'aria-label': k === 'coins' ? '3 元' : GOODS[k].name, onclick: () => { s[key] = s[key] === k ? null : k; if (key === 'give' && s.get === k) s.get = null; sfx.tap(); renderSheet(); } }, what(k))));
  return [offers, h('details.swap', { open: S.swapOpen, ontoggle: (e) => { if (S.swapOpen !== e.target.open) { S.swapOpen = e.target.open; frameInset(); } } }, h('summary', icon('swap'), `和${near.map(nameOf).join('、')}換貨`),
    me.offer ? h('div.offer', h('span', '你喊出：'), what(me.offer.give), icon('swap'), what(me.offer.get), btn('x', '收回', () => { sfx.back(); S.ses.act({ type: 'offer' }); }, 'small ghost')) : [rowOf('我給', giveable, 'give'), rowOf('換你', wanted, 'get'), btn('', '喊出來', () => { sfx.offer(); S.ses.act({ type: 'offer', give: s.give, get: s.get }); }, 'small', { disabled: !s.give || !s.get })])];
}

function bidSheet(v) {
  const me = v.players[v.you], lot = LOTS[v.lot]; S.bid = clamp(S.bid, 0, me.coins);
  const num = h('b.bidn', S.bid), go = btn('check', S.bid ? `出 ${S.bid} 元` : '不出價', () => send({ type: 'bid', n: S.bid }), 'main wide');
  const set = (n) => { S.bid = clamp(n, 0, me.coins); num.textContent = S.bid; range.value = S.bid; go.lastChild.textContent = S.bid ? `出 ${S.bid} 元` : '不出價'; };
  const range = h('input', { type: 'range', min: 0, max: me.coins, step: 1, value: S.bid, 'aria-label': '出價', oninput: (e) => { set(+e.target.value); sfx.tap(); } });
  return [h('div.dest', h('div', h('b.nm', lot.name), h('p', lot.line)), h('span.lp.big', icon('lamp'), lot.lamps)), h('p.line', '大家同時出價，最高的人付錢帶走。平手時，燈比較少的人贏。'),
    h('div.bidrow', h('button', { 'aria-label': '少 1 元', onclick: () => { set(S.bid - 1); sfx.tap(); } }, icon('minus')), h('div', icon('coin'), num), h('button', { 'aria-label': '多 1 元', onclick: () => { set(S.bid + 1); sfx.tap(); } }, icon('plus'))), range, h('div.stick', go)];
}
function endSheet(v) {
  const best = (k) => { const m = Math.max(...v.players.map((p) => p.stat[k])); return m > 0 ? v.players.findIndex((p) => p.stat[k] === m) : -1; };
  const TT = [['sold', '最會賣', (n) => `賣了 ${n} 元`], ['served', '客人最愛', (n) => `交了 ${n} 張單`], ['steps', '走最遠', (n) => `走了 ${n} 站`], ['won', '拍賣高手', (n) => `得標 ${n} 次`], ['cats', '貓的朋友', (n) => `遇見貓 ${n} 次`], ['swaps', '最會換', (n) => `換了 ${n} 次`]];
  const honors = new Map(); for (const [k, t, f] of TT) { const i = best(k); if (i >= 0) honors.set(i, [...(honors.get(i) ?? []), [t, f(v.players[i].stat[k])]]); }
  const host = S.lobby?.you === 0 || !S.lobby;
  return [h('ol.rank', v.winner.map((i, r) => { const li = h('li', h('b.no', r + 1), face(i), h('div', h('b', v.players[i].name), h('small', (honors.get(i) ?? []).slice(0, 2).map(([t, d]) => `${t}，${d}`).join('　') || '下次再來')), h('span.lp.big', icon('lamp'), v.players[i].lamps)); li.style.setProperty('--c', COLORS[i]); if (i === v.you) li.className = 'mine'; return li; })), h('div.stick', host ? btn('play', '再玩一局', () => { sfx.go(); S.ses.again(); }, 'main wide') : h('p.dim', '等房主再開一局…'), btn('exit', '離開', leave, 'ghost'))];
}

// ══ 說明與設定 ══
function help() {
  sfx.tap();
  const step = (pic, t, d) => h('div.how', h('div.pic', pic), h('div', h('b', t), h('p', d)));
  openModal('help', h('h2', '怎麼玩'), h('p.lead', '你剛在伊斯坦堡開店。每天走三個地方，最先點亮足夠的燈就獲勝。'),
    step(icon('walk'), '大家同時出發', '走一站免費，遠一點要付車錢。選好才揭曉，到了才知道會遇見誰。'),
    step(img('rug'), '進貨', '去海港、花磚窯、玫瑰園、駱駝驛站拿貨，每件 1 元。同時到的人平分。'),
    step(img('flower'), '交貨點燈', '客人站在地圖上，湊齊想要的貨送過去就點亮燈。兩人都到，燈少的人先交。'),
    step(icon('coin'), '賣貨和買工具', '大市集可以換錢，燈匠街買一件工具也點亮一盞燈。'),
    step(icon('swap'), '面對面換貨', '在同一個地方遇到，可以開口交換，直接用視訊講價。'),
    step(icon('night'), '晚上拍賣', '每晚秘密出價，標下一盞老燈。'),
    step(icon('cat', 'catty'), '跟著貓走', '先走到貓咪身邊的人會找到 2 元。'));
}
function settings() {
  sfx.tap();
  const sw = (k, ic, label, note) => h('label.row', icon(ic), h('span', label), note && h('small', note), h('input', { type: 'checkbox', role: 'switch', checked: store[k], onchange: (e) => { store[k] = e.target.checked; snd.wake(); snd.applySound(); world.setSave(store.save); sfx.tap(); buzz(20); } }));
  openModal('set', h('h2', '設定'), sw('music', 'note', '音樂', S.calls?.mic ? '開麥克風時自動停下' : ''), sw('sound', 'play', '音效'), sw('voice', 'tongue', '旁白', '用裝置的聲音念出大事'), touch && navigator.vibrate && sw('buzz', 'bell', '震動', '輪到你和點燈時'), sw('save', 'battery', '省電', '畫面簡單一點，手機比較不燙'),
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
