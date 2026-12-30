import type { CoreId, Rot } from '../../types';
import { CORE_IDS } from '../../data/cores';
import { shapeOf } from '../../core/board';
import { PAL } from '../palette';
import type { Painter, PixelCanvas } from '../pixelCanvas';
import { R, cylH, cylV, layer, rivet } from './kit';

const C = 14; // 1マス=14ドット

/** 赤く発光する熱源セル（12x12の中身） */
function hotCell(p: PixelCanvas, x: number, y: number, s: number): void {
  p.rect(x, y, s, s, PAL.hot0);
  p.rect(x + 1, y + 1, s - 2, s - 2, PAL.hot1);
  p.rect(x + 1, y + 1, s - 3, s - 3, PAL.hot2);
  p.rect(x + 3, y + 3, s - 6, s - 6, PAL.hot3);
  p.rect(x + 4, y + 4, s - 8, s - 8, PAL.hot4);
  // 放熱フィンの影と、左上の照り
  p.px(x + 1, y + 1, PAL.hot3).rect(x + 2, y + 1, 3, 1, PAL.hot3).rect(x + 1, y + 2, 1, 3, PAL.hot3);
  p.px(x + s - 3, y + s - 3, PAL.hot1).px(x + 3, y + s - 4, PAL.hot2).px(x + s - 4, y + 3, PAL.hot2);
}
/** 厚みのある耐熱ガラス（中身入り） */
function glassCell(p: PixelCanvas, x: number, y: number, s: number): void {
  p.rect(x, y, s, s, PAL.glass1);
  p.rect(x + 1, y + 1, s - 2, s - 2, PAL.glass2);
  p.rect(x + 1, y + 1, s - 2, 1, PAL.glass3).rect(x + 1, y + 1, 1, s - 2, PAL.glass3);
  p.rect(x + 1, y + s - 2, s - 2, 1, '#5fb4ca').rect(x + s - 2, y + 1, 1, s - 2, '#5fb4ca');
  // 斜めのガラスの照り返し
  for (let i = 0; i < 5; i++) p.rect(x + 7 - i, y + 2 + i, 2, 1, PAL.glass4);
  p.px(x + s - 4, y + s - 5, PAL.glass3).px(x + s - 5, y + s - 4, PAL.glass3);
}

function piece(core: CoreId): Painter {
  return (p, f) => {
    const s = shapeOf(core, f as Rot);
    const N = C * 2;
    // 外枠: 濃い縁 → 明るいガラスの厚み
    p.rect(0, 0, N, N, '#10303f');
    p.rect(1, 1, N - 2, N - 2, PAL.glass3);
    p.rect(1, N - 2, N - 2, 1, PAL.glass1).rect(N - 2, 1, 1, N - 2, PAL.glass1);
    p.rect(2, 2, N - 4, N - 4, '#1c4256');
    for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) {
      const x = 2 + j * 12; const y = 2 + i * 12;
      if (s[i][j] === 'R') hotCell(p, x, y, 12); else glassCell(p, x, y, 12);
    }
    // 角丸
    for (const [cx, cy] of [[0, 0], [N - 1, 0], [0, N - 1], [N - 1, N - 1]]) p.clear(cx, cy, 1, 1);
    // 四隅の真鍮留め具
    for (const [cx, cy, a, b] of [[1, 1, 1, 1], [N - 2, 1, -1, 1], [1, N - 2, 1, -1], [N - 2, N - 2, -1, -1]] as const) {
      p.px(cx, cy, PAL.brass3).px(cx + a, cy, PAL.brass2).px(cx, cy + b, PAL.brass2).px(cx + a, cy + b, PAL.brass1);
      p.px(cx + a * 2, cy, PAL.brass0).px(cx, cy + b * 2, PAL.brass0);
    }
    // 中央の十字ジョイント（一体型だと分かる印）
    p.rect(13, 13, 2, 2, PAL.brass2).px(13, 13, PAL.brass3).px(14, 14, PAL.brass0);
    // 上辺の照り
    p.rect(5, 1, 7, 1, PAL.glass4).rect(14, 1, 2, 1, PAL.glass4);
  };
}
/** 20x20。枠2 + 8x8が4つ */
function icon(core: CoreId): Painter {
  return (p) => {
    const s = shapeOf(core, 0);
    p.rect(0, 0, 20, 20, '#10303f').rect(1, 1, 18, 18, PAL.glass3).rect(1, 18, 18, 1, PAL.glass1).rect(18, 1, 1, 18, PAL.glass1).rect(2, 2, 16, 16, '#1c4256');
    for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) {
      const x = 2 + j * 8; const y = 2 + i * 8;
      if (s[i][j] === 'R') p.rect(x, y, 8, 8, PAL.hot0).rect(x + 1, y + 1, 6, 6, PAL.hot2).rect(x + 2, y + 2, 4, 4, PAL.hot3).rect(x + 3, y + 3, 2, 2, PAL.hot4);
      else { p.rect(x, y, 8, 8, PAL.glass1).rect(x + 1, y + 1, 6, 6, PAL.glass2).rect(x + 1, y + 1, 6, 1, PAL.glass3).rect(x + 1, y + 1, 1, 6, PAL.glass3); p.px(x + 4, y + 2, PAL.glass4).px(x + 3, y + 3, PAL.glass4).px(x + 2, y + 4, PAL.glass4); }
    }
    for (const [x, y] of [[0, 0], [19, 0], [0, 19], [19, 19]]) p.clear(x, y, 1, 1);
    for (const [x, y] of [[1, 1], [18, 1], [1, 18], [18, 18]]) p.px(x, y, PAL.brass2);
  };
}

