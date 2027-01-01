import { PAL } from '../palette';
import type { Painter, PixelCanvas } from '../pixelCanvas';
import { R, ball, bayer, brokenGrade, cylH, cylV, gauge, layer, pipe, plate, poly, rivet, tone, type Ramp } from './kit';

type Mood = 'idle' | 'attack' | 'hurt' | 'calm' | 'dormant';
const ARM: Ramp = ['#2a2831', '#45434f', '#64636f', '#8b8b94', '#b3b3b8'];

function flame(q: PixelCanvas, x: number, y: number, w: number, h: number, seed: number): void {
  for (let i = 0; i < w; i++) {
    const n = h * (0.55 + 0.45 * Math.abs(Math.sin(i * 1.7 + seed * 2.1))) * (1 - Math.abs((i + 0.5) / w - 0.5) * 1.1);
    q.rect(x + i, y - n, 1, n, PAL.hot2);
    if (n > 3) q.rect(x + i, y - n * 0.66, 1, n * 0.66, PAL.hot3);
    if (n > 5) q.rect(x + i, y - n * 0.36, 1, n * 0.36, PAL.hot4);
  }
}

/** 胸の炉心 */
function core(q: PixelCanvas, cx: number, cy: number, r: number, mood: Mood, t: number): void {
  ball(q, cx, cy, r + 4, r + 4, R.brass, 0.1);
  for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; q.rect(cx + Math.cos(a) * (r + 2.4) - 0.5, cy + Math.sin(a) * (r + 2.4) - 0.5, 2, 2, PAL.brass0).px(cx + Math.cos(a) * (r + 2.4) - 0.5, cy + Math.sin(a) * (r + 2.4) - 0.5, PAL.brass3); }
  q.ellipse(cx, cy, r + 0.6, r + 0.6, PAL.ink);
  const calm = mood === 'calm';
  const ramp: Ramp = mood === 'dormant' ? ['#1c171f', '#241e26', '#332a33'] : calm ? ['#7c4a1e', '#c2703f', '#e8a067', '#f7dc86', '#fff3c4'] : mood === 'hurt' ? [PAL.hot0, PAL.hot0, PAL.hot1, PAL.hot2] : [PAL.hot0, PAL.hot1, PAL.hot2, PAL.hot3, PAL.hot4];
  const boost = mood === 'attack' ? 0.32 : mood === 'idle' ? t * 0.08 : 0;
  for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) { const d = Math.hypot(x, y) / r; if (d <= 1) q.px(cx + x, cy + y, tone(ramp, Math.min(0.99, 1 - d * 0.85 + boost), x + 64, y + 64, 0.8)); }
  if (mood === 'attack') q.ellipse(cx, cy, r * 0.45, r * 0.45, PAL.white);
  // 炉の格子
  for (const x of [-0.5, 0, 0.5]) q.rect(cx + x * r - 0.5, cy - r * 0.9 + Math.abs(x) * 4, 2, r * 1.8 - Math.abs(x) * 8, PAL.iron0);
  q.rect(cx - r + 1, cy, r * 2 - 1, 2, PAL.iron0);
}

/** 熱で赤く照り返す */
function heat(q: PixelCanvas, cx: number, cy: number, rad: number): void {
  const im = q.ctx.getImageData(0, 0, q.w, q.h); const d = im.data;
  for (let y = 0; y < q.h; y++) for (let x = 0; x < q.w; x++) {
    const i = (y * q.w + x) * 4;
    if (!d[i + 3]) continue;
    const k = 1 - Math.hypot(x - cx, y - cy) / rad + bayer(x, y) * 0.3;
    if (k > 0.3) { const s = k > 0.6 ? 0.42 : 0.22; d[i] = Math.min(255, d[i] + (255 - d[i]) * s); d[i + 1] = d[i + 1] * (1 - s * 0.35); d[i + 2] = d[i + 2] * (1 - s * 0.7); }
  }
  q.ctx.putImageData(im, 0, 0);
}

