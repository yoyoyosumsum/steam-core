import type { NpcDef, NpcId } from '../types';

/**
 * NPC と出題データ（たたき台）。
 * 問題を足す・直すときは rows / solution を書き換えて `npm test` を回せば、
 * 物理ルール上で本当に完成図になるかを自動検証できる。
 */
const boiler: NpcDef = {
  id: 'boiler',
  title: '門番オートマタ',
  name: 'ボイラー1号',
  maxRetries: 5,
  requiredCores: ['CORE_1'],
  questions: [
    {
      deck: ['CORE_1'],
      rows: ['.BRRB.', '.BRRB.'],
      solution: [['CORE_1', 3, 1], ['CORE_1', 1, 3]],
      hint: '……ミギノ モニター……\nオナジ カタチニ……',
    },
    {
      deck: ['CORE_1'],
      rows: ['..RR..', '..BB..', '.BRRB.', '.BRRB.', '..BB..', '..RR..'],
      solution: [['CORE_1', 0, 2], ['CORE_1', 3, 1], ['CORE_1', 1, 3], ['CORE_1', 2, 2]],
      unlockAfter: 'CORE_2',
      hint: '……ハミダシテモ……\nクズレナイ……',
    },
    {
      deck: ['CORE_1', 'CORE_2'],
      rows: ['.BBBB.', '.BRRB.', '.BRRB.', '.BRRB.'],
      solution: [['CORE_1', 3, 1], ['CORE_1', 1, 3], ['CORE_2', 1, 1], ['CORE_2', 2, 3]],
      hint: 'オチテクル トチュウデモ\nツモヲ キリカエ ラレル！',
    },
  ],
  dialogue: {
    broken: [
      { who: 'narr', text: '＊ 門の番をする 古い機械だ。\n　 目の灯りが 消えている。' },
      { who: 'boiler', text: '……ギ……ギギ……', face: 0, speed: 70 },
      { who: 'boiler', text: 'モン……アケ……ラレ……ナイ…………', face: 0, speed: 70 },
      { who: 'narr', text: '＊ 胸のコアが 冷えきっている。\n　 手持ちのモジュールで 直せそうだ。' },
    ],
    start: [
      { who: 'hero', text: '（よし。 コアの形を よく見て……）', face: 1 },
    ],
    failed: [
      { who: 'boiler', text: '……ザンネン……ダ……', face: 0, speed: 60 },
      { who: 'narr', text: '＊ コアは また 冷えてしまった。' },
    ],
    repaired: [
      { who: 'boiler', text: 'プシューーーーッ！！', face: 2, shake: true },
      { who: 'boiler', text: 'おお……！ 見える！ 見えるぞ！\nなんと小さな 技師どのだ！', face: 2 },
      { who: 'boiler', text: '門番として 百年。\n門のほうが 先に開かなくなるとは\n思わなんだ。', face: 1 },
      { who: 'boiler', text: 'さあ 門を開けよう。\n街のみんなも 見てやってくれんか。', face: 2 },
    ],
    after: [
      [
        { who: 'boiler', text: '街の者は みな 止まってしまった。\n奥の 大ボイラーが 暴れだしてからだ。', face: 1 },
        { who: 'boiler', text: 'まずは バルブ番の ヴァルヴを\n見てやってくれ。 すぐそこの広場だ。', face: 1 },
      ],
      [{ who: 'boiler', text: 'うむ。 異常なし。\n……言えるように なったなあ。', face: 2 }],
    ],
  },
};

