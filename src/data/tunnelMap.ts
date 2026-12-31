import type { DialogLine } from '../types';
import type { AreaDef } from './areaTypes';

/**
 * 街の下をとおる「旧配管坑道」。主人公はここの小部屋に落ちてくる。
 *   小部屋 ─ 横の通路 ─┐L字の通路（カンテラの詰所）
 *                     └→ 上へ: 縦の通路 → 街の門の前
 * 記号は townMap.ts と同じ。S は階段。
 */
const n = (text: string): DialogLine => ({ who: 'narr', text });
const W = (w: number, h: number, dx = 0) => ({ w, h, dx });
/** 地下の灯り。壁のランプはどれも、灯り番のカンテラが直ると灯る */
const LAMP = 0xffb65e;
const lampAt = (x: number, y: number) => ({ tex: 'tunnel_lamp', x, y, zone: 'lantern' as const });
const glow = (p: { x: number; y: number }) => ({ x: p.x, y: p.y - 0.2, r: 112, color: LAMP, zone: 'lantern' as const });
/** 灯りが戻る前も、足元と調べものが見える明るさにしておく */
const AMBIENT = { off: 0x5d6190, on: 0xd9c2a6, by: 'lantern' } as const;

// ---------------------------------------------------------------- 小部屋と、横の通路
const CELLAR_LAMPS = [lampAt(11.3, 3.5), lampAt(17.5, 5.4), lampAt(22.5, 5.4), lampAt(27.5, 5.4), lampAt(32.5, 5.4), lampAt(37.5, 5.4)];
/** 落ちてきた穴の真下 */
export const HOLE = { x: 8.4, y: 7.4 };
export const START = { x: 9.9, y: 7.7 };

