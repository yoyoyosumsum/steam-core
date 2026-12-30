import { PAL } from '../palette';
import type { Painter, PixelCanvas } from '../pixelCanvas';
import { R, ball, bayer, cylH, cylV, gauge, gear, layer, pipe, plate, rng, rivet, tone, type Ramp } from './kit';

const W = 320; const H = 180;

/** 帯ごとにディザでつなぐ空 */
function sky(p: PixelCanvas, y0: number, y1: number, cols: readonly string[]): void {
  for (let y = y0; y < y1; y++) {
    const v = (y - y0) / (y1 - y0) * (cols.length - 1);
    const i = Math.min(cols.length - 2, Math.floor(v)); const t = v - i;
    p.rect(0, y, W, 1, cols[i]);
    if (t > 0.12) for (let x = 0; x < W; x++) if (bayer(x, y) + 0.5 < (t - 0.12) * 1.1) p.px(x, y, cols[i + 1]);
  }
}
interface City { base: number; min: number; max: number; seed: number; c: string; hi: string; lit: string[]; litRate: number; chimney: number; step?: number }
/** 建物の連なり。c=面 hi=左上の縁 */
function skyline(p: PixelCanvas, o: City): void {
  const r = rng(o.seed);
  let x = -6;
  while (x < W) {
    const w = 12 + Math.floor(r() * 20); const h = o.min + Math.floor(r() * (o.max - o.min)); const y = o.base - h;
    p.rect(x, y, w, H - y, o.c).rect(x, y, w, 1, o.hi).rect(x, y, 1, Math.min(h, 40), o.hi);
    const kind = r();
    if (kind < 0.28) { for (let i = 0; i < w / 2; i++) p.rect(x + i, y - i * 0.7, w - i * 2, 1, o.c).px(x + i, y - i * 0.7, o.hi); } else if (kind < 0.45) { p.ellipse(x + w / 2, y, w / 2 - 1, 6, o.c); p.rect(x + w / 2, y - 11, 1, 6, o.c); } else if (kind < 0.6) { p.rect(x - 1, y, w + 2, 2, o.hi); p.rect(x + 3, y - 4, w - 6, 4, o.c); }
    if (r() < o.chimney) { const cx = x + 2 + Math.floor(r() * (w - 7)); const ch = 8 + Math.floor(r() * 12); p.rect(cx, y - ch, 4, ch, o.c).rect(cx - 1, y - ch, 6, 2, o.hi).rect(cx, y - ch, 1, ch, o.hi); }
    for (let wy = y + 5; wy < o.base + 30; wy += 6) for (let wx = x + 3; wx < x + w - 3; wx += 5) if (r() < o.litRate) p.rect(wx, wy, 2, 3, o.lit[Math.floor(r() * o.lit.length)]);
    x += w + (r() < 0.3 ? 2 : 0) - 1;
  }
}
function plume(p: PixelCanvas, x: number, y: number, len: number, dir: number, c: string, hi: string, seed: number): void {
  const r = rng(seed);
  for (let i = 0; i < len; i++) { const t = i / len; const rr = 1.5 + t * 7; const cx = x + dir * (t * t * len * 1.1) + (r() - 0.5) * 3; const cy = y - i * 0.8; for (let yy = -rr; yy <= rr; yy++) for (let xx = -rr; xx <= rr; xx++) if (xx * xx + yy * yy < rr * rr && bayer(Math.round(cx + xx), Math.round(cy + yy)) + 0.5 > t * 0.95) p.px(cx + xx, cy + yy, xx + yy < -rr * 0.5 ? hi : c); }
}
function clockTower(p: PixelCanvas, x: number, base: number, c: string, hi: string, face: string): void {
  p.rect(x, base - 78, 22, 120, c).rect(x, base - 78, 1, 80, hi).rect(x - 2, base - 80, 26, 3, hi).rect(x - 2, base - 52, 26, 2, hi);
  for (let i = 0; i < 13; i++) p.rect(x - 1 + i, base - 80 - i * 2, 24 - i * 2, 2, c).px(x - 1 + i, base - 80 - i * 2, hi);
  p.rect(x + 10, base - 116, 2, 12, c);
  p.ellipse(x + 10.5, base - 66, 8.4, 8.4, hi).ellipse(x + 10.5, base - 66, 7, 7, face);
  for (let i = 0; i < 12; i += 3) p.px(x + 10.5 + Math.cos(i / 6 * Math.PI) * 5.6, base - 66 + Math.sin(i / 6 * Math.PI) * 5.6, c);
  p.line(x + 10, base - 66, x + 10, base - 71, c).line(x + 10, base - 66, x + 14, base - 64, c);
}
function airship(p: PixelCanvas, x: number, y: number, ramp: Ramp): void {
  ball(p, x, y, 25, 8.5, ramp, 0.4);
  for (const d of [-14, -5, 5, 14]) p.rect(x + d, y - 7, 1, 14, ramp[0]);
  p.rect(x + 20, y - 8, 8, 5, ramp[1]).rect(x + 20, y + 3, 8, 5, ramp[0]).rect(x + 24, y - 2, 6, 4, ramp[1]);
  p.rect(x - 8, y + 8, 1, 3, ramp[0]).rect(x + 7, y + 8, 1, 3, ramp[0]);
  p.rect(x - 11, y + 11, 21, 5, ramp[0]).rect(x - 11, y + 11, 21, 1, ramp[2]);
  for (let i = 0; i < 4; i++) p.rect(x - 8 + i * 5, y + 13, 2, 2, PAL.hot4);
}

