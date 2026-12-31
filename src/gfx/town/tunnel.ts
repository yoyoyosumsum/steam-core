// 地下の旧配管坑道の地面と壁。tunnelMap.ts の地形から描く
import { TILE } from '../../config';
import type { AreaDef } from '../../data/areaTypes';
import { HOLE } from '../../data/tunnelMap';
import { PAL } from '../palette';
import type { Painter, PixelCanvas } from '../pixelCanvas';
import { stones } from './ground';
import { Buf, brickAt, flange, h2, noise, pipeH, pipeV, shade } from './util';

const T = TILE / 2;
const COPPER = [PAL.copper0, PAL.copper1, PAL.copper2, PAL.copper3] as const;
const BRASS = [PAL.brass0, PAL.brass1, PAL.brass2, PAL.brass3] as const;
const IRON = [PAL.iron0, PAL.iron1, PAL.iron2, PAL.iron3] as const;
const BRICK = { gap: '#352a30', tones: ['#6b5354', '#735a58', '#634c50', '#6f5550'], hi: '#8d6f68' };
const DEEP = { gap: '#120e15', tones: ['#1e1821', '#221b25', '#1b151e'], hi: '#2a222d' };
const OPEN = '.=%S';

type At = (tx: number, ty: number) => string;

function base(b: Buf, at: At): void {
  for (let y = 0; y < b.h; y++) for (let x = 0; x < b.w; x++) {
    const tx = Math.floor(x / T); const ty = Math.floor(y / T);
    const lx = x % T; const ly = y % T;
    const t = at(tx, ty);
    let c: string = PAL.ink;
    switch (t) {
      case '.': c = stones(x, y, 8, 15, ['#6f676b', '#777074', '#676063', '#736a6b'], '#443d45', '#8d8587', '#5a5259', 61); break;
      case '=': c = stones(x, y, 16, 16, ['#5b5966', '#625f6d'], '#34313c', '#7b7986', '#484653', 62); break;
      case '%': c = lx % 4 === 0 || ly % 4 === 0 ? ((lx + ly) % 8 === 0 ? '#8f8f9b' : '#64636f') : '#1d1820'; if (lx === 0 || ly === 0) c = '#74737f'; break;
      case 'S': {
        // のぼり階段。1段8ドット。踏み面が明るく、蹴込みが暗い
        const s = y % 8;
        c = s === 0 ? '#a39b9b' : s < 5 ? (h2(Math.floor(x / 9), Math.floor(y / 8), 63) > 0.5 ? '#7f777a' : '#787074') : s === 5 ? '#5d555c' : '#3b343d';
        break;
      }
      case 'T': c = stones(x, y, 8, 12, ['#4d444b', '#554b50', '#483f47'], '#2f2830', '#675c60', '#3f363e', 64); break;
      case 'F': c = brickAt(x, y, BRICK, 65); break;
      default: c = brickAt(x, y, DEEP, 66, 12, 6);
    }
    b.set(x, y, c);
  }
}

