// 全曲・全効果音をブラウザ内でオフライン合成し、無音・音割れ・音量のばらつき・ループ位置を調べる。
// 使い方: 開発サーバーを起動して  node scripts/measure-audio.mjs [ポート]
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('@playwright/test');
const port = process.argv[2] ?? 5173;
const browser = await chromium.launch();
const open = async () => { const p = await browser.newPage(); await p.goto(`http://localhost:${port}/src/config.ts`); return p; };
const mod = `/src/audio/measure.ts`;
const problems = [];

const probe = await open();
const keys = await probe.evaluate(async (m) => (await import(m)).keys, mod);
const jobs = [
  ...keys.bgm.filter((k) => k !== 'town').map((k) => ({ k })),
  ...[0, 1, 2, 3, 4, 5, 6].map((layers) => ({ k: 'town', layers })),
];
const pages = await Promise.all([1, 2, 3].map(open));
const bgm = [];
await Promise.all(pages.map(async (p) => {
  for (let j = jobs.shift(); j; j = jobs.shift()) {
    bgm.push(await p.evaluate(async ([m, k, layers]) => {
      const r = await (await import(m)).renderBgm(k, layers);
      return { ...r.m, wrapsTo: r.wrapsTo, ended: r.ended, loopSec: r.loopSec };
    }, [mod, j.k, j.layers]));
  }
}));
bgm.sort((a, b) => a.key.localeCompare(b.key));
console.table(bgm);
for (const b of bgm) {
  if (b.peak >= 1) problems.push(`${b.key}: 音割れ peak=${b.peak}`);
  if (b.rms < 0.005) problems.push(`${b.key}: ほぼ無音`);
}
const town = bgm.filter((b) => b.key.startsWith('town'));
for (let i = 1; i < town.length; i++) if (town[i].notes <= town[i - 1].notes || town[i].rms <= town[i - 1].rms) problems.push(`town ${i}: レイヤーが増えても厚くならない`);

const sfx = await probe.evaluate(async ([m, ks]) => { const x = await import(m); return Promise.all(ks.map(x.renderSfx)); }, [mod, keys.sfx]);
const voice = await probe.evaluate(async ([m, ks]) => { const x = await import(m); return Promise.all(ks.map(x.renderVoice)); }, [mod, keys.voice]);
const slim = (l) => l.map(({ key, peak, punch, centroid }) => ({ key, peak, punch, centroid }));
console.table(slim(sfx));
console.table(slim(voice));
for (const s of [...sfx, ...voice]) {
  if (s.peak >= 1) problems.push(`${s.key}: 音割れ peak=${s.peak}`);
  if (s.peak < 0.02) problems.push(`${s.key}: ほぼ無音`);
}
await browser.close();
console.log(problems.length ? `問題:\n- ${problems.join('\n- ')}` : '問題なし');
process.exit(problems.length ? 1 : 0);
