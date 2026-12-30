/** 1ドット単位で描くための薄い道具。座標はすべて「ドット」。 */
export class PixelCanvas {
  constructor(readonly ctx: CanvasRenderingContext2D, readonly ox: number, readonly w: number, readonly h: number) {}

  px(x: number, y: number, c: string): this { return this.rect(x, y, 1, 1, c); }
  rect(x: number, y: number, w: number, h: number, c: string): this {
    // コマの外へはみ出さないように切る
    const x0 = Math.max(0, Math.round(x));
    const y0 = Math.max(0, Math.round(y));
    const x1 = Math.min(this.w, Math.round(x + w));
    const y1 = Math.min(this.h, Math.round(y + h));
    if (x1 <= x0 || y1 <= y0) return this;
    this.ctx.fillStyle = c;
    this.ctx.fillRect(this.ox + x0, y0, x1 - x0, y1 - y0);
    return this;
  }
  /** 枠線 */
  box(x: number, y: number, w: number, h: number, c: string): this {
    return this.rect(x, y, w, 1, c).rect(x, y + h - 1, w, 1, c).rect(x, y, 1, h, c).rect(x + w - 1, y, 1, h, c);
  }
  line(x0: number, y0: number, x1: number, y1: number, c: string): this {
    let [x, y] = [Math.round(x0), Math.round(y0)];
    const [ex, ey] = [Math.round(x1), Math.round(y1)];
    const dx = Math.abs(ex - x); const dy = -Math.abs(ey - y);
    const sx = x < ex ? 1 : -1; const sy = y < ey ? 1 : -1;
    let err = dx + dy;
    for (;;) {
      this.px(x, y, c);
      if (x === ex && y === ey) return this;
      const e2 = 2 * err;
      if (e2 >= dy) { err += dy; x += sx; }
      if (e2 <= dx) { err += dx; y += sy; }
    }
  }
  ellipse(cx: number, cy: number, rx: number, ry: number, c: string): this {
    for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) {
      const d = 1 - ((y - cy) / (ry || 1)) ** 2;
      if (d < 0) continue;
      const half = rx * Math.sqrt(d);
      const x0 = Math.ceil(cx - half); const x1 = Math.floor(cx + half);
      if (x1 >= x0) this.rect(x0, y, x1 - x0 + 1, 1, c);
    }
    return this;
  }
  /** 文字列で描くスプライト。' ' と '.' は透明、それ以外は colors の色 */
  sprite(x: number, y: number, rows: readonly string[], colors: Record<string, string>, flip = false): this {
    rows.forEach((row, j) => [...row].forEach((ch, i) => {
      if (ch === ' ' || ch === '.') return;
      const c = colors[ch];
      if (c) this.px(x + (flip ? row.length - 1 - i : i), y + j, c);
    }));
    return this;
  }
  /** 市松ディザ */
  dither(x: number, y: number, w: number, h: number, c: string, phase = 0): this {
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) if ((i + j + phase) % 2 === 0) this.px(x + i, y + j, c);
    return this;
  }
  clear(x: number, y: number, w: number, h: number): this { this.ctx.clearRect(this.ox + x, y, w, h); return this; }
}
export type Painter = (p: PixelCanvas, frame: number) => void;
