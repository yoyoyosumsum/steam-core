import Phaser from 'phaser';
import { GAME_H, GAME_W } from '../config';
import { audio } from '../audio/index';
import { input } from '../systems/input';
import { drawPanel } from './panel';
import { text } from './text';

/** 画面中央に出す縦並びの選択メニュー。毎フレーム update() を呼び、決まったら番号が返る（B/Startは cancelIndex） */
export class SelectMenu {
  readonly root: Phaser.GameObjects.Container;
  private index = 0;
  private items: Phaser.GameObjects.Text[] = [];
  private cursor: Phaser.GameObjects.Text;
  private guard = 1;

  constructor(scene: Phaser.Scene, title: string, labels: string[], private cancelIndex = 0) {
    const w = Math.max(240, ...labels.map((l) => l.length * 16 + 96), title.length * 16 + 64);
    const h = 72 + labels.length * 30;
    const x = Math.round((GAME_W - w) / 2);
    const y = Math.round((GAME_H - h) / 2);
    const g = scene.add.graphics();
    g.fillStyle(0x0b0a0d, 0.6).fillRect(0, 0, GAME_W, GAME_H);
    drawPanel(g, x, y, w, h, 'brass');
    const head = text(scene, GAME_W / 2, y + 18, title, { color: '#f7dc86', origin: [0.5, 0] });
    this.items = labels.map((l, i) => text(scene, x + 60, y + 52 + i * 30, l));
    this.cursor = text(scene, x + 34, 0, '▶', { color: '#ff4b3a' });
    this.root = scene.add.container(0, 0, [g, head, ...this.items, this.cursor]).setDepth(9500).setScrollFactor(0);
    this.refresh();
  }
  update(): number | null {
    if (this.guard > 0) { this.guard--; return null; }
    const d = (input.repeated('down') ? 1 : 0) - (input.repeated('up') ? 1 : 0);
    if (d) {
      this.index = (this.index + d + this.items.length) % this.items.length;
      audio.sfx('cursor');
      this.refresh();
    }
    if (input.anyPressed('a', 'y')) { audio.sfx('confirm'); return this.index; }
    if (input.anyPressed('b', 'start')) { audio.sfx('cancel'); return this.cancelIndex; }
    return null;
  }
  destroy(): void { this.root.destroy(true); }
  private refresh(): void {
    this.items.forEach((t, i) => t.setColor(i === this.index ? '#ffe08a' : '#f8efd8'));
    this.cursor.setY(this.items[this.index].y);
  }
}
