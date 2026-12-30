import Phaser from 'phaser';
import { ARENA_H, ARENA_W, DefenseSim, SHIELD_Y, type BulletKind, type DefenseTuning } from '../../core/defenseSim';
import { audio } from '../../audio/index';
import { input } from '../../systems/input';
import { tween } from '../../systems/transition';
import type { Fx } from './fx';

/** 守備モードが BossScene に返す結果。BossScene はこれ以外のことを知らない */
export type DefenseOutcome =
  | { type: 'damage'; amount: number; x: number; y: number }
  | { type: 'bonus'; ms: number }
  | { type: 'fire' };

/**
 * 守備モードの差し込み口。別の方式を試すときは、この形を満たすクラスを作り
 * BossScene の makeDefense() で返すだけで丸ごと入れ替わる。
 */
export interface DefenseMode {
  readonly done: boolean;
  readonly timeLeftMs: number;
  /** 場の変形。終わると操作できる */
  enter(): Promise<void>;
  update(dt: number): DefenseOutcome[];
  leave(): Promise<void>;
  destroy(): void;
  probe(): { shieldX: number; bullets: { kind: BulletKind; x: number; y: number }[] };
}

const COLOR: Record<BulletKind, number> = { steam: 0xffffff, volt: 0xff4b3a, cool: 0x7fd0e2 };
const HERO_BACK = 12;
const PIPE_Y = 18;

export class ShieldDefense implements DefenseMode {
  private sim: DefenseSim;
  /** 盤面(0,0)を原点とする、場の中身 */
  private root: Phaser.GameObjects.Container;
  private pipes: Phaser.GameObjects.Container;
  private pipesBack: Phaser.GameObjects.Container;
  private marks: Phaser.GameObjects.Graphics;
  private shield: Phaser.GameObjects.Image;
  private hero: Phaser.GameObjects.Sprite;
  private sprites = new Map<number, Phaser.GameObjects.Image>();
  private warns: { x: number; kind: BulletKind; left: number; ms: number }[] = [];
  private bounce = 0;
  private heroHurt = 0;
  private t = 0;
  private lastTick = 99;

  constructor(private scene: Phaser.Scene, private fx: Fx, private ox: number, private oy: number, o: { seed: number; level: number; durationMs: number; tuning: DefenseTuning }) {
    this.sim = new DefenseSim(o);
    this.pipesBack = scene.add.container(0, -160).setDepth(9);
    this.pipes = scene.add.container(0, -160).setDepth(24);
    this.drawPipes();
    this.root = scene.add.container(ox, oy).setDepth(23).setAlpha(0);
    const floor = scene.add.graphics();
    floor.fillStyle(0x17131a, 0.55).fillRect(0, 0, ARENA_W, ARENA_H);
    // 逃すとダメージになる線
    floor.fillStyle(0x6b4a1e, 1).fillRect(0, ARENA_H - 10, ARENA_W, 10);
    floor.fillStyle(0xd9a741, 1).fillRect(0, ARENA_H - 10, ARENA_W, 2);
    for (let i = 0; i < 12; i++) floor.fillStyle(0x17131a, 1).fillRect(i * 14 + 4, ARENA_H - 6, 6, 4);
    // シールドの通り道
    floor.fillStyle(0xf0ffff, 0.12).fillRect(0, SHIELD_Y - 1, ARENA_W, 2);
    this.marks = scene.add.graphics();
    this.hero = scene.add.sprite(ARENA_W / 2, ARENA_H - 32, 'hero', HERO_BACK);
    this.shield = scene.add.image(ARENA_W / 2, SHIELD_Y, 'shield');
    this.shield.setDisplaySize(o.tuning.shieldW + 4, 16);
    this.root.add([floor, this.marks, this.hero, this.shield]);
  }

  get done(): boolean { return this.sim.done; }
  get timeLeftMs(): number { return this.sim.timeLeftMs; }

  async enter(): Promise<void> {
    audio.sfx('gate');
    this.hero.y = ARENA_H + 40;
    this.shield.setAlpha(0);
    this.scene.tweens.add({ targets: [this.pipes, this.pipesBack], y: 0, duration: 340, ease: 'Bounce.easeOut' });
    this.scene.tweens.add({ targets: this.root, alpha: 1, duration: 200 });
    await tween(this.scene, { targets: this.hero, y: ARENA_H - 32, duration: 320, ease: 'Quad.easeOut' });
    this.shield.setAlpha(1);
    this.bounce = 1;
    this.fx.sparks(this.ox + ARENA_W / 2, this.oy + SHIELD_Y, { n: 8, tint: 0xb9f0f5 });
    audio.sfx('block', { pitch: 1.3 });
  }

