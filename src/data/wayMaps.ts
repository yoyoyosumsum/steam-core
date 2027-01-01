import type { DialogLine } from '../types';
import { TOWN_AMBIENT } from './townMap';
import type { AreaDef, LightDef, PropDef } from './areaTypes';

/**
 * バルブ広場から、3つの地区へ続く廊下。長さは地下の横の通路（26タイル）のちょうど2本ぶん。
 * 仕掛けも知らせも置かない。何も起きない道を歩くあいだに、次に来るものの気配だけが少しずつ濃くなる。
 *   時計塔へ: 石畳が鉄板に変わり、止まった歯車が壁に増えていく
 *   配電街へ: 街灯が切れかけ、消え、暗くなっていく
 *   溶鉱炉へ: 霜がおり、雪が積もり、息が白くなっていく
 * 相手を直したあとは、歯車が回り・街灯がつき・霜がとけて、帰り道の景色が変わる。
 */
const n = (text: string): DialogLine => ({ who: 'narr', text });
const W = (w: number, h: number, dx = 0) => ({ w, h, dx });
const LAMP = 0xffc56e;
const lights = (ps: readonly PropDef[], color = LAMP, r = 118): LightDef[] => ps.filter((p) => p.tex === 'town_lamp').map((p) => ({ x: p.x, y: p.y - 1.9, r, color, zone: p.zone, flicker: p.flicker }));
const lamp = (x: number, y: number, o: Partial<PropDef>): PropDef => ({ tex: 'town_lamp', x, y, solid: W(12, 8), ...o });

/** 廊下の長さ（タイル）。壁の内側を歩けるのは52＝地下の横の通路2本ぶん */
export const WAY_LEN = 54;
/** 鉄板の床の足音の高さ。時計塔の中も同じ */
export const METAL_STEP = 1.55;
/** 両端のこの幅（タイル）までは、広場と同じ景色・地区と同じ景色のまま変わらない */
export const WAY_EDGE = 6;
/** 端から端への横向きの廊下 */
const LEVEL: readonly string[] = ['T', 'T', 'F', 'F', 'F', '.', '.', '.', '.', 'T', '#', '#'].map((c) => c.repeat(WAY_LEN));

// ---------------------------------------------------------------- 時計塔へ（右から左へ歩く）
const gear = (size: 'l' | 'm', x: number, y: number, spin: number): PropDef => ({ tex: `town_gear_${size}`, x, y, zone: 'clock', spin, depth: -60 });
const TOWER_PROPS: readonly PropDef[] = [
  lamp(49.0, 5.5, { zone: 'valve' }), lamp(40.0, 5.5, { zone: 'valve' }), lamp(31.0, 5.5, { zone: 'valve' }), lamp(23.4, 5.5, { zone: 'clock' }), lamp(15.9, 5.5, { zone: 'clock' }), lamp(1.6, 5.5, { zone: 'clock' }),
  { tex: 'town_bench', x: 36.0, y: 5.6, solid: W(56, 8) },
  { tex: 'town_barrel', x: 45.4, y: 5.6, solid: W(24, 12) },
  // 塔に近いほど、壁の歯車が大きく、かみ合って増えていく
  gear('m', 27.0, 4.5, 3), gear('l', 20.6, 4.9, 2), gear('m', 18.3, 4.1, -3), gear('m', 13.4, 4.7, 3), gear('l', 11.1, 4.8, -2), gear('m', 8.8, 4.1, 3), gear('l', 6.3, 4.9, -2), gear('m', 4.0, 4.3, 3),
];
export const WAY_TOWER: AreaDef = {
  id: 'wayTower', rows: LEVEL, ground: 'ground_way_tower', npcs: [], props: TOWER_PROPS,
  lights: [...lights(TOWER_PROPS), { x: 0.4, y: 7, r: 110, color: 0xcfd8ff }],
  vents: [{ x: 24.6, y: 4.9, zone: 'clock', every: 2900 }, { x: 2.6, y: 4.9, zone: 'clock', every: 2500 }],
  examines: [
    { id: 'way_gear', at: { x: 9.6, y: 4, w: 3, h: 1.1 }, lines: [[n('＊ 壁の 大きな歯車だ。 止まっている。\n　 耳をすませても なんの音も しない。')]],
      later: { by: 'clock', lines: [[n('＊ 歯車が コチ、コチと 回っている。\n　 足音が 秒針と そろっていく。')]] } },
  ],
  exits: [
    { id: 'plaza', at: { x: WAY_LEN - 0.6, y: 5, w: 0.7, h: 4 }, dir: 'right', to: 'plaza', entry: 'west' },
    { id: 'tower', at: { x: -0.1, y: 5, w: 0.7, h: 4 }, dir: 'left', to: 'tower', entry: 'door' },
  ],
  entries: { plaza: { x: WAY_LEN - 1.5, y: 7.2, dir: 'left', spread: 40 }, tower: { x: 1.5, y: 7.2, dir: 'right', spread: 40 } },
  ambient: TOWN_AMBIENT, isTown: true, hush: 'clock',
  drift: { axis: 'x', from: WAY_LEN - WAY_EDGE, to: WAY_EDGE, ambient: { off: 0x8088a4, on: 0xeadfc4, by: 'clock' } },
  step: METAL_STEP,
};

