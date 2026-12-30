import type { DialogLine, NpcId } from '../types';

/**
 * 街の地形。1文字=1タイル(32px)。
 *  # 街の外の屋根や闇(通れない)  T 壁の天端  F 壁の正面(通れない)
 *  . 石畳  : 広場の敷石  = 鉄板  % 鉄格子  ~ 水路(通れない)  H 鉄の橋
 *  g 砂利道  G 草地  + 線路  s 蒸気の雲海(通れない)
 */
export const TOWN_ROWS: readonly string[] = [
  '########################################', // 0
  '############TTTTTTTTTTTTTTTT############',
  '############TFFFFFFFFFFFFFFT############',
  '############TFFFFFFFFFFFFFFT############',
  '############T==============T############', // 4
  '############T==============T############',
  '############T==============T############',
  '############T==============T############',
  '############T======%%======T############', // 8
  'TTTTTTTTTTTTTTTTTT=%%=TTTTTTTTTTTTTTTTTT',
  'TFFFFFFFFFFFFFFFFF=%%=FFFFFFFFFFFFFFFFFT',
  'TFFFFFFFFFFFFFFFFF=%%=FFFFFFFFFFFFFFFFFT',
  'T.................=%%=.................T', // 12
  'T.................=%%=.................T',
  'T.................=%%=.................T',
  'T......................................T',
  'T......................................T', // 16
  'T......................................T',
  'T~~~~HH~~~~~~~~~~~HHHH~~~~~~~~~~~HH~~~~T',
  'T~~~~HH~~~~~~~~~~~HHHH~~~~~~~~~~~HH~~~~T',
  'T.............::::::::::::.............T', // 20
  'T............::::::::::::::............T',
  'T............::::::::::::::............T',
  'T............::::::::::::::............T',
  'T............::::::::::::::............T', // 24
  'T.............::::::::::::.............T',
  'T+++++++++......::::::::...............T',
  'T+++++++++........::::.................T',
  'TTTTTTTTTTTTTTTTTT::::TTTTTTTTTTTTTTTTTT', // 28
  'FFFFFFFFFFFFFFFFFF::::FFFFFFFFFFFFFFFFFF',
  'FFFFFFFFFFFFFFFFFF::::FFFFFFFFFFFFFFFFFF',
  'GGGGGGGGGGGGGGGGgggggggGGGGGGGGGGGGGGGGG', // 31
  'ssGGGGGGGGGGGGGGgggggggGGGGGGGGGGGGGGGss',
  'sssssGGGGGGGGGGGggggggGGGGGGGGGGGGGsssss',
  'ssssssssGGGGGGGGGggggGGGGGGGGGGGssssssss', // 34
  'sssssssssssGGGGGGggggGGGGGGGGsssssssssss',
  'ssssssssssssssssssssssssssssssssssssssss',
];
export const TOWN_W = 40;
export const TOWN_H = TOWN_ROWS.length;
export const SOLID_TILES = '#TF~s';

export interface PropDef {
  tex: string;
  /** 足元中央のタイル座標（小数可） */
  x: number;
  y: number;
  /** この相手が直ると、灯る・動き出す */
  zone?: NpcId;
  /** 当たり判定(px)。足元中央から上へ h。省略=なし */
  solid?: { w: number; h: number; dx?: number };
  /** 動き出したときのコマ送り */
  spin?: number;
  flip?: boolean;
  /** 床に貼り付く（重なり順の対象外） */
  flat?: boolean;
  /** 重なり順の補正px */
  depth?: number;
}

export interface LightDef { x: number; y: number; r: number; color: number; zone: NpcId; }
export interface VentDef { x: number; y: number; zone: NpcId; every: number; big?: boolean }
/** 調べもの。at はタイル座標の矩形 */
export interface ExamineDef {
  id: string;
  at: { x: number; y: number; w: number; h: number };
  lines: readonly (readonly DialogLine[])[];
  /** この人数以上直っていると代わりに出る */
  later?: { repaired: number; lines: readonly (readonly DialogLine[])[] };
}

