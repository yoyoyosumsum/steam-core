import type { NpcDef, NpcId } from '../types';

/**
 * NPC と出題データ（たたき台）。
 * 問題を足す・直すときは rows / solution を書き換えて `npm test` を回せば、
 * 物理ルール上で本当に完成図になるかを自動検証できる。
 */
/** 坑道の灯り番。はじめて来た主人公に、この世界の直し方を教える */
const lantern: NpcDef = {
  id: 'lantern',
  title: '坑道の灯り番',
  name: 'カンテラ',
  maxRetries: 5,
  requiredCores: ['CORE_1'],
  teacher: true,
  questions: [
    {
      deck: ['CORE_1'],
      rows: ['.BRRB.', '.BRRB.'],
      solution: [['CORE_1', 3, 1], ['CORE_1', 1, 3]],
      teach: 'screen',
      hint: '右の 形と 見くらべて\nゆっくりで いいぞい',
    },
    {
      deck: ['CORE_1'],
      rows: ['..RR..', '..BB..', '.BRRB.', '.BRRB.', '..BB..', '..RR..'],
      solution: [['CORE_1', 0, 2], ['CORE_1', 3, 1], ['CORE_1', 1, 3], ['CORE_1', 2, 2]],
      unlockAfter: 'CORE_2',
      teach: 'solid',
      hint: 'はみ出しても 平気じゃ\nどっしり いこう！',
    },
    {
      deck: ['CORE_1', 'CORE_2'],
      rows: ['.BBBB.', '.BRRB.', '.BRRB.', '.BRRB.'],
      solution: [['CORE_1', 3, 1], ['CORE_1', 1, 3], ['CORE_2', 1, 1], ['CORE_2', 2, 3]],
      teach: 'switch',
      hint: 'モジュール2の 熱は\n一か所 だけじゃぞい',
    },
  ],
  dialogue: {
    broken: [
      { who: 'narr', text: '＊ ランタン頭の 機械が 立ったまま\n　 舟を こいでいる。' },
      { who: 'lantern', text: '……ぐう…… ぐおう…………', face: 0, speed: 60 },
      { who: 'hero', text: '（あの…… だいじょうぶ ですか？）', face: 1 },
    ],
    wake: [
      { who: 'lantern', text: 'ほわっ！？ ね 寝とらんぞ！\nいまのは 目を 閉じとった だけじゃ！', face: 2, shake: true },
      { who: 'lantern', text: 'おや 見ない 顔じゃな。 上から 落ちてきた？\nそいつは 災難！ ほっほっほ！', face: 2 },
      { who: 'lantern', text: 'わしは カンテラ。\nこの 坑道の 灯り番を しとる。', face: 1 },
      { who: 'lantern', text: 'じゃが 胸の コアが すっかり 老いぼれてな。\nときどき ストンと 眠くなるんじゃ。', face: 1 },
      { who: 'lantern', text: 'この世界の 機械は みんな コアで 動いとる。\nじゃが 古びて 形が くずれると 止まっちまう。', face: 1 },
      { who: 'lantern', text: '機械には それぞれ 本来の コアの 形が ある。\nそのとおりに 作って 入れかえれば 元気に なる。', face: 1 },
      { who: 'lantern', text: 'おや その 工具…… おまえさん 技師か！\nこりゃ 運が いい！', face: 2 },
      { who: 'lantern', text: 'どうじゃ わしに 新しい コアを 作ってくれんか？\nやりかたは ぜんぶ 教えてやるぞい！', face: 2 },
    ],
    again: [
      { who: 'lantern', text: '……ぐう……', face: 0, speed: 60 },
      { who: 'lantern', text: 'ほわっ！ おお おまえさんか！\n新しい コアを 作ってくれるのかい？', face: 2 },
    ],
    decline: [
      { who: 'lantern', text: 'そうかい。 いつでも 起こしとくれ。\nわしは ここに…… おる……から……', face: 1 },
      { who: 'lantern', text: '……ぐう…………', face: 0, speed: 60 },
    ],
    start: [
      { who: 'lantern', text: 'よしきた！ それじゃあ さっそく\n新しい コアづくりと いこう！', face: 2 },
    ],
    unlock: [
      { who: 'lantern', text: 'おっ？ おっおっ！？\n胸の 奥で なんか 転がったぞい！', face: 2, shake: true },
      { who: 'narr', text: '＊ 古いコアの奥から 別のモジュールが\n　 ころがり出てきた！' },
    ],
    failed: [
      { who: 'lantern', text: 'ありゃりゃ…… 残念だ……\nまた 眠気が……', face: 1 },
      { who: 'lantern', text: '……ぐう…………', face: 0, speed: 60 },
      { who: 'narr', text: '＊ また 眠ってしまった。\n　 起こせば もう一度 挑めそうだ。' },
    ],
    repaired: [
      { who: 'lantern', text: 'シャキーーーン！！\n目が 冴える 冴える！', face: 2, shake: true },
      { who: 'lantern', text: 'ほっほっほ！ 頭の てっぺんまで\n火が まわっとるぞい！', face: 2 },
      { who: 'lantern', text: 'こいつは いい コアじゃ！ 新品の わしじゃ！\nおまえさん 立派な 技師に なるぞい。', face: 1 },
      { who: 'lantern', text: '上の 街の 連中も みんな 止まっとってな。\n新しい コアを 作って 渡してやっとくれ。', face: 1 },
      { who: 'lantern', text: 'そこを まっすぐ 上がれば 街じゃ。\n灯りは つけておいた！ いってこい！', face: 2 },
    ],
    after: [
      [
        { who: 'lantern', text: '門の前に ボイラー1号という\n石頭が おる。 まずは あいつからじゃ。', face: 1 },
        { who: 'lantern', text: '見た目は いかついが 気の いい やつよ。\nわしのほうが 男前じゃがな！', face: 2 },
      ],
      [{ who: 'lantern', text: '間違えたら やり直せば いい。\n技師も 機械も おんなじじゃ。', face: 1 }],
      [{ who: 'lantern', text: 'もう ちっとも 眠くないぞい！\nおかげで 夜が 長くてな！ ほっほっほ！', face: 2 }],
    ],
  },
};

