// dist/index.html と JS/CSS を1枚の HTML に畳み込む（ダブルクリックで遊べる配布物）
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';

const dist = 'dist';
let html = readFileSync(join(dist, 'index.html'), 'utf8');
const read = (p) => readFileSync(join(dist, p.replace(/^\.?\//, '')), 'utf8');

html = html.replace(/<link[^>]+rel="stylesheet"[^>]+href="([^"]+)"[^>]*>/g, (_, p) => `<style>${read(p)}</style>`);
html = html.replace(/<link[^>]+rel="modulepreload"[^>]*>/g, '');
let js = '';
html = html.replace(/<script[^>]+type="module"[^>]+src="([^"]+)"[^>]*><\/script>/g, (_, p) => {
  js += read(p);
  return '';
});
if (!js) throw new Error('module script not found in dist/index.html');
js = js.replace(/<\/script/gi, '<\\/script').replace(/<!--/g, '<\\!--');
const at = html.lastIndexOf('</body>');
html = `${html.slice(0, at)}<script type="module">${js}</script>\n${html.slice(at)}`;
if (/(src|href)="\.?\/assets\//.test(html)) throw new Error('external asset reference remains');
mkdirSync('release', { recursive: true });
writeFileSync('release/steam-core.html', html);
console.log(`release/steam-core.html ${(html.length / 1024 / 1024).toFixed(2)} MB`);
