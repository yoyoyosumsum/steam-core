import type { DialogLine } from '../types';
import type { AreaDef, FenceDef, LightDef, PropDef } from './areaTypes';
import { ALLEY_DOORS, GEAR_WALLS, HEARTH, PILOT, WIRE_FENCES } from './fields';
import { METAL_STEP } from './wayMaps';

/** 廊下（wayMaps.ts）の先の3つの地区と、大ボイラーの間。記号は townMap.ts と同じ */
const n = (text: string): DialogLine => ({ who: 'narr', text });
const W = (w: number, h: number, dx = 0) => ({ w, h, dx });
const LAMP = 0xffc56e;
const lampLight = (p: PropDef, color = LAMP, r = 118): LightDef => ({ x: p.x, y: p.y - 1.9, r, color, zone: p.zone });
const lamps = (ps: readonly PropDef[], color?: number, r?: number): LightDef[] => ps.filter((p) => p.tex === 'town_lamp').map((p) => lampLight(p, color, r));

// ---------------------------------------------------------------- 時計塔
const TOWER_PROPS: readonly PropDef[] = [
  { tex: 'town_lamp', x: 4, y: 6.4, zone: 'clock', solid: W(12, 8) },
  { tex: 'town_lamp', x: 16, y: 6.4, zone: 'clock', solid: W(12, 8) },
  { tex: 'town_lamp', x: 4, y: 20.6, zone: 'clock', solid: W(12, 8) },
  { tex: 'town_lamp', x: 4.2, y: 44.4, zone: 'clock', solid: W(12, 8) },
  { tex: 'town_lamp', x: 4, y: 33.4, zone: 'clock', solid: W(12, 8) },
  { tex: 'town_barrel', x: 16.2, y: 20.6, solid: W(24, 12) },
  { tex: 'town_crates', x: 15.9, y: 33.6, solid: W(58, 26) },
  { tex: 'town_crate', x: 4.0, y: 48.0, solid: W(28, 14) },
  { tex: 'town_barrel', x: 5.2, y: 48.2, solid: W(24, 12) },
  { tex: 'town_bench', x: 9.0, y: 47.6, solid: W(56, 8) },
  { tex: 'town_sign', x: 15.9, y: 43.6, solid: W(20, 8) },
];
export const TOWER: AreaDef = {
  id: 'tower',
  rows: [
    '##TTTTTTTTTTTTTTTT##', // 0
    '##TFFFFFFFFFFFFFFT##',
    '##TFFFFFFFFFFFFFFT##',
    '##T..............T##',
    '##T..............T##', // 4
    '##T..............T##',
    '##T..............T##',
    '##T..............T##',
    '##TFFFFFFFFFFFFFFT##', // 8
    '##TFFFFFFFFFFFFFFT##',
    '##TFFFFFFFFFFFFFFT##',
    '##TFFFFFFFFFFFFFFT##',
    '##TFFFFFFFFFFFFFFT##', // 12
    '##TFFFFFFFFFFFFFFT##',
    '##TFFFFFFFFFFFFFFT##',
    '##TFFFFFFFFFFFFFFT##',
    '##TFFFFFFFFFFFFFFT##', // 16
    '##T..............T##',
    '##T..............T##',
    '##T..............T##',
    '##T..............T##', // 20
    '##T..............T##',
    '##TFFFFFFFFFFFFFFT##',
    '##TFFFFFFFFFFFFFFT##',
    '##TFFFFFFFFFFFFFFT##', // 24
    '##TFFFFFFFFFFFFFFT##',
    '##TFFFFFFFFFFFFFFT##',
    '##TFFFFFFFFFFFFFFT##',
    '##TFFFFFFFFFFFFFFT##', // 28
    '##TFFFFFFFFFFFFFFT##',
    '##TFFFFFFFFFFFFFFT##',
    '##T..............T##',
    '##T..............T##', // 32
    '##T..............T##',
    '##T..............T##',
    '##TFFFFFFFFFFFFFFT##',
    '##TFFFFFFFFFFFFFFT##', // 36
    '##TFFFFFFFFFFFFFFT##',
    '##TFFFFFFFFFFFFFFT##',
    '##TFFFFFFFFFFFFFFT##',
    '##TFFFFFFFFFFFFFFT##', // 40
    '##TFFFFFFFFFFFFFFTTT',
    '##T..............FFF',
    '##T..............FFF',
    '##T.................', // 44
    '##T.................',
    '##T.................',
    '##T..............TTT',
    '##T..............T##', // 48
    '##TTTTTTTTTTTTTTTT##',
  ],
  ground: 'ground_tower', npcs: ['clock'], props: TOWER_PROPS,
  lights: [...lamps(TOWER_PROPS), { x: 10, y: 2, r: 190, color: 0xffe2a0, zone: 'clock' }, { x: 10, y: 2, r: 110, color: 0x8fa0c8 }, { x: 19, y: 45.5, r: 130, color: 0xcfd8ff }],
  vents: [{ x: 6.4, y: 47, zone: 'clock', every: 2500 }, { x: 14.4, y: 20.8, zone: 'clock', every: 3100 }, { x: 5.6, y: 7.2, zone: 'clock', every: 2700 }],
  examines: [
    { id: 'tower_sign', at: { x: 15.4, y: 42.9, w: 1, h: 0.7 }, lines: [[n('＊ 『歯車に つかまって のぼること』\n　 『熱くなったら 手を はなすこと』'), n('＊ 『水色の玉は 熱さまし』と\n　 絵が そえてある。')]] },
    { id: 'tower_bench', at: { x: 8.1, y: 47.1, w: 1.8, h: 0.5 }, lines: [[n('＊ 待ち合わせ用の ベンチだ。\n　 三年ぶんの ほこりが 待っている。')]] },
    { id: 'tower_crate', at: { x: 3.5, y: 47.3, w: 2.1, h: 0.9 }, lines: [[n('＊ 中は ぜんぶ 長針だ。\n　 短針は 売り切れらしい。')]] },
    { id: 'tower_crates', at: { x: 14.9, y: 32.7, w: 2, h: 1 }, lines: [[n('＊ 箱に 『予備の 一秒』と 書いてある。\n　 ……いまは からっぽだ。')]] },
    { id: 'tower_barrel', at: { x: 15.7, y: 20, w: 1, h: 0.7 }, lines: [[n('＊ 歯車の油だ。\n　 ふたの裏に クモが 住んでいる。')]] },
    { id: 'tower_face', at: { x: 7.5, y: 2, w: 5, h: 1 }, lines: [[n('＊ 大時計の 裏側だ。\n　 三時七分で 止まっている。\n　 裏からだと 左右が さかさまだ。')]], later: { repaired: 6, lines: [[n('＊ 大時計の 裏側だ。\n　 コチ、 コチ、 と 街の 息の音がする。')]] } },
  ],
  exits: [{ id: 'wayTower', at: { x: 19.4, y: 43, w: 0.7, h: 4 }, dir: 'right', to: 'wayTower', entry: 'tower' }],
  entries: { door: { x: 18.5, y: 45.7, dir: 'left', spread: 20 } },
  ambient: { off: 0x8088a4, on: 0xeadfc4, by: 'clock' }, isTown: true, step: METAL_STEP,
  // 手すりの切れ目が、歯車から上がってくるところ
  fences: GEAR_WALLS.flatMap(({ def, ledgeY }) => { const x = def.xs[def.exit]; const y = Math.ceil(ledgeY); return [[3, x - 1], [x + 1, 17]].map(([a, b]) => ({ at: { x: a, y: y - 0.1, w: b - a, h: 0.1 }, rail: true })); }),
  blocks: GEAR_WALLS.flatMap(({ def, leverY }) => def.levers.map((x) => ({ at: { x: x - 0.35, y: leverY - 0.25, w: 0.7, h: 0.25 } }))),
};

