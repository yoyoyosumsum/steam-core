// ドット絵用の描画キット。光は常に左上から。
import { PixelCanvas } from '../pixelCanvas';
import { PAL } from '../palette';

/** 暗→明の階調 */
export type Ramp = readonly string[];
export const R = {
  iron: [PAL.iron0, PAL.iron1, PAL.iron2, PAL.iron3],
  copper: [PAL.copper0, PAL.copper1, PAL.copper2, PAL.copper3],
  brass: [PAL.brass0, PAL.brass1, PAL.brass2, PAL.brass3],
  wood: ['#2c1d1b', PAL.wood0, PAL.wood1, PAL.wood2],
  brick: ['#331d22', PAL.brick0, PAL.brick1, PAL.brick2],
  soot: ['#1c171f', '#2b2530', '#3e3743', '#57505c'],
  hot: [PAL.hot0, PAL.hot1, PAL.hot2, PAL.hot3, PAL.hot4],
  glass: [PAL.glass0, PAL.glass1, PAL.glass2, PAL.glass3, PAL.glass4],
  red: ['#5e1520', '#94232a', '#c93a35', '#ec6a4e'],
  teal: ['#17343c', '#255661', '#3b8087', '#74b5ad'],
  cream: ['#9a8468', '#cbb48e', '#ecdcb6', '#fbf3dc'],
  skin: ['#93513b', PAL.skin0, PAL.skin1, PAL.skin2],
  hair: ['#2b1a1c', '#4a2a25', '#6f402e', '#97603c'],
} satisfies Record<string, Ramp>;

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + 0.5) / 16 - 0.5);
export const bayer = (x: number, y: number): number => BAYER[((y & 3) << 2) | (x & 3)];

