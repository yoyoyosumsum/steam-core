import type { DialogLine, NpcId } from '../types';
import type { AreaDef, FenceDef, LightDef, PropDef, TilePos } from './areaTypes';
import { MAZES } from './fields';

/**
 * 街の入口から、仕掛けの手前まで。南から、
 *   門前広場 →〈門〉→ 汽車の広場 → バルブ広場（手前の水路 → 中の岸 → 奥の水路 → 北の岸）
 * 北の岸から、西=時計塔、東=配電街、北=溶鉱炉への廊下（wayMaps.ts）へ出る。
 * どの広場も、入ってすぐには山場（門と門番・機関車・水路）が画面に入らない広さにしてある。areas.test.ts が確かめる。
 * 1文字=1タイル(32px)。
 *  # 街の外の屋根や闇(通れない)  T 壁の天端  F 壁の正面(通れない)
 *  . 石畳  : 広場の敷石  = 鉄板  % 鉄格子  ~ 水路(通れない)  H 鉄の橋
 *  G 草地（砂利道は GATE_PATH に沿って描く）  + 線路  s 蒸気の雲海(通れない)  S 階段（地下の通路だけ）  I 氷(通れない)
 */
const W = (w: number, h: number, dx = 0) => ({ w, h, dx });
const n = (text: string): DialogLine => ({ who: 'narr', text });
const LAMP = 0xffc56e;
const WINDOW = 0xff9a4a;
const lamp = (x: number, y: number, zone: NpcId): PropDef => ({ tex: 'town_lamp', x, y, zone, solid: W(12, 8) });
const lampLights = (ps: readonly PropDef[]): LightDef[] => ps.filter((p) => p.tex === 'town_lamp').map((p) => ({ x: p.x, y: p.y - 1.9, r: 118, color: LAMP, zone: p.zone }));
const tree = (x: number, y: number, flip = false): PropDef => ({ tex: 'town_tree', x, y, solid: W(18, 10), flip });
const bench = (x: number, y: number): PropDef => ({ tex: 'town_bench', x, y, solid: W(56, 8) });
const sign = (x: number, y: number): PropDef => ({ tex: 'town_sign', x, y, solid: W(20, 8) });
/** 街の明るさ。直した数だけ昼に近づく */
export const TOWN_AMBIENT = { off: 0x686c98, on: 0xf4e6d4 } as const;

/** 門前広場と汽車の広場・バルブ広場にいる相手の足元 */
export const TOWN_NPC_POS = { boiler: { x: 28.6, y: 3.9 }, valve: { x: 33.2, y: 7.4 } } as const satisfies Partial<Record<NpcId, TilePos>>;

