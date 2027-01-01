// 効果音と、会話のピポピポ音。1つの音 = 部品(Kit)を何回か鳴らすだけの短い関数。
import type { VoiceId } from '../types';
import type { SfxKey } from './index';
import type { Kit, NoiseOpts, ToneOpts } from './synth';

export interface Sfx {
  tone(o: ToneOpts): void;
  noise(o: NoiseOpts): void;
  metal(o: { f: number; d: number; v: number; at?: number; bright?: number }): void;
}
/** pitch（倍率）と level（音量の倍率）を全部品に掛けてから鳴らす */
export function sfxContext(kit: Kit, t: number, out: AudioNode, pitch = 1, level = 1): Sfx {
  const f = (x: number | [number, number]): number | [number, number] => (Array.isArray(x) ? [x[0] * pitch, x[1] * pitch] : x * pitch);
  return {
    tone: (o) => kit.tone(t, { ...o, f: f(o.f), v: o.v * level }, out),
    noise: (o) => kit.noise(t, { ...o, f: f(o.f), v: o.v * level }, out),
    metal: (o) => kit.metal(t, { ...o, f: o.f * pitch, v: o.v * level }, out),
  };
}
/** 音を順に並べる（ファンファーレ用） */
const run = (s: Sfx, notes: number[], gap: number, o: Omit<ToneOpts, 'f' | 'at'>, at = 0): void =>
  notes.forEach((f, i) => s.tone({ ...o, f, at: at + i * gap }));
const N = { D4: 293.7, E4: 329.6, Fs4: 370, G4: 392, A4: 440, B4: 493.9, D5: 587.3, E5: 659.3, Fs5: 740, G5: 784, A5: 880, B5: 987.8, D6: 1174.7, Fs6: 1480, A6: 1760 };

