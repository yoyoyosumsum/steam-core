import { PAL } from '../palette';
import type { Painter, PixelCanvas } from '../pixelCanvas';
import { brickRect, flange, gear, h2, pipeH, pipeV, shade, type BrickColors } from './util';

const COPPER = [PAL.copper0, PAL.copper1, PAL.copper2, PAL.copper3] as const;
const BRASS = [PAL.brass0, PAL.brass1, PAL.brass2, PAL.brass3] as const;
const IRON = [PAL.iron0, PAL.iron1, PAL.iron2, PAL.iron3] as const;
const GEAR = { ink: PAL.ink, lo: PAL.brass0, mid: PAL.brass1, hi: PAL.brass2, hub: PAL.brass3 };
const O = PAL.ink;

const RED: BrickColors = { gap: '#4a2b2c', tones: ['#8a4c40', '#94543f', '#7e443b', '#8a4c40'], hi: '#b06a50' };
const TAN: BrickColors = { gap: '#5a4236', tones: ['#a87c58', '#b0855f', '#9c7150'], hi: '#c9a077' };
const GREY: BrickColors = { gap: '#443d42', tones: ['#766c69', '#7f7670', '#6c6262'], hi: '#978c82' };
const DARK: BrickColors = { gap: '#2a2027', tones: ['#523a3d', '#5b4042', '#493438'], hi: '#6f4f4c' };

/** 台形の瓦屋根 */
function roof(p: PixelCanvas, x: number, y: number, w: number, h: number, inset: number, c: { lo: string; mid: string; hi: string; line: string }): void {
  for (let j = 0; j < h; j++) {
    const k = Math.round((1 - j / h) * inset);
    const x0 = x + k; const ww = w - k * 2;
    const row = Math.floor(j / 4); const lj = j % 4;
    for (let i = 0; i < ww; i++) {
      const gx = x0 + i + (row % 2 ? 3 : 0);
      const cell = Math.floor(gx / 6); const lx = gx - cell * 6;
      const v = h2(cell, row, 17 + x);
      let col = v > 0.72 ? c.hi : v < 0.25 ? c.lo : c.mid;
      if (lj === 3 && lx !== 2 && lx !== 3) col = c.line;
      if (lj === 2 && (lx === 5 || lx === 0)) col = c.line;
      if (lj === 0 && lx > 0 && lx < 4 && v > 0.3) col = c.hi;
      if (i > ww * 0.82) col = col === c.hi ? c.mid : col === c.mid ? c.lo : col;
      p.px(x0 + i, y + j, col);
    }
    p.px(x0 - 1, y + j, O).px(x0 + ww, y + j, O);
  }
  p.rect(x + inset, y - 2, w - inset * 2, 1, O).rect(x + inset - 1, y - 1, w - inset * 2 + 2, 2, c.hi).rect(x + inset, y + 1, w - inset * 2, 1, c.line);
  // 軒
  p.rect(x - 2, y + h, w + 4, 3, PAL.wood1).rect(x - 2, y + h, w + 4, 1, PAL.wood2).rect(x - 2, y + h + 3, w + 4, 1, O).rect(x - 3, y + h, 1, 3, O).rect(x + w + 2, y + h, 1, 3, O);
}
function chimney(p: PixelCanvas, x: number, y: number, h: number, c: BrickColors = RED): void {
  p.rect(x - 1, y, 10, h, O);
  brickRect(p, x, y + 3, 8, h - 3, { ...c }, 3);
  p.rect(x - 1, y, 10, 3, '#7f7670').rect(x - 1, y, 10, 1, '#a49a8c').box(x - 2, y - 1, 12, 5, O).rect(x + 1, y, 6, 1, O);
  shade(p, x + 6, y + 4, 2, h - 4, 0.3);
}
export function window_(p: PixelCanvas, x: number, y: number, w: number, h: number, lit: boolean, arch = false): void {
  p.rect(x - 1, y - 1, w + 2, h + 2, O).rect(x, y, w, h, PAL.wood1);
  p.rect(x + 1, y + 1, w - 2, h - 2, lit ? PAL.hot3 : '#2b3140');
  if (lit) p.rect(x + 1, y + 1, w - 2, h - 5, PAL.hot4).rect(x + 1, y + 1, w - 2, 1, '#fff3c4');
  else p.line(x + 2, y + h - 4, x + w - 4, y + 2, '#4d5a70').line(x + 3, y + h - 4, x + w - 3, y + 2, '#3b4558');
  p.rect(x + Math.floor(w / 2), y + 1, 1, h - 2, PAL.wood1).rect(x + 1, y + Math.floor(h / 2), w - 2, 1, PAL.wood1);
  if (arch) p.px(x - 1, y - 1, 'rgba(0,0,0,0)').rect(x + 1, y - 3, w - 2, 1, O).rect(x + 1, y - 2, w - 2, 1, PAL.stone3).rect(x, y - 1, w, 1, PAL.stone3);
  p.rect(x - 2, y + h, w + 4, 2, PAL.stone3).rect(x - 2, y + h + 2, w + 4, 1, O);
}
function door(p: PixelCanvas, x: number, y: number, w: number, h: number, c1: string, c0: string, lit: boolean): void {
  p.rect(x - 2, y - 2, w + 4, h + 2, PAL.stone2).rect(x - 2, y - 2, w + 4, 1, PAL.stone3).box(x - 3, y - 3, w + 6, h + 3, O);
  p.rect(x, y, w, h, c1);
  for (let i = 3; i < w; i += 4) p.rect(x + i, y, 1, h, c0);
  p.rect(x, y, w, 1, c0).rect(x, y + 3, w, 1, PAL.iron1).rect(x, y + h - 5, w, 1, PAL.iron1);
  p.rect(x + 3, y + 5, w - 6, 5, O).rect(x + 4, y + 6, w - 8, 3, lit ? PAL.hot4 : '#2b3140');
  p.rect(x + w - 3, y + Math.floor(h / 2) + 1, 2, 2, PAL.brass3).px(x + w - 2, y + Math.floor(h / 2) + 2, PAL.brass0);
}
function base(p: PixelCanvas, x: number, w: number, y: number, h = 5): void {
  p.rect(x, y, w, h, '#625857').rect(x, y, w, 1, '#8a7f77');
  for (let i = 0; i < w; i += 9) p.rect(x + i, y, 1, h, '#443d42');
  p.rect(x, y + h - 1, w, 1, '#352f35');
}
/** 壁の両端の陰影と輪郭 */
function wallEdge(p: PixelCanvas, x: number, y: number, w: number, h: number): void {
  p.rect(x - 1, y, 1, h, O).rect(x + w, y, 1, h, O);
  shade(p, x + w - 4, y, 4, h, 0.22);
  p.rect(x, y, 1, h, 'rgba(255,224,170,0.18)');
  shade(p, x, y, w, 3, 0.4);
}

