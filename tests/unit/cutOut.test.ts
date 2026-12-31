// 見せたい場所だけを明るく残すための切り抜き
import { describe, expect, it } from 'vitest';
import { cutOut, type Box } from '../../src/core/cutOut';

const W = 64; const H = 36;
/** 1マスずつ数えて、暗くなる回数を調べる */
function paint(boxes: readonly Box[]): number[][] {
  const g = Array.from({ length: H }, () => Array<number>(W).fill(0));
  for (const b of boxes) for (let y = b.y; y < b.y + b.h; y++) for (let x = b.x; x < b.x + b.w; x++) g[y][x]++;
  return g;
}
const inside = (o: Box, x: number, y: number) => x >= o.x && x < o.x + o.w && y >= o.y && y < o.y + o.h;

describe('切り抜き', () => {
  it.each<[string, Box[]]>([
    ['穴なし', []],
    ['1つ', [{ x: 20, y: 5, w: 10, h: 12 }]],
    ['離れた3つ', [{ x: 2, y: 2, w: 8, h: 4 }, { x: 30, y: 10, w: 6, h: 20 }, { x: 50, y: 1, w: 9, h: 9 }]],
    ['重なる2つ', [{ x: 10, y: 10, w: 20, h: 10 }, { x: 20, y: 5, w: 20, h: 10 }]],
    ['画面からはみ出す', [{ x: -4, y: 30, w: 12, h: 20 }]],
  ])('%s: 穴の外はちょうど1回だけ暗くなり、穴の中は明るいまま', (_n, holes) => {
    const g = paint(cutOut(W, H, holes));
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) expect([x, y, g[y][x]]).toEqual([x, y, holes.some((o) => inside(o, x, y)) ? 0 : 1]);
  });
});