// ---------------------------------------------------------------- 配電街
const ALLEY_LAMP = 0xffe9a0;
const alleyLamp = (x: number, y = 4.9): PropDef => ({ tex: 'town_lamp', x, y, zone: 'spark', solid: W(12, 8) });
const ALLEY_PROPS: readonly PropDef[] = [
  ...([['b', 4], ['c', 14], ['a', 23], ['b', 30.2], ['a', 39], ['c', 50.4], ['b', 58.5]] as const).map(([k, x]): PropDef => ({ tex: `town_house_${k}`, x, y: 4.6, zone: 'spark', solid: W(120, 60) })),
  { tex: 'town_switch', x: 71, y: 5.6, zone: 'spark', solid: W(150, 58), spin: 5 },
  { tex: 'town_lamp', x: 7.6, y: 4.9, lit: true, solid: W(12, 8) },
  ...[18.5, 27.8, 35.4, 45.2, 55, 62.5].map((x) => alleyLamp(x)), alleyLamp(67.6), alleyLamp(74.2, 5.2),
  { tex: 'town_sign', x: 7.0, y: 6.6, solid: W(20, 8) },
  { tex: 'town_barrel', x: 2.4, y: 12.3, solid: W(24, 12) },
  { tex: 'town_bench', x: 31, y: 12.3, solid: W(56, 8) },
  { tex: 'town_barrel', x: 51.6, y: 12.3, solid: W(24, 12) },
  { tex: 'town_bench', x: 72.4, y: 12.2, solid: W(56, 8) },
];
export const ALLEY: AreaDef = {
  id: 'alley',
  rows: [
    'TTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTT', // 0
    'TFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFTFFFFFFFFFFFFFFFFFFFTFFFFFFFFFFFFFFFFFFFFFT',
    'TFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFTFFFFFFFFFFFFFFFFFFFTFFFFFFFFFFFFFFFFFFFFFT',
    'F................................T...................T.....................T',
    'F................................T...................T.....................T', // 4
    '.................................F...................F.....................T',
    '.................................F...................F.....................T',
    '...........................................................................T',
    'T..........................................................................T', // 8
    'T..........................................................................T',
    'T................................T...................T.....................T',
    'T................................T...................T.....................T',
    'T................................T...................T.....................T', // 12
    'TTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTT',
  ],
  ground: 'ground_alley', npcs: ['spark'], props: ALLEY_PROPS,
  lights: [
    ...ALLEY_PROPS.filter((p) => p.tex === 'town_lamp').map((p) => lampLight(p, ALLEY_LAMP, p.zone ? 128 : 150)),
    ...ALLEY_PROPS.filter((p) => p.tex.startsWith('town_house')).map((p) => ({ x: p.x, y: 3.2, r: 84, color: 0xffb060, zone: p.zone })),
    { x: 0.4, y: 6.6, r: 100, color: 0xcfd8ff },
    { x: 71, y: 4, r: 150, color: 0x9fe0ff, zone: 'spark' },
    { x: 71, y: 6.2, r: 66, color: 0x9fe0ff },
  ],
  vents: [{ x: 12, y: 11.6, zone: 'spark', every: 2700 }, { x: 43.5, y: 6, zone: 'spark', every: 2900 }, { x: 69, y: 11.8, zone: 'spark', every: 2300 }],
  examines: [
    { id: 'alley_sign', at: { x: 6.5, y: 5.9, w: 1, h: 0.7 }, lines: [[n('＊ 『停電中。 電線に 注意』'), n('＊ 『走る前に 赤くて 細い線が 出ます。\n　 出たら 待つ。 消えたら わたる』')]] },
    { id: 'alley_barrel', at: { x: 1.9, y: 11.6, w: 1, h: 0.7 }, lines: [[n('＊ 『ヒューズ　百年分』\n　 ……もう 残り 三年分しか ない。')]] },
    { id: 'alley_bench', at: { x: 30.1, y: 11.8, w: 1.8, h: 0.5 }, lines: [[n('＊ 暗くて よく 見えないが\n　 ベンチは まだ あたたかい 気がする。'), n('＊ ……気のせいだと 思うことにした。')]] },
    { id: 'alley_switch', at: { x: 68.8, y: 4.6, w: 4.4, h: 1 }, lines: [[n('＊ 街じゅうの 電気を 配る 大きな盤だ。\n　 スイッチは 全部 「切」に なっている。')]], later: { repaired: 6, lines: [[n('＊ 配電盤が 元気に うなっている。\n　 さわると 髪が 逆立ちそうだ。')]] } },
  ],
  exits: [{ id: 'wayAlley', at: { x: -0.1, y: 4, w: 0.7, h: 4 }, dir: 'left', to: 'wayAlley', entry: 'alley' }],
  entries: { left: { x: 1.5, y: 6.7, dir: 'right', spread: 20 } },
  ambient: { off: 0x23233e, on: 0xb9c2ea, by: 'spark' }, isTown: true,
  fences: WIRE_FENCES.flatMap(({ x, from, to }) => [[3, from], [to, 13]].map(([a, b]): FenceDef => ({ at: { x: x - 0.12, y: a, w: 0.24, h: b - a }, until: 'spark' }))),
  rooms: [0, ...ALLEY_DOORS],
  heroGlow: { r: 80, a: 0.7 },
};