const houseA: Painter = (p, f) => {
  const lit = f > 0;
  chimney(p, 46, 3, 24, TAN);
  brickRect(p, 4, 44, 56, 36, RED, 1); wallEdge(p, 4, 46, 56, 34); base(p, 4, 56, 75);
  roof(p, 2, 16, 60, 28, 7, { lo: '#4d5a55', mid: '#5f7168', hi: '#7c9082', line: '#33403f' });
  // 屋根窓
  p.rect(12, 20, 18, 16, O).rect(13, 21, 16, 15, '#8a4c40').rect(13, 21, 16, 2, '#b06a50');
  p.line(11, 21, 20, 13, O).line(30, 21, 21, 13, O);
  for (let i = 0; i < 8; i++) p.rect(20 - i, 14 + i, 2 + i * 2, 1, i < 2 ? '#7c9082' : '#5f7168');
  window_(p, 16, 24, 10, 10, lit);
  window_(p, 8, 54, 13, 13, lit, true); window_(p, 43, 54, 13, 13, lit, true);
  door(p, 26, 55, 12, 21, '#4e6a63', '#38504c', lit);
  p.rect(23, 76, 18, 4, PAL.stone2).rect(23, 76, 18, 1, PAL.stone3).rect(22, 79, 20, 1, O);
  pipeV(p, 60, 40, 38, COPPER, 4); flange(p, 59, 56, 6, 4, COPPER);
  // 花箱
  p.rect(7, 70, 15, 4, PAL.wood1).rect(7, 70, 15, 1, PAL.wood2).box(6, 69, 17, 6, O);
  for (let i = 0; i < 5; i++) p.rect(8 + i * 3, 67, 2, 2, '#76845a').px(8 + i * 3, 66, i % 2 ? PAL.hot3 : PAL.brass3);
};
const houseB: Painter = (p, f) => {
  const lit = f > 0;
  chimney(p, 8, 8, 24, RED);
  brickRect(p, 4, 38, 56, 42, TAN, 2); wallEdge(p, 4, 40, 56, 40); base(p, 4, 56, 75);
  roof(p, 2, 18, 60, 20, 5, { lo: '#7a3d32', mid: '#94503c', hi: '#b96e4e', line: '#552a28' });
  // 木組み
  for (const x of [4, 22, 40, 58]) p.rect(x, 42, 2, 17, PAL.wood1).rect(x, 42, 1, 17, PAL.wood2);
  p.rect(4, 58, 56, 3, PAL.wood1).rect(4, 58, 56, 1, PAL.wood2).rect(4, 61, 56, 1, '#4a3428');
  p.line(6, 57, 21, 43, PAL.wood1).line(42, 43, 57, 57, PAL.wood1);
  window_(p, 25, 44, 13, 11, lit); 
  window_(p, 41, 63, 14, 9, lit);
  door(p, 12, 62, 12, 14, '#8a4030', '#632b26', lit);
  p.rect(9, 76, 18, 4, PAL.stone2).rect(9, 76, 18, 1, PAL.stone3);
  // ぬいぐるみ
  p.rect(33, 50, 3, 4, '#7a5236').px(33, 49, '#7a5236').px(35, 49, '#7a5236').px(34, 51, '#d8b48a');
  // 歯車の看板
  p.rect(30, 62, 1, 5, O); gear(p, 31, 69, 4, 7, 0, GEAR);
  pipeH(p, 40, 39, 22, IRON, 4); pipeV(p, 60, 39, 40, IRON, 4); flange(p, 59, 52, 6, 4, IRON);
};
const houseC: Painter = (p, f) => {
  const lit = f > 0;
  chimney(p, 26, 4, 22, GREY);
  brickRect(p, 4, 40, 56, 40, GREY, 3); wallEdge(p, 4, 42, 56, 38); base(p, 4, 56, 75);
  roof(p, 2, 16, 60, 24, 6, { lo: '#3f4a63', mid: '#4f5d78', hi: '#6d7c96', line: '#2c3347' });
  // 日よけ
  for (let i = 0; i < 54; i++) for (let j = 0; j < 9; j++) p.px(5 + i, 50 + j, Math.floor(i / 6) % 2 ? (j > 6 ? '#c9b48c' : PAL.cream) : (j > 6 ? '#8a2a26' : '#b63a30'));
  for (let i = 0; i < 54; i += 6) p.rect(5 + i, 59, 6, 1, O).px(5 + i, 58, O).px(10 + i, 58, O);
  p.rect(4, 49, 56, 1, O).rect(4, 49, 1, 10, O).rect(59, 49, 1, 10, O);
  p.rect(18, 42, 28, 7, PAL.wood0).box(17, 41, 30, 9, O).rect(18, 42, 28, 1, PAL.wood2);
  for (const x of [22, 28, 34, 40]) p.rect(x, 44, 3, 3, PAL.brass2).px(x, 44, PAL.brass3);
  // ショーウィンドウ
  p.rect(6, 61, 30, 14, O).rect(7, 62, 28, 12, lit ? PAL.hot3 : '#2b3140').rect(7, 62, 28, 7, lit ? PAL.hot4 : '#343c4e');
  p.rect(7, 73, 28, 1, PAL.wood2);
  for (const [x, c] of [[10, '#7fd0e2'], [17, '#e7a67c'], [24, '#f8efd8'], [30, '#7fd0e2']] as const) p.rect(x, 69, 4, 4, c).rect(x + 1, 67, 2, 2, c).rect(x, 72, 4, 1, 'rgba(23,19,26,0.4)');
  p.line(18, 68, 21, 72, O); // われたツボ
  door(p, 42, 62, 12, 14, '#5b4a73', '#42365a', lit);
  p.rect(39, 76, 18, 4, PAL.stone2).rect(39, 76, 18, 1, PAL.stone3);
};