export const SFX: Record<SfxKey, (s: Sfx) => void> = {
  // ---- UI: 小さな金属スイッチ
  cursor: (s) => { s.tone({ type: 'square', f: 880, d: 0.035, v: 0.2, lp: 3500 }); s.noise({ f: 3800, q: 2, d: 0.012, v: 0.25 }); },
  confirm: (s) => { s.tone({ type: 'pulse25', f: N.A5, d: 0.06, v: 0.28 }); s.tone({ type: 'pulse25', f: N.D6, d: 0.12, v: 0.28, at: 0.055 }); s.noise({ f: 3000, q: 2, d: 0.02, v: 0.3 }); },
  cancel: (s) => { s.tone({ type: 'pulse25', f: [520, 330], d: 0.11, v: 0.28 }); s.noise({ f: 1800, d: 0.03, v: 0.25 }); },
  error: (s) => { s.tone({ type: 'square', f: 155, d: 0.09, v: 0.35, lp: 1400 }); s.tone({ type: 'square', f: 130, d: 0.16, v: 0.35, at: 0.11, lp: 1400 }); },
  pause: (s) => { s.metal({ f: 760, d: 0.12, v: 0.3 }); s.tone({ f: [660, 440], d: 0.16, v: 0.25, at: 0.05 }); },

  // ---- 街
  step: (s) => { s.noise({ f: 950, q: 1.2, d: 0.035, v: 0.24 }); s.tone({ f: [130, 80], d: 0.04, v: 0.2 }); },
  interact: (s) => { s.metal({ f: 980, d: 0.07, v: 0.3 }); s.tone({ type: 'triangle', f: [520, 700], d: 0.08, v: 0.3, at: 0.03 }); },
  steam: (s) => { s.noise({ f: [3400, 6200], q: 0.5, d: 0.1, v: 0.45, a: 0.02 }); s.noise({ f: [6200, 2000], q: 0.5, d: 0.75, v: 0.6, a: 0.02, at: 0.06 }); },
  repair: (s) => {
    // カチャン、ガコン、そしてプシュー。最後に灯がともる
    s.metal({ f: 1300, d: 0.09, v: 0.4 }); s.metal({ f: 1700, d: 0.09, v: 0.4, at: 0.13 });
    s.tone({ f: [170, 58], d: 0.3, v: 0.75, at: 0.32 }); s.metal({ f: 330, d: 0.35, v: 0.45, at: 0.32 });
    s.noise({ f: [7000, 1800], q: 0.5, d: 1.1, v: 0.62, a: 0.03, at: 0.42 });
    run(s, [N.A4, N.D5, N.E5, N.Fs5], 0.09, { type: 'triangle', d: 0.4, v: 0.3 }, 0.75);
  },
  gate: (s) => {
    s.tone({ type: 'sawtooth', f: [62, 48], d: 1.3, v: 0.4, a: 0.1, hold: 0.7, lp: 500 });
    for (let i = 0; i < 7; i++) s.metal({ f: 380 - i * 12, d: 0.09, v: 0.3, at: 0.08 + i * 0.17 });
    s.tone({ f: [120, 40], d: 0.45, v: 0.85, at: 1.32 }); s.metal({ f: 220, d: 0.5, v: 0.5, at: 1.32 });
    s.noise({ f: [4200, 1500], q: 0.5, d: 0.6, v: 0.35, at: 1.38 });
  },
  rumble: (s) => {
    s.noise({ type: 'lowpass', f: [160, 90], q: 1, d: 1.8, v: 1.5, a: 0.35, hold: 0.6 });
    s.tone({ f: [44, 36], d: 1.8, v: 0.55, a: 0.3, hold: 0.6 }); s.tone({ type: 'sawtooth', f: [55, 47], d: 1.7, v: 0.22, a: 0.3, hold: 0.5, lp: 320 });
  },
  whistle: (s) => {
    for (const [f, v] of [[587, 0.3], [740, 0.26], [880, 0.2]] as const) s.tone({ type: 'pulse25', f: [f * 0.94, f], d: 0.42, v, a: 0.03, lp: 2600 });
    s.noise({ f: [2600, 3400], q: 0.8, d: 0.4, v: 0.3, a: 0.02 });
  },
  lamp: (s) => { s.noise({ f: 5200, q: 3, d: 0.03, v: 0.3 }); s.tone({ type: 'triangle', f: [700, 1400], d: 0.09, v: 0.22 }); s.tone({ f: N.Fs6, d: 0.5, v: 0.14, at: 0.07 }); },

  // ---- パズル
  move: (s) => { s.noise({ f: 2300, q: 2.5, d: 0.018, v: 0.3 }); s.tone({ type: 'square', f: 420, d: 0.02, v: 0.12, lp: 2000 }); },
  rotate: (s) => { s.metal({ f: 1150, d: 0.05, v: 0.24 }); s.metal({ f: 1500, d: 0.04, v: 0.18, at: 0.032 }); },
  switch: (s) => { s.noise({ f: [2500, 5200], q: 1, d: 0.06, v: 0.28 }); s.tone({ type: 'pulse25', f: 620, d: 0.04, v: 0.22 }); s.tone({ type: 'pulse25', f: 930, d: 0.07, v: 0.22, at: 0.04 }); },
  /** 自然に着地: カチャ、と座る */
  land: (s) => { s.tone({ f: [190, 110], d: 0.08, v: 0.42 }); s.metal({ f: 820, d: 0.06, v: 0.22 }); },
  /** ハードドロップ: ガコン！と打ち込む */
  harddrop: (s) => {
    s.noise({ f: [5000, 900], q: 0.7, d: 0.05, v: 0.45 }); s.tone({ f: [240, 46], d: 0.24, v: 1.0, at: 0.02 });
    s.metal({ f: 410, d: 0.17, v: 0.5, at: 0.02 }); s.noise({ f: 380, d: 0.09, v: 0.7, at: 0.02 }); s.noise({ f: 4800, q: 0.6, d: 0.14, v: 0.14, at: 0.07 });
  },
  retry: (s) => { s.tone({ type: 'pulse25', f: [700, 210], d: 0.26, v: 0.24 }); for (let i = 0; i < 4; i++) s.metal({ f: 900 - i * 130, d: 0.06, v: 0.26, at: i * 0.055 }); s.noise({ f: [4200, 1600], d: 0.3, v: 0.25, at: 0.12 }); },
  clear: (s) => {
    run(s, [N.A4, N.D5, N.E5, N.Fs5], 0.085, { type: 'pulse25', d: 0.13, v: 0.27 });
    s.tone({ type: 'pulse25', f: N.A5, d: 0.5, v: 0.28, at: 0.34 }); s.tone({ type: 'triangle', f: N.D5, d: 0.5, v: 0.3, at: 0.34 });
    s.noise({ f: [6500, 2500], q: 0.5, d: 0.5, v: 0.28, at: 0.34 });
  },
  npcClear: (s) => {
    run(s, [N.A4, N.D5, N.E5, N.Fs5], 0.1, { type: 'pulse25', d: 0.14, v: 0.26 });
    run(s, [N.A5, N.Fs5, N.A5], 0.13, { type: 'pulse25', d: 0.18, v: 0.27 }, 0.42);
    s.tone({ type: 'pulse25', f: N.D6, d: 0.95, v: 0.3, at: 0.84 }); s.tone({ type: 'pulse25', f: N.A5, d: 0.95, v: 0.2, at: 0.84 }); s.tone({ type: 'triangle', f: N.D4, d: 0.95, v: 0.45, at: 0.84 });
    s.tone({ f: [160, 50], d: 0.3, v: 0.8, at: 0.84 }); s.noise({ f: [7000, 2000], q: 0.5, d: 1, v: 0.42, at: 0.86 });
  },
  unlock: (s) => {
    s.metal({ f: 620, d: 0.14, v: 0.42 }); s.tone({ f: [150, 60], d: 0.2, v: 0.6 }); s.noise({ f: [2000, 7000], q: 0.7, d: 0.4, v: 0.35, a: 0.2, at: 0.1 });
    run(s, [N.D5, N.Fs5, N.A5, N.D6, N.Fs6], 0.075, { type: 'triangle', d: 0.5, v: 0.28 }, 0.42); s.tone({ f: N.A6, d: 0.9, v: 0.16, at: 0.82 });
  },
  fail: (s) => { [N.Fs4, N.E4, N.D4, 233].forEach((f, i) => s.tone({ type: 'pulse25', f: [f, f * 0.97], d: i === 3 ? 0.7 : 0.2, v: 0.26, at: i * 0.2 })); s.noise({ f: [3000, 700], q: 0.6, d: 1.0, v: 0.4, at: 0.6 }); },

  // ---- ボス
  release: (s) => { s.noise({ f: [900, 5200], q: 0.6, d: 0.32, v: 0.6, a: 0.02 }); s.tone({ type: 'sawtooth', f: [140, 620], d: 0.26, v: 0.3, lp: 2600 }); s.tone({ f: [120, 60], d: 0.16, v: 0.7 }); },
  releasePerfect: (s) => {
    s.tone({ f: [190, 36], d: 0.5, v: 1.0 }); s.metal({ f: 300, d: 0.3, v: 0.45 }); s.noise({ f: [700, 8000], q: 0.5, d: 0.6, v: 0.72, a: 0.03 });
    s.tone({ type: 'sawtooth', f: [180, 1500], d: 0.45, v: 0.3, lp: 4200 }); s.tone({ type: 'sawtooth', f: [183, 1540], d: 0.45, v: 0.22, lp: 4200 });
    run(s, [N.D5, N.Fs5, N.A5, N.D6, N.Fs6, N.A6], 0.045, { type: 'pulse25', d: 0.24, v: 0.2 }, 0.12);
  },
  hit: (s) => { s.noise({ f: [1800, 300], q: 0.6, d: 0.16, v: 0.75 }); s.tone({ f: [170, 60], d: 0.18, v: 0.75 }); s.metal({ f: 480, d: 0.12, v: 0.3 }); },
  hitPerfect: (s) => {
    s.noise({ f: [3600, 180], q: 0.4, d: 0.6, v: 1.0 }); s.tone({ f: [210, 30], d: 0.7, v: 1.1 }); s.metal({ f: 260, d: 0.6, v: 0.6 }); s.metal({ f: 700, d: 0.35, v: 0.4, at: 0.05 });
    s.tone({ type: 'pulse25', f: [N.A6, N.D5], d: 0.35, v: 0.16, at: 0.02 });
  },
  tick: (s) => { s.tone({ f: 1500, d: 0.05, v: 0.4 }); s.noise({ f: 4200, q: 2, d: 0.012, v: 0.4 }); },
  timeup: (s) => {
    // 汽笛
    for (const [f, v] of [[587, 0.24], [740, 0.2], [880, 0.16]] as const) s.tone({ type: 'square', f: [f * 0.94, f], d: 0.75, v, a: 0.05, hold: 0.7, lp: 3000 });
    s.noise({ f: 3000, q: 0.5, d: 0.85, v: 0.3, a: 0.03, hold: 0.6 });
  },
  turn: (s) => { s.metal({ f: 360, d: 0.35, v: 0.42 }); s.tone({ f: [130, 70], d: 0.3, v: 0.7 }); s.noise({ f: [1200, 4000], q: 0.7, d: 0.35, v: 0.3, a: 0.15, at: 0.06 }); },
  block: (s) => { s.metal({ f: 1050, d: 0.12, v: 0.4, bright: 0.7 }); s.noise({ f: [4500, 2500], q: 0.6, d: 0.16, v: 0.28 }); },
  hurt: (s) => { s.tone({ type: 'square', f: [300, 80], d: 0.24, v: 0.42, lp: 1800 }); s.noise({ f: [1500, 400], d: 0.2, v: 0.6 }); },
  zap: (s) => { for (let i = 0; i < 5; i++) s.tone({ type: 'pulse12', f: [2400 - i * 260, 300 + i * 30], d: 0.05, v: 0.42, at: i * 0.045 }); s.noise({ type: 'highpass', f: 3500, d: 0.25, v: 0.35 }); },
  cool: (s) => { run(s, [N.A5, N.D6, N.A6], 0.05, { d: 0.35, v: 0.32 }); s.noise({ f: [8000, 5000], q: 1.5, d: 0.2, v: 0.14 }); },
  warn: (s) => { s.tone({ type: 'square', f: 660, d: 0.08, v: 0.22, lp: 2600 }); s.tone({ type: 'square', f: 660, d: 0.08, v: 0.22, at: 0.13, lp: 2600 }); },
  bossDown: (s) => {
    [0, 0.28, 0.5, 0.95].forEach((at, i) => { s.tone({ f: [190 - i * 20, 34], d: 0.6, v: 0.9, at }); s.metal({ f: 420 - i * 70, d: 0.4, v: 0.4, at }); s.noise({ f: [2600, 250], q: 0.4, d: 0.5, v: 0.7, at }); });
    s.noise({ f: [7500, 1000], q: 0.4, d: 2.0, v: 0.6, a: 0.05, at: 1.05 });
    run(s, [N.A4, N.D5, N.E5, N.Fs5], 0.16, { type: 'triangle', d: 0.9, v: 0.28 }, 1.6);
  },
};