// ---------------------------------------------------------------- 配電街へ（左から右へ歩く）
const ALLEY_PROPS: readonly PropDef[] = [
  lamp(4.5, 5.5, { lit: true }), lamp(11.5, 5.5, { lit: true }), lamp(19.0, 5.5, { lit: true, flicker: 'spark' }), lamp(27.5, 5.5, { zone: 'spark' }), lamp(35.5, 5.5, { zone: 'spark' }), lamp(43.5, 5.5, { zone: 'spark' }), lamp(51.0, 5.5, { zone: 'spark' }),
  { tex: 'town_bench', x: 15.2, y: 5.6, solid: W(56, 8) },
  { tex: 'town_barrel', x: 31.4, y: 5.6, solid: W(24, 12) },
  { tex: 'town_crate', x: 47.2, y: 5.7, solid: W(28, 14) },
];
export const WAY_ALLEY: AreaDef = {
  id: 'wayAlley', rows: LEVEL, ground: 'ground_way_alley', npcs: [], props: ALLEY_PROPS,
  lights: [...lights(ALLEY_PROPS, 0xffe0a0, 132), { x: WAY_LEN - 0.4, y: 7, r: 84, color: 0xaab4e8 }],
  vents: [{ x: 24.0, y: 4.9, zone: 'spark', every: 3000 }],
  examines: [
    { id: 'way_notice', at: { x: 23.2, y: 4, w: 1.6, h: 1.1 }, lines: [[n('＊ 『停電の お知らせ』\n　 『日時: きょう　復旧: たぶん あした』'), n('＊ ……三年前の 貼り紙だ。')]],
      later: { by: 'spark', lines: [[n('＊ 『停電の お知らせ』の 上から\n　 大きく 『おわり！』と 書いてある。')]] } },
  ],
  exits: [
    { id: 'plaza', at: { x: -0.1, y: 5, w: 0.7, h: 4 }, dir: 'left', to: 'plaza', entry: 'east' },
    { id: 'alley', at: { x: WAY_LEN - 0.6, y: 5, w: 0.7, h: 4 }, dir: 'right', to: 'alley', entry: 'left' },
  ],
  entries: { plaza: { x: 1.5, y: 7.2, dir: 'right', spread: 40 }, alley: { x: WAY_LEN - 1.5, y: 7.2, dir: 'left', spread: 40 } },
  ambient: TOWN_AMBIENT, isTown: true, hush: 'spark',
  drift: { axis: 'x', from: WAY_EDGE, to: WAY_LEN - WAY_EDGE, ambient: { off: 0x1e1e38, on: 0xb9c2ea, by: 'spark' }, heroGlow: { r: 80, a: 0.7 } },
};

