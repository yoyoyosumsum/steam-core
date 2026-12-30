import { PAL } from '../palette';
import type { Painter, PixelCanvas } from '../pixelCanvas';
import { brickRect, flange, gear, h2, pipeH, pipeV, shade } from './util';

const O = PAL.ink;
const COPPER = [PAL.copper0, PAL.copper1, PAL.copper2, PAL.copper3] as const;
const IRON = [PAL.iron0, PAL.iron1, PAL.iron2, PAL.iron3] as const;
const GEAR = { ink: O, lo: PAL.brass0, mid: PAL.brass1, hi: PAL.brass2, hub: PAL.brass3 };

const lamp: Painter = (p, f) => {
  p.rect(7, 13, 2, 23, PAL.iron1).rect(7, 13, 1, 23, PAL.iron2).rect(6, 12, 1, 25, O).rect(9, 12, 1, 25, O);
  p.rect(4, 35, 8, 4, O).rect(5, 35, 6, 3, PAL.iron1).rect(5, 35, 6, 1, PAL.iron3).rect(5, 20, 6, 2, PAL.brass1).rect(5, 20, 6, 1, PAL.brass3);
  p.rect(3, 3, 10, 10, O).rect(4, 4, 8, 8, f ? PAL.hot4 : '#3a4252');
  if (f) p.rect(5, 5, 6, 6, '#fff3c4').rect(6, 6, 3, 4, PAL.white); else p.line(5, 10, 9, 5, '#56627a');
  p.rect(7, 4, 1, 8, f ? PAL.brass2 : PAL.iron0).rect(4, 1, 8, 2, PAL.brass1).rect(4, 1, 8, 1, PAL.brass3).box(3, 0, 10, 4, O).rect(4, 1, 8, 1, PAL.brass3).rect(4, 2, 8, 1, PAL.brass1).rect(3, 12, 10, 2, PAL.brass1).rect(3, 12, 10, 1, PAL.brass2).rect(2, 14, 12, 1, O);
};
const barrelAt = (p: PixelCanvas, x: number, y: number) => {
  p.ellipse(x + 6.5, y + 9, 7, 8, O).rect(x + 1, y + 2, 12, 14, O);
  for (let i = 0; i < 11; i++) { const c = i < 1 ? PAL.wood1 : i < 4 ? PAL.wood2 : i < 8 ? '#7d553d' : PAL.wood0; const b = i === 0 || i === 10 ? 1 : 0; p.rect(x + 1 + i, y + 3 + b, 1, 13 - b * 2, c); }
  p.rect(x, y + 5, 13, 2, PAL.iron1).rect(x + 1, y + 5, 5, 1, PAL.iron3).rect(x, y + 12, 13, 2, PAL.iron1).rect(x + 1, y + 12, 5, 1, PAL.iron3);
  p.ellipse(x + 6.5, y + 2.5, 6, 2.6, O).ellipse(x + 6.5, y + 2.5, 5, 1.8, '#a5765a').rect(x + 3, y + 2, 7, 1, PAL.wood1);
};
const crateAt = (p: PixelCanvas, x: number, y: number, w = 15, h = 13, mark = false) => {
  p.rect(x, y, w, h + 4, O);
  p.rect(x + 1, y + 1, w - 2, 4, '#b08560').rect(x + 1, y + 1, w - 2, 1, '#c99f76').rect(x + 1, y + 3, w - 2, 1, '#8d654a');
  p.rect(x + 1, y + 5, w - 2, h - 2, '#87603f').rect(x + 1, y + 5, w - 2, 1, '#a57a55');
  for (let j = 8; j < h + 2; j += 3) p.rect(x + 2, y + j, w - 4, 1, '#64442f');
  p.rect(x + 1, y + 5, 2, h - 2, '#a57a55').rect(x + w - 3, y + 5, 2, h - 2, '#6d4a33').line(x + 3, y + h + 1, x + w - 4, y + 6, '#a57a55');
  if (mark) p.rect(x + 5, y + 8, 5, 5, PAL.hot1).rect(x + 6, y + 9, 3, 3, PAL.cream);
};
const crates: Painter = (p) => { crateAt(p, 1, 17); crateAt(p, 16, 17, 15, 13, true); crateAt(p, 7, 3); shade(p, 8, 18, 14, 2, 0.35); };
const sign: Painter = (p) => {
  p.rect(6, 9, 3, 10, O).rect(7, 9, 1, 9, PAL.wood2).rect(0, 1, 15, 10, O).rect(1, 2, 13, 8, PAL.wood2).rect(1, 2, 13, 1, '#b98a68').rect(1, 9, 13, 1, PAL.wood1);
  p.rect(3, 4, 9, 1, PAL.wood0).rect(3, 6, 6, 1, PAL.wood0).px(1, 2, PAL.brass3).px(13, 2, PAL.brass3);
};
const board: Painter = (p) => {
  for (const x of [4, 25]) p.rect(x - 1, 14, 4, 14, O).rect(x, 14, 2, 13, PAL.wood1).rect(x, 14, 1, 13, PAL.wood2);
  p.rect(0, 3, 32, 18, O).rect(1, 4, 30, 16, PAL.wood1).rect(1, 4, 30, 1, PAL.wood2);
  p.rect(3, 6, 26, 12, '#e0cda0').rect(3, 6, 26, 1, '#f3e6c2').rect(3, 17, 26, 1, '#b99f70');
  p.rect(6, 8, 14, 1, PAL.wood0).rect(6, 10, 20, 1, '#8a6a4c').rect(6, 12, 17, 1, '#8a6a4c').line(6, 14, 24, 16, PAL.hot1).line(6, 15, 20, 15, PAL.hot1);
  p.rect(0, 0, 32, 3, O).rect(1, 1, 30, 2, PAL.copper1).rect(1, 1, 30, 1, PAL.copper3); gear(p, 26, 12, 2.4, 6, 0, GEAR);
};
const bench: Painter = (p) => {
  p.rect(0, 1, 32, 5, O).rect(1, 2, 30, 3, PAL.wood2).rect(1, 2, 30, 1, '#b98a68').rect(1, 4, 30, 1, PAL.wood1);
  p.rect(0, 7, 32, 5, O).rect(1, 7, 30, 3, '#a5765a').rect(1, 7, 30, 1, '#c79a78').rect(1, 10, 30, 1, PAL.wood1);
  for (const x of [2, 27]) p.rect(x, 5, 3, 11, O).rect(x + 1, 5, 1, 10, PAL.iron2);
};
const fence: Painter = (p) => {
  p.rect(0, 4, 16, 3, O).rect(0, 5, 16, 1, PAL.iron2).rect(0, 10, 16, 3, O).rect(0, 11, 16, 1, PAL.iron1);
  for (const x of [1, 6, 11]) p.rect(x, 1, 4, 14, O).rect(x + 1, 2, 1, 12, PAL.iron3).rect(x + 2, 2, 1, 12, PAL.iron1).rect(x + 1, 0, 2, 2, PAL.brass2);
};
const tree: Painter = (p) => {
  // 真鍮の幹に葉が茂る、この世界の木
  p.rect(13, 24, 7, 20, O).rect(14, 24, 5, 19, PAL.wood1).rect(14, 24, 2, 19, PAL.wood2).rect(18, 24, 1, 19, PAL.wood0).rect(11, 41, 11, 3, O).rect(12, 41, 9, 2, PAL.wood1);
  p.rect(13, 33, 7, 2, PAL.brass1).rect(13, 33, 7, 1, PAL.brass3);
  const blob = (x: number, y: number, r: number) => {
    p.ellipse(x, y, r + 1, r * 0.86 + 1, O);
  };
  const bl: [number, number, number][] = [[16, 11, 10], [8, 17, 7], [24, 17, 7], [16, 20, 9]];
  bl.forEach((b) => blob(...b));
  for (const [x, y, r] of bl) p.ellipse(x, y, r, r * 0.86, '#4e5c3c');
  for (const [x, y, r] of bl) p.ellipse(x - 1, y - 1.5, r * 0.8, r * 0.62, '#65764a');
  for (let i = 0; i < 90; i++) {
    const [x, y, r] = bl[i % 4]; const a = h2(i, 1, 90) * 6.28; const d = Math.sqrt(h2(i, 2, 90)) * r * 0.9;
    const px = x + Math.cos(a) * d; const py = y + Math.sin(a) * d * 0.8; const up = py < y - 1 && px < x + 3;
    p.rect(px, py, 2, 1, up ? '#8d9c62' : '#3c4731');
  }
  p.rect(6, 15, 2, 2, PAL.brass3).rect(21, 9, 2, 2, PAL.brass3).rect(24, 20, 2, 2, PAL.brass2).rect(13, 6, 2, 2, PAL.brass2);
};
const scrap: Painter = (p) => {
  p.ellipse(16, 20, 16, 5, O).ellipse(16, 14, 11, 9, O).ellipse(16, 19, 15, 4, '#5b5254').ellipse(16, 14, 10, 8, '#655b59');
  gear(p, 9, 13, 5, 8, 0.2, { ...GEAR, mid: PAL.copper1, hi: PAL.copper2, lo: PAL.copper0 }); gear(p, 23, 16, 4, 7, 0.5, GEAR);
  p.line(14, 6, 20, 12, PAL.iron3).line(14, 7, 20, 13, PAL.iron1); pipeH(p, 10, 19, 11, IRON, 4); p.box(9, 18, 13, 6, O);
  p.rect(16, 3, 5, 4, O).rect(17, 4, 3, 2, PAL.brass2); for (let i = 0; i < 16; i++) p.rect(3 + h2(i, 1, 91) * 26, 14 + h2(i, 2, 91) * 8, 2, 1, h2(i, 3, 91) > 0.5 ? PAL.iron2 : '#8d5a3c');
};
const coal: Painter = (p) => {
  p.ellipse(16, 15, 16, 5, O).ellipse(16, 10, 11, 8, O);
  for (let i = 0; i < 90; i++) { const a = h2(i, 1, 92) * 6.28; const d = Math.sqrt(h2(i, 2, 92)); const x = 16 + Math.cos(a) * d * 13; const y = 11 + Math.sin(a) * d * 6; p.rect(x, y, 3, 2, ['#2e2932', '#3a343e', '#443d48'][Math.floor(h2(i, 3, 92) * 3)]).px(x, y, h2(i, 4, 92) > 0.6 ? '#6b6472' : '#3a343e'); }
  p.rect(25, 2, 2, 12, O).rect(26, 2, 1, 11, PAL.wood2).rect(23, 1, 6, 2, PAL.wood1); // 刺さったシャベル
};
const tank: Painter = (p) => {
  for (const x of [4, 24]) p.rect(x, 34, 4, 21, O).rect(x + 1, 34, 2, 20, PAL.iron1).rect(x + 1, 34, 1, 20, PAL.iron2);
  p.line(7, 38, 24, 52, PAL.iron1).line(24, 38, 7, 52, PAL.iron1);
  p.rect(1, 9, 30, 28, O).ellipse(15.5, 9, 15, 6, O).ellipse(15.5, 36, 15, 4, O);
  for (let i = 0; i < 28; i++) { const k = i / 27; const c = k < 0.12 ? PAL.copper1 : k < 0.3 ? PAL.copper3 : k < 0.58 ? PAL.copper2 : k < 0.84 ? PAL.copper1 : PAL.copper0; p.rect(2 + i, 9, 1, 28, c); }
  p.ellipse(15.5, 8.5, 14, 5, PAL.copper2).ellipse(14, 7.5, 10, 3, PAL.copper3).ellipse(15.5, 36, 14, 3, PAL.copper0);
  for (const y of [15, 25, 33]) p.rect(2, y, 28, 2, PAL.copper0).rect(2, y, 28, 1, PAL.copper3);
  p.rect(10, 18, 12, 6, PAL.cream).box(9, 17, 14, 8, O).rect(12, 20, 8, 1, PAL.glass1).rect(12, 22, 5, 1, PAL.glass1); pipeV(p, 14, 38, 17, IRON, 4); p.rect(13, 38, 1, 17, O).rect(18, 38, 1, 17, O); flange(p, 13, 48, 6, 4, IRON);
};
const loco: Painter = (p) => {
  // 右向きの小型蒸気機関車
  const G1 = '#3f5a54'; const G2 = '#557870'; const G3 = '#7fa396'; const G0 = '#2a3d3b';
  p.rect(3, 11, 28, 33, O).rect(4, 14, 26, 29, G1).rect(4, 14, 26, 2, G2).rect(27, 14, 3, 29, G0);
  p.rect(1, 9, 32, 5, O).rect(2, 10, 30, 3, PAL.copper1).rect(2, 10, 30, 1, PAL.copper3);
  p.rect(8, 18, 17, 11, O).rect(9, 19, 15, 9, '#2b3140').line(11, 27, 18, 20, '#4d5a70').box(8, 18, 17, 11, PAL.brass1);
  p.rect(7, 33, 18, 7, G0).box(7, 33, 18, 7, PAL.brass1).rect(11, 35, 10, 3, PAL.brass2);
  p.rect(31, 18, 48, 24, O).ellipse(79, 30, 6, 12, O);
  for (let j = 0; j < 22; j++) { const k = j / 21; const c = k < 0.12 ? G2 : k < 0.3 ? G3 : k < 0.6 ? G2 : k < 0.82 ? G1 : G0; p.rect(32, 19 + j, 47, 1, c); }
  p.ellipse(79, 30, 5, 11, PAL.iron1).ellipse(80, 30, 3.5, 8, PAL.iron0).ellipse(80, 30, 1.5, 3, PAL.brass2);
  for (const x of [40, 54, 68]) p.rect(x, 18, 3, 24, PAL.brass1).rect(x, 18, 1, 24, PAL.brass3).rect(x, 18, 3, 1, O);
  // 煙突・蒸気だめ・汽笛
  p.rect(66, 4, 9, 15, O).rect(67, 6, 7, 13, PAL.iron1).rect(67, 6, 2, 13, PAL.iron2).rect(64, 2, 13, 5, O).rect(65, 3, 11, 3, PAL.copper2).rect(65, 3, 11, 1, PAL.copper3);
  p.ellipse(50, 17, 7, 7, O).ellipse(50, 17, 6, 6, PAL.brass2).ellipse(48, 15, 2.5, 2.5, PAL.brass3).rect(43, 18, 14, 3, G3);
  p.rect(37, 12, 3, 7, O).rect(38, 11, 1, 7, PAL.brass3);
  // 前照灯(顔)
  p.rect(82, 16, 8, 8, O).rect(83, 17, 6, 6, PAL.brass2).rect(84, 18, 4, 4, '#5a6b76').px(84, 18, PAL.white);
  p.rect(3, 42, 86, 4, O).rect(4, 43, 84, 2, PAL.hot1).rect(4, 43, 84, 1, PAL.hot2);
  // 車輪と連結棒
  for (const [x, r] of [[14, 6], [31, 6], [48, 6], [64, 4.5], [76, 4.5]] as const) {
    const cy = 54 - r; p.ellipse(x, cy, r + 1, r + 1, O).ellipse(x, cy, r, r, PAL.iron2).ellipse(x, cy, r - 1.6, r - 1.6, PAL.hot0);
    p.line(x - r + 2, cy, x + r - 2, cy, PAL.iron1).line(x, cy - r + 2, x, cy + r - 2, PAL.iron1).rect(x - 1, cy - 1, 2, 2, PAL.brass3);
  }
  p.rect(13, 49, 37, 3, O).rect(14, 50, 35, 1, PAL.iron3);
  p.line(86, 46, 94, 54, O); for (let i = 0; i < 8; i++) p.rect(85, 46 + i, 2 + i, 1, i % 2 ? PAL.iron1 : PAL.iron2).px(87 + i, 46 + i, O);
};
const pillar: Painter = (p) => {
  brickRect(p, 4, 8, 16, 50, { gap: '#28222c', tones: ['#4f4b57', '#5a5663', '#474350'], hi: '#76717f' }, 14);
  p.rect(3, 8, 1, 50, O).rect(20, 8, 1, 50, O); shade(p, 16, 8, 4, 50, 0.35);
  p.rect(1, 2, 22, 7, O).rect(2, 3, 20, 4, PAL.iron1).rect(2, 3, 20, 1, PAL.iron3).rect(1, 55, 22, 9, O).rect(2, 56, 20, 7, PAL.iron1).rect(2, 56, 20, 1, PAL.iron3).rect(2, 61, 20, 2, PAL.iron0);
  for (const y of [18, 38]) p.rect(3, y, 18, 3, PAL.brass1).rect(3, y, 18, 1, PAL.brass3).rect(3, y + 2, 18, 1, PAL.brass0);
  pipeV(p, 9, 21, 17, COPPER, 5); p.rect(8, 21, 1, 17, O).rect(14, 21, 1, 17, O);
};
const CAT = [
  '..O....O........',
  '.OhO..OhO.......',
  '.OhhOOhhO.......',
  '.OhhhhhhO.......',
  '.OEhhhhEO.......',
  '.OEhnnhEOOOO....',
  '.OhhhhhhOmmmO...',
  '..OOOOOOmmmmO...',
  '...OmcmmmmmmO...',
  '...OmmmmmmmdO...',
  '...OmOmmOmOdO...',
  '...OO.OO.OO.O...',
];
const cat: Painter = (p, f) => {
  const c = { O, h: PAL.brass2, m: PAL.brass1, d: PAL.brass0, c: PAL.brass3, n: PAL.hot1, E: f ? '#7be08a' : '#3a2a18' };
  // 背中のねじ。動いているあいだは回る
  if (f === 2) p.rect(11, 0, 1, 6, O).rect(9, 1, 5, 3, O).rect(10, 2, 3, 1, PAL.iron3); else p.rect(11, 1, 1, 5, O).rect(10, 0, 3, 4, O).rect(11, 1, 1, 2, PAL.iron3);
  // しっぽ
  if (f === 1) p.line(13, 9, 14, 5, O).line(14, 9, 15, 5, PAL.brass2); else if (f === 2) p.line(13, 9, 15, 7, O).line(13, 10, 15, 8, PAL.brass2); else p.rect(13, 10, 3, 2, O).rect(13, 10, 2, 1, PAL.brass1);
  p.sprite(0, 1, CAT, c).rect(3, 4, 4, 1, PAL.brass3);
};
const bubble: Painter = (p, f) => {
  const y = f;
  p.rect(1, y, 10, 8, O).rect(0, 1 + y, 12, 6, O).rect(1, 1 + y, 10, 6, PAL.cream).rect(2, y + 1, 8, 6, PAL.white).rect(4, 7 + y, 4, 2, O).rect(5, 6 + y, 2, 2, PAL.white);
  p.rect(5, 2 + y, 2, 2, PAL.hot2).rect(5, 5 + y, 2, 1, PAL.hot2);
};
const gearPainter = (r: number, teeth: number): Painter => (p, f) => { gear(p, p.w / 2, p.h / 2, r, teeth, (f / 4) * ((Math.PI * 2) / teeth), GEAR); };
/** 段のある丸い光。なめらかすぎず、ドット絵になじむ */
const light: Painter = (p) => {
  const n = p.w; const c = n / 2;
  const img = p.ctx.createImageData(n, n);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const d = Math.hypot(x + 0.5 - c, y + 0.5 - c) / c;
    let a = Math.max(0, 1 - d) ** 1.5;
    a = Math.floor(a * 14 + ((x + y) % 2 ? 0.35 : 0)) / 14;
    const i = (y * n + x) * 4;
    img.data[i] = img.data[i + 1] = img.data[i + 2] = 255;
    img.data[i + 3] = Math.round(a * 255);
  }
  p.ctx.putImageData(img, p.ox, 0);
};
const water: Painter = (p) => {
  for (let y = 0; y < p.h; y++) for (let x = 0; x < p.w; x++) {
    const v = Math.sin((x / p.w) * Math.PI * 4 + y * 0.9) + Math.sin((x / p.w) * Math.PI * 2 - y * 1.7) * 0.8;
    p.px(x, y, v > 1.35 ? '#6fa3a3' : v > 0.75 ? '#3f6f73' : v < -1.2 ? '#1f3b45' : '#2b5058');
  }
  for (let i = 0; i < 9; i++) p.rect(h2(i, 1, 95) * 60, h2(i, 2, 95) * p.h, 5, 1, '#a9cfc7');
};
const confetti: Painter = (p, f) => { p.rect(0, 0, 3, 2 + (f % 2), [PAL.hot2, PAL.brass3, PAL.glass2, PAL.ok][f]); };
const heat: Painter = (p, f) => {
  // エンカウント演出で飛ぶ、熱源セルの「たましい」
  p.rect(1, 1, 14, 14, O).rect(2, 2, 12, 12, f ? PAL.white : PAL.glass2).rect(3, 3, 10, 10, PAL.hot0).rect(4, 4, 8, 8, PAL.hot2).rect(5, 5, 6, 6, PAL.hot3).rect(6, 6, 4, 4, PAL.hot4);
  p.rect(3, 3, 3, 1, PAL.glass4).rect(3, 3, 1, 3, PAL.glass4);
};

export const propPainters: Record<string, Painter> = {
  town_lamp: lamp, town_barrel: (p) => barrelAt(p, 0, 0), town_crate: (p) => crateAt(p, 0, 0), town_crates: crates, town_sign: sign, town_board: board,
  town_bench: bench, town_fence: fence, town_tree: tree, town_scrap: scrap, town_coal: coal, town_tank: tank, town_loco: loco, town_pillar: pillar, town_cat: cat,
  town_bubble: bubble, town_gear_l: gearPainter(19, 14), town_gear_m: gearPainter(12, 10), town_light: light, town_water: water, town_confetti: confetti, town_heat: heat,
};
