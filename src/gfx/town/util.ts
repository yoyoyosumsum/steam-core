import type { PixelCanvas } from '../pixelCanvas';

/** 座標から決まる疑似乱数 0..1。絵を毎回同じにするため Math.random は使わない */
export function h2(x: number, y: number, s = 0): number {
  let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul((s | 0) + 11, 1274126177);
  h = Math.imul(h ^ (h >>> 13), 1103515245);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}
/** なめらかなノイズ 0..1 */
export function noise(x: number, y: number, scale: number, s = 0): number {
  const fx = x / scale; const fy = y / scale;
  const x0 = Math.floor(fx); const y0 = Math.floor(fy);
  const tx = fx - x0; const ty = fy - y0;
  const sm = (t: number) => t * t * (3 - 2 * t);
  const a = h2(x0, y0, s) + (h2(x0 + 1, y0, s) - h2(x0, y0, s)) * sm(tx);
  const b = h2(x0, y0 + 1, s) + (h2(x0 + 1, y0 + 1, s) - h2(x0, y0 + 1, s)) * sm(tx);
  return a + (b - a) * sm(ty);
}

/** 1ドットずつ大量に塗るためのバッファ */
export class Buf {
  readonly data: Uint32Array;
  private cache = new Map<string, number>();
  constructor(readonly w: number, readonly h: number) { this.data = new Uint32Array(w * h); }
  col(c: string): number {
    let v = this.cache.get(c);
    if (v === undefined) {
      const n = parseInt(c.slice(1), 16);
      v = (255 << 24) | ((n & 255) << 16) | (((n >> 8) & 255) << 8) | (n >> 16);
      v >>>= 0;
      this.cache.set(c, v);
    }
    return v;
  }
  set(x: number, y: number, c: string): void { if (x >= 0 && y >= 0 && x < this.w && y < this.h) this.data[y * this.w + x] = this.col(c); }
  /** 既にある色を暗く・明るくする（m<1 で影） */
  mul(x: number, y: number, r: number, g = r, b = r): void {
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return;
    const i = y * this.w + x;
    const v = this.data[i];
    const R = Math.min(255, (v & 255) * r) | 0;
    const G = Math.min(255, ((v >> 8) & 255) * g) | 0;
    const B = Math.min(255, ((v >> 16) & 255) * b) | 0;
    this.data[i] = ((255 << 24) | (B << 16) | (G << 8) | R) >>> 0;
  }
  put(ctx: CanvasRenderingContext2D, ox: number): void {
    ctx.putImageData(new ImageData(new Uint8ClampedArray(this.data.buffer as ArrayBuffer), this.w, this.h), ox, 0);
  }
}

/** 小石を敷いた路面。rowH段ごとに幅のゆらぐ石を並べる */
export function stones(x: number, y: number, rowH: number, w: number, tones: readonly string[], gap: string, hi: string, lo: string, seed: number): string {
  const r = Math.floor(y / rowH);
  const ly = y - r * rowH;
  const off = Math.floor(h2(r, 7, seed) * w);
  const xx = x + off + 1000 * w;
  const c = Math.floor(xx / w);
  const jl = h2(c, r, seed + 1) > 0.6 ? 1 : 0;
  const jr = h2(c + 1, r, seed + 1) > 0.6 ? 1 : 0;
  const lx = xx - c * w - jl;
  const len = w - 1 + jr - jl;
  if (ly === rowH - 1 || lx < 0 || lx >= len) return gap;
  const corner = (lx === 0 || lx === len - 1) && (ly === 0 || ly === rowH - 2);
  if (corner) return gap;
  const v = h2(c, r, seed + 2);
  if (ly === 0) return v > 0.35 ? hi : tones[0];
  if (ly === rowH - 2 || lx === len - 1) return lo;
  return tones[Math.floor(v * tones.length)];
}

