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
import { EMOTES } from './room.js';
import { advance, capacity, lacking, toolPrice, total, victim } from './engine.js';
import { GOODS, GOOD_IDS, PLACES, PLACE_IDS, TOOLS, TOOL_IDS, SKILLS, SKIES, LOTS, MODES, MODE_IDS, LOOKS, LOOK_IDS, COLORS, MAX, T } from './data.js';

const $ = (s) => document.querySelector(s);
const ui = $('#ui');
const world = new World($('#view'));
const S = { screen: 'home', ses: null, lobby: null, view: null, shown: null, queue: [], busy: false, sent: false, bid: 0, tapped: null, calls: null, peerId: null, streams: new Map(), peers: [], off: [], left: null, status: '', bids: null };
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
document.addEventListener('visibilitychange', () => { stayAwake(); halt(); });
/** 自己玩的時候，打開選單或切到別的程式就暫停 */
function halt() { S.paused = !!S.ses?.pause && (document.hidden || !!modalKey); S.ses?.pause?.(S.paused); }
const fullscreen = () => { document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen({ navigationUI: 'hide' }).catch(() => {}); };
for (const k of ['pins', 'tags', 'top', 'sheet', 'toasts', 'title', 'fade', 'modal']) { L[k] = h(`div.${k}`); ui.append(L[k]); }
L.toasts.setAttribute('role', 'status');
let modalKey = null;
function openModal(key, ...kids) { modalKey = key; L.modal.replaceChildren(h('div.back', { onclick: closeModal }), h('div.card', { role: 'dialog', 'aria-modal': 'true' }, rnd('x', '關閉', closeModal, 'close'), ...kids)); L.modal.classList.add('on'); halt(); }
function closeModal() { if (!modalKey) return; modalKey = null; L.modal.classList.remove('on'); halt(); sfx.back(); }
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
  const codeIn = h('input', { id: 'code', inputmode: 'numeric', maxlength: 4, placeholder: '4 位數房號', 'aria-label': '4 位數房號', oninput: (e) => { if (validCode(e.target.value.trim())) join(e.target.value.trim()); } });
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
    const gone = L.sheet.classList.contains('gone'), hud = L.sheet.classList.contains('hud');
    world.inset.right = land && !gone && !hud ? r.width + 12 : 0;
    world.inset.bottom = gone || (land && !hud) ? 0 : land ? L.sheet.querySelector('.dock').getBoundingClientRect().height + 14 : r.height;
    world.inset.top = land ? 56 : up;
  });
}
let wasSmall = small();
addEventListener('resize', () => { for (const p of pins) p.w = 0; if (wasSmall !== small()) { wasSmall = small(); if (S.shown) paintPins(S.shown); } frameInset(); });