// ---------------------------------------------------------------- 溶鉱炉
const FOUNDRY_PROPS: readonly PropDef[] = [
  { tex: 'town_furnace', x: 14.5, y: 13.9, zone: 'furnace', solid: W(212, 62), spin: 5 },
  { tex: 'town_lamp', x: 10.0, y: 14.9, zone: 'furnace', solid: W(12, 8) },
  { tex: 'town_lamp', x: 20.6, y: 14.9, zone: 'furnace', solid: W(12, 8) },
  { tex: 'town_lamp', x: 3.0, y: 12.0, zone: 'furnace', solid: W(12, 8) },
  { tex: 'town_lamp', x: 17.0, y: 4.4, zone: 'furnace', solid: W(12, 8) },
  { tex: 'town_coal', x: 8.4, y: 17.8, solid: W(60, 20) },
  { tex: 'town_coal', x: 4.0, y: 5.6, solid: W(60, 20) },
  { tex: 'town_barrel', x: 31.2, y: 18.4, solid: W(24, 12) },
  { tex: 'town_crates', x: 29.4, y: 18.5, solid: W(58, 26) },
  { tex: 'town_barrel', x: 3.0, y: 17.8, solid: W(24, 12) },
  { tex: 'town_sign', x: 23.6, y: 4.6, solid: W(20, 8) },
  { tex: 'town_sign', x: 16.6, y: 18.7, solid: W(20, 8) },
];
export const FOUNDRY: AreaDef = {
  id: 'foundry',
  rows: [
    '#TTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTT#', // 0
    '#TFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFT#',
    '#TFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFT#',
    '#T..............................T#',
    '#T..............................T#', // 4
    '#T..............................T#',
    '#T..............................T#',
    '#T.....TTTTTTTTTTTTTTTTTFFFFFFIIT#',
    '#T.....T###############TFFFFFFIIT#', // 8
    '#T.....T###############T........T#',
    '#T.....TTTTTTTTTTTTTTTTT........T#',
    '#T.....TTFFFFFFFFFFFFFFT........T#',
    '#T.....FFFFFFFFFFFFFFFFF........T#', // 12
    '#T.....FF..............II.......T#',
    '#T.....................II.......T#',
    '#T.....................II.......T#',
    '#T.....................II.......T#', // 16
    '#T.....................II.......T#',
    '#T.....................II.......T#',
    '#TTTTTTTTTTTTTTT....TTTTTTTTTTTTT#',
    '###############T....T#############', // 20
    '###############T....T#############',
  ],
  ground: 'ground_foundry', npcs: ['furnace'], props: FOUNDRY_PROPS,
  lights: [...lamps(FOUNDRY_PROPS), { x: 14.5, y: 12.9, r: 190, color: 0xff6a30, zone: 'furnace' }, { x: 14.5, y: 15.6, r: 150, color: 0xff7a3a, zone: 'furnace' }, { x: 18, y: 21, r: 120, color: 0xdfe8ff }],
  vents: [{ x: 8.4, y: 15.2, zone: 'furnace', every: 2100 }, { x: 22.2, y: 17.8, zone: 'furnace', every: 2600 }, { x: 12.3, y: 8.4, zone: 'furnace', every: 700, big: true }],
  examines: [
    { id: 'foundry_sign', at: { x: 16.1, y: 18, w: 1, h: 0.7 }, lines: [[n('＊ 『釜の部屋は 右。 氷で ふさがったら\n　 上の通路から まわること』')]] },
    { id: 'lid_sign', at: { x: 23.1, y: 3.9, w: 1, h: 0.7 }, lines: [[n('＊ 『釜の ふた。\n　 蒸気よけに 使ったら 元へ 戻すこと』'), n('＊ ……だれも 守っていないようだ。')]] },
    { id: 'coal', at: { x: 3.1, y: 5, w: 1.9, h: 0.7 }, lines: [[n('＊ 石炭の山だ。\n　 かじった あとが ある。')]] },
    { id: 'coal2', at: { x: 7.5, y: 17.2, w: 1.9, h: 0.7 }, lines: [[n('＊ 石炭が こおっている。\n　 かたい。 いつも かたいけど。')]], later: { repaired: 6, lines: [[n('＊ 石炭の山だ。 ほかほか している。')]] } },
    { id: 'foundry_crates', at: { x: 28.4, y: 17.7, w: 3.2, h: 0.9 }, lines: [[n('＊ 『溶けにくい アイス』と 書いてある。\n　 この部屋では ためせそうに ない。')]] },
  ],
  exits: [{ id: 'wayFoundry', at: { x: 16, y: 21.4, w: 4, h: 0.7 }, dir: 'down', to: 'wayFoundry', entry: 'foundry' }],
  entries: { bottom: { x: 18, y: 20.5, dir: 'up', spread: 36 } },
  ambient: { off: 0x7f92bc, on: 0xe2c8b6, by: 'furnace' }, isTown: true,
  // 火床と種火の部屋では、白い息が蒸気とまぎれるので出さない
  chill: { until: 'ice2', within: { x: 0, y: 0, w: 23, h: 22 } },
  patches: [{ when: 'ice1', at: { x: 30, y: 7, w: 2, h: 2 }, to: '.' }, { when: 'ice2', at: { x: 23, y: 13, w: 2, h: 6 }, to: '.' }],
  blocks: [{ at: { x: 24.1, y: HEARTH.fireY + 0.3, w: 6.2, h: 0.8 } }, { at: { x: PILOT.x - 0.35, y: PILOT.fireY + 0.25, w: 0.7, h: 0.25 } }],
};