const valve: NpcDef = {
  id: 'valve',
  title: '蒸気バルブ管理機',
  name: 'ヴァルヴ',
  maxRetries: 5,
  requiredCores: ['CORE_1', 'CORE_2'],
  rewardCore: 'CORE_3',
  questions: [
    {
      deck: ['CORE_1', 'CORE_2'],
      rows: ['..RR..', '..BB..', '.RB...', '.RB...', '.BBBB.', '.RRRB.'],
      solution: [['CORE_1', 0, 1], ['CORE_2', 2, 3], ['CORE_1', 1, 1], ['CORE_1', 2, 2]],
      hint: '……シュー…… ミギガワ……\nスカスカ…………',
    },
    {
      deck: ['CORE_1', 'CORE_2'],
      rows: ['..BB..', '..RR..', '.BBBB.', '.BRRB.', 'BB..BB', 'RR..RR'],
      solution: [['CORE_1', 0, 0], ['CORE_1', 0, 4], ['CORE_2', 1, 1], ['CORE_2', 2, 3], ['CORE_1', 0, 2]],
      hint: '……マンナカ……\nアケテ オイテ……',
    },
    {
      deck: ['CORE_1', 'CORE_2'],
      rows: ['..BB..', '..RR..', '.BBBB.', '.BRRB.', '.BRRB.', '.BBBB.'],
      solution: [['CORE_2', 0, 1], ['CORE_2', 3, 3], ['CORE_2', 1, 1], ['CORE_2', 2, 3], ['CORE_1', 0, 2]],
      hint: '……アカイノヲ……\nマンナカニ アツメテ……',
    },
  ],
  dialogue: {
    broken: [
      { who: 'narr', text: '＊ ハンドルだらけの機械が\n　 配管に もたれて 止まっている。' },
      { who: 'valve', text: '……シュー…… シュー…………', face: 0, speed: 70 },
      { who: 'valve', text: 'マワ……ラ……ナイ…………', face: 0, speed: 70 },
    ],
    start: [{ who: 'hero', text: '（コアが 二種類いるみたいだ。\n　 切り替えながら 組んでみよう）', face: 1 }],
    failed: [{ who: 'valve', text: '……ザンネン……\nシュー…………', face: 0, speed: 60 }],
    repaired: [
      { who: 'valve', text: 'シュポーーーッ！\nまわる まわる！ まわるわあ！', face: 2, shake: true },
      { who: 'valve', text: 'アタシが止まると 街じゅうの\n蒸気が 迷子になっちゃうのよ。', face: 1 },
      { who: 'valve', text: 'お礼に これ あげる。\n配管の奥に つまってた コアよ。', face: 2 },
    ],
    after: [
      [
        { who: 'valve', text: '東の配電盤に スパークって子が\nいるんだけど 最近 静かなのよねえ。', face: 1 },
        { who: 'valve', text: 'いつもは うるさいくらい\nバチバチ しゃべるのに。', face: 1 },
      ],
      [{ who: 'valve', text: '右に三回 左に一回。\nこれが 気持ちいいのよ。', face: 2 }],
    ],
  },
};

