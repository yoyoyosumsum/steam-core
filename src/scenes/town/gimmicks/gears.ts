import type Phaser from 'phaser';
import { TILE } from '../../../config';
import { audio } from '../../../audio/index';
import { GearWall } from '../../../core/field/gearWall';
import { state } from '../../../core/gameState';
import { gearTuning, type GearPlace } from '../../../data/fields';
import { input } from '../../../systems/input';
import { DEPTH } from '../world';
import type { FieldCtx, FieldTarget, Gimmick } from './types';

interface P { x: number; y: number }
const STEP = 1000 / 60;
const TEX: Record<number, string> = { 50: 'field_wheel_l', 29: 'field_wheel_m', 20: 'field_wheel_s' };
/** つかまっている手の下にぶら下がる */
const HANG = 20;

/** 時計塔の壁ひとつ。歯車につかまり、熱がたまる前に上の床へ登る */
export class GearGimmick implements Gimmick {
  private wall: GearWall;
  private wheels: { img: Phaser.GameObjects.Image; c: number; sign: number }[] = [];
  private levers: Phaser.GameObjects.Image[];
  private orbs: Phaser.GameObjects.Image[];
  /** 解いたあとの、歯車での行き来 */
  private lift: { path: P[]; t: number; ms: number; down: boolean } | null = null;
  private told = new Set<string>();
  private acc = 0;
  private puffAcc = 0;
  private held = 0;
  private beep = 0;

  constructor(private ctx: FieldCtx, readonly place: GearPlace, readonly index: number) {
    const { scene } = ctx;
    const { def } = place;
    this.wall = new GearWall(def, gearTuning());
    def.ys.forEach((y, r) => def.xs.forEach((x, c) => {
      const sign = this.wall.spin(c, r) * (def.split ? this.wall.dirs[c] : this.wall.dirs[0]);
      scene.add.ellipse(x * TILE + 6, y * TILE + 8, place.drawR * 4 + 4, place.drawR * 4 + 4, 0x17131a, 0.34).setDepth(DEPTH.shadow);
      this.wheels.push({ img: scene.add.image(x * TILE, y * TILE, TEX[place.drawR]).setDepth(DEPTH.shadow + 1), c, sign });
    }));
    this.orbs = def.orbs.map((_, k) => { const o = this.wall.orbAt(k); return scene.add.image(o.x * TILE, o.y * TILE, 'field_orb', 0).setDepth(DEPTH.shadow + 2); });
    this.levers = def.levers.map((x) => scene.add.image(x * TILE, place.leverY * TILE, 'field_lever', 0).setOrigin(0.5, 1).setDepth(DEPTH.actor + place.leverY * TILE));
  }

  get solved(): boolean { return state.towerDone > this.index; }
  get holding(): boolean { return !!this.lift || !['floor', 'top'].includes(this.wall.mode); }
  get safe(): boolean { return !this.holding; }
  refresh(): void { /* 解いたかどうかは、そのつど state を見る */ }
  probe(): unknown {
    const w = this.wall;
    return { mode: this.lift ? 'lift' : w.mode, gear: [...w.gear], reach: w.reach, dirs: [...w.dirs], heat: Math.round(w.heat * 100) / 100, tries: w.tries, solved: this.solved };
  }
  /** 下に立ったときから登りきるまで、壁ぜんぶを画面に入れる */
  frame(): { y: number } | null {
    const { floorY, ledgeY } = this.place;
    const y = this.ctx.hero.y / TILE;
    return y > ledgeY + 0.6 && y < floorY + 1.35 ? { y: (floorY - 4.1) * TILE } : null;
  }
  private once(key: string, text: string): void { if (!this.told.has(key)) { this.told.add(key); this.ctx.note(text); } }

  update(dt: number, free: boolean): void {
    const { hero } = this.ctx;
    if (this.lift) this.ride(dt);
    else {
      if (free && this.wall.mode !== 'ride') this.tryGrasp(dt);
      this.acc += dt;
      while (this.acc >= STEP) { this.acc -= STEP; this.tick(free); }
    }
    this.draw(dt);
    if (this.holding) hero.sync();
  }