const furnace: Painter = (p, f) => {
  const lit = f > 0;
  // 煙突
  for (const [x, y, w] of [[14, 2, 14], [88, 10, 11]] as const) {
    p.rect(x - 1, y, w + 2, 60, O); brickRect(p, x, y + 4, w, 56, DARK, x); shade(p, x + w - 4, y + 4, 4, 56, 0.3);
    p.rect(x - 2, y, w + 4, 4, PAL.iron1).rect(x - 2, y, w + 4, 1, PAL.iron3).box(x - 3, y - 1, w + 6, 6, O).rect(x + 1, y, w - 2, 1, O);
    p.rect(x - 1, y + 24, w + 2, 3, PAL.iron1).rect(x - 1, y + 24, w + 2, 1, PAL.iron2);
    if (lit) p.rect(x + 1, y, w - 2, 1, f === 2 ? PAL.hot3 : PAL.hot2);
  }
  // 建屋
  brickRect(p, 4, 44, 104, 52, DARK, 8); wallEdge(p, 4, 46, 104, 50); base(p, 4, 104, 91);
  // 波板の屋根
  for (let j = 0; j < 14; j++) { const k = Math.round((13 - j) * 0.4); for (let i = k; i < 108 - k; i++) { const m = i % 6; p.px(2 + i, 32 + j, m === 0 ? '#3a2a2c' : m < 3 ? '#8b5a48' : '#6e463b'); } }
  for (let i = 0; i < 26; i++) { const x = 4 + Math.floor(h2(i, 1, 60) * 100); p.rect(x, 33 + Math.floor(h2(i, 2, 60) * 9), 3, 2, h2(i, 3, 60) > 0.5 ? '#a5694c' : '#553832'); }
  p.rect(1, 46, 110, 2, PAL.iron1).rect(1, 46, 110, 1, PAL.iron2).box(0, 45, 112, 4, O).rect(4, 31, 104, 1, O);
  // 巨大な炉の口
  p.ellipse(56, 66, 27, 27, O).ellipse(56, 66, 26, 26, PAL.iron0).ellipse(55, 65, 25, 25, PAL.iron1).ellipse(56, 66, 21, 21, O).ellipse(56, 66, 20, 20, lit ? PAL.hot0 : '#1d171d');
  p.rect(28, 78, 56, 18, O); brickRect(p, 29, 82, 54, 9, DARK, 9); base(p, 29, 54, 91);
  for (let i = 0; i < 12; i++) { const a = Math.PI + (i * Math.PI) / 11; p.rect(55 + Math.cos(a) * 23.5, 65 + Math.sin(a) * 23.5, 2, 2, PAL.iron3).px(56 + Math.cos(a) * 23.5, 66 + Math.sin(a) * 23.5, PAL.iron0); }
  if (lit) {
    for (let x = 37; x < 76; x++) {
      const top = 78 - Math.sqrt(Math.max(0, 380 - (x - 56) ** 2)) * (0.55 + 0.45 * h2(Math.floor(x / 3), f, 61));
      for (let y = Math.round(top); y < 80; y++) {
        if ((x - 56) ** 2 + (y - 66) ** 2 > 390) continue;
        const k = (y - top) / (80 - top);
        p.px(x, y, k > 0.7 ? '#fff3c4' : k > 0.45 ? PAL.hot4 : k > 0.22 ? PAL.hot3 : PAL.hot2);
      }
    }
  } else {
    p.ellipse(56, 79, 15, 3, '#4a4348').ellipse(54, 78, 9, 2, '#5f5659');
  }
  // 炉格子
  for (let x = 40; x < 74; x += 6) p.rect(x, 74, 2, 8, O).px(x, 74, PAL.iron2);
  p.rect(35, 80, 42, 3, PAL.iron1).rect(35, 80, 42, 1, PAL.iron3).box(34, 79, 44, 5, O);
  // 左右の設備
  window_(p, 10, 56, 14, 11, lit); window_(p, 88, 56, 14, 11, lit);
  door(p, 11, 74, 12, 17, PAL.iron1, PAL.iron0, lit);
  pipeV(p, 92, 72, 20, COPPER, 6); flange(p, 91, 78, 8, 4, COPPER); pipeH(p, 82, 72, 20, COPPER, 6); 
  p.ellipse(101, 82, 5, 5, O).ellipse(101, 82, 4, 4, PAL.brass2).ellipse(101, 82, 2.6, 2.6, PAL.cream).line(101, 82, lit ? 103 : 99, 80, PAL.hot1);
};