const W = (w: number, h: number, dx = 0) => ({ w, h, dx });

export const PROPS: readonly PropDef[] = [
  // ---- 門の外 ----
  { tex: 'town_lamp', x: 16.4, y: 31.35, zone: 'boiler', solid: W(12, 8) },
  { tex: 'town_lamp', x: 23.6, y: 31.35, zone: 'boiler', solid: W(12, 8) },
  { tex: 'town_board', x: 25.6, y: 32.0, solid: W(52, 12) },
  { tex: 'town_tree', x: 12.2, y: 32.3, solid: W(18, 10) },
  { tex: 'town_tree', x: 8.6, y: 33.0, solid: W(18, 10), flip: true },
  { tex: 'town_tree', x: 29.4, y: 32.6, solid: W(18, 10) },
  { tex: 'town_tree', x: 4.4, y: 32.2, solid: W(18, 10) },
  { tex: 'town_tree', x: 35.0, y: 32.2, solid: W(18, 10), flip: true },
  { tex: 'town_scrap', x: 14.0, y: 34.6, solid: W(56, 20) },
  { tex: 'town_fence', x: 14.6, y: 31.9, solid: W(32, 8) },
  { tex: 'town_fence', x: 13.6, y: 31.9, solid: W(32, 8) },
  { tex: 'town_barrel', x: 27.6, y: 31.7, solid: W(24, 12) },
  { tex: 'town_barrel', x: 28.4, y: 31.9, solid: W(24, 12) },
  { tex: 'town_crate', x: 26.4, y: 34.6, solid: W(28, 14) },

  // ---- 南西: 機関車と家 ----
  { tex: 'town_house_a', x: 3.6, y: 23.0, zone: 'valve', solid: W(120, 60) },
  { tex: 'town_house_b', x: 8.6, y: 23.0, zone: 'valve', solid: W(120, 60) },
  { tex: 'town_loco', x: 4.6, y: 27.6, solid: W(168, 26) },
  { tex: 'town_barrel', x: 11.3, y: 22.6, solid: W(24, 12) },
  { tex: 'town_crates', x: 11.0, y: 27.7, solid: W(58, 26) },
  { tex: 'town_lamp', x: 12.3, y: 24.2, zone: 'valve', solid: W(12, 8) },
  { tex: 'town_bench', x: 9.0, y: 24.4, solid: W(56, 8) },
  { tex: 'town_barrel', x: 1.7, y: 23.4, solid: W(24, 12) },

  // ---- 中央: バルブ広場 ----
  { tex: 'town_monument', x: 20.0, y: 23.6, zone: 'valve', solid: W(108, 40), spin: 6 },
  { tex: 'town_lamp', x: 14.2, y: 21.0, zone: 'valve', solid: W(12, 8) },
  { tex: 'town_lamp', x: 25.8, y: 21.0, zone: 'valve', solid: W(12, 8) },
  { tex: 'town_lamp', x: 15.6, y: 27.0, zone: 'valve', solid: W(12, 8) },
  { tex: 'town_lamp', x: 24.4, y: 27.0, zone: 'valve', solid: W(12, 8) },
  { tex: 'town_bench', x: 13.2, y: 25.2, solid: W(56, 8) },
  { tex: 'town_sign', x: 22.9, y: 27.0, solid: W(20, 8) },

  // ---- 東: 配電盤 ----
  { tex: 'town_switch', x: 33.4, y: 23.0, zone: 'spark', solid: W(150, 58), spin: 5 },
  { tex: 'town_house_c', x: 28.4, y: 23.0, zone: 'spark', solid: W(120, 60) },
  { tex: 'town_lamp', x: 30.8, y: 24.6, zone: 'spark', solid: W(12, 8) },
  { tex: 'town_lamp', x: 36.6, y: 24.6, zone: 'spark', solid: W(12, 8) },
  { tex: 'town_tank', x: 37.5, y: 22.6, solid: W(56, 26) },
  { tex: 'town_crates', x: 35.6, y: 27.6, solid: W(58, 26) },
  { tex: 'town_crate', x: 37.4, y: 27.7, solid: W(28, 14) },
  { tex: 'town_barrel', x: 27.0, y: 27.6, solid: W(24, 12) },
  { tex: 'town_barrel', x: 27.8, y: 27.8, solid: W(24, 12) },
  { tex: 'town_cat', x: 38.0, y: 25.4, zone: 'spark', solid: W(24, 8), spin: 2 },

  // ---- 北西: 時計塔 ----
  { tex: 'town_clock', x: 9.0, y: 14.6, zone: 'clock', solid: W(148, 60), spin: 1 },
  { tex: 'town_lamp', x: 5.9, y: 15.2, zone: 'clock', solid: W(12, 8) },
  { tex: 'town_lamp', x: 12.1, y: 15.2, zone: 'clock', solid: W(12, 8) },
  { tex: 'town_gear_l', x: 14.4, y: 11.85, zone: 'clock', spin: 6, depth: -40 },
  { tex: 'town_gear_m', x: 16.35, y: 11.0, zone: 'clock', spin: -6, depth: -41 },
  { tex: 'town_tree', x: 2.0, y: 13.9, solid: W(18, 10) },
  { tex: 'town_tree', x: 4.8, y: 13.7, solid: W(18, 10), flip: true },
  { tex: 'town_bench', x: 3.4, y: 14.3, solid: W(56, 8) },
  { tex: 'town_crate', x: 1.7, y: 17.7, solid: W(28, 14) },
  { tex: 'town_barrel', x: 2.6, y: 17.6, solid: W(24, 12) },

  // ---- 北東: 溶鉱炉 ----
  { tex: 'town_furnace', x: 33.0, y: 14.6, zone: 'furnace', solid: W(212, 62), spin: 5 },
  { tex: 'town_lamp', x: 28.6, y: 15.4, zone: 'furnace', solid: W(12, 8) },
  { tex: 'town_lamp', x: 37.8, y: 15.4, zone: 'furnace', solid: W(12, 8) },
  { tex: 'town_coal', x: 37.4, y: 17.6, solid: W(60, 20) },
  { tex: 'town_gear_l', x: 26.6, y: 11.85, zone: 'furnace', spin: -6, depth: -40 },
  { tex: 'town_gear_m', x: 24.6, y: 11.0, zone: 'furnace', spin: 6, depth: -41 },
  { tex: 'town_barrel', x: 29.0, y: 17.6, solid: W(24, 12) },

  // ---- 北の通り ----
  { tex: 'town_lamp', x: 17.2, y: 13.0, zone: 'spark', solid: W(12, 8) },
  { tex: 'town_lamp', x: 22.8, y: 13.0, zone: 'spark', solid: W(12, 8) },
  { tex: 'town_sign', x: 16.0, y: 17.4, solid: W(20, 8) },

  // ---- 大ボイラー広場 ----
  { tex: 'town_pillar', x: 14.2, y: 5.2, solid: W(36, 20) },
  { tex: 'town_pillar', x: 25.8, y: 5.2, solid: W(36, 20) },
  { tex: 'town_pillar', x: 14.2, y: 8.2, solid: W(36, 20) },
  { tex: 'town_pillar', x: 25.8, y: 8.2, solid: W(36, 20) },
];

