import { beforeEach, describe, expect, it } from 'vitest';
import { GameState, type StorageLike } from '../../src/core/gameState';
import { AREAS, resolveSpawn } from '../../src/data/areas';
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
    expect(open()).toEqual(['lantern']);
    expect(s.missingCores(NPCS.boiler)).toEqual(['CORE_2']);
    expect(s.missingCores(NPCS.spark)).toEqual(['CORE_3', 'CORE_4']);
  });
  it('1体目→2体目→3体目と一本道で、4種そろうと残り3体が同時に開く', () => {
    expect(s.completeNpc(NPCS.lantern)).toEqual(['CORE_2']);
    expect(open()).toEqual(['boiler']);
    expect(s.completeNpc(NPCS.boiler)).toEqual(['CORE_3']);
    expect(open()).toEqual(['valve']);
    expect(s.completeNpc(NPCS.valve)).toEqual(['CORE_4']);
    expect(s.data.unlockedCores).toEqual(['CORE_1', 'CORE_2', 'CORE_3', 'CORE_4']);
    expect(open()).toEqual(['spark', 'clock', 'furnace']);
    expect(s.bossReady).toBe(false);
  });
  it.each([[['spark', 'clock', 'furnace']], [['furnace', 'clock', 'spark']], [['clock', 'furnace', 'spark']]] as [NpcId[]][])('後半は %s の順でもボスに挑める', (order) => {
    (['lantern', 'boiler', 'valve'] as const).forEach((id) => s.completeNpc(NPCS[id]));
    order.forEach((id, i) => {
      expect(open()).toContain(id);
      expect(s.bossReady).toBe(false);
      s.completeNpc(NPCS[id]);
      expect(open()).toHaveLength(2 - i);
    });
    expect(s.bossReady).toBe(true);
  });
  it('街の明るさは、地下の灯り番を数えずに、街の5体だけで決まる', () => {
    s.completeNpc(NPCS.lantern);
    expect(s.townRestored).toBe(0);
    s.completeNpc(NPCS.boiler);
    expect(s.townRestored).toBeCloseTo(1 / 5);
    NPC_IDS.forEach((id) => s.completeNpc(NPCS[id]));
    expect(s.townRestored).toBe(1);
  });
  it('いちどだけのことは、2回目からは false', () => {
    expect(s.see('retry')).toBe(true);
    expect(s.see('retry')).toBe(false);
    expect(s.hasSeen('retry')).toBe(true);
    expect(s.hasSeen('switch')).toBe(false);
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
    s.data.area = 'bend';
    s.see('screen');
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
    mem.setItem('steam-core-save-v1', JSON.stringify({ version: 1, unlockedCores: 'x', repairedNpcs: ['boiler', 'ghost', 'boiler'], area: 'moon', seen: ['retry', 'ghost'], playerPos: { x: 'a' }, playMs: -5 }));
    expect(s.load()).toBe(true);
    expect(s.data).toMatchObject({ unlockedCores: ['CORE_1'], repairedNpcs: ['boiler'], area: 'cellar', seen: ['retry'], playerPos: null, playMs: 0, retries: 0 });
    expect(() => s.missingCores(NPCS.valve)).not.toThrow();
  });
  describe('地下の通路ができる前のセーブ', () => {
    const old = (d: object) => mem.setItem('steam-core-save-v1', JSON.stringify({ version: 1, unlockedCores: ['CORE_1'], repairedNpcs: [], bossCleared: false, introSeen: true, playerPos: { x: 515, y: 1101 }, playMs: 0, retries: 0, ...d }));
    it('だれも直していなければ、門前広場の入口から。地下へ下りて灯り番に会える', () => {
      old({});
      expect(s.load()).toBe(true);
      expect(s.data).toMatchObject({ area: 'gate', playerPos: null, repairedNpcs: [] });
      expect(resolveSpawn({}, s.data)).toMatchObject({ area: 'gate', x: AREAS.gate.entries.bottom.x * 32 });
      expect(open()).toEqual(['lantern']);
    });
    it('門より北にいたセーブは、いまの街には同じ場所が無い。門をくぐった先の、汽車の広場から歩きはじめる', () => {
      old({ repairedNpcs: ['boiler'], playerPos: { x: 400, y: 600 } });
      s.load();
      expect(s.data).toMatchObject({ area: 'station', playerPos: null, field: { tower: 0, foundry: 0 } });
      expect(resolveSpawn({}, s.data)).toMatchObject({ area: 'station', x: AREAS.station.entries.south.x * 32 });
    });
    it('地下ができたあと、街が1枚だったころのセーブも同じ。地下にいたなら動かさない', () => {
      old({ area: 'town', seen: ['town'], playerPos: { x: 400, y: 300 } });
      s.load();
      expect(s.data).toMatchObject({ area: 'station', playerPos: null });
      old({ area: 'bend', seen: ['lantern'], playerPos: { x: 400, y: 300 } });
      s.load();
      expect(s.data).toMatchObject({ area: 'bend', playerPos: { x: 400, y: 300 } });
    });
    it.each([
      ['門の手前', 42, { area: 'gate', playerPos: null }],
      ['機関車のそば', 31, { area: 'station', playerPos: null }],
      ['中の岸', 18, { area: 'plaza', playerPos: { x: 640, y: 18 * 32 } }],
      ['ヴァルヴの前', 8, { area: 'plaza', playerPos: { x: 640, y: 8 * 32 } }],
    ])('門の前から広場までが1枚だったころのセーブ（%s）は、いまの同じ所から', (_, y, want) => {
      old({ area: 'town', seen: ['town'], repairedNpcs: ['lantern', 'boiler'], field: { tower: 1, foundry: 0 }, playerPos: { x: 640, y: y * 32 } });
      s.load();
      expect(s.data).toMatchObject({ ...want, field: { tower: 1, foundry: 0 } });
    });
    it.each([
      [['boiler'], ['CORE_1', 'CORE_2'], ['valve']],
      [['boiler', 'valve'], ['CORE_1', 'CORE_2', 'CORE_3'], ['spark', 'clock', 'furnace']],
      [['boiler', 'valve', 'spark'], ['CORE_1', 'CORE_2', 'CORE_3', 'CORE_4'], ['clock', 'furnace']],
    ])('%s を直したところから、手詰まりにならずに続けられる', (repairedNpcs, unlockedCores, next) => {
      old({ repairedNpcs, unlockedCores });
      expect(s.load()).toBe(true);
      expect(s.isRepaired('lantern')).toBe(true);
      expect(open()).toEqual(next);
      open().forEach((id) => s.completeNpc(NPCS[id]));
      open().forEach((id) => s.completeNpc(NPCS[id]));
      expect(s.bossReady).toBe(true);
    });
    it('ボス前・クリア後のセーブは、そのままボス前・クリア後', () => {
      old({ repairedNpcs: ['boiler', 'valve', 'spark', 'clock', 'furnace'], unlockedCores: ['CORE_1', 'CORE_2', 'CORE_3', 'CORE_4'], bossCleared: true });
      s.load();
      expect([s.bossReady, s.data.bossCleared]).toEqual([true, true]);
    });
  });
  it('仕掛けの進みぐあいは保存され、範囲の外の値は丸める。相手を直していれば、そこまでの仕掛けは全部済み', () => {
    s.data.field = { tower: 2, foundry: 1 };
    s.data.area = 'tower';
    s.data.playerPos = { x: 1, y: 2 };
    s.save();
    s.reset();
    s.load();
    expect(s.data).toMatchObject({ area: 'tower', playerPos: { x: 1, y: 2 }, field: { tower: 2, foundry: 1 } });
    expect([s.done('ice1'), s.done('ice2'), s.towerDone]).toEqual([true, false, 2]);
    mem.setItem('steam-core-save-v1', JSON.stringify({ version: 1, field: { tower: 99, foundry: -3 } }));
    s.load();
    expect(s.data.field).toEqual({ tower: 3, foundry: 0 });
    s.reset();
    s.setRepaired('clock', true);
    s.setRepaired('furnace', true);
    expect([s.towerDone, s.foundryDone, s.done('ice2')]).toEqual([3, 2, true]);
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