const profile = () => ({ name: store.name, look: store.look });
function begin(make) {
  snd.wake(); sfx.go();
  S.queue = []; S.run = (S.run ?? 0) + 1; S.busy = false; S.view = S.shown = S.lobby = null; S.status = ''; litBy = [];
  world.clearLamps();
  S.ses?.close();
  S.ses = make({ profile: profile(), onMsg, onStatus, onPeer });
}
function solo() { begin(({ profile: p }) => new LocalSession(onMsg, p)); }
function create() { begin((o) => new HostSession({ ...o, code: newCode() })); }
function join(code) { if (!validCode(code)) { toast('房號是 4 位數字'); $('#code')?.focus(); return; } sessionStorage.setItem('ist-join', code); begin((o) => new GuestSession({ ...o, code })); }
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
    if (!m.playing) { S.view = S.shown = null; S.queue = []; S.run = (S.run ?? 0) + 1; S.busy = false; if (S.screen !== 'lobby') fade(showLobby); else renderLobby(); }
  } else if (m.k === 'game') {
    setPeers(m.peers, S.lobby?.set.together); S.off = m.off;
    onGame(m);
  } else if (m.k === 'sig') S.calls?.signalIn(m.from, m.d);
  else if (m.k === 'emote') emote(m.seat, m.e);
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
    h('label.row', icon('micoff'), h('span', '大家坐在一起，不用通話'), h('input', { type: 'checkbox', role: 'switch', checked: m.set.together, disabled: !host, onchange: (e) => { sfx.tap(); S.ses.configure({ together: e.target.checked }); } })));
}
function renderLobby() {
  const m = S.lobby; if (!m || S.screen !== 'lobby') return;
  const host = m.you === 0, solo = !m.code;
  world.setPeople(m.members.map((x, i) => ({ key: `${x.look}${i}`, look: x.look, lamps: Math.min(9, x.stars) })));
  renderTop(); makeTags(m.members.map((x, i) => i));
  const set = (o) => { sfx.tap(); S.ses.configure(o); }, count = m.size;
  if (modalKey === 'more') more();
  setSheet('lobby',
    !solo && h('div.room', h('b', m.code), btn('users', '邀請', showQr, 'small main')),
    h('div.modes', MODE_IDS.map((k) => h('button.mode', { 'aria-pressed': m.set.mode === k, disabled: !host, onclick: () => set({ mode: k }) }, h('b', MODES[k].name), h('span.lp', icon('clear'), `${MODES[k].days} 天`)))),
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
    if (!day.firstChild) day.append(h('b.clock'), h('button.sky', { onclick: () => S.shown && toast([icon(S.shown.sky), h('span', skyLine(S.shown))]) }));
    const sky = day.lastChild, on = v.sky !== 'clear' && v.phase !== 'end'; sky.hidden = !on; if (on && sky.dataset.k !== v.sky) { sky.dataset.k = v.sky; sky.replaceChildren(icon(v.sky)); }
    const top = Math.max(...list.map((p) => p.lamps)), els = L.top.querySelectorAll('.p');
    list.forEach((p, i) => { const el = els[i], k = `${p.lamps}`, s = el.querySelector('.s'); if (s.dataset.k !== k) { if (s.dataset.k !== undefined) { s.classList.remove('bump'); void s.offsetWidth; s.classList.add('bump'); } s.dataset.k = k; s.replaceChildren(icon('lamp'), h('b', p.lamps)); } el.classList.toggle('lead', top > 0 && p.lamps === top); el.classList.toggle('done', v.phase === 'bid' && p.done); el.classList.toggle('off', !!S.off[i] && i < (S.lobby?.members.length ?? 0)); });
  } else day.replaceChildren();
}
const skyLine = (v) => (v.sky === 'craze' ? `${GOODS[v.hot].name}漲價` : SKIES[v.sky].line);
function paintCall(k, on) { const b = L.top.querySelector(`.${k}`); if (!b) return; b.classList.toggle('on', !!on); b.firstChild.innerHTML = svg(on ? k : `${k}off`); b.setAttribute('aria-pressed', !!on); }
function emotes() { openModal('emo', h('div.emos', EMOTES.map((e) => h('button', { onclick: () => { S.ses.emote(e); modalKey = null; L.modal.classList.remove('on'); } }, e)))); }
function person(i) {
  sfx.tap();
  const v = S.shown, p = v?.players[i], m = S.lobby?.members[i];
  if (!p && !m) return;
  const host = S.lobby?.you === 0 && !v && i > 0;
  openModal('person', h('div.who', face(i, true, 'xl'), h('h2', p?.name ?? m.name)),
    p && h('div.nums', h('span', icon('lamp'), h('b', p.lamps)), h('span', icon('coin'), h('b', p.coins))),
    p && h('div.goods', total(p.goods) ? GOOD_IDS.flatMap((g) => Array(p.goods[g]).fill(0).map(() => img(g, '', GOODS[g].name))) : h('p.dim', '推車是空的')),
    p?.tools.length ? h('div.tools', p.tools.map((t) => h('div.tool', img(t), h('b', TOOLS[t].name)))) : null,
    host && btn('exit', '請他離開', () => { S.ses.kick(i); closeModal(); }, 'ghost'));
  bindVideos();
}