const switchHut: Painter = (p, f) => {
  const lit = f > 0;
  // コイル塔
  for (const x of [12, 60]) {
    p.rect(x + 3, 12, 4, 28, O).rect(x + 4, 12, 2, 28, PAL.iron2);
    for (let y = 16; y < 38; y += 5) p.ellipse(x + 4.5, y, 6, 2, O).ellipse(x + 4.5, y - 0.5, 5, 1, PAL.copper2).rect(x + 1, y - 1, 3, 1, PAL.copper3);
    p.ellipse(x + 4.5, 8, 5, 5, O).ellipse(x + 4.5, 8, 4, 4, lit ? '#8fe4ff' : PAL.iron2).ellipse(x + 3.5, 7, 1.5, 1.5, lit ? PAL.white : PAL.iron3);
  }
  if (lit) {
    // 塔の間を走る放電
    let y = 8; for (let x = 22; x < 60; x += 4) { const ny = 8 + Math.round((h2(x, f, 70) - 0.5) * 14); p.line(x, y, x + 4, ny, f === 2 ? PAL.volt : '#bff2ff'); y = ny; }
  }
  // 小屋
  p.rect(5, 38, 70, 42, O);
  for (let i = 0; i < 68; i++) p.rect(6 + i, 42, 1, 36, i % 17 === 0 ? '#3d4a52' : i % 17 === 1 ? '#7d8f96' : '#5b6d75');
  p.rect(6, 60, 68, 1, '#45545c'); for (let i = 9; i < 74; i += 17) for (const yy of [45, 57, 63, 74]) p.rect(i, yy, 2, 2, '#8fa1a6').px(i + 1, yy + 1, '#35424a');
  shade(p, 68, 42, 6, 36, 0.25);
  for (let i = 0; i < 40; i++) { const x = 7 + Math.floor(h2(i, 1, 71) * 64); const y = 60 + Math.floor(h2(i, 2, 71) * 17); p.px(x, y, '#8d5a3c').px(x, y + 1, '#74492f'); }
  p.rect(2, 36, 76, 6, PAL.iron1).rect(2, 36, 76, 1, PAL.iron3).rect(2, 41, 76, 1, PAL.iron0).box(1, 35, 78, 8, O);
  p.rect(5, 77, 70, 3, '#443d42');
  // 大きな盤面
  p.rect(14, 45, 38, 24, O).rect(15, 46, 36, 22, '#2b3238').box(15, 46, 36, 22, PAL.brass1);
  for (let r = 0; r < 3; r++) for (let c = 0; c < 6; c++) {
    const on = lit && h2(c, r, 72 + f) > 0.35;
    const col = [PAL.hot2, PAL.volt, '#7be08a'][(c + r) % 3];
    p.rect(18 + c * 5, 49 + r * 4, 3, 2, on ? col : '#4a4550'); if (on) p.px(18 + c * 5, 49 + r * 4, PAL.white);
  }
  for (let c = 0; c < 5; c++) { p.rect(19 + c * 6, 61, 3, 5, O); p.rect(20 + c * 6, lit ? 60 : 63, 1, 4, PAL.iron3).rect(19 + c * 6, lit ? 60 : 65, 3, 1, PAL.hot2); }
  // 扉と注意書き
  door(p, 57, 56, 12, 21, '#8a7a3a', '#5e5226', lit);
  p.rect(60, 66, 6, 6, O); p.line(63, 66, 61, 69, PAL.volt).line(61, 69, 64, 69, PAL.volt).line(64, 69, 62, 71, PAL.volt);
  // 太いケーブル
  for (const [x0, y0, x1] of [[8, 70, 2], [48, 69, 54]] as const) p.line(x0, y0, x1, 79, O).line(x0 + 1, y0, x1 + 1, 79, '#6b3b32').line(x0 + 2, y0, x1 + 2, 79, O);
};

