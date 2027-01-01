import type { DialogLine, NpcId } from '../types';
import type { AreaDef, EntryDef, ExamineDef, ExitDef, FenceDef, LightDef, PropDef, TilePos, VentDef } from './areaTypes';
import { MAZES } from './fields';

/**
 * 街の入口。北から、広場の北の岸 → 奥の水路 → 中の岸 → 手前の水路 → 南の岸(機関車) → 街の門 → 門の前。
 * 北の岸から、西=時計塔、東=配電街、北=溶鉱炉へ出る。1文字=1タイル(32px)。
 *  # 街の外の屋根や闇(通れない)  T 壁の天端  F 壁の正面(通れない)
 *  . 石畳  : 広場の敷石  = 鉄板  % 鉄格子  ~ 水路(通れない)  H 鉄の橋
 *  g 砂利道  G 草地  + 線路  s 蒸気の雲海(通れない)  S 階段（地下の通路だけ）  I 氷(通れない)
 */
export const TOWN_ROWS: readonly string[] = [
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
  'T.................::::.................F',
  'T.................::::.................F',
  'T+++++++++++++++++++++++++++++++++++++++', // 32
  'T+++++++++++++++++++++++++++++++++++++++',
  'T.................::::.................T',
  'T.................::::.................T',
  'TTTTTTTTTTTTTTTTTT::::TTTTTTTTTTTTTTTTTT', // 36
  'FFFFFFFFFFFFFFFFFF::::FFFFFFFFFFFFFFFFFF',
  'FFFFFFFFFFFFFFFFFF::::FFFFFFFFFFFFFFFFFF',
  'GGGGGGGGGGGGGGGGgggggggGGGGGGGGGGGGGGGGG',
  'ssGGGGGGGGGGGGGGgggggggGGGGGGGGGGGGGGGss', // 40
  'sssssGGGGGGGGGGGggggggGGGGGGGGGGGGGsssss',
  'ssssssssGGGGGGGGGggggGGGGGGGGGGGssssssss',
  'sssssssssssGGGGGGggggGGGGGGGGsssssssssss',
  'sssssssssssssssss=%%=sssssssssssssssssss', // 44
  'sssssssssssssssss=%%=sssssssssssssssssss',
  'sssssssssssssssss=%%=sssssssssssssssssss',
];

const W = (w: number, h: number, dx = 0) => ({ w, h, dx });
/** 門から南は、座標をまとめて下げる */
const G = 8;

