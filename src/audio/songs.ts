// 曲データ。記法は notation.ts の冒頭を参照。すべて「ハ長調／イ短調」で書き、transpose で実際の調にする。
//
// 作品全体の主題は THEME.A の冒頭「ソ・ド・レ・ミ｜ソ――ミ・シ」。
// 街で完全な形、タイトルで回想、ボスで短調に歪み、エンディングで解決する。
import type { SongDef } from './notation';
import type { BgmKey } from './index';

const rep = (bar: string, n: number): string[] => Array<string>(n).fill(bar);
const REST = '-:16';

const THEME = {
  A: {
    chords: ['C', 'Em/B', 'Am', 'F', 'C/E', 'F', 'Dm7', 'G7'],
    mel: [
      'G4:4 C5:4 D5:4 E5:4', 'G5:8 E5:4 B4:4', 'C5:6 D5:2 E5:4 C5:4', 'A4:12 -:4',
      'G4:4 C5:4 D5:4 E5:4', 'A5:8 G5:4 E5:4', 'F5:6 E5:2 D5:4 C5:4', 'D5:12 -:4',
    ],
    counter: [
      'E4:12 G4:4', 'B4:8 G4:8', 'A4:8 E4:8', 'F4:4 G4:4 A4:4 C5:4',
      'E4:12 G4:4', 'C5:8 A4:8', 'A4:8 F4:8', 'B4:4 A4:4 G4:4 F4:4',
    ],
  },
  B: {
    chords: ['Am', 'Em', 'F', 'C', 'Dm', 'Am', 'F Fm', 'G7'],
    mel: [
      'E5:4 A5:4 B5:4 C6:4', 'B5:8 G5:4 E5:4', 'A5:6 G5:2 F5:4 A5:4', 'G5:12 E5:4',
      'F5:4 A5:4 G5:4 F5:4', 'E5:8 C5:4 E5:4', 'A5:8 Ab5:8', 'G5:8 F5:4 D5:4',
    ],
    counter: [
      'A4:8 C5:8', 'G4:8 B4:8', 'C5:12 A4:4', 'E4:4 G4:4 C5:8',
      'A4:8 D5:8', 'C5:8 A4:8', 'F4:16', 'B4:8 G4:8',
    ],
  },
  /** 主題の再現。最後は主音へ帰る */
  A2: {
    chords: ['C', 'Em/B', 'Am', 'F', 'C/E', 'F', 'Dm7 G7', 'C'],
    mel: [
      'G4:4 C5:4 D5:4 E5:4', 'G5:8 E5:4 B4:4', 'C5:6 D5:2 E5:4 G5:4', 'A5:12 G5:4',
      'E5:6 F5:2 G5:4 C6:4', 'A5:6 G5:2 F5:4 E5:4', 'D5:4 F5:4 E5:4 D5:4', 'C5:12 -:4',
    ],
    counter: [
      'E4:12 G4:4', 'B4:8 G4:8', 'A4:8 C5:8', 'C5:4 D5:4 C5:4 A4:4',
      'G4:8 E4:8', 'F4:8 A4:8', 'A4:8 G4:8', 'E4:4 G4:4 C5:4 G4:4',
    ],
  },
  /** ひと息つく間奏 */
  I: {
    chords: ['Fmaj7', 'Em7', 'Dm7', 'C', 'Fmaj7', 'Em7', 'Dm7', 'Gsus4 G7'],
    mel: [
      'E5:12 C5:4', 'D5:12 B4:4', 'C5:12 A4:4', 'G4:12 -:4',
      'A4:4 C5:4 E5:8', 'G5:4 E5:4 D5:8', 'F5:4 E5:4 D5:4 C5:4', 'D5:8 B4:4 -:4',
    ],
    counter: [
      'A4:4 C5:4 A4:4 F4:4', 'G4:4 B4:4 G4:4 E4:4', 'F4:4 A4:4 F4:4 D4:4', 'E4:4 D4:4 C4:8',
      'F4:8 A4:8', 'E4:8 G4:8', 'A4:8 F4:8', 'C5:8 B4:8',
    ],
  },
} as const;
const T = THEME;

