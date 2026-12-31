import { PAL } from '../palette';
import type { Painter, PixelCanvas } from '../pixelCanvas';
import { R, ball, brokenGrade, cylH, cylV, gauge, gear, layer, pipe, plate, rivet } from './kit';

/** f=0 故障 / 1..4 待機ループ。t は 0..3 */
interface Pose { on: boolean; t: number; bob: number; sway: number }
const pose = (f: number): Pose => (f === 0
  ? { on: false, t: 0, bob: 0, sway: 0 }
  : { on: true, t: f - 1, bob: [0, 1, 1, 0][f - 1], sway: [0, 0, 1, 1][f - 1] });

type Draw = (part: (fn: (q: PixelCanvas) => void, dy?: number, dx?: number) => void, a: Pose, p: PixelCanvas) => void;
const npc = (draw: Draw): Painter => (p, f) => {
  const a = pose(f);
  // 足元の影
  p.ellipse(16, 38, 12, 1.6, 'rgba(20,12,18,0.45)');
  draw((fn, dy = 0, dx = 0) => layer(p, fn, { grade: a.on ? undefined : brokenGrade, dy, dx }), a, p);
};

const COAT = ['#26223d', '#3a3560', '#564f88', '#8079b0'] as const;
/** 直る前のカンテラ。くすみは浅く、生きてはいるが火が弱い、というくらいに */
const dimGrade = (r: number, g: number, b: number): [number, number, number] => { const c = brokenGrade(r, g, b); return [(c[0] + r) / 2, (c[1] + g) / 2, (c[2] + b) / 2]; };
type Mood = 'sleep' | 'awake' | 'on';
/** 灯り番: ランタンの頭に綿の眉とひげ、紺の外套、油さしと杖 */
const lanternBody = (part: Parameters<Draw>[0], m: Mood, t: number, bob: number): void => {
  const nod = m === 'sleep' ? 2 + t : 0;
  // 長靴
  part((q) => { for (const x of [9, 17]) q.rect(x, 34, 6, 5, PAL.wood1).rect(x, 34, 2, 4, PAL.wood2).rect(x - 1, 37, 7, 2, PAL.wood0); });
  // 杖（左手）
  part((q) => { q.rect(4, 19, 1, 20, PAL.wood2).rect(5, 19, 1, 20, PAL.wood0); q.sprite(3, 15, ['.bbb.', 'bY.yb', 'b...b', '....b', '...bb'].map((r) => r), { b: PAL.brass1, Y: PAL.brass3, y: PAL.brass2 }); });
  // 外套。真鍮のボタンと腰のベルト
  part((q) => {
    ball(q, 15.5, 28, 9.6, 9, COAT, 0.3);
    for (let j = 0; j < 6; j++) q.rect(6 - (j > 2 ? 1 : 0), 31 + j, 19 + (j > 2 ? 2 : 0), 1, j === 5 ? COAT[0] : COAT[1]).rect(7, 31 + j, 4, 1, COAT[2]);
    q.rect(15, 21, 1, 16, COAT[0]);
    for (const y of [25, 29, 34]) q.rect(16, y, 2, 2, PAL.brass2).px(16, y, PAL.brass3);
    q.rect(6, 31, 19, 2, PAL.wood1).rect(6, 31, 19, 1, PAL.wood2).rect(13, 31, 4, 2, PAL.brass2).rect(13, 31, 4, 1, PAL.brass3);
  }, bob);
  // 右手の油さし
  const lift = m === 'on' ? [0, -1, -2, -1][t] : 0;
  part((q) => {
    pipe(q, [[23, 24], [26, 27], [26.5, 30 + lift]], 5, COAT);
    ball(q, 26.5, 31 + lift, 2.2, 2.2, R.cream, 0);
    q.rect(24, 32 + lift, 6, 5, PAL.copper1).rect(24, 32 + lift, 2, 5, PAL.copper3).rect(24, 32 + lift, 6, 1, PAL.copper2).line(29, 33 + lift, 31, 30 + lift, PAL.copper2);
  }, bob);
  part((q) => { pipe(q, [[8, 24], [5, 27], [5, 29]], 5, COAT); ball(q, 5, 30, 2.2, 2.2, R.cream, 0); }, bob);
  // 頭: ランタン。ガラスの中の火が顔になっている
  const g = m === 'on' ? ['#e98a45', '#f5ab58', '#ffc56e', PAL.hot4, '#fff3c4'] : m === 'awake' ? ['#7a3a2a', '#a65a35', '#cf8648', '#e3a862', '#efc98a'] : ['#33283a', '#47364a', '#5e4650', '#76564f', '#8a6856'];
  part((q) => {
    // 取っ手の輪とかさ
    q.ellipse(15.5, 3, 3.4, 3, PAL.brass1).ellipse(15.5, 3, 1.8, 1.6, COAT[0]);
    q.rect(12, 4, 8, 2, PAL.brass2).rect(12, 4, 8, 1, PAL.brass3);
    for (let j = 0; j < 3; j++) q.rect(9 - j, 6 + j, 14 + j * 2, 1, j === 0 ? PAL.brass3 : j === 1 ? PAL.brass2 : PAL.brass0);
    ball(q, 15.5, 13.5, 7.6, 6.4, g, 0.3);
    q.rect(8, 10, 1, 7, PAL.brass2).rect(22, 10, 1, 7, PAL.brass0);
    q.px(11, 10, PAL.white).px(11, 11, PAL.white).px(12, 10, PAL.white);
    // 目
    if (m === 'sleep') q.rect(11, 14, 3, 1, PAL.ink).rect(18, 14, 3, 1, PAL.ink);
    else if (m === 'on' && t === 3) for (const x of [11, 17]) q.px(x, 14, PAL.ink).rect(x + 1, 13, 2, 1, PAL.ink).px(x + 3, 14, PAL.ink);
    else for (const x of [12, 18]) q.rect(x, 12, 2, 3, PAL.ink).px(x, 12, PAL.white);
  }, bob + nod);
  // 綿の眉・ひげと、赤い鼻
  part((q) => {
    const by = m === 'sleep' ? 11 : m === 'on' ? 9 : 10;
    q.rect(10, by, 4, 2, PAL.cream).rect(18, by, 4, 2, PAL.cream).px(9, by + 1, PAL.cream).px(22, by + 1, PAL.cream);
    ball(q, 15.5, 21, 7, 4.6, R.cream, 0.3); q.rect(9, 17, 13, 3, R.cream[2]).rect(10, 17, 5, 2, R.cream[3]).rect(17, 17, 4, 2, R.cream[3]).rect(15, 18, 2, 1, R.cream[0]);
    for (const [x, y] of [[11, 22], [14, 24], [18, 23], [20, 21]]) q.px(x, y, R.cream[1]);
    if (m === 'on' && t % 3 === 0) q.rect(14, 19, 4, 2, PAL.hot1).rect(14, 19, 4, 1, PAL.white); else if (m === 'sleep') q.rect(15, 20, 2, 2, PAL.hot0); else q.rect(14, 20, 4, 1, PAL.hot1);
    ball(q, 15.5, 16, 1.8, 1.6, R.red, 0);
  }, bob + nod);
};
const lantern = npc((part, a, p) => {
  lanternBody(part, a.on ? 'on' : 'sleep', a.t, a.bob);
  if (a.on) { const s = [[24, 4], [6, 3], [25, 2], [7, 5]][a.t]; p.px(s[0], s[1], PAL.hot4); }
});
const lanternDoze: Painter = (p, f) => {
  p.ellipse(16, 38, 12, 1.6, 'rgba(20,12,18,0.45)');
  lanternBody((fn, dy = 0, dx = 0) => layer(p, fn, { grade: dimGrade, dy, dx }), f < 2 ? 'sleep' : 'awake', f % 2, f === 3 ? 1 : 0);
};

