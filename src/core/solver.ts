// 問題づくり用の検証器。お題と deck から「解けるか・何通りあるか」を数え上げる。Phaser非依存。
import { COLS, type Board, type CoreId, type Rot, type SolutionStep } from '../types';
import { createBoard, isExactMatch, landingY, placePiece, shapeOf } from './board';

export interface SolveResult {
  solvable: boolean;
  /** 必要なツモ数。2x2は必ず4マス埋めるので、お題が決まれば手数も1つに決まる（＝最少手数） */
  pieces: number;
  /** 置く順番まで区別した手順の数（同じ見た目になる回転は1つに数える） */
  orders: number;
  /** ツモの区切り方の数。1なら「正解の組み方は1通りで、順番だけ選べる」 */
  tilings: number;
  /** 途中までお題どおりなのに、もう完成できない盤面の数。多いほど迷いやすい */
  deadEnds: number;
  /** 実際に使うツモの種類（どれかの正解に登場するもの） */
  usedCores: CoreId[];
  solution: SolutionStep[] | null;
  /** 解けない理由（解けるときは無し） */
  reason?: string;
}

interface Move { step: SolutionStep; x: number; y: number; board: Board; cells: string }
interface Node { orders: number; tilings: Set<string>; first: SolutionStep[] | null }

const keyOf = (b: Board): string => b.map((r) => r.join('')).join('');

/** お題と食い違わない置き方だけを列挙する */
function movesFrom(b: Board, target: Board, deck: readonly CoreId[]): Move[] {
  const out: Move[] = [];
  for (let x = 0; x < COLS - 1; x++) {
    const y = landingY(b, x);
    if (y === null) continue;
    const seen = new Set<string>();
    for (const core of deck) for (const rot of [0, 1, 2, 3] as Rot[]) {
      const s = shapeOf(core, rot);
      const cells = s.flat().join('');
      if (seen.has(cells)) continue;
      seen.add(cells);
      if (s.every((row, i) => row.every((c, j) => target[y + i][x + j] === c))) {
        out.push({ step: [core, rot, x], x, y, board: placePiece(b, s, x, y), cells });
      }
    }
  }
  return out;
}

/** この盤面から、まだお題を完成できるか。置いたあとに動かせないので、false なら積み直すしかない */
export function canFinish(board: Board, target: Board, deck: readonly CoreId[]): boolean {
  if (board.some((row, y) => row.some((c, x) => c !== '.' && c !== target[y][x]))) return false;
  const dead = new Set<string>();
  const visit = (b: Board): boolean => {
    if (isExactMatch(b, target)) return true;
    const key = keyOf(b);
    if (dead.has(key)) return false;
    if (movesFrom(b, target, deck).some((m) => visit(m.board))) return true;
    dead.add(key);
    return false;
  };
  return visit(board);
}

export function solve(target: Board, deck: readonly CoreId[]): SolveResult {
  const filled = target.flat().filter((c) => c !== '.').length;
  const pieces = filled / 4;
  const fail = (reason: string, deadEnds = 0): SolveResult => ({ solvable: false, pieces: Math.ceil(pieces), orders: 0, tilings: 0, deadEnds, usedCores: [], solution: null, reason });
  if (filled === 0) return fail('完成図が空です');
  if (filled % 4 !== 0) return fail(`埋まるマスが ${filled} 個で、4の倍数ではありません`);

  const memo = new Map<string, Node>();
  const used = new Set<CoreId>();
  let deadEnds = 0;
  const visit = (b: Board): Node => {
    const key = keyOf(b);
    const hit = memo.get(key);
    if (hit) return hit;
    const node: Node = { orders: 0, tilings: new Set(), first: null };
    if (isExactMatch(b, target)) {
      node.orders = 1;
      node.tilings.add('');
      node.first = [];
    } else for (const m of movesFrom(b, target, deck)) {
      const rest = visit(m.board);
      if (!rest.orders) continue;
      node.orders += rest.orders;
      used.add(m.step[0]);
      node.first ??= [m.step, ...rest.first!];
      const tag = `${m.y}${m.x}${m.cells}`;
      rest.tilings.forEach((t) => node.tilings.add([...t.split('|').filter(Boolean), tag].sort().join('|')));
    }
    if (!node.orders) deadEnds++;
    memo.set(key, node);
    return node;
  };
  const root = visit(createBoard());
  if (!root.orders) return fail('このコア編成と落下ルールでは完成図になりません', deadEnds);
  return { solvable: true, pieces, orders: root.orders, tilings: root.tilings.size, deadEnds, usedCores: deck.filter((c) => used.has(c)), solution: root.first };
}