const monument: Painter = (p, f) => {
  const lit = f > 0;
  const a = (f * Math.PI) / 8;
  // 台座
  p.ellipse(32, 63, 31, 9, O).ellipse(32, 62, 30, 8, '#6d6360').ellipse(32, 60, 30, 8, '#94887d').ellipse(32, 60, 27, 6, '#80746e').ellipse(31, 59, 25, 5, '#8a7e76');
  // 左右に分かれる配管
  for (const s of [-1, 1]) {
    const x = s < 0 ? 5 : 40;
    pipeH(p, x, 42, 19, COPPER, 7); p.rect(x, 41, 19, 1, O).rect(x, 49, 19, 1, O);
    const ex = s < 0 ? 4 : 53;
    pipeV(p, ex, 42, 20, COPPER, 7); p.rect(ex - 1, 41, 1, 21, O).rect(ex + 7, 41, 1, 21, O).rect(ex, 41, 7, 1, O);
    flange(p, ex - 1, 54, 9, 5, COPPER); p.box(ex - 2, 53, 11, 7, O); flange(p, ex - 1, 54, 9, 5, COPPER);
    flange(p, s < 0 ? 16 : 44, 40, 4, 11, BRASS);
  }
  // 中央の大釜
  p.rect(19, 18, 26, 42, O).ellipse(32, 18, 13, 9, O).ellipse(32, 59, 13, 4, O);
  for (let i = 0; i < 24; i++) { const k = i / 23; const c = k < 0.1 ? PAL.brass1 : k < 0.32 ? PAL.brass3 : k < 0.6 ? PAL.brass2 : k < 0.85 ? PAL.brass1 : PAL.brass0; const top = 18 - Math.sqrt(Math.max(0, 1 - ((i - 11.5) / 12) ** 2)) * 8; p.rect(20 + i, top, 1, 60 - top, c); }
  for (const y of [22, 38, 54]) { p.rect(19, y, 26, 3, PAL.copper1).rect(19, y, 26, 1, PAL.copper3).rect(19, y + 2, 26, 1, PAL.copper0); for (let x = 21; x < 45; x += 4) p.px(x, y + 1, PAL.brass3); }
  // のぞき窓
  p.ellipse(32, 46, 6, 6, O).ellipse(32, 46, 5, 5, PAL.iron2).ellipse(32, 46, 3.6, 3.6, lit ? PAL.hot2 : '#2b2630'); if (lit) p.ellipse(31.5, 45.5, 2, 2, f % 2 ? PAL.hot4 : PAL.hot3);
  // バルブ輪
  const wheel = (cx: number, cy: number, r: number, c: string, hi: string, ang: number) => {
    p.ellipse(cx, cy, r + 1, r + 1, O).ellipse(cx, cy, r, r, c).ellipse(cx, cy, r - 2, r - 2, O);
    for (let i = 0; i < 4; i++) { const t = ang + (i * Math.PI) / 2; p.line(cx, cy, cx + Math.cos(t) * (r - 1), cy + Math.sin(t) * (r - 1), c); }
    for (let t = 2.6; t < 4.6; t += 0.12) p.px(Math.round(cx + Math.cos(t) * r), Math.round(cy + Math.sin(t) * r), hi);
    p.rect(cx - 1, cy - 1, 2, 2, PAL.brass3);
  };
  wheel(32, 30, 7, PAL.hot1, PAL.hot3, a); wheel(12, 38, 5, PAL.hot1, PAL.hot3, -a); wheel(52, 38, 5, PAL.hot1, PAL.hot3, -a);
  // 頂上の汽笛
  p.rect(29, 2, 6, 10, O).rect(30, 3, 4, 9, PAL.brass2).rect(30, 3, 1, 9, PAL.brass3).rect(27, 0, 10, 3, O).rect(28, 1, 8, 1, PAL.brass3).rect(31, 6, 2, 2, O);
};