const PROPS: readonly PropDef[] = [
  // ---- 門の外 ----
  { tex: 'town_lamp', x: 16.4, y: G + 31.35, zone: 'boiler', solid: W(12, 8) },
  { tex: 'town_lamp', x: 23.6, y: G + 31.35, zone: 'boiler', solid: W(12, 8) },
  { tex: 'town_board', x: 25.6, y: G + 32.0, solid: W(52, 12) },
  { tex: 'town_tree', x: 12.2, y: G + 32.3, solid: W(18, 10) },
  { tex: 'town_tree', x: 8.6, y: G + 33.0, solid: W(18, 10), flip: true },
  { tex: 'town_tree', x: 29.4, y: G + 32.6, solid: W(18, 10) },
  { tex: 'town_tree', x: 4.4, y: G + 32.2, solid: W(18, 10) },
  { tex: 'town_tree', x: 35.0, y: G + 32.2, solid: W(18, 10), flip: true },
  { tex: 'town_sign', x: 22.4, y: G + 35.2, solid: W(20, 8) },
  { tex: 'town_fence', x: 14.6, y: G + 31.9, solid: W(32, 8) },
  { tex: 'town_fence', x: 13.6, y: G + 31.9, solid: W(32, 8) },
  { tex: 'town_barrel', x: 27.6, y: G + 31.7, solid: W(24, 12) },
  { tex: 'town_barrel', x: 28.4, y: G + 31.9, solid: W(24, 12) },
  { tex: 'town_crate', x: 26.4, y: G + 34.6, solid: W(28, 14) },

  // ---- 南の岸: 機関車 ----
  { tex: 'town_loco', x: 9, y: 33.9, solid: W(168, 26) },
  { tex: 'town_sign', x: 13.3, y: 31.5, solid: W(20, 8) },
  { tex: 'town_lamp', x: 12.0, y: 30.2, zone: 'valve', solid: W(12, 8) },
  { tex: 'town_lamp', x: 37.4, y: 31.6, zone: 'valve', solid: W(12, 8) },
  { tex: 'town_lamp', x: 24.2, y: 31.6, zone: 'boiler', solid: W(12, 8) },
  { tex: 'town_bench', x: 7.0, y: 30.2, solid: W(56, 8) },
  { tex: 'town_sign', x: 28.4, y: 30.6, solid: W(20, 8) },
  { tex: 'town_barrel', x: 15.0, y: 30.0, solid: W(24, 12) },
  { tex: 'town_tree', x: 4.0, y: 30.6, solid: W(18, 10) },
  { tex: 'town_crates', x: 2.8, y: 35.5, solid: W(58, 26) },
  { tex: 'town_crate', x: 26.4, y: 35.4, solid: W(28, 14) },

  // ---- 中の岸 ----
  { tex: 'town_lamp', x: 16.6, y: 18.9, zone: 'valve', solid: W(12, 8) },
  { tex: 'town_bench', x: 9.0, y: 18.9, solid: W(56, 8) },
  { tex: 'town_tree', x: 4.0, y: 19.2, solid: W(18, 10), flip: true },
  { tex: 'town_barrel', x: 37.8, y: 19.2, solid: W(24, 12) },

  // ---- 北の岸: 広場 ----
  { tex: 'town_house_a', x: 4.6, y: 4.7, zone: 'valve', solid: W(120, 60) },
  { tex: 'town_house_b', x: 9.4, y: 4.7, zone: 'valve', solid: W(120, 60) },
  { tex: 'town_house_c', x: 31.0, y: 4.7, zone: 'valve', solid: W(120, 60) },
  { tex: 'town_tank', x: 35.6, y: 4.7, solid: W(56, 26) },
  { tex: 'town_monument', x: 14.6, y: 7.7, zone: 'valve', solid: W(108, 40), spin: 6 },
  { tex: 'town_lamp', x: 17.4, y: 4.6, zone: 'valve', solid: W(12, 8) },
  { tex: 'town_lamp', x: 22.6, y: 4.6, zone: 'valve', solid: W(12, 8) },
  { tex: 'town_lamp', x: 2.2, y: 8.5, zone: 'valve', solid: W(12, 8) },
  { tex: 'town_lamp', x: 37.9, y: 8.5, zone: 'valve', solid: W(12, 8) },
  { tex: 'town_sign', x: 22.9, y: 6.0, solid: W(20, 8) },
  { tex: 'town_cat', x: 25.0, y: 8.0, zone: 'valve', solid: W(24, 8), spin: 2 },
];