const cellR: Painter = (p) => {
  p.rect(0, 0, C, C, '#a81f2a').rect(0, 0, C - 1, C - 1, PAL.hot2);
  p.rect(0, 0, C - 1, 1, '#ff6a4e').rect(0, 0, 1, C - 1, '#ff6a4e');
  p.rect(5, 5, 3, 3, PAL.hot3).px(6, 6, PAL.hot4);
};
const cellB: Painter = (p) => {
  p.rect(0, 0, C, C, '#4b9db5').rect(0, 0, C - 1, C - 1, PAL.glass2);
  p.rect(0, 0, C - 1, 1, PAL.glass3).rect(0, 0, 1, C - 1, PAL.glass3);
  p.px(5, 6, PAL.glass4).px(6, 5, PAL.glass4).px(7, 4, PAL.glass4);
};
const holo = (line: string, fill: string, red: boolean): Painter => (p) => {
  p.rect(0, 0, C, C, fill);
  p.box(1, 1, C - 2, C - 2, line);
  if (red) { for (let i = 3; i < C - 3; i++) { p.px(i, C - 1 - i, line); } p.px(4, 5, line).px(5, 4, line).px(8, 9, line).px(9, 8, line); } else p.rect(6, 6, 2, 2, line);
};

function rivetsAround(p: PixelCanvas): void {
  for (const y of [30, 62, 94, 126]) { rivet(p, 3, y); rivet(p, 95, y); }
  for (const x of [24, 74]) { rivet(p, x, 3); rivet(p, x, 151); }
}
const fieldFrame: Painter = (p) => {
  const W = 100; const H = 156;
  layer(p, (q) => {
    q.rect(1, 1, W - 2, H - 2, PAL.copper1);
    cylV(q, 1, 3, 6, H - 6, R.copper);
    cylV(q, W - 7, 3, 6, H - 6, R.copper);
    cylH(q, 3, 1, W - 6, 6, R.copper);
    cylH(q, 3, H - 7, W - 6, 6, R.copper);
    // 四隅の継手
    for (const [x, y] of [[1, 1], [W - 11, 1], [1, H - 11], [W - 11, H - 11]]) {
      cylV(q, x, y, 10, 10, R.brass);
      q.box(x, y, 10, 10, PAL.brass0);
      q.rect(x + 1, y + 1, 8, 1, PAL.brass3);
      q.rect(x + 4, y + 4, 2, 2, PAL.ink);
    }
    for (const y of [46, 78, 110]) for (const x of [1, W - 7]) { cylV(q, x, y, 6, 4, R.brass); q.rect(x, y, 6, 1, PAL.brass3).rect(x, y + 3, 6, 1, PAL.brass0); }
    rivetsAround(q);
  });
  p.box(7, 7, W - 14, H - 14, PAL.ink);
  // 暗い炉の内側
  const [gx, gy, gw, gh] = [8, 8, 84, 140];
  p.rect(gx, gy, gw, gh, '#1a1419');
  p.dither(gx, gy + gh - 34, gw, 18, '#20161a').rect(gx, gy + gh - 16, gw, 16, '#20161a').dither(gx, gy + gh - 16, gw, 8, '#281a1c', 1).rect(gx, gy + gh - 8, gw, 8, '#281a1c');
  for (let i = 1; i < 6; i++) p.rect(gx + i * C, gy, 1, gh, '#2d232b');
  for (let j = 1; j < 10; j++) p.rect(gx, gy + j * C, gw, 1, '#2d232b');
  for (let i = 1; i < 6; i++) for (let j = 1; j < 10; j++) p.px(gx + i * C, gy + j * C, '#4b3b44');
  p.rect(gx, gy, gw, 1, '#0e0b10').rect(gx, gy, 1, gh, '#0e0b10');
};
const monitorFrame: Painter = (p) => {
  const W = 100; const H = 156;
  layer(p, (q) => {
    q.rect(2, 1, W - 4, H - 2, PAL.iron1).rect(1, 2, W - 2, H - 4, PAL.iron1);
    q.rect(3, 1, W - 6, 1, PAL.iron3).rect(1, 3, 1, H - 6, PAL.iron3).rect(2, 2, W - 5, 1, PAL.iron2).rect(2, 2, 1, H - 5, PAL.iron2);
    q.rect(3, H - 2, W - 6, 1, PAL.iron0).rect(W - 2, 3, 1, H - 6, PAL.iron0);
    q.rect(5, 5, W - 10, H - 10, PAL.iron0);
    for (const [x, y] of [[3, 3], [W - 5, 3], [3, H - 5], [W - 5, H - 5]]) rivet(q, x, y);
    // 下のつまみと表示灯
    q.rect(44, H - 6, 12, 3, PAL.soot);
    for (let i = 0; i < 4; i++) q.px(45 + i * 3, H - 5, i === 0 ? PAL.hot2 : i === 1 ? PAL.volt : PAL.ok);
  });
  p.box(7, 7, W - 14, H - 14, PAL.ink);
  const [gx, gy, gw, gh] = [8, 8, 84, 140];
  p.rect(gx, gy, gw, gh, '#0d1f27');
  for (let j = 0; j < gh; j += 2) p.rect(gx, gy + j, gw, 1, '#0b1a21');
  for (let i = 1; i < 6; i++) p.rect(gx + i * C - 1, gy, 1, gh, '#17323a');
  for (let j = 1; j < 10; j++) p.rect(gx, gy + j * C - 1, gw, 1, '#17323a');
  // ブラウン管の丸い角と映り込み
  for (const [x, y, a, b] of [[gx, gy, 1, 1], [gx + gw - 1, gy, -1, 1], [gx, gy + gh - 1, 1, -1], [gx + gw - 1, gy + gh - 1, -1, -1]] as const) p.px(x, y, PAL.ink).px(x + a, y, PAL.ink).px(x, y + b, PAL.ink);
  for (let i = 0; i < 9; i++) p.px(gx + 4 + i, gy + 12 - i, '#23505a').px(gx + 4 + i, gy + 16 - i, '#1b404a');
};

export const blockPainters: Record<string, Painter> = {
  ...Object.fromEntries(CORE_IDS.map((id) => [`piece_${id}`, piece(id)])),
  ...Object.fromEntries(CORE_IDS.map((id) => [`coreicon_${id}`, icon(id)])),
  cell_R: cellR,
  cell_B: cellB,
  holo_R: holo('#ff8468', 'rgba(255,75,58,0.38)', true),
  holo_B: holo('#8fe3f2', 'rgba(127,208,226,0.22)', false),
  field_frame: fieldFrame,
  monitor_frame: monitorFrame,
};
