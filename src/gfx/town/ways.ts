// バルブ広場から3つの地区へ続く廊下の地面と壁。歩くほど、広場の景色から地区の景色へ移っていく
import { TILE } from '../../config';
import { driftAt, type AreaDef } from '../../data/areaTypes';
import { WAY_EDGE, WAY_LEN } from '../../data/wayMaps';
import type { AreaId } from '../../types';
import { PAL } from '../palette';
import type { Painter, PixelCanvas } from '../pixelCanvas';
import { window_ } from './buildings';
import { base, frost, plate, THEME, weather, type Hook, type Theme } from './district';
import { litter, pipes, type At } from './tunnel';
import { Buf, flange, h2, noise, pipeH, pipeV, shade } from './util';

const T = TILE / 2;
const COPPER = [PAL.copper0, PAL.copper1, PAL.copper2, PAL.copper3] as const;
const BRASS = [PAL.brass0, PAL.brass1, PAL.brass2, PAL.brass3] as const;
const IRON = [PAL.iron0, PAL.iron1, PAL.iron2, PAL.iron3] as const;

const blend = (a: string, b: string, t: number): string => {
  const c = (i: number) => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - t) + parseInt(b.slice(i, i + 2), 16) * t).toString(16).padStart(2, '0');
  return `#${c(1)}${c(3)}${c(5)}`;
};
/** 石の大きさは手前のまま、色だけを奥の場所へ寄せる */
function blendTheme(a: Theme, b: Theme, t: number): Theme {
  const tones = (p: readonly string[], q: readonly string[]) => p.map((c, i) => blend(c, q[i % q.length], t));
  const k = (x: string, y: string) => blend(x, y, t);
  return {
    floor: { tones: tones(a.floor.tones, b.floor.tones), gap: k(a.floor.gap, b.floor.gap), hi: k(a.floor.hi, b.floor.hi), lo: k(a.floor.lo, b.floor.lo), h: a.floor.h, w: a.floor.w },
    brick: { gap: k(a.brick.gap, b.brick.gap), tones: tones(a.brick.tones, b.brick.tones), hi: k(a.brick.hi, b.brick.hi) },
    top: { tones: tones(a.top.tones, b.top.tones), gap: k(a.top.gap, b.top.gap), hi: k(a.top.hi, b.top.hi), lo: k(a.top.lo, b.top.lo), rim: k(a.top.rim, b.top.rim) },
    moss: a.moss && t < 0.35,
  };
}
/** 0..1 の進みぐあい（ドット座標から） */
const progress = (a: AreaDef) => (x: number, y: number): number => driftAt(a.drift!, x / T, y / T);
/** 前半は ぽつぽつ、終わりの手前で すべて入れ替わる */
const taken = (t: number, x: number, y: number, s: number): boolean => h2(x, y, s) * 0.96 + 0.02 < (t - 0.06) / 0.74;

// ---------------------------------------------------------------- 時計塔へ: 石畳が1枚ずつ鉄板に変わる
/** 壁の鉄板。幅24ドット、壁の上端から床まで */
function panel(x: number, y: number): string {
  const lx = x % 24; const k = Math.floor(x / 24);
  if (lx === 0) return '#20282a';
  if (y > 43) return y === 44 ? PAL.brass3 : y === 47 ? PAL.brass0 : PAL.brass1;
  if (y === 21 || y === 22) return y === 21 ? '#2b3638' : '#8ea09a';
  if (lx === 1) return '#8ea09a';
  if (lx === 23) return '#3a4749';
  if ((lx === 3 || lx === 20) && y % 6 === 3) return '#b3bfb4';
  if ((lx === 4 || lx === 21) && y % 6 === 4) return '#2b3638';
  // ところどころ、よろい戸の通気口
  if (h2(k, 2, 8) > 0.62 && lx > 6 && lx < 18 && y > 26 && y < 39) return y % 3 === 0 ? '#1b2224' : y % 3 === 1 ? '#8ea09a' : '#4b5a59';
  return h2(k, 1, 8) > 0.5 ? '#5b6c69' : '#526260';
}
const metal = (t: ReturnType<typeof progress>): Hook => (x, y, tile) => {
  const cell = (w: number, h: number): [number, number] => [Math.floor(x / w), Math.floor(y / h)];
  if (tile === '.') { const [i, j] = cell(16, 16); return taken(t(i * 16 + 8, y), i, j, 5) ? plate(x, y) : null; }
  if (tile === 'F') { const [i] = cell(24, 1); return taken(t(i * 24 + 12, y), i, 0, 6) ? panel(x, y - 2 * T) : null; }
  return null;
};
function toTower(p: PixelCanvas): void {
  // 歯車の裏を通る軸と、床下へ下りる動力管
  const y = 2 * T + 20;
  p.rect(0, y - 2, 27 * T, 5, PAL.ink).rect(0, y - 1, 27 * T, 3, PAL.brass1).rect(0, y - 1, 27 * T, 1, PAL.brass3);
  for (let x = 20; x < 27 * T; x += 74) flange(p, x, y - 4, 6, 9, BRASS);
  for (const x of [24.4, 15.2, 2.4]) { const X = Math.round(x * T); pipeV(p, X, y + 2, 28, COPPER, 5); flange(p, X - 1, y + 20, 7, 4, COPPER); shade(p, X + 5, y + 3, 2, 26, 0.35); }
}

