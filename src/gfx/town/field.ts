// 街の仕掛けの部品。歯車・レバー・管・ハンドル・柵・火・玉など
import { PAL } from '../palette';
import type { Painter, PixelCanvas } from '../pixelCanvas';
import { h2, pipeH, shade } from './util';

const O = PAL.ink;

/** 人がつかまれる大きな歯車。ゆっくり回すので1枚だけ描き、画面側で回転させる */
const wheel = (r: number, teeth: number, tooth: number): Painter => (p) => {
  const m = p.w / 2; const hub = Math.min(11, r * 0.36);
  for (let y = 0; y < p.h; y++) for (let x = 0; x < p.w; x++) {
    const dx = x + 0.5 - m; const dy = y + 0.5 - m;
    const d = Math.hypot(dx, dy); const a = Math.atan2(dy, dx);
    const edge = r + (Math.cos(a * teeth) > 0.1 ? tooth : 0);
    if (d > edge) continue;
    let c: string = d > edge - 1.5 ? O : d > r - 5 ? PAL.brass1 : d > r - 8 ? PAL.brass0 : Math.abs(d - r * 0.5) < 1.5 ? PAL.brass0 : PAL.brass2;
    if (d < r - 8) {
      if (Math.abs(Math.sin(a * 3)) < 0.07 && d > 12) c = PAL.brass0;
      if (c === PAL.brass2 && (Math.round(x / 2) + Math.round(y / 2)) % 4 === 0) c = '#cf9d3a';
    }
    if (d < hub) c = d > hub - 1.5 ? O : PAL.iron2;
    if (d < hub * 0.36) c = O;
    p.px(x, y, c);
  }
  // つかまる取っ手。回っているのが目で追える
  for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2 + 0.26; const x = m + Math.cos(a) * (r - 2.5); const y = m + Math.sin(a) * (r - 2.5); p.ellipse(x - 0.5, y - 0.5, 1.6, 1.6, i ? PAL.brass3 : PAL.hot2); }
};
export const wheelSize = (r: number, tooth: number): number => (r * 2 + tooth * 2 + 8) * 2;

const lever: Painter = (p, f) => {
  const s = f ? 1 : -1;
  p.line(10, 21, 10 + s * 5, 7, O).line(11, 21, 11 + s * 5, 7, PAL.iron3).line(9, 21, 9 + s * 5, 7, PAL.iron1).line(12, 21, 12 + s * 5, 7, O);
  p.ellipse(10.5 + s * 5, 5, 4, 4, O).ellipse(10.5 + s * 5, 5, 3, 3, PAL.hot2).px(9 + s * 5, 4, PAL.hot4);
  p.rect(2, 20, 17, 8, O).rect(3, 21, 15, 6, PAL.iron1).rect(3, 21, 15, 1, PAL.iron3).rect(3, 26, 15, 1, PAL.iron0).rect(8, 20, 5, 3, O);
  // 回る向きの矢印
  p.rect(6, 23, 9, 1, PAL.brass3).px(f ? 13 : 7, 22, PAL.brass3).px(f ? 13 : 7, 24, PAL.brass3).px(f ? 12 : 8, 22, PAL.brass3).px(f ? 12 : 8, 24, PAL.brass3);
};

