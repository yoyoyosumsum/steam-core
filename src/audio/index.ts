import type { VoiceId } from '../types';

export type BgmKey = 'title' | 'town' | 'puzzle' | 'boss_attack' | 'boss_defense' | 'ending' | 'gameover';
export type SfxKey =
  // UI
  | 'cursor' | 'confirm' | 'cancel' | 'error' | 'pause'
  // 街
  | 'step' | 'interact' | 'steam' | 'repair' | 'gate' | 'rumble' | 'lamp'
  // パズル
  | 'move' | 'rotate' | 'switch' | 'land' | 'harddrop' | 'retry' | 'clear' | 'npcClear' | 'unlock' | 'fail'
  // ボス
  | 'release' | 'releasePerfect' | 'hit' | 'hitPerfect' | 'tick' | 'timeup' | 'turn'
  | 'block' | 'hurt' | 'zap' | 'cool' | 'warn' | 'bossDown';

export interface AudioApi {
  readonly muted: boolean;
  volume: number;
  /** 最初のユーザー操作で呼ぶ */
  unlock(): void;
  /** 同じ曲の再指定は無視（鳴り続ける） */
  playBgm(key: BgmKey, opts?: { fadeMs?: number }): void;
  stopBgm(fadeMs?: number): void;
  /** 街BGMの楽器の数。直したNPCの数 0..5 に応じて音が増えていく */
  setTownLayers(n: number): void;
  /** BGMのテンポ倍率（ボスの残り時間が少ない時など） */
  setTempo(mul: number): void;
  sfx(key: SfxKey, opts?: { pitch?: number; volume?: number }): void;
  /** 会話のピポピポ音（1文字ごと） */
  voice(id: VoiceId): void;
  toggleMute(): boolean;
}

/** 仮実装（無音）。音響担当が差し替える */
export const audio: AudioApi = {
  muted: false, volume: 0.7,
  unlock() {}, playBgm() {}, stopBgm() {}, setTownLayers() {}, setTempo() {}, sfx() {}, voice() {},
  toggleMute() { return false; },
};