// ---------------------------------------------------------------- 溶鉱炉へ（下から上へ歩く）
const FOUNDRY_PROPS: readonly PropDef[] = [
  lamp(4.0, 44.0, { zone: 'valve' }), lamp(16.0, 44.0, { zone: 'valve' }), lamp(4.0, 28.0, { zone: 'furnace' }), lamp(16.0, 28.0, { zone: 'furnace' }), lamp(4.0, 11.0, { zone: 'furnace' }), lamp(16.0, 11.0, { zone: 'furnace' }),
  { tex: 'town_bench', x: 14.6, y: 47.2, solid: W(56, 8) },
  { tex: 'town_barrel', x: 3.8, y: 47.4, solid: W(24, 12) },
  { tex: 'town_coal', x: 4.6, y: 31.2, solid: W(60, 20) },
  { tex: 'town_crate', x: 16.2, y: 31.3, solid: W(28, 14) },
  { tex: 'town_coal', x: 15.0, y: 14.2, solid: W(60, 20) },
  { tex: 'town_sign', x: 5.6, y: 11.6, solid: W(20, 8) },
];
const NARROW = '######T......T######';
const BAY: readonly string[] = ['##TTTTT......TTTTT##', '##TFFFF......FFFFT##', '##TFFFF......FFFFT##', ...Array<string>(5).fill('##T..............T##'), '##TTTTT......TTTTT##'];
const lane = (k: number): string[] => Array<string>(k).fill(NARROW);
export const WAY_FOUNDRY: AreaDef = {
  id: 'wayFoundry', rows: [...lane(7), ...BAY, ...lane(8), ...BAY, ...lane(7), ...BAY, ...lane(5)], ground: 'ground_way_foundry', npcs: [], props: FOUNDRY_PROPS,
  lights: [...lights(FOUNDRY_PROPS), { x: 10, y: 0.3, r: 150, color: 0xcfe6ff }],
  vents: [{ x: 7.4, y: 36.6, zone: 'furnace', every: 2600 }, { x: 12.6, y: 20.2, zone: 'furnace', every: 2900 }, { x: 7.4, y: 4.0, zone: 'furnace', every: 2300 }],
  examines: [
    { id: 'way_sign', at: { x: 5.1, y: 10.9, w: 1, h: 0.7 }, lines: [[n('＊ 『この先 溶鉱炉　やけどに 注意』'), n('＊ ……看板から つららが\n　 五本 さがっている。')]],
      later: { by: 'furnace', lines: [[n('＊ 『この先 溶鉱炉　やけどに 注意』\n　 こんどは ほんとうだ。 ぽかぽかする。')]] } },
  ],
  exits: [
    { id: 'foundry', at: { x: 7, y: -0.1, w: 6, h: 0.8 }, dir: 'up', to: 'foundry', entry: 'bottom' },
    { id: 'plaza', at: { x: 7, y: WAY_LEN - 0.6, w: 6, h: 0.7 }, dir: 'down', to: 'plaza', entry: 'north' },
  ],
  entries: { plaza: { x: 10, y: WAY_LEN - 1.5, dir: 'up', spread: 70 }, foundry: { x: 10, y: 1.6, dir: 'down', spread: 70 } },
  ambient: TOWN_AMBIENT, isTown: true, hush: 'furnace',
  drift: { axis: 'y', from: WAY_LEN - WAY_EDGE, to: WAY_EDGE, ambient: { off: 0x86a0d8, on: 0xe2c8b6, by: 'furnace' } },
  step: 0.8,
  before: { ground: 'ground_way_foundry_cold', until: 'ice2' },
  chill: { until: 'ice2' },
};