const LAMP = 0xffc56e;
const WINDOW = 0xff9a4a;
export const LIGHTS: readonly LightDef[] = [
  ...PROPS.filter((p) => p.tex === 'town_lamp').map((p) => ({ x: p.x, y: p.y - 1.9, r: 118, color: LAMP, zone: p.zone! })),
  { x: 3.6, y: 21.6, r: 84, color: WINDOW, zone: 'valve' },
  { x: 8.6, y: 21.6, r: 84, color: WINDOW, zone: 'valve' },
  { x: 28.4, y: 21.6, r: 84, color: WINDOW, zone: 'spark' },
  { x: 33.4, y: 21.6, r: 120, color: 0x9fe0ff, zone: 'spark' },
  { x: 20, y: 21.8, r: 130, color: 0xffb870, zone: 'valve' },
  { x: 9, y: 10.3, r: 130, color: 0xffe2a0, zone: 'clock' },
  { x: 33, y: 13.6, r: 190, color: 0xff6a30, zone: 'furnace' },
  { x: 33, y: 16.0, r: 150, color: 0xff7a3a, zone: 'furnace' },
];
export const VENTS: readonly VentDef[] = [
  { x: 19.5, y: 16.6, zone: 'boiler', every: 2600 },
  { x: 24.6, y: 24.6, zone: 'valve', every: 1900 },
  { x: 15.6, y: 22.8, zone: 'valve', every: 2300 },
  { x: 12.8, y: 26.6, zone: 'valve', every: 3100 },
  { x: 30.0, y: 26.4, zone: 'spark', every: 2700 },
  { x: 13.4, y: 16.4, zone: 'clock', every: 2500 },
  { x: 26.6, y: 16.2, zone: 'furnace', every: 2100 },
  // 煙突（建物の絵の煙突の口に合わせてある）
  { x: 30.8, y: 8.8, zone: 'furnace', every: 700, big: true },
  { x: 35.3, y: 9.3, zone: 'furnace', every: 1100, big: true },
  { x: 4.7, y: 18.3, zone: 'valve', every: 1500, big: true },
  { x: 7.35, y: 18.6, zone: 'valve', every: 1900, big: true },
  { x: 28.3, y: 18.3, zone: 'spark', every: 1700, big: true },
  { x: 5.95, y: 24.4, zone: 'valve', every: 1300, big: true },
];

