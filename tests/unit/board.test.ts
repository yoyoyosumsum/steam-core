import { describe, expect, it } from 'vitest';
import {
  boardToRows, canPlace, cloneBoard, createBoard, dropPiece, hasMistake, isExactMatch, landingY, matchStats, parseRows, placePiece, rotateShape, shapeOf,
} from '../../src/core/board';
import { CORE_IDS } from '../../src/data/cores';
import type { Rot, Shape } from '../../src/types';

const bottom = (b: ReturnType<typeof createBoard>, n: number) => boardToRows(b).slice(-n);

describe('回転', () => {
  // a,b,c,d を区別できるよう型だけ偽って文字を入れる
  const abcd = [['a', 'b'], ['c', 'd']] as unknown as Shape;
  it.each([
    [0, [['a', 'b'], ['c', 'd']]],
    [1, [['c', 'a'], ['d', 'b']]],
    [2, [['d', 'c'], ['b', 'a']]],
    [3, [['b', 'd'], ['a', 'c']]],
  ] as [Rot, string[][]][])('rot=%i の定義', (rot, want) => {
    expect(rotateShape(abcd, rot)).toEqual(want);
  });
  it('右90°を4回で元に戻る', () => {
    let s = abcd;
    for (let i = 0; i < 4; i++) s = rotateShape(s, 1);
    expect(s).toEqual(abcd);
    expect(rotateShape(rotateShape(abcd, 1), 1)).toEqual(rotateShape(abcd, 2));
    expect(rotateShape(rotateShape(abcd, 1), 3)).toEqual(abcd);
  });
  it('コア4種の基本形', () => {
    expect(CORE_IDS.map((c) => shapeOf(c, 0).map((r) => r.join('')).join('/'))).toEqual(['BB/RR', 'BR/BB', 'BR/RB', 'RB/RR']);
  });
});

describe('落下と固定', () => {
  it('床に着く', () => {
    expect(landingY(createBoard(), 0)).toBe(8);
    expect(bottom(dropPiece(createBoard(), 'CORE_1', 0, 0)!, 2)).toEqual(['BB....', 'RR....']);
  });
  it('水色マスにも実体があり、上に積める', () => {
    const b = dropPiece(createBoard(), 'CORE_1', 2, 0)!; // 上=赤 下=水色
    const c = dropPiece(dropPiece(createBoard(), 'CORE_1', 0, 0)!, 'CORE_1', 0, 0)!; // 上面が水色
    expect(landingY(b, 0)).toBe(6);
    expect(bottom(c, 4)).toEqual(['BB....', 'RR....', 'BB....', 'RR....']);
  });
  it('ちぎり無し: 片側だけ支えられたら塊のまま止まり、下に空洞が残る', () => {
    const b = dropPiece(dropPiece(createBoard(), 'CORE_1', 0, 2)!, 'CORE_1', 3, 1)!;
    expect(bottom(b, 4)).toEqual(['.BR...', '.BR...', '..BB..', '..RR..']);
    expect(b[8][1]).toBe('.');
    expect(b[9][1]).toBe('.');
  });
  it('オーバーハングの上にさらに積める', () => {
    let b = createBoard();
    for (const x of [0, 1, 2, 3, 4]) b = dropPiece(b, 'CORE_1', 0, x)!;
    expect(bottom(b, 10)).toEqual(['....BB', '....RR', '...BB.', '...RR.', '..BB..', '..RR..', '.BB...', '.RR...', 'BB....', 'RR....']);
  });
  it('横一列が埋まっても消えない', () => {
    let b = createBoard();
    for (const x of [0, 2, 4]) b = dropPiece(b, 'CORE_1', 0, x)!;
    expect(bottom(b, 2)).toEqual(['BBBBBB', 'RRRRRR']);
    b = dropPiece(b, 'CORE_1', 0, 0)!;
    expect(bottom(b, 4)).toEqual(['BB....', 'RR....', 'BBBBBB', 'RRRRRR']);
  });
  it('盤外・ブロックとの重なりには置けない', () => {
    const b = dropPiece(createBoard(), 'CORE_1', 0, 2)!;
    expect(canPlace(b, -1, 0)).toBe(false);
    expect(canPlace(b, 5, 0)).toBe(false);
    expect(canPlace(b, 0, 9)).toBe(false);
    expect(canPlace(b, 1, 8)).toBe(false);
    expect(canPlace(b, 0, 8)).toBe(true);
  });
  it('最上段まで埋まった列には落とせない', () => {
    let b = createBoard();
    for (let i = 0; i < 5; i++) b = dropPiece(b, 'CORE_1', 0, 0)!;
    expect(landingY(b, 0)).toBeNull();
    expect(dropPiece(b, 'CORE_1', 0, 1)).toBeNull();
    expect(dropPiece(b, 'CORE_1', 0, 2)).not.toBeNull();
  });
  it('元の盤面を書き換えない', () => {
    const b = createBoard();
    dropPiece(b, 'CORE_1', 0, 0);
    placePiece(b, shapeOf('CORE_1', 0), 0, 0);
    expect(b).toEqual(createBoard());
    const c = cloneBoard(b);
    c[0][0] = 'R';
    expect(b[0][0]).toBe('.');
  });
});

