import { beforeEach, describe, expect, it } from 'vitest';
import { GameState, type StorageLike } from '../../src/core/gameState';
import { NPCS, NPC_IDS } from '../../src/data/npcs';
import type { NpcId } from '../../src/types';

class Mem implements StorageLike {
  map = new Map<string, string>();
  getItem(k: string) { return this.map.get(k) ?? null; }
  setItem(k: string, v: string) { this.map.set(k, v); }
  removeItem(k: string) { this.map.delete(k); }
}
let mem: Mem;
let s: GameState;
beforeEach(() => { mem = new Mem(); s = new GameState(() => mem); });
const open = () => NPC_IDS.filter((id) => s.missingCores(NPCS[id]).length === 0 && !s.isRepaired(id));

describe('コア解放の導線', () => {
  it('最初は1体目だけ挑める', () => {
    expect(s.data.unlockedCores).toEqual(['CORE_1']);
    expect(open()).toEqual(['boiler']);
    expect(s.missingCores(NPCS.spark)).toEqual(['CORE_2', 'CORE_3']);
  });
  it('1体目→2体目→3体目と一本道で、4種そろうと残り2体が同時に開く', () => {
    expect(s.completeNpc(NPCS.boiler)).toEqual(['CORE_2']);
    expect(open()).toEqual(['valve']);
    expect(s.completeNpc(NPCS.valve)).toEqual(['CORE_3']);
    expect(open()).toEqual(['spark']);
    expect(s.completeNpc(NPCS.spark)).toEqual(['CORE_4']);
    expect(s.data.unlockedCores).toEqual(['CORE_1', 'CORE_2', 'CORE_3', 'CORE_4']);
    expect(open()).toEqual(['clock', 'furnace']);
    expect(s.bossReady).toBe(false);
  });
  it.each([[['clock', 'furnace']], [['furnace', 'clock']]] as [NpcId[]][])('後半は %s の順でもボスに挑める', (order) => {
    (['boiler', 'valve', 'spark'] as const).forEach((id) => s.completeNpc(NPCS[id]));
    s.completeNpc(NPCS[order[0]]);
    expect(open()).toEqual([order[1]]);
    expect(s.bossReady).toBe(false);
    s.completeNpc(NPCS[order[1]]);
    expect(s.bossReady).toBe(true);
  });
  it('同じNPCを直し直しても二重に数えない', () => {
    s.completeNpc(NPCS.boiler);
    expect(s.completeNpc(NPCS.boiler)).toEqual([]);
    expect(s.repairedCount).toBe(1);
  });
  it('デバッグ用のコア着脱・修理状態の切替', () => {
    s.unlockCore('CORE_4');
    expect(s.hasCore('CORE_4')).toBe(true);
    s.lockCore('CORE_4');
    expect(s.hasCore('CORE_4')).toBe(false);
    s.setRepaired('clock', true);
    s.setRepaired('clock', true);
    expect(s.repairedCount).toBe(1);
    s.setRepaired('clock', false);
    expect(s.repairedCount).toBe(0);
  });
});

describe('セーブ', () => {
  it('保存して読み戻すと同じ', () => {
    expect(s.hasSave()).toBe(false);
    s.completeNpc(NPCS.boiler);
    s.data.introSeen = true;
    s.data.playerPos = { x: 120, y: 340 };
    s.save();
    const t = new GameState(() => mem);
    expect(t.hasSave()).toBe(true);
    expect(t.load()).toBe(true);
    expect(t.data).toEqual(s.data);
  });
  it('消したセーブは読めない。reset で初期状態に戻る', () => {
    s.completeNpc(NPCS.boiler);
    s.save();
    s.clearSave();
    expect(s.load()).toBe(false);
    s.reset();
    expect(s.data.repairedNpcs).toEqual([]);
    expect(s.data.unlockedCores).toEqual(['CORE_1']);
  });
  it.each(['', '{', 'null', '42', '[]', '{"version":2}', '{"version":"1"}'])('読めないセーブ %j は無いものとして扱う', (raw) => {
    mem.setItem('steam-core-save-v1', raw);
    expect(s.hasSave()).toBe(false);
    expect(s.load()).toBe(false);
    expect(s.data.unlockedCores).toEqual(['CORE_1']);
  });
  it('一部が壊れたセーブは、読める部分だけ拾う', () => {
    mem.setItem('steam-core-save-v1', JSON.stringify({ version: 1, unlockedCores: 'x', repairedNpcs: ['boiler', 'ghost', 'boiler'], playerPos: { x: 'a' }, playMs: -5 }));
    expect(s.load()).toBe(true);
    expect(s.data).toMatchObject({ unlockedCores: ['CORE_1'], repairedNpcs: ['boiler'], playerPos: null, playMs: 0, retries: 0 });
    expect(() => s.missingCores(NPCS.valve)).not.toThrow();
  });
  it('storage が使えない環境でも落ちない', () => {
    const none = new GameState(() => null);
    const broken = new GameState(() => { throw new Error('denied'); });
    for (const g of [none, broken]) {
      expect(() => { g.save(); g.clearSave(); }).not.toThrow();
      expect(g.load()).toBe(false);
    }
  });
});