export const START = { x: 16.1, y: 34.4 };
/** 立ち位置(足元)と、話しかける相手の足元 */
export const NPC_POS: Record<NpcId | 'boss', { x: number; y: number }> = {
  boiler: { x: 17.6, y: 31.9 },
  valve: { x: 22.9, y: 24.2 },
  spark: { x: 33.4, y: 24.4 },
  clock: { x: 9.0, y: 15.5 },
  furnace: { x: 33.0, y: 15.9 },
  boss: { x: 20.0, y: 6.5 },
};
export const GATE = { x: 18, y: 28, w: 4, h: 3 };
export const BOSS_GATE = { x: 18, y: 9, w: 4, h: 3 };

const n = (text: string): DialogLine => ({ who: 'narr', text });
export const EXAMINES: readonly ExamineDef[] = [
  { id: 'board', at: { x: 24.7, y: 31, w: 1.8, h: 1 }, lines: [[n('＊ 『汽笛の街 ボイラータウン へ ようこそ』'), n('＊ 『ただいま 全員 故障中』\n　 ……と ペンキで 書き足されている。')]],
    later: { repaired: 5, lines: [[n('＊ 『ただいま 全員 稼働中！』\n　 ……ペンキは まだ 乾いていない。')]] } },
  { id: 'scrap', at: { x: 13, y: 33.8, w: 2, h: 0.8 }, lines: [[n('＊ ガラクタの山だ。\n　 ここに落ちたおかげで 痛くなかった。')], [n('＊ ガラクタの山は\n　 きみの形に へこんでいる。')]] },
  { id: 'barrel_out', at: { x: 27.1, y: 31, w: 1.8, h: 0.9 }, lines: [[n('＊ タルだ。\n　 『中身: 予備のタル』と 書いてある。')]] },
  { id: 'crate_out', at: { x: 25.9, y: 34, w: 1, h: 0.6 }, lines: [[n('＊ 箱には 歯ブラシが\n　 ぎっしり つまっている。'), n('＊ 歯車用だ。')]] },
  { id: 'loco', at: { x: 2, y: 26.6, w: 5.4, h: 1 }, lines: [[n('＊ 小さな 蒸気機関車だ。\n　 「すこし 休憩」の顔で 止まっている。')], [n('＊ 運転席に 切符が 一枚。\n　 『行き先: どこか』')]],
    later: { repaired: 2, lines: [[n('＊ 煙突から 湯気が 出ている。\n　 発車時刻は まだ 決めていないらしい。')]] } },
  { id: 'house_a', at: { x: 1.8, y: 22, w: 3.6, h: 1 }, lines: [[n('＊ ドアに 札が かかっている。\n　 『外出中。 三年前から』')]], later: { repaired: 2, lines: [[n('＊ 中から ヤカンの 笑い声がする。')]] } },
  { id: 'house_b', at: { x: 6.8, y: 22, w: 3.6, h: 1 }, lines: [[n('＊ 窓に 小さな ぬいぐるみが いる。\n　 ずっと 外を見て 待っていたようだ。')]], later: { repaired: 2, lines: [[n('＊ 窓の灯りが ともっている。\n　 ぬいぐるみは 満足そうだ。')]] } },
  { id: 'bench_w', at: { x: 8.1, y: 24, w: 1.8, h: 0.5 }, lines: [[n('＊ ベンチに 新聞が 置いてある。\n　 『大ボイラー 本日も 絶好調』'), n('＊ ……日付は だいぶ 前だ。')]] },
  { id: 'crates_w', at: { x: 10, y: 26.8, w: 2, h: 1 }, lines: [[n('＊ 木箱が 積んである。\n　 いちばん下のを 抜きたくなる。'), n('＊ がまんした。 技師の かがみだ。')]] },
  { id: 'bench_c', at: { x: 12.3, y: 24.7, w: 1.8, h: 0.6 }, lines: [[n('＊ 広場の ベンチだ。\n　 だれかの ネジが 一本 落ちている。'), n('＊ 持ち主が 困っていないといいけど。')]] },
  { id: 'sign_c', at: { x: 22.4, y: 26.4, w: 1, h: 0.7 }, lines: [[n('＊ 『↑ 北通り　← 機関車\n　 　→ 配電盤　↓ 門』')]] },
  { id: 'monument', at: { x: 18.3, y: 22.4, w: 3.4, h: 1.3 }, lines: [[n('＊ 街じゅうの 蒸気が 集まる 配管塔だ。\n　 さわると ひんやり している。')]], later: { repaired: 2, lines: [[n('＊ 配管塔は ぽかぽか している。\n　 耳をつけると 街の 心臓の音がする。')]] } },
  { id: 'house_c', at: { x: 26.6, y: 22, w: 3.6, h: 1 }, lines: [[n('＊ 『せともの店　われもの注意』\n　 ……もう 半分 われている。')]] },
  { id: 'tank', at: { x: 36.6, y: 21.8, w: 1.8, h: 0.9 }, lines: [[n('＊ 給水タンクだ。\n　 『飲用不可（ロボは可）』')]] },
  { id: 'cat', at: { x: 37.5, y: 24.9, w: 1, h: 0.6 }, lines: [[n('＊ ねじまきネコだ。 止まっている。\n　 止まっていても かわいい。')]], later: { repaired: 3, lines: [[n('＊ ニャ……ギ。'), n('＊ ねじまきネコは\n　 きみの くつを 点検した。')]] } },
  { id: 'crates_e', at: { x: 34.6, y: 26.8, w: 3.3, h: 1 }, lines: [[n('＊ 『ヒューズ　百年分』\n　 ……もう 残り 三年分しか ない。')]] },
  { id: 'gear_w', at: { x: 13, y: 11, w: 4, h: 1 }, lines: [[n('＊ 壁の歯車は 止まっている。\n　 歯の間で クモが 暮らしはじめた。')]], later: { repaired: 4, lines: [[n('＊ 歯車が まわっている。\n　 クモは となりに 引っ越したようだ。')]] } },
  { id: 'gear_e', at: { x: 25, y: 11, w: 3.4, h: 1 }, lines: [[n('＊ 大きな歯車だ。\n　 『まわっている間は さわるな』'), n('＊ 止まっている間のことは\n　 書いていない。')]] },
  { id: 'bench_n', at: { x: 2.5, y: 13.9, w: 1.8, h: 0.5 }, lines: [[n('＊ 時計塔が よく見える ベンチだ。\n　 待ち合わせに ちょうどいい。')]] },
  { id: 'sign_n', at: { x: 15.5, y: 16.8, w: 1, h: 0.7 }, lines: [[n('＊ 『← 時計塔　→ 溶鉱炉』\n　 『↑ 大ボイラー（勝手に 入らないこと）』')]] },
  { id: 'coal', at: { x: 36.5, y: 17, w: 1.9, h: 0.7 }, lines: [[n('＊ 石炭の山だ。\n　 かじった あとが ある。')]] },
  { id: 'canal', at: { x: 8, y: 17.8, w: 9, h: 0.5 }, lines: [[n('＊ 水路の水は よどんでいる。\n　 きみの顔が 茶色く うつった。')]], later: { repaired: 2, lines: [[n('＊ 水が 流れだした。\n　 湯気まで 立っている。 足湯だ。')]] } },
  { id: 'shutter', at: { x: 18, y: 11, w: 4, h: 1 }, lines: [[n('＊ 分厚い シャッターだ。\n　 奥から かすかに 熱い息が もれている。')], [n('＊ 『街の全員が 元気なときだけ 開きます』\n　 ……やさしい 鍵だ。')]] },
];

