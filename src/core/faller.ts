// 落下中ツモの操作と、置いたツモの記録。Phaser非依存。
import { ROWS, type Board, type CoreId, type Rot } from '../types';
import { canPlace, createBoard, landingY, placePiece, shapeOf } from './board';

export interface PlacedPiece { id: number; coreId: CoreId; rot: Rot; x: number; y: number }
export interface ActivePiece { coreId: CoreId; slot: number; rot: Rot; x: number; y: number }
/** 下を押しているあいだ、softDropRate=落下 / softLockRate=接地してから固定まで が何倍の速さで進むか */
export interface FallTiming { gravityMs: number; softDropRate: number; lockDelayMs: number; softLockRate: number }

export type FallerEvent =
  | { type: 'step' }
  | { type: 'touch' }
  | { type: 'locked'; piece: PlacedPiece; hard: boolean; rowsDropped: number }
  /** 積み上がりすぎて次のツモが出せない */
  | { type: 'blocked' };

export const SPAWN_X = 2;

export class PieceFaller {
  board: Board = createBoard();
  pieces: PlacedPiece[] = [];
  active: ActivePiece | null = null;
  slot = 0;
  /** 演出中など、操作と落下を止める */
  paused = false;
  blocked = false;
  private gravityAcc = 0;
  private lockAcc = 0;
  private nextId = 1;
  private touching = false;
  private down = false;
  /** 出てくる前から下が押されていた。押し直すまで速くしない */
  private carried = false;

  /** timing はオブジェクト参照のまま保持し、デバッグパネルの変更を即反映する */
  constructor(public deck: readonly CoreId[], public timing: FallTiming) {}

  reset(deck: readonly CoreId[] = this.deck): void {
    this.deck = deck;
    this.board = createBoard();
    this.pieces = [];
    this.slot = Math.min(this.slot, deck.length - 1);
    this.blocked = false;
    this.spawn();
  }

  spawn(): boolean {
    this.gravityAcc = 0;
    this.lockAcc = 0;
    this.touching = false;
    this.carried = this.down;
    if (!canPlace(this.board, SPAWN_X, 0)) {
      // 中央が塞がっていても、左右に空きがあればそこから出す
      const alt = [1, 3, 0, 4].find((x) => canPlace(this.board, x, 0));
      if (alt === undefined) {
        this.active = null;
        this.blocked = true;
        return false;
      }
      this.active = { coreId: this.deck[this.slot], slot: this.slot, rot: 0, x: alt, y: 0 };
      return true;
    }
    this.active = { coreId: this.deck[this.slot], slot: this.slot, rot: 0, x: SPAWN_X, y: 0 };
    return true;
  }

  /** 下が押されているかを毎フレーム伝える。前のツモを落とした勢いは、次のツモに持ちこまない */
  holdDown(on: boolean): void {
    this.down = on;
    if (!on) this.carried = false;
  }
  get softDropping(): boolean { return this.down && !this.carried; }

  get canAct(): boolean { return !this.paused && this.active !== null; }
  get grounded(): boolean { return !!this.active && !canPlace(this.board, this.active.x, this.active.y + 1); }
  /** ゴースト表示用の着地y */
  get ghostY(): number | null { return this.active ? landingY(this.board, this.active.x, this.active.y) : null; }

  moveX(dx: -1 | 1): boolean {
    if (!this.canAct) return false;
    const a = this.active!;
    if (!canPlace(this.board, a.x + dx, a.y)) return false;
    a.x += dx;
    this.lockAcc = 0;
    return true;
  }

  /** dir=1 で右90°。2x2なので必ず回る */
  rotate(dir: -1 | 1): boolean {
    if (!this.canAct) return false;
    this.active!.rot = ((this.active!.rot + dir + 4) % 4) as Rot;
    return true;
  }

  /** 落下中でも切替可。向きは保つ */
  selectSlot(i: number): boolean {
    if (this.paused || i < 0 || i >= this.deck.length || i === this.slot) return false;
    this.slot = i;
    if (this.active) {
      this.active.slot = i;
      this.active.coreId = this.deck[i];
    }
    return true;
  }
  cycleSlot(dir: -1 | 1): boolean {
    return this.selectSlot((this.slot + dir + this.deck.length) % this.deck.length);
  }

  hardDrop(): FallerEvent[] {
    if (!this.canAct) return [];
    const a = this.active!;
    const from = a.y;
    a.y = landingY(this.board, a.x, a.y)!;
    return this.lock(true, a.y - from);
  }

  update(dt: number): FallerEvent[] {
    if (!this.canAct) return [];
    const a = this.active!;
    const ev: FallerEvent[] = [];
    if (this.grounded) {
      if (!this.touching) {
        this.touching = true;
        ev.push({ type: 'touch' });
      }
      this.gravityAcc = 0;
      this.lockAcc += this.softDropping ? dt * this.timing.softLockRate : dt;
      if (this.lockAcc >= this.timing.lockDelayMs) ev.push(...this.lock(false, 0));
      return ev;
    }
    this.touching = false;
    this.lockAcc = 0;
    const step = Math.max(8, this.timing.gravityMs);
    this.gravityAcc += this.softDropping ? dt * this.timing.softDropRate : dt;
    while (this.gravityAcc >= step && !this.grounded) {
      this.gravityAcc -= step;
      a.y++;
      ev.push({ type: 'step' });
    }
    return ev;
  }

  /** 積んだものを全部外す（ボス戦の放出） */
  takeAll(): { board: Board; pieces: PlacedPiece[] } {
    const out = { board: this.board, pieces: this.pieces };
    this.board = createBoard();
    this.pieces = [];
    this.blocked = false;
    return out;
  }

  private lock(hard: boolean, rowsDropped: number): FallerEvent[] {
    const a = this.active!;
    const piece: PlacedPiece = { id: this.nextId++, coreId: a.coreId, rot: a.rot, x: a.x, y: a.y };
    this.board = placePiece(this.board, shapeOf(a.coreId, a.rot), a.x, a.y);
    this.pieces = [...this.pieces, piece];
    this.active = null;
    return [{ type: 'locked', piece, hard, rowsDropped }];
  }
}
export const FIELD_ROWS = ROWS;