/** 湿り・苔・すすと、壁の影 */
function weather(b: Buf, at: At): void {
  for (let y = 0; y < b.h; y++) for (let x = 0; x < b.w; x++) {
    const tx = Math.floor(x / T); const ty = Math.floor(y / T);
    const t = at(tx, ty); const lx = x % T; const ly = y % T;
    if (OPEN.includes(t)) {
      const m = 0.88 + noise(x, y, 38, 71) * 0.24;
      b.mul(x, y, m, m, m * 1.03);
      if (noise(x, y, 15, 72) > 0.8) b.mul(x, y, 0.78, 0.8, 0.88);
      const wallNear = at(tx, Math.floor((y - 9) / T)) === 'F' || at(tx, Math.floor((y + 7) / T)) === 'T';
      if (t === '.' && noise(x, y, 10, 73) > (wallNear ? 0.62 : 0.88) && h2(x, y, 74) > 0.45) b.set(x, y, h2(x, y, 75) > 0.6 ? '#76845a' : PAL.moss);
      // 壁が落とす影
      if (at(tx, ty - 1) === 'F' && ly < 8) b.mul(x, y, 0.5 + ly * 0.06);
      if ('TF'.includes(at(tx - 1, ty)) && lx < 5) b.mul(x, y, 0.64 + lx * 0.07);
      if ('TF'.includes(at(tx + 1, ty)) && lx > 12) b.mul(x, y, 0.82);
    } else if (t === 'F') {
      const top = at(tx, ty - 1) === 'F' ? (ty - 1) * T : ty * T;
      const d = y - top;
      if (d < 5) b.mul(x, y, 0.6 + d * 0.06);
      if (d > 24) { const k = 0.92 - (d - 24) * 0.035; b.mul(x, y, k, k * 1.02, k * 1.03); }
      const s = noise(x, y / 4, 7, 76);
      if (s > 0.64) b.mul(x, y, 0.8, 0.82, 0.86);
      if (noise(x, 0, 6, 77) > 0.6 && d > 27 && h2(x, y, 78) > 0.35) b.set(x, y, '#5b7350');
      if ('T#'.includes(at(tx - 1, ty)) && lx < 3) b.mul(x, y, 0.6 + lx * 0.12);
    } else if (t === 'T') {
      b.mul(x, y, 0.86 + noise(x, y, 18, 79) * 0.26);
      const down = at(tx, ty + 1); const up = at(tx, ty - 1);
      if (down === 'F') { if (ly === 15) b.set(x, y, '#231c25'); else if (ly === 14) b.set(x, y, '#83747a'); else if (ly === 13) b.set(x, y, '#9a8b8b'); }
      if (OPEN.includes(up) && ly < 2) b.set(x, y, ly === 0 ? '#231c25' : '#83747a');
      if (OPEN.includes(down) && ly > 13) b.set(x, y, '#231c25');
      if ((OPEN + 'F').includes(at(tx + 1, ty)) && lx > 13) b.set(x, y, lx === 15 ? '#231c25' : '#83747a');
      if ((OPEN + 'F').includes(at(tx - 1, ty)) && lx < 2) b.set(x, y, lx === 0 ? '#231c25' : '#83747a');
      if (up === '#' && ly < 2 || down === '#' && ly > 13 || at(tx - 1, ty) === '#' && lx < 2 || at(tx + 1, ty) === '#' && lx > 13) b.set(x, y, '#2c242d');
    }
  }
}

/** 壁の正面が続く区間 [x0,x1)（タイル）と、その上端の行 */
function wallRuns(rows: readonly string[]): { x0: number; x1: number; y: number }[] {
  const out: { x0: number; x1: number; y: number }[] = [];
  rows.forEach((row, y) => {
    let x = 0;
    while (x < row.length) {
      if (row[x] !== 'F' || rows[y - 1]?.[x] === 'F') { x++; continue; }
      const x0 = x;
      while (row[x] === 'F' && rows[y - 1]?.[x] !== 'F') x++;
      out.push({ x0, x1: x, y });
    }
  });
  return out;
}

function pipes(p: PixelCanvas, rows: readonly string[]): void {
  for (const { x0, x1, y } of wallRuns(rows)) {
    const x = x0 * T; const w = (x1 - x0) * T; const wy = y * T;
    pipeH(p, x, wy + 4, w, COPPER, 5); shade(p, x, wy + 9, w, 2, 0.35);
    pipeH(p, x, wy + 13, w, IRON, 3); shade(p, x, wy + 16, w, 1, 0.35);
    for (let i = 0; i * 5 < x1 - x0; i++) {
      const fx = x + 20 + i * 5 * T + Math.floor(h2(i, y, 81) * 20);
      if (fx > x + w - 10) break;
      flange(p, fx, wy + 2, 4, 9, COPPER); flange(p, fx + 1, wy + 11, 3, 7, IRON);
      // ところどころ床へ下りる枝管
      if (h2(i, y, 82) > 0.45 && w > 5 * T) { pipeV(p, fx, wy + 11, 20, COPPER, 4); flange(p, fx - 1, wy + 27, 6, 4, COPPER); shade(p, fx + 4, wy + 12, 2, 18, 0.35); }
    }
  }
}