/** 火床の火が広がるまで、ファーネスは凍っていて話せない */
export const FROZEN_LINES: readonly DialogLine[] = [
  n('＊ 大きな 火夫が 霜に おおわれている。\n　 声を かけても 返事が ない。'),
  n('＊ この部屋を あたためないと 直せそうに ない。\n　 ……となりの 火床は どうなっているだろう。'),
];

// ---------------------------------------------------------------- 大ボイラーの間
const HALL_PROPS: readonly PropDef[] = [[2.8, 5.6], [17.2, 5.6], [2.8, 11], [17.2, 11]].map(([x, y]) => ({ tex: 'town_pillar', x, y, solid: W(36, 20) }));
export const BOSS_POS = { x: 10, y: 8.6 };
export const HALL: AreaDef = {
  id: 'hall',
  rows: [
    'TTTTTTTTTTTTTTTTTTTT', // 0
    'TFFFFFFFFFFFFFFFFFFT',
    'TFFFFFFFFFFFFFFFFFFT',
    'T..................T',
    'T...============...T', // 4
    'T...============...T',
    'T...============...T',
    'T...============...T',
    'T...============...T', // 8
    'T...============...T',
    'T...============...T',
    'T..................T',
    'TTTTTTTTT...TTTTTTTT', // 12
  ],
  ground: 'ground_hall', npcs: [], props: HALL_PROPS,
  lights: [{ x: 10.5, y: 12.6, r: 130, color: 0xcfd8ff }],
  vents: [{ x: 5, y: 6, every: 1700 }, { x: 15, y: 6.4, every: 2100 }, { x: 4.6, y: 10.6, every: 2600 }, { x: 15.6, y: 10.8, every: 2300 }],
  examines: [
    { id: 'hall_pillar', at: { x: 2, y: 4.8, w: 1.6, h: 0.8 }, lines: [[n('＊ 柱に 小さな 文字が ある。\n　 『さむい夜は ここへ おいで』')]] },
    { id: 'hall_pillar2', at: { x: 16.4, y: 4.8, w: 1.6, h: 0.8 }, lines: [[n('＊ 柱の かげに 毛布が たたんである。\n　 だれかの 定位置だったらしい。')]] },
  ],
  exits: [{ id: 'station', at: { x: 9, y: 12.4, w: 3, h: 0.7 }, dir: 'down', to: 'station', entry: 'loco' }],
  entries: { bottom: { x: 10.5, y: 11.6, dir: 'up', spread: 20 } },
  ambient: { off: 0x5a5478, on: 0xb9a6a6 }, isTown: true,
};
/** それぞれの相手の足元 */
export const DISTRICT_NPC_POS = { clock: { x: 10, y: 6.0 }, spark: { x: 71, y: 7.4 }, furnace: { x: 14.5, y: 15.4 } } as const;