/** 門番オートマタ: 樽のようなボイラー胴、胸に大きな圧力計、門番の槍 */
const boiler = npc((part, a) => {
  const slump = a.on ? 0 : 2;
  // 足
  part((q) => { cylV(q, 9, 34, 5, 4, R.iron); cylV(q, 17, 34, 5, 4, R.iron); q.rect(8, 37, 7, 2, PAL.iron1).rect(16, 37, 7, 2, PAL.iron1).rect(8, 37, 7, 1, PAL.iron2).rect(16, 37, 7, 1, PAL.iron2); });
  // 槍（右手）
  part((q) => {
    q.rect(27, 6, 1, 32, PAL.wood2).rect(28, 6, 1, 32, PAL.wood0);
    q.sprite(25, 1, ['..ww..', '.wWWi.', '.wWii.', '.wWii.', 'yyyyyy', '.yYy..'], { w: PAL.iron3, W: PAL.iron2, i: PAL.iron1, y: PAL.brass2, Y: PAL.brass3 });
  }, a.on ? 0 : 3);
  // 胴
  part((q) => {
    ball(q, 15.5, 25, 11, 10.5, R.copper, 0.35);
    cylH(q, 5, 19, 22, 2, R.brass); cylH(q, 5, 31, 22, 2, R.brass);
    for (const x of [7, 12, 18, 23]) { q.px(x, 19, PAL.brass3); q.px(x, 31, PAL.brass3); }
    gauge(q, 15.5, 25.5, 5.4, a.on ? [-0.2, 0.2, 0.45, 0.1][a.t] : -1.2, a.on);
  }, a.bob + slump / 2);
  // 頭（リベット鉢・のぞき窓・煙突）
  part((q) => {
    cylV(q, 19, 3, 4, 7, R.iron); q.rect(18, 2, 6, 2, PAL.iron2).rect(18, 2, 6, 1, PAL.iron3).rect(19, 2, 4, 1, PAL.soot);
    ball(q, 15.5, 13.5, 8, 6.5, R.copper, 0.35);
    q.rect(7, 13, 18, 6, PAL.copper1); cylV(q, 7, 14, 18, 5, R.copper);
    cylH(q, 6, 9, 20, 2, R.brass);
    // のぞき窓
    q.rect(9, 12, 13, 5, PAL.iron0).rect(10, 13, 11, 3, PAL.ink);
    if (a.on) { for (const x of [11, 17]) { q.rect(x, 13, 3, 3, PAL.brass2).rect(x, 13, 2, 2, PAL.hot4).px(x, 13, PAL.white); } } else { for (const x of [11, 17]) q.rect(x, 15, 3, 1, '#4d4653'); }
    q.px(8, 16, PAL.brass3).px(23, 16, PAL.brass2);
  }, a.bob + slump);
  // 腕
  part((q) => { pipe(q, [[5, 22], [3, 27], [5, 31]], 4, R.iron); ball(q, 5, 32, 2.4, 2.4, R.brass, 0); }, a.bob + slump);
  part((q) => { pipe(q, [[26, 22], [28, 25], [27.5, 28]], 4, R.iron); ball(q, 27.5, 28.5, 2.4, 2.4, R.brass, 0); }, a.bob + slump);
});