export const CELLAR: AreaDef = {
  id: 'cellar',
  rows: [
    '########################################', // 0
    'TTTTTTTTTTTTTTT#########################',
    'TFFFFFFFFFFFFFT#########################',
    'TFFFFFFFFFFFFFTTTTTTTTTTTTTTTTTTTTTTTTTT',
    'T.............FFFFFFFFFFFFFFFFFFFFFFFFFF', // 4
    'T.............FFFFFFFFFFFFFFFFFFFFFFFFFF',
    'T.......................................',
    'T.......................................',
    'T.......................................', // 8
    'T.............TTTTTTTTTTTTTTTTTTTTTTTTTT',
    'T.............T#########################',
    'TTTTTTTTTTTTTTT#########################',
    '########################################', // 12
  ],
  ground: 'tunnel_cellar',
  npcs: [],
  props: [
    ...CELLAR_LAMPS,
    { tex: 'town_scrap', x: HOLE.x - 0.7, y: HOLE.y, solid: W(56, 20) },
    { tex: 'town_gear_l', x: 3.4, y: 4.0, zone: 'lantern', spin: 3, depth: -40 },
    { tex: 'town_gear_m', x: 5.8, y: 3.9, zone: 'lantern', spin: -3, depth: -41 },
    { tex: 'town_tank', x: 12.8, y: 5.3, solid: W(56, 26) },
    { tex: 'town_barrel', x: 1.7, y: 5.0, solid: W(24, 12) },
    { tex: 'town_barrel', x: 2.5, y: 5.3, solid: W(24, 12) },
    { tex: 'town_crates', x: 2.2, y: 10.6, solid: W(58, 26) },
    { tex: 'town_crate', x: 12.9, y: 10.7, solid: W(28, 14) },
    { tex: 'town_sign', x: 15.3, y: 6.6, solid: W(20, 8) },
    { tex: 'town_barrel', x: 25.4, y: 6.6, solid: W(24, 12) },
    { tex: 'town_crate', x: 35.0, y: 6.7, solid: W(28, 14) },
  ],
  lights: [...CELLAR_LAMPS.map(glow), { x: HOLE.x, y: HOLE.y - 0.4, r: 104, color: 0xbfd4ff }],
  vents: [
    { x: 20.0, y: 7.8, zone: 'lantern', every: 2700 },
    { x: 30.2, y: 7.8, every: 4200 },
    { x: 10.6, y: 9.4, zone: 'lantern', every: 3300 },
  ],
  examines: [
    { id: 'scrap', at: { x: HOLE.x - 1.7, y: HOLE.y - 0.8, w: 2, h: 0.8 }, lines: [[n('＊ ガラクタの山だ。\n　 ここに落ちたおかげで 痛くなかった。')], [n('＊ ガラクタの山は\n　 きみの形に へこんでいる。')]] },
    { id: 'hole', at: { x: 7.0, y: 3, w: 2.8, h: 1 }, lines: [[n('＊ 天井に 大きな穴が あいている。\n　 きみが 通ってきた 穴だ。'), n('＊ ……のぼるのは むずかしそうだ。')]] },
    { id: 'cellar_gear', at: { x: 1.9, y: 3, w: 4.8, h: 1 }, lines: [[n('＊ 大きな歯車だ。 さびて 動かない。\n　 さいごに 回ったのは いつだろう。')]],
      later: { repaired: 1, lines: [[n('＊ 歯車が きしみながら 回っている。\n　 すこし うれしそうに 見える。')]] } },
    { id: 'cellar_tank', at: { x: 11.9, y: 4.5, w: 1.8, h: 0.9 }, lines: [[n('＊ 『予備の 蒸気』と 書いてある。\n　 中は からっぽだ。')]] },
    { id: 'cellar_barrel', at: { x: 1.2, y: 4.5, w: 1.7, h: 0.9 }, lines: [[n('＊ タルの中に タルが 入っている。')], [n('＊ その タルの中にも\n　 タルが 入っていた。')]] },
    { id: 'cellar_crates', at: { x: 1.2, y: 9.7, w: 2, h: 1 }, lines: [[n('＊ 『ランプの 替え芯　一年分』'), n('＊ ……『三十年 使用中』と\n　 書き足されている。')]] },
    { id: 'cellar_sign', at: { x: 14.8, y: 5.9, w: 1, h: 0.8 }, lines: [[n('＊ 『→ 灯り番の 詰所　→ 街』\n　 『走らないこと。 灯り番が 起きます』')], [n('＊ すみに 書き足しがある。\n　 『走っても 起きません』')]] },
    { id: 'tunnel_poster', at: { x: 29.2, y: 5, w: 1.6, h: 1 }, lines: [[n('＊ 色あせた 貼り紙だ。\n　 『機械を 見たら まず あいさつ』')]] },
    { id: 'tunnel_crate', at: { x: 34.5, y: 6, w: 1, h: 0.8 }, lines: [[n('＊ 箱の上に 眠気ざましの アメが\n　 置いてある。'), n('＊ ……ぜんぶ 包み紙だけだった。')]] },
  ],
  exits: [{ id: 'bend', at: { x: 39.4, y: 5, w: 0.7, h: 4 }, dir: 'right', to: 'bend', entry: 'left' }],
  entries: { right: { x: 38.5, y: 7.5, dir: 'left', spread: 34 } },
  ambient: AMBIENT,
};

// ---------------------------------------------------------------- L字の通路
/** 直ると、詰所から街のほうへ向かって順に灯る */
const BEND_LAMPS = [lampAt(17.6, 5.4), lampAt(9.4, 5.4), lampAt(5.4, 5.4), lampAt(1.6, 5.4)];
export const LANTERN_POS = { x: 16.6, y: 7.2 };

