// 音色。外部ファイルは使わず、発振器・ノイズ・フィルタ・エンベロープだけで組む。
// AudioContext でも OfflineAudioContext でも同じ音が出る（計測テストのため）。
import type { InstName } from './notation';
import { midiToHz } from './notation';

type Wave = 'sine' | 'triangle' | 'sawtooth' | 'square' | 'pulse25' | 'pulse12';

interface Timbre {
  waves: { type: Wave; ratio?: number; detune?: number; gain?: number; decay?: number }[];
  /** アタック・ディケイ・サステイン量・リリース（秒） */
  adsr: [number, number, number, number];
  /** ローパス。from/to は基音の倍数、time 秒かけて閉じる */
  lp?: { from: number; to: number; time: number; q?: number };
  vib?: { hz: number; cents: number; delay: number };
  /** 息・蒸気の混ざり具合 */
  breath?: number;
  /** 発音の頭の歯切れ（打鍵ノイズ） */
  click?: number;
  gain: number;
}

const TIMBRES: Record<Exclude<InstName, 'drums'>, Timbre> = {
  musicbox: { waves: [{ type: 'sine' }, { type: 'sine', ratio: 3.99, gain: 0.28, decay: 0.12 }, { type: 'sine', ratio: 9.8, gain: 0.08, decay: 0.05 }], adsr: [0.002, 1.1, 0, 0.3], click: 0.04, gain: 0.8 },
  bell: { waves: [{ type: 'sine' }, { type: 'sine', ratio: 2.76, gain: 0.45, decay: 0.5 }, { type: 'sine', ratio: 5.4, gain: 0.2, decay: 0.2 }], adsr: [0.002, 1.6, 0, 0.4], gain: 0.7 },
  marimba: { waves: [{ type: 'sine' }, { type: 'triangle', ratio: 4, gain: 0.3, decay: 0.06 }], adsr: [0.002, 0.32, 0, 0.08], click: 0.08, gain: 0.9 },
  lead: { waves: [{ type: 'pulse25' }, { type: 'pulse25', detune: 9, gain: 0.5 }], adsr: [0.006, 0.12, 0.7, 0.06], lp: { from: 9, to: 6, time: 0.2 }, vib: { hz: 6, cents: 14, delay: 0.14 }, gain: 0.5 },
  lead2: { waves: [{ type: 'pulse12' }], adsr: [0.006, 0.1, 0.6, 0.06], gain: 0.5 },
  whistle: { waves: [{ type: 'triangle' }, { type: 'sine', ratio: 2, gain: 0.16 }], adsr: [0.05, 0.1, 0.85, 0.16], vib: { hz: 5, cents: 16, delay: 0.25 }, breath: 0.05, gain: 0.8 },
  organ: { waves: [{ type: 'square', detune: -5 }, { type: 'square', detune: 6 }, { type: 'triangle', ratio: 2, gain: 0.5 }], adsr: [0.018, 0.08, 0.75, 0.07], lp: { from: 4, to: 3, time: 0.1 }, breath: 0.05, gain: 0.34 },
  pad: { waves: [{ type: 'sawtooth', detune: -8 }, { type: 'sawtooth', detune: 8 }, { type: 'triangle' }], adsr: [0.45, 0.3, 0.85, 0.7], lp: { from: 2, to: 3.4, time: 1.2 }, gain: 0.34 },
  pluck: { waves: [{ type: 'pulse25' }], adsr: [0.002, 0.2, 0.05, 0.08], lp: { from: 9, to: 1.6, time: 0.16, q: 3 }, gain: 0.75 },
  brass: { waves: [{ type: 'sawtooth', detune: -5 }, { type: 'sawtooth', detune: 5 }], adsr: [0.035, 0.12, 0.75, 0.1], lp: { from: 1.8, to: 5, time: 0.09, q: 1 }, vib: { hz: 5.2, cents: 10, delay: 0.3 }, gain: 0.46 },
  reed: { waves: [{ type: 'pulse25' }, { type: 'triangle', ratio: 0.5, gain: 0.6 }], adsr: [0.03, 0.15, 0.7, 0.14], lp: { from: 7, to: 4, time: 0.3 }, vib: { hz: 5, cents: 12, delay: 0.3 }, gain: 0.55 },
  tuba: { waves: [{ type: 'triangle' }, { type: 'square', gain: 0.24 }], adsr: [0.018, 0.16, 0.7, 0.08], lp: { from: 7, to: 4, time: 0.2 }, gain: 0.95 },
  bass: { waves: [{ type: 'triangle' }, { type: 'sine', ratio: 2, gain: 0.25 }], adsr: [0.01, 0.35, 0.55, 0.12], gain: 1 },
  growl: { waves: [{ type: 'sawtooth' }, { type: 'square', ratio: 0.5, gain: 0.5 }], adsr: [0.004, 0.14, 0.55, 0.04], lp: { from: 11, to: 4, time: 0.12, q: 4 }, gain: 0.6 },
};

