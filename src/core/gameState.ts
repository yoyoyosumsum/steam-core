// セーブデータと進行判定。Phaser非依存（storage は差し替え可能）。
import type { AreaId, CoreId, NpcDef, NpcId, Topic } from '../types';
import { CORE_IDS, INITIAL_CORES } from '../data/cores';
import { NPC_IDS, NPCS } from '../data/npcs';
import type { Done } from '../data/areaTypes';

const AREAS: readonly AreaId[] = ['cellar', 'bend', 'shaft', 'gate', 'station', 'plaza', 'wayTower', 'wayAlley', 'wayFoundry', 'tower', 'alley', 'foundry', 'hall'];
/** 街にいる相手（地下の灯り番のほか） */
const TOWNSFOLK: readonly NpcId[] = NPC_IDS.filter((id) => id !== 'lantern');
const TOPICS: readonly Topic[] = ['screen', 'solid', 'switch', 'retry'];
/** いちどだけ起きること。Topic は教わったこと、lantern=灯り番を起こした snore=いびきに気づいた town=坑道を出た hall=大ボイラーの間に着いた */
export type SeenKey = Topic | 'lantern' | 'snore' | 'town' | 'hall';
const SEEN: readonly SeenKey[] = [...TOPICS, 'lantern', 'snore', 'town', 'hall'];

export interface SaveData {
  version: 1;
  unlockedCores: CoreId[];
  repairedNpcs: NpcId[];
  bossCleared: boolean;
  introSeen: boolean;
  seen: SeenKey[];
  area: AreaId;
  /** area の中での足元px */
  playerPos: { x: number; y: number } | null;
  /** 仕掛けの進みぐあい。tower=登りきった歯車の壁の数(0〜3) foundry=とかした氷の数(0〜2) */
  field: { tower: number; foundry: number };
  playMs: number;
  retries: number;
}
export interface StorageLike { getItem(k: string): string | null; setItem(k: string, v: string): void; removeItem(k: string): void }

const KEY = 'steam-core-save-v1';
const fresh = (): SaveData => ({
  version: 1, unlockedCores: [...INITIAL_CORES], repairedNpcs: [], bossCleared: false, introSeen: false, seen: [], area: 'cellar', playerPos: null, field: { tower: 0, foundry: 0 }, playMs: 0, retries: 0,
});

/**
 * 門の前から広場までが1枚の「街」だったころの居場所を、いまの場所に直す。門より手前なら門前広場、奥なら汽車の広場の、それぞれ入口から。
 * districts=時計塔などが別の場所に分かれたあとのセーブ（field がある）。そのころの水路から北は、いまのバルブ広場と同じ座標。
 */
function fromOldTown(pos: SaveData['playerPos'], districts: boolean): Pick<SaveData, 'area' | 'playerPos'> {
  const y = pos ? pos.y / 32 : Infinity;
  if (y > (districts ? 39 : 31)) return { area: 'gate', playerPos: null };
  return districts && y < 28 ? { area: 'plaza', playerPos: pos } : { area: 'station', playerPos: null };
}

const coresFrom = (npc: NpcDef): CoreId[] => [...npc.questions.map((q) => q.unlockAfter), npc.rewardCore].filter((c): c is CoreId => !!c);

/**
 * 地下の通路ができる前のセーブ（area が無い）を、いまの順番に合わせる。
 * 1体目だった門番を直していれば灯り番も直した扱いにし、直した相手からもらえるコアを手元にそろえる。
 */
function migrate(d: SaveData): SaveData {
  const repairedNpcs = NPC_IDS.filter((id) => d.repairedNpcs.includes(id) || (id === 'lantern' && d.repairedNpcs.includes('boiler')));
  const earned = repairedNpcs.flatMap((id) => coresFrom(NPCS[id]));
  if (!d.introSeen && !d.playerPos && !repairedNpcs.length) return d;
  return { ...d, ...fromOldTown(d.playerPos, false), repairedNpcs, seen: repairedNpcs.length ? [...SEEN] : ['town'], unlockedCores: CORE_IDS.filter((c) => d.unlockedCores.includes(c) || earned.includes(c)) };
}

