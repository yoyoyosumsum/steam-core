import { PAL } from '../palette';
import type { Painter, PixelCanvas } from '../pixelCanvas';
import { R, ball, brokenGrade, cylH, cylV, gear, layer, mix, pipe, plate, poly, rivet, bayer } from './kit';

// 48x48 の肖像。真鍮の額＋人物ごとの地色。0=故障(少年は真剣/ボスは暴走) 1=通常 2=笑顔
type Part = (fn: (q: PixelCanvas) => void, o?: { dy?: number; dx?: number; outline?: string | null }) => void;
const portrait = (bg: string, offIsBroken: boolean, draw: (part: Part, f: number, on: boolean, p: PixelCanvas) => void): Painter => (p, f) => {
  const on = !(offIsBroken && f === 0);
  const [hi, lo] = on ? [mix(bg, '#ffffff', 0.12), mix(bg, '#000000', 0.35)] : ['#2b2a36', '#1b1922'];
  for (let y = 2; y < 46; y++) for (let x = 2; x < 46; x++) {
    const v = Math.hypot(x - 24, y - 20) / 30 + bayer(x, y) * 0.35;
    p.px(x, y, v < 0.45 ? hi : v < 0.85 ? (on ? bg : '#23212c') : lo);
  }
  p.ctx.save(); p.ctx.beginPath(); p.ctx.rect(p.ox + 2, 2, 44, 44); p.ctx.clip();
  draw((fn, o = {}) => layer(p, fn, { ...o, grade: on ? undefined : brokenGrade }), f, on, p);
  p.ctx.restore();
  // 額
  p.box(0, 0, 48, 48, PAL.ink).box(1, 1, 46, 46, on ? PAL.brass1 : PAL.iron1);
  p.rect(1, 1, 46, 1, on ? PAL.brass3 : PAL.iron2).rect(1, 1, 1, 46, on ? PAL.brass3 : PAL.iron2);
  for (const [x, y] of [[1, 1], [45, 1], [1, 45], [45, 45]]) p.rect(x, y, 2, 2, on ? PAL.brass2 : PAL.iron1).px(x, y, on ? PAL.white : PAL.iron3);
  for (const [x, y] of [[0, 0], [47, 0], [0, 47], [47, 47]]) p.clear(x, y, 1, 1);
};

