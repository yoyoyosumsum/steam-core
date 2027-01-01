// テクスチャ一覧をまとめて撮る: node scripts/art-sheet.mjs out.png "piece_*,cell_*" [--scale=2] [--width=1200] [--bg=#3a3540] [--stack]
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('@playwright/test');
const [out = '.shots/art-sheet.png', pat = '*', ...rest] = process.argv.slice(2);
const opt = Object.fromEntries(rest.map((a) => { const m = a.match(/^--([^=]+)=([\s\S]*)$/); return m ? [m[1], m[2]] : [a.slice(2), true]; }));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 800, height: 450 } });
page.on('console', (m) => { if (['error', 'warning'].includes(m.type())) console.log(`[${m.type()}]`, m.text()); });
page.on('pageerror', (e) => console.log('[pageerror]', e.stack ?? e.message));
await page.goto(`http://localhost:${opt.port ?? 5199}/?renderer=canvas`);
await page.waitForFunction(() => window.__GAME__?.game?.textures?.exists('logo'), null, { timeout: 20000 });
// 場所の一枚絵は、入るまで焼かれない。ここでまとめて焼く
await page.evaluate(`import('/src/gfx/registry.ts').then(({ ALL_TEX, ensureTexture }) => { const s = window.__GAME__.game.scene.getScenes(true)[0]; Object.keys(ALL_TEX).forEach((k) => ensureTexture(s, k)); })`);
const url = await page.evaluate(({ pat, scale, width, bg }) => {
  const g = window.__GAME__.game;
  const res = pat.split(',').map((s) => new RegExp(`^${s.replace(/\*/g, '.*')}$`));
  const keys = g.textures.getTextureKeys().filter((k) => !k.startsWith('__') && res.some((r) => r.test(k)));
  const items = keys.map((k) => ({ k, im: g.textures.get(k).getSourceImage() }));
  let x = 8; let y = 8; let row = 0;
  for (const it of items) {
    const w = it.im.width * scale; const h = it.im.height * scale;
    if (x + w > width && x > 8) { x = 8; y += row + 22; row = 0; }
    it.x = x; it.y = y; it.w = w; it.h = h; x += w + 12; row = Math.max(row, h);
  }
  const cv = document.createElement('canvas');
  cv.width = Math.max(width, ...items.map((i) => i.x + i.w + 8)); cv.height = y + row + 24;
  const c = cv.getContext('2d');
  c.fillStyle = bg; c.fillRect(0, 0, cv.width, cv.height); c.imageSmoothingEnabled = false; c.font = '12px sans-serif';
  for (const it of items) { c.drawImage(it.im, it.x, it.y, it.w, it.h); c.fillStyle = '#fff'; c.fillText(it.k, it.x, it.y + it.h + 14); }
  return cv.toDataURL();
}, { pat, scale: Number(opt.scale ?? 2), width: Number(opt.width ?? 1200), bg: opt.bg ?? '#3a3540' });
const { writeFileSync } = await import('node:fs');
writeFileSync(out, Buffer.from(url.split(',')[1], 'base64'));
await browser.close();
console.log(out);
