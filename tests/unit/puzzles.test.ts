// 登録されている全問題の検算。npcs.ts / bosses.ts に問題を足せば自動で対象になる。
import { describe, expect, it } from 'vitest';
import { boardToRows, createBoard, dropPiece, isExactMatch, matchStats, parseRows } from '../../src/core/board';
import { solve } from '../../src/core/solver';
import { BOSSES } from '../../src/data/bosses';
import { NPCS, NPC_IDS } from '../../src/data/npcs';
import type { Board, PuzzleDef } from '../../src/types';

const ALL: [string, PuzzleDef][] = [
  ...NPC_IDS.flatMap((id) => NPCS[id].questions.map((q, i): [string, PuzzleDef] => [`${id} Q${i + 1}`, q])),
  ...Object.values(BOSSES).flatMap((b) => b.blueprints.map((q, i): [string, PuzzleDef] => [`${b.id} 設計図${'ABCDEFG'[i]}`, q])),
];

it('6体ぶんの18問とボス設計図3種が揃っている', () => {
  expect(NPC_IDS.flatMap((id) => NPCS[id].questions)).toHaveLength(18);
  expect(BOSSES.giant.blueprints).toHaveLength(3);
});

describe.each(ALL)('%s', (_label, q) => {
  it('solution は deck 内のコアだけを使う', () => {
    for (const [core, , x] of q.solution) {
      expect(q.deck).toContain(core);
      expect(x).toBeGreaterThanOrEqual(0);
      expect(x).toBeLessThanOrEqual(4);
    }
  });

  it('solution の順に落とすとお題と完全一致し、途中では一致しない', () => {
    const target = parseRows(q.rows);
    let b: Board = createBoard();
    q.solution.forEach(([core, rot, x], i) => {
      const next = dropPiece(b, core, rot, x);
      expect(next, `${i + 1}手目が置けない`).not.toBeNull();
      b = next!;
      if (i < q.solution.length - 1) expect(isExactMatch(b, target)).toBe(false);
    });
    expect(boardToRows(b)).toEqual(boardToRows(target));
    expect(isExactMatch(b, target)).toBe(true);
    expect(matchStats(b, target).perfect).toBe(true);
  });

  it('ツモ枠は最大3つで重複が無く、総当たりでも解ける', () => {
    expect(q.deck.length).toBeGreaterThanOrEqual(1);
    expect(q.deck.length).toBeLessThanOrEqual(3);
    expect(new Set(q.deck).size).toBe(q.deck.length);
    const r = solve(parseRows(q.rows), q.deck);
    expect(r.solvable).toBe(true);
    expect(r.pieces).toBe(q.solution.length);
  });
});

describe('お題に指定された難度と導線', () => {
  it('1体目: Q1は2手・Q2は4〜5手で、どちらもコア1だけ', () => {
    const [q1, q2, q3] = NPCS.lantern.questions;
    expect(q1.deck).toEqual(['CORE_1']);
    expect(q1.solution).toHaveLength(2);
    expect(q2.deck).toEqual(['CORE_1']);
    expect([4, 5]).toContain(q2.solution.length);
    expect(q2.unlockAfter).toBe('CORE_2');
    expect(q3.deck).toEqual(['CORE_1', 'CORE_2']);
  });
  it('1体目のQ3は2種類を切り替えないと解けない（切替の練習になっている）', () => {
    const q3 = NPCS.lantern.questions[2];
    for (const only of q3.deck) expect(solve(parseRows(q3.rows), [only]).solvable).toBe(false);
  });
  it.each(['spark', 'clock', 'furnace'] as const)('順不同で直せる%sは、ほかの2体と同じ難しさ（4手・5手・6手。行き止まりは10・17・55の前後）', (id) => {
    const qs = NPCS[id].questions;
    const r = qs.map((q) => solve(parseRows(q.rows), q.deck));
    expect(r.map((x) => [x.pieces, x.tilings])).toEqual([[4, 1], [5, 1], [6, 1]]);
    [10, 17, 55].forEach((n, i) => expect(Math.abs(r[i].deadEnds - n)).toBeLessThanOrEqual(2));
    // 2問目と3問目は、3種類とも使わないと解けない
    for (const k of [1, 2]) expect(r[k].usedCores).toEqual(qs[k].deck);
  });
  it('同じお題は二度と出ない', () => {
    const all = NPC_IDS.flatMap((id) => NPCS[id].questions.map((q) => q.rows.join('/')));
    expect(new Set(all).size).toBe(all.length);
  });
  it('どのNPCも、出題で使うコアはすべて requiredCores かバトル中の解放で賄える', () => {
    for (const id of NPC_IDS) {
      const have = new Set<string>(NPCS[id].requiredCores);
      for (const q of NPCS[id].questions) {
        q.deck.forEach((c) => expect(have, `${id} に ${c} が無い`).toContain(c));
        if (q.unlockAfter) have.add(q.unlockAfter);
      }
    }
  });
});