function head(q: PixelCanvas, cx: number, cy: number, mood: Mood): void {
  ball(q, cx, cy, 15, 13, ARM, 0.25);
  cylV(q, cx - 15, cy, 31, 11, R.iron);
  cylH(q, cx - 16, cy - 5, 33, 3, R.brass); for (const x of [-12, 0, 12]) rivet(q, cx + x, cy - 5);
  // とさか
  plate(q, cx - 2, cy - 15, 5, 11, R.brass, 2); q.rect(cx - 1, cy - 13, 1, 8, PAL.brass3);
  q.rect(cx - 12, cy - 1, 25, 8, PAL.ink);
  const e = (f: (s: 1 | -1) => void) => { f(-1); f(1); };
  if (mood === 'idle' || mood === 'attack') e((s) => {
    const X = (n: number) => cx + 0.5 + s * n;
    poly(q, [[X(11), cy - 1], [X(3), cy + 3], [X(4), cy + 6], [X(10), cy + 5]], PAL.hot2);
    q.rect(cx + (s < 0 ? -8 : 6), cy + 2, 3, 2, mood === 'attack' ? PAL.white : PAL.hot4);
  });
  if (mood === 'hurt') e((s) => { const x = cx + (s < 0 ? -9 : 5); for (let i = 0; i < 5; i++) q.px(x + i, cy + 1 + i, PAL.hot3).px(x + 4 - i, cy + 1 + i, PAL.hot3); });
  if (mood === 'calm') e((s) => { const x = cx + (s < 0 ? -10 : 4); for (let i = 0; i < 7; i++) q.rect(x + i, cy + 1 + Math.abs(i - 3), 1, 2, PAL.hot4); });
  if (mood === 'dormant') e((s) => { q.rect(cx + (s < 0 ? -9 : 4), cy + 4, 6, 1, '#4d4653'); });
  // あご
  const open = mood === 'attack' ? 6 : mood === 'hurt' ? 3 : mood === 'idle' ? 1 : 0;
  if (open) { q.rect(cx - 10, cy + 8, 21, open + 3, PAL.hot0).rect(cx - 9, cy + 9, 19, open + 1, PAL.hot2); if (open > 4) q.rect(cx - 6, cy + 10, 13, 3, PAL.hot4); }
  for (let i = 0; i < 6; i++) q.rect(cx - 10 + i * 3.6, cy + 8, 2, 2, PAL.iron3);
  plate(q, cx - 11, cy + 10 + open, 23, 6, R.iron, 1);
  for (let i = 0; i < 5; i++) q.rect(cx - 8 + i * 3.6, cy + 9 + open, 2, 2, PAL.iron2);
  rivet(q, cx - 9, cy + 12 + open); rivet(q, cx + 8, cy + 12 + open);
}

function chimney(q: PixelCanvas, x: number, y: number, w: number, h: number, hot: boolean): void {
  cylV(q, x, y, w, h, R.iron);
  cylH(q, x - 2, y, w + 4, 4, ARM); q.rect(x, y, w, 1, hot ? PAL.hot3 : PAL.soot);
  cylH(q, x - 1, y + h * 0.45, w + 2, 3, R.brass);
}
/** up=true は振り上げた拳（腕輪が下、指が上） */
function fist(q: PixelCanvas, cx: number, cy: number, up = false): void {
  ball(q, cx, cy, 11, 9.5, ARM, 0.25);
  cylH(q, cx - 10, up ? cy + 6 : cy - 10, 20, 5, R.brass);
  for (let i = 0; i < 4; i++) { const x = cx - 9 + i * 5; ball(q, x + 1.5, up ? cy - 6 : cy + 5, 2.8, 3.6, ARM, 0); q.rect(x + 4, up ? cy - 8 : cy + 1, 1, 7, PAL.ink); }
}

