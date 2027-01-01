import Phaser from 'phaser';
import { BALANCE } from '../../data/balance';
import { audio } from '../../audio/index';
import { debug } from '../../systems/debug';
import { input } from '../../systems/input';
import type { Dir } from '../../types';
import { DEPTH, type TownWorld } from './world';

const DIRS: readonly Dir[] = ['down', 'left', 'right', 'up'];
const HALF_W = 9;
const FOOT_H = 10;

/** 街を歩く主人公。座標は足元中央 */
export class Hero {
  readonly sprite: Phaser.GameObjects.Sprite;
  private shadow: Phaser.GameObjects.Ellipse;
  dir: Dir = 'up';
  moving = false;
  /** 宙に浮いている高さpx（影は地面に残る） */
  lift = 0;
  /** 最後に、ふつうに歩いていた場所。仕掛けの途中でやめても、ここから続けられる */
  safe: { x: number; y: number };
  private stepAcc = 0;

  constructor(private scene: Phaser.Scene, private world: TownWorld, public x: number, public y: number) {
    this.shadow = scene.add.ellipse(x, y, 24, 10, 0x17131a, 0.36).setDepth(DEPTH.shadow + 1);
    this.sprite = scene.add.sprite(x, y, 'hero', 12).setOrigin(0.5, 1);
    this.safe = { x, y };
    this.sync();
  }

  place(x: number, y: number, dir: Dir = this.dir): void { this.x = x; this.y = y; this.stop(dir); }
  /** 床に運ばれる。ぶつかる先へは動かない */
  push(dx: number, dy: number): void { if (this.free(this.x + dx, this.y + dy)) { this.x += dx; this.y += dy; } }
  stop(dir: Dir = this.dir): void {
    this.dir = dir;
    this.moving = false;
    this.sprite.stop();
    this.sprite.anims.timeScale = 1;
    this.sprite.setFrame(DIRS.indexOf(dir) * 4);
    this.sync();
  }
  setVisible(on: boolean): void { this.sprite.setVisible(on); this.shadow.setVisible(on); }

  update(dt: number): void {
    const ix = (input.isDown('right') ? 1 : 0) - (input.isDown('left') ? 1 : 0);
    const iy = (input.isDown('down') ? 1 : 0) - (input.isDown('up') ? 1 : 0);
    if (!ix && !iy) {
      if (this.moving) this.stop();
      return;
    }
    // 斜め移動中は、いま向いている方向がまだ押されていれば向きを保つ
    const keep = (this.dir === 'left' && ix < 0) || (this.dir === 'right' && ix > 0) || (this.dir === 'up' && iy < 0) || (this.dir === 'down' && iy > 0);
    if (!keep || !this.moving) this.dir = ix ? (ix < 0 ? 'left' : 'right') : iy < 0 ? 'up' : 'down';
    // Shift（パッドは B）を押しているあいだは走る
    const rate = input.isDown('b') ? BALANCE.town.runRate : 1;
    const sp = (BALANCE.town.walkSpeed * rate * Math.min(dt, 50)) / 1000 / (ix && iy ? Math.SQRT2 : 1);
    const ox = this.x; const oy = this.y;
    this.step(ix * sp, 0, !iy);
    this.step(0, iy * sp, !ix);
    this.moving = true;
    this.sprite.play(`hero-walk-${this.dir}`, true);
    this.sprite.anims.timeScale = rate;
    const moved = Math.hypot(this.x - ox, this.y - oy);
    this.stepAcc += moved;
    if (this.stepAcc > 34) { this.stepAcc = 0; audio.sfx('step', { pitch: (0.92 + Math.random() * 0.16) * this.world.footing(this.x, this.y), volume: 0.5 }); }
    this.sync();
  }

  private free(x: number, y: number): boolean {
    return debug.noclip || !this.world.blocked({ x: x - HALF_W, y: y - FOOT_H, w: HALF_W * 2, h: FOOT_H });
  }
  /** 1軸ぶん動かす。角に少し引っかかっただけなら横へ滑らせる */
  private step(dx: number, dy: number, assist: boolean): void {
    if (!dx && !dy) return;
    if (this.free(this.x + dx, this.y + dy)) { this.x += dx; this.y += dy; return; }
    if (!assist) return;
    const s = Math.max(Math.abs(dx), Math.abs(dy));
    for (const k of [6, 12]) for (const sgn of [-1, 1]) {
      if (dx && this.free(this.x + dx, this.y + sgn * k) && this.free(this.x, this.y + sgn * s)) { this.y += sgn * s; return; }
      if (dy && this.free(this.x + sgn * k, this.y + dy) && this.free(this.x + sgn * s, this.y)) { this.x += sgn * s; return; }
    }
  }
  sync(): void {
    this.sprite.setPosition(Math.round(this.x), Math.round(this.y - this.lift) + 2).setDepth(DEPTH.actor + this.y + (this.lift ? 40 : 0));
    this.shadow.setPosition(Math.round(this.x), Math.round(this.y) - 1);
  }
}
