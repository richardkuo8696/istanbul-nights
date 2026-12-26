// 自動玩一段並截圖：先 npm run dev，再 node tools/drive.mjs 網址 輸出前綴 寬 高 [張數]
import { chromium } from 'playwright-core';
const [url, out, w = 1280, h = 720, n = 8] = process.argv.slice(2);
const b = await chromium.launch({ executablePath: process.env.CHROME ?? '/opt/pw-browsers/chromium', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'] });
const p = await b.newPage({ viewport: { width: +w, height: +h }, hasTouch: !process.env.MOUSE, isMobile: !process.env.MOUSE });
p.on('console', (m) => m.type() === 'error' && console.log(m.text().slice(0, 400)));
p.on('pageerror', (e) => console.log('pageerror', e.stack?.slice(0, 600)));
await p.goto(url); await p.waitForSelector('.sheet.home', { timeout: 30000 }); await p.getByText('自己玩', { exact: true }).click();
await p.waitForSelector('.sheet.lobby'); await p.waitForTimeout(1500); await p.locator('.sheet .main.wide').click();
// 借電腦對手的想法替自己按按鈕（只有開發伺服器拿得到原始檔）
await p.evaluate(async () => {
  const { think } = await import('/src/bots.js');
  setInterval(() => { const { S } = __ist, v = S.shown, a = v && think(v); if (!a) return; if (a.type === 'go') document.querySelector(`.pin[data-at=${a.to}]`)?.click(); else if (a.type === 'rob' || a.type === 'skill') document.querySelector(a.type === 'rob' ? '.grab' : '.skill')?.click(); else S.ses.act(a); }, 700);
});
for (let i = 0; i < +n; i++) { await p.waitForTimeout(6000); await p.screenshot({ path: `${out}${String(i).padStart(2, '0')}.png`, timeout: 60000 }); }
await b.close();
