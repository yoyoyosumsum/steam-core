import type { VoiceId } from '../types';
import type { AudioApi, BgmKey, SfxKey } from './index';
import { SongPlayer } from './player';
import { playSfx, playVoice } from './sfx';
import { SONGS } from './songs';
import { buildRig, type Rig } from './synth';

const LOOKAHEAD = 0.22;
const TICK_MS = 45;
const PREF_KEY = 'steam-core-audio-v1';

/** 鳴らせない環境（AudioContext 無し・自動再生の制限中）でも、呼び出し側は気にしなくてよい */
export class AudioEngine implements AudioApi {
  private ctx: AudioContext | null = null;
  private rig: Rig | null = null;
  private player: SongPlayer | null = null;
  private fading: SongPlayer[] = [];
  private want: BgmKey | null = null;
  private layers = 5;
  private tempo = 1;
  private _muted = false;
  private _volume = 0.7;
  private spoken = 0;
  private lastSfx = new Map<SfxKey, number>();

  constructor() {
    try {
      const p = JSON.parse(localStorage.getItem(PREF_KEY) ?? '{}') as { muted?: boolean; volume?: number };
      this._muted = p.muted === true;
      if (typeof p.volume === 'number' && p.volume >= 0 && p.volume <= 1) this._volume = p.volume;
    } catch { /* 保存できない環境では既定値 */ }
  }

  get muted(): boolean { return this._muted; }
  get volume(): number { return this._volume; }
  set volume(v: number) { this._volume = Math.min(1, Math.max(0, v)); this.applyVolume(); }
  get currentBgm(): BgmKey | null { return this.want; }

  unlock(): void {
    if (this.ctx) return void this.resume();
    try {
      const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctor) return;
      this.ctx = new Ctor({ latencyHint: 'interactive' });
      this.rig = buildRig(this.ctx);
      this.rig.master.gain.value = this._muted ? 0 : this._volume;
    } catch (e) {
      console.info('音声を使えない環境です', e);
      this.ctx = null;
      this.rig = null;
      return;
    }
    // パッド操作だけでは解禁されないブラウザや、着信などで止まった時のため、操作のたびに再開を試みる
    for (const ev of ['pointerdown', 'keydown', 'touchend']) window.addEventListener(ev, () => this.resume(), { passive: true });
    document.addEventListener('visibilitychange', () => { if (document.hidden) void this.ctx?.suspend().catch(() => {}); else this.resume(); });
    setInterval(() => this.pump(), TICK_MS);
    this.resume();
    if (this.want) this.start(this.want, 200);
  }

  playBgm(key: BgmKey, opts: { fadeMs?: number } = {}): void {
    if (this.want === key && (!this.player || !this.player.ended)) return;
    this.want = key;
    this.tempo = 1;
    if (this.rig) this.start(key, opts.fadeMs);
  }

  stopBgm(fadeMs = 400): void {
    this.want = null;
    this.retire(fadeMs / 1000);
  }

  setTownLayers(n: number): void {
    this.layers = Math.min(5, Math.max(0, Math.round(n)));
    if (this.ctx) this.player?.setLayers(this.layers, this.ctx.currentTime);
  }

  setTempo(mul: number): void {
    this.tempo = Math.min(2, Math.max(0.5, mul));
    if (this.player) this.player.tempo = this.tempo;
  }

  sfx(key: SfxKey, opts: { pitch?: number; volume?: number } = {}): void {
    if (!this.live()) return;
    const now = this.ctx!.currentTime;
    // 同じ音が同時に何発も重なって割れるのを防ぐ
    if (now - (this.lastSfx.get(key) ?? -1) < 0.02) return;
    this.lastSfx.set(key, now);
    const out = this.out(opts.volume ?? 1, 3);
    playSfx(this.rig!.kit, key, now + 0.004, out, opts.pitch ?? 1);
  }

  voice(id: VoiceId): void {
    if (!this.live()) return;
    playVoice(this.rig!.kit, id, this.ctx!.currentTime + 0.004, this.out(1, 0.4), this.spoken++);
  }

  toggleMute(): boolean {
    this._muted = !this._muted;
    this.applyVolume();
    return this._muted;
  }

  // ---- 内部
  private live(): boolean { return !!this.rig && !this._muted && this.ctx!.state === 'running'; }
  private out(volume: number, lifeSec: number): GainNode {
    const g = this.ctx!.createGain();
    g.gain.value = Math.min(1.5, Math.max(0, volume));
    g.connect(this.rig!.sfx);
    setTimeout(() => g.disconnect(), lifeSec * 1000 + 500);
    return g;
  }
  private resume(): void {
    if (this.ctx && this.ctx.state !== 'running' && !document.hidden) void this.ctx.resume().catch(() => {});
  }
  private applyVolume(): void {
    if (this.rig) this.rig.master.gain.setTargetAtTime(this._muted ? 0 : this._volume, this.ctx!.currentTime, 0.03);
    try { localStorage.setItem(PREF_KEY, JSON.stringify({ muted: this._muted, volume: this._volume })); } catch { /* noop */ }
  }

  private start(key: BgmKey, fadeMs?: number): void {
    const def = SONGS[key];
    const now = this.ctx!.currentTime;
    const prev = this.player;
    const joined = !!prev && !prev.ended && !!def.group && prev.def.group === def.group;
    let at = now + 0.06;
    let from: { bar: number; step: number } | undefined;
    if (joined) {
      // 攻撃⇔守備は同じ小節割り。次に鳴らすはずだった位置からそのまま引き継ぐ
      at = Math.max(now, prev.nextTime);
      from = { bar: prev.bar, step: prev.step };
      this.retire(Math.max(0.12, at - now));
    } else this.retire((fadeMs ?? 350) / 1000);
    this.player = new SongPlayer(this.rig!, def, at, { layers: key === 'town' ? this.layers : undefined, fadeMs: joined ? 0 : (fadeMs ?? 0), from });
    this.player.tempo = this.tempo;
    this.pump();
  }
  private retire(sec: number): void {
    const p = this.player;
    this.player = null;
    if (!p || !this.ctx) return;
    p.fadeOut(this.ctx.currentTime, sec);
    this.fading.push(p);
    setTimeout(() => { p.dispose(); this.fading = this.fading.filter((q) => q !== p); }, sec * 1000 + 2500);
  }
  private pump(): void {
    if (!this.ctx || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    this.player?.schedule(now + LOOKAHEAD, now);
    this.fading.forEach((p) => p.schedule(now + LOOKAHEAD, now));
  }
}