export function rng(seed: number): () => number {
  let s = seed >>> 0;
  return () => { s = (s + 0x6d2b79f5) >>> 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t ^= t + Math.imul(t ^ (t >>> 7), 61 | t); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

export function mix(a: string, b: string, t: number): string {
  const p = (c: string) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
  const [x, y] = [p(a), p(b)];
  return `#${x.map((v, i) => Math.round(v + (y[i] - v) * t).toString(16).padStart(2, '0')).join('')}`;
}

/** 階調の中間を選ぶ。dith>0 で境目を市松に崩す */
export function tone(ramp: Ramp, v: number, x = 0, y = 0, dith = 0): string {
  const i = v * ramp.length + bayer(x, y) * dith;
  return ramp[clamp(Math.floor(i), 0, ramp.length - 1)];
}

/** 球っぽい陰影のついた楕円 */
export function ball(p: PixelCanvas, cx: number, cy: number, rx: number, ry: number, ramp: Ramp, dith = 0.5): void {
  for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
    const nx = (x - cx) / rx; const ny = (y - cy) / ry;
    const d = nx * nx + ny * ny;
    if (d > 1.02) continue;
    const nz = Math.sqrt(Math.max(0, 1 - d));
    p.px(x, y, tone(ramp, clamp(nx * -0.42 + ny * -0.5 + nz * 0.62, 0, 0.99), x, y, dith));
  }
}
const CYL = [0.55, 0.9, 0.95, 0.72, 0.6, 0.5, 0.38, 0.26, 0.12, 0.2];
/** 縦の円筒 */
export function cylV(p: PixelCanvas, x: number, y: number, w: number, h: number, ramp: Ramp): void {
  for (let i = 0; i < w; i++) p.rect(x + i, y, 1, h, tone(ramp, CYL[Math.min(9, Math.floor((i + 0.5) / w * 10))]));
}
/** 横の円筒 */
export function cylH(p: PixelCanvas, x: number, y: number, w: number, h: number, ramp: Ramp): void {
  for (let j = 0; j < h; j++) p.rect(x, y + j, w, 1, tone(ramp, CYL[Math.min(9, Math.floor((j + 0.5) / h * 10))]));
}
/** 正面板。左上が明るい縁、右下が暗い縁 */
export function plate(p: PixelCanvas, x: number, y: number, w: number, h: number, ramp: Ramp, base = 2): void {
  p.rect(x, y, w, h, ramp[base]);
  p.rect(x, y, w, 1, ramp[Math.min(ramp.length - 1, base + 1)]).rect(x, y, 1, h, ramp[Math.min(ramp.length - 1, base + 1)]);
  p.rect(x, y + h - 1, w, 1, ramp[Math.max(0, base - 1)]).rect(x + w - 1, y, 1, h, ramp[Math.max(0, base - 1)]);
}
export function rivet(p: PixelCanvas, x: number, y: number, ramp: Ramp = R.brass): void {
  p.px(x, y, ramp[3]).px(x + 1, y, ramp[2]).px(x, y + 1, ramp[2]).px(x + 1, y + 1, ramp[0]);
}
/** 太い折れ線パイプ */
export function pipe(p: PixelCanvas, pts: readonly (readonly [number, number])[], w: number, ramp: Ramp): void {
  for (let i = 0; i + 1 < pts.length; i++) {
    const [x0, y0] = pts[i]; const [x1, y1] = pts[i + 1];
    const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1) * 2;
    for (let k = 0; k <= n; k++) p.ellipse(x0 + (x1 - x0) * k / n, y0 + (y1 - y0) * k / n, w / 2, w / 2, ramp[1]);
  }
  for (let i = 0; i + 1 < pts.length; i++) {
    const [x0, y0] = pts[i]; const [x1, y1] = pts[i + 1];
    const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1) * 2;
    for (let k = 0; k <= n; k++) p.ellipse(x0 + (x1 - x0) * k / n - 0.6, y0 + (y1 - y0) * k / n - 0.6, w / 2 - 1.2, w / 2 - 1.2, ramp[2]);
    if (w >= 4) for (let k = 0; k <= n; k++) p.px(x0 + (x1 - x0) * k / n - w / 4, y0 + (y1 - y0) * k / n - w / 4, ramp[3]);
  }
}
/** 歯車（正面）。rot はラジアン */
export function gear(p: PixelCanvas, cx: number, cy: number, r: number, teeth: number, rot: number, ramp: Ramp, hole = r * 0.32): void {
  for (let y = Math.floor(cy - r - 1); y <= cy + r + 1; y++) for (let x = Math.floor(cx - r - 1); x <= cx + r + 1; x++) {
    const dx = x - cx; const dy = y - cy; const d = Math.hypot(dx, dy);
    const a = Math.atan2(dy, dx) - rot;
    const tooth = Math.cos(a * teeth) > 0;
    const lim = tooth ? r : r * 0.78;
    if (d > lim + 0.2 || d < hole) continue;
    const l = clamp(0.5 + (-dx - dy) / (r * 3.2) + (d > r * 0.6 ? 0.08 : -0.12), 0, 0.99);
    p.px(x, y, tone(ramp, l));
  }
}
/** 圧力計などの丸い計器。needle は -1..1 */
export function gauge(p: PixelCanvas, cx: number, cy: number, r: number, needle: number, on: boolean, rim: Ramp = R.brass): void {
  ball(p, cx, cy, r, r, rim, 0);
  p.ellipse(cx, cy, r - 1.4, r - 1.4, on ? PAL.cream : '#8d8272');
  p.rect(cx - r + 2, cy + Math.max(1, r * 0.35), r * 2 - 3, 1, on ? '#d9c79c' : '#776d60');
  const a = -Math.PI / 2 + needle * 1.1;
  p.line(cx, cy, cx + Math.cos(a) * (r - 2.2), cy + Math.sin(a) * (r - 2.2), PAL.hot1);
  p.px(cx, cy, PAL.ink);
}
/** 目のランプ */
export function eye(p: PixelCanvas, cx: number, cy: number, r: number, on: boolean, ramp: Ramp = [PAL.brass2, PAL.hot4, PAL.white]): void {
  p.ellipse(cx, cy, r + 0.6, r + 0.6, PAL.ink);
  if (!on) { p.ellipse(cx, cy, r, r, '#2f2a33'); p.px(cx - r / 2, cy - r / 2, '#4d4653'); return; }
  p.ellipse(cx, cy, r, r, ramp[0]);
  if (r >= 1.5) p.ellipse(cx, cy, r - 0.8, r - 0.8, ramp[1]);
  p.px(cx - r / 2, cy - r / 2, ramp[2]);
}

