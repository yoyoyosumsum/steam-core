import Phaser from 'phaser';
import { GAME_H, GAME_W } from '../config';
import { cutOut, type Box } from '../core/cutOut';

/** 見せたい場所だけを明るく残し、ほかを暗くする */
export class Spotlight {
  private dim: Phaser.GameObjects.Graphics;
  private frame: Phaser.GameObjects.Graphics;
  constructor(private scene: Phaser.Scene, depth = 8500) {
    this.dim = scene.add.graphics().setDepth(depth).setScrollFactor(0).setAlpha(0);
    this.frame = scene.add.graphics().setDepth(depth + 1).setScrollFactor(0).setAlpha(0);
  }
  focus(holes: readonly Box[]): void {
    const { scene, dim, frame } = this;
    scene.tweens.killTweensOf([dim, frame]);
    dim.clear().fillStyle(0x0b0a0d, 1);
    frame.clear();
    for (const r of cutOut(GAME_W, GAME_H, holes)) dim.fillRect(r.x, r.y, r.w, r.h);
    for (const { x, y, w, h } of holes) {
      frame.fillStyle(0x17131a, 1).fillRect(x - 4, y - 4, w + 8, 2).fillRect(x - 4, y + h + 2, w + 8, 2).fillRect(x - 4, y - 4, 2, h + 8).fillRect(x + w + 2, y - 4, 2, h + 8);
      frame.fillStyle(0xffe08a, 1).fillRect(x - 2, y - 2, w + 4, 2).fillRect(x - 2, y + h, w + 4, 2).fillRect(x - 2, y, 2, h).fillRect(x + w, y, 2, h);
    }
    scene.tweens.add({ targets: dim, alpha: 0.76, duration: 180 });
    frame.setAlpha(1);
    scene.tweens.add({ targets: frame, alpha: 0.35, duration: 420, yoyo: true, repeat: -1 });
  }
  clear(): void {
    this.scene.tweens.killTweensOf([this.dim, this.frame]);
    this.frame.setAlpha(0);
    this.scene.tweens.add({ targets: this.dim, alpha: 0, duration: 140 });
  }
}