  /** 歯車の下で上を押すとつかまる。解いた壁では、そのまま上の床まで運ばれる */
  private tryGrasp(dt: number): void {
    const { hero } = this.ctx;
    const { def, floorY, ledgeY } = this.place;
    const x = hero.x / TILE; const y = hero.y / TILE;
    const c = y < floorY + 0.35 && y > floorY - 0.5 ? this.wall.graspable(x) : -1;
    if (c >= 0) {
      if (!this.solved) this.once('how', `歯車の下で ${input.label('up')} を 押すと つかまれる`);
      this.held = input.isDown('up') && !input.isDown('left') && !input.isDown('right') ? this.held + dt : 0;
      if (this.held < 90) return;
      this.held = 0;
      audio.sfx('land');
      if (this.solved) return this.carry(c, false);
      this.wall.grasp(c);
      hero.stop('up');
      this.once('hop', '行きたいほうを 押しておくと、 近づいたときに 乗り移る');
      return;
    }
    // 手すりの切れ目から下を押すと、下りられる
    const edge = Math.ceil(ledgeY);
    if (Math.abs(x - def.xs[def.exit]) < 0.7 && y > edge - 0.45 && y < edge + 1.2 && input.isDown('down')) {
      this.held += dt;
      if (this.held > 260) { this.held = 0; this.carry(def.exit, true); }
    } else if (c < 0) this.held = 0;
  }
  private carry(c: number, down: boolean): void {
    const { def, floorY, ledgeY } = this.place;
    const { hero } = this.ctx;
    const x = def.xs[def.exit];
    const up: P[] = [{ x: def.xs[c], y: floorY }, { x: def.xs[c], y: def.ys[def.ys.length - 1] + 0.6 }, { x, y: def.ys[0] - 0.2 }, { x, y: ledgeY }];
    const path = down ? [...up].reverse() : up;
    path[0] = { x: hero.x / TILE, y: hero.y / TILE };
    audio.sfx('turn');
    hero.stop('up');
    this.lift = { path, t: 0, ms: 700 + def.ys.length * 260, down };
  }
  private ride(dt: number): void {
    const { hero, world } = this.ctx;
    const l = this.lift!;
    l.t += dt;
    const u = Math.min(1, l.t / l.ms);
    const k = u * (l.path.length - 1);
    const i = Math.min(l.path.length - 2, Math.floor(k));
    const [a, b] = [l.path[i], l.path[i + 1]];
    hero.x = (a.x + (b.x - a.x) * (k - i)) * TILE;
    hero.y = (a.y + (b.y - a.y) * (k - i)) * TILE;
    if (u < 1) return;
    this.lift = null;
    this.acc = 0;
    audio.sfx('land');
    world.puff(hero.x, hero.y, { rise: 10, ms: 420 });
    hero.place(hero.x, hero.y, l.down ? 'down' : 'up');
    if (this.wall.mode === 'top') this.wall.mode = 'floor';
  }

