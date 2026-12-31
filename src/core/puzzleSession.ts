// 通常NPC戦の進行（出題・やり直し回数・バトル中アンロック）。Phaser非依存。
import type { Board, CoreId, NpcDef, QuestionDef } from '../types';
import { isExactMatch, parseRows } from './board';
import { PieceFaller, type FallTiming } from './faller';
import { canFinish } from './solver';

export type PuzzleStatus = 'playing' | 'questionCleared' | 'cleared' | 'failed';

export class PuzzleSession {
  index = 0;
  retriesUsed = 0;
  status: PuzzleStatus = 'playing';
  target: Board;
  readonly faller: PieceFaller;

  constructor(readonly npc: NpcDef, timing: FallTiming, startIndex = 0) {
    this.index = Math.max(0, Math.min(startIndex, npc.questions.length - 1));
    this.target = parseRows(this.question.rows);
    this.faller = new PieceFaller(this.question.deck, timing);
    this.faller.reset();
  }

  get question(): QuestionDef { return this.npc.questions[this.index]; }
  get total(): number { return this.npc.questions.length; }
  /** やり直し回数はNPC1体（全問通し）で共有 */
  get retriesLeft(): number { return Math.max(0, this.npc.maxRetries - this.retriesUsed); }

  /** 置き間違えて、もうお題の形にならない。教えてくれる相手のときだけ使う（ふつうは指摘しない） */
  get stuck(): boolean { return this.status === 'playing' && !canFinish(this.faller.board, this.target, this.question.deck); }

  /** ツモが固定されるたびに呼ぶ */
  checkClear(): boolean {
    if (this.status !== 'playing' || !isExactMatch(this.faller.board, this.target)) return false;
    this.markCleared();
    return true;
  }

  /** デバッグの「即クリア」からも使う */
  markCleared(): void {
    if (this.status !== 'playing') return;
    this.status = this.index + 1 >= this.total ? 'cleared' : 'questionCleared';
  }

  /** 残り0回からさらにやり直すと失敗（街へ戻る。次に挑むときは1問目から） */
  retry(): 'restarted' | 'failed' {
    if (this.status === 'failed') return 'failed';
    // クリア演出中などに押されても回数を減らさない
    if (this.status !== 'playing') return 'restarted';
    if (this.retriesLeft <= 0) {
      this.status = 'failed';
      return 'failed';
    }
    this.retriesUsed++;
    this.faller.reset(this.question.deck);
    return 'restarted';
  }

  /** 次の問題へ。直前の問題で解放されたコアを返す */
  advance(): { unlocked?: CoreId } {
    if (this.status !== 'questionCleared') return {};
    const unlocked = this.question.unlockAfter;
    this.index++;
    this.status = 'playing';
    this.target = parseRows(this.question.rows);
    this.faller.slot = 0;
    this.faller.reset(this.question.deck);
    return { unlocked };
  }
}