const title: Painter = (p) => {
  sky(p, 0, 132, ['#211a38', '#37244c', '#5e2f58', '#93415a', '#cc6249', '#f09a55', '#fbcf86']);
  const r = rng(7);
  for (let i = 0; i < 46; i++) { const y = Math.floor(r() * 46); p.px(r() * W, y, y < 24 ? '#cdb6d8' : '#8f6a94'); }
  // 沈む夕日と光の輪
  for (let y = 60; y < 134; y++) for (let x = 90; x < 230; x++) { const d = Math.hypot(x - 160, (y - 116)); if (d < 26) p.px(x, y, d < 23 ? '#fff0bd' : '#ffdf95'); else if (d < 62 && bayer(x, y) + 0.5 < (62 - d) / 58) p.px(x, y, '#fbcf86'); }
  // 横雲
  for (const [x, y, w] of [[18, 62, 60], [40, 66, 34], [226, 54, 74], [250, 58, 40], [120, 78, 52], [180, 90, 70], [30, 94, 48]]) { p.rect(x, y, w, 2, '#a34c5c').rect(x + 6, y - 1, w - 18, 1, '#c96a63').rect(x + 4, y + 2, w - 14, 1, '#7c3a59'); }
  skyline(p, { base: 134, min: 12, max: 34, seed: 11, c: '#a24f55', hi: '#c4685a', lit: ['#fbcf86'], litRate: 0.1, chimney: 0.5 });
  clockTower(p, 232, 134, '#7a3a50', '#a24f58', '#ffe9b0');
  plume(p, 52, 100, 34, 1, '#8e4a5a', '#b8635e', 5); plume(p, 196, 104, 30, 1, '#8e4a5a', '#b8635e', 6);
  skyline(p, { base: 146, min: 14, max: 40, seed: 23, c: '#5e2f4a', hi: '#8a4455', lit: ['#ffd27a', '#ffb45c'], litRate: 0.2, chimney: 0.65 });
  plume(p, 108, 104, 40, 1, '#6d3a52', '#9c5560', 8); plume(p, 286, 108, 44, 1, '#6d3a52', '#9c5560', 9);
  skyline(p, { base: 164, min: 14, max: 38, seed: 41, c: '#33203a', hi: '#55304a', lit: ['#ffe08a', '#ff9350', '#ffd27a'], litRate: 0.3, chimney: 0.6 });
  // 手前の丘。少年が街を見下ろす
  for (let x = 0; x < W; x++) { const y = 156 + Math.pow(Math.max(0, x - 52) / 268, 0.7) * 26 + Math.sin(x / 13) * 1.4 + (x < 24 ? 0 : 0); p.rect(x, y, 1, H - y, '#18111f').rect(x, y, 1, 1, '#4b2c40'); if (x % 5 === 1) p.rect(x, y - 2, 1, 2, '#241729').px(x + 1, y - 1, '#4b2c40'); }
  // 街灯
  layer(p, (q) => { q.rect(12, 112, 2, 46, '#241729').rect(10, 155, 6, 3, '#241729').rect(9, 106, 8, 1, '#4b2c40').rect(10, 107, 6, 6, PAL.hot4).rect(11, 104, 4, 2, '#241729').rect(9, 113, 8, 1, '#241729'); }, { outline: '#18111f' });
  for (let y = 88; y < 134; y++) for (let x = 0; x < 40; x++) { const d = Math.hypot(x - 13, y - 110); if (d > 5 && d < 20 && bayer(x, y) + 0.5 < (20 - d) / 46) p.px(x, y, '#ffcf86'); }
};