const MOODS: Mood[] = ['idle', 'idle', 'attack', 'hurt', 'calm'];
const giant: Painter = (p, f) => {
  const mood = MOODS[f];
  const t = f === 1 ? 1 : 0;
  const angry = mood === 'idle' || mood === 'attack';
  const bob = t + (mood === 'calm' ? 4 : 0);
  const dx = mood === 'hurt' ? 4 : 0;
  const tint = mood === 'calm' ? undefined : mood;
  p.ellipse(64, 116, 58, 3.6, 'rgba(12,8,12,0.5)');
  const part = (fn: (q: PixelCanvas) => void, ox = 0, oy = 0, warm = angry) => layer(p, (q) => { fn(q); if (warm && tint) heat(q, 64, 70, mood === 'attack' ? 78 : 60); }, { dx: dx + ox, dy: bob + oy });

  // 背中の煙突4本と蒸気の配管
  part((q) => { chimney(q, 25, 12, 9, 34, angry); chimney(q, 94, 12, 9, 34, angry); });
  part((q) => { chimney(q, 38, 4, 7, 34, angry); chimney(q, 83, 4, 7, 34, angry); });
  if (angry) layer(p, (q) => { for (const [x, y, w] of [[25, 12, 9], [94, 12, 9], [38, 4, 7], [83, 4, 7]]) flame(q, x, y + 1, w, mood === 'attack' ? 12 : 7, t + x); }, { outline: null, dy: bob });
  // 脚・腰
  layer(p, (q) => {
    for (const x of [38, 72]) { cylV(q, x, 96, 18, 18, R.iron); cylH(q, x - 1, 98, 20, 4, R.brass); q.rect(x - 4, 110, 26, 7, PAL.iron1).rect(x - 4, 110, 26, 2, PAL.iron3).rect(x - 4, 115, 26, 2, PAL.iron0); for (let i = 0; i < 4; i++) q.rect(x - 1 + i * 6, 112, 1, 4, PAL.iron0); }
  });
  // 胴
  part((q) => {
    ball(q, 64, 66, 36, 35, ARM, 0.25);
    q.rect(42, 92, 44, 9, PAL.iron1); cylH(q, 40, 90, 48, 6, R.copper); for (let x = 43; x < 86; x += 8) rivet(q, x, 92);
    // 装甲板の継ぎ目
    for (const s of [-1, 1]) { q.line(64 + s * 20, 40, 64 + s * 27, 62, ARM[0]).line(64 + s * 27, 62, 64 + s * 22, 88, ARM[0]); if (angry) q.line(64 + s * 21, 46, 64 + s * 27, 62, PAL.hot1).line(64 + s * 27, 62, 64 + s * 24, 78, PAL.hot2); }
    for (const [x, y] of [[36, 54], [33, 66], [36, 78], [91, 54], [94, 66], [91, 78]]) rivet(q, x, y);
    core(q, 64, 68, 14, mood, t);
    // 圧力計2つ
    gauge(q, 43, 52, 5.4, mood === 'calm' ? -0.4 : mood === 'attack' ? 1 : 0.75 + t * 0.2, true);
    gauge(q, 85, 52, 5.4, mood === 'calm' ? -0.3 : mood === 'attack' ? 1.1 : 0.85 - t * 0.2, true);
    pipe(q, [[43, 58], [42, 74], [48, 86]], 4, R.copper); pipe(q, [[85, 58], [86, 74], [80, 86]], 4, R.copper);
  });
  // 頭
  part((q) => head(q, 64, 28, mood), mood === 'hurt' ? 3 : 0, mood === 'calm' ? 3 : mood === 'hurt' ? -1 : 0);
  // 腕
  const shoulder = (q: PixelCanvas, x: number) => { ball(q, x, 44, 14, 12.5, ARM, 0.25); cylH(q, x - 12, 47, 25, 4, R.copper); for (const d of [-9, -1, 7]) rivet(q, x + d, 48); };
  const hands: [number, number][] = mood === 'attack' ? [[13, 25], [115, 25]] : mood === 'hurt' ? [[12, 74], [110, 64]] : mood === 'calm' ? [[22, 100], [106, 100]] : [[14, 92 - t], [114, 92 + t]];
  hands.forEach(([hx, hy], i) => {
    const sx = i ? 101 : 27; const out = i ? 1 : -1;
    const ex = mood === 'attack' ? sx + out * 9 : (sx + hx) / 2 + out * 4; const ey = mood === 'attack' ? 56 : (44 + hy) / 2 + 2;
    part((q) => { pipe(q, [[sx, 48], [ex, ey], [hx, hy - (mood === 'attack' ? -10 : 8)]], 11, R.iron); ball(q, ex, ey, 6, 6, R.copper, 0.2); });
    part((q) => fist(q, hx, hy, mood === 'attack'));
    part((q) => shoulder(q, sx));
  });
  if (mood === 'hurt') {
    for (const [x, y, s] of [[50, 50, 5], [82, 82, 4], [92, 34, 4], [40, 88, 3]]) { p.rect(x - s, y, s * 2 + 1, 1, PAL.volt).rect(x, y - s, 1, s * 2 + 1, PAL.volt).rect(x - 1, y - 1, 3, 3, PAL.white); }
    layer(p, (q) => { q.line(56, 48, 61, 54, PAL.ink).line(61, 54, 58, 58, PAL.ink).line(76, 82, 82, 88, PAL.ink); }, { outline: null, dx });
  }
  if (mood === 'calm') layer(p, (q) => { for (const [x, y, r] of [[29, 10, 4], [34, 5, 3], [98, 11, 4], [103, 5, 3], [41, 4, 3], [87, 3, 3]]) { q.ellipse(x, y, r, r * 0.9, PAL.steam); q.ellipse(x - 1, y - 1, r * 0.5, r * 0.5, PAL.white); } }, { outline: '#a59da0' });
};