// ══ 遊戲：即時的一天 ══
let litBy = [], youMark = null;
const me = () => S.shown?.players[S.shown.you];
const open = () => S.shown?.phase === 'run';
/** 房主送來最新狀態。白天直接套用；日出、拍賣、結局要演的排隊一段一段演。 */
function onGame(m) {
  const v = m.view, first = S.screen !== 'game';
  S.view = v;
  if (first) { S.shown = v; S.queue = []; jobs(() => enter(v)); return; }
  const was = S.shown; S.shown = v;
  if (was.phase !== v.phase) { S.sent = false; S.bid = 0; S.tapped = null; }
  for (const e of m.events) { if (SCENES[e.t]) jobs(() => SCENES[e.t](e, v)); else FX[e.t]?.(e, v, was); }
  if (['run', 'ready'].includes(v.phase) && world.stage === 'town') world.setTown(v, { keep: true });
  refresh();
}
async function jobs(fn) {
  S.queue.push(fn); if (S.busy) return;
  S.busy = true; const run = S.run ?? 0;
  while (S.queue.length && run === (S.run ?? 0)) { rush = document.hidden; try { await S.queue.shift()(); } catch (e) { console.error(e); } }
  if (run !== (S.run ?? 0)) return;
  S.busy = false; if (S.screen === 'game') refresh(true);
}
async function enter(v) {
  S.screen = 'game'; document.body.dataset.screen = 'game'; closeModal(); stayAwake(); world.gen++; world.dropLot(); litBy = [];
  await fade(() => { renderTop(true); makePins(); syncLamps(v); if (['run', 'ready'].includes(v.phase)) toCity(v); else toPlaza(v); });
  if (v.phase === 'ready') await SCENES.day({ day: v.day, sky: v.sky }, v, true);
}
function toCity(v) { world.dropLot(); world.zoom = 1; world.setTown(v); world.showChase(true); mood(v, true); makeTags([]); snd.setSong('plaza'); snd.setAir('sea'); S.hud = null; }
function toPlaza(v) { plazaPeople(v); world.showPlaza(); world.setMood('night', true); makeTags(v.players.map((_, i) => i)); snd.setSong('vote'); snd.setAir('plaza'); if (v.phase === 'bid') world.raiseLot(v.lot); }
function hideSheet() { S.hud = null; L.sheet.classList.add('gone'); frameInset(); }
/** 天色跟著時間走：早上、白天、黃昏 */
function mood(v, snap = false) { world.weather = v.sky; const k = v.phase === 'ready' ? 1 : v.left / T.day; world.setMood(k < 0.34 ? 'dusk' : v.sky === 'fog' ? 'fog' : v.sky === 'rain' ? 'rain' : k > 0.8 ? 'dawn' : 'day', snap); }
function glow(i, n, at, quiet) { litBy[i] = (litBy[i] ?? 0) + n; for (let k = 0; k < n; k++) world.lightLamp(i, at, quiet); }
function syncLamps(v) { v.players.forEach((p, i) => { const n = p.lamps - (litBy[i] ?? 0); if (n > 0) for (let k = 0; k < n; k++) glow(i, 1, PLACE_IDS[(k * 3 + i) % 8], true); }); }
function plazaPeople(v, lamps = v.players.map((p) => p.lamps)) { world.setPeople(v.players.map((p, i) => ({ key: `g${i}${p.look}`, look: p.look, lamps: Math.min(12, Math.ceil(lamps[i] / 3)) }))); }
const pop = (i, kids, cls = '') => float(world.head(i), kids, cls);