// ---------------------------------------------------------------- 門前広場
/** 街の門。門前広場のいちばん北 */
export const GATE = { x: 29, y: 0, w: 4, h: 3 };
/** 坑道の口から、涸れた噴水をまわって門まで続く砂利道の折れ線（タイル） */
export const GATE_PATH: readonly (readonly [number, number])[] = [[10, 36], [10, 31], [11.5, 27], [15.5, 23], [20, 19.6], [25, 15.6], [29, 11], [31, 7], [31, 2.6]];
/** 噴水をかこむ丸い敷石 */
export const GATE_ROUND = { x: 20, y: 19, rx: 5.4, ry: 4 };
const GATE_PROPS: readonly PropDef[] = [
  // ---- 門のそば ----
  lamp(27.4, 3.5, 'boiler'), lamp(34.6, 3.5, 'boiler'),
  { tex: 'town_board', x: 37.0, y: 4.2, solid: W(52, 12) },
  { tex: 'town_barrel', x: 39.4, y: 4.0, solid: W(24, 12) }, { tex: 'town_barrel', x: 40.2, y: 4.3, solid: W(24, 12) },
  { tex: 'town_fence', x: 25.6, y: 4.0, solid: W(32, 8) }, { tex: 'town_fence', x: 24.6, y: 4.0, solid: W(32, 8) }, { tex: 'town_fence', x: 23.6, y: 4.0, solid: W(32, 8) },
  tree(21.4, 5.2), tree(17.4, 6.6, true), tree(36.2, 8.4), tree(39.4, 9.8, true),
  lamp(28.6, 9.0, 'boiler'), lamp(33.2, 7.6, 'boiler'),
  // ---- なかほど ----
  tree(23.6, 10.0, true), tree(14.2, 11.6), tree(35.8, 14.6), lamp(24.0, 13.8, 'boiler'), bench(32.4, 14.2),
  { tex: 'town_fountain', x: 20, y: 20.0, zone: 'boiler', solid: W(132, 46), spin: 7 },
  lamp(15.2, 17.2, 'boiler'), lamp(24.9, 21.4, 'boiler'), bench(20, 23.6), bench(12.0, 16.0),
  tree(9.4, 14.6, true), tree(8.0, 19.6), tree(30.4, 19.2, true), tree(34.0, 21.0),
  // ---- 坑道の口のそば ----
  lamp(12.9, 25.0, 'boiler'), lamp(8.0, 28.2, 'boiler'), bench(20.6, 28.0), sign(12.5, 31.4),
  tree(5.6, 25.4), tree(16.4, 27.6, true), tree(25.4, 25.4), tree(28.8, 23.6, true), tree(5.4, 30.8, true),
  { tex: 'town_crate', x: 15.0, y: 30.6, solid: W(28, 14) },
];
export const GATE_YARD: AreaDef = {
  id: 'gate',
  rows: [
    'TTTTTTTTTTTTTTTTTTTTTTTTTTTTT::::TTTTTTTTTTT', // 0
    'FFFFFFFFFFFFFFFFFFFFFFFFFFFFF::::FFFFFFFFFFF',
    'FFFFFFFFFFFFFFFFFFFFFFFFFFFFF::::FFFFFFFFFFF',
    'ssssssssssssssGGGGGGGGGGGGGGGGGGGGGGGGGGGsss',
    'sssssssssssssssGGGGGGGGGGGGGGGGGGGGGGGGGGGss', // 4
    'ssssssssssssssGGGGGGGGGGGGGGGGGGGGGGGGGGGGGs',
    'sssssssssssssGGGGGGGGGGGGGGGGGGGGGGGGGGGGGss',
    'ssssssssssssGGGGGGGGGGGGGGGGGGGGGGGGGGGGGsss',
    'ssssssssssssGGGGGGGGGGGGGGGGGGGGGGGGGGGGGsss', // 8
    'sssssssssssGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGsss',
    'sssssssssGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGss',
    'sssssssssGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGsss',
    'sssssssssGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGssss', // 12
    'ssssssssGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGssss',
    'ssssssGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGssss',
    'sssssssGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGssss',
    'sssssssGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGssss', // 16
    'sssssGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGsssss',
    'sssssGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGsssss',
    'sssssGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGsssss',
    'sssssGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGsssss', // 20
    'ssssGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGsssssss',
    'ssssGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGssssssss',
    'ssssGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGssssssss',
    'ssssGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGsssssssss', // 24
    'sssGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGsssssssss',
    'sssGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGsssssssssss',
    'ssssGGGGGGGGGGGGGGGGGGGGGGGGGGssssssssssssss',
    'sssGGGGGGGGGGGGGGGGGGGGGGGGGGsssssssssssssss', // 28
    'sssGGGGGGGGGGGGGGGGGGGGGGGGGssssssssssssssss',
    'ssssGGGGGGGGGGGGGGGGGGGsssssssssssssssssssss',
    'sssssGGGGGGGGGGGGGGsssssssssssssssssssssssss',
    'ssssssGGGGGGGGssssssssssssssssssssssssssssss', // 32
    'ssssssss=%%=ssssssssssssssssssssssssssssssss',
    'ssssssss=%%=ssssssssssssssssssssssssssssssss',
    'ssssssss=%%=ssssssssssssssssssssssssssssssss',
  ],
  ground: 'ground_gate', npcs: ['boiler'], props: GATE_PROPS,
  lights: [...lampLights(GATE_PROPS), { x: 20, y: 18.6, r: 130, color: 0x9fd0ff, zone: 'boiler' }],
  vents: [
    // 雲海から、ときどき もくもくと立つ白い蒸気
    { x: 2.4, y: 27.5, every: 3400, big: true }, { x: 30.5, y: 27.6, every: 4100, big: true }, { x: 19.6, y: 33.4, every: 3700, big: true },
    { x: 2.8, y: 18.2, every: 4300, big: true }, { x: 40.6, y: 17.4, every: 3900, big: true }, { x: 9.0, y: 8.0, every: 4500, big: true },
  ],
  examines: [
    { id: 'board', at: { x: 36.1, y: 3.2, w: 1.8, h: 1 }, lines: [[n('＊ 『汽笛の街 ボイラータウン へ ようこそ』'), n('＊ 『ただいま 全員 故障中』\n　 ……と ペンキで 書き足されている。')]],
      later: { repaired: 6, lines: [[n('＊ 『ただいま 全員 稼働中！』\n　 ……ペンキは まだ 乾いていない。')]] } },
    { id: 'sign_s', at: { x: 12, y: 30.8, w: 1, h: 0.7 }, lines: [[n('＊ 『↑ 街　　↓ 旧配管坑道　灯り番 常駐』'), n('＊ すみに 小さく 落書きがある。\n　 『いびきに 注意』')]] },
    { id: 'barrel_out', at: { x: 38.9, y: 3.3, w: 1.8, h: 0.9 }, lines: [[n('＊ タルだ。\n　 『中身: 予備のタル』と 書いてある。')]] },
    { id: 'crate_out', at: { x: 14.5, y: 30, w: 1, h: 0.6 }, lines: [[n('＊ 箱には 歯ブラシが\n　 ぎっしり つまっている。'), n('＊ 歯車用だ。')]] },
    { id: 'fountain', at: { x: 18, y: 18.8, w: 4, h: 1.2 }, lines: [[n('＊ 涸れた 噴水だ。\n　 底に 落ち葉と コインが 三枚。')]], later: { by: 'boiler', lines: [[n('＊ 噴水に 水が もどっている。\n　 コインが きらきら 光っている。')]] } },
    { id: 'bench_sea', at: { x: 19.7, y: 27.6, w: 1.8, h: 0.5 }, lines: [[n('＊ 雲の海を ながめる ベンチだ。\n　 白い蒸気が どこまでも 続いている。'), n('＊ ……とても しずかだ。')]] },
  ],
  exits: [
    { id: 'shaft', at: { x: 8, y: 35.4, w: 4, h: 0.7 }, dir: 'down', to: 'shaft', entry: 'top' },
    { id: 'station', at: { x: 29, y: 0.2, w: 4, h: 1.1 }, dir: 'up', to: 'station', entry: 'south' },
  ],
  entries: {
    bottom: { x: 10, y: 34.5, dir: 'up', spread: 40 },
    gate: { x: 31, y: 4.1, dir: 'down', spread: 40 },
  },
  ambient: TOWN_AMBIENT, isTown: true,
};