const heroFace = portrait('#51708a', false, (part, f) => {
  // 肩とマフラー
  part((q) => { ball(q, 24, 50, 19, 11, R.cream, 0.3); q.rect(17, 42, 14, 6, PAL.wood2).rect(17, 42, 14, 1, '#b0774a'); });
  part((q) => { ball(q, 40, 41, 6, 3.4, R.red, 0.2); ball(q, 24, 40.5, 14, 5, R.red, 0.3); q.line(13, 41, 33, 43, R.red[0]).line(15, 38, 30, 40, R.red[1]); });
  // 後ろ髪
  part((q) => { ball(q, 24, 20, 18, 16, R.hair, 0.3); poly(q, [[6, 20], [9, 34], [14, 30]], R.hair[1]); poly(q, [[42, 20], [40, 34], [34, 30]], R.hair[0]); });
  // 耳と顔
  part((q) => {
    q.ellipse(9.5, 27, 2.6, 3.4, PAL.skin1).ellipse(38.5, 27, 2.6, 3.4, PAL.skin0).px(9, 27, PAL.skin0);
    q.ellipse(24, 25, 14, 12.4, PAL.skin1).ellipse(23, 24, 12.6, 11, PAL.skin2);
    q.ellipse(24, 32, 10, 5.4, PAL.skin1).ellipse(23, 31, 9, 5, PAL.skin2);
    q.rect(17, 36, 14, 1, PAL.skin0);
    q.dither(12, 29, 5, 3, '#ee8f73').dither(31, 29, 5, 3, '#ee8f73', 1);
  });
  part((q) => {
    // 前髪
    poly(q, [[8, 16], [8, 25], [12, 21], [14, 25], [18, 20], [21, 24], [25, 19], [29, 24], [32, 20], [35, 25], [37, 21], [40, 25], [40, 15]], R.hair[2]);
    for (const [x, y] of [[13, 23], [20, 22], [28, 22], [34, 23]]) q.px(x, y, R.hair[1]).px(x + 1, y - 1, R.hair[1]);
    q.line(17, 18, 16, 20, R.hair[3]).line(26, 18, 25, 19, R.hair[3]);
  }, { outline: null });
  // 目・眉・口
  part((q) => {
    const L = 17; const Rr = 29;
    if (f === 2) {
      for (const x of [L - 1, Rr - 1]) q.line(x, 28, x + 2, 26, PAL.ink).line(x + 2, 26, x + 4, 28, PAL.ink).px(x + 2, 25, PAL.ink).px(x + 1, 26, PAL.ink).px(x + 3, 26, PAL.ink);
      q.rect(20, 31, 8, 1, PAL.ink).rect(20, 32, 8, 2, '#7a2630').rect(21, 34, 6, 1, '#d9655c').rect(21, 32, 6, 1, PAL.white);
    } else {
      for (const x of [L, Rr]) q.rect(x, 25, 3, 5, '#2a1c24').rect(x, 28, 3, 1, '#6d4a3a').px(x, 26, PAL.white).px(x + 1, 25, '#2a1c24').px(x + 2, 29, '#8c6048');
      if (f === 0) { for (const [a, b, c] of [[15, 22, 2], [17, 23, 2], [19, 24, 2]]) q.rect(a, b, c, 1, R.hair[0]).rect(48 - a - c, b, c, 1, R.hair[0]); q.rect(17, 25, 3, 1, R.hair[0]).rect(28, 25, 3, 1, R.hair[0]); q.rect(22, 33, 4, 1, '#8f4636'); } else { q.rect(16, 22, 4, 1, R.hair[0]).rect(28, 22, 4, 1, R.hair[0]); q.rect(21, 32, 5, 1, '#8f4636').px(20, 31, '#8f4636').px(26, 31, '#8f4636'); }
    }
    q.px(23, 29, PAL.skin0).px(24, 29, PAL.skin0);
  }, { outline: null });
  // ゴーグル
  part((q) => {
    q.rect(6, 12, 36, 4, '#3d2a23').rect(6, 12, 36, 1, '#5b4034');
    for (const x of [16, 32]) {
      ball(q, x, 13, 7.4, 6.2, R.brass, 0);
      q.ellipse(x, 13, 5.4, 4.4, PAL.glass0).ellipse(x, 13, 4.8, 3.8, PAL.glass1).ellipse(x - 0.5, 12.5, 3.8, 2.8, PAL.glass2);
      q.line(x - 3, 13, x, 10, PAL.glass4).line(x - 2, 14, x + 1, 11, PAL.glass4);
    }
    q.rect(22, 12, 4, 2, PAL.brass2).rect(22, 12, 4, 1, PAL.brass3);
  });
});

/** ランプ目。mood: 0消灯 1通常 2笑顔(弓なり) */
function lamp(q: PixelCanvas, x: number, y: number, w: number, h: number, mood: number, c: readonly [string, string, string] = [PAL.brass2, PAL.hot4, PAL.white]): void {
  if (mood === 0) { q.rect(x, y + h - 2, w, 1, '#5b5560'); return; }
  if (mood === 1) { q.rect(x, y, w, h, c[0]).rect(x, y, w - 1, h - 1, c[1]).rect(x + 1, y + 1, 2, 2, c[2]); return; }
  const m = Math.floor(w / 2);
  for (let i = 0; i < w; i++) { const d = Math.round(Math.abs(i - (w - 1) / 2) / m * (h - 3)); q.rect(x + i, y + d, 1, 3, c[1]).px(x + i, y + d + 2, c[0]); }
}