export interface BrickColors { gap: string; tones: readonly string[]; hi: string }
/** 煉瓦の1ドット色。x,y は通し座標 */
export function brickAt(x: number, y: number, c: BrickColors, seed = 0, bw = 8, bh = 4): string {
  const row = Math.floor(y / bh);
  const ly = y - row * bh;
  const xo = x + (row % 2 ? bw / 2 : 0);
  const col = Math.floor(xo / bw);
  const lx = xo - col * bw;
  if (ly === bh - 1 || lx === bw - 1) return c.gap;
  const r = h2(col, row, seed);
  const tone = c.tones[Math.floor(r * c.tones.length)];
  if (ly === 0 && lx < bw - 2 && r > 0.45) return c.hi;
  return tone;
}
export function brickRect(p: PixelCanvas, x: number, y: number, w: number, h: number, c: BrickColors, seed = 0): void {
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) p.px(x + i, y + j, brickAt(x + i, y + j, c, seed));
}
/** 半透明の影 */
export function shade(p: PixelCanvas, x: number, y: number, w: number, h: number, a: number, rgb = '23,19,26'): void {
  p.rect(x, y, w, h, `rgba(${rgb},${a})`);
}
/** 横向きの円筒（配管） */
export function pipeH(p: PixelCanvas, x: number, y: number, w: number, c: readonly [string, string, string, string], th = 5): void {
  p.rect(x, y, w, th, c[1]).rect(x, y, w, 1, c[2]).rect(x, y + 1, w, 1, c[3]).rect(x, y + th - 1, w, 1, c[0]);
}
export function pipeV(p: PixelCanvas, x: number, y: number, h: number, c: readonly [string, string, string, string], th = 5): void {
  p.rect(x, y, th, h, c[1]).rect(x, y, 1, h, c[2]).rect(x + 1, y, 1, h, c[3]).rect(x + th - 1, y, 1, h, c[0]);
}
/** 配管の継ぎ手 */
export function flange(p: PixelCanvas, x: number, y: number, w: number, h: number, c: readonly [string, string, string, string]): void {
  p.rect(x, y, w, h, c[1]).rect(x, y, w, 1, c[3]).rect(x, y, 1, h, c[2]).rect(x, y + h - 1, w, 1, c[0]).rect(x + w - 1, y, 1, h, c[0]);
}
/** 歯車。a は回転角(rad) */
export function gear(p: PixelCanvas, cx: number, cy: number, r: number, teeth: number, a: number, c: { ink: string; lo: string; mid: string; hi: string; hub: string }): void {
  const tooth = Math.max(2, r * 0.2);
  for (let y = Math.floor(cy - r - tooth - 1); y <= cy + r + tooth + 1; y++) {
    for (let x = Math.floor(cx - r - tooth - 1); x <= cx + r + tooth + 1; x++) {
      const dx = x + 0.5 - cx; const dy = y + 0.5 - cy;
      const d = Math.hypot(dx, dy);
      const t = Math.atan2(dy, dx) - a;
      const wave = Math.cos(t * teeth);
      const edge = r + (wave > 0.15 ? tooth : 0);
      if (d > edge) { if (d <= edge + 1) p.px(x, y, c.ink); continue; }
      if (d > edge - 1.1 || (d > r - 1 && wave > 0.15 && wave < 0.35)) { p.px(x, y, c.ink); continue; }
      const inner = r * 0.68;
      if (d < inner && d > r * 0.3) {
        // スポークの間は抜ける
        const sp = Math.abs(Math.sin((t * 5) / 2));
        if (sp > 0.42) { if (d > inner - 1 || d < r * 0.3 + 1 || sp < 0.52) p.px(x, y, c.ink); else p.px(x, y, 'rgba(23,19,26,0.55)'); continue; }
      }
      const lit = (-dx - dy) / (r * 1.4);
      p.px(x, y, lit > 0.35 ? c.hi : lit > -0.35 ? c.mid : c.lo);
    }
  }
  p.ellipse(cx - 0.5, cy - 0.5, r * 0.16, r * 0.16, c.hub);
}