// ---------------------------------------------------------------- 街
const town: SongDef = {
  bpm: 96, transpose: 2, gain: 1.15, loopFrom: 0,
  chords: [...T.A.chords, ...T.B.chords, ...T.A2.chords, ...T.I.chords],
  parts: [
    // 0: 誰も直っていない街。ところどころ歯の欠けたオルゴール
    {
      name: '欠けたオルゴール', inst: 'musicbox', vol: 0.45, echo: 0.5, shift: 12, layers: [0, 1],
      notes: [
        'G4:4 C5:4 D5:4 E5:4', REST, '-:8 E5:4 C5:4', 'A4:8 -:8', 'G4:4 C5:4 -:8', 'A5:8 -:4 E5:4', REST, 'D5:8 -:8',
        'E5:4 A5:4 -:8', 'B5:12 -:4', REST, 'G5:8 -:4 E5:4', REST, 'E5:8 C5:8', 'A5:8 Ab5:8', REST,
        'G4:4 C5:4 D5:4 -:4', 'G5:8 -:8', REST, 'A5:8 G5:8', REST, 'A5:4 -:4 F5:4 -:4', 'D5:8 -:8', 'C5:8 -:8',
        REST, 'D5:8 B4:8', REST, 'G4:8 -:8', 'A4:4 C5:4 E5:8', REST, REST, 'D5:4 -:12',
      ],
    },
    { name: '遠い風', inst: 'pad', vol: 0.1, echo: 0.3, base: 'E3', layers: [0, 6], pattern: ['x:16'] },
    { name: 'もれる蒸気', inst: 'drums', vol: 0.36, pan: -0.4, echo: 0.4, layers: [0, 2], drum: ['................', '........p.......', '................', '................'] },
    // 1: 地下の灯りが戻って、ランプがぽつぽつまたたく
    { name: 'ランプのまたたき', inst: 'pluck', vol: 0.3, pan: 0.25, echo: 0.55, base: 'C4', layers: [1, 6], pattern: ['1:4 -:4 3:4 -:4', '-:4 2:4 -:8', '1:4 -:4 4:4 -:4', '-:4 3:4 -:4 2:4'] },
    // 2: 低音とオルゴールの完全な旋律
    {
      name: 'オルゴール', inst: 'musicbox', vol: 0.42, echo: 0.35, shift: 12, layers: [2, 6],
      notes: [...T.A.mel, ...T.B.mel, ...T.A2.mel, ...T.I.mel],
    },
    { name: 'チューバ', inst: 'tuba', vol: 0.23, base: 'E2', layers: [2, 6], pattern: ['r:4 -:4 f:4 -:4', 'r:4 -:4 f:4 r:4'] },
    // 3: 蒸気オルガンの裏打ち
    { name: '蒸気オルガン', inst: 'organ', vol: 0.27, pan: -0.25, echo: 0.15, base: 'G3', layers: [3, 6], pattern: ['-:4 x:3 -:1 -:4 x:3 -:1', '-:4 x:3 -:1 -:4 x:2 x:2'] },
    // 4: 電気が戻って、細かい動きと歯車の刻み
    { name: '配電盤アルペジオ', inst: 'pluck', vol: 0.5, pan: 0.35, echo: 0.3, base: 'C4', layers: [4, 6], pattern: ['1:2 2:2 3:2 4:2 5:2 4:2 3:2 2:2', '1:2 3:2 2:2 4:2 3:2 5:2 4:2 3:2'] },
    { name: '歯車の刻み', inst: 'drums', vol: 0.6, pan: 0.2, layers: [4, 6], drum: ['..h...h...h...h.', '..h...h...h.h.h.'] },
    // 5: 時計塔。汽笛の対旋律とチクタク
    { name: '汽笛の対旋律', inst: 'whistle', vol: 0.16, pan: -0.3, echo: 0.35, layers: [5, 6], notes: [...T.A.counter, ...T.B.counter, ...T.A2.counter, ...T.I.counter] },
    { name: 'チクタク', inst: 'drums', vol: 0.34, pan: -0.15, layers: [5, 6], drum: ['i...o...i...o...'] },
    // 6: 炉に火が入って全員そろう
    { name: '真鍮の旋律', inst: 'brass', vol: 0.35, pan: 0.1, echo: 0.2, layers: [6, 6], notes: [...T.A.mel, ...T.B.mel, ...T.A2.mel, ...rep(REST, 8)] },
    { name: '太鼓', inst: 'drums', vol: 0.5, layers: [6, 6], drum: ['k.......s.......', 'k.....k.s.......', 'k.......s.......', 'k.....k.s...s.s.'] },
    { name: 'ガラスの飾り', inst: 'bell', vol: 0.15, pan: 0.45, echo: 0.5, base: 'C5', layers: [6, 6], pattern: ['-:8 3:4 4:4', '-:16', '-:8 4:4 2:4', '-:12 1:2 2:2'] },
  ],
};