/** 壊れた・古いセーブでもゲームが落ちないよう、知っている値だけを拾い直す */
function sanitize(raw: unknown): SaveData | null {
  if (typeof raw !== 'object' || raw === null || (raw as SaveData).version !== 1) return null;
  const d = raw as Partial<Record<keyof SaveData, unknown>>;
  const pick = <T extends string>(v: unknown, known: readonly T[]): T[] => (Array.isArray(v) ? known.filter((k) => v.includes(k)) : []);
  const num = (v: unknown): number => (typeof v === 'number' && Number.isFinite(v) && v >= 0 ? v : 0);
  const pos = d.playerPos as { x?: unknown; y?: unknown } | null | undefined;
  const field = typeof d.field === 'object' ? d.field as { tower?: unknown; foundry?: unknown } | null : null;
  const data: SaveData = {
    version: 1,
    unlockedCores: CORE_IDS.filter((c) => INITIAL_CORES.includes(c) || pick(d.unlockedCores, CORE_IDS).includes(c)),
    repairedNpcs: pick(d.repairedNpcs, NPC_IDS),
    bossCleared: d.bossCleared === true,
    introSeen: d.introSeen === true,
    seen: pick(d.seen, SEEN),
    area: pick([d.area], AREAS)[0] ?? 'cellar',
    playerPos: pos && Number.isFinite(pos.x) && Number.isFinite(pos.y) ? { x: pos.x as number, y: pos.y as number } : null,
    field: { tower: Math.min(3, Math.floor(num(field?.tower))), foundry: Math.min(2, Math.floor(num(field?.foundry))) },
    playMs: num(d.playMs),
    retries: num(d.retries),
  };
  if (d.area === undefined) return migrate(data);
  return d.area === 'town' ? { ...data, ...fromOldTown(data.playerPos, !!field) } : data;
}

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
    return coresFrom(npc).filter((c) => this.unlockCore(c));
  }
  setRepaired(id: NpcId, on: boolean): void {
    const rest = this.data.repairedNpcs.filter((n) => n !== id);
    this.data.repairedNpcs = on ? [...rest, id] : rest;
  }
  missingCores(npc: NpcDef): CoreId[] { return npc.requiredCores.filter((c) => !this.hasCore(c)); }
  hasSeen(key: SeenKey): boolean { return this.data.seen.includes(key); }
  /** はじめてなら記録して true */
  see(key: SeenKey): boolean {
    if (this.hasSeen(key)) return false;
    this.data.seen = [...this.data.seen, key];
    return true;
  }
  get repairedCount(): number { return this.data.repairedNpcs.length; }
  /** 0..1。街にいる機械のうち、直った割合 */
  get townRestored(): number { return TOWNSFOLK.filter((id) => this.isRepaired(id)).length / TOWNSFOLK.length; }
  /** 登りきった歯車の壁の数。クロックを直していれば全部 */
  get towerDone(): number { return this.isRepaired('clock') ? 3 : this.data.field.tower; }
  /** とかした氷の数。ファーネスを直していれば全部 */
  get foundryDone(): number { return this.isRepaired('furnace') ? 2 : this.data.field.foundry; }
  done(d: Done): boolean { return d === 'ice1' ? this.foundryDone >= 1 : d === 'ice2' ? this.foundryDone >= 2 : this.isRepaired(d); }
  get bossReady(): boolean { return NPC_IDS.every((id) => this.isRepaired(id)); }

  private read(): SaveData | null {
    try {
      const raw = this.storage()?.getItem(KEY);
      if (!raw) return null;
      return sanitize(JSON.parse(raw));
    } catch { return null; }
  }
}

export const state = new GameState(() => {
  try { return typeof localStorage === 'undefined' ? null : localStorage; } catch { return null; }
});
