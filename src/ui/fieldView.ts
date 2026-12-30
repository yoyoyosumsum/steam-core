import Phaser from 'phaser';
import { CELL } from '../config';
import { COLS, ROWS, type Board } from '../types';
import type { PieceFaller, PlacedPiece } from '../core/faller';
import { shapeOf } from '../core/board';
import { debug } from '../systems/debug';

export const FIELD_W = COLS * CELL;
export const FIELD_H = ROWS * CELL;
const FRAME_PAD = 16;

/**
 * 落下盤面の表示。PieceFaller の状態を毎フレーム sync() で写すだけで、ルールは持たない。
 * x,y は盤面セル(0,0)の左上。まわりに16pxの機械枠が付く。
 * hologram=true でボス戦の「設計図の透かし」を盤面の奥に描く。
 */
export class FieldView {
  readonly root: Phaser.GameObjects.Container;
  /** 背景ホログラムの層 */
  readonly holoLayer: Phaser.GameObjects.Container;
  /** 置いたツモの層 */
  readonly pieceLayer: Phaser.GameObjects.Container;
  /** ゴースト・落下中ツモの層 */
  readonly activeLayer: Phaser.GameObjects.Container;
  /** 盤面の手前の演出用 */
  readonly fxLayer: Phaser.GameObjects.Container;
  private ghost: Phaser.GameObjects.Graphics;
  private active: Phaser.GameObjects.Image;
  private sprites = new Map<number, Phaser.GameObjects.Image>();
  private holoCells: { x: number; y: number; img: Phaser.GameObjects.Image }[] = [];
  private vx = 0;
  private vy = 0;
  private lastActive: object | null = null;

  constructor(readonly scene: Phaser.Scene, readonly x: number, readonly y: number, readonly opts: { hologram?: boolean } = {}) {
    this.root = scene.add.container(x, y);
    const frame = scene.add.image(-FRAME_PAD, -FRAME_PAD, 'field_frame').setOrigin(0, 0);
    this.holoLayer = scene.add.container(0, 0);
    this.pieceLayer = scene.add.container(0, 0);
    this.activeLayer = scene.add.container(0, 0);
    this.fxLayer = scene.add.container(0, 0);
    this.ghost = scene.add.graphics();
    this.active = scene.add.image(0, 0, 'piece_CORE_1', 0).setOrigin(0, 0).setVisible(false);
    this.activeLayer.add([this.ghost, this.active]);
    this.root.add([frame, this.holoLayer, this.pieceLayer, this.activeLayer, this.fxLayer]);
  }

  /** セルの中心のワールド座標 */
  cellCenter(cx: number, cy: number): { x: number; y: number } {
    return { x: this.root.x + (cx + 0.5) * CELL, y: this.root.y + (cy + 0.5) * CELL };
  }

  /** ボス戦の設計図を盤面の奥に投影する。null で消す */
  setHologram(target: Board | null): void {
    this.holoLayer.removeAll(true);
    this.holoCells = [];
    if (!target || !this.opts.hologram) return;
    target.forEach((row, y) => row.forEach((c, x) => {
      if (c === '.') return;
      const img = this.scene.add.image(x * CELL, y * CELL, c === 'R' ? 'holo_R' : 'holo_B').setOrigin(0, 0).setAlpha(0);
      this.holoLayer.add(img);
      this.holoCells.push({ x, y, img });
      this.scene.tweens.add({ targets: img, alpha: 0.62, duration: 140, delay: (ROWS - 1 - y) * 18 });
    }));
  }