interface Voice { type: ToneOpts['type']; /** この中から順不同に選ぶ */ f: number[]; d: number; v: number; slide?: number; lp?: number; noise?: number; sub?: boolean }
const VOICES: Record<VoiceId, Voice> = {
  lantern: { type: 'triangle', f: [330, 392, 440, 294], d: 0.06, v: 0.4, slide: 1.18, lp: 1600 },
  boiler: { type: 'square', f: [147, 131, 165], d: 0.06, v: 0.3, lp: 900 },
  valve: { type: 'pulse25', f: [494, 587, 740], d: 0.05, v: 0.2, slide: 1.35 },
  spark: { type: 'pulse12', f: [370, 415, 392], d: 0.034, v: 0.26, noise: 0.3 },
  clock: { type: 'triangle', f: [262, 233, 294], d: 0.07, v: 0.42, lp: 700 },
  furnace: { type: 'sawtooth', f: [98, 110, 92], d: 0.075, v: 0.34, lp: 700, sub: true },
  hero: { type: 'pulse25', f: [659, 698, 622], d: 0.04, v: 0.17 },
  giant: { type: 'sawtooth', f: [62, 55, 69], d: 0.11, v: 0.5, lp: 420, slide: 0.8, sub: true, noise: 0.12 },
  narr: { type: 'square', f: [440], d: 0.018, v: 0.14, lp: 2400 },
  system: { type: 'square', f: [523], d: 0.018, v: 0.14, lp: 3000 },
};
/**
 * 仕上がりの音量をそろえる倍率。耳での印象に近い「いちばん大きい50msの実効値」を、
 * 小さな操作音 < 手応えの音 < 見せ場、の順になるよう計測して決めた（scripts/measure-audio.mjs）。
 */
