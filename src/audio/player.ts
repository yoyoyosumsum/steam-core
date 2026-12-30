// 曲の再生。少し先の音まで予約しておく「先読み」方式なので、描画が重くてもテンポが揺れない。
import { compile, STEPS_PER_BAR, stepSeconds, type CompiledSong, type SongDef } from './notation';
import type { Rig } from './synth';

const cache = new Map<SongDef, CompiledSong>();
const compiled = (def: SongDef): CompiledSong => {
  let c = cache.get(def);
  if (!c) { c = compile(def); cache.set(def, c); }
  return c;
};

export class SongPlayer {
  readonly song: CompiledSong;
  readonly bus: GainNode;
  bar = 0;
  step = 0;
  nextTime: number;
  tempo = 1;
  /** 止める予定の時刻。以後は音を予約しない */
  stopAt = Infinity;
  ended = false;
  private outs: { gain: GainNode; send: GainNode | null }[];
  private audible: boolean[];
  /** パートごとの、消えきる時刻（消えた後は音を作らず軽くする） */
  private silentFrom: number[];

  constructor(private rig: Rig, readonly def: SongDef, at: number, opts: { layers?: number; fadeMs?: number; from?: { bar: number; step: number } } = {}) {
    const { ctx } = rig.kit;
    this.song = compiled(def);
    this.nextTime = at;
    if (opts.from) { this.bar = opts.from.bar % this.song.bars; this.step = opts.from.step; }
    this.bus = ctx.createGain();
    const fade = (opts.fadeMs ?? 0) / 1000;
    this.bus.gain.setValueAtTime(fade ? 0.0001 : def.gain, at);
    if (fade) this.bus.gain.linearRampToValueAtTime(def.gain, at + fade);
    this.bus.connect(rig.bgm);
    this.audible = this.song.parts.map((p) => this.inLayer(p.def.layers, opts.layers));
    this.silentFrom = this.audible.map((on) => (on ? Infinity : 0));
    this.outs = this.song.parts.map((p, i) => {
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(this.audible[i] ? p.def.vol : 0, 0);
      const pan = ctx.createStereoPanner();
      pan.pan.value = p.def.pan ?? 0;
      gain.connect(pan).connect(this.bus);
      let send: GainNode | null = null;
      if (p.def.echo) {
        send = ctx.createGain();
        send.gain.value = p.def.echo;
        gain.connect(send);
        // 曲のフェードに合わせてエコー送りも消えるよう、バス音量と同じ動きをさせる
        const follow = ctx.createGain();
        follow.gain.setValueAtTime(fade ? 0.0001 : def.gain * 0.55, at);
        if (fade) follow.gain.linearRampToValueAtTime(def.gain * 0.55, at + fade);
        send.connect(follow).connect(rig.echo);
        this.follows.push(follow);
      }
      return { gain, send };
    });
  }
  private follows: GainNode[] = [];
  private inLayer = (l: readonly [number, number] | undefined, n = Infinity): boolean => !l || (n >= l[0] && (n <= l[1] || n === Infinity));

  /** 曲を止めずに、パートを足し引きする */
  setLayers(n: number, now: number, fadeSec = 1.4): void {
    this.song.parts.forEach((p, i) => {
      const on = this.inLayer(p.def.layers, n);
      if (on === this.audible[i]) return;
      this.audible[i] = on;
      this.silentFrom[i] = on ? Infinity : now + fadeSec;
      const g = this.outs[i].gain.gain;
      g.cancelScheduledValues(now);
      g.setValueAtTime(g.value, now);
      g.linearRampToValueAtTime(on ? p.def.vol : 0, now + fadeSec);
    });
  }

  /** until 秒までの音を予約する。戻り値は鳴らした音の数（計測用） */
  schedule(until: number, now = -Infinity): number {
    let count = 0;
    const { kit } = this.rig;
    while (!this.ended && this.nextTime < Math.min(until, this.stopAt)) {
      const dur = stepSeconds(this.def.bpm * this.tempo);
      // 大きく遅れた分は鳴らさずに位置だけ進める
      if (this.nextTime >= now - 0.02) {
        this.song.parts.forEach((p, i) => {
          if (this.nextTime >= this.silentFrom[i]) return;
          const out = this.outs[i].gain;
          if (p.def.inst === 'drums') {
            for (const d of p.drums[this.bar]) if (d.step === this.step) { kit.drum(d.hit, this.nextTime, 1, out); count++; }
            return;
          }
          for (const n of p.bars[this.bar]) {
            if (n.step !== this.step) continue;
            // 小節の頭を少しだけ強く、ごくわずかに揺らす
            const vel = (n.step === 0 ? 1 : n.step % 4 === 0 ? 0.92 : 0.84) / Math.sqrt(n.midi.length);
            for (const m of n.midi) { kit.note(p.def.inst, m, this.nextTime, n.len * dur, vel, out); count++; }
          }
        });
      }
      this.nextTime += dur;
      if (++this.step >= STEPS_PER_BAR) {
        this.step = 0;
        if (++this.bar >= this.song.bars) {
          if (this.def.loopFrom === null) this.ended = true; else this.bar = this.def.loopFrom;
        }
      }
    }
    return count;
  }

  fadeOut(now: number, sec: number): void {
    this.stopAt = Math.min(this.stopAt, now + sec);
    for (const g of [this.bus.gain, ...this.follows.map((f) => f.gain)]) {
      g.cancelScheduledValues(now);
      g.setValueAtTime(g.value, now);
      g.linearRampToValueAtTime(0, now + Math.max(0.02, sec));
    }
  }
  dispose(): void {
    this.outs.forEach((o) => o.gain.disconnect());
    this.follows.forEach((f) => f.disconnect());
    this.bus.disconnect();
  }
}