/** 床に散らばる石ころ・水たまり・落ちたネジ */
function litter(p: PixelCanvas, at: At, n: number, seed: number): void {
  for (let i = 0; i < n; i++) {
    const x = Math.floor(h2(i, 1, seed) * p.w); const y = Math.floor(h2(i, 2, seed) * p.h);
    const t = (dx: number, dy: number) => at(Math.floor((x + dx) / T), Math.floor((y + dy) / T));
    if (t(0, 0) !== '.' || t(16, 6) !== '.' || t(16, 0) !== '.') continue;
    const k = h2(i, 3, seed);
    if (k < 0.34) p.line(x, y, x + 4, y + 2, '#3a3239').line(x + 4, y + 2, x + 3 + Math.floor(h2(i, 5, seed) * 6), y + 5, '#3a3239');
    else if (k < 0.5) p.rect(x, y, 3, 2, '#9a9192').rect(x, y + 2, 3, 1, '#3a3239');
    else if (k < 0.66) p.ellipse(x + 8, y + 3, 8, 3, '#465463').ellipse(x + 8, y + 3, 6, 2, '#56697a').rect(x + 5, y + 2, 5, 1, '#93a7b4');
    else if (k < 0.74) p.rect(x, y, 2, 2, PAL.brass1).px(x, y, PAL.brass3);
  }
}
const arrow = (p: PixelCanvas, x: number, y: number, dir: 1 | -1): void => {
  // 壁にペンキで描いた矢印
  const c = '#d8c49a';
  p.rect(x, y, 12, 2, c);
  for (let i = 0; i < 4; i++) p.rect(dir > 0 ? x + 12 - i : x - 1 + i, y - i, 2, 1, c).rect(dir > 0 ? x + 12 - i : x - 1 + i, y + 1 + i, 2, 1, c);
  p.px(x + 3, y, BRICK.tones[0]).px(x + 8, y + 1, BRICK.tones[1]);
};