/** 蒸気バルブ管理機: 頭に大きな赤いハンドル、配管の体、フランジのスカート */
const valve = npc((part, a) => {
  const slump = a.on ? 0 : 2;
  const lean = a.on ? 0 : -1;
  // スカート状のフランジ
  part((q) => {
    for (let j = 0; j < 9; j++) cylV(q, 11 - j * 0.6, 29 + j, 10 + j * 1.2, 1, R.teal);
    cylH(q, 5, 36, 22, 3, R.brass);
    for (const x of [7, 12, 18, 24]) q.px(x, 37, PAL.brass0);
  });
  // 胴のパイプ
  part((q) => {
    cylV(q, 12, 19, 8, 12, R.teal);
    cylH(q, 10, 19, 12, 3, R.brass); cylH(q, 10, 27, 12, 3, R.brass);
    // 胸の小ハンドル
    q.ellipse(15.5, 24.5, 2.4, 2.4, PAL.hot1).ellipse(15.5, 24.5, 1, 1, PAL.brass3);
  }, a.bob);
  // 腕（曲がったパイプ）
  const lift = a.on ? [0, -1, -1, 0][a.t] : 3;
  part((q) => { pipe(q, [[10, 21], [5, 22], [4, 27 + lift]], 4, R.copper); q.rect(1, 28 + lift, 6, 2, PAL.brass2).rect(1, 28 + lift, 6, 1, PAL.brass3); }, a.bob);
  part((q) => { pipe(q, [[21, 21], [26, 22], [27, 27 - (a.on ? lift + 4 : -3)]], 4, R.copper); const y = 28 - (a.on ? lift + 4 : -3); q.rect(24, y, 6, 2, PAL.brass2).rect(24, y, 6, 1, PAL.brass3); }, a.bob);
  // 頭
  part((q) => {
    cylV(q, 14, 16, 4, 4, R.brass);
    ball(q, 15.5, 13.5, 7.5, 6, R.teal, 0.3);
    q.rect(8, 13, 16, 2, PAL.brass1).rect(8, 13, 16, 1, PAL.brass2);
    // 目（まつげ付き）
    if (a.on) {
      for (const x of [11, 17]) { q.rect(x, 11, 4, 5, PAL.ink).rect(x + 1, 12, 2, 3, a.t === 3 ? PAL.brass2 : PAL.hot4).px(x + 1, 12, PAL.white); }
      q.px(10, 10, PAL.ink).px(21, 10, PAL.ink);
      q.rect(14, 17, 3, 1, PAL.hot2);
    } else { for (const x of [11, 17]) q.rect(x, 14, 4, 1, PAL.ink); }
  }, a.bob + slump, lean);
  // 頭のハンドル（回る）
  part((q) => {
    const cx = 15.5; const cy = 5.2;
    q.rect(14, 6, 4, 4, PAL.brass1).rect(14, 6, 1, 4, PAL.brass3);
    for (let i = 0; i < 64; i++) { const t = i / 64 * Math.PI * 2; const x = cx + Math.cos(t) * 10; const y = cy + Math.sin(t) * 3.6; q.px(x, y, Math.sin(t) < 0 ? '#ec6a4e' : PAL.hot1).px(x, y + 1, PAL.hot0); }
    const n = a.on ? a.t * Math.PI / 12 : 0.1;
    for (let k = 0; k < 3; k++) { const t = n + k * Math.PI / 3; q.line(cx + Math.cos(t) * 9, cy + Math.sin(t) * 3, cx - Math.cos(t) * 9, cy - Math.sin(t) * 3, PAL.hot1); }
    ball(q, cx, cy, 2.4, 1.8, R.brass, 0);
  }, a.bob + slump, lean);
});

