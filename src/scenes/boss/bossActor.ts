import Phaser from 'phaser';
import { audio } from '../../audio/index';
import { text } from '../../ui/text';
import { drawPanel } from '../../ui/panel';
import type { Fx } from './fx';

const F = { idleA: 0, idleB: 1, attack: 2, hurt: 3, calm: 4 };
const BAR = { x: 398, y: 4, w: 236, h: 44 };

/** ボスの立ち絵・HPゲージ・ひとこと */
export class BossActor {
  readonly img: Phaser.GameObjects.Image;
  private g: Phaser.GameObjects.Graphics;
  private hpText: Phaser.GameObjects.Text;
  private bark: Phaser.GameObjects.Container | null = null;
  private heat: Phaser.GameObjects.Image;
  private shown: number;
  private trail: number;
  private target: number;
  private hurtMs = 0;
  private attackMs = 0;
  private shakeMs = 0;
  private t = 0;
  private puff = 0;
  private bx: number;
  private readonly by = 172;
  /** HPゲージ一式（フェード用） */
  readonly gauge: (Phaser.GameObjects.Graphics | Phaser.GameObjects.Text)[];
  calm = false;
  /** HP半分以下 */
  enraged = false;

  constructor(private scene: Phaser.Scene, private fx: Fx, name: string, private max: number, x: number) {
    this.bx = x;
    this.shown = this.trail = this.target = max;
    this.img = scene.add.image(this.bx, this.by, 'boss_giant', 0).setDepth(10);
    this.heat = scene.add.image(this.core.x, this.core.y, 'fx_glow').setDepth(11).setTint(0xff4b3a).setBlendMode(Phaser.BlendModes.ADD).setAlpha(0.35);
    this.g = scene.add.graphics().setDepth(30);
    const label = text(scene, BAR.x + 12, BAR.y + 8, name, { color: '#f7dc86' }).setDepth(31);
    this.hpText = text(scene, BAR.x + BAR.w - 12, BAR.y + 8, '', { origin: [1, 0] }).setDepth(31);
    this.gauge = [this.g, label, this.hpText];
    this.draw();
  }

  /** モジュールが突き刺さる炉心の位置 */
  get core(): { x: number; y: number } { return { x: this.bx, y: this.by + 20 }; }
  moveTo(x: number, ms: number): void {
    this.scene.tweens.addCounter({ from: this.bx, to: x, duration: ms, ease: 'Quad.easeInOut', onUpdate: (t) => { this.bx = Math.round(t.getValue() ?? x); } });
  }

  setHp(hp: number): void { this.target = hp; }

  hurt(damage: number, big: boolean): void {
    this.hurtMs = big ? 620 : 320;
    this.shakeMs = big ? 420 : 200;
    this.fx.sparks(this.core.x, this.core.y, { n: big ? 18 : 8, dist: big ? 90 : 46, tint: big ? 0xffe08a : 0xffffff });
    this.fx.glow(this.core.x, this.core.y, big ? 0xffe08a : 0xff9350, { to: big ? 3.2 : 1.6, ms: big ? 520 : 300 });
    this.fx.steam(this.core.x, this.core.y, { n: big ? 8 : 3, spread: big ? 50 : 20 });
    this.fx.pop(this.core.x, this.core.y - 40, String(damage), { size: big ? 48 : 32, color: big ? '#ffe08a' : '#ffffff', ms: big ? 1200 : 800, rise: big ? 40 : 28 });
    if (big) this.fx.pop(this.core.x, this.core.y + 24, 'パーフェクト！', { color: '#ff9350', ms: 1200, rise: 10 });
    this.scene.cameras.main.shake(big ? 320 : 130, big ? 0.012 : 0.005);
    audio.sfx(big ? 'hitPerfect' : 'hit');
  }
  attackPose(ms = 260): void { this.attackMs = ms; }