const COAT = ['#26223d', '#3a3560', '#564f88', '#8079b0'] as const;
const lanternFace = portrait('#6a4636', true, (part, f, on) => {
  const dy = on ? 0 : 4;
  part((q) => { ball(q, 24, 54, 23, 14, COAT, 0.3); for (const x of [8, 38]) rivet(q, x, 45); });
  part((q) => {
    // 取っ手とかさ
    q.ellipse(24, 4, 7, 5, PAL.brass1).ellipse(24, 4, 6, 4, PAL.brass3).ellipse(24, 4.4, 4.4, 3, on ? '#4c3328' : '#5a4a3a');
    cylH(q, 17, 7, 14, 3, R.brass);
    for (let j = 0; j < 5; j++) q.rect(14 - j, 10 + j, 20 + j * 2, 1, [PAL.brass3, PAL.brass2, PAL.brass2, PAL.brass1, PAL.brass0][j]);
    // ガラスと、その中の火
    ball(q, 24, 25, 16, 13, on ? ['#e98a45', '#f5ab58', '#ffc56e', PAL.hot4, '#fff3c4'] : ['#4a3a44', '#5c4850', '#6e5558', '#826560', '#957a6e'], 0.3);
    q.rect(8, 15, 2, 20, PAL.brass2).rect(8, 15, 1, 20, PAL.brass3).rect(38, 15, 2, 20, PAL.brass0);
    if (on) q.rect(13, 17, 2, 4, PAL.white).rect(15, 16, 2, 2, PAL.white);
    // 目
    if (f === 1) for (const x of [15, 29]) q.rect(x, 23, 4, 6, PAL.ink).rect(x, 23, 2, 2, PAL.white).px(x + 3, 28, '#7a4a2a');
    else if (f === 2) for (const x of [14, 28]) for (const d of [0, 1]) q.line(x, 27 + d, x + 3, 24 + d, PAL.ink).line(x + 3, 24 + d, x + 6, 27 + d, PAL.ink);
    else q.rect(14, 26, 6, 1, PAL.ink).rect(28, 26, 6, 1, PAL.ink).px(13, 25, PAL.ink).px(34, 25, PAL.ink);
    if (on) q.dither(11, 29, 4, 3, PAL.hot3).dither(33, 29, 4, 3, PAL.hot2, 1);
  }, { dy });
  part((q) => {
    // 綿の眉
    const by = f === 2 ? 17 : f === 1 ? 18 : 21;
    for (const s of [-1, 1]) { const x = 24 + s * 7.5; ball(q, x, by, 4.6, 2.4, R.cream, 0); q.rect(x + s * 4 - 1, by + 1, 2, 2, R.cream[2]); }
  }, { dy });
  part((q) => {
    // もこもこのひげ
    for (const [x, y, r] of [[13, 36, 5], [35, 36, 5], [18, 41, 6], [30, 41, 6], [24, 43, 6]] as const) ball(q, x, y, r, r * 0.9, R.cream, 0.2);
    ball(q, 17, 34, 7, 3.4, R.cream, 0); ball(q, 31, 34, 7, 3.4, R.cream, 0);
    if (f === 2) q.rect(19, 37, 10, 1, PAL.ink).rect(19, 38, 10, 3, '#7a2630').rect(20, 41, 8, 1, '#7a2630').rect(20, 38, 8, 1, PAL.white).rect(21, 40, 6, 1, '#d9655c');
    else if (f === 1) q.rect(20, 38, 8, 1, '#7a2630').px(19, 37, '#7a2630').px(28, 37, '#7a2630');
    else q.rect(22, 38, 4, 3, '#4a1c26');
    ball(q, 24, 31, 3.6, 3.2, R.red, 0);
  }, { dy });
});

const boilerFace = portrait('#7a5436', true, (part, f, on) => {
  const dy = on ? 0 : 3;
  part((q) => { ball(q, 24, 53, 23, 17, R.copper, 0.35); cylH(q, 2, 40, 44, 3, R.brass); for (let x = 6; x < 46; x += 8) rivet(q, x, 40); });
  part((q) => { cylV(q, 31, 2, 8, 12, R.iron); q.rect(29, 2, 12, 3, PAL.iron2).rect(29, 2, 12, 1, PAL.iron3); }, { dy });
  part((q) => {
    ball(q, 24, 16, 17, 11, R.copper, 0.3);
    cylV(q, 7, 17, 34, 20, R.copper);
    q.rect(7, 36, 34, 1, PAL.copper0).rect(8, 37, 32, 1, PAL.copper0);
    cylH(q, 4, 11, 40, 4, R.brass); for (let x = 8; x < 44; x += 10) rivet(q, x, 12);
    for (const y of [18, 32]) { rivet(q, 9, y); rivet(q, 38, y); }
    // のぞき窓
    plate(q, 11, 18, 26, 13, R.iron, 1); q.rect(13, 20, 22, 9, PAL.ink);
    lamp(q, 15, 21, 7, 7, f); lamp(q, 26, 21, 7, 7, f);
    // 口の通気口
    for (let i = 0; i < 5; i++) q.rect(16 + i * 3, 33, 2, on && f === 2 ? 4 : 3, PAL.ink).rect(16 + i * 3, 33, 2, 1, on && f === 2 ? PAL.hot3 : PAL.copper0);
  }, { dy });
  if (f === 2) part((q) => { for (const [x, y, r] of [[4, 24, 3], [43, 22, 3.4], [44, 17, 2.4], [3, 18, 2.2]] as const) q.ellipse(x, y, r, r, PAL.steam); }, { outline: '#c9b9a6' });
});

