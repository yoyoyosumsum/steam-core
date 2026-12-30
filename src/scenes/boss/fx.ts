import Phaser from 'phaser';
import { text } from '../../ui/text';

const pick = Phaser.Math.Between;

/** ボス戦で使い回す小さな演出。どれも出しっぱなしで、進行を待たせない */
export class Fx {
  constructor(private scene: Phaser.Scene, private depth = 40) {}

  steam(x: number, y: number, o: { n?: number; spread?: number; rise?: number; tint?: number; scale?: number; alpha?: number } = {}): void {
    const { n = 3, spread = 10, rise = 26, tint = 0xffffff, scale = 1, alpha = 0.9 } = o;
    for (let i = 0; i < n; i++) {
      const s = this.scene.add.image(x + pick(-spread, spread), y + pick(-4, 4), 'fx_steam', 0).setDepth(this.depth).setTint(tint).setScale(scale).setAlpha(alpha);
      const life = pick(380, 620);
      this.scene.tweens.add({ targets: s, y: s.y - rise - pick(0, 14), x: s.x + pick(-spread, spread), alpha: 0, duration: life, onUpdate: (t) => s.setFrame(Math.min(3, Math.floor(t.progress * 4))), onComplete: () => s.destroy() });
    }
  }

  sparks(x: number, y: number, o: { n?: number; dist?: number; tint?: number; up?: boolean } = {}): void {
    const { n = 6, dist = 34, tint = 0xffffff, up = false } = o;
    for (let i = 0; i < n; i++) {
      const a = up ? Phaser.Math.FloatBetween(Math.PI * 1.1, Math.PI * 1.9) : Phaser.Math.FloatBetween(0, Math.PI * 2);
      const d = dist * Phaser.Math.FloatBetween(0.5, 1.2);
      const s = this.scene.add.image(x, y, 'fx_spark', pick(0, 1)).setDepth(this.depth + 1).setTint(tint);
      this.scene.tweens.add({ targets: s, x: x + Math.cos(a) * d, y: y + Math.sin(a) * d, alpha: 0, duration: pick(220, 420), ease: 'Quad.easeOut', onUpdate: (t) => s.setFrame(Math.min(3, Math.floor(t.progress * 4))), onComplete: () => s.destroy() });
    }
  }

  glow(x: number, y: number, tint: number, o: { from?: number; to?: number; ms?: number; alpha?: number } = {}): void {
    const { from = 0.4, to = 1.6, ms = 320, alpha = 0.9 } = o;
    const s = this.scene.add.image(x, y, 'fx_glow').setDepth(this.depth).setTint(tint).setBlendMode(Phaser.BlendModes.ADD).setScale(from).setAlpha(alpha);
    this.scene.tweens.add({ targets: s, scale: to, alpha: 0, duration: ms, ease: 'Quad.easeOut', onComplete: () => s.destroy() });
  }

  /** 数字や短い言葉が跳ねて消える */
  pop(x: number, y: number, str: string, o: { color?: string; size?: 16 | 32 | 48; rise?: number; ms?: number } = {}): void {
    const { color = '#ffffff', size = 16, rise = 28, ms = 800 } = o;
    const t = text(this.scene, x, y, str, { color, size, origin: [0.5, 0.5], outline: '#17131a' }).setDepth(this.depth + 5);
    this.scene.tweens.add({ targets: t, y: y - rise, duration: 200, ease: 'Back.easeOut' });
    this.scene.tweens.add({ targets: t, alpha: 0, delay: ms - 200, duration: 200, onComplete: () => t.destroy() });
  }

  flash(color: number, alpha = 0.5, ms = 140): void {
    const r = this.scene.add.rectangle(0, 0, 640, 360, color, alpha).setOrigin(0, 0).setDepth(this.depth + 8);
    this.scene.tweens.add({ targets: r, alpha: 0, duration: ms, onComplete: () => r.destroy() });
  }
}