// ---------------------------------------------------------------- 汽車の広場
const STATION_PROPS: readonly PropDef[] = [
  { tex: 'town_loco', x: 12, y: 9.9, solid: W(168, 26) },
  sign(16.3, 7.6),
  { tex: 'town_station', x: 27.6, y: 5.3, zone: 'valve', solid: W(180, 66) },
  lamp(23.4, 5.2, 'valve'), lamp(32.0, 5.2, 'valve'), lamp(10.6, 5.2, 'valve'),
  bench(7.4, 5.4), bench(35.0, 5.4),
  { tex: 'town_barrel', x: 14.6, y: 4.6, solid: W(24, 12) }, { tex: 'town_crate', x: 15.6, y: 4.7, solid: W(28, 14) },
  lamp(16.6, 14.1, 'boiler'), lamp(23.4, 14.1, 'boiler'), lamp(16.6, 19.4, 'boiler'), lamp(23.4, 19.4, 'boiler'),
  { tex: 'town_house_b', x: 4.8, y: 17.2, zone: 'valve', solid: W(120, 60) },
  { tex: 'town_house_a', x: 35.2, y: 17.2, zone: 'valve', solid: W(120, 60) },
  bench(11.4, 16.8), bench(28.6, 16.8),
  tree(9.0, 21.2), tree(31.0, 21.2, true), tree(36.6, 13.2), tree(2.8, 13.0, true),
  { tex: 'town_crates', x: 3.0, y: 21.4, solid: W(58, 26) },
  { tex: 'town_crate', x: 37.6, y: 21.0, solid: W(28, 14) },
];
/** 全員直ったあと、機関車のそばに集まる3体。機関車に乗るのはここから */
export const GUESTS: readonly { id: NpcId; x: number; y: number }[] = [{ id: 'spark', x: 16.6, y: 10.9 }, { id: 'clock', x: 18.4, y: 11.0 }, { id: 'furnace', x: 7.6, y: 11.1 }];
export const STATION: AreaDef = {
  id: 'station',
  rows: [
    'TTTTTTTTTTTTTTTTTT::::TTTTTTTTTTTTTTTTTT', // 0
    'TFFFFFFFFFFFFFFFFF::::FFFFFFFFFFFFFFFFFT',
    'TFFFFFFFFFFFFFFFFF::::FFFFFFFFFFFFFFFFFT',
    'T.................::::.................T',
    'T.................::::.................T', // 4
    'T.................::::.................T',
    'T.................::::.................F',
    'T.................::::.................F',
    'T+++++++++++++++++++++++++++++++++++++++', // 8
    'T+++++++++++++++++++++++++++++++++++++++',
    'T.................::::.................T',
    'T.................::::.................T',
    'T...........::::::::::::::::...........T', // 12
    'T...........::::::::::::::::...........T',
    'T...........::::::::::::::::...........T',
    'T...........::::::::::::::::...........T',
    'T...........::::::::::::::::...........T', // 16
    'T.................::::.................T',
    'T.................::::.................T',
    'T.................::::.................T',
    'T.................::::.................T', // 20
    'T.................::::.................T',
    'TTTTTTTTTTTTTTTTTT::::TTTTTTTTTTTTTTTTTT',
    '##################::::##################',
  ],
  ground: 'ground_station', npcs: [], props: STATION_PROPS,
  lights: [
    ...lampLights(STATION_PROPS),
    { x: 4.8, y: 15.8, r: 84, color: WINDOW, zone: 'valve' }, { x: 35.2, y: 15.8, r: 84, color: WINDOW, zone: 'valve' }, { x: 27.6, y: 4.0, r: 120, color: WINDOW, zone: 'valve' },
    // 機関車: 前照灯・運転室・釜の火が、3体を直すたびに1つずつ
    { x: 16.4, y: 8.6, r: 150, color: 0xfff0b0, zone: 'spark' },
    { x: 10.1, y: 8.4, r: 54, color: 0xbfe6ff, zone: 'clock' },
    { x: 10.1, y: 9.4, r: 84, color: 0xff6a30, zone: 'furnace' },
  ],
  vents: [{ x: 13.35, y: 6.7, zone: 'furnace', every: 1300, big: true }, { x: 24.6, y: 18.2, zone: 'boiler', every: 2600 }, { x: 33.4, y: 7.0, zone: 'valve', every: 3100 }],
  examines: [
    { id: 'loco', at: { x: 9.2, y: 9, w: 5.6, h: 0.9 }, lines: [[n('＊ 小さな 蒸気機関車だ。\n　 「すこし 休憩」の顔で 止まっている。')], [n('＊ 運転席に 切符が 一枚。\n　 『行き先: どこか』')]] },
    { id: 'loco_sign', at: { x: 15.8, y: 6.9, w: 1, h: 0.7 }, lines: [[n('＊ 『街の全員が 元気なときだけ 発車します』\n　 ……やさしい 決まりだ。'), n('＊ 『前照灯 よし　時刻 よし　釜の火 よし』\n　 ……三つとも、 印は まだ 無い。')]],
      later: { repaired: 6, lines: [[n('＊ 『前照灯 よし　時刻 よし　釜の火 よし』\n　 三つとも 新しい 印が ついている。')]] } },
    { id: 'rail_end', at: { x: 38.6, y: 8, w: 1.4, h: 2 }, lines: [[n('＊ 線路は トンネルの 奥へ 続いている。\n　 歩いて行くには 遠すぎる。')]] },
    { id: 'ticket', at: { x: 25.0, y: 4.3, w: 5.2, h: 0.9 }, lines: [[n('＊ 駅の 窓口だ。 カーテンが しまっている。\n　 『おとな 一枚　こども 一枚　ロボ 無料』')]] },
    { id: 'bench_w', at: { x: 6.5, y: 5, w: 1.8, h: 0.5 }, lines: [[n('＊ ベンチに 新聞が 置いてある。\n　 『大ボイラー 本日も 絶好調』'), n('＊ ……日付は だいぶ 前だ。')]] },
    { id: 'crates_w', at: { x: 2.0, y: 20.5, w: 2, h: 1 }, lines: [[n('＊ 木箱が 積んである。\n　 いちばん下のを 抜きたくなる。'), n('＊ がまんした。 技師の かがみだ。')]] },
  ],
  exits: [
    { id: 'gate', at: { x: 18, y: 23.4, w: 4, h: 0.7 }, dir: 'down', to: 'gate', entry: 'gate' },
    { id: 'plaza', at: { x: 18, y: -0.1, w: 4, h: 0.8 }, dir: 'up', to: 'plaza', entry: 'bottom' },
  ],
  entries: {
    south: { x: 20, y: 22.5, dir: 'up', spread: 40 },
    north: { x: 20, y: 1.6, dir: 'down', spread: 40 },
    loco: { x: 12, y: 10.6, dir: 'down', spread: 0 },
  },
  ambient: TOWN_AMBIENT, isTown: true,
};