// ---------------------------------------------------------------- タイトル
const title: SongDef = {
  bpm: 74, transpose: 2, gain: 0.92, loopFrom: 0,
  chords: ['Fmaj7', 'Em7', 'Dm7', 'Gsus4 G', ...T.A.chords, ...T.B.chords, ...T.A2.chords],
  parts: [
    { name: 'オルゴール', inst: 'musicbox', vol: 0.54, echo: 0.55, shift: 12, notes: ['-:8 E5:4 C5:4', '-:8 D5:4 B4:4', '-:8 C5:4 A4:4', REST, ...T.A.mel, ...T.B.mel, ...T.A2.mel] },
    { name: '汽笛', inst: 'whistle', vol: 0.26, pan: 0.2, echo: 0.5, notes: [...rep(REST, 12), ...T.B.mel, ...T.A2.counter] },
    { name: '夕暮れの和音', inst: 'pad', vol: 0.24, echo: 0.3, base: 'E3', pattern: ['x:16'] },
    { name: '低音', inst: 'tuba', vol: 0.23, base: 'E2', pattern: ['r:12 f:4', 'r:16', 'r:12 f:4', 'r:8 r:8'] },
    { name: '回る歯車', inst: 'pluck', vol: 0.5, pan: -0.35, echo: 0.45, base: 'C4', pattern: ['1:2 3:2 4:2 3:2 5:2 3:2 4:2 3:2', '1:2 2:2 4:2 2:2 5:2 2:2 4:2 2:2'] },
    { name: '機関の寝息', inst: 'drums', vol: 0.4, pan: -0.2, echo: 0.3, drum: ['p...............', '........p.......'] },
    { name: '遠い時計', inst: 'drums', vol: 0.3, pan: 0.4, echo: 0.4, drum: ['i.......o.......'] },
  ],
};

// ---------------------------------------------------------------- 通常戦（考える邪魔をしない、かみ合う歯車）
const puzzle: SongDef = {
  bpm: 108, transpose: 2, gain: 1.2, loopFrom: 0,
  chords: [
    'Am7', 'Am7', 'D9', 'D9', 'Fmaj7', 'Fmaj7', 'G6', 'G6',
    'Cadd9', 'Cadd9', 'Em7', 'Em7', 'Fmaj7', 'Fmaj7', 'Gsus4', 'G',
    'Am7', 'Am7', 'D9', 'D9', 'Fmaj7', 'Fmaj7', 'G6', 'G6',
    'Dm7', 'Dm7', 'Em7', 'Em7', 'Fmaj7', 'Fmaj7', 'E7sus4', 'E7',
  ],
  parts: [
    // 3つ歯・5つ歯の歯車が、16の中で少しずつずれてかみ合う
    { name: '3つ歯の歯車', inst: 'marimba', vol: 0.34, pan: -0.3, echo: 0.2, base: 'A3', pattern: ['1:3 2:3 3:3 4:3 3:2 2:2', '1:3 3:3 2:3 4:3 2:2 3:2'] },
    { name: '5つ歯の歯車', inst: 'pluck', vol: 0.6, pan: 0.35, echo: 0.35, base: 'E4', pattern: ['3:5 1:5 2:6', '4:5 2:5 1:6', '3:5 1:5 2:6', '-:16'] },
    { name: '低音', inst: 'bass', vol: 0.23, base: 'E2', pattern: ['r:6 -:4 r:2 f:4', 'r:10 -:6'] },
    { name: '小さな歯車', inst: 'drums', vol: 0.36, pan: 0.1, drum: ['g..g..g..g..g.g.', 'g..g..g..g..g...'] },
    { name: 'チクタク', inst: 'drums', vol: 0.25, pan: -0.1, echo: 0.2, drum: ['i.......o.......'] },
    {
      name: '通りすぎる汽笛', inst: 'whistle', vol: 0.1, pan: 0.2, echo: 0.5,
      notes: [...rep(REST, 8), 'G4:16', 'E4:16', 'G4:16', 'B4:16', 'A4:16', 'C5:16', 'C5:16', 'B4:12 -:4', ...rep(REST, 8),
        'F4:16', 'A4:16', 'G4:16', 'B4:16', 'A4:16', 'C5:16', 'B4:8 A4:8', 'G#4:12 -:4'],
    },
    {
      name: '思い出しかけの主題', inst: 'musicbox', vol: 0.34, echo: 0.55, shift: 12,
      notes: [...rep(REST, 16), 'E5:6 D5:2 C5:8', REST, 'F#5:6 E5:2 D5:8', REST, 'A5:6 G5:2 E5:8', REST, 'G4:4 C5:4 D5:4 E5:4', 'D5:8 -:8', ...rep(REST, 7), '-:8 E5:4 D5:4'],
    },
  ],
};