/** 通常戦: 暗い機械の内部。UIの後ろなので明度差は小さく */
const puzzle: Painter = (p) => {
  sky(p, 0, H, ['#2a2329', '#251f26', '#201a21']);
  const dark: Ramp = ['#1d181e', '#28212a', '#322932', '#3b3039'];
  for (let y = 0; y < H; y += 12) { p.rect(0, y, W, 1, '#1f1a20'); for (let x = (y / 12) % 2 ? 14 : 0; x < W; x += 28) p.rect(x, y, 1, 12, '#1f1a20'); }
  for (const [x, y, r, n, a] of [[30, 150, 38, 14, 0.1], [96, 26, 24, 10, 0.2], [292, 30, 34, 12, 0], [214, 162, 28, 10, 0.3], [8, 40, 18, 8, 0]] as const) { gear(p, x, y, r, n, a, dark, r * 0.28); p.ellipse(x, y, r * 0.16, r * 0.16, '#463843'); }
  for (const [x, w] of [[106, 6], [212, 6], [312, 8]]) cylV(p, x, 0, w, H, dark);
  for (const y of [22, 88, 150]) for (const x of [104, 210]) p.rect(x, y, 10, 5, '#463843').rect(x, y, 10, 1, '#554450');
  cylH(p, 0, 174, W, 6, dark); cylH(p, 0, 0, W, 4, dark);
};

const boss: Painter = (p) => {
  sky(p, 0, 140, ['#170f16', '#23131a', '#38191d', '#5a211f', '#7e2d22']);
  const dk: Ramp = ['#1b1218', '#2b1b20', '#3e2526', '#54312c'];
  // 奥の大ボイラー群
  for (const [x, w, h] of [[-10, 56, 96], [58, 48, 78], [216, 50, 84], [276, 58, 100]]) {
    cylV(p, x, 138 - h, w, h, dk); p.ellipse(x + w / 2, 138 - h, w / 2 - 0.5, 9, dk[2]).ellipse(x + w / 2 - 4, 136 - h, w / 3, 5, dk[3]);
    for (let y = 150 - h; y < 132; y += 18) { p.rect(x, y, w, 2, dk[0]).rect(x, y - 1, w, 1, dk[3]); for (let i = 4; i < w; i += 8) p.px(x + i, y - 3, dk[3]); }
    p.ellipse(x + w / 2, 118, 8, 8, dk[0]).ellipse(x + w / 2, 118, 6, 6, PAL.hot0).ellipse(x + w / 2, 119, 4, 4, PAL.hot1).ellipse(x + w / 2, 120, 2, 2, PAL.hot3);
  }
  // 中央の大アーチと鎖
  for (let a = 0; a <= 180; a += 1) { const t = a / 180 * Math.PI; for (let k = 0; k < 6; k++) p.px(160 + Math.cos(t) * (62 + k), 100 - Math.sin(t) * (70 + k), k === 5 ? dk[3] : k < 1 ? dk[0] : dk[1]); }
  p.rect(92, 100, 6, 38, dk[1]).rect(222, 100, 6, 38, dk[1]).rect(92, 100, 1, 38, dk[3]).rect(222, 100, 1, 38, dk[3]);
  for (const x of [118, 204]) for (let y = 0; y < 62; y += 5) p.box(x, y, 3, 4, '#4a2e2c').px(x, y, '#6d4540');
  for (const [pts, w] of [[[[0, 14], [92, 14], [92, 34]], 7], [[[320, 20], [240, 20], [240, 40]], 7], [[[0, 30], [50, 30]], 5]] as const) pipe(p, pts as never, w, dk);
  for (const [x, y] of [[92, 34], [240, 40]]) gauge(p, x, y + 6, 6, 0.8, true, dk);
  // 床からの照り返し
  for (let y = 96; y < 140; y++) for (let x = 0; x < W; x++) if (bayer(x, y) + 0.5 < (y - 100) / 74) p.px(x, y, '#8e3424');
  // 鉄の床
  p.rect(0, 138, W, 42, '#2a2026').rect(0, 138, W, 2, '#8e4a34').rect(0, 140, W, 1, '#4c2f2e');
  for (let i = -8; i < 26; i++) { const x0 = 160 + (i - 9) * 16; p.line(x0, 141, 160 + (x0 - 160) * 1.7, 180, '#1f171c'); }
  for (const y of [146, 155, 167]) p.rect(0, y, W, 1, '#1f171c').rect(0, y + 1, W, 1, '#382a30');
  for (const x of [22, 74, 126, 194, 246, 298]) { p.rect(x - 5, 149, 10, 2, PAL.hot1).rect(x - 4, 149, 8, 1, PAL.hot3); }
};