const valveFace = portrait('#2f5a5c', true, (part, f, on) => {
  const dy = on ? 0 : 3;
  part((q) => { cylV(q, 18, 36, 12, 12, R.teal); cylH(q, 13, 39, 22, 5, R.brass); for (const x of [15, 22, 30]) rivet(q, x, 40); });
  part((q) => { pipe(q, [[13, 47], [4, 47]], 7, R.copper); pipe(q, [[35, 47], [44, 47]], 7, R.copper); });
  part((q) => {
    ball(q, 24, 25, 16, 13, R.teal, 0.3);
    q.rect(8, 23, 32, 3, PAL.brass1).rect(8, 23, 32, 1, PAL.brass3);
    // 頬の丸ボルト
    for (const x of [9, 39]) ball(q, x, 28, 3, 3, R.brass, 0);
    for (const x of [13, 26]) {
      q.ellipse(x + 4, 24, 5.6, 6, f === 2 ? R.teal[1] : PAL.ink);
      if (f === 1) { q.ellipse(x + 4, 24, 4.2, 4.8, PAL.cream).ellipse(x + 4.6, 24.6, 2.4, 3.2, R.teal[0]).px(x + 4, 23, PAL.white).px(x + 5, 23, PAL.white).rect(x, 19, 9, 2, R.teal[2]); } else if (f === 2) lamp(q, x, 21, 9, 7, 2, [PAL.ink, PAL.ink, PAL.ink]); else q.rect(x, 25, 9, 1, '#5b5560');
      // まつげ
      const s = x === 13 ? -1 : 1; const bx = x === 13 ? x - 2 : x + 10;
      q.px(bx, 20, PAL.ink).px(bx + s, 19, PAL.ink).px(bx, 23, PAL.ink).px(bx + s, 22, PAL.ink);
    }
    if (f === 2) q.rect(20, 32, 8, 1, PAL.ink).rect(20, 33, 8, 2, PAL.hot1).rect(22, 35, 4, 1, PAL.hot1).rect(21, 33, 6, 1, PAL.white); else if (f === 1) q.rect(21, 33, 3, 1, PAL.hot2).rect(25, 33, 3, 1, PAL.hot2).rect(21, 34, 7, 1, PAL.hot1).rect(23, 35, 3, 1, PAL.hot0); else q.rect(22, 34, 5, 1, PAL.ink);
  }, { dy });
  part((q) => {
    q.rect(21, 9, 6, 5, PAL.brass1).rect(21, 9, 2, 5, PAL.brass3);
    for (let i = 0; i < 160; i++) { const t = i / 160 * Math.PI * 2; const x = 24 + Math.cos(t) * 19; const y = 9 + Math.sin(t) * 5; q.rect(x, y - 1, 1, 3, Math.sin(t) < 0 ? '#ec6a4e' : PAL.hot1).px(x, y + 1, PAL.hot0); }
    for (let k = 0; k < 3; k++) { const t = f * 0.35 + k * Math.PI / 3 + 0.2; for (const d of [0, 1]) q.line(24 + Math.cos(t) * 17, 9 + d + Math.sin(t) * 4, 24 - Math.cos(t) * 17, 9 + d - Math.sin(t) * 4, d ? PAL.hot0 : PAL.hot1); }
    ball(q, 24, 9, 4, 3, R.brass, 0);
  }, { dy });
});

