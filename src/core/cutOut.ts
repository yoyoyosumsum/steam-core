// 画面の一部だけを明るく残すための、矩形の切り抜き。Phaser非依存。
export interface Box { x: number; y: number; w: number; h: number }

/** 画面 w×h から holes を切り抜いた残りを、重ならない矩形に分ける */
export function cutOut(w: number, h: number, holes: readonly Box[]): Box[] {
  const cut = (size: number, edges: number[]) => [...new Set([0, size, ...edges.map((v) => Math.max(0, Math.min(size, v)))])].sort((a, b) => a - b);
  const xs = cut(w, holes.flatMap((o) => [o.x, o.x + o.w]));
  const ys = cut(h, holes.flatMap((o) => [o.y, o.y + o.h]));
  const out: Box[] = [];
  for (let j = 0; j + 1 < ys.length; j++) for (let i = 0; i + 1 < xs.length; i++) {
    const [x, y] = [xs[i], ys[j]];
    if (holes.some((o) => x >= o.x && x < o.x + o.w && y >= o.y && y < o.y + o.h)) continue;
    const last = out[out.length - 1];
    if (last && last.y === y && last.x + last.w === x) last.w = xs[i + 1] - last.x;
    else out.push({ x, y, w: xs[i + 1] - x, h: ys[j + 1] - y });
  }
  return out;
}