  update(dt: number): DefenseOutcome[] {
    this.t += dt;
    const dir = (input.isDown('right') ? 1 : 0) - (input.isDown('left') ? 1 : 0);
    const out: DefenseOutcome[] = [];
    for (const e of this.sim.update(dt, dir)) {
      if (e.type === 'warn') {
        // 同じ口・同じ種類の予告は1つにまとめる
        this.warns.push({ x: e.x, kind: e.kind, left: e.ms, ms: e.ms });
        if (e.kind === 'volt') audio.sfx('warn', { volume: 0.35 });
      } else if (e.type === 'fire') {
        const img = this.scene.add.image(e.x, 0, `bullet_${e.kind}`, 0);
        this.root.add(img);
        this.sprites.set(e.id, img);
        this.fx.steam(this.ox + e.x, this.oy + 2, { n: 1, spread: 2, rise: -18, tint: COLOR[e.kind], scale: 0.5, alpha: 0.7 });
        out.push({ type: 'fire' });
      } else if (e.type === 'block') {
        this.drop(e.id);
        this.bounce = 1;
        this.fx.steam(this.ox + e.x, this.oy + e.y, { n: 3, spread: 14, rise: 14, scale: 0.75 });
        this.fx.sparks(this.ox + e.x, this.oy + e.y, { n: 4, dist: 24, tint: 0xb9f0f5, up: true });
        audio.sfx('block', { pitch: 0.94 + Math.random() * 0.14 });
      } else if (e.type === 'zap') {
        this.drop(e.id);
        this.heroHurt = 420;
        this.fx.sparks(this.ox + e.x, this.oy + e.y, { n: 12, dist: 44, tint: 0xff4b3a });
        this.fx.glow(this.ox + e.x, this.oy + e.y, 0xff4b3a, { to: 1.2 });
        audio.sfx('zap');
        out.push({ type: 'damage', amount: e.damage, x: this.ox + e.x, y: this.oy + e.y });
      } else if (e.type === 'leak') {
        this.drop(e.id);
        this.heroHurt = 420;
        this.fx.steam(this.ox + e.x, this.oy + e.y, { n: 5, spread: 22, rise: 22 });
        audio.sfx('hurt');
        out.push({ type: 'damage', amount: e.damage, x: this.ox + e.x, y: this.oy + e.y });
      } else if (e.type === 'cool') {
        this.drop(e.id);
        this.bounce = 1;
        this.fx.glow(this.ox + e.x, this.oy + e.y, 0x7fd0e2, { to: 0.9 });
        this.fx.pop(this.ox + e.x, this.oy + e.y - 20, `+${(e.bonusMs / 1000).toFixed(1)}秒`, { color: '#b9f0f5' });
        audio.sfx('cool');
        out.push({ type: 'bonus', ms: e.bonusMs });
      }
    }
    this.render(dt, dir);
    const sec = Math.ceil(this.timeLeftMs / 1000);
    if (sec < this.lastTick && sec <= 3 && sec > 0) audio.sfx('tick', { volume: 0.6 });
    this.lastTick = sec;
    return out;
  }

  async leave(): Promise<void> {
    this.warns = [];
    this.marks.clear();
    this.sprites.forEach((s) => s.destroy());
    this.sprites.clear();
    this.scene.tweens.add({ targets: [this.pipes, this.pipesBack], y: -160, duration: 260, ease: 'Quad.easeIn' });
    await tween(this.scene, { targets: this.root, alpha: 0, duration: 240 });
  }
  destroy(): void {
    this.root.destroy(true);
    this.pipes.destroy(true);
    this.pipesBack.destroy(true);
  }
  probe() {
    return { shieldX: Math.round(this.sim.shieldX), bullets: this.sim.bullets.map((b) => ({ kind: b.kind, x: Math.round(b.x), y: Math.round(b.y) })) };
  }

  private drop(id: number): void { this.sprites.get(id)?.destroy(); this.sprites.delete(id); }

