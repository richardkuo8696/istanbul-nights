// 自己玩一段並截圖：node tools/drive.mjs 網址 輸出前綴 寬 高 [步數]
import { chromium } from 'playwright-core';
const [url, out, w = 1280, h = 720, n = 3] = process.argv.slice(2);
const b = await chromium.launch({ executablePath: process.env.CHROME ?? '/opt/pw-browsers/chromium-1243/chrome-linux64/chrome', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'] });
const p = await b.newPage({ viewport: { width: +w, height: +h }, hasTouch: !process.env.MOUSE, isMobile: !process.env.MOUSE });
p.on('console', (m) => ['error', 'warning'].includes(m.type()) && !/GPU stall|swiftshader/i.test(m.text()) && console.log(m.type(), m.text().slice(0, 400)));
p.on('pageerror', (e) => (console.log('pageerror', e.stack?.slice(0, 600)), process.exit(1)));
let k = 0; const shot = (name) => p.screenshot({ path: `${out}${String(k++).padStart(2, '0')}-${name}.png`, timeout: 60000 });
await p.goto(url); await p.waitForSelector('.sheet.home', { timeout: 30000 }); await p.waitForTimeout(1500); await shot('home');
await p.getByText('自己玩', { exact: true }).click(); await p.waitForSelector('.sheet.lobby'); await p.waitForTimeout(2500); await shot('lobby');
await p.locator('.sheet .main').click(); await p.waitForTimeout(3500); await shot('day');
const ready = (sel) => p.waitForSelector(sel, { timeout: 40000 });
for (let i = 0; i < +n; i++) {
  await ready('.sheet.plan:not(.idle):not(.gone), .sheet.bid:not(.idle):not(.gone)'); await p.waitForTimeout(700);
  if (await p.locator('.sheet.bid').count()) { await shot('bid'); await p.locator('.bidrow button').last().click(); await p.locator('.sheet .main').click(); await p.waitForTimeout(5000); await shot('auction'); continue; }
  if (!i) await shot('plan');
  const to = ['port', 'cafe', 'lamps', 'bazaar'][i % 4];
  await p.evaluate((t) => { __ist.world.moved = 0; document.querySelector(`.pin[data-at=${t}]`).click(); }, to); await p.waitForTimeout(400); if (i < 2) await shot('dest');
  if (await p.locator('.sheet .main:disabled').count()) await p.evaluate(() => { document.querySelector(`.pin[data-at=${__ist.S.shown.players[0].at}]`).click(); });
  await p.locator('.sheet .main').click(); await p.waitForTimeout(2300); if (i < 2) await shot('walk');
  await ready('.sheet.act:not(.idle):not(.gone)'); await p.waitForTimeout(1200); await shot(`act-${to}`);
  await p.locator('.sheet .main').click(); await p.waitForTimeout(1900); if (i < 2) await shot('deeds');
}
await b.close();