const ending: Painter = (p) => {
  sky(p, 0, 100, ['#4f7fa8', '#6fa3bd', '#9cc4c6', '#d8dcc0', '#fbe3b0', '#ffcf94']);
  // 朝日
  for (let y = 30; y < 108; y++) for (let x = 60; x < 260; x++) { const d = Math.hypot(x - 160, y - 92); if (d < 19) p.px(x, y, d < 17 ? '#fffbe6' : '#fff0bd'); else if (d < 74 && bayer(x, y) + 0.5 < (74 - d) / 76) p.px(x, y, '#ffe9b8'); }
  for (const [x, y, w] of [[14, 24, 52], [30, 28, 58], [214, 16, 60], [236, 20, 66], [98, 38, 44]]) p.rect(x, y, w, 3, '#f8efd8').rect(x + 5, y - 2, w - 18, 2, '#ffffff').rect(x + 3, y + 3, w - 10, 1, '#c9d6cc');
  skyline(p, { base: 104, min: 12, max: 32, seed: 11, c: '#a9a3a0', hi: '#cdbfae', lit: ['#fff0bd'], litRate: 0.28, chimney: 0.4 });
  clockTower(p, 60, 106, '#8d7a78', '#b9a08c', '#fffbe6');
  plume(p, 130, 72, 30, 1, '#f1e8dc', '#ffffff', 4); plume(p, 226, 74, 34, 1, '#f1e8dc', '#ffffff', 5);
  skyline(p, { base: 116, min: 14, max: 36, seed: 57, c: '#8a5f52', hi: '#b98568', lit: ['#ffe9a0', '#ffd27a'], litRate: 0.5, chimney: 0.7 });
  plume(p, 30, 80, 28, 1, '#f1e8dc', '#ffffff', 12); plume(p, 290, 82, 30, 1, '#f1e8dc', '#ffffff', 13);
  // 石畳の広場と柵
  p.rect(0, 118, W, 62, '#b3937a').rect(0, 118, W, 2, '#d9b693');
  const r = rng(3);
  for (let y = 121, h = 4; y < H; y += h, h = Math.min(9, h + 1)) { p.rect(0, y, W, 1, '#8d7060'); const w = h * 2.6; for (let x = r() * w; x < W; x += w) p.rect(x, y, 1, h, '#8d7060'); for (let i = 0; i < 9; i++) { const x = r() * W; p.rect(x, y + 1, w * 0.6, 1, '#c9a88a'); } }
  for (let x = -4; x < W; x += 16) { p.rect(x, 106, 2, 14, '#3f3436').rect(x, 106, 1, 14, '#6d5650').rect(x - 1, 104, 4, 2, PAL.brass2); }
  p.rect(0, 109, W, 2, '#4f4040').rect(0, 109, W, 1, '#7a625a').rect(0, 115, W, 1, '#4f4040');
  // 街灯（消し忘れの灯り）
  for (const x of [22, 296]) layer(p, (q) => { cylV(q, x, 84, 3, 38, R.iron); q.rect(x - 2, 120, 7, 3, PAL.iron1).rect(x - 3, 74, 9, 9, PAL.brass1).rect(x - 2, 75, 7, 7, PAL.hot4).rect(x - 1, 76, 3, 3, PAL.white).rect(x - 2, 72, 7, 2, PAL.brass2); });
};

