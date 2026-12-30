import Phaser from 'phaser';
import type { CoreId } from '../types';
import { input } from '../systems/input';
import { text } from './text';

const W = 92;
const H = 44;
const GAP = 4;
export const SLOT_BAR_W = W * 3 + GAP * 2;

/** 画面上部の「ツモ1〜3」。使えない枠は鉄のシャッターが閉まっている */
export class SlotBar {
  readonly root: Phaser.GameObjects.Container;
  private slots: { g: Phaser.GameObjects.Graphics; icon: Phaser.GameObjects.Image; label: Phaser.GameObjects.Text; shutter: Phaser.GameObjects.Graphics }[] = [];
  private keyL: Phaser.GameObjects.Text;
  private keyR: Phaser.GameObjects.Text;
  private deck: readonly CoreId[] = [];
  private selected = -1;
  /** 切替を促す点滅 */
  attention = false;

  constructor(private scene: Phaser.Scene, x: number, y: number) {
    this.root = scene.add.container(x, y);
    for (let i = 0; i < 3; i++) {
      const sx = i * (W + GAP);
      const g = scene.add.graphics();
      const icon = scene.add.image(sx + 4, 2, 'coreicon_CORE_1').setOrigin(0, 0).setVisible(false);
      const label = text(scene, sx + 48, 12, `${i + 1}`, { color: '#b4b5b8' });
      const shutter = scene.add.graphics({ x: sx, y: 0 });
      this.drawShutter(shutter);
      this.root.add([g, icon, label, shutter]);
      this.slots.push({ g, icon, label, shutter });
    }
    this.keyL = text(scene, -4, 13, '', { color: '#f7dc86', origin: [1, 0] });
    this.keyR = text(scene, SLOT_BAR_W + 4, 13, '', { color: '#f7dc86' });
    this.root.add([this.keyL, this.keyR]);
  }

  setDeck(deck: readonly CoreId[], opts: { animateFrom?: number } = {}): void {
    this.deck = deck;
    this.slots.forEach((s, i) => {
      const id = deck[i];
      s.icon.setVisible(!!id);
      s.label.setVisible(!!id);
      if (id) { s.icon.setTexture(`coreicon_${id}`); s.label.setText(`コア${id.slice(-1)}`).setX(i * (W + GAP) + 46); }
      this.scene.tweens.killTweensOf(s.shutter);
      if (!id) s.shutter.setVisible(true).setScale(1, 1);
      else if (opts.animateFrom !== undefined && i >= opts.animateFrom) {
        s.shutter.setVisible(true).setScale(1, 1);
        this.scene.tweens.add({ targets: s.shutter, scaleY: 0, duration: 420, ease: 'Bounce.easeOut', onComplete: () => s.shutter.setVisible(false) });
      } else s.shutter.setVisible(false);
    });
    this.selected = -1;
  }

  update(slot: number): void {
    const multi = this.deck.length > 1;
    const blink = this.attention && Math.floor(this.scene.time.now / 220) % 2 === 0;
    this.keyL.setVisible(multi).setText(input.label('l')).setColor(blink ? '#ff4b3a' : '#f7dc86');
    this.keyR.setVisible(multi).setText(input.label('r')).setColor(blink ? '#ff4b3a' : '#f7dc86');
    if (slot === this.selected) return;
    const changed = this.selected >= 0;
    this.selected = slot;
    this.slots.forEach((s, i) => {
      const sx = i * (W + GAP);
      const on = i === slot && !!this.deck[i];
      s.g.clear();
      s.g.fillStyle(0x17131a, 1).fillRect(sx, 0, W, H);
      s.g.fillStyle(on ? 0xf7dc86 : 0x5a5a68, 1).fillRect(sx + 2, 0, W - 4, 2).fillRect(sx + 2, H - 2, W - 4, 2).fillRect(sx, 2, 2, H - 4).fillRect(sx + W - 2, 2, 2, H - 4);
      if (on) s.g.fillStyle(0x6b4a1e, 1).fillRect(sx + 2, 2, W - 4, H - 4);
      s.icon.setAlpha(on ? 1 : 0.55);
      s.label.setColor(on ? '#ffe08a' : '#85868f');
      if (on && changed) {
        s.icon.setY(-4);
        this.scene.tweens.add({ targets: s.icon, y: 2, duration: 120, ease: 'Back.easeOut' });
      }
    });
  }

  private drawShutter(g: Phaser.GameObjects.Graphics): void {
    g.fillStyle(0x17131a, 1).fillRect(0, 0, W, H);
    for (let i = 0; i < 5; i++) {
      g.fillStyle(0x3b3a45, 1).fillRect(2, 2 + i * 8, W - 4, 8);
      g.fillStyle(0x5a5a68, 1).fillRect(2, 2 + i * 8, W - 4, 2);
      g.fillStyle(0x241e26, 1).fillRect(2, 8 + i * 8, W - 4, 2);
    }
    g.fillStyle(0xa3762c, 1).fillRect(W / 2 - 8, H - 10, 16, 6);
    g.fillStyle(0xf7dc86, 1).fillRect(W / 2 - 8, H - 10, 16, 2);
  }
}