describe('お題データの読み込み', () => {
  it('上段を空行で埋めて10行にする', () => {
    const b = parseRows(['.BRRB.', '.BRRB.']);
    expect(b).toHaveLength(10);
    expect(boardToRows(b).slice(0, 8)).toEqual(Array(8).fill('......'));
  });
  it('行の長さ・文字・行数の間違いを弾く', () => {
    expect(() => parseRows(['.BRRB'])).toThrow();
    expect(() => parseRows(['.BRRX.'])).toThrow();
    expect(() => parseRows(Array(11).fill('......'))).toThrow();
  });
});

describe('一致判定', () => {
  const target = parseRows(['.BRRB.', '.BRRB.']);
  it('通常戦は赤・水色・空きの3状態がすべて一致して初めてクリア', () => {
    expect(isExactMatch(parseRows(['.BRRB.', '.BRRB.']), target)).toBe(true);
    expect(isExactMatch(parseRows(['.RRRB.', '.BRRB.']), target), '色違い').toBe(false);
    expect(isExactMatch(parseRows(['.BR.B.', '.BRRB.']), target), '足りない').toBe(false);
    expect(isExactMatch(parseRows(['BBRRB.', '.BRRB.']), target), '空きに余分').toBe(false);
    expect(isExactMatch(parseRows(['..B...', '.BRRB.', '.BRRB.']), target), '上に余分').toBe(false);
  });
  it('食い違いの検出は「まだ置いていないマス」を間違いとみなさない', () => {
    expect(hasMistake(createBoard(), target)).toBe(false);
    expect(hasMistake(parseRows(['.BR...', '.BR...']), target)).toBe(false);
    expect(hasMistake(parseRows(['.RB...', '.BR...']), target)).toBe(true);
    expect(hasMistake(parseRows(['BB....', 'RR....']), target)).toBe(true);
  });
  it('ボス戦はお題の赤・水色だけを数え、空白に置いたものは無視する', () => {
    expect(matchStats(createBoard(), target)).toEqual({ matched: 0, total: 8, perfect: false });
    expect(matchStats(parseRows(['.BR...', '.BR...']), target)).toEqual({ matched: 4, total: 8, perfect: false });
    expect(matchStats(parseRows(['.RRRB.', '.BRRB.']), target)).toEqual({ matched: 7, total: 8, perfect: false });
    expect(matchStats(parseRows(['RRRRRR', 'RBRRBR', 'BBRRBB']), target)).toEqual({ matched: 8, total: 8, perfect: true });
  });
  it('空のお題はパーフェクトにならない', () => {
    expect(matchStats(createBoard(), createBoard()).perfect).toBe(false);
  });
});