const DETAILS: Partial<Record<AreaDef['id'], (p: PixelCanvas) => void>> = {
  cellar(p) {
    // 落ちてきた穴。壁の上が崩れて、外の白い光がのぞく
    const hx = Math.round(HOLE.x * T); const hy = Math.round(1.6 * T);
    const jag = (i: number, s: number) => Math.floor(h2(i, s, 91) * 4);
    for (let i = -20; i <= 20; i++) {
      const k = Math.sqrt(1 - (i / 21) ** 2);
      const up = Math.round(13 * k) + jag(i >> 1, 1); const dn = Math.round(11 * k) + jag(i >> 1, 2);
      p.rect(hx + i, hy - up, 1, up + dn, '#17131a');
      if (up + dn > 9) p.rect(hx + i, hy - up + 3, 1, up + dn - 6, Math.abs(i) < 13 ? '#aebbd0' : '#6f7b92');
      if (Math.abs(i) < 9) p.rect(hx + i, hy - up + 7, 1, up + dn - 13, '#dfe7ee');
    }
    p.ellipse(hx - 5, hy + 3, 7, 4, '#eef3f6').ellipse(hx + 7, hy - 2, 6, 3, '#eef3f6');
    // 折れて垂れた配管と、くずれた煉瓦
    pipeH(p, hx - 27, 2 * T + 4, 8, COPPER, 5); pipeH(p, hx + 20, 2 * T + 4, 8, COPPER, 5);
    pipeV(p, hx + 18, 2 * T + 6, 9, COPPER, 4);
    for (const [x, y] of [[-24, 60], [-17, 66], [14, 62], [22, 68], [28, 63], [-30, 70], [8, 68]] as const) p.rect(hx + x, y, 7, 4, '#2a2129').rect(hx + x, y, 6, 3, '#80605a').rect(hx + x, y, 6, 1, '#a3837a');
    // 床に落ちる光だまり
    for (let y = 5 * T; y < 9 * T; y++) for (let x = hx - 44; x < hx + 44; x++) {
      const d = Math.hypot((x - hx) / 42, (y - 7.1 * T) / 24);
      if (d < 1 && (d < 0.7 || (x + y) % 2 === 0)) p.px(x, y, 'rgba(214,226,240,0.14)');
    }
    // 道すじの矢印と、色あせた貼り紙
    arrow(p, 15 * T + 2, 4 * T + 22, 1); arrow(p, 24 * T, 4 * T + 22, 1); arrow(p, 35 * T, 4 * T + 22, 1);
    const px = Math.round(29.5 * T); const py = 4 * T + 13;
    p.rect(px, py, 15, 17, '#2a2129').rect(px, py, 14, 16, '#c9b78f').rect(px, py, 14, 1, '#e4d5ae').rect(px + 11, py + 13, 3, 3, BRICK.tones[0]);
    p.ellipse(px + 4, py + 5, 2.4, 2.4, PAL.copper1).rect(px + 2, py + 8, 5, 3, PAL.copper1).ellipse(px + 10, py + 5, 2, 2, PAL.iron1).rect(px + 8, py + 8, 4, 3, PAL.iron1).rect(px + 2, py + 13, 8, 1, '#7d5a40');
  },
  bend(p) {
    arrow(p, 6 * T + 8, 4 * T + 22, 1);
    // 詰所。壁ぎわの毛布と、床の敷物
    const x = 15 * T + 6; const y = 6 * T + 12;
    p.rect(x, y, 34, 22, '#4a2030').rect(x + 1, y + 1, 32, 20, '#7a3542').rect(x + 3, y + 3, 28, 16, '#8f4650').rect(x + 5, y + 5, 24, 12, '#7a3542');
    for (let i = 0; i < 34; i += 3) p.px(x + i, y - 1, '#c9a26a').px(x + i, y + 22, '#c9a26a');
    for (let i = 0; i < 5; i++) p.rect(x + 7 + i * 5, y + 9, 2, 4, '#c9a26a');
    // 上の通路の口から落ちる、うっすらした光
    for (let j = 0; j < 40; j++) p.rect(11 * T, j, 4 * T, 1, `rgba(216,226,255,${(0.2 * (1 - j / 40)).toFixed(3)})`);
  },
  shaft(p) {
    // 両わきの闇の中を、街へ向かって昇る太い配管
    for (const [x, c, w] of [[1.2, IRON, 10], [2.6, COPPER, 14], [5, IRON, 8], [13.6, COPPER, 14], [16, IRON, 10], [17.6, BRASS, 8]] as const) {
      const px = Math.round(x * T);
      for (const [y0, y1] of [[0, 4.7], [12.1, 20]] as const) {
        pipeV(p, px, Math.round(y0 * T), Math.round((y1 - y0) * T), c, w);
        for (let y = y0 + 1.2; y < y1; y += 3.4) flange(p, px - 2, Math.round(y * T), w + 4, 6, c);
        shade(p, px, Math.round(y0 * T), w, Math.round((y1 - y0) * T), 0.55, '14,11,18');
      }
    }
    // 渡り廊下の手すり
    for (const x of [8 * T, 12 * T - 3]) { p.rect(x, 11 * T, 3, 9 * T, PAL.brass1).rect(x, 11 * T, 1, 9 * T, PAL.brass3).rect(x + 2, 11 * T, 1, 9 * T, PAL.brass0); for (let y = 11 * T + 4; y < 20 * T; y += 20) p.rect(x - 1, y, 5, 4, PAL.brass2).rect(x - 1, y, 5, 1, PAL.brass3); }
    // 階段は、上へいくほど街の光が満ちる
    for (let j = 0; j < 4 * T; j++) p.rect(8 * T, j, 4 * T, 1, `rgba(226,234,255,${(0.42 * (1 - j / (4 * T)) ** 1.4).toFixed(3)})`);
    for (const x of [8 * T, 12 * T - 3]) p.rect(x, 0, 3, 4 * T, '#8d8587').rect(x, 0, 1, 4 * T, '#b3abab').rect(x + 2, 0, 1, 4 * T, '#4a424b');
  },
};