const spark: NpcDef = {
  id: 'spark',
  title: '配電盤技師',
  name: 'スパーク',
  maxRetries: 4,
  requiredCores: ['CORE_1', 'CORE_2', 'CORE_3'],
  rewardCore: 'CORE_4',
  questions: [
    {
      deck: ['CORE_1', 'CORE_2', 'CORE_3'],
      rows: ['.BRRB.', '.RBBR.', '.RBBR.', '.BRRB.'],
      solution: [['CORE_3', 1, 1], ['CORE_3', 0, 3], ['CORE_3', 0, 1], ['CORE_3', 1, 3]],
      hint: 'ビ……ビビ…… ワッカ……\nワッカノ カタチ……',
    },
    {
      deck: ['CORE_1', 'CORE_2', 'CORE_3'],
      rows: ['.BBBB.', '.BRRB.', '.BRRB.', '.RBBR.', '..BB..', '..RR..'],
      solution: [['CORE_1', 0, 2], ['CORE_3', 0, 1], ['CORE_3', 1, 3], ['CORE_2', 1, 1], ['CORE_2', 2, 3]],
      hint: 'ビビ…… アシモトハ……\nホソク…………',
    },
    {
      deck: ['CORE_1', 'CORE_2', 'CORE_3'],
      rows: ['..BB..', '..RR..', '.BRRB.', '.RBBR.', 'BBRRBB', 'BRBBRB'],
      solution: [['CORE_2', 1, 0], ['CORE_1', 2, 2], ['CORE_2', 2, 4], ['CORE_3', 0, 1], ['CORE_3', 1, 3], ['CORE_1', 0, 2]],
      hint: 'ビ…… ゼンブ……\nゼンブ ツカエ……',
    },
  ],
  dialogue: {
    broken: [
      { who: 'narr', text: '＊ 配電盤と つながったままの機械だ。\n　 ときどき 小さな火花が 散る。' },
      { who: 'spark', text: '……ビ…… ビビ…………', face: 0, speed: 70 },
      { who: 'spark', text: 'デンキ…… ナナメニ……\nハシッテ…………', face: 0, speed: 70 },
    ],
    start: [{ who: 'hero', text: '（ななめの熱…… さっきの コア3だ！）', face: 2 }],
    failed: [{ who: 'spark', text: 'ビ…… ザンネン…… ダ……', face: 0, speed: 60 }],
    repaired: [
      { who: 'spark', text: 'バチバチバチィッ！！\nっしゃあ 復活ゥ！！', face: 2, shake: true },
      { who: 'spark', text: 'お前が 直したのか？ マジで？\nその ちっこい手で？', face: 1 },
      { who: 'spark', text: 'いいモン 見せてもらった礼だ。\n高熱コア 持ってけ！ 火傷すんなよ！', face: 2 },
    ],
    after: [
      [
        { who: 'spark', text: '時計塔の じいさんと 溶鉱炉の オヤジ。\n残りは あの二台だ。', face: 1 },
        { who: 'spark', text: 'どっちからでも いいぜ。\n今の お前なら いける。', face: 2 },
      ],
      [{ who: 'spark', text: '街灯 ついたろ？ オレの仕事！\n……お前の おかげでもある。', face: 2 }],
    ],
  },
};

const clock: NpcDef = {
  id: 'clock',
  title: '時計塔の歯車番',
  name: 'クロック',
  maxRetries: 3,
  requiredCores: ['CORE_1', 'CORE_3', 'CORE_4'],
  questions: [
    {
      deck: ['CORE_1', 'CORE_3', 'CORE_4'],
      rows: ['.RBBR.', '.BRRB.', '.BRRB.', '.RRRR.'],
      solution: [['CORE_4', 3, 1], ['CORE_4', 0, 3], ['CORE_3', 1, 1], ['CORE_3', 0, 3]],
      hint: '……チク…………\n…………タク……',
    },
    {
      deck: ['CORE_1', 'CORE_3', 'CORE_4'],
      rows: ['..BR..', '..RB..', '.RRRR.', '.BRRB.', '..RR..', '..BB..', '..BB..', '..RR..'],
      solution: [['CORE_1', 0, 2], ['CORE_1', 2, 2], ['CORE_4', 2, 1], ['CORE_4', 1, 3], ['CORE_3', 0, 2]],
      hint: '……トウノ ヨウニ……\nタカク…………',
    },
    {
      deck: ['CORE_1', 'CORE_3', 'CORE_4'],
      rows: ['..RR..', '..BB..', 'BRBRRB', 'BRRBRB', '.BRRB.', '.RRRR.'],
      solution: [['CORE_4', 3, 1], ['CORE_4', 0, 3], ['CORE_1', 3, 0], ['CORE_3', 0, 2], ['CORE_1', 1, 4], ['CORE_1', 2, 2]],
      hint: '……ハグルマハ……\nハミダシテ カミアウ……',
    },
  ],
  dialogue: {
    broken: [
      { who: 'narr', text: '＊ 時計塔の歯車番だ。\n　 針は 三時七分で 止まっている。' },
      { who: 'clock', text: '…………チ………………ク…………', face: 0, speed: 110 },
    ],
    start: [{ who: 'hero', text: '（すごく ゆっくりだけど……\n　 まだ 動こうとしてる）', face: 1 }],
    failed: [{ who: 'clock', text: '…………ザン…………ネン…………', face: 0, speed: 90 }],
    repaired: [
      { who: 'clock', text: 'ゴーーーン…… ゴーーーン……', face: 2, speed: 60, shake: true },
      { who: 'clock', text: 'ふむ。 三時七分から\nずいぶん 長い 三時八分だったのう。', face: 1 },
      { who: 'clock', text: '止まっとる間に 昔の夢を 見とったよ。\n大ボイラーが まだ やさしかった頃の。', face: 1 },
    ],
    after: [
      [
        { who: 'clock', text: '大ボイラーはな 街を あたためるために\n作られた。 暴れるためでは ない。', face: 1 },
        { who: 'clock', text: '倒すんじゃない。 直してやっておくれ。', face: 2 },
      ],
      [{ who: 'clock', text: 'いま 何時かって？\n……いい時間じゃよ。', face: 2 }],
    ],
  },
};