/** 眠っている大ボイラーを調べたとき */
export const BOSS_ASLEEP: readonly DialogLine[] = [
  n('＊ 街をあたためる 大ボイラーだ。\n　 いまは 目を とじている。'),
];
/** 目を覚ました大ボイラーの前で */
export const BOSS_AWAKE: readonly DialogLine[] = [
  n('＊ 大ボイラーが 赤く 脈打っている。\n　 近づくだけで 前髪が こげそうだ。'),
];
/** ボスを直した後の、みんなのひとこと */
export const CELEBRATE: Record<NpcId | 'boss', readonly DialogLine[]> = {
  boiler: [{ who: 'boiler', text: '門は いつでも 開けておくぞ。\n帰りたいときも 遊びに来るときもな。', face: 2 }],
  valve: [{ who: 'valve', text: '見て見て 蒸気が よろこんでる！\n配管が 歌ってるみたいでしょ？', face: 2 }],
  spark: [{ who: 'spark', text: '今夜は 街じゅうの灯りを\n全部つけてやる。 停電？ 知るか！', face: 2 }],
  clock: [{ who: 'clock', text: '三時八分から また 時間が 動きだした。\n……おまえさんの おかげじゃよ。', face: 2 }],
  furnace: [{ who: 'furnace', text: 'あいつめ すっきりした顔を しおって。\nガッハッハ！ 今日は 石炭が うまい！', face: 2 }],
  boss: [{ who: 'giant', text: '……すう…… すう……', face: 2, speed: 60 }, n('＊ 大ボイラーは おだやかに\n　 寝息を たてている。 あたたかい。')],
};
/** 大ボイラーが目を覚ます場面 */
export const BOSS_WAKE_LINES: readonly DialogLine[] = [
  { who: 'hero', text: '（いまの 揺れ…… 北の シャッターだ！）', face: 1 },
];
export const INTRO_CARDS: readonly string[] = [
  '蒸気の むこうで\nだれかに 呼ばれた気がした。',
  '気がつくと きみは\n白い霧の中を 落ちていた。',
  '手には 使いなれた 工具と\nひとつの あたたかい コア。',
];
export const INTRO_LINES: readonly DialogLine[] = [
  { who: 'hero', text: '（……いたた。 ここは……？）', face: 0 },
  { who: 'hero', text: '（街だ。 でも だれの声も しない。\n　 みんな 止まってる……？）', face: 1 },
];