const gateDoor: Painter = (p, f) => {
  const lift = f * 11;
  const b = 48 - lift;
  if (b > 12) {
    p.rect(4, 0, 56, b, O);
    for (let y = 0; y < b - 1; y++) {
      const v = (y + lift) % 48;
      for (let x = 5; x < 59; x++) {
        const lx = (x - 5) % 9;
        let c = '#6d4a35';
        if (lx === 0) c = '#94664a'; else if (lx === 8) c = '#3d2a23'; else if (h2(x, Math.floor(v / 6), 55) > 0.8) c = '#7a553d';
        if (v % 16 < 3) c = v % 16 === 0 ? PAL.iron3 : v % 16 === 2 ? PAL.iron0 : PAL.iron1;
        p.px(x, y, c);
      }
      if (v % 16 === 1) for (let x = 9; x < 59; x += 9) p.px(x, y, PAL.brass3);
    }
    p.rect(5, b - 2, 54, 1, PAL.iron2).rect(4, b - 1, 56, 1, O);
    const cy = 30 - lift;
    if (cy > -8) gear(p, 32, cy, 9, 10, 0, GEAR);
  }
};
const gateArch: Painter = (p, f) => {
  const st: BrickColors = { gap: '#443a3d', tones: ['#8a7e76', '#94887d', '#80746e'], hi: '#b3a696' };
  brickRect(p, 0, 2, 64, 17, st, 12); p.rect(0, 0, 64, 3, '#c9bda8').rect(0, 2, 64, 1, O).rect(0, 19, 64, 1, O);
  shade(p, 5, 20, 54, 4, 0.5);
  for (const x of [0, 59]) { brickRect(p, x, 19, 5, 29, st, 13 + x); p.rect(x === 0 ? 5 : 58, 19, 1, 29, O).rect(x, 44, 5, 4, '#a49a8c'); }
  // 銘板と灯り
  p.rect(20, 5, 24, 10, O).rect(21, 6, 22, 8, PAL.wood1).box(21, 6, 22, 8, PAL.brass1);
  gear(p, 32, 10, 3, 6, 0, { ...GEAR, mid: PAL.brass2 });
  p.rect(24, 9, 3, 2, PAL.brass3).rect(37, 9, 3, 2, PAL.brass3);
  for (const x of [9, 52]) p.ellipse(x, 10, 3, 3, O).ellipse(x, 10, 2, 2, f ? PAL.hot4 : '#4a4550').px(x - 1, 9, f ? PAL.white : PAL.iron2);
};