// ---------------------------------------------------------------- バルブ広場
const PLAZA_PROPS: readonly PropDef[] = [
  // ---- 南の岸 ----
  lamp(16.6, 36.9, 'boiler'), lamp(23.4, 36.9, 'boiler'), lamp(24.2, 31.6, 'valve'), lamp(37.4, 31.6, 'valve'), lamp(14.6, 31.0, 'valve'),
  bench(10.2, 34.2), bench(31.2, 35.6), tree(5.0, 31.4), tree(8.0, 36.8, true), tree(35.6, 36.4), tree(12.6, 37.0),
  sign(28.4, 30.6),
  { tex: 'town_barrel', x: 3.0, y: 34.6, solid: W(24, 12) },
  { tex: 'town_crate', x: 26.4, y: 35.4, solid: W(28, 14) },

  // ---- 中の岸 ----
  lamp(16.6, 18.9, 'valve'), bench(9.0, 18.9), tree(4.0, 19.2, true),
  { tex: 'town_barrel', x: 37.8, y: 19.2, solid: W(24, 12) },

  // ---- 北の岸 ----
  { tex: 'town_house_a', x: 4.6, y: 4.7, zone: 'valve', solid: W(120, 60) },
  { tex: 'town_house_b', x: 9.4, y: 4.7, zone: 'valve', solid: W(120, 60) },
  { tex: 'town_house_c', x: 31.0, y: 4.7, zone: 'valve', solid: W(120, 60) },
  { tex: 'town_tank', x: 35.6, y: 4.7, solid: W(56, 26) },
  { tex: 'town_monument', x: 14.6, y: 7.7, zone: 'valve', solid: W(108, 40), spin: 6 },
  lamp(17.4, 4.6, 'valve'), lamp(22.6, 4.6, 'valve'), lamp(2.2, 8.5, 'valve'), lamp(37.9, 8.5, 'valve'),
  sign(22.9, 6.0),
  { tex: 'town_cat', x: 25.0, y: 8.0, zone: 'valve', solid: W(24, 8), spin: 2 },
];
/** 2本の水路の北の岸に立つ鉄柵。切れ目は、抜けられる島の前だけ。橋のところは空ける */
const FENCES: readonly FenceDef[] = MAZES.flatMap(({ fenceY, far }) => [[1, 18], [22, far.x - 1], [far.x + 1, 39]].map(([a, b]) => ({ at: { x: a, y: fenceY - 0.15, w: b - a, h: 0.15 } })));
export const PLAZA: AreaDef = {
  id: 'plaza',
  rows: [
    'TTTTTTTTTTTTTTTTTT::::TTTTTTTTTTTTTTTTTT', // 0
    'TFFFFFFFFFFFFFFFFF::::FFFFFFFFFFFFFFFFFT',
    'TFFFFFFFFFFFFFFFFF::::FFFFFFFFFFFFFFFFFT',
    'F............::::::::::::::............F',
    'F............::::::::::::::............F', // 4
    '.............::::::::::::::.............',
    '.............::::::::::::::.............',
    '.............::::::::::::::.............',
    'T............::::::::::::::............T', // 8
    'T~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~T',
    'T~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~T',
    'T~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~T',
    'T~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~T', // 12
    'T~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~T',
    'T~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~T',
    'T~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~T',
    'T~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~T', // 16
    'T.................::::.................T',
    'T.................::::.................T',
    'T.................::::.................T',
    'T~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~T', // 20
    'T~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~T',
    'T~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~T',
    'T~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~T',
    'T~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~T', // 24
    'T~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~T',
    'T~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~T',
    'T~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~T',
    'T.................::::.................T', // 28
    'T.................::::.................T',
    'T.................::::.................T',
    'T.................::::.................T',
    'T.................::::.................T', // 32
    'T.................::::.................T',
    'T.................::::.................T',
    'T.................::::.................T',
    'T.................::::.................T', // 36
    'T.................::::.................T',
    'TTTTTTTTTTTTTTTTTT::::TTTTTTTTTTTTTTTTTT',
    '##################::::##################',
  ],
  ground: 'ground_plaza', npcs: ['valve'], props: PLAZA_PROPS,
  lights: [
    ...lampLights(PLAZA_PROPS),
    { x: 4.6, y: 3.3, r: 84, color: WINDOW, zone: 'valve' },
    { x: 9.4, y: 3.3, r: 84, color: WINDOW, zone: 'valve' },
    { x: 31, y: 3.3, r: 84, color: WINDOW, zone: 'valve' },
    { x: 14.6, y: 6, r: 130, color: 0xffb870, zone: 'valve' },
    // 水路の小島。暗いうちから、管の向きと色が見分けられるように
    ...[13.4, 24.4].flatMap((y) => [25.5, 33.5].map((x) => ({ x, y, r: 210, color: 0x7c93ac }))),
  ],
  vents: [
    { x: 19.5, y: 34.0, zone: 'valve', every: 2600 }, { x: 16.9, y: 7.4, zone: 'valve', every: 1900 }, { x: 12.4, y: 7.0, zone: 'valve', every: 2300 }, { x: 27.0, y: 5.4, zone: 'valve', every: 3100 },
    { x: 23.0, y: 18.6, zone: 'valve', every: 2700 }, { x: 7.4, y: 18.0, zone: 'valve', every: 3300 }, { x: 5.7, y: 0.4, zone: 'valve', every: 1500, big: true }, { x: 30.9, y: 0.4, zone: 'valve', every: 1700, big: true },
  ],
  examines: [
    { id: 'sign_maze', at: { x: 27.9, y: 29.9, w: 1, h: 0.7 }, lines: [[n('＊ 『格子に乗ると 管の向きへ 飛びます』\n　 『ハンドルは 同じ色の管を いっしょに 回します』'), n('＊ 下のほうに 書き足しがある。\n　 『落ちても だいじょうぶ。 ぬるいです』')]] },
    { id: 'crate_maze', at: { x: 25.9, y: 34.8, w: 1, h: 0.6 }, lines: [[n('＊ 『橋の 部品』と 書いてある。\n　 ……中身は からっぽだ。 もう 使ったらしい。')]] },
    { id: 'bench_c', at: { x: 8.1, y: 18.5, w: 1.8, h: 0.5 }, lines: [[n('＊ 水路のあいだの ベンチだ。\n　 だれかの ネジが 一本 落ちている。'), n('＊ 持ち主が 困っていないといいけど。')]] },
    { id: 'house_a', at: { x: 2.8, y: 3.8, w: 3.6, h: 0.9 }, lines: [[n('＊ ドアに 札が かかっている。\n　 『外出中。 三年前から』')]], later: { repaired: 3, lines: [[n('＊ 中から ヤカンの 笑い声がする。')]] } },
    { id: 'house_b', at: { x: 7.6, y: 3.8, w: 3.6, h: 0.9 }, lines: [[n('＊ 窓に 小さな ぬいぐるみが いる。\n　 ずっと 外を見て 待っていたようだ。')]], later: { repaired: 3, lines: [[n('＊ 窓の灯りが ともっている。\n　 ぬいぐるみは 満足そうだ。')]] } },
    { id: 'house_c', at: { x: 29.2, y: 3.8, w: 3.6, h: 0.9 }, lines: [[n('＊ 『せともの店　われもの注意』\n　 ……もう 半分 われている。')]] },
    { id: 'tank', at: { x: 34.7, y: 3.9, w: 1.8, h: 0.8 }, lines: [[n('＊ 給水タンクだ。\n　 『飲用不可（ロボは可）』')]] },
    { id: 'monument', at: { x: 12.9, y: 6.5, w: 3.4, h: 1.2 }, lines: [[n('＊ 街じゅうの 蒸気が 集まる 配管塔だ。\n　 さわると ひんやり している。')]], later: { repaired: 3, lines: [[n('＊ 配管塔は ぽかぽか している。\n　 耳をつけると 街の 心臓の音がする。')]] } },
    { id: 'sign_n', at: { x: 22.4, y: 5.3, w: 1, h: 0.7 }, lines: [[n('＊ 『← 時計塔　→ 配電街　↑ 溶鉱炉』\n　 『どこからでも どうぞ』')]] },
    { id: 'cat', at: { x: 24.5, y: 7.5, w: 1, h: 0.5 }, lines: [[n('＊ ねじまきネコだ。 止まっている。\n　 止まっていても かわいい。')]], later: { repaired: 3, lines: [[n('＊ ニャ……ギ。'), n('＊ ねじまきネコは\n　 きみの くつを 点検した。')]] } },
  ],
  exits: [
    { id: 'station', at: { x: 18, y: 39.4, w: 4, h: 0.7 }, dir: 'down', to: 'station', entry: 'north' },
    { id: 'wayTower', at: { x: -0.1, y: 4, w: 0.7, h: 4 }, dir: 'left', to: 'wayTower', entry: 'plaza' },
    { id: 'wayAlley', at: { x: 39.4, y: 4, w: 0.7, h: 4 }, dir: 'right', to: 'wayAlley', entry: 'plaza' },
    { id: 'wayFoundry', at: { x: 18, y: -0.1, w: 4, h: 0.8 }, dir: 'up', to: 'wayFoundry', entry: 'plaza' },
  ],
  entries: {
    bottom: { x: 20, y: 38.5, dir: 'up', spread: 40 },
    west: { x: 1.5, y: 6.7, dir: 'right', spread: 20 },
    east: { x: 38.5, y: 6.7, dir: 'left', spread: 20 },
    north: { x: 20, y: 1.6, dir: 'down', spread: 40 },
  },
  ambient: TOWN_AMBIENT, isTown: true,
  patches: [{ when: 'valve', at: { x: 18, y: 9, w: 4, h: 8 }, to: 'H' }, { when: 'valve', at: { x: 18, y: 20, w: 4, h: 8 }, to: 'H' }],
  fences: FENCES,
  steams: [{ at: { x: 0, y: 5, w: 1.2, h: 3 }, until: 'valve' }, { at: { x: 38.8, y: 5, w: 1.2, h: 3 }, until: 'valve' }, { at: { x: 18, y: 1.6, w: 4, h: 1 }, until: 'valve' }],
};