const sparkFace = portrait('#3b3f63', true, (part, f, on, p) => {
  const dy = on ? 0 : 2;
  part((q) => { plate(q, 8, 43, 32, 6, R.iron, 1); });
  for (const x of [4, 37]) part((q) => { for (let i = 0; i < 6; i++) q.rect(x, 32 + i * 3, 7, 2, PAL.copper3).rect(x, 34 + i * 3, 7, 1, PAL.copper0); ball(q, x + 3, 29, 3.4, 3.4, R.brass, 0); });
  part((q) => { for (let i = 0; i < 4; i++) q.rect(15, 34 + i * 3, 18, 2, PAL.brass3).rect(15, 34 + i * 3, 4, 1, PAL.white).rect(15, 36 + i * 3, 18, 1, PAL.brass0); }, { dy: dy / 2 });
  part((q) => {
    const g = on ? ['#c98a2c', '#f0b93c', PAL.volt, '#fff3b0', PAL.white] : ['#5b7a84', '#7ba0aa', '#98c0c6', '#b8dada', '#dbeeee'];
    ball(q, 24, 19, 16.5, 15, g, 0.3);
    poly(q, [[14, 29], [34, 29], [32, 35], [16, 35]], g[1]); q.rect(16, 30, 4, 4, g[2]);
    q.rect(13, 9, 3, 6, PAL.white).rect(16, 7, 3, 2, PAL.white);
    if (f === 0) {
      q.rect(14, 20, 7, 2, PAL.ink).rect(27, 20, 7, 2, PAL.ink).rect(21, 27, 6, 1, PAL.ink);
      // ガラスのひび
      q.line(33, 6, 30, 10, PAL.ink).line(30, 10, 32, 13, PAL.ink).line(32, 13, 28, 16, PAL.ink).line(30, 10, 26, 11, PAL.ink).line(32, 13, 35, 15, PAL.ink);
    } else {
      if (f === 1) { for (const x of [15, 28]) q.rect(x, 17, 5, 7, PAL.ink).rect(x + 1, 18, 2, 2, PAL.white).px(x + 3, 22, '#c98a2c'); q.line(14, 13, 20, 14, PAL.ink).line(14, 14, 20, 15, PAL.ink).line(27, 12, 33, 10, PAL.ink).line(27, 13, 33, 11, PAL.ink); q.rect(19, 27, 9, 1, PAL.ink).rect(28, 25, 1, 2, PAL.ink); } else {
        for (const x of [14, 27]) { q.line(x, 21, x + 3, 17, PAL.ink).line(x + 3, 17, x + 6, 21, PAL.ink).line(x, 22, x + 3, 18, PAL.ink).line(x + 3, 18, x + 6, 22, PAL.ink); }
        q.line(13, 13, 19, 11, PAL.ink).line(28, 11, 34, 13, PAL.ink);
        poly(q, [[16, 25], [32, 25], [30, 31], [18, 31]], PAL.ink); q.rect(18, 26, 13, 2, PAL.white).rect(20, 29, 8, 1, PAL.hot2);
      }
      q.dither(12, 23, 4, 2, '#ff9350').dither(32, 23, 4, 2, '#ff9350');
    }
  }, { dy });
  if (f === 2) for (const pts of [[[7, 27], [4, 22], [8, 19], [4, 13], [7, 8]], [[40, 27], [44, 23], [40, 18], [44, 14], [41, 7]]]) for (let i = 0; i < 4; i++) { p.line(pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1], PAL.volt); p.line(pts[i][0] + 1, pts[i][1], pts[i + 1][0] + 1, pts[i + 1][1], PAL.white); }
  if (f === 0) p.line(41, 28, 43, 25, PAL.volt).px(44, 27, '#c98a2c');
});