/** 乱数を固定したノイズ（毎回同じ音になり、計測が揺れない） */
function makeNoise(ctx: BaseAudioContext): AudioBuffer {
  const buf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
  const d = buf.getChannelData(0);
  let s = 0x2f6e2b1;
  for (let i = 0; i < d.length; i++) {
    s ^= s << 13; s ^= s >>> 17; s ^= s << 5;
    d[i] = (s >>> 0) / 0x7fffffff - 1;
  }
  return buf;
}

export interface ToneOpts { type?: Wave; f: number | [number, number]; d: number; v: number; a?: number; at?: number; lp?: number; hold?: number }
export interface NoiseOpts { f: number | [number, number]; d: number; v: number; a?: number; at?: number; q?: number; type?: BiquadFilterType; hold?: number }

/** 1つの AudioContext に属する音の部品箱 */
export class Kit {
  private noiseBuf: AudioBuffer;
  private pulses = new Map<Wave, PeriodicWave>();
  constructor(readonly ctx: BaseAudioContext) { this.noiseBuf = makeNoise(ctx); }

  private setWave(o: OscillatorNode, w: Wave): void {
    if (w !== 'pulse25' && w !== 'pulse12') { o.type = w; return; }
    let p = this.pulses.get(w);
    if (!p) {
      const duty = w === 'pulse25' ? 0.25 : 0.125;
      const n = 40;
      const re = new Float32Array(n);
      const im = new Float32Array(n);
      for (let k = 1; k < n; k++) im[k] = (2 / (k * Math.PI)) * Math.sin(k * Math.PI * duty);
      p = this.ctx.createPeriodicWave(re, im);
      this.pulses.set(w, p);
    }
    o.setPeriodicWave(p);
  }

  /** 音程のある楽器を1音 */
  note(inst: Exclude<InstName, 'drums'>, midi: number, t: number, dur: number, vel: number, out: AudioNode): void {
    const { ctx } = this;
    const tb = TIMBRES[inst];
    const hz = midiToHz(midi);
    const [a, d, s, r] = tb.adsr;
    const plucked = s === 0;
    const off = plucked ? t + d : t + Math.max(a + 0.01, dur * 0.94);
    const end = off + r;
    const peak = vel * tb.gain;

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, t);
    env.gain.linearRampToValueAtTime(peak, t + a);
    if (plucked) env.gain.setTargetAtTime(0, t + a, d / 4.5);
    else {
      env.gain.setTargetAtTime(peak * s, t + a, d / 3);
      env.gain.setTargetAtTime(0, off, r / 4);
    }
    let head: AudioNode = env;
    if (tb.lp) {
      const f = ctx.createBiquadFilter();
      f.type = 'lowpass';
      f.Q.value = tb.lp.q ?? 0.7;
      const lim = (x: number) => Math.min(ctx.sampleRate * 0.45, x);
      f.frequency.setValueAtTime(lim(hz * tb.lp.from), t);
      f.frequency.exponentialRampToValueAtTime(lim(hz * tb.lp.to), t + tb.lp.time);
      f.connect(env);
      head = f;
    }
    env.connect(out);