/** 白天發生的事，馬上演 */
const FX = {
  open() { sfx.day(); buzz(40); title('開市', '', { ms: 1000 }); },
  take(e, v) { world.toss(e.good, world.spot(e.at, 2.6, 0.5, -1.9), world.cartAt(e.i), 1); if (e.i === v.you) { sfx.take(); buzz(8); } },
  sell(e, v) {
    for (const g of GOOD_IDS) for (let n = 0; n < e.goods[g]; n++) world.toss(g, world.cartAt(e.i), world.spot(e.at, 0, 1.4, -2.6), 1);
    if (e.i !== v.you) return; sfx.coins(); buzz(20); pop(e.i, [icon('coin'), `+${e.coins}`]);
  },
  serve(e, v, was) {
    const mine = e.i === v.you, to = e.id ? world.spot(e.at, 3.1, 1, -0.5) : world.spot(e.at, 0, 1.4, -2.8);
    for (const g of GOOD_IDS) for (let n = 0; n < e.want[g]; n++) world.toss(g, world.cartAt(e.i), to, 1);
    if (e.id) world.guests.get(e.id)?.folk.play('cheer');
    world.act(e.i, 'cheer'); glow(e.i, Math.min(3, e.lamps), e.at, !mine); litBy[e.i] += Math.max(0, e.lamps - 3);
    if (mine) { sfx.lamp(); buzz([30, 40, 60]); world.shake = 0.12 * Math.min(3, e.lamps); pop(e.i, [icon('lamp'), `+${e.lamps}`], 'big'); if (e.combo > 1) title(`連送 ${e.combo} 單`, '', { ms: 1100, cls: 'lit small' }); return; }
    sfx.other(); toast([face(e.i), h('b', `+${e.lamps}`), icon('lamp')], { color: COLORS[e.i], ms: 2000 });
    // 正要送過去的單被別人搶先
    const p = was.players[was.you]; if (goal(p) === e.at && !lacking(p.goods, e.want)) { sfx.sad(); buzz([60, 30, 60]); world.act(v.you, 'sad'); pop(v.you, ['被搶先了'], 'bad'); }
  },
  buy(e, v) { const mine = e.i === v.you; glow(e.i, e.lamps, e.at, !mine); if (mine) { sfx.tool(); buzz(40); pop(e.i, [icon('lamp'), `+${e.lamps}`], 'big'); toast([img(e.tool), h('span', TOOLS[e.tool].line)]); } else toast([face(e.i), img(e.tool), h('b', `+${e.lamps}`), icon('lamp')], { color: COLORS[e.i], ms: 2000 }); },
  rob(e, v) {
    world.toss(e.good, world.cartAt(e.j), world.cartAt(e.i), 1); world.act(e.i, 'grab'); world.act(e.j, 'shock');
    if (e.i === v.you) { sfx.swap(); buzz([20, 30, 20]); pop(e.i, [img(e.good), '到手'], 'big'); }
    if (e.j === v.you) { sfx.sad(); buzz([80, 40, 80]); world.shake = 0.4; pop(e.j, [img(e.good), '被搶了'], 'bad'); toast([face(e.i), h('span', `${nameOf(e.i)}順走你的`), img(e.good)], { color: COLORS[e.i] }); }
  },
  sip(e, v) { if (e.i === v.you) { sfx.tip(); buzz(20); toast([icon(e.k), h('span', SKILLS[e.k].line)]); } },
  skill(e, v) {
    if (e.k === 'dash') world.act(e.i, 'hop');
    if (e.k === 'spice') { world.act(e.j, 'shiver'); world.fx.burst(world.walkerAt(e.j, 1.6), { n: 40, color: ['#e8543c', '#ffb83d', '#8c4a2c'], speed: 2.4, size: 0.3, life: 1.6 }); if (e.j === v.you) { sfx.sad(); buzz(120); pop(e.j, ['哈啾！'], 'bad'); } else if (e.i === v.you) { sfx.offer(); pop(e.j, ['哈啾！'], 'big'); } }
    if (e.i === v.you && e.k !== 'spice') { sfx.go(); buzz(20); pop(e.i, [icon(e.k)], 'big'); }
  },
  gold(e) { sfx.turn(); sfx.firework(); buzz([30, 50, 30]); world.fx.burst(world.spot(e.at, 3, 3, 0), { n: 60, color: ['#ffd27a', '#fff0c8'], speed: 4, size: 0.4, life: 1.6 }); title('大單來了', '', { ms: 1500, cls: 'lit' }); },
};
/** 要停下來演的橋段 */
const SCENES = {
  async day(e, v, here = false) {
    if (!here && world.stage !== 'town') await fade(() => toCity(v));
    renderTop(); refresh(true);
    title(v.days > 1 ? `第 ${e.day} 天` : '千燈市集', e.sky === 'clear' ? '' : skyLine(v), { ms: 2300 }); say(`第${e.day}天`);
    if (e.sky === 'feast' || e.sky === 'fleet') world.fireworks(3, wait, sfx.firework);
    await wait(500);
  },
  async sunset(e, v) {
    hideSheet(); sfx.sunset(); buzz(60); title('收攤', '', { ms: 1200 }); await wait(1000);
    await fade(() => { syncLamps(v); toPlaza(v); }); renderTop(); title('夜市拍賣', '', { ms: 1300 }); say('夜市拍賣'); await wait(300);
  },
  async auction(e, v) {
    hideSheet(); S.bids = {}; const all = v.players.map((_, k) => k), order = [...all].sort((a, b) => e.bids[a] - e.bids[b]);
    for (const i of order) { S.bids[i] = e.bids[i]; sfx.bid(); world.act(i, e.bids[i] ? 'raise' : 'sad'); makeTags(all); await wait(380); }
    if (e.win === null) { sfx.sad(); title('沒有人出價', '', { ms: 1500 }); await world.giveLot(-1, wait); } else {
      sfx.roll(); await wait(1300); sfx.gavel(); buzz(45); S.won = e.win; makeTags(all);
      title(e.win === v.you ? '你得標了' : `${nameOf(e.win)}得標`, '', { ms: 1700, cls: e.win === v.you ? 'lit' : '' });
      await world.giveLot(e.win, wait); sfx.lamp(); syncLamps(v); plazaPeople(v); renderTop();
    }
    S.won = null; S.bids = null;
  },
  async end(e, v) {
    S.shown = v; renderTop(); makeTags([]); hideSheet(); plazaPeople(v); if (world.stage !== 'plaza') toPlaza(v);
    const w = e.rank[0]; snd.setSong('plaza'); sfx.win(); buzz([40, 60, 40, 60, 120]);
    title(w === v.you ? '你贏了' : `${nameOf(w)}贏了`, '', { ms: 3400, cls: 'lit' }); say(`${v.players[w].name}獲勝`);
    world.zoomOn(w); world.act(w, 'cheer', true); world.fireworks(14, (ms) => new Promise((r) => setTimeout(r, ms)), sfx.firework);
    await wait(3400); world.zoomOn(null);
  },
};
function float(p, kids, cls = '') { if (!p) return; const f = h('div.float', kids); f.className = `float ${cls}`; f.style.left = `${p.x}px`; f.style.top = `${p.y}px`; ui.append(f); setTimeout(() => f.remove(), 1600); }

