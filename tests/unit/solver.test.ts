import { describe, expect, it } from 'vitest';
import { createBoard, dropPiece, isExactMatch, parseRows } from '../../src/core/board';
import { solve } from '../../src/core/solver';
import type { Board } from '../../src/types';

describe('問題づくり用ソルバー', () => {
  it('見つけた手順は実際に完成図になる', () => {
    const t = parseRows(['..RR..', '..BB..', 'BRBRRB', 'BRRBRB', '.BRRB.', '.RRRR.']);
    const r = solve(t, ['CORE_1', 'CORE_3', 'CORE_4']);
    expect(r.solvable).toBe(true);
    const b = r.solution!.reduce<Board>((acc, [c, rot, x]) => dropPiece(acc, c, rot, x)!, createBoard());
    expect(isExactMatch(b, t)).toBe(true);
  });
  it('入門問題は組み方1通り・順番2通り', () => {
    expect(solve(parseRows(['.BRRB.', '.BRRB.']), ['CORE_1'])).toMatchObject({ solvable: true, pieces: 2, orders: 2, tilings: 1, usedCores: ['CORE_1'] });
  });
  it('解けない理由を返す', () => {
    expect(solve(createBoard(), ['CORE_1']).reason).toContain('空');
    expect(solve(parseRows(['.BBB..', '.RRR..']), ['CORE_1']).reason).toContain('4の倍数');
    const wrongDeck = solve(parseRows(['.BBBB.', '.BRRB.', '.BRRB.', '.BRRB.']), ['CORE_1']);
    expect(wrongDeck.solvable).toBe(false);
    expect(wrongDeck.solution).toBeNull();
  });
  it('宙に浮いた形は解けない', () => {
    expect(solve(parseRows(['BB....', 'RR....', '......', '......']), ['CORE_1']).solvable).toBe(false);
  });
});
