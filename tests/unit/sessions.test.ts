import { beforeEach, describe, expect, it } from 'vitest';
import { boardToRows } from '../../src/core/board';
import { BossSession, calcDamage } from '../../src/core/bossSession';
import type { PieceFaller } from '../../src/core/faller';
import { PuzzleSession } from '../../src/core/puzzleSession';
import { BOSSES } from '../../src/data/bosses';
import { NPCS } from '../../src/data/npcs';
import type { SolutionStep } from '../../src/types';

const timing = { gravityMs: 1000, softDropRate: 2, lockDelayMs: 500, softLockRate: 4 };
const rules = { damagePerCell: 2, perfectMultiplier: 2, coolBonusMaxMs: 6000 };

/** プレイヤーの操作だけで1手置く */
function play(f: PieceFaller, [core, rot, x]: SolutionStep): void {
  f.selectSlot(f.deck.indexOf(core));
  while (f.active!.rot !== rot) f.rotate(1);
  while (f.active!.x !== x) if (!f.moveX(f.active!.x < x ? 1 : -1)) throw new Error('横移動できない');
  f.hardDrop();
}
function solveQuestion(s: PuzzleSession): void {
  const sol = s.question.solution;
  sol.forEach((step, i) => {
    play(s.faller, step);
    expect(s.checkClear()).toBe(i === sol.length - 1);
    if (i < sol.length - 1) s.faller.spawn();
  });
}

describe('通常NPC戦', () => {
  it.each(Object.values(NPCS))('$name を操作だけで3問とも解ける', (npc) => {
    const s = new PuzzleSession(npc, timing);
    for (let i = 0; i < s.total; i++) {
      expect(s.index).toBe(i);
      expect(s.faller.deck).toEqual(npc.questions[i].deck);
      solveQuestion(s);
      if (i < s.total - 1) {
        expect(s.status).toBe('questionCleared');
        s.advance();
      }
    }
    expect(s.status).toBe('cleared');
    expect(s.retriesUsed).toBe(0);
  });

  it('1体目のQ2クリア直後にだけコア2が解放され、ツモが2枠になる', () => {
    const s = new PuzzleSession(NPCS.lantern, timing);
    solveQuestion(s);
    expect(s.advance()).toEqual({ unlocked: undefined });
    expect(s.faller.deck).toEqual(['CORE_1']);
    solveQuestion(s);
    expect(s.advance()).toEqual({ unlocked: 'CORE_2' });
    expect(s.faller.deck).toEqual(['CORE_1', 'CORE_2']);
    expect(s.faller.slot).toBe(0);
  });

  it('置き間違えて完成できなくなったときだけ stuck。やり直すと戻る', () => {
    const s = new PuzzleSession(NPCS.lantern, timing);
    expect(s.stuck).toBe(false);
    play(s.faller, s.question.solution[0]);
    expect(s.checkClear()).toBe(false);
    expect(s.stuck).toBe(false);
    s.faller.spawn();
    play(s.faller, ['CORE_1', 0, 0]);
    expect(s.checkClear()).toBe(false);
    expect(s.stuck).toBe(true);
    s.retry();
    expect(s.stuck).toBe(false);
  });

  it('やり直すと盤面が空になり、回数が1減る。問題番号は変わらない', () => {
    const s = new PuzzleSession(NPCS.lantern, timing, 1);
    play(s.faller, ['CORE_1', 0, 0]);
    expect(s.checkClear()).toBe(false);
    expect(s.retry()).toBe('restarted');
    expect(s.index).toBe(1);
    expect(s.retriesLeft).toBe(4);
    expect(boardToRows(s.faller.board)).toEqual(Array(10).fill('......'));
    expect(s.faller.active).not.toBeNull();
  });

  it.each(Object.values(NPCS))('$name は maxRetries 回まで許し、超えたら失敗', (npc) => {
    const s = new PuzzleSession(npc, timing);
    for (let i = 0; i < npc.maxRetries; i++) expect(s.retry()).toBe('restarted');
    expect(s.retriesLeft).toBe(0);
    expect(s.status).toBe('playing');
    expect(s.retry()).toBe('failed');
    expect(s.status).toBe('failed');
    expect(s.retry()).toBe('failed');
  });

  it('やり直し回数は問題をまたいで共有する', () => {
    const s = new PuzzleSession(NPCS.lantern, timing);
    s.retry();
    solveQuestion(s);
    s.advance();
    s.retry();
    expect(s.retriesLeft).toBe(3);
  });

  it('失敗後の再挑戦は1問目・回数満タンから', () => {
    const s = new PuzzleSession(NPCS.clock, timing);
    solveQuestion(s);
    s.advance();
    expect(s.index).toBe(1);
    while (s.retry() !== 'failed');
    const again = new PuzzleSession(NPCS.clock, timing);
    expect(again.index).toBe(0);
    expect(again.retriesLeft).toBe(NPCS.clock.maxRetries);
  });

  it('クリア演出中のやり直し連打で回数が減らない', () => {
    const s = new PuzzleSession(NPCS.lantern, timing);
    solveQuestion(s);
    s.retry();
    expect(s.retriesUsed).toBe(0);
    expect(s.status).toBe('questionCleared');
  });

  it('範囲外の開始番号でも落ちない（デバッグ用URL）', () => {
    expect(new PuzzleSession(NPCS.lantern, timing, 99).index).toBe(2);
    expect(new PuzzleSession(NPCS.lantern, timing, -1).index).toBe(0);
  });
});