/** 配電盤技師: 電球の頭、コイルの首、スイッチだらけの胴、細い手足 */
const spark = npc((part, a, p) => {
  const slump = a.on ? 0 : 2;
  part((q) => { q.rect(11, 33, 3, 5, PAL.iron1).rect(11, 33, 1, 5, PAL.iron2).rect(18, 33, 3, 5, PAL.iron1).rect(18, 33, 1, 5, PAL.iron2).rect(9, 37, 6, 2, PAL.soot).rect(9, 37, 6, 1, PAL.iron0).rect(17, 37, 6, 2, PAL.soot).rect(17, 37, 6, 1, PAL.iron0); });
  // 胴（配電盤）
  part((q) => {
    plate(q, 8, 21, 16, 13, R.iron, 1);
    q.rect(10, 23, 12, 9, PAL.iron0);
    // ナイフスイッチ3本と表示灯
    for (let i = 0; i < 3; i++) { const x = 11 + i * 4; q.rect(x, 24, 2, 5, PAL.brass0).rect(x, a.on && (a.t + i) % 2 === 0 ? 24 : 26, 2, 3, PAL.brass3); q.px(x, 30, a.on ? [PAL.hot2, PAL.volt, PAL.ok][i] : PAL.soot).px(x + 1, 30, a.on ? [PAL.hot3, PAL.white, PAL.ok][i] : PAL.soot); }
    rivet(q, 8, 21); rivet(q, 22, 21); rivet(q, 8, 32); rivet(q, 22, 32);
  }, a.bob);
  // 肩のコイル
  for (const [x, s] of [[4, 0], [24, 1]] as const) part((q) => {
    for (let i = 0; i < 4; i++) q.rect(x, 16 + i * 2, 4, 1, PAL.copper3).rect(x, 17 + i * 2, 4, 1, PAL.copper0);
    ball(q, x + 1.5, 14.5, 2, 2, R.brass, 0); void s;
  }, a.bob);
  // 腕
  const wave = a.on ? [0, -1, -2, -1][a.t] : 0;
  part((q) => { q.line(6, 24, 4, 28, PAL.iron2).line(5, 24, 3, 28, PAL.iron1).line(4, 28, 5, 32, PAL.iron2).line(3, 28, 4, 32, PAL.iron1); q.rect(3, 32, 4, 3, PAL.copper2).px(3, 32, PAL.copper3); }, a.bob);
  part((q) => {
    if (a.on) { q.line(25, 24, 28, 21, PAL.iron2).line(25, 25, 28, 22, PAL.iron1).line(28, 21, 28, 16 + wave, PAL.iron2).line(29, 21, 29, 16 + wave, PAL.iron1); q.rect(27, 12 + wave, 4, 4, PAL.copper2).px(27, 12 + wave, PAL.copper3); } else { q.line(25, 24, 27, 28, PAL.iron2).line(26, 24, 28, 28, PAL.iron1).line(27, 28, 26, 32, PAL.iron2).line(28, 28, 27, 32, PAL.iron1); q.rect(25, 32, 4, 3, PAL.copper2).px(25, 32, PAL.copper3); }
  }, a.bob);
  // 首と口金
  part((q) => { for (let i = 0; i < 3; i++) q.rect(12, 16 + i * 2, 8, 1, PAL.brass3).rect(12, 17 + i * 2, 8, 1, PAL.brass0); }, a.bob + slump / 2);
  // 電球の頭
  part((q) => {
    const g = a.on ? ['#c98a2c', '#f0b93c', PAL.volt, '#fff3b0', PAL.white] : ['#4c6a72', '#67909a', '#86b3b8', '#a9cfd0', '#cfe8e6'];
    ball(q, 15.5, 8.5, 8, 7.5, g, 0.3);
    q.rect(12, 14, 8, 2, g[1]);
    q.rect(10, 4, 2, 3, PAL.white).px(12, 3, PAL.white);
    // 顔
    if (a.on) {
      q.rect(12, 7, 2, 3, PAL.ink).rect(18, 7, 2, 3, PAL.ink).px(12, 7, PAL.white).px(18, 7, PAL.white);
      q.rect(11, 5, 3, 1, PAL.ink).rect(18, 4, 3, 1, PAL.ink); // 片方だけ上がった得意げな眉
      q.rect(12, 11, 8, 1, PAL.ink).rect(13, 12, 6, 1, PAL.white).rect(13, 13, 6, 1, PAL.ink);
    } else {
      q.rect(11, 9, 3, 1, PAL.ink).rect(18, 9, 3, 1, PAL.ink).rect(15, 12, 2, 1, PAL.ink);
      q.line(20, 2, 18, 4, PAL.ink).line(18, 4, 20, 6, PAL.ink).px(17, 4, PAL.ink); // ガラスのひび
    }
  }, a.bob + slump);
  // 放電
  if (a.on && a.t % 2 === 1) {
    const y = 14 + a.bob;
    const zig: [number, number][] = a.t === 1 ? [[5, y - 3], [3, y - 6], [6, y - 8], [4, y - 11]] : [[26, y - 3], [28, y - 5], [25, y - 8], [27, y - 10]];
    for (let i = 0; i + 1 < zig.length; i++) p.line(zig[i][0], zig[i][1], zig[i + 1][0], zig[i + 1][1], PAL.volt);
    p.px(zig[3][0], zig[3][1], PAL.white);
  } else if (!a.on) p.px(26, 11, PAL.volt).px(27, 10, '#c98a2c');
});