const LAMP = 0xffc56e;
const WINDOW = 0xff9a4a;
const LIGHTS: readonly LightDef[] = [
  ...PROPS.filter((p) => p.tex === 'town_lamp').map((p) => ({ x: p.x, y: p.y - 1.9, r: 118, color: LAMP, zone: p.zone! })),
  { x: 4.6, y: 3.3, r: 84, color: WINDOW, zone: 'valve' },
  { x: 9.4, y: 3.3, r: 84, color: WINDOW, zone: 'valve' },
  { x: 31, y: 3.3, r: 84, color: WINDOW, zone: 'valve' },
  { x: 14.6, y: 6, r: 130, color: 0xffb870, zone: 'valve' },
  // 水路の小島。暗いうちから、管の向きと色が見分けられるように
  ...[13.4, 24.4].flatMap((y) => [25.5, 33.5].map((x) => ({ x, y, r: 210, color: 0x7c93ac }))),
  // 機関車: 前照灯・運転室・釜の火が、3体を直すたびに1つずつ
  { x: 13.4, y: 32.6, r: 150, color: 0xfff0b0, zone: 'spark' },
  { x: 7.1, y: 32.4, r: 54, color: 0xbfe6ff, zone: 'clock' },
  { x: 7.1, y: 33.4, r: 84, color: 0xff6a30, zone: 'furnace' },
];
const VENTS: readonly VentDef[] = [
  { x: 19.5, y: 34.6, zone: 'boiler', every: 2600 },
  { x: 16.9, y: 7.4, zone: 'valve', every: 1900 },
  { x: 12.4, y: 7.0, zone: 'valve', every: 2300 },
  { x: 27.0, y: 5.4, zone: 'valve', every: 3100 },
  { x: 23.0, y: 18.6, zone: 'valve', every: 2700 },
  { x: 7.4, y: 18.0, zone: 'valve', every: 3300 },
  { x: 5.7, y: 0.4, zone: 'valve', every: 1500, big: true },
  { x: 30.9, y: 0.4, zone: 'valve', every: 1700, big: true },
  { x: 10.35, y: 30.7, zone: 'furnace', every: 1300, big: true },
];

/** 門の前と広場にいる相手の足元 */
export const TOWN_NPC_POS = { boiler: { x: 17.6, y: G + 31.9 }, valve: { x: 33.2, y: 7.4 } } as const satisfies Partial<Record<NpcId, TilePos>>;
export const GATE = { x: 18, y: 36, w: 4, h: 3 };
/** 全員直ったあと、機関車のそばに集まる3体。機関車に乗るのはここから */
export const GUESTS: readonly { id: NpcId; x: number; y: number }[] = [{ id: 'spark', x: 13.6, y: 34.9 }, { id: 'clock', x: 15.4, y: 35.0 }, { id: 'furnace', x: 4.6, y: 35.1 }];

const n = (text: string): DialogLine => ({ who: 'narr', text });
const EXAMINES: readonly ExamineDef[] = [
  { id: 'board', at: { x: 24.7, y: G + 31, w: 1.8, h: 1 }, lines: [[n('＊ 『汽笛の街 ボイラータウン へ ようこそ』'), n('＊ 『ただいま 全員 故障中』\n　 ……と ペンキで 書き足されている。')]],
    later: { repaired: 6, lines: [[n('＊ 『ただいま 全員 稼働中！』\n　 ……ペンキは まだ 乾いていない。')]] } },
  { id: 'sign_s', at: { x: 21.9, y: G + 34.6, w: 1, h: 0.7 }, lines: [[n('＊ 『↓ 旧配管坑道　灯り番 常駐』'), n('＊ すみに 小さく 落書きがある。\n　 『いびきに 注意』')]] },
  { id: 'barrel_out', at: { x: 27.1, y: G + 31, w: 1.8, h: 0.9 }, lines: [[n('＊ タルだ。\n　 『中身: 予備のタル』と 書いてある。')]] },
  { id: 'crate_out', at: { x: 25.9, y: G + 34, w: 1, h: 0.6 }, lines: [[n('＊ 箱には 歯ブラシが\n　 ぎっしり つまっている。'), n('＊ 歯車用だ。')]] },

  { id: 'loco', at: { x: 6.2, y: 33, w: 5.6, h: 0.9 }, lines: [[n('＊ 小さな 蒸気機関車だ。\n　 「すこし 休憩」の顔で 止まっている。')], [n('＊ 運転席に 切符が 一枚。\n　 『行き先: どこか』')]] },
  { id: 'loco_sign', at: { x: 12.8, y: 30.8, w: 1, h: 0.7 }, lines: [[n('＊ 『街の全員が 元気なときだけ 発車します』\n　 ……やさしい 決まりだ。'), n('＊ 『前照灯 よし　時刻 よし　釜の火 よし』\n　 ……三つとも、 印は まだ 無い。')]],
    later: { repaired: 6, lines: [[n('＊ 『前照灯 よし　時刻 よし　釜の火 よし』\n　 三つとも 新しい 印が ついている。')]] } },
  { id: 'rail_end', at: { x: 38.6, y: 32, w: 1.4, h: 2 }, lines: [[n('＊ 線路は トンネルの 奥へ 続いている。\n　 歩いて行くには 遠すぎる。')]] },
  { id: 'crates_w', at: { x: 1.8, y: 34.6, w: 2, h: 1 }, lines: [[n('＊ 木箱が 積んである。\n　 いちばん下のを 抜きたくなる。'), n('＊ がまんした。 技師の かがみだ。')]] },
  { id: 'bench_w', at: { x: 6.1, y: 29.8, w: 1.8, h: 0.5 }, lines: [[n('＊ ベンチに 新聞が 置いてある。\n　 『大ボイラー 本日も 絶好調』'), n('＊ ……日付は だいぶ 前だ。')]] },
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
];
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
/** はじめて街に出たとき */
export const TOWN_FIRST_LINES: readonly DialogLine[] = [
  { who: 'hero', text: '（街だ……！）', face: 2 },
  { who: 'hero', text: '（でも だれの声も しない。\n　 みんな 止まってる……？）', face: 1 },
];