  private tick(free: boolean): void {
    const { wall } = this;
    const { hero, world, scene } = this.ctx;
    const dx = free ? (input.isDown('right') ? 1 : 0) - (input.isDown('left') ? 1 : 0) : 0;
    const dy = free ? (input.isDown('down') ? 1 : 0) - (input.isDown('up') ? 1 : 0) : 0;
    // 直ったあとの塔では、歯車がいつも元気に回っている
    const was = wall.mode;
    for (const e of wall.step(STEP, dx, dy)) {
      const px = wall.hand.x * TILE; const py = wall.hand.y * TILE;
      if (e === 'hop') { audio.sfx('land', { pitch: 1.3 }); world.puff(px, py, { rise: 8, ms: 320, alpha: 0.5 }); }
      else if (e === 'cool') { audio.sfx('cool'); world.burst(px, py + 10, 5, 24); this.once('cool', '水色の玉で、 熱が さめた'); }
      else if (e === 'overheat') { audio.sfx('steam'); audio.sfx('hurt', { volume: 0.5 }); scene.cameras.main.shake(140, 0.005); world.burst(px, py, 10, 50); this.once('hot', '歯車が 熱くなりすぎて 止まった。 もとの床へ 戻される'); }
      else if (e === 'rewind') audio.sfx('turn');
      else if (e === 'dropped') { hero.place(hero.x, this.place.floorY * TILE, 'up'); audio.sfx('land'); }
      else if (e === 'top') this.reached();
    }
    if (wall.mode === 'floor' || wall.mode === 'top') return;
    const h = wall.hand;
    hero.x = h.x * TILE;
    hero.y = h.y * TILE + HANG;
    if (was !== wall.mode) return;
    if (wall.mode === 'ride' && wall.heat > 0.66 && (this.beep += STEP) > 260) { this.beep = 0; audio.sfx('warn', { volume: 0.6 }); }
  }
  private reached(): void {
    const { hero, ctx } = { hero: this.ctx.hero, ctx: this.ctx };
    const { def, ledgeY } = this.place;
    audio.sfx('clear');
    ctx.world.burst(hero.x, hero.y, 10, 60);
    state.data.field.tower = Math.max(state.data.field.tower, this.index + 1);
    this.lift = { path: [{ x: hero.x / TILE, y: hero.y / TILE }, { x: def.xs[def.exit], y: ledgeY }], t: 0, ms: 260, down: false };
    hero.safe = { x: def.xs[def.exit] * TILE, y: ledgeY * TILE };
    ctx.save();
    this.once('solved', '登りきった。 この歯車は もう 熱くならない');
  }

  private draw(dt: number): void {
    const { wall } = this;
    const hot = wall.mode === 'floor' || wall.mode === 'top' ? 0 : wall.heat;
    const c = (k: number) => Math.round(255 - (255 - k) * Math.min(1, hot * 1.05));
    const tint = (255 << 16) | (c(92) << 8) | c(70);
    for (const w of this.wheels) {
      const spin = this.solved && state.isRepaired('clock') ? 1 : 0;
      w.img.setAngle(-wall.turned[w.c] * w.sign - (spin ? w.sign * this.ctx.scene.time.now * 0.03 : 0));
      if (hot > 0.02) w.img.setTint(tint); else w.img.clearTint();
    }
    const blink = Math.floor(this.ctx.scene.time.now / 300) % 2;
    this.orbs.forEach((o, k) => o.setVisible(!this.solved && !wall.got.has(k)).setFrame(blink));
    this.levers.forEach((l, k) => l.setFrame(wall.dirs[k] > 0 ? 0 : 1));
    if (hot < 0.5) return;
    this.puffAcc += dt;
    if (this.puffAcc < 260 - hot * 160) return;
    this.puffAcc = 0;
    const w = this.wheels[Math.floor(Math.random() * this.wheels.length)].img;
    this.ctx.world.puff(w.x + (Math.random() - 0.5) * w.width * 0.7, w.y, { rise: 30, ms: 700, alpha: 0.6, depth: DEPTH.actor + 3000 });
  }

  target(): FieldTarget | null {
    if (this.holding) return null;
    const { hero } = this.ctx;
    const { def, leverY } = this.place;
    const k = def.levers.findIndex((x) => Math.abs(hero.x / TILE - x) < 0.8 && Math.abs(hero.y / TILE - leverY) < 0.95);
    if (k < 0) return null;
    return {
      id: `lever-${this.index}-${k}`, x: def.levers[k] * TILE, y: leverY * TILE - 64,
      use: () => {
        this.wall.flip(k);
        audio.sfx('switch');
        audio.sfx('turn', { volume: 0.6 });
        this.once('lever', def.split ? 'この列の歯車だけ、 回る向きが 変わった' : '歯車の 回る向きが 変わった');
      },
    };
  }
}
