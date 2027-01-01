// 街の仕掛けの配置。座標は、それぞれの場所の中のタイル座標。答えが1通りなことや詰まないことは fields.test.ts が全通りたどって確かめる。
import type { GearTuning, GearWallDef } from '../core/field/gearWall';
import type { HearthDef, HearthTuning } from '../core/field/hearth';
import type { Rhythm, Wire } from '../core/field/liveWires';
import type { Heading, Island, MazeDef, PipeColor, PipeKind } from '../core/field/pipeMaze';
import { BALANCE } from './balance';

// ---- バルブ広場 ----
/** 島の真ん中のx（4列とも共通）。島は横3×縦2タイル。ハンドルが2つある島だけ、右へ1タイル広い */
export const ISLAND_X = [23.5, 27.5, 31.5, 35.5] as const;
/** 島の上端のy */
const ISLAND_Y = [9.7, 12.2, 14.7] as const;
export interface MazePlace {
  def: MazeDef;
  /** 島の上端のy */
  top: readonly number[];
  /** 手前の岸の格子 / 流されたときに上がるところ / 向こう岸の着地点 / 鉄柵の足元のy */
  grate: { x: number; y: number };
  ashore: { x: number; y: number };
  far: { x: number; y: number };
  fenceY: number;
}
const isle = (kind: PipeKind, dir: Heading, ...handles: PipeColor[]): Island => ({ kind, dir, ...(handles.length ? { handles } : {}) });
const N = 0, E = 1, S = 2, W = 3;
/** 手前の水路（12手） */
const MAZE1: MazeDef = {
  entry: 2, goal: 2,
  rows: [
    [isle('fixed', S), isle('silver', E), isle('gold', S), isle('fixed', E)],
    [null, isle('silver', E, 'gold'), isle('silver', S, 'silver'), null],
    [null, isle('fixed', E), isle('fixed', N), null],
  ],
};
/** 奥の水路（20手） */
const MAZE2: MazeDef = {
  entry: 2, goal: 3,
  rows: [
    [null, isle('silver', W, 'silver'), isle('fixed', E), isle('gold', N)],
    [isle('fixed', E), isle('fixed', N), isle('silver', E), isle('gold', W, 'gold', 'silver')],
    [isle('gold', S), isle('fixed', W, 'gold'), isle('fixed', W), isle('fixed', E)],
  ],
};
const place = (def: MazeDef, dy: number): MazePlace => ({
  def, top: ISLAND_Y.map((y) => y + dy),
  grate: { x: ISLAND_X[def.entry], y: 17.6 + dy }, ashore: { x: 28.6, y: 17.85 + dy }, far: { x: ISLAND_X[def.goal], y: 8.75 + dy }, fenceY: 9 + dy,
});
export const MAZES: readonly MazePlace[] = [place(MAZE1, 11), place(MAZE2, 0)];

// ---- 時計塔 ----
export interface GearPlace {
  def: GearWallDef;
  /** 歯車の絵の半径と歯の数 */
  teeth: number;
  drawR: number;
  /** レバーのy / 下の床に立つy / 上の床に着くy */
  leverY: number;
  floorY: number;
  ledgeY: number;
}
/** 下から順に1問目・2問目・3問目 */
export const GEAR_WALLS: readonly GearPlace[] = [
  { def: { xs: [10], ys: [38.5], grip: 2.9, orbs: [[0, 0, 180]], entry: [0], exit: 0, levers: [14], slow: 1.17, hot: 2.5 }, teeth: 20, drawR: 50, leverY: 43.4, floorY: 42.6, ledgeY: 34.5 },
  { def: { xs: [6, 10, 14], ys: [24.5, 28.5], grip: 1.5, orbs: [[0, 0, 45], [0, 1, 45]], entry: [1, 2], exit: 2, levers: [8.2] }, teeth: 16, drawR: 29, leverY: 32.4, floorY: 31.6, ledgeY: 21 },
  { def: { xs: [8, 12], ys: [9.6, 12.5, 15.4], grip: 1.05, split: true, orbs: [[0, 0, 45], [0, 0, 225], [0, 2, 315], [1, 2, 45]], entry: [0, 1], exit: 1, levers: [6.3, 10.3] }, teeth: 12, drawR: 20, leverY: 18.4, floorY: 17.6, ledgeY: 7 },
];
export const gearTuning = (): GearTuning => ({ quarterMs: BALANCE.field.gearQuarterMs, heatQuarters: BALANCE.field.gearHeatQuarters });

// ---- 配電街 ----
const SINGLE: Rhythm = { periodMs: 2600, onMs: 450, beats: [0] };
const DOUBLE: Rhythm = { periodMs: 3600, onMs: 320, beats: [0, 800] };
const wire = (x: number, offset: number, back: number, rhythm: Rhythm): Wire => ({ x, offset, back, rhythm });
/** 入口の街灯の下の1本と、3つの部屋（ばらばら・つづけて2度・手前から奥へ順番） */
export const WIRES: readonly Wire[] = [
  wire(9.5, 2100, 8.3, SINGLE),
  wire(16.5, 1600, 15.2, SINGLE), wire(20.5, 400, 19.5, SINGLE), wire(24.5, 1200, 23.5, SINGLE), wire(26, 2100, 23.5, SINGLE),
  wire(37, 300, 35.8, DOUBLE), wire(41, 2100, 40, DOUBLE), wire(43, 1100, 40, DOUBLE), wire(47.5, 2900, 46.4, DOUBLE),
  wire(56.5, 0, 55.3, SINGLE), wire(60.5, 400, 59.5, SINGLE), wire(64.5, 800, 63.5, SINGLE), wire(66, 1200, 63.5, SINGLE),
];
/** 鉄柵。x のところに立ち、切れ目は [from, to) */
export const WIRE_FENCES: readonly { x: number; from: number; to: number }[] = [
  { x: 18.5, from: 10, to: 11 }, { x: 22.5, from: 5, to: 6 }, { x: 28.3, from: 9, to: 10 },
  { x: 39, from: 5, to: 6 }, { x: 45, from: 10, to: 11 }, { x: 49.5, from: 6, to: 7 },
  { x: 58.5, from: 10, to: 11 }, { x: 62.5, from: 6, to: 7 }, { x: 68.2, from: 10, to: 11 },
];
/** 部屋の境目。戸口の真ん中のx */
export const ALLEY_DOORS: readonly number[] = [33.5, 53.5];

// ---- 溶鉱炉 ----
/** 入ってすぐの小さな火。蒸気は1本だけ */
export const PILOT: HearthDef = { x: 31, lanes: [31], mouthY: 3.3, fireY: 5.6, r0: 1.3, goal: 3.3 };
/** 火床。両わきの管は、火が届くまで凍っている */
export const HEARTH: HearthDef = { x: 27.4, lanes: [25, 27.4, 29.4], mouthY: 9.4, fireY: 12.6, r0: 1.5, goal: 5.1 };
/** 溶鉱炉のふたが置いてある場所 */
export const LID_POS = { x: 25.9, y: 5.3 };
export const hearthTuning = (): HearthTuning => {
  const f = BALANCE.field;
  return { shotSpeed: f.steamSpeed, gapMs: f.steamGapMs, gapShrinkMs: f.steamGapShrinkMs, gapFloorMs: f.steamGapFloorMs, gapFloorAllMs: f.steamGapFloorAllMs, farMs: f.steamFarMs, grow: f.fireGrow, push: f.firePush, lidReach: f.lidReach };
};
/** 直ったあとの配電街を、広場のほうへ流れる動く歩道 */
export const ALLEY_BELT = { x0: 2, x1: 70, y: 7 };