export const SFX_LEVEL: Record<SfxKey, number> = {
  cursor: 6.74, confirm: 3.82, cancel: 8.7, error: 0.91, pause: 1.61,
  step: 5.69, interact: 2.85, steam: 0.89, repair: 0.65, gate: 0.53, rumble: 0.54, lamp: 1.66, whistle: 1,
  move: 11.65, rotate: 6.03, switch: 5.34, land: 4.05, harddrop: 1.01, retry: 3.02, clear: 1.16, npcClear: 0.49, unlock: 1.26, fail: 1.48,
  release: 1.98, releasePerfect: 1.02, hit: 2.13, hitPerfect: 1.1, tick: 4.08, timeup: 0.72, turn: 1.23, block: 6.65, hurt: 2.41, zap: 3.94, cool: 0.88, warn: 1.8, bossDown: 0.65,
};
export const VOICE_LEVEL: Record<VoiceId, number> = {
  lantern: 1.2, boiler: 1.03, valve: 3.46, spark: 2.17, clock: 0.94, furnace: 1.35, hero: 4.08, giant: 0.95, narr: 1.77, system: 1.78,
};

export function playSfx(kit: Kit, key: SfxKey, t: number, out: AudioNode, pitch = 1): void {
  SFX[key](sfxContext(kit, t, out, pitch, SFX_LEVEL[key]));
}
export function playVoice(kit: Kit, id: VoiceId, t: number, out: AudioNode, n: number): void {
  speak(sfxContext(kit, t, out, 1, VOICE_LEVEL[id]), id, n);
}
function speak(s: Sfx, id: VoiceId, n: number): void {
  const v = VOICES[id];
  const f = v.f[(n * 7 + (n >> 1)) % v.f.length];
  s.tone({ type: v.type, f: v.slide ? [f, f * v.slide] : f, d: v.d, v: v.v, lp: v.lp });
  if (v.sub) s.tone({ f: f * 2, d: v.d, v: v.v * 0.5 });
  if (v.noise) s.noise({ f: 3600, q: 1, d: v.d * 0.7, v: v.noise });
}
export const VOICE_IDS = Object.keys(VOICES) as VoiceId[];
export const SFX_KEYS = Object.keys(SFX) as SfxKey[];