/** 時計塔の歯車番: 文字盤の顔、針の口ひげ、振り子の入った木箱の体、杖 */
const clock = npc((part, a) => {
  const slump = a.on ? 0 : 2;
  // 背中の歯車
  part((q) => gear(q, 24, 25, 6, 8, a.on ? a.t * Math.PI / 16 : 0, R.brass, 2), a.bob);
  // 杖
  part((q) => { q.rect(3, 20, 1, 19, PAL.wood2).rect(4, 20, 1, 19, PAL.wood0); q.rect(2, 18, 4, 2, PAL.brass2).rect(2, 18, 4, 1, PAL.brass3); });
  // 木箱の胴
  part((q) => {
    plate(q, 8, 20, 16, 17, R.wood, 2);
    q.rect(7, 36, 18, 3, PAL.wood1).rect(7, 36, 18, 1, PAL.wood2).rect(7, 38, 18, 1, PAL.wood0);
    q.rect(11, 22, 10, 13, PAL.wood0).rect(12, 23, 8, 11, '#2a2530');
    // 振り子
    const sw = a.on ? [-2, 0, 2, 0][a.t] : 0;
    q.line(16, 23, 16 + sw, 30, PAL.brass1); ball(q, 15.5 + sw, 31, 2, 2, R.brass, 0);
    q.px(13, 24, PAL.glass3).px(13, 25, PAL.glass2);
  });
  // 腕
  part((q) => { pipe(q, [[8, 23], [5, 23], [4, 21]], 3, R.wood); ball(q, 3.5, 21, 1.8, 1.8, R.brass, 0); });
  // 頭（文字盤）
  part((q) => {
    // 屋根飾り
    q.sprite(11, 0, ['....yy....', '...yYYy...', '..wwwwwu..', '.wwwwwwuu.'], { y: PAL.brass2, Y: PAL.brass3, w: PAL.wood2, u: PAL.wood1 });
    ball(q, 15.5, 12, 9, 9, R.brass, 0.2);
    q.ellipse(15.5, 12, 7.4, 7.4, a.on ? PAL.cream : '#b0a48e');
    q.ellipse(15.5, 12.8, 6.6, 6.4, a.on ? '#fffaf0' : '#bdb19b');
    // 目盛り
    for (let i = 0; i < 12; i++) { const t = i / 12 * Math.PI * 2; q.px(15.5 + Math.cos(t) * 6.6, 12 + Math.sin(t) * 6.6, i % 3 === 0 ? PAL.hot1 : PAL.wood1); }
    // 目
    if (a.on) { for (const x of [12, 18]) q.rect(x, 9, 2, a.t === 2 ? 1 : 3, PAL.ink); q.rect(11, 7, 3, 1, PAL.iron2).rect(18, 7, 3, 1, PAL.iron2); } else q.rect(11, 11, 3, 1, PAL.ink).rect(18, 11, 3, 1, PAL.ink);
    // 針の口ひげ（8時20分）
    const d = a.on ? [0, 1, 0, 1][a.t] : 2;
    q.line(15, 13, 10, 15 + d, PAL.ink).line(16, 13, 21, 15 + d, PAL.ink).line(15, 14, 11, 16 + d, PAL.iron1).line(16, 14, 20, 16 + d, PAL.iron1);
    q.rect(15, 12, 2, 2, PAL.brass2).px(15, 12, PAL.brass3);
  }, a.bob + slump);
});

