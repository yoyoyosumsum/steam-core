// 開発用スクショ: node scripts/shot.mjs "<クエリ>" out.png [--wait=1500] [--keys="KeyX*3,ArrowLeft,wait:500"] [--eval="js"] [--size=640x360]
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('@playwright/test');
const [query = '', out = '.shots/shot.png', ...rest] = process.argv.slice(2);
const opt = Object.fromEntries(rest.map((a) => { const m = a.match(/^--([^=]+)=([\s\S]*)$/); return m ? [m[1], m[2]] : [a.slice(2), true]; }));
const [w, h] = (opt.size ?? '1280x720').split('x').map(Number);
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: w, height: h } });
page.on('console', (m) => { if (['error', 'warning'].includes(m.type())) console.log(`[${m.type()}]`, m.text()); });
page.on('pageerror', (e) => console.log('[pageerror]', e.stack ?? e.message));
await page.goto(`http://localhost:${opt.port ?? 5199}/${query}`);
await page.waitForFunction(() => window.__GAME__?.ready, null, { timeout: 15000 }).catch(() => console.log('[warn] ready にならない'));
await page.waitForTimeout(Number(opt.wait ?? 1000));
for (const k of (opt.keys ?? '').split(',').filter(Boolean)) {
  if (k.startsWith('wait:')) { await page.waitForTimeout(Number(k.slice(5))); continue; }
  if (k.startsWith('hold:')) { const [, code, ms] = k.split(':'); await page.keyboard.down(code); await page.waitForTimeout(Number(ms)); await page.keyboard.up(code); continue; }
  const [code, n = 1] = k.split('*');
  for (let i = 0; i < Number(n); i++) { await page.keyboard.press(code, { delay: 40 }); await page.waitForTimeout(40); }
}
if (opt.eval) console.log('eval:', JSON.stringify(await page.evaluate(opt.eval)));
await page.screenshot({ path: out });
console.log('probe:', JSON.stringify(await page.evaluate(() => ({ scene: window.__GAME__.scene, ...window.__GAME__.probe }))).slice(0, 1500));
await browser.close();
