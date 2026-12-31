import { beforeEach, describe, expect, it } from 'vitest';
import { boardToRows, parseRows } from '../../src/core/board';
import { BALANCE } from '../../src/data/balance';
import { PieceFaller, SPAWN_X, type FallTiming } from '../../src/core/faller';

const timing: FallTiming = { gravityMs: 1000, softDropRate: 2, lockDelayMs: 500, softLockRate: 4 };
let f: PieceFaller;
beforeEach(() => {
  f = new PieceFaller(['CORE_1', 'CORE_2', 'CORE_3'], { ...timing });
  f.reset();
});
const run = (ms: number, step = 16) => {
  const ev = [];
  for (let t = 0; t < ms; t += step) ev.push(...f.update(step));
  return ev;
};

describe('移動と回転', () => {
  it('中央の最上段・rot0 で出る', () => expect(f.active).toMatchObject({ x: SPAWN_X, y: 0, rot: 0, slot: 0, coreId: 'CORE_1' }));
  it('左右の壁で止まる（x は 0..4）', () => {
    while (f.moveX(-1));
    expect(f.active!.x).toBe(0);
    while (f.moveX(1));
    expect(f.active!.x).toBe(4);
  });
  it('積んだブロックにぶつかると横へ入れない', () => {
    f.board = parseRows(['BB....', 'BB....']);
    while (f.moveX(1));
    f.active!.y = 8;
    f.active!.x = 2;
    expect(f.moveX(-1)).toBe(false);
    f.active!.y = 6;
    expect(f.moveX(-1)).toBe(true);
  });
  it('Aで右回り、Bで左回り', () => {
    f.rotate(1);
    expect(f.active!.rot).toBe(1);
    f.rotate(-1);
    f.rotate(-1);
    expect(f.active!.rot).toBe(3);
  });
});

describe('落下中のツモ切替', () => {
  it('向き・位置・高さを保ったままコアだけ替わる', () => {
    f.rotate(1);
    f.moveX(1);
    run(2100);
    const { x, y, rot } = f.active!;
    expect(y).toBeGreaterThan(0);
    expect(f.selectSlot(2)).toBe(true);
    expect(f.active).toMatchObject({ coreId: 'CORE_3', slot: 2, x, y, rot });
  });
  it('L/Rは端で回り込む。存在しない枠や同じ枠は無視', () => {
    f.cycleSlot(-1);
    expect(f.slot).toBe(2);
    f.cycleSlot(1);
    expect(f.slot).toBe(0);
    expect(f.selectSlot(3)).toBe(false);
    expect(f.selectSlot(0)).toBe(false);
  });
  it('ツモが1種類だけなら切り替わらない', () => {
    f.reset(['CORE_1']);
    expect(f.cycleSlot(1)).toBe(false);
    expect(f.active!.coreId).toBe('CORE_1');
  });
  it('次のツモも選んだ枠のまま出る', () => {
    f.selectSlot(1);
    f.hardDrop();
    f.spawn();
    expect(f.active!.coreId).toBe('CORE_2');
    expect(f.active!.rot).toBe(0);
  });
});

