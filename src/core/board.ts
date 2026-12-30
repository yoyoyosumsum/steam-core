// 盤面と2x2ツモの物理。Phaser非依存・純粋関数のみ。
import { COLS, ROWS, type Board, type Cell, type CoreId, type Rot, type Shape } from '../types';
import { CORES } from '../data/cores';

export const createBoard = (): Board => Array.from({ length: ROWS }, () => Array<Cell>(COLS).fill('.'));
export const cloneBoard = (b: Board): Board => b.map((r) => r.slice());

/** 下詰めの行データを 6x10 の盤面にする */
export function parseRows(rows: readonly string[]): Board {
  if (rows.length > ROWS) throw new Error(`too many rows: ${rows.length}`);
  const b = createBoard();
  const top = ROWS - rows.length;
  rows.forEach((row, i) => {
    if (row.length !== COLS) throw new Error(`row must be ${COLS} cells: "${row}"`);
    [...row].forEach((ch, x) => {
      if (ch !== '.' && ch !== 'R' && ch !== 'B') throw new Error(`bad cell "${ch}"`);
      b[top + i][x] = ch;
    });
  });
  return b;
}
export const boardToRows = (b: Board): string[] => b.map((r) => r.join(''));

/** 右90°ずつの回転: rot1=[[c,a],[d,b]] rot2=[[d,c],[b,a]] rot3=[[b,d],[a,c]] */
export function rotateShape(s: Shape, rot: Rot): Shape {
  const [[a, b], [c, d]] = s;
  switch (rot) {
    case 0: return [[a, b], [c, d]];
    case 1: return [[c, a], [d, b]];
    case 2: return [[d, c], [b, a]];
    case 3: return [[b, d], [a, c]];
  }
}
export const shapeOf = (core: CoreId, rot: Rot): Shape => rotateShape(CORES[core].shape, rot);

/** 2x2 は全マス実体なので、置けるか＝4マスが盤内かつ空か */
export function canPlace(b: Board, x: number, y: number): boolean {
  if (x < 0 || x + 1 >= COLS || y < 0 || y + 1 >= ROWS) return false;
  return b[y][x] === '.' && b[y][x + 1] === '.' && b[y + 1][x] === '.' && b[y + 1][x + 1] === '.';
}

/** fromY からまっすぐ落としたときに止まる y。直下2マスのどちらか一方でも支えがあれば止まる（ちぎり無し） */
export function landingY(b: Board, x: number, fromY = 0): number | null {
  if (!canPlace(b, x, fromY)) return null;
  let y = fromY;
  while (canPlace(b, x, y + 1)) y++;
  return y;
}

export function placePiece(b: Board, s: Shape, x: number, y: number): Board {
  const n = cloneBoard(b);
  for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) n[y + i][x + j] = s[i][j];
  return n;
}

/** 最上段から落として固定した新しい盤面。置けなければ null */
export function dropPiece(b: Board, core: CoreId, rot: Rot, x: number): Board | null {
  const y = landingY(b, x);
  return y === null ? null : placePiece(b, shapeOf(core, rot), x, y);
}

/** 通常戦: 赤・水色・空きの3種すべてが一致 */
export const isExactMatch = (b: Board, target: Board): boolean =>
  b.every((row, y) => row.every((c, x) => c === target[y][x]));

/** 通常戦: もう完成図にはならない置き方になっているか（置いたマスがお題と食い違う） */
export const hasMistake = (b: Board, target: Board): boolean =>
  b.some((row, y) => row.some((c, x) => c !== '.' && c !== target[y][x]));

/** ボス戦: お題の赤・水色マスだけを数える。お題が空白のマスは無視（ペナルティ無し） */
export function matchStats(b: Board, target: Board): { matched: number; total: number; perfect: boolean } {
  let matched = 0;
  let total = 0;
  target.forEach((row, y) => row.forEach((c, x) => {
    if (c === '.') return;
    total++;
    if (b[y][x] === c) matched++;
  }));
  return { matched, total, perfect: total > 0 && matched === total };
}