/** 大ボイラーの間にうずくまる姿（64x72） */
const giantTown: Painter = (p, f) => {
  const on = f === 1;
  const mood: Mood = on ? 'idle' : 'dormant';
  p.ellipse(32, 69, 30, 2.6, 'rgba(12,8,12,0.5)');
  const part = (fn: (q: PixelCanvas) => void) => layer(p, (q) => { fn(q); if (on) heat(q, 32, 46, 34); }, { grade: on ? undefined : brokenGrade });
  part((q) => { for (const [x, y] of [[10, 9], [48, 9]]) chimney(q, x, y, 6, 22, on); });
  if (on) layer(p, (q) => { flame(q, 10, 10, 6, 7, 1); flame(q, 48, 10, 6, 7, 2); }, { outline: null });
  part((q) => { ball(q, 32, 46, 22, 21, ARM, 0.25); cylH(q, 14, 60, 36, 4, R.copper); q.rect(16, 64, 13, 6, PAL.iron1).rect(16, 64, 13, 1, PAL.iron3).rect(35, 64, 13, 6, PAL.iron1).rect(35, 64, 13, 1, PAL.iron3); core(q, 32, 47, 8, mood, 1); gauge(q, 19, 37, 3.6, on ? 0.9 : -1.1, on); gauge(q, 45, 37, 3.6, on ? 1 : -1, on); });
  part((q) => {
    const cy = 21;
    ball(q, 32, cy, 10.5, 9, ARM, 0.2); cylV(q, 22, cy, 21, 8, R.iron); cylH(q, 21, cy - 4, 23, 2, R.brass); plate(q, 31, cy - 11, 3, 8, R.brass, 2);
    q.rect(24, cy, 17, 5, PAL.ink);
    if (on) { poly(q, [[25, cy], [31, cy + 3], [30, cy + 5], [26, cy + 4]], PAL.hot2); poly(q, [[40, cy], [34, cy + 3], [35, cy + 5], [39, cy + 4]], PAL.hot2); q.rect(27, cy + 2, 2, 1, PAL.hot4).rect(36, cy + 2, 2, 1, PAL.hot4); } else q.rect(26, cy + 3, 4, 1, '#4d4653').rect(35, cy + 3, 4, 1, '#4d4653');
    q.rect(24, cy + 7, 17, 5, PAL.iron1).rect(24, cy + 7, 17, 1, on ? PAL.hot2 : PAL.ink); for (let i = 0; i < 4; i++) q.rect(26 + i * 4, cy + 6, 2, 3, PAL.iron3);
  });
  for (const s of [-1, 1]) {
    const X = (n: number) => 32 + s * n;
    part((q) => { pipe(q, [[X(21), 36], [X(25), 48], [X(23), 57]], 7, R.iron); });
    part((q) => { ball(q, X(23), 62, 7, 6, ARM, 0.2); cylH(q, X(23) - 6, 55, 12, 3, R.brass); for (let i = 0; i < 3; i++) q.rect(X(23) - 4 + i * 4, 63, 1, 4, PAL.ink); });
    part((q) => { ball(q, X(20), 33, 8, 7, ARM, 0.2); cylH(q, X(20) - 7, 35, 15, 2, R.copper); });
  }
};

export const bossPainters: Record<string, Painter> = { boss_giant: giant, boss_town: giantTown };