// ══ 地圖上的地名牌與頭上的名牌 ══
function makePins() { pins = PLACE_IDS.map((id) => { const b = h('button.pin', { onpointerdown: (e) => { e.preventDefault(); run(id); }, onclick: (e) => { if (!e.detail) run(id); } }); b.dataset.at = id; return { id, b, key: '' }; }); youMark = h('div.youmark'); L.pins.replaceChildren(youMark, ...pins.map((p) => p.b)); }
const wantRow = (want, have) => { const left = { ...have }; return h('span.want', GOOD_IDS.flatMap((g) => Array(want[g]).fill(0).map(() => { const ok = have && left[g]-- > 0; const e = img(g, '', GOODS[g].name); return h(`span.g${ok ? '.ok' : ''}`, e, ok && icon('check')); }))); };
/** 每個地方一個圖示：產地是貨，其他是能做的事 */
const badge = (id) => PLACES[id].good ? img(PLACES[id].good) : icon({ bazaar: 'coin', lamps: 'smith', palace: 'crown', cafe: 'cup' }[id]);
const goal = (p) => p.path.at(-1) ?? p.seg?.[1] ?? p.at;
/** 有變化才重畫，按鈕才不會在手指底下換掉 */
function paintPins(v) {
  const p = me(), to = S.tapped ?? goal(p);
  for (const pin of pins) {
    const { id, b } = pin, g = id === 'palace' ? { want: v.palace } : v.guests.find((q) => q.at === id), key = JSON.stringify([g?.id, g?.want, g?.gold, g ? GOOD_IDS.map((k) => Math.min(p.goods[k], g.want[k])) : 0, PLACES[id].good ? v.stock[PLACES[id].good] : 0]);
    if (key !== pin.key) {
      pin.key = key; pin.w = 0;
      b.replaceChildren(h('span.dot', badge(id), PLACES[id].good && h('i.n', v.stock[PLACES[id].good])), g ? h(`span.ask${!lacking(p.goods, g.want) ? '.ready' : ''}${g.gold ? '.gold' : ''}`, wantRow(g.want, p.goods), g.max && h('i.bar')) : '');
      b.setAttribute('aria-label', PLACES[id].name);
    }
    pin.guest = g?.max ? g : null; b.classList.toggle('sel', to === id);
  }
}
function makeTags(seats) {
  const src = S.screen === 'lobby' ? S.lobby?.members : S.shown?.players;
  tags = seats.map((i) => {
    const q = src?.[i]; if (!q) return null;
    const bid = S.bids?.[i], el = h('div.tag', { 'data-face': i }, bid !== undefined ? h('b.offer-n', icon('coin'), `${bid}`) : null, S.screen === 'lobby' ? h('span', i === mySeat() ? '你' : q.name) : null);
    el.style.setProperty('--c', COLORS[i]); if (S.won === i) el.classList.add('won');
    return { el, at: () => world.head(i) };
  }).filter(Boolean);
  L.tags.replaceChildren(...tags.map((t) => t.el));
}
const put = (el, p) => { const on = p && p.z < 1; el.style.display = on ? '' : 'none'; if (on) el.style.transform = `translate(${p.x.toFixed(1)}px,${p.y.toFixed(1)}px)`; };
let secs = null;
world.onFrame = () => {
  const map = world.view === 'chase' && S.screen === 'game', v = S.shown;
  L.pins.classList.toggle('on', map); L.tags.classList.toggle('on', !map);
  if (map) {
    // 名牌互相讓開，不會疊在一起
    const R = innerWidth - world.inset.right, up = world.inset.top + 6, low = innerHeight - Math.max(world.inset.bottom, 8);
    // 看不到的地方，名牌貼在畫面邊緣，點了一樣會跑過去
    const qs = pins.map((p) => { const q = world.pin(p.id); if (!p.w) { p.w = Math.max(...[...p.b.children].map((c) => c.getBoundingClientRect().width)) + 5; p.h = p.b.getBoundingClientRect().height + 4; } const x = q.x, y = q.y; q.x = clamp(x, p.w / 2 + 3, R - p.w / 2 - 3); q.y = clamp(y, up, low - p.h); q.edge = Math.abs(q.x - x) > 30 || Math.abs(q.y - y) > 30; return q; });
    for (let n = 0; n < 14; n++) for (let i = 0; i < qs.length; i++) { const a = qs[i], A = pins[i]; for (let j = i + 1; j < qs.length; j++) { const b = qs[j], B = pins[j], ox = (A.w + B.w) / 2 - Math.abs(a.x - b.x), ay = a.y + A.h / 2, by = b.y + B.h / 2, oy = (A.h + B.h) / 2 - Math.abs(ay - by); if (ox <= 0 || oy <= 0) continue; const side = a.edge || b.edge; if (!side && ox < oy * 1.4) { const d = (ox / 2) * (a.x < b.x ? -1 : 1); a.x += d; b.x -= d; } else { const d = (oy / 2) * (ay < by ? -1 : 1); a.y += d; b.y -= d; } } a.x = clamp(a.x, A.w / 2 + 3, R - A.w / 2 - 3); a.y = clamp(a.y, up, low - A.h); }
    const y = world.head(v.you); youMark.hidden = !y; if (y) put(youMark, y);
    pins.forEach((p, i) => { const q = qs[i], g = p.guest; q.z = 0; put(p.b, q); p.b.classList.toggle('edge', q.edge); if (g) { const k = clamp(g.ttl / g.max, 0, 1), el = p.b.querySelector('.bar'); if (el) el.style.transform = `scaleX(${k.toFixed(3)})`; p.b.classList.toggle('late', k < 0.25); } });
  }
  else for (const t of tags) { const q = t.at(); if (q) q.x = clamp(q.x, t.pad ?? 34, innerWidth - world.inset.right - (t.pad ?? 34)); put(t.el, q); }
  if (!v || S.screen !== 'game') return;
  if (['run', 'ready', 'bid'].includes(v.phase)) { const n = Math.max(0, Math.ceil(v.left)); if (n !== secs) { secs = n; const c = L.top.querySelector('.clock'); if (c) { c.textContent = v.phase === 'ready' ? '' : n; c.classList.toggle('hurry', v.phase !== 'ready' && n <= 10); } if (v.phase === 'ready' && n <= 3 && n > 0) { sfx.tick(); title(`${n}`, '', { ms: 800 }); } else if (v.phase !== 'ready' && n <= 5 && n > 0) sfx.tick(); if (n % 5 === 0 && v.phase === 'run') mood(v); } }
  else if (secs !== null) { secs = null; const c = L.top.querySelector('.clock'); if (c) c.textContent = ''; }
  if (v.phase === 'run') { const j = victim(v.players, v.you); if (j !== S.prey) { S.prey = j; paintGrab(); } const cd = L.sheet.querySelector('.grab'); if (cd) cd.style.setProperty('--cd', clamp(me().cd / T.rob, 0, 1)); }
};
/** 兩次消息之間，自己先往前算，畫面才會順 */
world.onStep = (dt) => {
  const v = S.shown; if (!v || S.screen !== 'game' || S.paused) return;
  if (v.phase !== 'end') v.left = Math.max(0, v.left - dt);
  if (v.phase === 'run') { for (const p of v.players) advance(p, dt, v.sky); for (const g of v.guests) g.ttl -= dt; }
  if (world.stage === 'town') world.follow(v.players);
};