  say(str: string, ms = 2600): void {
    this.bark?.destroy(true);
    const w = Math.max(120, str.length * 16 + 32);
    const x = Math.min(636 - w, 496 - w / 2);
    const g = this.scene.add.graphics();
    drawPanel(g, 0, 0, w, 40, 'dialog');
    g.fillStyle(0xf8efd8, 1).fillTriangle(w / 2 - 8, 4, w / 2 + 8, 4, w / 2, -8);
    const c = this.scene.add.container(Math.round(x), 312, [g, text(this.scene, 16, 11, str)]).setDepth(32).setAlpha(0);
    this.bark = c;
    this.scene.tweens.add({ targets: c, alpha: 1, duration: 120 });
    this.scene.tweens.add({ targets: c, alpha: 0, delay: ms, duration: 200, onComplete: () => { if (this.bark === c) this.bark = null; c.destroy(true); } });
    for (let i = 0; i < 4; i++) this.scene.time.delayedCall(i * 90, () => audio.voice('giant'));
  }

  update(dt: number): void {
    this.t += dt;
    this.hurtMs = Math.max(0, this.hurtMs - dt);
    this.attackMs = Math.max(0, this.attackMs - dt);
    this.shakeMs = Math.max(0, this.shakeMs - dt);
    const slow = this.calm ? 1500 : this.enraged ? 340 : 620;
    const idle = Math.floor(this.t / slow) % 2 ? F.idleB : F.idleA;
    this.img.setFrame(this.calm ? F.calm : this.hurtMs > 0 ? F.hurt : this.attackMs > 0 ? F.attack : idle);
    const bob = Math.round(Math.sin(this.t / (this.enraged ? 260 : 520)) * 1.5) * 2;
    const sx = this.shakeMs > 0 ? Phaser.Math.Between(-3, 3) * 2 : 0;
    this.img.setPosition(this.bx + sx, this.by + bob);
    const pulse = 0.5 + 0.5 * Math.sin(this.t / (this.enraged ? 130 : 330));
    this.heat.setPosition(this.core.x + sx, this.core.y + bob).setAlpha(this.calm ? 0 : (this.enraged ? 0.45 : 0.22) + pulse * 0.2).setScale(0.9 + pulse * (this.enraged ? 0.5 : 0.2));
    this.puff += dt;
    if (!this.calm && this.puff > (this.enraged ? 480 : 1300)) {
      this.puff = 0;
      this.fx.steam(this.bx + (Math.random() < 0.5 ? -92 : 92), this.by - 60, { n: 2, spread: 8, rise: 34, alpha: 0.7 });
    }
    const before = this.shown + this.trail;
    this.shown += (this.target - this.shown) * (1 - Math.exp(-dt / 60));
    if (Math.abs(this.shown - this.target) < 0.6) this.shown = this.target;
    if (this.trail > this.shown) this.trail = Math.max(this.shown, this.trail - dt * 0.09); else this.trail = this.shown;
    if (before !== this.shown + this.trail) this.draw();
  }

  /** 熱が抜けて鎮まる */
  setCalm(): void { this.calm = true; }

  private draw(): void {
    const g = this.g.clear();
    drawPanel(g, BAR.x, BAR.y, BAR.w, BAR.h, 'dark');
    const x = BAR.x + 10;
    const y = BAR.y + 28;
    const w = BAR.w - 20;
    g.fillStyle(0x17131a, 1).fillRect(x, y, w, 10);
    const even = (v: number) => Math.round((w * v) / this.max / 2) * 2;
    g.fillStyle(0xf8efd8, 1).fillRect(x, y, even(this.trail), 10);
    g.fillStyle(0xc9262b, 1).fillRect(x, y, even(this.shown), 10);
    g.fillStyle(0xff9350, 1).fillRect(x, y, even(this.shown), 2);
    this.hpText.setText(`${Math.round(this.shown)}/${this.max}`);
  }
}