// ---------------------------------------------------------------- 配電街へ: 配管がとぎれ、電線が増えていく
function toAlley(p: PixelCanvas): void {
  const top = 2 * T;
  // 人の気配の無い窓
  for (const x of [7.2, 16.2, 29.6, 39.0, 46.4]) { window_(p, Math.round(x * T), top + 22, 13, 13, false, true); }
  // がいしから がいしへ、たるんで渡る電線。奥ほど本数が増える
  for (const [from, y, sag] of [[13, 7, 4], [22, 12, 5], [32, 17, 4]] as const) for (let k = from; k < WAY_LEN; k += 6) {
    const x0 = k * T; const x1 = Math.min(WAY_LEN * T, x0 + 6 * T);
    for (let x = x0; x < x1; x++) { const u = (x - x0) / (6 * T); const d = top + y + Math.round(Math.sin(u * Math.PI) * sag); p.px(x, d - 1, '#5a5f84').px(x, d, '#17131a').px(x, d + 1, '#17131a').px(x, d + 3, 'rgba(14,12,24,0.35)'); }
    p.rect(x0 - 3, top + y - 4, 7, 7, PAL.ink).rect(x0 - 2, top + y - 3, 5, 5, '#c9d2dc').rect(x0 - 2, top + y - 3, 5, 1, PAL.white).rect(x0 - 2, top + y - 1, 5, 1, '#7d8f96');
  }
  // 停電の貼り紙
  const nx = Math.round(23.4 * T); const ny = top + 22;
  p.rect(nx, ny, 20, 17, '#1d1828').rect(nx, ny, 19, 16, '#c9b78f').rect(nx, ny, 19, 1, '#e4d5ae').rect(nx + 3, ny + 3, 13, 2, PAL.hot1);
  for (const j of [7, 9, 11]) p.rect(nx + 3, ny + j, j === 11 ? 8 : 13, 1, '#7d6a4c');
  p.rect(nx + 15, ny + 13, 4, 3, '#353a5c');
}

// ---------------------------------------------------------------- 溶鉱炉へ: 両わきを太い配管がのぼる
const LANES = [[0, 7], [16, 24], [33, 40], [49, WAY_LEN]] as const;
function toFoundry(p: PixelCanvas): void {
  for (const [y0, y1] of LANES) for (const [x, c, w] of [[0.5, IRON, 8], [1.8, COPPER, 14], [4.1, IRON, 10], [14.8, IRON, 8], [16.4, COPPER, 14], [18.6, BRASS, 8]] as const) {
    const X = Math.round(x * T); const Y = y0 * T; const h = (y1 - y0) * T;
    pipeV(p, X, Y, h, c, w);
    for (let y = Y + 14; y < Y + h - 6; y += 50) flange(p, X - 2, y, w + 4, 6, c);
    shade(p, X, Y, w, h, 0.5, '14,11,18');
  }
}
/** 霜・つらら・吹きだまり。奥ほど厚い */
function winter(p: PixelCanvas, at: At, t: ReturnType<typeof progress>): void {
  frost(p, at, t);
  for (let y = 0; y < p.h; y++) for (let x = 0; x < p.w; x++) {
    const tx = Math.floor(x / T); const ty = Math.floor(y / T);
    if (at(tx, ty) !== '.') continue;
    const k = t(x, y);
    // 壁ぎわの吹きだまり
    const lx = x % T; const ly = y % T;
    let d = 99;
    if (at(tx - 1, ty) !== '.') d = Math.min(d, lx);
    if (at(tx + 1, ty) !== '.') d = Math.min(d, T - 1 - lx);
    if (at(tx, ty - 1) !== '.') d = Math.min(d, ly);
    if (at(tx, ty + 1) !== '.') d = Math.min(d, T - 1 - ly);
    const w = (k - 0.3) * 17 + (noise(x, y, 9, 21) - 0.5) * 12;
    if (d < w) p.px(x, y, d > w - 1.4 ? '#a9c6da' : h2(x, y, 23) > 0.9 ? PAL.white : '#e6f1f8');
  }
  for (let i = 0; i < 46; i++) {
    const y = Math.floor(h2(i, 2, 24) * p.h); const x = 7 * T + 6 + Math.floor(h2(i, 1, 24) * (6 * T - 24)); const k = t(x, y);
    if (h2(i, 3, 24) > k * 0.9) continue;
    // 凍った水たまり
    const r = 6 + Math.floor(h2(i, 4, 24) * 7);
    p.ellipse(x, y, r, r * 0.45, '#7fb2cc').ellipse(x, y - 0.5, r - 1, r * 0.4, '#a9d3e8').rect(x - Math.floor(r / 2), y - 1, Math.floor(r * 0.7), 1, '#eef9ff');
  }
  // 壁の上の縁からさがる つらら
  for (let ty = 1; ty < p.h / T; ty++) for (let x = 0; x < p.w; x++) {
    const tx = Math.floor(x / T);
    if (at(tx, ty) !== 'F' || at(tx, ty - 1) === 'F' || x % 4 === 3) continue;
    const c = Math.floor(x / 4); const long = h2(c, ty, 25) * 20 * t(x, ty * T) - [3, 0, 2][x % 4];
    for (let j = 0; j < long; j++) p.px(x, ty * T + j, x % 4 === 0 ? '#eef9ff' : x % 4 === 1 ? '#c4e2f0' : '#8dbbd4');
  }
}