// ══ 下方：推車、絕招、順手牽羊 ══
function run(id) { const v = S.shown; if (!v || !['run', 'ready'].includes(v.phase)) return; sfx.pick(); buzz(10); S.tapped = id; clearTimeout(S.tapT); S.tapT = setTimeout(() => { S.tapped = null; }, 700); S.ses.act({ type: 'go', to: id }); paintPins(v); if (store.hints < 1) { store.hints = 1; S.hud = null; refresh(); } }
const HINTS = ['點一個圖示，馬上跑過去', '湊齊泡泡裡的貨，送過去點燈', '靠近對手，按手掌順走他的貨'];
function paintGrab() { const b = L.sheet.querySelector('.grab'); if (!b) return; const on = S.prey >= 0; b.classList.toggle('hot', on); b.disabled = !on; b.replaceChildren(on ? img(look(S.prey)) : '', icon('grab')); if (on) buzz(12); }
function refresh(force = false) {
  const v = S.shown; if (!v || S.screen !== 'game') return;
  renderTop();
  if (['run', 'ready'].includes(v.phase)) {
    if (world.stage !== 'town') return;
    paintPins(v);
    const p = me(), cap = capacity(p), shop = p.at === 'lamps' && v.phase === 'run' && p.tools.length < TOOL_IDS.length, price = toolPrice(p);
    if (store.hints === 1 && p.lamps > 0) store.hints = 2; if (store.hints === 2 && p.cd > 0) store.hints = 3;
    const key = JSON.stringify([p.goods, p.coins, p.skill, p.lucky, p.tools, shop, store.hints, cap]);
    if (key === S.hud && !force) return; S.hud = key;
    const bag = GOOD_IDS.flatMap((g) => Array(p.goods[g]).fill(g)), had = { ...S.had }; S.had = { ...p.goods };
    setSheet('hud', !shop && store.hints < HINTS.length && h('p.tipline', HINTS[store.hints]),
      shop && h('div.shop', TOOL_IDS.map((t) => { const own = p.tools.includes(t); return h('button.tool', { disabled: own || p.coins < price, 'aria-label': TOOLS[t].name, onclick: () => S.ses.act({ type: 'buy', tool: t }) }, img(t), own ? icon('check') : h('span.lp', icon('coin'), price)); })),
      h('div.dock', h('div.bag', h('span.lp', icon('coin'), h('b', p.coins)), h('div.slots', Array.from({ length: cap }, (_, i) => h('span', bag[i] && img(bag[i], (had[bag[i]] = (had[bag[i]] ?? 0) - 1) < 0 ? 'new' : '', GOODS[bag[i]].name))))),
        h('button.act.skill', { disabled: !p.skill, 'aria-label': p.skill ? SKILLS[p.skill].name : '絕招', onclick: () => S.ses.act({ type: 'skill' }) }, icon(p.skill ?? 'cup')),
        h('button.act.grab', { disabled: true, 'aria-label': '順走對手的貨', onclick: () => S.ses.act({ type: 'rob' }) })));
    paintGrab(); return;
  }
  if (S.busy) return;
  if (v.phase === 'bid') { if (!S.hud || force) { S.hud = 'bid'; const p = me(); setSheet(`bid${p.done || S.sent ? ' idle' : ''}`, p.done || S.sent ? h('div.waiting', h('div.spin'), '等大家出價') : bidSheet(v)); } else if ((me().done || S.sent) && !L.sheet.classList.contains('idle')) { S.hud = null; refresh(); } }
  else if (v.phase === 'end' && S.hud !== 'end') { S.hud = 'end'; setSheet('game end', endSheet(v)); }
}
const main = (kids, fn, disabled = false) => h('button.btn.main.wide', { onclick: fn, disabled }, kids);
function send(a) { if (S.sent) return; S.sent = true; sfx.go(); S.ses.act(a); S.hud = null; refresh(); }