const GL: Record<string, string[]> = {
  S: ['.#####', '######', '##....', '#####.', '.#####', '....##', '######', '#####.'],
  T: ['######', '######', '..##..', '..##..', '..##..', '..##..', '..##..', '..##..'],
  E: ['######', '######', '##....', '#####.', '#####.', '##....', '######', '######'],
  A: ['.####.', '######', '##..##', '##..##', '######', '######', '##..##', '##..##'],
  M: ['##....##', '###..###', '########', '########', '##.##.##', '##....##', '##....##', '##....##'],
  C: ['.#####', '######', '##....', '##....', '##....', '##....', '######', '.#####'],
  R: ['#####.', '######', '##..##', '##..##', '#####.', '######', '##..##', '##..##'],
};
const logo: Painter = (p) => {
  const S = 3; const top = 7; const gh = 8 * S;
  const letters: [string, number][] = [];
  let x = 4;
  for (const ch of 'STEAM CORE') { if (ch === ' ') { x += 8; continue; } letters.push([ch, x]); x += (GL[ch]?.[0].length ?? 6) * S + 2; }
  const face = (lx: number, g: string[], dx: number, dy: number, col: (i: number, j: number, edge: number) => string) => (q: PixelCanvas) => {
    const on = (a: number, b: number) => a >= 0 && b >= 0 && a < g[0].length * S && b < gh && g[Math.floor(b / S)][Math.floor(a / S)] === '#';
    for (let j = 0; j < gh; j++) for (let i = 0; i < g[0].length * S; i++) {
      if (!on(i, j)) continue;
      const edge = !on(i, j - 1) || !on(i - 1, j) ? 1 : !on(i, j + 1) || !on(i + 1, j) ? -1 : 0;
      // 外角を1ドット落とす
      if ((!on(i, j - 1) || !on(i, j + 1)) && (!on(i - 1, j) || !on(i + 1, j))) continue;
      q.px(lx + i + dx, top + j + dy, col(i, j, edge));
    }
  };
  // 立体の厚み
  layer(p, (q) => { for (const [ch, lx] of letters) if (ch !== 'O') for (let d = 4; d >= 1; d--) face(lx, GL[ch], 0, d, () => (d > 2 ? '#3b1a1c' : PAL.copper0))(q); }, { outline: PAL.ink });
  layer(p, (q) => {
    for (const [ch, lx] of letters) if (ch !== 'O') face(lx, GL[ch], 0, 0, (i, j, e) => {
      if (e > 0) return '#fff3c4';
      if (e < 0) return PAL.brass0;
      const v = j / gh;
      // 金属の映り込み: 上は空、中央で一度暗く落ちる
      return tone(v < 0.46 ? ['#f7dc86', '#f0c765', '#d9a741'] : ['#8a5f22', '#b5832f', '#d9a741', '#eec566'], v < 0.46 ? v / 0.46 : (v - 0.46) / 0.54, i, j, 0.9);
    })(q);
  }, { outline: null });
  // O は熱源コアの入った歯車
  const o = letters.find((l) => l[0] === 'O')!;
  const cx = o[1] + 8.5; const cy = top + 12;
  layer(p, (q) => { gear(q, cx, cy + 3, 13, 10, 0.16, [PAL.copper0, '#3b1a1c'], 4); gear(q, cx, cy, 13, 10, 0.16, R.copper, 4); });
  p.ellipse(cx, cy, 7.4, 7.4, PAL.ink).ellipse(cx, cy, 6.4, 6.4, PAL.hot1).ellipse(cx, cy, 5, 5, PAL.hot2).ellipse(cx - 0.5, cy - 0.5, 3.4, 3.4, PAL.hot3).ellipse(cx - 0.5, cy - 0.5, 1.8, 1.8, PAL.hot4);
  p.line(cx - 4, cy - 1, cx - 1, cy - 4, PAL.white);
  // 下を走る配管
  layer(p, (q) => { cylH(q, 4, 39, 192, 4, R.copper); for (const px of [4, 52, 104, 148, 188]) { plate(q, px, 38, 8, 6, R.brass, 2); rivet(q, px + 3, 40); } });

};

/** 空をゆっくり横切る飛行船。0=夕方 1=朝 */
const airshipSprite: Painter = (p, f) => airship(p, 34, 10, f === 0 ? ['#2f2140', '#4d2f50', '#7c4459', '#b9685c'] : ['#6b4a3a', '#a3664a', '#d99763', '#f7cf98']);
/** 画面の隅で回る大歯車（6コマで1歯ぶん） */
const bigGear: Painter = (p, f) => layer(p, (q) => {
  const rot = f / 6 * (Math.PI * 2 / 14);
  gear(q, 32, 32, 30, 14, rot, ['#2a1a2c', '#3d2438', '#5a3444', '#8a5148'], 19);
  for (let k = 0; k < 5; k++) { const a = rot + k / 5 * Math.PI * 2; for (const d of [-1.5, -0.5, 0.5, 1.5]) q.line(32 + Math.cos(a) * 6 - Math.sin(a) * d, 32 + Math.sin(a) * 6 + Math.cos(a) * d, 32 + Math.cos(a) * 20 - Math.sin(a) * d, 32 + Math.sin(a) * 20 + Math.cos(a) * d, d < 0 ? '#5a3444' : '#3d2438'); }
  ball(q, 32, 32, 8, 8, ['#2a1a2c', '#3d2438', '#5a3444', '#8a5148'], 0.2);
  q.ellipse(32, 32, 3, 3, '#1c1220');
}, { outline: '#140d18' });

export const bgPainters: Record<string, Painter> = { bg_title: title, bg_puzzle: puzzle, bg_boss: boss, bg_ending: ending, logo, title_airship: airshipSprite, title_gear: bigGear };
