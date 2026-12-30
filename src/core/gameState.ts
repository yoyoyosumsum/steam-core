// セーブデータと進行判定。Phaser非依存（storage は差し替え可能）。
import type { CoreId, NpcDef, NpcId } from '../types';
import { INITIAL_CORES } from '../data/cores';
import { NPC_IDS } from '../data/npcs';

export interface SaveData {
  version: 1;
  unlockedCores: CoreId[];
  repairedNpcs: NpcId[];
  bossCleared: boolean;
  introSeen: boolean;
  playerPos: { x: number; y: number } | null;
  playMs: number;
  retries: number;
}
export interface StorageLike { getItem(k: string): string | null; setItem(k: string, v: string): void; removeItem(k: string): void }

const KEY = 'steam-core-save-v1';
const fresh = (): SaveData => ({
  version: 1, unlockedCores: [...INITIAL_CORES], repairedNpcs: [], bossCleared: false, introSeen: false, playerPos: null, playMs: 0, retries: 0,
});

export class GameState {
  data: SaveData = fresh();
  constructor(private storage: () => StorageLike | null) {}

  reset(): void { this.data = fresh(); }
  save(): void {
    try { this.storage()?.setItem(KEY, JSON.stringify(this.data)); } catch { /* 保存できない環境でも遊べるようにする */ }
  }
  hasSave(): boolean { return this.read() !== null; }
  load(): boolean {
    const d = this.read();
    if (!d) return false;
    this.data = d;
    return true;
  }
  clearSave(): void { try { this.storage()?.removeItem(KEY); } catch { /* noop */ } }

  hasCore(id: CoreId): boolean { return this.data.unlockedCores.includes(id); }
  unlockCore(id: CoreId): boolean {
    if (this.hasCore(id)) return false;
    this.data.unlockedCores = [...this.data.unlockedCores, id].sort();
    return true;
  }
  lockCore(id: CoreId): void { this.data.unlockedCores = this.data.unlockedCores.filter((c) => c !== id); }

  isRepaired(id: NpcId): boolean { return this.data.repairedNpcs.includes(id); }
  /**
   * NPC撃破（修理完了）。報酬コアと、バトル中にアンロックしたコアはここで正式に手に入る。
   * 途中で失敗したときは残らない（＝進捗リセット）。新しく手に入れたコアを返す。
   */
  completeNpc(npc: NpcDef): CoreId[] {
    if (!this.isRepaired(npc.id)) this.data.repairedNpcs = [...this.data.repairedNpcs, npc.id];
    const gained = [...npc.questions.map((q) => q.unlockAfter), npc.rewardCore].filter((c): c is CoreId => !!c);
    return gained.filter((c) => this.unlockCore(c));
  }
  setRepaired(id: NpcId, on: boolean): void {
    const rest = this.data.repairedNpcs.filter((n) => n !== id);
    this.data.repairedNpcs = on ? [...rest, id] : rest;
  }
  missingCores(npc: NpcDef): CoreId[] { return npc.requiredCores.filter((c) => !this.hasCore(c)); }
  get repairedCount(): number { return this.data.repairedNpcs.length; }
  get bossReady(): boolean { return NPC_IDS.every((id) => this.isRepaired(id)); }

  private read(): SaveData | null {
    try {
      const raw = this.storage()?.getItem(KEY);
      if (!raw) return null;
      const d = JSON.parse(raw) as Partial<SaveData>;
      return d.version === 1 ? { ...fresh(), ...d } : null;
    } catch { return null; }
  }
}

export const state = new GameState(() => {
  try { return typeof localStorage === 'undefined' ? null : localStorage; } catch { return null; }
});