interface Way { to: keyof typeof THEME; hook?: (t: ReturnType<typeof progress>) => Hook; details: (p: PixelCanvas) => void; /** 広場から続く配管を、どの範囲の壁に通すか（タイル） */ piped: readonly [number, number] }
const WAYS: Partial<Record<AreaId, Way>> = {
  wayTower: { to: 'tower', hook: metal, details: toTower, piped: [28, WAY_LEN] },
  wayAlley: { to: 'alley', details: toAlley, piped: [0, 24] },
  wayFoundry: { to: 'foundry', details: toFoundry, piped: [0, 20] },
};
const STEPS = 20;

export const wayPainter = (area: AreaDef, o: { cold?: boolean } = {}): Painter => (p) => {
  const { rows } = area;
  const way = WAYS[area.id]!;
  const at: At = (tx, ty) => { const row = rows[Math.max(0, Math.min(rows.length - 1, ty))]; return row[Math.max(0, Math.min(row.length - 1, tx))]; };
  const t = progress(area);
  const ramp = Array.from({ length: STEPS + 1 }, (_, i) => blendTheme(THEME.plaza, THEME[way.to], i / STEPS));
  const themeAt = (x: number, y: number): Theme => ramp[Math.round(Math.max(0, Math.min(1, t(x, y) + (h2(x >> 1, y >> 1, 3) - 0.5) / STEPS)) * STEPS)];
  const b = new Buf(p.w, p.h);
  base(b, at, themeAt, way.hook?.(t));
  weather(b, at, themeAt);
  b.put(p.ctx, p.ox);
  const [x0, x1] = way.piped;
  pipes(p, rows.map((r) => [...r].map((c, x) => (x < x0 || x >= x1 ? ' ' : c)).join('')));
  if (x1 - x0 < rows[0].length) { const end = (x0 > 0 ? x0 : x1) * T; flange(p, end - 3, 2 * T + 1, 7, 11, COPPER); flange(p, end - 2, 2 * T + 11, 5, 7, IRON); }
  litter(p, at, Math.round((p.w * p.h) / 1600), 95 + rows.length);
  way.details(p);
  if (o.cold) winter(p, at, t);
};

/** 廊下の端から端まで、透明から不透明へ。灯りの土台の色を、奥の場所の色へ寄せるのに重ねる。world.ts が廊下より少し長く引きのばして使う */
export const ramp: Painter = (p) => {
  const over = 96 / TILE;
  const d = { axis: 'x', from: WAY_EDGE, to: WAY_LEN - WAY_EDGE, ambient: { off: 0, on: 0 } } as const;
  for (let x = 0; x < p.w; x++) p.rect(x, 0, 1, p.h, `rgba(255,255,255,${driftAt(d, ((x + 0.5) / p.w) * (WAY_LEN + over) - over / 2, 0).toFixed(4)})`);
};