const EXITS: readonly ExitDef[] = [
  { id: 'shaft', at: { x: 17, y: G + 38.4, w: 4, h: 0.7 }, dir: 'down', to: 'shaft', entry: 'top' },
  { id: 'tower', at: { x: -0.1, y: 4, w: 0.7, h: 4 }, dir: 'left', to: 'tower', entry: 'door' },
  { id: 'alley', at: { x: 39.4, y: 4, w: 0.7, h: 4 }, dir: 'right', to: 'alley', entry: 'left' },
  { id: 'foundry', at: { x: 18, y: -0.1, w: 4, h: 0.8 }, dir: 'up', to: 'foundry', entry: 'bottom' },
];
const ENTRIES: Readonly<Record<string, EntryDef>> = {
  bottom: { x: 19, y: G + 37.5, dir: 'up', spread: 40 },
  west: { x: 1.5, y: 6.7, dir: 'right', spread: 20 },
  east: { x: 38.5, y: 6.7, dir: 'left', spread: 20 },
  north: { x: 20, y: 1.6, dir: 'down', spread: 40 },
  loco: { x: 9, y: 34.6, dir: 'down', spread: 0 },
};
/** 2本の水路の北の岸に立つ鉄柵。切れ目は、抜けられる島の前だけ。橋のところは空ける */
const FENCES: readonly FenceDef[] = MAZES.flatMap(({ fenceY, far }) => [[1, 18], [22, far.x - 1], [far.x + 1, 39]].map(([a, b]) => ({ at: { x: a, y: fenceY - 0.15, w: b - a, h: 0.15 } })));

export const TOWN: AreaDef = {
  id: 'town', rows: TOWN_ROWS, ground: 'town_ground', npcs: ['boiler', 'valve'],
  props: PROPS, lights: LIGHTS, vents: VENTS, examines: EXAMINES, exits: EXITS, entries: ENTRIES,
  ambient: { off: 0x686c98, on: 0xf4e6d4 }, isTown: true,
  patches: [{ when: 'valve', at: { x: 18, y: 9, w: 4, h: 8 }, to: 'H' }, { when: 'valve', at: { x: 18, y: 20, w: 4, h: 8 }, to: 'H' }],
  fences: FENCES,
  steams: [{ at: { x: 0, y: 5, w: 1.2, h: 3 }, until: 'valve' }, { at: { x: 38.8, y: 5, w: 1.2, h: 3 }, until: 'valve' }, { at: { x: 18, y: 1.6, w: 4, h: 1 }, until: 'valve' }],
};
