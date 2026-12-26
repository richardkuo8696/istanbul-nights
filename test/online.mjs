// 三個人真的連線玩：先執行 npm run build 與 npm run broker，再 node test/online.mjs [截圖前綴]
import { chromium } from 'playwright-core';
import { preview } from 'vite';
import assert from 'node:assert/strict';
const shots = process.argv[2];
const site = await preview({ preview: { port: 5310, host: '127.0.0.1' } }), URL0 = 'http://127.0.0.1:5310/?peer=9001';
const browser = await chromium.launch({ executablePath: process.env.CHROME ?? '/opt/pw-browsers/chromium-1243/chrome-linux64/chrome', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required', '--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] });
const errs = [], T0 = Date.now(), log = (...a) => console.log(((Date.now() - T0) / 1000).toFixed(1).padStart(5), ...a);
const person = async (name, w, h) => {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, permissions: ['microphone', 'camera'] });
  // 測試只看連線，不需要一直畫 3D
  await ctx.addInitScript(() => { const raf = window.requestAnimationFrame.bind(window); window.requestAnimationFrame = (f) => setTimeout(() => raf(f), window.fast ? 0 : 400); window.pcs = []; const O = RTCPeerConnection; window.RTCPeerConnection = class extends O { constructor(...a) { super(...a); window.pcs.push(this); } }; });
  const p = await ctx.newPage(); p.who = name;
  p.on('pageerror', (e) => errs.push(`${name}: ${e.stack?.slice(0, 300)}`));
  // 房主重新整理的那幾秒，客人會一直重試，找不到房主是正常的；有沒有接回來由後面的步驟確認
  p.on('console', (m) => m.type() === 'error' && !/404|ERR_|Could not connect to peer/.test(m.text()) && errs.push(`${name}: ${m.text().slice(0, 300)}`));
  return p;
};
const S = (p, f) => p.evaluate(f), until = (p, f, ms = 30000) => p.waitForFunction(f, null, { timeout: ms, polling: 200 });
const [a, b, c] = await Promise.all([person('甲', 640, 400), person('乙', 390, 700), person('丙', 640, 400)]);
await a.goto(URL0); await a.fill('#name', '甲'); await a.getByText('開房間', { exact: true }).click(); await until(a, () => __ist.S.lobby?.code);
const code = await S(a, () => __ist.S.lobby.code); log('房號', code);
await Promise.all([b, c].map(async (p) => { await p.goto(`${URL0}&room=${code}`); await p.fill('#name', p.who); await p.locator('.sheet .main').click(); await until(p, () => __ist.S.lobby); }));
await until(a, () => __ist.S.lobby.members.length === 3); log('三人都進大廳');
for (const p of [a, b, c]) { await p.locator('.top .mic').click(); await p.locator('.top .cam').click(); }
await Promise.all([a, b, c].map((p) => until(p, () => [...__ist.S.streams.values()].filter((s) => s.getVideoTracks().length && s.getAudioTracks().length).length === 2, 12000).catch(async (e) => { log(p.who, JSON.stringify(await S(p, () => ({ mic: !!__ist.S.calls.mic, cam: !!__ist.S.calls.cam, peers: __ist.S.peers, st: [...__ist.S.calls.peers].map(([i, q]) => [i, q.pc.connectionState]), streams: [...__ist.S.streams].map(([i, s]) => [i, s.getTracks().map((t) => t.kind)]) })))); throw e; })));
await a.waitForTimeout(2500);
for (const p of [a, b, c]) { const n = await S(p, async () => { const r = { audio: 0, video: 0 }; for (const q of pcs) for (const s of (await q.getStats()).values()) if (s.type === 'inbound-rtp' && s.bytesReceived > 1500) r[s.kind]++; r.live = document.querySelectorAll('.face.live').length; return r; }); log(p.who, '收到', JSON.stringify(n)); assert.ok(n.audio >= 2 && n.video >= 2 && n.live === 3); }
if (shots) await a.screenshot({ path: `${shots}lobby.png` });
await a.evaluate(() => { __ist.S.ses.configure({ mode: 'classic', size: 4 }); });
await a.locator('.sheet .main.wide').click();
const stops = ['port', 'cafe', 'lamps', 'bazaar'];
const turn = async (p) => { const to = stops[Math.floor(Math.random() * 4)]; return p.evaluate((to) => { const { S } = __ist, v = S.shown; if (!v) return; const me = v.players[v.you]; if (v.phase === 'bid' && !me.done && !S.busy) S.ses.act({ type: 'bid', n: Math.min(1 + v.you, me.coins) }); else if (v.phase === 'run' && me.at && !me.path.length) document.querySelector(`.pin[data-at=${to}]`)?.click(); }, to); };
const run = async (list, done, ms = 90000) => { const t = Date.now(); while (Date.now() - t < ms) { for (const p of list) await turn(p); if (await done()) return; await a.waitForTimeout(300); } for (const p of list) log(p.who, JSON.stringify(await S(p, () => { const { S } = __ist, v = S.shown; return { busy: S.busy, sent: S.sent, q: S.queue.length, day: v?.day, phase: v?.phase, you: v?.you, off: S.off, left: v?.left, open: S.ses.conn?.open }; }))); console.log(errs); throw new Error('等太久'); };
await run([a, b, c], () => S(a, () => __ist.S.shown?.phase === 'run' && __ist.S.shown.left < 68)); log('開市，大家在跑');
if (shots) { await b.screenshot({ path: `${shots}run.png` }); }
// 每個人自己推算的位置要和房主差不多
const same = await Promise.all([a, b, c].map((p) => S(p, () => __ist.S.shown.players.map((q) => ({ seg: q.seg?.join(), at: q.at, lamps: q.lamps, to: q.path.at(-1) ?? q.seg?.[1] ?? q.at })))));
for (const o of same.slice(1)) o.forEach((q, i) => { assert.equal(q.to, same[0][i].to, '目的地一致'); assert.equal(q.lamps, same[0][i].lamps, '燈數一致'); });
await b.reload(); await until(b, () => __ist.S.shown?.phase); log('乙重新整理後回到座位');
await run([a, b, c], () => S(a, () => __ist.S.shown?.phase === 'bid')); log('第一個晚上的拍賣');
a.on('dialog', (d) => d.accept()); await a.reload(); await until(a, () => __ist.S.shown?.phase, 40000); await until(b, () => !document.body.classList.contains('lost') && __ist.S.ses.conn?.open, 40000); log('房主重新整理後接著玩');
await run([a, b, c], () => S(a, () => __ist.S.shown?.day === 2)); log('第二天');
const seat = await S(c, () => __ist.S.shown.you); await c.close(); await run([a, b], () => a.evaluate((i) => __ist.S.off[i] && __ist.S.shown?.phase === 'run', seat), 60000); // 座位看誰先進來，不一定是第三個
 log('丙離線，由電腦接手');
console.log(errs.length ? errs : '沒有錯誤');
await browser.close(); await site.close(); process.exit(errs.length ? 1 : 0);