    let lfo: OscillatorNode | null = null;
    let lfoGain: GainNode | null = null;
    if (tb.vib && dur > tb.vib.delay) {
      lfo = ctx.createOscillator();
      lfo.frequency.value = tb.vib.hz;
      lfoGain = ctx.createGain();
      lfoGain.gain.setValueAtTime(0, t + tb.vib.delay);
      lfoGain.gain.linearRampToValueAtTime(tb.vib.cents, t + tb.vib.delay + 0.2);
      lfo.connect(lfoGain);
      lfo.start(t);
      lfo.stop(end);
    }
    for (const w of tb.waves) {
      const o = ctx.createOscillator();
      this.setWave(o, w.type);
      o.frequency.value = Math.min(ctx.sampleRate * 0.45, hz * (w.ratio ?? 1));
      o.detune.value = w.detune ?? 0;
      lfoGain?.connect(o.detune);
      const g = ctx.createGain();
      g.gain.setValueAtTime(w.gain ?? 1, t);
      if (w.decay) g.gain.setTargetAtTime(0, t, w.decay / 2);
      o.connect(g).connect(head);
      o.start(t);
      o.stop(end);
    }
    if (tb.breath) this.noise(t, { f: hz * 3, q: 1.2, d: off - t, v: peak * tb.breath, a, hold: 0.9 }, out);
    if (tb.click) this.noise(t, { f: 4200, q: 1, d: 0.02, v: peak * tb.click * 4 }, out);
  }

  /** 音程が動く単音。効果音と太鼓の基本部品 */
  tone(t0: number, o: ToneOpts, out: AudioNode): void {
    const { ctx } = this;
    const t = t0 + (o.at ?? 0);
    const [f0, f1] = Array.isArray(o.f) ? o.f : [o.f, o.f];
    const osc = ctx.createOscillator();
    this.setWave(osc, o.type ?? 'sine');
    osc.frequency.setValueAtTime(Math.max(1, f0), t);
    if (f1 !== f0) osc.frequency.exponentialRampToValueAtTime(Math.max(1, f1), t + o.d);
    const g = this.shape(t, o);
    if (o.lp) {
      const f = ctx.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.value = o.lp;
      osc.connect(f).connect(g);
    } else osc.connect(g);
    g.connect(out);
    osc.start(t);
    osc.stop(t + o.d + 0.05);
  }

  /** 帯域を絞ったノイズ。蒸気と金属の擦れ */
  noise(t0: number, o: NoiseOpts, out: AudioNode): void {
    const { ctx } = this;
    const t = t0 + (o.at ?? 0);
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    src.loop = true;
    const f = ctx.createBiquadFilter();
    f.type = o.type ?? 'bandpass';
    f.Q.value = o.q ?? 0.8;
    const [f0, f1] = Array.isArray(o.f) ? o.f : [o.f, o.f];
    const lim = (x: number) => Math.min(ctx.sampleRate * 0.45, x);
    f.frequency.setValueAtTime(lim(f0), t);
    if (f1 !== f0) f.frequency.exponentialRampToValueAtTime(lim(f1), t + o.d);
    const g = this.shape(t, o);
    src.connect(f).connect(g).connect(out);
    src.start(t, (t * 7.3) % 1.7);
    src.stop(t + o.d + 0.05);
  }

  /** 倍音の濁った金属音 */
  metal(t: number, o: { f: number; d: number; v: number; at?: number; bright?: number }, out: AudioNode): void {
    const b = o.bright ?? 0.5;
    [1, 1.48, 2.09, 2.83, 4.17].forEach((r, i) => {
      this.tone(t, { type: i < 2 ? 'square' : 'sine', f: o.f * r, d: o.d / (1 + i * 0.45), v: (o.v * (i < 2 ? 0.22 : 0.3)) * (i > 1 ? b * 1.4 : 1), at: o.at }, out);
    });
    this.noise(t, { f: Math.min(9000, o.f * 5), q: 1.5, d: Math.min(0.05, o.d), v: o.v * b, at: o.at }, out);
  }

  /** 打楽器1打。文字の意味は songs.ts の drum を参照 */
  drum(hit: string, t: number, vel: number, out: AudioNode): void {
    switch (hit) {
      case 'k': // 大太鼓（ピストンの一撃）
        this.tone(t, { f: [150, 42], d: 0.24, v: vel * 1.3 }, out);
        this.noise(t, { f: 900, d: 0.02, v: vel * 0.4 }, out);
        return;
      case 's': // 小太鼓＋蒸気
        this.noise(t, { f: [2600, 1500], q: 0.5, d: 0.17, v: vel * 0.95 }, out);
        this.tone(t, { type: 'triangle', f: [240, 150], d: 0.09, v: vel * 0.7 }, out);
        return;
      case 't': // 太い太鼓
        this.tone(t, { f: [130, 70], d: 0.3, v: vel * 1.1 }, out);
        this.noise(t, { f: 500, d: 0.04, v: vel * 0.3 }, out);
        return;
      case 'h': // 細い蒸気の刻み
        this.noise(t, { type: 'highpass', f: 7000, d: 0.045, v: vel * 0.8 }, out);
        return;
      case 'p': // プシュー
        this.noise(t, { f: [5200, 2400], q: 0.6, d: 1.1, v: vel, a: 0.09 }, out);
        return;
      case 'g': // 歯車のかみ合い
        this.tone(t, { type: 'square', f: [1250, 900], d: 0.022, v: vel * 0.45, lp: 3000 }, out);
        this.noise(t, { f: 3200, q: 2, d: 0.025, v: vel * 0.8 }, out);
        return;
      case 'i': // チク
        this.tone(t, { f: 1500, d: 0.045, v: vel * 0.7 }, out);
        this.noise(t, { f: 4000, q: 2, d: 0.01, v: vel * 0.5 }, out);
        return;
      case 'o': // タク
        this.tone(t, { f: 1010, d: 0.055, v: vel * 0.7 }, out);
        this.noise(t, { f: 2600, q: 2, d: 0.01, v: vel * 0.5 }, out);
        return;
      case 'c': // 鉄板
        this.metal(t, { f: 520, d: 0.7, v: vel }, out);
        return;
      default:
        throw new Error(`知らない打楽器: ${hit}`);
    }
  }

  private shape(t: number, o: { d: number; v: number; a?: number; hold?: number }): GainNode {
    const g = this.ctx.createGain();
    const a = Math.min(o.a ?? 0.002, o.d * 0.6);
    const holdEnd = t + Math.max(a, o.d * (o.hold ?? 0));
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(o.v, t + a);
    g.gain.setValueAtTime(o.v, holdEnd);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0001, o.v * 0.012), t + o.d + 0.01);
    g.gain.linearRampToValueAtTime(0, t + o.d + 0.03);
    return g;
  }
}
export const DRUM_HITS = 'ksthpgioc';