const clockFace = portrait('#4b4058', true, (part, f, on) => {
  const dy = on ? 0 : 2;
  part((q) => gear(q, 41, 40, 10, 10, f * 0.3, R.brass, 3));
  part((q) => { plate(q, 10, 40, 28, 10, R.wood, 2); q.rect(20, 42, 8, 8, PAL.wood0).line(24, 40, 24, 48, PAL.brass2); });
  part((q) => {
    poly(q, [[24, 1], [34, 8], [14, 8]], PAL.wood2); q.rect(13, 7, 22, 3, PAL.wood1).rect(13, 7, 22, 1, PAL.wood2); ball(q, 24, 3, 2.4, 2.4, R.brass, 0);
    ball(q, 24, 24, 18, 17.5, R.brass, 0.25);
    q.ellipse(24, 24, 15, 14.6, PAL.brass0).ellipse(24, 24.3, 14.4, 14, on ? PAL.cream : '#cfc4b0').ellipse(23.6, 23.8, 13, 12.4, on ? '#fffaf0' : '#d8cebc');
    for (let i = 0; i < 12; i++) { const t = i / 12 * Math.PI * 2; const c = i % 3 === 0 ? PAL.hot1 : PAL.wood1; const x = 23.7 + Math.cos(t) * 12.4; const y = 24 + Math.sin(t) * 12.2; q.px(x, y, c); if (i % 3 === 0) q.px(x + 1, y, c).px(x, y + 1, c).px(x + 1, y + 1, c); }
    // 白い眉
    const by = f === 2 ? 15 : 16;
    q.rect(15, by, 6, 2, PAL.iron2).rect(27, by, 6, 2, PAL.iron2).rect(14, by + 1, 2, 2, PAL.iron2).rect(32, by + 1, 2, 2, PAL.iron2);
    if (f === 1) { for (const x of [16, 28]) q.rect(x, 20, 4, 5, PAL.ink).rect(x, 20, 2, 2, PAL.white).rect(x, 19, 4, 1, '#c9b48f'); } else if (f === 2) { for (const x of [15, 27]) q.line(x, 23, x + 3, 20, PAL.ink).line(x + 3, 20, x + 6, 23, PAL.ink).line(x, 24, x + 3, 21, PAL.ink).line(x + 3, 21, x + 6, 24, PAL.ink); } else q.rect(15, 23, 6, 1, PAL.ink).rect(27, 23, 6, 1, PAL.ink);
    // 針の口ひげ
    const d = on ? (f === 2 ? 0 : 3) : 6;
    for (const s of [-1, 1]) { const x = s < 0 ? 23 : 25; poly(q, [[x, 26], [x + s * 6, 27 + d / 2], [x + s * 12, 27 + d], [x + s * 6, 31 + d / 2], [x, 30]], PAL.ink); q.line(x + s, 28, x + s * 9, 28 + d * 0.8, PAL.iron1); }
    ball(q, 24, 27, 2.6, 2.6, R.brass, 0);
    if (f === 2) q.rect(21, 32, 6, 1, PAL.ink).rect(22, 33, 4, 1, PAL.hot1);
  }, { dy });
});

const furnaceFace = portrait('#6b3026', true, (part, f, on, p) => {
  const dy = on ? 0 : 2;
  part((q) => { cylV(q, 3, 2, 8, 26, R.soot); q.rect(2, 4, 10, 3, PAL.iron1).rect(2, 4, 10, 1, PAL.iron2); });
  part((q) => {
    ball(q, 24, 51, 24, 15, R.brick, 0.2);
    for (const [y, o] of [[40, 0], [44, 4]] as const) { q.rect(4, y, 40, 1, PAL.brick0); for (let x = 6 + o; x < 44; x += 8) q.rect(x, y + 1, 1, 3, PAL.brick0); }
    q.ellipse(24, 51, 10, 7, PAL.iron1).ellipse(24, 51, 8, 5.6, on ? PAL.hot1 : PAL.ink).ellipse(24, 52, 6, 4.6, on ? PAL.hot3 : PAL.ink);
  });
  part((q) => { ball(q, 4, 41, 7, 6, R.soot, 0.2); ball(q, 44, 41, 7, 6, R.soot, 0.2); });
  part((q) => {
    ball(q, 25, 17, 15, 14, R.soot, 0.3);
    q.rect(10, 18, 30, 13, R.soot[1]).rect(11, 18, 2, 12, R.soot[2]);
    cylH(q, 6, 14, 38, 4, R.iron); for (const x of [9, 24, 40]) rivet(q, x, 15, R.iron);
    q.rect(12, 18, 26, 9, PAL.ink);
    const c = [PAL.hot2, PAL.hot4, PAL.white] as const;
    lamp(q, 14, 19, 9, 7, f, c); lamp(q, 27, 19, 9, 7, f, c);
    if (f === 1) q.rect(14, 19, 9, 2, R.soot[1]).rect(27, 19, 9, 2, R.soot[1]).px(22, 21, R.soot[1]).px(27, 21, R.soot[1]);
    // 鉄板のひげ
    for (let i = 0; i < 9; i++) { const h = 10 + (i % 2) * 3 - Math.abs(i - 4); q.rect(11 + i * 3, 28, 3, h, R.iron[i % 2 ? 1 : 2]).rect(11 + i * 3, 28, 1, h, R.iron[i % 2 ? 2 : 3]); }
    if (f === 2) q.rect(18, 30, 14, 4, PAL.ink).rect(19, 31, 12, 2, PAL.hot3).rect(21, 31, 8, 1, PAL.hot4); else q.rect(19, 31, 12, 1, PAL.ink);
  }, { dy });
  if (f === 2) for (const [x, y] of [[5, 3], [8, 2]]) p.rect(x, y, 2, 2, PAL.hot3);
});