export interface PostOpts { outline?: string | null; grade?: (r: number, g: number, b: number) => [number, number, number]; dy?: number; dx?: number }
/**
 * 別レイヤーに描いてから、1ドットの輪郭と色調補正をかけて重ねる。
 * パーツごとに layer() を分けると、重なりにも輪郭が入って形が読みやすくなる。
 */
export function layer(p: PixelCanvas, draw: (q: PixelCanvas) => void, o: PostOpts = {}): void {
  const cv = document.createElement('canvas');
  cv.width = p.w; cv.height = p.h;
  const ctx = cv.getContext('2d', { willReadFrequently: true })!;
  draw(new PixelCanvas(ctx, 0, p.w, p.h));
  const outline = o.outline === undefined ? PAL.ink : o.outline;
  if (outline || o.grade) {
    const im = ctx.getImageData(0, 0, p.w, p.h);
    const d = im.data;
    if (o.grade) for (let i = 0; i < d.length; i += 4) if (d[i + 3]) { const c = o.grade(d[i], d[i + 1], d[i + 2]); d[i] = c[0]; d[i + 1] = c[1]; d[i + 2] = c[2]; }
    if (outline) {
      const c = [1, 3, 5].map((i) => parseInt(outline.slice(i, i + 2), 16));
      const solid = new Uint8Array(p.w * p.h);
      for (let i = 0; i < solid.length; i++) solid[i] = d[i * 4 + 3] > 0 ? 1 : 0;
      for (let y = 0; y < p.h; y++) for (let x = 0; x < p.w; x++) {
        const i = y * p.w + x;
        if (solid[i]) continue;
        if ((x > 0 && solid[i - 1]) || (x < p.w - 1 && solid[i + 1]) || (y > 0 && solid[i - p.w]) || (y < p.h - 1 && solid[i + p.w])) {
          d[i * 4] = c[0]; d[i * 4 + 1] = c[1]; d[i * 4 + 2] = c[2]; d[i * 4 + 3] = 255;
        }
      }
    }
    ctx.putImageData(im, 0, 0);
  }
  p.ctx.save();
  p.ctx.beginPath();
  p.ctx.rect(p.ox, 0, p.w, p.h);
  p.ctx.clip();
  p.ctx.drawImage(cv, p.ox + (o.dx ?? 0), o.dy ?? 0);
  p.ctx.restore();
}
/** 故障中: くすませて青黒く沈める */
export const brokenGrade = (r: number, g: number, b: number): [number, number, number] => {
  const l = r * 0.3 + g * 0.55 + b * 0.15;
  return [(l * 0.62 + r * 0.38) * 0.66 + 4, (l * 0.62 + g * 0.38) * 0.67 + 5, (l * 0.62 + b * 0.38) * 0.74 + 14];
};
/** 多角形の塗りつぶし */
export function poly(p: PixelCanvas, pts: readonly (readonly [number, number])[], c: string): void {
  const ys = pts.map((q) => q[1]);
  for (let y = Math.floor(Math.min(...ys)); y <= Math.ceil(Math.max(...ys)); y++) {
    const xs: number[] = [];
    for (let i = 0; i < pts.length; i++) {
      const [x0, y0] = pts[i]; const [x1, y1] = pts[(i + 1) % pts.length];
      if ((y0 <= y && y1 > y) || (y1 <= y && y0 > y)) xs.push(x0 + (y - y0) / (y1 - y0) * (x1 - x0));
    }
    xs.sort((a, b) => a - b);
    for (let i = 0; i + 1 < xs.length; i += 2) { const a = Math.round(xs[i]); p.rect(a, y, Math.max(1, Math.round(xs[i + 1]) - a), 1, c); }
  }
}