// ---------------------------------------------------------------- セリフ
/** 蒸気が吹き出していて通れないところ */
export const STEAM_LINES: readonly DialogLine[] = [n('＊ 管から 熱い蒸気が 吹き出している。\n　 これでは 通れない。'), n('＊ 街の バルブを しめられる だれかが\n　 いれば いいのだけど。')];
/** 機関車のいまの様子。直した相手のぶんだけ印がつく */
export const LOCO_CHECK: readonly { id: NpcId; done: string; yet: string }[] = [
  { id: 'spark', done: '前照灯が まぶしく ついている。', yet: '前照灯は 消えたままだ。' },
  { id: 'clock', done: '時刻表に 発車時刻が 入っている。', yet: '時刻表は 三時七分で 止まっている。' },
  { id: 'furnace', done: '釜の中で 火が 燃えている。', yet: '釜は すっかり 冷えている。' },
];

/** 3つの印がそろって、汽車が出られるとき */
export const LOCO_READY: DialogLine = n('＊ 汽笛が ポッと 鳴った。\n　 ……乗る？');
/** 全員直ったあと、機関車のそばで待っている3体のひとこと */
export const GUEST_LINES: Partial<Record<NpcId, readonly DialogLine[]>> = {
  spark: [{ who: 'spark', text: '前照灯は 満タンだ！\nトンネルの 奥まで まっすぐ 照らすぜ。', face: 2 }],
  clock: [{ who: 'clock', text: '三時九分発 大ボイラー行き。\nおまえさんが 乗ったら 発車じゃよ。', face: 2 }],
  furnace: [{ who: 'furnace', text: '釜の火は 入れといた。\n……あいつを 頼んだぞ ちび助。', face: 1 }],
};