export const BEND: AreaDef = {
  id: 'bend',
  rows: [
    '##########T....T####', // 0
    '##########T....T####',
    '##########T....T####',
    'TTTTTTTTTTT....TTTTT',
    'FFFFFFFFFFF....FFFFT', // 4
    'FFFFFFFFFFF....FFFFT',
    '...................T',
    '...................T',
    '...................T', // 8
    'TTTTTTTTTTTTTTTTTTTT',
    '####################',
    '####################',
  ],
  ground: 'tunnel_bend',
  npcs: ['lantern'],
  props: [
    ...BEND_LAMPS,
    { tex: 'tunnel_stove', x: 18.3, y: 6.8, zone: 'lantern', solid: W(28, 14), spin: 5 },
    { tex: 'town_crate', x: 18.2, y: 8.7, solid: W(28, 14) },
    { tex: 'town_sign', x: 10.2, y: 6.6, solid: W(20, 8) },
    { tex: 'town_barrel', x: 3.4, y: 6.5, solid: W(24, 12) },
  ],
  lights: [...BEND_LAMPS.map(glow), { x: 18.3, y: 6.3, r: 80, color: 0xff7a3a, zone: 'lantern' }, { x: 13, y: 1.5, r: 100, color: LAMP, zone: 'lantern' }],
  vents: [{ x: 7.2, y: 7.8, zone: 'lantern', every: 2600 }, { x: 18.35, y: 5.5, zone: 'lantern', every: 1700 }],
  examines: [
    { id: 'stove', at: { x: 17.8, y: 6, w: 1.1, h: 0.8 }, lines: [[n('＊ 小さな ストーブに やかんが のっている。\n　 すっかり 冷めている。')]],
      later: { repaired: 1, lines: [[n('＊ やかんが しゅんしゅん 歌っている。\n　 坑道で いちばん あたたかい場所だ。')]] } },
    { id: 'cups', at: { x: 17.7, y: 8, w: 1, h: 0.8 }, lines: [[n('＊ からの コーヒーカップが 十七個。'), n('＊ ……効かなかったらしい。')]] },
    { id: 'bend_sign', at: { x: 9.7, y: 5.9, w: 1, h: 0.8 }, lines: [[n('＊ 『↑ 街　　← がらくた部屋』')]] },
    { id: 'bend_barrel', at: { x: 2.9, y: 5.9, w: 1, h: 0.7 }, lines: [[n('＊ ランプの油が 入った タルだ。\n　 『火気げんきん』と 書いてある。'), n('＊ ランプの油なのに。')]] },
  ],
  exits: [
    { id: 'cellar', at: { x: -0.1, y: 5, w: 0.7, h: 4 }, dir: 'left', to: 'cellar', entry: 'right' },
    { id: 'shaft', at: { x: 11, y: -0.1, w: 4, h: 0.8 }, dir: 'up', to: 'shaft', entry: 'bottom' },
  ],
  entries: {
    left: { x: 1.5, y: 7.5, dir: 'right', spread: 34 },
    top: { x: 13, y: 1.6, dir: 'down', spread: 40 },
  },
  ambient: AMBIENT,
};

// ---------------------------------------------------------------- 縦の通路
const SHAFT_LAMPS = [lampAt(5.6, 7.4), lampAt(14.4, 7.4)];