describe('ボス戦', () => {
  let s: BossSession;
  beforeEach(() => { s = new BossSession(BOSSES.giant, timing, rules); });
  const build = (n = Infinity) => s.blueprint.solution.slice(0, n).forEach((step) => { play(s.faller, step); s.faller.spawn(); });

  it('仮ステータス: HP320 / 100 / 攻撃20秒 / 守備12秒', () => {
    expect([s.bossHp, s.playerHp, s.timeLeftMs, BOSSES.giant.defenseMs]).toEqual([320, 100, 20_000, 12_000]);
  });
  it('ダメージ = 一致マス×2。パーフェクトだけ2倍', () => {
    expect(calcDamage(10, false, rules)).toBe(20);
    expect(calcDamage(35, false, rules)).toBe(70);
    expect(calcDamage(36, true, rules)).toBe(144);
  });
  it.each([0, 1, 2])('設計図%iを操作だけで組んでパーフェクト', (i) => {
    s.blueprintIndex = i - 1;
    s.release(true); // 目的の設計図を出す
    const hp = s.bossHp;
    build();
    expect(s.match.perfect).toBe(true);
    const total = s.match.total;
    const r = s.release()!;
    expect(r).toMatchObject({ perfect: true, matched: total, damage: total * 4, forced: false });
    expect(s.bossHp).toBe(hp - total * 4);
  });
  it('一致率が高くても100%未満なら倍率は付かない', () => {
    build(s.blueprint.solution.length - 1);
    const { matched, total } = s.match;
    expect(matched / total).toBeGreaterThan(0.8);
    expect(s.release()!.damage).toBe(matched * 2);
  });
  it('空白マスに置いてもペナルティなし', () => {
    build(2); // .BRRB. を2段
    const before = s.match.matched;
    play(s.faller, ['CORE_1', 0, 4]); // x=4,5 の床側は空白を含む
    expect(s.match.matched).toBeGreaterThanOrEqual(before);
  });
  it('Y放出: 盤面が空になり、時間を止めずに即座に次のお題が出る', () => {
    const first = s.blueprint;
    build(2);
    s.tickAttack(3000);
    const r = s.release()!;
    expect(r.pieces).toHaveLength(2);
    expect(boardToRows(r.board).at(-1)).toBe('.BRRB.');
    expect(s.phase).toBe('attack');
    expect(s.timeLeftMs).toBe(17_000);
    expect(s.faller.pieces).toHaveLength(0);
    expect(s.faller.active).not.toBeNull();
    expect(s.blueprint).not.toBe(first);
    expect(s.faller.deck).toEqual(s.blueprint.deck);
  });
  it('設計図は A→B→C→A と巡る', () => {
    const seen = [0, 1, 2, 3].map(() => { const b = s.blueprint; s.release(true); return BOSSES.giant.blueprints.indexOf(b); });
    expect(seen).toEqual([0, 1, 2, 0]);
  });
  it('何も積んでいなければY放出は不発', () => {
    expect(s.release()).toBeNull();
    expect(s.blueprintIndex).toBe(0);
  });
  it('時間切れで強制放出し、守備ターンへ', () => {
    build(3);
    const m = s.match.matched;
    expect(s.tickAttack(19_999)).toBe(false);
    expect(s.tickAttack(5)).toBe(true);
    expect(s.release(true)).toMatchObject({ forced: true, matched: m, damage: m * 2 });
    s.beginDefense();
    expect(s.phase).toBe('defense');
    expect(s.faller.active).toBeNull();
    expect(s.release(), '守備中は放出できない').toBeNull();
    expect(s.tickAttack(1000)).toBe(false);
  });
  it('空の盤面で時間切れになっても進行が止まらない', () => {
    s.tickAttack(99_999);
    expect(s.release(true)).toMatchObject({ damage: 0, matched: 0 });
    s.beginDefense();
    s.endDefense();
    expect(s.phase).toBe('attack');
    expect(s.turn).toBe(2);
    expect(s.faller.active).not.toBeNull();
  });
  it('冷却セルの延長は次の攻撃ターンだけに効き、上限がある', () => {
    s.beginDefense();
    for (let i = 0; i < 10; i++) s.addBonusTime(1500);
    expect(s.bonusMs).toBe(6000);
    s.endDefense();
    expect(s.turnMs).toBe(26_000);
    expect(s.timeLeftMs).toBe(26_000);
    s.beginDefense();
    s.endDefense();
    expect(s.timeLeftMs).toBe(20_000);
  });
  it('ボスHPが0で勝利。以後は何も起きない', () => {
    for (let i = 0; i < 3 && s.phase === 'attack'; i++) { build(); s.release(); }
    expect(s.bossHp).toBe(0);
    expect(s.phase).toBe('won');
    expect(s.release(true)).toBeNull();
    s.damagePlayer(999);
    expect(s.playerHp).toBe(100);
    expect(s.phase).toBe('won');
  });
  it('プレイヤーHPが0で敗北', () => {
    s.beginDefense();
    s.damagePlayer(60);
    expect(s.phase).toBe('defense');
    s.damagePlayer(60);
    expect([s.playerHp, s.phase]).toEqual([0, 'lost']);
    s.endDefense();
    expect(s.phase).toBe('lost');
  });
});