/** 駅舎。切符の窓口と、街灯代わりの丸い灯り。掲げた時計は、針が取れて文字盤だけ */
const stationHouse: Painter = (p, f) => {
  const lit = f > 0;
  chimney(p, 76, 4, 22, RED);
  brickRect(p, 5, 42, 86, 38, TAN, 21); wallEdge(p, 5, 44, 86, 36); base(p, 5, 86, 75);
  roof(p, 3, 20, 90, 22, 8, { lo: '#3f5450', mid: '#4f6a63', hi: '#6d8a7c', line: '#2a3a39' });
  // 真ん中の破風と、駅名の板
  for (let i = 0; i < 16; i++) p.rect(48 - i - 1, 13 + i, 2 + i * 2, 1, i < 2 ? '#8fa894' : '#4f6a63').px(47 - i - 1, 13 + i, O).px(48 + i + 1, 13 + i, O);
  p.rect(33, 29, 30, 14, O); brickRect(p, 34, 29, 28, 13, TAN, 22);
  p.ellipse(48, 28, 7, 7, O).ellipse(48, 28, 6, 6, PAL.brass1).ellipse(47.5, 27.5, 5.4, 5.4, PAL.brass2).ellipse(48, 28, 4.4, 4.4, lit ? '#fff3c4' : '#b9ad8e');
  for (let i = 0; i < 12; i++) p.px(Math.round(48 + Math.cos(i * 0.5236) * 3.6 - 0.5), Math.round(28 + Math.sin(i * 0.5236) * 3.6 - 0.5), O);
  p.rect(28, 45, 40, 9, O).rect(29, 46, 38, 7, PAL.wood1).rect(29, 46, 38, 1, PAL.wood2).box(29, 46, 38, 7, PAL.brass1);
  for (const [x, w] of [[33, 5], [40, 3], [45, 6], [53, 4], [59, 4]] as const) p.rect(x, 49, w, 2, PAL.brass3);
  // 窓口。カーテンがしまっている
  p.rect(33, 58, 30, 15, O).rect(34, 59, 28, 13, lit ? PAL.hot3 : '#2b3140');
  for (let i = 0; i < 28; i++) p.rect(34 + i, 59, 1, 11, i % 4 === 0 ? '#5e2a30' : i % 4 === 1 ? '#a8505a' : '#8a3d47');
  if (lit) p.rect(47, 59, 2, 11, PAL.hot4);
  p.rect(31, 71, 34, 4, PAL.wood1).rect(31, 71, 34, 1, PAL.wood2).box(30, 70, 36, 6, O);
  window_(p, 11, 56, 14, 14, lit, true); window_(p, 71, 56, 14, 14, lit, true);
  // 軒先の丸い灯り
  for (const x of [28, 67]) p.rect(x - 1, 55, 2, 3, PAL.iron1).ellipse(x, 60, 3, 3, O).ellipse(x, 60, 2, 2, lit ? PAL.hot4 : '#4a4550').px(x - 1, 59, lit ? PAL.white : PAL.iron2);
  pipeV(p, 91, 44, 35, COPPER, 4); flange(p, 90, 60, 6, 4, COPPER);
};
/** 門前広場の噴水 0=涸れている 1..4=水がめぐる */
const fountain: Painter = (p, f) => {
  const on = f > 0;
  const W0 = ['#2f5a66', '#4f8a99', '#8fc6d2', '#d9f3f6'];
  // 外の池
  p.ellipse(40, 41, 38, 14, O).ellipse(40, 41, 37, 13, '#5d5557').ellipse(40, 38, 37, 13, '#a49a8c').ellipse(40, 38.5, 33, 10.5, '#6b605a').ellipse(40, 39.5, 32, 10, on ? W0[0] : '#4b4143');
  for (let i = 0; i < 18; i++) { const a = (i / 18) * Math.PI * 2; p.rect(Math.round(40 + Math.cos(a) * 35), Math.round(38 + Math.sin(a) * 11.8), 1, 2, '#7f7670'); }
  for (let x = 4; x < 76; x += 8) p.rect(x, 41 + Math.round(Math.sqrt(Math.max(0, 1 - ((x - 40) / 37) ** 2)) * 12), 1, 3, '#443d42');
  if (on) {
    p.ellipse(40, 39, 30, 8.6, W0[1]);
    for (let i = 0; i < 15; i++) { const a = h2(i, 1, 90) * 6.28; const r = 0.35 + h2(i, 2, 90) * 0.55; p.rect(Math.round(40 + Math.cos(a) * 29 * r + ((f + i) % 4) * 2 - 3), Math.round(39 + Math.sin(a) * 8 * r), 3 + (i % 3), 1, i % 2 ? W0[2] : W0[3]); }
  } else {
    // ひびと落ち葉とコイン
    p.line(22, 38, 30, 42, '#352f35').line(30, 42, 36, 41, '#352f35').line(52, 36, 58, 41, '#352f35');
    for (const [x, y, c] of [[18, 40, '#8d5a3c'], [27, 45, '#a3762c'], [49, 45, '#8d5a3c'], [60, 39, '#94664a'], [56, 44, '#a3762c']] as const) p.rect(x, y, 3, 2, c).px(x + 1, y - 1, c);
    for (const [x, y] of [[33, 46], [45, 43], [63, 42]] as const) p.rect(x, y, 2, 1, PAL.brass3);
  }
  // 柱と、上の皿
  p.rect(35, 18, 10, 22, O).rect(36, 18, 8, 21, '#94887d').rect(36, 18, 2, 21, '#b3a696').rect(42, 18, 2, 21, '#6b605a').rect(33, 36, 14, 5, O).rect(34, 37, 12, 3, '#a49a8c');
  p.ellipse(40, 18, 17, 6, O).ellipse(40, 18, 16, 5, '#7f7670').ellipse(40, 16, 16, 5, '#b3a696').ellipse(40, 16, 13.5, 3.6, on ? W0[1] : '#5d5557');
  // てっぺんの歯車の飾り
  p.rect(38, 8, 4, 8, O).rect(39, 8, 2, 8, PAL.brass1); gear(p, 40, 6, 4, 8, 0, GEAR);
  if (!on) return;
  for (const s of [-1, 1]) for (let i = 0; i < 9; i++) { const x = 40 + s * (2 + i * 1.5); p.px(Math.round(x), Math.round(3 + (i * i) / 6), (i + f) % 3 ? W0[2] : W0[3]); }
  for (let i = 0; i < 9; i++) { const x = 25 + i * 3.75; const k = Math.sqrt(1 - ((x - 40) / 17) ** 2); const y0 = Math.round(17 + k * 4); const y1 = Math.round(34 + k * 7); for (let y = y0; y < y1; y++) if ((y + f * 2 + i) % 5 !== 0) p.px(Math.round(x), y, (y + f + i) % 3 ? W0[2] : W0[3]); p.rect(Math.round(x) - 1, y1, 3, 1, W0[3]); }
};

export const buildingPainters: Record<string, Painter> = {
  town_station: stationHouse, town_fountain: fountain,
  town_house_a: houseA, town_house_b: houseB, town_house_c: houseC,
  town_furnace: furnace, town_switch: switchHut, town_monument: monument,
  town_gate: gateDoor, town_gate_arch: gateArch,
};