describe('落下と固定', () => {
  it('自然落下は gravityMs ごとに1マス', () => {
    run(1008);
    expect(f.active!.y).toBe(1);
  });
  it('下を押しているあいだだけ softDropRate 倍で落ちる', () => {
    f.holdDown(true);
    run(2016);
    expect(f.active!.y).toBe(4);
    f.holdDown(false);
    run(2016);
    expect(f.active!.y).toBe(6);
  });
  it('下を押しっぱなしでも、次のツモには持ちこさない。押し直せばまた効く', () => {
    f.holdDown(true);
    f.active!.y = 8;
    expect(run(256).map((e) => e.type)).toContain('locked');
    f.spawn();
    f.holdDown(true);
    expect(f.softDropping).toBe(false);
    run(2016);
    expect(f.active!.y).toBe(2);
    f.holdDown(false);
    f.holdDown(true);
    expect(f.softDropping).toBe(true);
    run(1008);
    expect(f.active!.y).toBe(4);
  });
  it('つぎが出てくる前に離していれば、すぐに押して速くできる', () => {
    f.holdDown(true);
    f.hardDrop();
    f.holdDown(false);
    f.spawn();
    f.holdDown(true);
    expect(f.softDropping).toBe(true);
  });
  it('下の速さは、通常戦もボス戦も自然落下の12倍', () => {
    for (const t of [BALANCE.puzzle, BALANCE.boss]) expect(t.softDropRate).toBe(12);
  });
  it('ハードドロップは即固定。ゴーストの位置と一致する', () => {
    f.moveX(-1);
    const gy = f.ghostY;
    const [ev] = f.hardDrop();
    expect(ev).toMatchObject({ type: 'locked', hard: true, rowsDropped: 8, piece: { x: 1, y: gy } });
    expect(f.active).toBeNull();
    expect(boardToRows(f.board).slice(-2)).toEqual(['.BB...', '.RR...']);
    expect(f.pieces).toHaveLength(1);
  });
  it('接地してから lockDelayMs は固定されない', () => {
    f.active!.y = 8;
    expect(run(480).map((e) => e.type)).toEqual(['touch']);
    expect(f.active).not.toBeNull();
    expect(run(48).map((e) => e.type)).toContain('locked');
  });
  it('接地中に横へ動かすと猶予が戻り、段差から外れればまた落ちる', () => {
    f.board = parseRows(['..BB..', '..RR..']);
    f.active!.y = 6;
    run(400);
    expect(f.moveX(1)).toBe(true);
    run(400);
    expect(f.active!.y, '半分乗っている間は落ちない').toBe(6);
    f.moveX(1);
    expect(f.grounded).toBe(false);
    run(1008);
    expect(f.active!.y).toBe(7);
  });
  it('接地中の下入力は softLockRate 倍で固定を早める。落下の倍率には引きずられない', () => {
    f.timing.softDropRate = 100;
    f.active!.y = 8;
    f.holdDown(true);
    expect(run(112).map((e) => e.type)).toEqual(['touch']);
    expect(run(32).map((e) => e.type)).toContain('locked');
  });
  it('1フレームが長くても床を突き抜けない', () => {
    f.update(60_000);
    expect(f.active!.y).toBe(8);
  });
  it('timing の変更は実行中に反映される（デバッグパネル用）', () => {
    f.timing.gravityMs = 100;
    run(320);
    expect(f.active!.y).toBe(3);
  });
  it('paused の間は落下も操作も止まる', () => {
    f.paused = true;
    run(3000);
    expect(f.active!.y).toBe(0);
    expect(f.moveX(1)).toBe(false);
    expect(f.rotate(1)).toBe(false);
    expect(f.selectSlot(1)).toBe(false);
    expect(f.hardDrop()).toEqual([]);
  });
});

describe('積み上がり', () => {
  it('中央が塞がったら空いている列から出し、全部塞がったら blocked', () => {
    f.board = parseRows(['..BB..', ...Array(9).fill('..BB..')]);
    expect(f.spawn()).toBe(true);
    expect([0, 4]).toContain(f.active!.x);
    f.board = parseRows(Array(10).fill('.BBBB.'));
    expect(f.spawn()).toBe(false);
    expect(f.blocked).toBe(true);
    expect(f.active).toBeNull();
    f.reset();
    expect(f.blocked).toBe(false);
    expect(f.active).not.toBeNull();
  });
  it('takeAll で盤面が空になる', () => {
    f.hardDrop();
    const out = f.takeAll();
    expect(out.pieces).toHaveLength(1);
    expect(boardToRows(out.board).at(-1)).toBe('..RR..');
    expect(boardToRows(f.board)).toEqual(Array(10).fill('......'));
    expect(f.pieces).toHaveLength(0);
  });
});