function bidSheet(v) {
  const me = v.players[v.you], lot = LOTS[v.lot]; S.bid = clamp(S.bid, 0, me.coins);
  const num = h('b.bidn', S.bid), go = main('出價', () => send({ type: 'bid', n: S.bid }));
  const set = (n) => { S.bid = clamp(n, 0, me.coins); num.textContent = S.bid; range.value = S.bid; go.textContent = S.bid ? '出價' : '跳過'; };
  const range = h('input', { type: 'range', min: 0, max: me.coins, step: 1, value: S.bid, 'aria-label': '出價', oninput: (e) => { set(+e.target.value); sfx.tap(); } });
  if (!S.bid) go.textContent = '跳過';
  return [h('div.dest', h('span.lp.big', icon('coin'), me.coins), h('span.lp.big', icon('lamp'), `+${lot.lamps}`, lot.tip && icon('friend'))),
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
  openModal('help', step(icon('walk'), '點圖示就跑過去', '站在產地會自動裝貨'), step(img('flower'), '湊齊泡泡裡的貨', '第一個送到的人點亮燈'), step(icon('grab'), '靠近就能順走貨', '也小心別人靠近你'), step(img('pony'), '賣貨換錢，買工具', '跑更快、載更多'), step(icon('lamp'), '燈最多的人贏', '每晚還能競標老燈'));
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