  sync(faller: PieceFaller, dt: number): void {
    const alive = new Set<number>();
    for (const p of faller.pieces) {
      alive.add(p.id);
      if (!this.sprites.has(p.id)) this.addPlaced(p);
    }
    for (const [id, img] of this.sprites) if (!alive.has(id)) { img.destroy(); this.sprites.delete(id); }

    const a = faller.active;
    this.ghost.clear();
    this.active.setVisible(!!a);
    if (!a) { this.lastActive = null; return; }
    const tx = a.x * CELL;
    const ty = a.y * CELL;
    if (this.lastActive !== a) {
      this.lastActive = a;
      this.vx = tx;
      this.vy = ty;
    } else {
      // 論理は1マス刻み、見た目だけ短く追従させてなめらかにする
      const k = 1 - Math.exp(-dt / 28);
      this.vx += (tx - this.vx) * k;
      this.vy += (ty - this.vy) * k;
      if (Math.abs(tx - this.vx) < 1) this.vx = tx;
      if (Math.abs(ty - this.vy) < 1) this.vy = ty;
    }
    this.active.setTexture(`piece_${a.coreId}`, a.rot).setPosition(Math.round(this.vx), Math.round(this.vy));

    const gy = faller.ghostY;
    if (debug.showGhost && gy !== null && gy !== a.y) {
      const s = shapeOf(a.coreId, a.rot);
      for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) {
        const red = s[i][j] === 'R';
        this.ghost.fillStyle(red ? 0xff4b3a : 0x7fd0e2, 0.16).fillRect((a.x + j) * CELL + 2, (gy + i) * CELL + 2, CELL - 4, CELL - 4);
        this.ghost.fillStyle(red ? 0xff9350 : 0xb9f0f5, 0.75);
        const gx = (a.x + j) * CELL + CELL / 2 - 2;
        const gyy = (gy + i) * CELL + CELL / 2 - 2;
        this.ghost.fillRect(gx, gyy, 4, 4);
      }
      this.ghost.lineStyle(2, 0xf0ffff, 0.6).strokeRect(a.x * CELL + 1, gy * CELL + 1, CELL * 2 - 2, CELL * 2 - 2);
    }
  }

  spriteOf(id: number): Phaser.GameObjects.Image | undefined { return this.sprites.get(id); }

  /** 置いたツモの絵を盤面から切り離して返す（飛ばす・崩す演出用）。以後の管理は呼び出し側 */
  detachPieces(): Phaser.GameObjects.Image[] {
    const list = [...this.sprites.values()];
    this.sprites.clear();
    list.forEach((img) => {
      const { x, y } = img;
      this.pieceLayer.remove(img);
      img.setPosition(this.root.x + x, this.root.y + y);
      this.scene.add.existing(img);
    });
    return list;
  }

  /** 設計図のうち、いま合っているマスを明るくする */
  highlightHologram(board: Board, target: Board): void {
    for (const c of this.holoCells) if (board[c.y][c.x] !== '.') c.img.setVisible(board[c.y][c.x] !== target[c.y][c.x]); else c.img.setVisible(true);
  }

  private addPlaced(p: PlacedPiece): void {
    const img = this.scene.add.image(p.x * CELL, p.y * CELL, `piece_${p.coreId}`, p.rot).setOrigin(0, 0);
    this.pieceLayer.add(img);
    this.sprites.set(p.id, img);
  }
}

/** お題の完成図を出す別枠モニター。モジュールの境目は見せず、マスの色だけを出す */
export class TargetMonitor {
  readonly root: Phaser.GameObjects.Container;
  private cells: Phaser.GameObjects.Container;
  constructor(readonly scene: Phaser.Scene, x: number, y: number) {
    this.root = scene.add.container(x, y);
    this.cells = scene.add.container(0, 0);
    this.root.add([scene.add.image(-FRAME_PAD, -FRAME_PAD, 'monitor_frame').setOrigin(0, 0), this.cells]);
  }
  setTarget(target: Board, animate = true): void {
    this.cells.removeAll(true);
    target.forEach((row, y) => row.forEach((c, x) => {
      if (c === '.') return;
      const img = this.scene.add.image(x * CELL, y * CELL, c === 'R' ? 'cell_R' : 'cell_B').setOrigin(0, 0);
      this.cells.add(img);
      if (animate) {
        img.setAlpha(0);
        this.scene.tweens.add({ targets: img, alpha: 1, duration: 120, delay: 60 + (ROWS - 1 - y) * 45 + x * 12 });
      }
    }));
  }
}
