// 音の計測用（ゲーム本体からは読み込まない）。scripts/measure-audio.mjs がブラウザ内で呼び出す。
import type { VoiceId } from '../types';
import type { BgmKey, SfxKey } from './index';
import { stepSeconds, STEPS_PER_BAR } from './notation';
import { SongPlayer } from './player';
import { playSfx, playVoice, SFX_KEYS, SFX_LEVEL, VOICE_IDS, VOICE_LEVEL } from './sfx';
import { SONGS } from './songs';
import { buildRig } from './synth';

export interface Measure { key: string; sec: number; peak: number; rms: number; /** いちばん大きい50msの実効値 */
  punch: number;
  notes?: number; loudest?: number; quietest?: number; centroid: number }
const RATE = 32000;
const VOL = 0.7;

function analyse(key: string, buf: AudioBuffer): Measure {
  const l = buf.getChannelData(0);
  const r = buf.numberOfChannels > 1 ? buf.getChannelData(1) : l;
  let peak = 0;
  let sum = 0;
  let cross = 0;
  const win = Math.floor(buf.sampleRate * 0.5);
  const wins: number[] = [];
  let ws = 0;
  for (let i = 0; i < l.length; i++) {
    const m = (l[i] + r[i]) / 2;
    peak = Math.max(peak, Math.abs(l[i]), Math.abs(r[i]));
    sum += m * m;
    ws += m * m;
    if (i > 0 && (l[i] >= 0) !== (l[i - 1] >= 0)) cross++;
    if ((i + 1) % win === 0) { wins.push(Math.sqrt(ws / win)); ws = 0; }
  }
  const w50 = Math.floor(buf.sampleRate * 0.05);
  let punch = 0;
  for (let i = 0; i + w50 <= l.length; i += w50 >> 2) {
    let e = 0;
    for (let k = i; k < i + w50; k++) { const m = (l[k] + r[k]) / 2; e += m * m; }
    punch = Math.max(punch, Math.sqrt(e / w50));
  }
  const f = (x: number) => Number(x.toFixed(4));
  return { key, sec: f(buf.duration), peak: f(peak), rms: f(Math.sqrt(sum / l.length)), punch: f(punch), loudest: f(Math.max(0, ...wins)), quietest: f(Math.min(1, ...wins)), centroid: Math.round((cross / 2) / buf.duration) };
}

export async function renderBgm(key: BgmKey, layers?: number, bars?: number): Promise<{ m: Measure; buf: AudioBuffer; wrapsTo: number; ended: boolean; loopSec: number }> {
  const def = SONGS[key];
  const n = bars ?? def.chords.length;
  const loopSec = n * STEPS_PER_BAR * stepSeconds(def.bpm);
  const ctx = new OfflineAudioContext(2, Math.ceil(loopSec * RATE), RATE);
  const rig = buildRig(ctx);
  rig.master.gain.value = VOL;
  const p = new SongPlayer(rig, def, 0, { layers });
  // 実機と同じく少しずつ予約する（全音を先に作ると、オフライン合成が極端に遅くなる）
  let notes = p.schedule(1.2);
  for (let t = 1; t < loopSec - 0.1; t += 1) {
    void ctx.suspend(t).then(() => { notes += p.schedule(Math.min(t + 1.2, loopSec - 1e-6)); return ctx.resume(); });
  }
  const buf = await ctx.startRendering();
  return { m: { ...analyse(layers === undefined ? key : `${key}:${layers}`, buf), notes }, buf, wrapsTo: p.bar, ended: p.ended, loopSec };
}
export async function renderSfx(key: SfxKey): Promise<Measure> {
  const ctx = new OfflineAudioContext(2, RATE * 3, RATE);
  const rig = buildRig(ctx);
  rig.master.gain.value = VOL;
  playSfx(rig.kit, key, 0.01, rig.sfx);
  return analyse(key, await ctx.startRendering());
}
export async function renderVoice(id: VoiceId): Promise<Measure> {
  const ctx = new OfflineAudioContext(2, RATE, RATE);
  const rig = buildRig(ctx);
  rig.master.gain.value = VOL;
  for (let i = 0; i < 12; i++) playVoice(rig.kit, id, 0.01 + i * 0.064, rig.sfx, i);
  return analyse(id, await ctx.startRendering());
}
export const levels = { sfx: SFX_LEVEL, voice: VOICE_LEVEL };
export const keys = { bgm: Object.keys(SONGS) as BgmKey[], sfx: SFX_KEYS, voice: VOICE_IDS };