const NOZZLE = { gold: ['#a3762c', '#d9a741', '#f7dc86'], silver: ['#5f6a80', '#a5b0c4', '#f2f6fc'], fixed: ['#4a3b3a', '#7a6a62', '#a89886'] } as const;
/** 格子の上の、向きを示す管。0=北 1=東 2=南 3=西 */
const nozzle = (kind: keyof typeof NOZZLE): Painter => (p, f) => {
  const [lo, mid, hi] = NOZZLE[kind];
  const cx = p.w / 2; const cy = p.h / 2;
  const [ux, uy] = [[0, -1], [1, 0], [0, 1], [-1, 0]][f];
  const at = (d: number, w: number, c: string, len = 1) => {
    if (ux) p.rect(ux > 0 ? cx + d : cx - d - len, cy - w / 2, len, w, c); else p.rect(cx - w / 2, uy > 0 ? cy + d : cy - d - len, w, len, c);
  };
  const k = uy ? 0.85 : 1;
  const L = (n: number) => Math.round(n * k);
  // 胴
  at(L(5), 10, O, L(12));
  at(L(5), 8, mid, L(11));
  if (ux) p.rect(ux > 0 ? cx + 5 : cx - 16, cy - 4, 11, 2, hi).rect(ux > 0 ? cx + 5 : cx - 16, cy + 3, 11, 1, lo);
  else { const y = uy > 0 ? cy + L(5) : cy - L(5) - L(11); p.rect(cx - 4, y, 2, L(11), hi).rect(cx + 3, y, 1, L(11), lo); }
  // ひらいた口
  at(L(15), 14, O, 6);
  at(L(16), 12, hi, 4);
  at(L(18), 8, O, 2);
  // 矢じり
  for (let i = 0; i < 3; i++) at(L(6) + i * 2, 6 - i * 2, '#fff3c4', 2);
  p.ellipse(cx - 0.5, cy - 0.5, 4, 3, O).ellipse(cx - 0.5, cy - 0.5, 3, 2, mid);
};
/** 金=丸いハンドル、銀=横棒のハンドル。色が分からなくても形で見分けられる */
const handGold: Painter = (p) => {
  p.rect(7, 14, 4, 11, O).rect(8, 14, 2, 10, PAL.brass1).rect(4, 23, 10, 3, O).rect(5, 23, 8, 2, PAL.iron1);
  p.ellipse(8.5, 8.5, 8, 8, O).ellipse(8.5, 8.5, 7, 7, PAL.brass2).ellipse(7.5, 7.5, 6, 6, PAL.brass3).ellipse(8.5, 8.5, 5, 5, O).rect(3, 8, 12, 2, PAL.brass2).rect(8, 3, 2, 12, PAL.brass2).ellipse(8.5, 8.5, 1.6, 1.6, PAL.hot2);
};
const handSilver: Painter = (p) => {
  p.rect(7, 9, 4, 16, O).rect(8, 9, 2, 15, '#5f6a80').rect(4, 23, 10, 3, O).rect(5, 23, 8, 2, PAL.iron1);
  p.rect(0, 4, 18, 7, O).rect(1, 5, 16, 5, '#a5b0c4').rect(1, 5, 16, 2, '#f2f6fc').rect(1, 9, 16, 1, '#5f6a80').rect(6, 4, 6, 7, O).rect(7, 5, 4, 5, '#8d98ad').rect(8, 6, 2, 2, PAL.hot2);
};

const post = (p: PixelCanvas, x: number, y: number, h: number) => p.rect(x, y, 4, h, O).rect(x + 1, y + 1, 1, h - 2, '#dfe3ea').rect(x + 2, y + 1, 1, h - 2, PAL.iron2).rect(x, y - 1, 4, 2, O).rect(x + 1, y - 1, 2, 1, PAL.iron3);
/** 横にのびる鉄柵。つなげて敷く */
const fenceH: Painter = (p) => {
  for (const y of [5, 11]) p.rect(0, y, 16, 4, O).rect(0, y + 1, 16, 2, PAL.iron2).rect(0, y + 1, 16, 1, PAL.iron3);
  post(p, 2, 2, 16); post(p, 10, 2, 16);
};
/** 縦にのびる鉄柵。1タイルぶん */
const fenceV: Painter = (p) => {
  p.rect(3, 6, 6, 18, O).rect(4, 6, 4, 18, PAL.iron1).rect(4, 6, 2, 18, PAL.iron3);
  for (const y of [1, 9]) p.rect(2, y, 8, 15, O).rect(3, y + 1, 2, 13, '#dfe3ea').rect(5, y + 1, 3, 13, PAL.iron2).rect(8, y + 1, 1, 13, PAL.iron1).rect(3, y - 1, 6, 2, O).rect(4, y - 1, 4, 1, PAL.brass2);
};
const rail: Painter = (p) => {
  p.rect(0, 1, 16, 4, O).rect(0, 2, 16, 2, PAL.brass2).rect(0, 2, 16, 1, PAL.brass3).rect(0, 8, 16, 3, O).rect(0, 9, 16, 1, PAL.brass1);
  p.rect(6, 0, 4, 14, O).rect(7, 1, 2, 12, PAL.brass1).rect(7, 1, 1, 12, PAL.brass3);
};