  private render(dt: number, dir: number): void {
    const f = Math.floor(this.t / 90) % 2;
    for (const b of this.sim.bullets) {
      const s = this.sprites.get(b.id);
      s?.setPosition(Math.round(b.x), Math.round(b.y)).setFrame(f).setAlpha(b.passed && b.kind !== 'steam' ? 0.35 : 1);
    }
    for (const [id, s] of this.sprites) if (!this.sim.bullets.some((b) => b.id === id)) { s.destroy(); this.sprites.delete(id); }

    this.bounce = Math.max(0, this.bounce - dt / 130);
    this.heroHurt = Math.max(0, this.heroHurt - dt);
    const x = Math.round(this.sim.shieldX);
    this.shield.setPosition(x, SHIELD_Y + Math.round(Math.sin(this.bounce * Math.PI) * 5));
    if (this.bounce > 0.6) this.shield.setTintFill(0xf0ffff); else this.shield.clearTint();
    this.hero.setPosition(x, ARENA_H - 32 + Math.round(this.bounce * 2));
    this.hero.setFrame(dir ? HERO_BACK + (Math.floor(this.t / 90) % 4) : HERO_BACK);
    const blink = this.heroHurt > 0 && Math.floor(this.t / 60) % 2 === 0;
    this.hero.setAlpha(blink ? 0.3 : 1);

    this.marks.clear();
    this.warns = this.warns.filter((w) => (w.left -= dt) > 0);
    for (const w of this.warns) {
      const p = 1 - w.left / w.ms;
      const c = COLOR[w.kind];
      const on = Math.floor(this.t / 60) % 2 === 0;
      const x0 = Math.round(w.x / 2) * 2;
      this.marks.fillStyle(c, on ? 0.95 : 0.5).fillRect(x0 - 8, 0, 16, 2 + Math.round(p * 3) * 2);
      if (w.kind === 'volt') {
        // 赤は「よける」弾なので、落ちてくる筋を薄く見せる
        for (let y = 12; y < 70 * p + 12; y += 10) this.marks.fillStyle(c, 0.4).fillRect(x0 - 1, y, 2, 6);
      }
    }
  }

  /** ボスの肩から場の上へ伸びる配管。太い管はボスの後ろ、噴き出し口は盤面の枠の手前に置く */
  private drawPipes(): void {
    const { ox } = this;
    const back = this.scene.add.graphics();
    const front = this.scene.add.graphics();
    const tube = (g: Phaser.GameObjects.Graphics, x: number, y: number, w: number, h: number, vertical: boolean) => {
      g.fillStyle(0x17131a, 1).fillRect(x - 2, y - 2, w + 4, h + 4);
      g.fillStyle(0x8d4a2f, 1).fillRect(x, y, w, h);
      if (vertical) g.fillStyle(0xe8a067, 1).fillRect(x + 2, y, 2, h).fillStyle(0x5b2c22, 1).fillRect(x + w - 4, y, 4, h);
      else g.fillStyle(0xe8a067, 1).fillRect(x, y + 2, w, 2).fillStyle(0x5b2c22, 1).fillRect(x, y + h - 4, w, 4);
    };
    const flange = (g: Phaser.GameObjects.Graphics, x: number, y: number, w: number, h: number) => {
      g.fillStyle(0x17131a, 1).fillRect(x, y, w, h);
      g.fillStyle(0xd9a741, 1).fillRect(x + 2, y + 2, w - 4, h - 4);
      g.fillStyle(0xf7dc86, 1).fillRect(x + 2, y + 2, w - 4, 2);
      g.fillStyle(0x6b4a1e, 1).fillRect(x + 2, y + h - 4, w - 4, 2);
    };
    const down = ox + 222;
    tube(back, down, 132, 60, 18, false);
    tube(back, down, PIPE_Y, 18, 132, true);
    tube(back, ox + 4, PIPE_Y, 236, 18, false);
    flange(back, down - 4, 86, 26, 12);
    flange(back, down - 4, 128, 26, 26);
    flange(back, down - 4, PIPE_Y - 4, 26, 26);
    flange(back, ox + 182, PIPE_Y - 4, 12, 26);
    for (let i = 0; i < 6; i++) {
      const x = ox + i * 28 + 14;
      tube(front, x - 6, PIPE_Y + 16, 12, 16, true);
      flange(front, x - 12, PIPE_Y + 30, 24, 14);
      front.fillStyle(0x241e26, 1).fillRect(x - 8, PIPE_Y + 38, 16, 4);
    }
    this.pipes.add(front);
    this.pipesBack.add(back);
  }
}