/** 目を覚ました大ボイラーの前で */
export const BOSS_AWAKE: readonly DialogLine[] = [
  n('＊ 大ボイラーが 赤く 脈打っている。\n　 近づくだけで 前髪が こげそうだ。'),
];
/** まだ全員そろっていないのに来られたとき（作る側の近道だけで起きる） */
export const BOSS_ASLEEP: readonly DialogLine[] = [
  n('＊ 街をあたためる 大ボイラーだ。\n　 いまは 目を とじている。'),
];
/** ボスを直した後の、みんなのひとこと */
export const CELEBRATE: Record<NpcId | 'boss', readonly DialogLine[]> = {
  lantern: [{ who: 'lantern', text: '地下まで ぬくもりが 降りてきたぞい！\nこれじゃ また 眠くなっちまう！ ほっほ！', face: 2 }],
  boiler: [{ who: 'boiler', text: '門は いつでも 開けておくぞ。\n帰りたいときも 遊びに来るときもな。', face: 2 }],
  valve: [{ who: 'valve', text: '見て見て 蒸気が よろこんでる！\n配管が 歌ってるみたいでしょ？', face: 2 }],
  spark: [{ who: 'spark', text: '今夜は 街じゅうの灯りを\n全部つけてやる。 停電？ 知るか！', face: 2 }],
  clock: [{ who: 'clock', text: '三時八分から また 時間が 動きだした。\n……おまえさんの おかげじゃよ。', face: 2 }],
  furnace: [{ who: 'furnace', text: 'あいつめ すっきりした顔を しおって。\nガッハッハ！ 今日は 石炭が うまい！', face: 2 }],
  boss: [{ who: 'giant', text: '……すう…… すう……', face: 2, speed: 60 }, n('＊ 大ボイラーは おだやかに\n　 寝息を たてている。 あたたかい。')],
};
/** 全員そろって、大ボイラーが目を覚ます場面 */
export const BOSS_WAKE_LINES: readonly DialogLine[] = [
  { who: 'hero', text: '（いまの 揺れ…… なんだ？）', face: 1 },
  { who: 'hero', text: '（……汽笛だ。 機関車が 呼んでる！）', face: 2 },
];
/** 大ボイラーの間に着いたとき。いちどだけ */
export const HALL_LINES: readonly DialogLine[] = [
  { who: 'hero', text: '（線路の終わりに こんな場所が……。\n　 あれが 街を あたためてた 大ボイラー）', face: 1 },
];
/** 坑道を出て、はじめて外の空気にふれたとき。まだ街は見えない */
export const OUTSIDE_LINES: readonly DialogLine[] = [
  { who: 'hero', text: '（外だ……！ 白い蒸気が\n　 海みたいに ひろがってる）', face: 2 },
  { who: 'hero', text: '（……だれの声も しない。\n　 道の先に なにか あるのかな）', face: 1 },
];