// ---------------------------------------------------------------- ボス（攻撃と守備は同じ小節割り。切り替えても曲がつながる）
const BOSS_CHORDS = [
  'Am', 'E7',
  'Am', 'Am', 'F', 'G', 'Am', 'Am', 'F', 'E7',
  'Dm', 'Dm', 'Am', 'Am', 'F', 'Dm', 'E7', 'E7',
  // 街の主題が、短調の和音の上で戻ってくる
  'F', 'G', 'Em', 'Am', 'F', 'G', 'Am', 'E',
  'Am', 'Am/G#', 'Am/G', 'Am/F#', 'F', 'Dm', 'E7', 'E7',
];
const boss_attack: SongDef = {
  bpm: 168, transpose: 2, gain: 1.5, loopFrom: 2, group: 'boss', chords: BOSS_CHORDS,
  parts: [
    {
      name: '主旋律', inst: 'lead', vol: 0.6, echo: 0.2,
      notes: [
        REST, '-:8 E4:2 G#4:2 B4:2 D5:2',
        'E4:2 A4:2 B4:2 C5:2 E5:4 D5:2 C5:2', 'B4:2 C5:2 A4:4 E4:2 A4:2 B4:2 C5:2', 'F5:4 E5:2 C5:2 A4:4 C5:2 F5:2', 'D5:4 B4:2 G4:2 D5:6 -:2',
        'E4:2 A4:2 B4:2 C5:2 E5:4 F5:2 E5:2', 'A5:6 G5:2 E5:4 C5:4', 'F5:2 E5:2 F5:2 A5:2 C6:4 A5:4', 'G#5:6 F5:2 E5:4 B4:4',
        'D5:3 D5:3 F5:2 A5:6 F5:2', 'G5:3 F5:3 E5:2 D5:4 F5:4', 'E5:3 E5:3 A5:2 C6:6 B5:2', 'A5:3 G5:3 E5:2 C5:4 E5:4',
        'F5:3 F5:3 A5:2 C6:6 A5:2', 'D6:4 C6:2 A5:2 F5:4 D5:4', 'E5:2 G#5:2 B5:2 G#5:2 E5:2 G#5:2 B5:2 D6:2', 'B5:2 G#5:2 E5:2 D5:2 B4:2 G#4:2 E4:4',
        'A4:4 C5:4 D5:4 E5:4', 'G5:8 D5:4 B4:4', 'E5:6 D5:2 B4:4 G4:4', 'A4:12 -:4',
        'A4:4 C5:4 D5:4 E5:4', 'B5:8 A5:4 G5:4', 'C6:6 B5:2 A5:4 E5:4', 'G#5:8 B5:8',
        'A4:2 C5:2 E5:2 C5:2 A4:2 C5:2 E5:2 C5:2', 'G#4:2 C5:2 E5:2 C5:2 G#4:2 C5:2 E5:2 C5:2', 'G4:2 C5:2 E5:2 C5:2 G4:2 C5:2 E5:2 C5:2', 'F#4:2 C5:2 E5:2 C5:2 F#4:2 C5:2 E5:2 C5:2',
        'F4:2 A4:2 C5:2 A4:2 A4:2 C5:2 F5:2 C5:2', 'D5:2 F5:2 A5:2 F5:2 D5:2 F5:2 A5:2 D6:2', 'G#5:2 B5:2 E6:2 B5:2 G#5:2 B5:2 E6:2 B5:2', 'E6:6 D6:2 B5:4 G#5:4',
      ],
    },
    { name: '火花アルペジオ', inst: 'pluck', vol: 0.21, pan: 0.35, echo: 0.15, base: 'A3', pattern: ['1:1 2:1 3:1 4:1 5:1 4:1 3:1 2:1 1:1 2:1 3:1 4:1 5:1 4:1 3:1 2:1'] },
    { name: '蒸気オルガン', inst: 'organ', vol: 0.12, pan: -0.3, base: 'E3', pattern: ['x:3 x:3 x:2 -:2 x:2 x:4', 'x:3 x:3 x:2 -:2 x:2 -:4'] },
    { name: '疾走する低音', inst: 'growl', vol: 0.27, base: 'E2', pattern: ['r:2 r:1 r:1 R:2 r:2 r:2 r:1 r:1 R:2 r:2', 'r:2 r:1 r:1 R:2 r:2 r:2 r:1 r:1 f:2 R:2'] },
    { name: '太鼓', inst: 'drums', vol: 0.3, drum: ['k..ks..kk.k.s...', 'k..ks..kk.k.s.ss'] },
    { name: 'ピストン', inst: 'drums', vol: 0.48, pan: 0.15, drum: ['h.hhh.hhh.hhh.hh'] },
    { name: '鉄板', inst: 'drums', vol: 0.26, pan: -0.35, echo: 0.3, drum: ['c...............', '................'] },
  ],
};
const boss_defense: SongDef = {
  bpm: 168, transpose: 2, gain: 1.35, loopFrom: 2, group: 'boss', chords: BOSS_CHORDS,
  parts: [
    {
      name: '低い主題', inst: 'reed', vol: 0.36, echo: 0.35,
      notes: [
        REST, REST,
        'E3:2 A3:2 B3:2 C4:2 E4:8', REST, 'F4:8 E4:4 C4:4', 'D4:8 B3:8', 'E3:2 A3:2 B3:2 C4:2 E4:8', '-:8 A4:4 G4:4', 'F4:8 A4:8', 'G#4:8 E4:8',
        'D4:12 F4:4', 'A4:8 G4:4 F4:4', 'E4:12 A4:4', 'C4:16', 'F4:12 A4:4', 'D4:16', 'E4:8 G#4:8', 'B4:8 D4:8',
        'A3:4 C4:4 D4:4 E4:4', 'G4:8 D4:4 B3:4', 'E4:6 D4:2 B3:4 G3:4', 'A3:16', 'A3:4 C4:4 D4:4 E4:4', 'B4:8 A4:4 G4:4', 'C5:8 A4:4 E4:4', 'G#4:16',
        'A3:16', 'G#3:16', 'G3:16', 'F#3:16', 'F3:8 A3:8', 'D4:8 F4:8', 'E4:16', 'G#3:8 B3:8',
      ],
    },
    { name: '脈打つ低音', inst: 'growl', vol: 0.36, base: 'E2', pattern: ['r:2 -:2 r:2 -:2 r:2 -:2 r:1 r:1 -:2', 'r:2 -:2 r:2 -:2 r:2 -:2 f:2 R:2'] },
    { name: '張りつめた和音', inst: 'pad', vol: 0.16, echo: 0.2, base: 'A2', pattern: ['x:16'] },
    { name: '警告灯', inst: 'pluck', vol: 0.34, pan: 0.4, echo: 0.5, base: 'E4', pattern: ['-:4 3:2 -:6 3:2 -:2', '-:4 4:2 -:6 2:2 -:2'] },
    { name: '心臓', inst: 'drums', vol: 0.4, drum: ['k..k........k...', 'k..k....t...t...'] },
    { name: '歯車', inst: 'drums', vol: 0.34, pan: -0.25, drum: ['g...g...g...g...', 'g...g...g...g.g.'] },
    { name: '鉄板', inst: 'drums', vol: 0.26, pan: 0.3, echo: 0.4, drum: ['................', '........c.......'] },
  ],
};