const flame: Painter = (p, f) => {
  const sway = [0, 1, 0, -1][f]; const tall = [0, 2, 3, 1][f];
  for (const [c, k] of [[PAL.hot1, 1], [PAL.hot2, 0.82], [PAL.hot3, 0.62], [PAL.hot4, 0.36]] as const) {
    const h = Math.round((26 + tall) * k); const w = 9 * k;
    for (let j = 0; j < h; j++) {
      const t = j / h;
      const half = w * Math.sqrt(Math.max(0, 1 - t)) * (0.72 + 0.28 * Math.cos(t * 5 + f));
      const mid = 11.5 + sway * t * 2 + Math.sin(t * 6 + f * 1.6) * 1.4 * t;
      p.rect(Math.round(mid - half), p.h - 1 - j, Math.max(1, Math.round(half * 2)), 1, c);
    }
  }
  for (let i = 0; i < 3; i++) p.px(6 + Math.floor(h2(i, f, 5) * 12), 1 + Math.floor(h2(i, f, 6) * 8), PAL.hot4);
};
const brazier: Painter = (p) => {
  p.rect(10, 10, 4, 7, O).rect(11, 10, 2, 6, PAL.iron1).rect(5, 16, 14, 3, O).rect(6, 16, 12, 2, PAL.iron1).rect(6, 16, 12, 1, PAL.iron3);
  p.ellipse(11.5, 7, 11, 5, O).ellipse(11.5, 6.5, 10, 4, PAL.brass1).ellipse(11.5, 5, 10, 3.6, PAL.brass2).ellipse(11.5, 5, 8, 2.4, '#241e26').rect(4, 5, 3, 1, PAL.hot1).rect(12, 6, 4, 1, PAL.hot1);
};
const ladleLid: Painter = (p) => {
  // 釜のふた。頭の上にかかげると、そのまま盾になる
  p.ellipse(13.5, 8, 13.5, 6, O).ellipse(13.5, 7, 12.5, 5, PAL.iron1).ellipse(13, 6, 11, 3.6, PAL.iron2).ellipse(11, 5, 7, 2, PAL.iron3);
  p.rect(10, 0, 8, 5, O).rect(11, 1, 6, 2, PAL.brass2).rect(11, 1, 6, 1, PAL.brass3);
  for (const x of [3, 23]) p.rect(x, 7, 2, 2, PAL.brass2);
};
/** 熱をさます水色の玉。ボス戦の冷却セルと同じ見た目 */
const orb: Painter = (p, f) => {
  p.ellipse(5.5, 5.5, 5.6, 5.6, PAL.glass0).ellipse(5.5, 5.5, 4.6, 4.6, PAL.glass1).ellipse(5, 5, 4, 4, PAL.glass2).ellipse(4.5, 4.5, 2.6, 2.6, PAL.glass3);
  p.rect(3, 3, 2, 2, PAL.white); if (f) p.px(7, 7, PAL.white).px(8, 5, PAL.glass4);
};
const belt: Painter = (p) => {
  p.rect(0, 0, 16, 16, '#3b3a45').rect(0, 0, 16, 1, O).rect(0, 15, 16, 1, O).rect(0, 1, 16, 2, PAL.iron2).rect(0, 1, 16, 1, PAL.iron3).rect(0, 13, 16, 2, PAL.iron1);
  for (let j = 0; j < 9; j++) { const k = j < 5 ? 4 - j : j - 4; p.rect(4 + k, 4 + j, 3, 1, PAL.brass2).rect(4 + k, 4 + j, 1, 1, PAL.brass3); }
  p.rect(13, 3, 1, 10, '#2c2b35');
};
/** 2本の岸をつなぐ橋。4×8タイル。0=落ちて端だけ残っている 1=渡れる */
const bridge: Painter = (p, f) => {
  const gone = (x: number, y: number) => !f && y > 9 + h2(x >> 2, 1, 46) * 6 && y < p.h - 8 - h2(x >> 2, 2, 46) * 6;
  for (let y = 0; y < p.h; y++) { const l = y % 5; for (let x = 2; x < p.w - 2; x++) if (!gone(x, y)) p.px(x, y, l === 4 ? '#2c2329' : l === 0 ? '#a67a55' : h2(Math.floor(y / 5), 3) > 0.5 ? '#875b41' : '#7d533b'); }
  if (!f) return;
  for (let i = 0; i < 90; i++) p.rect(4 + h2(i, 1, 44) * (p.w - 10), Math.floor(h2(i, 2, 44) * p.h), 3, 1, '#6a4632');
  for (const x of [0, p.w - 4]) {
    p.rect(x, 0, 4, p.h, O).rect(x + 1, 0, 2, p.h, PAL.brass1).rect(x + 1, 0, 1, p.h, PAL.brass3);
    for (let y = 2; y < p.h; y += 16) p.rect(x ? x - 1 : 0, y, 5, 5, O).rect(x ? x : 1, y + 1, 3, 3, PAL.brass2).rect(x ? x : 1, y + 1, 3, 1, PAL.brass3);
  }
  shade(p, 4, 0, 3, p.h, 0.3);
};
/** 機関車に重ねる「よし」の3つ。0=前照灯 1=運転室の時計 2=釜の火 */
const locoOn: Painter = (p, f) => {
  if (f === 0) p.rect(83, 17, 6, 6, PAL.hot4).rect(84, 18, 4, 4, PAL.white).rect(89, 18, 2, 4, '#fff3c4').rect(91, 17, 2, 6, 'rgba(255,243,196,0.5)');
  if (f === 1) p.rect(9, 19, 15, 9, '#bfe6ff').rect(9, 19, 15, 2, '#eaf7ff').ellipse(16, 23, 3.6, 3.6, O).ellipse(16, 23, 2.8, 2.8, PAL.cream).line(16, 23, 16, 21, O).line(16, 23, 18, 24, PAL.hot1);
  if (f === 2) { p.rect(8, 34, 16, 5, PAL.hot1).rect(9, 35, 14, 4, PAL.hot3).rect(11, 36, 10, 3, PAL.hot4); for (const x of [10, 15, 20]) p.rect(x, 33, 2, 2, PAL.hot3); }
};
/** 手前を走り抜けるときの線路わき。乗っている場面で流す */
const scenery: Painter = (p) => {
  p.rect(0, 0, p.w, p.h, '#17131f').rect(0, 0, p.w, 20, '#1f1a2a');
  for (let i = 0; i < 9; i++) { const x = Math.floor(h2(i, 1, 70) * p.w); const w = 10 + h2(i, 2, 70) * 22; const h = 14 + h2(i, 3, 70) * 30; p.rect(x, 64 - h, w, h, i % 2 ? '#2b2433' : '#251f2d').rect(x, 64 - h, w, 1, '#3d3346'); if (i % 3 === 0) p.rect(x + 4, 64 - h + 5, 3, 4, '#ffb060'); }
  pipeH(p, 0, 64, p.w, [PAL.copper0, PAL.copper1, PAL.copper2, PAL.copper3], 6);
  p.rect(0, 70, p.w, p.h - 70, '#2b2530');
  for (let x = 0; x < p.w; x += 32) p.rect(x + 6, 56, 6, 22, O).rect(x + 7, 57, 4, 20, PAL.iron1).rect(x + 7, 57, 1, 20, PAL.iron3);
  for (let x = 0; x < p.w; x += 16) p.rect(x, 86, 9, 10, '#4a3328').rect(x, 86, 9, 1, '#6a4632');
  for (const y of [84, 92]) p.rect(0, y, p.w, 1, PAL.iron3).rect(0, y + 1, p.w, 1, PAL.iron1);
};

export const fieldPainters: Record<string, Painter> = {
  field_wheel_l: wheel(50, 18, 9), field_wheel_m: wheel(29, 16, 6), field_wheel_s: wheel(20, 12, 5),
  field_lever: lever, field_pipe_gold: nozzle('gold'), field_pipe_silver: nozzle('silver'), field_pipe_fixed: nozzle('fixed'),
  field_hand_gold: handGold, field_hand_silver: handSilver, field_fence_h: fenceH, field_fence_v: fenceV, field_rail: rail,
  field_flame: flame, field_brazier: brazier, field_lid: ladleLid, field_orb: orb, field_belt: belt, field_bridge: bridge, town_loco_on: locoOn, field_scenery: scenery,
};
