// ボス戦のターン進行とダメージ計算。守備モードの弾の挙動は defenseSim 側。Phaser非依存。
import type { Board, BossDef, PuzzleDef } from '../types';
import { matchStats, parseRows } from './board';
import { PieceFaller, type FallTiming } from './faller';

export interface BossRules { damagePerCell: number; perfectMultiplier: number; coolBonusMaxMs: number }
export interface ReleaseResult {
  matched: number;
  total: number;
  perfect: boolean;
  damage: number;
  forced: boolean;
  /** 放出した盤面（演出用） */
  board: Board;
  pieces: PieceFaller['pieces'];
}
export type BossPhase = 'attack' | 'defense' | 'won' | 'lost';

export const calcDamage = (matched: number, perfect: boolean, r: Pick<BossRules, 'damagePerCell' | 'perfectMultiplier'>): number =>
  Math.round(matched * r.damagePerCell * (perfect ? r.perfectMultiplier : 1));

export class BossSession {
  bossHp: number;
  playerHp: number;
  turn = 1;
  phase: BossPhase = 'attack';
  timeLeftMs = 0;
  /** この攻撃ターンの持ち時間（ゲージの分母） */
  turnMs = 0;
  /** 冷却セルで貯めた次ターンの延長 */
  bonusMs = 0;
  blueprintIndex = 0;
  target: Board;
  readonly faller: PieceFaller;

  constructor(readonly boss: BossDef, timing: FallTiming, readonly rules: BossRules) {
    this.bossHp = boss.hp;
    this.playerHp = boss.playerHp;
    this.target = parseRows(this.blueprint.rows);
    this.faller = new PieceFaller(this.blueprint.deck, timing);
    this.beginAttack();
  }

  get blueprint(): PuzzleDef { return this.boss.blueprints[this.blueprintIndex % this.boss.blueprints.length]; }
  get match() { return matchStats(this.faller.board, this.target); }

  beginAttack(): void {
    this.phase = 'attack';
    this.turnMs = this.boss.attackMs + this.bonusMs;
    this.timeLeftMs = this.turnMs;
    this.bonusMs = 0;
    this.loadBlueprint();
  }

  /** true を返したら時間切れ。呼び出し側が release(true) → beginDefense() する */
  tickAttack(dt: number): boolean {
    if (this.phase !== 'attack') return false;
    this.timeLeftMs = Math.max(0, this.timeLeftMs - dt);
    return this.timeLeftMs === 0;
  }

  /** 積んだツモを一気に放出。任意放出は何か積んでいる時だけ。放出後は即座に次のお題 */
  release(forced = false): ReleaseResult | null {
    if (this.phase !== 'attack') return null;
    if (!forced && this.faller.pieces.length === 0) return null;
    const m = this.match;
    const damage = calcDamage(m.matched, m.perfect, this.rules);
    const { board, pieces } = this.faller.takeAll();
    this.bossHp = Math.max(0, this.bossHp - damage);
    if (this.bossHp === 0) {
      this.phase = 'won';
      this.faller.active = null;
    } else {
      this.blueprintIndex++;
      this.loadBlueprint();
    }
    return { ...m, damage, forced, board, pieces };
  }

  beginDefense(): void {
    if (this.phase !== 'attack') return;
    this.phase = 'defense';
    this.faller.active = null;
  }
  endDefense(): void {
    if (this.phase !== 'defense') return;
    this.turn++;
    this.beginAttack();
  }
  damagePlayer(n: number): void {
    if (this.phase === 'won' || this.phase === 'lost') return;
    this.playerHp = Math.max(0, this.playerHp - n);
    if (this.playerHp === 0) this.phase = 'lost';
  }
  addBonusTime(ms: number): void {
    this.bonusMs = Math.min(this.rules.coolBonusMaxMs, this.bonusMs + ms);
  }

  private loadBlueprint(): void {
    this.target = parseRows(this.blueprint.rows);
    this.faller.reset(this.blueprint.deck);
  }
}