const boiler: NpcDef = {
  id: 'boiler',
  title: '門番オートマタ',
  name: 'ボイラー1号',
  maxRetries: 5,
  requiredCores: ['CORE_1', 'CORE_2'],
  rewardCore: 'CORE_3',
  questions: [
    {
      deck: ['CORE_1', 'CORE_2'],
      rows: ['..RR..', '..BB..', '.RB...', '.RB...', '.BBBB.', '.RRRB.'],
      solution: [['CORE_1', 0, 1], ['CORE_2', 2, 3], ['CORE_1', 1, 1], ['CORE_1', 2, 2]],
      hint: '……ミギガワハ……\nスカスカデ……ヨイ……',
    },
    {
      deck: ['CORE_1', 'CORE_2'],
      rows: ['..BB..', '..RR..', '.BBBB.', '.BRRB.', 'BB..BB', 'RR..RR'],
      solution: [['CORE_1', 0, 0], ['CORE_1', 0, 4], ['CORE_2', 1, 1], ['CORE_2', 2, 3], ['CORE_1', 0, 2]],
      hint: '……モンノ カタチ……\nマンナカ……アケロ……',
    },
    {
      deck: ['CORE_1', 'CORE_2'],
      rows: ['..BB..', '..RR..', '.BBBB.', '.BRRB.', '.BRRB.', '.BBBB.'],
      solution: [['CORE_2', 0, 1], ['CORE_2', 3, 3], ['CORE_2', 1, 1], ['CORE_2', 2, 3], ['CORE_1', 0, 2]],
      hint: '……アカイ ネツヲ……\nマンナカニ……',
    },
  ],
  dialogue: {
    broken: [
      { who: 'narr', text: '＊ 門の番をする 古い機械だ。\n　 目の灯りが 消えている。' },
      { who: 'boiler', text: '……ギ……ギギ……', face: 0, speed: 70 },
      { who: 'boiler', text: 'モン……アケ……ラレ……ナイ…………', face: 0, speed: 70 },
      { who: 'narr', text: '＊ 胸のコアが 冷えきっている。\n　 手持ちのモジュールで 作り直せそうだ。' },
    ],
    start: [
      { who: 'hero', text: '（よし。 二つの モジュールを 切り替えながら……）', face: 1 },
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
      { who: 'boiler', text: 'それと 礼に これを。\n番の あいだ 磨いておった モジュールだ。', face: 1 },
    ],
    after: [
      [
        { who: 'boiler', text: '街の者は みな 止まってしまった。\n大ボイラーの 様子が おかしくなってからだ。', face: 1 },
        { who: 'boiler', text: 'だが あれが どこに あるのか\n門番の わしも 知らんのだ。', face: 1 },
        { who: 'boiler', text: 'まずは ヴァルヴを たのむ。\n機関車の 広場を ぬけた 先に おる。', face: 1 },
        { who: 'boiler', text: '水路の 橋は 落ちたが\n格子に 乗れば 飛べるはずだ。', face: 1 },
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
  requiredCores: ['CORE_1', 'CORE_2', 'CORE_3'],
  rewardCore: 'CORE_4',
  questions: [
    {
      deck: ['CORE_1', 'CORE_2', 'CORE_3'],
      rows: ['.BRRB.', '.RBBR.', '.RBBR.', '.BRRB.'],
      solution: [['CORE_3', 1, 1], ['CORE_3', 0, 3], ['CORE_3', 0, 1], ['CORE_3', 1, 3]],
      hint: 'シュー…… ワッカ……\nハンドルノ カタチ……',
    },
    {
      deck: ['CORE_1', 'CORE_2', 'CORE_3'],
      rows: ['.BBBB.', '.BRRB.', '.BRRB.', '.RBBR.', '..BB..', '..RR..'],
      solution: [['CORE_1', 0, 2], ['CORE_3', 0, 1], ['CORE_3', 1, 3], ['CORE_2', 1, 1], ['CORE_2', 2, 3]],
      hint: '……アシモトハ……\nホソイ クダ…………',
    },
    {
      deck: ['CORE_1', 'CORE_2', 'CORE_3'],
      rows: ['..BB..', '..RR..', '.BRRB.', '.RBBR.', 'BBRRBB', 'BRBBRB'],
      solution: [['CORE_2', 1, 0], ['CORE_1', 2, 2], ['CORE_2', 2, 4], ['CORE_3', 0, 1], ['CORE_3', 1, 3], ['CORE_1', 0, 2]],
      hint: 'シュー…… ゼンブ……\nゼンブ ツナイデ……',
    },
  ],
  dialogue: {
    broken: [
      { who: 'narr', text: '＊ ハンドルだらけの機械が\n　 配管に もたれて 止まっている。' },
      { who: 'valve', text: '……シュー…… シュー…………', face: 0, speed: 70 },
      { who: 'valve', text: 'マワ……ラ……ナイ…………', face: 0, speed: 70 },
    ],
    start: [{ who: 'hero', text: '（ななめの熱…… さっきの モジュール3だ！）', face: 2 }],
    failed: [{ who: 'valve', text: '……ザンネン……\nシュー…………', face: 0, speed: 60 }],
    repaired: [
      { who: 'valve', text: 'シュポーーーッ！\nまわる まわる！ まわるわあ！', face: 2, shake: true },
      { who: 'valve', text: 'アタシが止まると 街じゅうの\n蒸気が 迷子になっちゃうのよ。', face: 1 },
      { who: 'valve', text: '落ちた 橋も 下ろしなおして あげる！\nじゃまな 蒸気も キュッと しめとくわね。', face: 2 },
      { who: 'valve', text: 'お礼に これ あげる。 配管の奥で\nアツアツに なってた モジュールよ！', face: 2 },
    ],
    after: [
      [
        { who: 'valve', text: '西の 時計塔に クロックじいさん。\n東の 配電街に おしゃべり スパーク。', face: 1 },
        { who: 'valve', text: '北の 溶鉱炉には ファーネスの オヤジ。\nみんな 止まったままなの。', face: 1 },
        { who: 'valve', text: 'どの道も 長いけど どこからでも お願いね！\n……スパークが 静かだと 落ちつかないのよ。', face: 2 },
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
  requiredCores: ['CORE_1', 'CORE_3', 'CORE_4'],
  questions: [
    {
      deck: ['CORE_1', 'CORE_3', 'CORE_4'],
      rows: ['.RBBR.', '.BRRB.', '.RRRR.', '.BBBB.'],
      solution: [['CORE_1', 2, 1], ['CORE_3', 1, 1], ['CORE_1', 2, 3], ['CORE_3', 0, 3]],
      hint: 'ビビ…… カドカラ……\nカドヘ…………',
    },
    {
      deck: ['CORE_1', 'CORE_3', 'CORE_4'],
      rows: ['BRBBRB', 'RBRRBR', '.RBBR.', '.RRRR.'],
      solution: [['CORE_4', 0, 1], ['CORE_3', 0, 0], ['CORE_4', 3, 3], ['CORE_1', 0, 2], ['CORE_3', 1, 4]],
      hint: 'ビ…… ハミダシテ……\nツナゲ…………',
    },
    {
      deck: ['CORE_1', 'CORE_3', 'CORE_4'],
      rows: ['..RB..', '..BR..', '.RBBR.', '.RBBR.', 'RRBRRR', 'RBRRBR'],
      solution: [['CORE_4', 1, 0], ['CORE_4', 3, 2], ['CORE_1', 1, 1], ['CORE_4', 2, 4], ['CORE_1', 3, 3], ['CORE_3', 1, 2]],
      hint: '……デンチュウ……\nタカク…… ビビ……',
    },
  ],
  dialogue: {
    broken: [
      { who: 'narr', text: '＊ 配電盤と つながったままの機械だ。\n　 ときどき 小さな火花が 散る。' },
      { who: 'spark', text: '……ビ…… ビビ…………', face: 0, speed: 70 },
      { who: 'spark', text: 'デンキ…… ナナメニ……\nハシッテ…………', face: 0, speed: 70 },
    ],
    start: [{ who: 'hero', text: '（びりびり する……！\n　 高熱型の 出番かな）', face: 1 }],
    failed: [{ who: 'spark', text: 'ビ…… ザンネン…… ダ……', face: 0, speed: 60 }],
    repaired: [
      { who: 'spark', text: 'バチバチバチィッ！！\nっしゃあ 復活ゥ！！', face: 2, shake: true },
      { who: 'spark', text: 'お前が 直したのか？ マジで？\nその ちっこい手で？', face: 1 },
      { who: 'spark', text: 'いいモン 見せてもらった！\n街灯は ぜんぶ オレに まかせろ！', face: 2 },
      { who: 'spark', text: '帰り道は 歩道を 動かしといた。\n乗ってりゃ 勝手に 入口まで つくぜ。', face: 1 },
    ],
    after: [
      [
        { who: 'spark', text: '大ボイラーへ いく 電線はな……\n線路に そって 東の トンネルへ 入ってる。', face: 1 },
        { who: 'spark', text: '機関車の 前照灯なら もう つけといた！\nあの 真っ暗な トンネルも ばっちりだ。', face: 2 },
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
  requiredCores: ['CORE_2', 'CORE_3', 'CORE_4'],
  questions: [
    {
      deck: ['CORE_2', 'CORE_3', 'CORE_4'],
      rows: ['..BB..', '..BR..', 'RRBRRR', 'BRRBRB'],
      solution: [['CORE_4', 2, 0], ['CORE_3', 0, 2], ['CORE_2', 1, 2], ['CORE_4', 1, 4]],
      hint: '……チク…トンガリ…\n……ネモトハ ヒロイ…',
    },
    {
      deck: ['CORE_2', 'CORE_3', 'CORE_4'],
      rows: ['.RBBR.', '.BRRB.', 'RBBBBR', 'RRBRRR'],
      solution: [['CORE_4', 0, 0], ['CORE_2', 1, 2], ['CORE_3', 1, 1], ['CORE_4', 3, 4], ['CORE_3', 0, 3]],
      hint: '……フリコノ オモリハ…\nマンナカニ……',
    },
    {
      deck: ['CORE_2', 'CORE_3', 'CORE_4'],
      rows: ['..RB..', '..BR..', '.RRRR.', '.BRRB.', 'BBBRBB', 'RBRBBR'],
      solution: [['CORE_2', 2, 0], ['CORE_3', 0, 2], ['CORE_4', 2, 1], ['CORE_2', 1, 4], ['CORE_4', 1, 3], ['CORE_3', 1, 2]],
      hint: '……トケイトウハ……\nウエホド ホソイ……',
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
      { who: 'clock', text: '歯車は もう 熱くならんよ。\n手すりの 切れ目から 下りていくといい。', face: 2 },
      { who: 'clock', text: '止まっとる間に 昔の夢を 見とったよ。\n大ボイラーが まだ やさしかった頃の。', face: 1 },
    ],
    after: [
      [
        { who: 'clock', text: '大ボイラーはな 街を あたためるために\n作られた。 暴れるためでは ない。', face: 1 },
        { who: 'clock', text: '地鳴りは 線路の ずっと むこうから 来とる。\n歩いて いけるところでは ないのう。', face: 1 },
        { who: 'clock', text: '機関車の 発車時刻は 入れておいたよ。\n倒すんじゃない。 直してやっておくれ。', face: 2 },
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
  requiredCores: ['CORE_1', 'CORE_2', 'CORE_4'],
  questions: [
    {
      deck: ['CORE_1', 'CORE_2', 'CORE_4'],
      rows: ['.BBBB.', '.BRRB.', '.RRRR.', '.RBBR.'],
      solution: [['CORE_4', 1, 1], ['CORE_2', 1, 1], ['CORE_4', 2, 3], ['CORE_2', 2, 3]],
      hint: '……ヒ…… ヒヲ……\nトジコメロ…………',
    },
    {
      deck: ['CORE_1', 'CORE_2', 'CORE_4'],
      rows: ['RB..BR', 'BB..BB', 'BRBBRB', 'RRRRRR'],
      solution: [['CORE_4', 3, 0], ['CORE_2', 3, 0], ['CORE_1', 0, 2], ['CORE_4', 0, 4], ['CORE_2', 0, 4]],
      hint: '……ルツボ……ダ……\nソコマデ…アツク……',
    },
    {
      deck: ['CORE_1', 'CORE_2', 'CORE_4'],
      rows: ['..BB..', '..RR..', '.BRRB.', '.BRRB.', 'BRBBRB', 'RRBRRR'],
      solution: [['CORE_4', 3, 0], ['CORE_2', 1, 2], ['CORE_1', 3, 1], ['CORE_4', 0, 4], ['CORE_1', 1, 3], ['CORE_1', 0, 2]],
      hint: '……オレノ ロヲ……\nモウイチド………',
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
        { who: 'furnace', text: 'あいつの 石炭は 機関車で 運んどった。\nあの 釜にも 火を 入れといたぞ。', face: 2 },
        { who: 'furnace', text: 'あいつも 寒かったのかもしれん。\n……頼んだぞ ちび助。', face: 1 },
      ],
      [{ who: 'furnace', text: '石炭 食うか？ うまいぞ！\n……そうか 食わんか。', face: 2 }],
    ],
  },
};

export const NPCS: Record<NpcId, NpcDef> = { lantern, boiler, valve, spark, clock, furnace };
export const NPC_IDS: readonly NpcId[] = ['lantern', 'boiler', 'valve', 'spark', 'clock', 'furnace'];
/** モジュール不足のときのメッセージ（確定仕様の文言） */
export const NEED_CORE_TEXT = 'まだモジュールが足りていないようだ';