// ---------------------------------------------------------------- エンディング（主題の解決）
const CODA = {
  chords: ['C', 'G/B', 'Am', 'C/G', 'F', 'Dm7 G7', 'C', 'C'],
  mel: ['E5:6 F5:2 G5:8', 'D5:6 E5:2 G5:8', 'C5:6 D5:2 E5:4 A5:4', 'G5:12 E5:4', 'F5:4 A5:4 C6:4 A5:4', 'A5:4 F5:4 B5:4 D6:4', 'C6:12 G5:4', 'E5:4 D5:4 C5:8'],
  counter: ['C5:8 E5:8', 'B4:8 D5:8', 'A4:8 C5:8', 'E5:4 D5:4 C5:8', 'A4:8 F4:8', 'F4:8 G4:8', 'E5:4 D5:4 E5:4 G5:4', 'G4:8 E4:8'],
} as const;
const ending: SongDef = {
  bpm: 104, transpose: 2, gain: 1.05, loopFrom: 0,
  chords: [...T.A.chords, ...T.B.chords, ...T.A2.chords, ...CODA.chords],
  parts: [
    { name: 'オルゴール', inst: 'musicbox', vol: 0.36, echo: 0.35, shift: 12, notes: [...T.A.mel, ...T.B.mel, ...T.A2.mel, ...CODA.mel] },
    { name: '真鍮の旋律', inst: 'brass', vol: 0.43, echo: 0.2, pan: 0.1, notes: [...rep(REST, 8), ...T.B.mel, ...T.A2.mel, ...CODA.mel] },
    { name: '汽笛の対旋律', inst: 'whistle', vol: 0.18, pan: -0.3, echo: 0.35, notes: [...T.A.counter, ...T.B.counter, ...T.A2.counter, ...CODA.counter] },
    { name: '蒸気オルガン', inst: 'organ', vol: 0.21, pan: -0.2, base: 'G3', pattern: ['x:6 x:2 -:4 x:4', '-:4 x:4 -:4 x:4'] },
    { name: '夜明けの和音', inst: 'pad', vol: 0.14, base: 'E3', pattern: ['x:16'] },
    { name: 'アルペジオ', inst: 'pluck', vol: 0.48, pan: 0.35, echo: 0.3, base: 'C4', pattern: ['1:2 2:2 3:2 4:2 5:2 4:2 3:2 2:2'] },
    { name: 'チューバ', inst: 'tuba', vol: 0.21, base: 'E2', pattern: ['r:6 r:2 f:4 r:4', 'r:4 f:4 r:4 f:4'] },
    { name: '太鼓', inst: 'drums', vol: 0.5, drum: ['k.....k.s.......', 'k...k...s.....k.', 'k.....k.s.......', 'k...k...s..ss.s.'] },
    { name: '刻み', inst: 'drums', vol: 0.9, pan: 0.2, drum: ['h.h.h.h.h.h.h.hh'] },
    { name: '鐘', inst: 'bell', vol: 0.14, pan: 0.4, echo: 0.5, base: 'C5', pattern: ['1:8 3:8', '4:16'] },
  ],
};

// ---------------------------------------------------------------- やられた
const gameover: SongDef = {
  bpm: 76, transpose: 2, gain: 0.85, loopFrom: null,
  chords: ['Am', 'F', 'Dm', 'E7', 'Am', 'Am'],
  parts: [
    { name: 'オルゴール', inst: 'musicbox', vol: 0.94, echo: 0.6, shift: 12, notes: ['E4:4 A4:4 B4:4 C5:4', 'C5:8 A4:8', 'F4:4 A4:4 G4:4 F4:4', 'E4:8 G#4:8', 'A4:16', REST] },
    { name: '和音', inst: 'pad', vol: 0.24, echo: 0.3, base: 'E3', pattern: ['x:16'] },
    { name: '低音', inst: 'tuba', vol: 0.24, base: 'E2', pattern: ['r:16'] },
    { name: '抜けていく蒸気', inst: 'drums', vol: 0.7, echo: 0.4, drum: ['p...............', '................'] },
  ],
};

export const SONGS: Record<BgmKey, SongDef> = { title, town, puzzle, boss_attack, boss_defense, ending, gameover };