/** 溶鉱炉の火夫: 腹に炉口、広い肩、小さな頭、石炭シャベル */
const furnace = npc((part, a, p) => {
  const slump = a.on ? 0 : 2;
  // 背中の煙突
  part((q) => { cylV(q, 4, 3, 5, 14, R.soot); q.rect(3, 2, 7, 2, PAL.iron1).rect(3, 2, 7, 1, PAL.iron2); });
  part((q) => { q.rect(6, 35, 7, 4, PAL.soot).rect(6, 35, 7, 1, PAL.iron1).rect(19, 35, 7, 4, PAL.soot).rect(19, 35, 7, 1, PAL.iron1); });
  // 胴（レンガの炉）
  part((q) => {
    const w = [20, 24, 26, 26, 26, 26, 26, 26, 26, 26, 26, 26, 26, 26, 26, 26, 25, 24, 24, 22];
    w.forEach((n, j) => q.rect(16 - n / 2, 17 + j, n, 1, PAL.brick1));
    for (let j = 0; j < 20; j += 3) {
      q.rect(3, 19 + j, 26, 1, PAL.brick0);
      for (let i = 0; i < 6; i++) q.rect(4 + i * 5 + (j % 2 ? 2 : 0), 17 + j, 1, 2, PAL.brick0);
    }
    q.rect(4, 18, 2, 16, PAL.brick2).rect(27, 20, 1, 14, PAL.brick0).rect(26, 19, 1, 15, PAL.brick0);
    q.rect(6, 17, 18, 1, PAL.brick2);
    // 炉口
    q.ellipse(15.5, 27, 8, 7, PAL.iron0).ellipse(15.5, 27, 7, 6, PAL.iron2).ellipse(15.8, 27.4, 6.6, 5.6, PAL.iron1).ellipse(15.5, 27.4, 5.6, 4.8, a.on ? PAL.hot0 : '#120e14');
    if (a.on) {
      const h = [[3, 5, 7, 5, 6, 4, 3], [4, 6, 5, 7, 5, 5, 3], [3, 4, 6, 7, 7, 5, 4], [4, 5, 7, 6, 5, 6, 3]][a.t];
      h.forEach((n, i) => { const x = 12 + i; q.rect(x, 32 - n, 1, n, PAL.hot2); if (n > 3) q.rect(x, 34 - n, 1, n - 2, PAL.hot3); if (n > 5) q.rect(x, 35 - n + 1, 1, n - 4, PAL.hot4); });
      q.rect(11, 31, 9, 1, PAL.hot3);
    } else q.rect(12, 30, 7, 2, '#5a5560').rect(13, 29, 4, 1, '#6d6771');
    // 格子
    for (const x of [12, 15, 18]) q.rect(x, 22, 1, 11, PAL.iron0);
    q.rect(9, 21, 1, 1, PAL.brass3).rect(22, 21, 1, 1, PAL.brass3).rect(9, 33, 1, 1, PAL.brass3).rect(22, 33, 1, 1, PAL.brass3);
  }, a.bob);
  // 頭（肩に埋まった鉄かぶと）
  part((q) => {
    ball(q, 16, 13, 6.5, 6, R.soot, 0.3);
    cylH(q, 8, 11, 16, 2, R.iron); // つば
    q.rect(10, 13, 12, 4, PAL.ink);
    if (a.on) { q.rect(11, 14, 4, 2, PAL.hot2).rect(18, 14, 4, 2, PAL.hot2).rect(12, 14, 2, 1, PAL.hot4).rect(19, 14, 2, 1, PAL.hot4); } else q.rect(11, 15, 4, 1, '#4d4653').rect(18, 15, 4, 1, '#4d4653');
    // 鉄のあごひげ
    q.rect(11, 17, 11, 3, PAL.iron1); for (let i = 0; i < 6; i++) q.rect(11 + i * 2, 17, 1, 3 + (i % 2), PAL.iron2);
  }, a.bob + slump);
  // 腕とシャベル
  part((q) => { q.rect(2, 20, 1, 15, PAL.wood2).rect(3, 20, 1, 15, PAL.wood0); q.rect(0, 33, 6, 5, PAL.iron2).rect(0, 33, 6, 1, PAL.iron3).rect(5, 34, 1, 4, PAL.iron1).rect(1, 38, 4, 1, PAL.iron1); }, a.on ? 0 : 1);
  part((q) => { ball(q, 4, 20, 3.8, 3.8, R.soot, 0.2); pipe(q, [[4, 22], [3, 27]], 5, R.soot); ball(q, 3, 28.5, 2.8, 2.6, R.copper, 0.2); }, a.bob);
  part((q) => { ball(q, 27.5, 20, 3.8, 3.8, R.soot, 0.2); pipe(q, [[28, 22], [28.5, 28]], 5, R.soot); ball(q, 28.5, 30, 2.8, 2.8, R.copper, 0.2); }, a.bob);
  if (a.on) { const s = [[6, 1], [5, 0], [7, 0], [6, 0]][a.t]; p.px(s[0], s[1], PAL.steam); }
});

export const npcPainters: Record<string, Painter> = {
  npc_lantern: lantern, npc_lantern_doze: lanternDoze, npc_boiler: boiler, npc_valve: valve, npc_spark: spark, npc_clock: clock, npc_furnace: furnace,
};
