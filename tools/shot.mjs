// 開發用：node tools/shot.mjs 網址 輸出.png [寬] [高] [等待毫秒] [先執行的程式]
import { chromium } from 'playwright-core';
const [url, out, w = 1280, h = 720, ms = 3000, js] = process.argv.slice(2);
const b = await chromium.launch({ executablePath: process.env.CHROME ?? '/opt/pw-browsers/chromium-1243/chrome-linux64/chrome', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'] });
const p = await b.newPage({ viewport: { width: +w, height: +h } });
p.on('console', (m) => ['error', 'warning'].includes(m.type()) && !/GPU stall|swiftshader/i.test(m.text()) && console.log(m.type(), m.text().slice(0, 300)));
p.on('pageerror', (e) => console.log('pageerror', e.stack?.slice(0, 500)));
await p.goto(url);
await p.waitForTimeout(+ms);
if (js) { console.log(JSON.stringify(await p.evaluate(js))); await p.waitForTimeout(1500); }
await p.screenshot({ path: out, timeout: 60000 });
await b.close();