const furnace: NpcDef = {
  id: 'furnace',
  title: '溶鉱炉の火夫',
  name: 'ファーネス',
  maxRetries: 3,
  requiredCores: ['CORE_2', 'CORE_3', 'CORE_4'],
  questions: [
    {
      deck: ['CORE_2', 'CORE_3', 'CORE_4'],
      rows: ['.BBBB.', '.BRRB.', '.RRRR.', '.BRRB.'],
      solution: [['CORE_4', 2, 1], ['CORE_4', 1, 3], ['CORE_2', 1, 1], ['CORE_2', 2, 3]],
      hint: '……ヒ…… ヒヲ……\nクベロ…………',
    },
    {
      deck: ['CORE_2', 'CORE_3', 'CORE_4'],
      rows: ['.BRRB.', '.RBBR.', '.RBBR.', '.RRRR.', '..BR..', '..BB..'],
      solution: [['CORE_2', 0, 2], ['CORE_4', 0, 1], ['CORE_4', 3, 3], ['CORE_3', 0, 1], ['CORE_3', 1, 3]],
      hint: '……ネモトハ……\nツメタイ クライデ イイ……',
    },
    {
      deck: ['CORE_2', 'CORE_3', 'CORE_4'],
      rows: ['.BBBB.', '.BRRB.', '.RBBR.', '.BRRB.', 'BR..RB', 'RR..RR'],
      solution: [['CORE_4', 3, 0], ['CORE_4', 0, 4], ['CORE_3', 1, 1], ['CORE_3', 0, 3], ['CORE_2', 1, 1], ['CORE_2', 2, 3]],
      hint: '……ロノ カタチダ……\nクチヲ アケテ オケ……',
    },
  ],
  dialogue: {
    broken: [
      { who: 'narr', text: '＊ 大きな火夫だ。\n　 腹の炉は まっくらで 灰しかない。' },
      { who: 'furnace', text: '……サム……イ…………', face: 0, speed: 80 },
    ],
    start: [{ who: 'hero', text: '（待ってて。 すぐ 火を入れるから）', face: 1 }],
    failed: [{ who: 'furnace', text: '……ザンネン……ダ…… サムイ……', face: 0, speed: 60 }],
    repaired: [
      { who: 'furnace', text: 'ゴオオオオオッ！！！', face: 2, shake: true },
      { who: 'furnace', text: 'ガッハッハ！ 腹の底から 熱いぞ！\nこれだ これだ！', face: 2 },
      { who: 'furnace', text: 'ちび助。 手が すすだらけだな。\n……いい手だ。', face: 1 },
    ],
    after: [
      [
        { who: 'furnace', text: '大ボイラーの やつとは 兄弟みたいな\nもんでな。 同じ炉で 生まれた。', face: 1 },
        { who: 'furnace', text: 'あいつも 寒かったのかもしれん。\n……頼んだぞ ちび助。', face: 1 },
      ],
      [{ who: 'furnace', text: '石炭 食うか？ うまいぞ！\n……そうか 食わんか。', face: 2 }],
    ],
  },
};

export const NPCS: Record<NpcId, NpcDef> = { boiler, valve, spark, clock, furnace };
export const NPC_IDS: readonly NpcId[] = ['boiler', 'valve', 'spark', 'clock', 'furnace'];
/** コア不足のときのメッセージ（確定仕様の文言） */
export const NEED_CORE_TEXT = 'まだコアが足りていないようだ';