export const SHAFT: AreaDef = {
  id: 'shaft',
  rows: [
    '#######TSSSST#######', // 0
    '#######TSSSST#######',
    '#######TSSSST#######',
    '#######TSSSST#######',
    '#######T====T#######', // 4
    '###TTTTT====TTTTT###',
    '###TFFFF====FFFFT###',
    '###TFFFF====FFFFT###',
    '###T............T###', // 8
    '###T............T###',
    '###T............T###',
    '###TTTTT====TTTTT###',
    '#######T=%%=T#######', // 12
    '#######T=%%=T#######',
    '#######T=%%=T#######',
    '#######T=%%=T#######',
    '#######T=%%=T#######', // 16
    '#######T=%%=T#######',
    '#######T=%%=T#######',
    '#######T=%%=T#######', // 19
  ],
  ground: 'tunnel_shaft',
  npcs: [],
  props: [
    ...SHAFT_LAMPS,
    { tex: 'town_gear_l', x: 13.9, y: 7.95, zone: 'lantern', spin: 5, depth: -40 },
    { tex: 'town_gear_m', x: 6.4, y: 7.8, zone: 'lantern', spin: -5, depth: -41 },
    { tex: 'town_crates', x: 5.2, y: 10.6, solid: W(58, 26) },
    { tex: 'town_barrel', x: 15.3, y: 10.5, solid: W(24, 12) },
    { tex: 'town_sign', x: 12.6, y: 8.7, solid: W(20, 8) },
  ],
  lights: [
    ...SHAFT_LAMPS.map(glow),
    // 上の口から、街の雲海の白い光がさしこむ
    { x: 10, y: 0.2, r: 190, color: 0xd8e2ff }, { x: 10, y: 15.5, r: 120, color: LAMP, zone: 'lantern' }, { x: 10, y: 19, r: 110, color: LAMP, zone: 'lantern' },
  ],
  vents: [{ x: 9.2, y: 13.6, zone: 'lantern', every: 2300 }, { x: 10.8, y: 17.2, every: 3600 }],
  examines: [
    { id: 'shaft_gear', at: { x: 12.4, y: 7, w: 3, h: 1 }, lines: [[n('＊ 壁の歯車は 止まっている。\n　 歯の あいだに どんぐりが 一つ。')]],
      later: { repaired: 1, lines: [[n('＊ 歯車が ごとごと 回っている。\n　 どんぐりは もう どこにも ない。')]] } },
    { id: 'shaft_pipe', at: { x: 4.2, y: 7, w: 3, h: 1 }, lines: [[n('＊ 配管に 耳を あててみた。'), n('＊ ずっと 上のほうで なにか 大きなものが\n　 低く うなっている。')]] },
    { id: 'shaft_sign', at: { x: 12.1, y: 8, w: 1, h: 0.8 }, lines: [[n('＊ 『街まで あと 三十歩』'), n('＊ ……年寄りの 三十歩だと 思う。')]] },
    { id: 'shaft_crates', at: { x: 4.2, y: 9.7, w: 2, h: 1 }, lines: [[n('＊ 『街ゆき』の 荷物だ。\n　 ほこりが 三年ぶん つもっている。')]] },
  ],
  exits: [
    { id: 'town', at: { x: 8, y: -0.1, w: 4, h: 0.8 }, dir: 'up', to: 'town', entry: 'bottom' },
    { id: 'bend', at: { x: 8, y: 19.4, w: 4, h: 0.7 }, dir: 'down', to: 'bend', entry: 'top' },
  ],
  entries: {
    bottom: { x: 10, y: 18.5, dir: 'up', spread: 40 },
    top: { x: 10, y: 1.6, dir: 'down', spread: 40 },
  },
  ambient: { off: 0x5d6190, on: 0xdcc8b0, by: 'lantern' },
};

/** 灯り番を起こさずに先へ行こうとしたとき、いちどだけ */
export const SNORE_LINES: readonly DialogLine[] = [
  { who: 'lantern', text: '……ぐう…… ぐおう……', face: 0, speed: 60 },
  { who: 'hero', text: '（いま だれかの いびきが 聞こえた……？）', face: 1 },
];
export const INTRO_CARDS: readonly string[] = [
  '蒸気の むこうで\nだれかに 呼ばれた気がした。',
  '気がつくと きみは\n白い霧の中を 落ちていた。',
  '手には 使いなれた 工具と\nひとつの あたたかい モジュール。',
];
export const INTRO_LINES: readonly DialogLine[] = [
  { who: 'hero', text: '（……いたた。 ここは……？）', face: 0 },
  { who: 'hero', text: '（配管だらけの 部屋だ。 うす暗い……。\n　 ずいぶん 上から 落ちてきたみたいだ）', face: 1 },
];