/** 出力までの配線: 曲/効果音 → エコー → コンプレッサ → リミッタ → 音量 */
export interface Rig { kit: Kit; bgm: GainNode; sfx: GainNode; echo: GainNode; master: GainNode }
export function buildRig(ctx: BaseAudioContext): Rig {
  const bgm = ctx.createGain();
  const sfx = ctx.createGain();
  const echo = ctx.createGain();
  const delay = ctx.createDelay(1);
  const fb = ctx.createGain();
  const damp = ctx.createBiquadFilter();
  const comp = ctx.createDynamicsCompressor();
  const limit = ctx.createDynamicsCompressor();
  const master = ctx.createGain();
  bgm.gain.value = 0.55;
  sfx.gain.value = 0.8;
  delay.delayTime.value = 0.29;
  fb.gain.value = 0.36;
  damp.type = 'lowpass';
  damp.frequency.value = 2600;
  comp.threshold.value = -16;
  comp.ratio.value = 3;
  comp.attack.value = 0.006;
  comp.release.value = 0.2;
  limit.threshold.value = -4;
  limit.knee.value = 0;
  limit.ratio.value = 20;
  limit.attack.value = 0.001;
  limit.release.value = 0.08;
  echo.connect(delay);
  delay.connect(damp);
  damp.connect(fb).connect(delay);
  damp.connect(comp);
  bgm.connect(comp);
  sfx.connect(comp);
  comp.connect(limit).connect(master).connect(ctx.destination);
  return { kit: new Kit(ctx), bgm, sfx, echo, master };
}