const giantFace = portrait('#4a2028', false, (part, f, _on, p) => {
  const rage = f === 0;
  if (rage) for (let y = 2; y < 46; y++) for (let x = 2; x < 46; x++) if (bayer(x, y) + 0.5 < (y - 14) / 60) p.px(x, y, PAL.hot0);
  if (!rage) for (let y = 2; y < 46; y++) for (let x = 2; x < 46; x++) p.px(x, y, bayer(x, y) * 14 + y < 22 ? '#3c4a63' : '#5a5f74');
  // 煙突の角
  for (const [x, w] of [[5, 7], [36, 7]] as const) part((q) => { cylV(q, x, 3, w, 18, R.iron); q.rect(x - 1, 4, w + 2, 3, PAL.iron2).rect(x - 1, 4, w + 2, 1, PAL.iron3).rect(x + 1, 3, w - 2, 1, rage ? PAL.hot3 : PAL.soot); });
  part((q) => { ball(q, 24, 52, 25, 13, R.iron, 0.3); });
  part((q) => {
    ball(q, 24, 20, 17, 14, R.iron, 0.3);
    cylV(q, 7, 20, 34, 13, R.iron);
    cylH(q, 7, 14, 34, 3, R.brass); for (const x of [10, 23, 36]) rivet(q, x, 14);
    // 目の溝
    q.rect(10, 18, 28, 9, PAL.ink);
    if (rage) { poly(q, [[12, 19], [22, 24], [21, 27], [13, 25]], PAL.hot2); poly(q, [[36, 19], [26, 24], [27, 27], [35, 25]], PAL.hot2); q.rect(15, 22, 4, 2, PAL.hot4).rect(29, 22, 4, 2, PAL.hot4); } else if (f === 1) { for (const x of [13, 27]) q.rect(x, 21, 8, 4, PAL.brass2).rect(x + 1, 21, 5, 2, PAL.hot4); } else { lamp(q, 12, 19, 9, 7, 2); lamp(q, 27, 19, 9, 7, 2); }
    // 額のひび
    q.line(29, 8, 27, 11, PAL.ink).line(27, 11, 30, 13, PAL.ink);
    if (rage) q.px(28, 10, PAL.hot2).px(28, 12, PAL.hot3);
  });
  // あご
  part((q) => {
    plate(q, 10, rage ? 33 : 30, 28, 11, R.iron, 1);
    const y = rage ? 33 : 30;
    if (rage) q.rect(12, 28, 24, 7, PAL.hot1).rect(13, 29, 22, 4, PAL.hot3).rect(17, 30, 14, 2, PAL.hot4);
    for (let i = 0; i < 6; i++) q.rect(12 + i * 4, y - (rage ? 1 : 0), 3, 4, PAL.iron2).rect(12 + i * 4, y - (rage ? 1 : 0), 1, 4, PAL.iron3);
    if (rage) for (let i = 0; i < 5; i++) q.rect(14 + i * 4, 27, 3, 3, PAL.iron2).rect(14 + i * 4, 27, 1, 3, PAL.iron3);
    if (f === 2) q.px(11, y + 1, PAL.ink).px(36, y + 1, PAL.ink).rect(12, y + 5, 24, 1, PAL.ink).px(11, y + 4, PAL.ink).px(36, y + 4, PAL.ink);
    rivet(q, 12, y + 8); rivet(q, 34, y + 8);
  });
  if (f > 0) part((q) => { q.ellipse(7, 38, 3, 2.4, PAL.steam).ellipse(41, 36, 3.4, 2.6, PAL.steam); }, { outline: '#8c8791' });
});

export const facePainters: Record<string, Painter> = {
  face_hero: heroFace, face_lantern: lanternFace, face_boiler: boilerFace, face_valve: valveFace, face_spark: sparkFace,
  face_clock: clockFace, face_furnace: furnaceFace, face_giant: giantFace,
};