export const tunnelPainter = (area: AreaDef): Painter => (p) => {
  const { rows } = area;
  // 外側は、端のタイルがそのまま続いているとみなす（出入口の縁に線を出さない）
  const at: At = (tx, ty) => { const row = rows[Math.max(0, Math.min(rows.length - 1, ty))]; return row[Math.max(0, Math.min(row.length - 1, tx))]; };
  const b = new Buf(p.w, p.h);
  base(b, at);
  weather(b, at);
  b.put(p.ctx, p.ox);
  pipes(p, rows);
  litter(p, at, Math.round((p.w * p.h) / 900), 95 + rows.length);
  DETAILS[area.id]?.(p);
};
export const tunnelSize = (area: AreaDef) => ({ w: area.rows[0].length * TILE, h: area.rows.length * TILE });

const O = PAL.ink;
/** 壁に掛かったカンテラ形の灯り */
const lamp: Painter = (p, f) => {
  p.rect(3, 0, 8, 2, O).rect(4, 0, 6, 1, PAL.iron2).rect(6, 1, 2, 3, PAL.iron1).rect(5, 1, 1, 3, O).rect(8, 1, 1, 3, O);
  p.rect(2, 4, 10, 4, O).rect(3, 5, 8, 2, PAL.brass1).rect(3, 5, 8, 1, PAL.brass3);
  p.rect(2, 7, 10, 9, O).rect(3, 8, 8, 7, f ? PAL.hot3 : '#333a49');
  if (f) p.rect(4, 8, 6, 7, PAL.hot4).rect(5, 9, 4, 5, '#fff3c4').rect(6, 10, 2, 3, PAL.white); else p.line(4, 13, 8, 9, '#4f5a6e');
  p.rect(6, 8, 1, 7, f ? PAL.brass2 : PAL.iron0);
  p.rect(1, 15, 12, 4, O).rect(2, 16, 10, 2, PAL.brass1).rect(2, 16, 10, 1, PAL.brass2);
};
/** だるまストーブとやかん。0=冷えている 1..4=火が入って湯気 */
const stove: Painter = (p, f) => {
  const on = f > 0;
  p.ellipse(10, 32, 9, 2, 'rgba(20,12,18,0.45)');
  p.rect(4, 30, 3, 3, O).rect(13, 30, 3, 3, O);
  p.ellipse(9.5, 23, 9, 8.6, O).ellipse(9.5, 23, 8, 7.6, PAL.iron0).ellipse(8.5, 21.5, 6, 5.4, '#4a4854').rect(4, 19, 2, 5, PAL.iron2);
  p.rect(2, 13, 16, 4, O).rect(3, 14, 14, 2, PAL.iron1).rect(3, 14, 14, 1, PAL.iron2);
  p.rect(5, 21, 10, 7, O).rect(6, 22, 8, 5, on ? PAL.hot1 : '#1b161e');
  if (on) { p.rect(6, 25, 8, 2, PAL.hot3); for (let i = 0; i < 4; i++) p.rect(6 + i * 2, 23 + ((i + f) % 2), 1, 3, i % 2 ? PAL.hot4 : PAL.hot2); }
  for (const x of [8, 11]) p.rect(x, 21, 1, 7, O);
  // やかん
  const dy = on && f % 2 === 0 ? -1 : 0;
  p.ellipse(9.5, 9.5 + dy, 6, 4.6, O).ellipse(9.5, 9.5 + dy, 5, 3.6, PAL.copper1).ellipse(8.5, 8.8 + dy, 3.4, 2.2, PAL.copper2).rect(6, 8 + dy, 2, 1, PAL.copper3);
  p.line(14, 8 + dy, 17, 5 + dy, O).line(14, 9 + dy, 17, 6 + dy, PAL.copper2).rect(9, 4 + dy, 2, 1, PAL.brass2).line(6, 5 + dy, 9, 2, O).line(9, 2, 13, 5 + dy, O);
  if (on) p.px(17 + (f % 2), 3, PAL.steam).px(16 + (f % 3), 1, PAL.steam);
};
export const tunnelProps: Record<string, Painter> = { tunnel_lamp: lamp, tunnel_stove: stove };
