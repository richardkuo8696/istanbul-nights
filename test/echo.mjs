// 模擬不戴耳機：乙的喇叭聲會被乙的麥克風收回去，量甲收到多少自己的回音。先執行 npm run build 與 npm run broker。
import { chromium } from 'playwright-core';
import { preview } from 'vite';

const site = await preview({ preview: { port: 5312, host: '127.0.0.1' } });
const browser = await chromium.launch({ executablePath: process.env.CHROME ?? '/opt/pw-browsers/chromium-1243/chrome-linux64/chrome', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'] });
async function pair(guarded) {
  const open = async (url, name) => {
    const ctx = await browser.newContext({ viewport: { width: 500, height: 400 } });
    await ctx.addInitScript((on) => {
      const raf = window.requestAnimationFrame.bind(window); window.requestAnimationFrame = (f) => setTimeout(() => raf(f), 500); // 少畫 3D，量到的聲音才穩
      window.pcs = [];
      const O = RTCPeerConnection;
      window.RTCPeerConnection = class extends O { constructor(...a) { super(...a); window.pcs.push(this); } };
      const make = AudioContext.prototype.createAnalyser;
      if (!on) AudioContext.prototype.createAnalyser = () => { throw new Error('關掉閘門做對照'); };
      window.fakeMic = () => {
        const x = new AudioContext();
        const out = x.createMediaStreamDestination();
        const voice = x.createGain(); voice.gain.value = 0;
        const o = x.createOscillator(); o.frequency.value = 300; o.connect(voice).connect(out); o.start();
        window.talk = (v) => { voice.gain.value = v; };
        window.leak = (v) => { // 喇叭 → 房間 → 麥克風
          const el = document.querySelector('audio[data-peer]');
          const d = x.createDelay(); d.delayTime.value = 0.12;
          const g = x.createGain(); g.gain.value = v;
          x.createMediaStreamSource(el.srcObject).connect(d).connect(g).connect(out);
        };
        window.make = make;
        return out.stream;
      };
      navigator.mediaDevices.getUserMedia = async () => window.fakeMic();
    }, guarded);
    const p = await ctx.newPage();
    await p.goto(url);
    await p.waitForSelector('.sheet.home', { timeout: 60000 });
    await p.fill('#name', name);
    return p;
  };
  const a = await open('http://127.0.0.1:5312/?peer=9001', '甲');
  await a.getByText('開房間', { exact: true }).click();
  await a.waitForFunction(() => window.__ist.S.lobby?.code);
  const b = await open(`http://127.0.0.1:5312/?peer=9001&room=${await a.evaluate(() => window.__ist.S.lobby.code)}`, '乙');
  await b.locator('.sheet .main').click();
  await b.waitForSelector('.sheet.lobby');
  for (const p of [a, b]) await p.evaluate(() => document.querySelector('.top .mic').click());
  for (const p of [a, b]) await p.waitForFunction(() => document.querySelector('audio[data-peer]')?.srcObject?.getAudioTracks().length, null, { timeout: 15000 });
  await b.evaluate(() => window.leak(0.35));
  const energy = () => a.evaluate(async () => { let e = 0; for (const c of window.pcs) for (const s of (await c.getStats()).values()) if (s.type === 'inbound-rtp' && s.kind === 'audio') e += s.totalAudioEnergy; return e; });
  const during = async (f, ms = 3000) => { const e = await energy(); await f(); await a.waitForTimeout(ms); return (await energy()) - e; };
  const echo = await during(async () => { for (let i = 0; i < 4; i++) { await a.evaluate(() => window.talk(0.5)); await a.waitForTimeout(700); await a.evaluate(() => window.talk(0)); await a.waitForTimeout(400); } }, 300);
  await a.waitForTimeout(700);
  const solo = await during(() => b.evaluate(() => window.talk(0.5)), 2000);
  const both = await during(() => a.evaluate(() => window.talk(0.5)), 2000);
  await Promise.all([a.context().close(), b.context().close()]);
  return { echo, solo, both };
}
const [off, on] = [await pair(false), await pair(true)];
console.log('沒有閘門', off, '有閘門', on);
const less = 10 * Math.log10(on.echo / off.echo);
console.log(`回音變化 ${less.toFixed(1)} dB；乙單獨說話 ${(on.solo / off.solo * 100).toFixed(0)}%；兩人同時說話 ${(on.both / off.both * 100).toFixed(0)}%`);
await browser.close();
await site.close();
process.exit(less < -10 && on.solo > off.solo * 0.8 && on.both > off.both * 0.6 ? 0 : 1);
