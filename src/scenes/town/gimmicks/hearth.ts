import type Phaser from 'phaser';
import { TILE } from '../../../config';
import { audio } from '../../../audio/index';
import { Hearth, SHOT_WARN_MS, type HearthDef } from '../../../core/field/hearth';
import { state } from '../../../core/gameState';
import { HEARTH, hearthTuning, LID_POS, PILOT } from '../../../data/fields';
import { ensureTexture } from '../../../gfx/registry';
import { DEPTH } from '../world';
import type { FieldCtx, FieldTarget, Gimmick } from './types';

/** とけた範囲の縁を、ドット絵の粒にそろえる */
const DOT = 4;
interface Fire { def: HearthDef; sim: Hearth; flames: Phaser.GameObjects.Image[]; /** 絵で見せている、とけた半径 */ shown: number }
interface ShotArt { img: Phaser.GameObjects.Image; trail: number }

/** 溶鉱炉。蒸気が火を押し戻している。ふたを持って間に立つと、火が広がって氷がとける */
export class HearthGimmick implements Gimmick {
  /** 凍った床の上に、とけているところだけ元の床を重ねる */
  private frost: [Phaser.GameObjects.Image, Phaser.GameObjects.Image] | null = null;
  private hole: Phaser.GameObjects.Graphics;
  private fires: Fire[] = [];
  private shots = new Map<string, ShotArt>();
  private lid: Phaser.GameObjects.Image;
  private held = false;
  private g: Phaser.GameObjects.Graphics;
  private told = new Set<string>();
  private key = '';
  /** 勝ったあと、とけた範囲がいっぱいに広がっていく */
  private spreading: Fire | null = null;

  constructor(private ctx: FieldCtx) {
    const { scene } = ctx;
    this.hole = scene.make.graphics({}, false);
    for (const def of [PILOT, HEARTH]) {
      const wide = def === HEARTH;
      const flames = (wide ? def.lanes : [def.x]).map((x) => scene.add.image(x * TILE, (def.fireY + (wide ? 0.55 : 0.1)) * TILE, 'field_flame', 0).setOrigin(0.5, 1).setDepth(DEPTH.actor + (def.fireY + 0.4) * TILE));
      this.fires.push({ def, sim: new Hearth(def, hearthTuning()), flames, shown: def.r0 });
    }
    scene.add.image(PILOT.x * TILE, (PILOT.fireY + 0.5) * TILE, 'field_brazier').setOrigin(0.5, 1).setDepth(DEPTH.actor + (PILOT.fireY + 0.5) * TILE - 6);
    this.lid = scene.add.image(0, 0, 'field_lid').setOrigin(0.5, 1);
    this.g = scene.add.graphics().setDepth(DEPTH.actor - 1);
    this.refresh();
  }
  private get stage(): number { return state.foundryDone; }
  get holding(): boolean { return false; }
  get safe(): boolean { return true; }
  probe(): unknown {
    const f = this.fires[Math.min(1, this.stage)];
    return { stage: this.stage, lid: this.held, r: Math.round(f.sim.r * 100) / 100, shots: f.sim.shots.map((s) => ({ x: s.x, y: Math.round(f.sim.yOf(s) * 100) / 100, warn: s.t < 0 })), hits: f.sim.hits, blocked: f.sim.blocked };
  }
  private once(key: string, text: string): void { if (!this.told.has(key)) { this.told.add(key); this.ctx.note(text); } }

  refresh(): void {
    const { scene } = this.ctx;
    const frozen = this.stage < 2;
    if (frozen && !this.frost) {
      const cold = scene.add.image(0, 0, ensureTexture(scene, 'ground_foundry_cold')).setOrigin(0, 0).setDepth(0.4);
      const warm = scene.add.image(0, 0, ensureTexture(scene, 'ground_foundry')).setOrigin(0, 0).setDepth(0.5).setMask(this.hole.createGeometryMask());
      this.frost = [cold, warm];
    } else if (!frozen && this.frost && !this.spreading) { this.frost.forEach((o) => o.clearMask().destroy()); this.frost = null; }
    if (!frozen) this.held = false;
    this.key = '';
  }

  update(dt: number, free: boolean): void {
    const { hero } = this.ctx;
    const at = { x: hero.x / TILE, y: hero.y / TILE };
    this.fires.forEach((f, k) => {
      // とけきったあとは、通り道がすっかり出るところまで広がって止まる
      if (this.stage > k) { if (this.spreading !== f) f.shown = Math.min(f.def.goal + 0.6, f.shown + dt * 0.002); return; }
      // 遠くにいるあいだも、火と蒸気は動いている
      const lid = this.held ? at : null;
      for (const e of f.sim.step(dt, lid)) {
        if (e.type === 'block') this.blocked(e.x, e.y);
        else if (e.type === 'hit') this.struck(f, e.x, e.y);
        else if (e.type === 'thawPipe') { if (this.near(f)) audio.sfx('steam', { volume: 0.5 }); }
        else this.won(k);
      }
      if (f.sim.won) return;
      f.shown += (f.sim.r - f.shown) * Math.min(1, dt / 160);
      if (free && this.held && this.near(f) && f.sim.awake().length > 1) this.once('pipe', '凍っていた管が とけた。 ここからも 蒸気が 出てくる');
      if (free && !this.held && this.near(f)) this.once('watch', '蒸気が 当たるたびに、 火が 押し戻されている');
    });
    if (this.spreading) {
      const f = this.spreading;
      f.shown += dt * 0.022;
      if (f.shown > 34) { this.spreading = null; this.refresh(); }
    }
    this.drawHole();
    this.drawFires(dt);
    this.drawShots(dt);
    this.drawLid();
  }
  private near(f: Fire): boolean { const { hero } = this.ctx; return Math.abs(hero.x / TILE - f.def.x) < 8 && Math.abs(hero.y / TILE - f.def.fireY) < 5; }

  private blocked(x: number, y: number): void {
    audio.sfx('block', { pitch: 0.96 + Math.random() * 0.1 });
    for (const dx of [-18, 18]) this.ctx.world.puff(x * TILE, y * TILE, { dx, rise: 10, ms: 420 });
    this.once('block', '受けた！ 邪魔が なければ、 火は 自分で 広がっていく');
  }
  private struck(f: Fire, x: number, y: number): void {
    if (this.near(f)) audio.sfx('steam', { volume: 0.5, pitch: 1.2 });
    for (let i = 0; i < 3; i++) this.ctx.world.puff(x * TILE + (i - 1) * 12, y * TILE, { rise: 30, ms: 700, scale: i === 1 ? 2 : 1 });
    if (this.held && f.sim.blocked) this.once('hit', '火に 当たった。 広がった火が 押し戻される');
  }
  private won(k: number): void {
    const { world, scene, hero } = this.ctx;
    const f = this.fires[k];
    state.data.field.foundry = Math.max(state.data.field.foundry, k + 1);
    audio.sfx('clear');
    scene.cameras.main.shake(260, 0.006);
    for (const p of world.area.patches![k] ? [world.area.patches![k].at] : []) for (let i = 0; i < 10; i++) scene.time.delayedCall(i * 60, () => world.puff((p.x + Math.random() * p.w) * TILE, (p.y + Math.random() * p.h) * TILE, { scale: 2, rise: 50, ms: 1100 }));
    for (const s of f.sim.shots) this.drop(`${k}:${s.id}`);
    if (k === 1) {
      this.spreading = f;
      this.held = false;
      // 役目を終えたふたを、足元に置く
      this.lid.setPosition(hero.x + 26, hero.y).setDepth(DEPTH.actor + hero.y);
      this.ctx.note('火が 炉いっぱいに 広がった。 氷の壁が とけていく');
    } else this.ctx.note('氷が とけて、 道が 開いた。 ふたは まだ 使えそうだ');
    world.repatch();
    this.ctx.save();
  }

  /** とけているところの形を描きなおす */
  private drawHole(): void {
    if (!this.frost) return;
    const on = this.fires.map((f, k) => ({ x: f.def.x * TILE, y: f.def.fireY * TILE, r: Math.round(((this.stage > k && this.spreading !== f ? Math.max(f.shown, f.def.goal) : f.shown) * TILE) / DOT) * DOT }));
    const key = on.map((o) => o.r).join();
    if (key === this.key) return;
    this.key = key;
    this.hole.clear().fillStyle(0xffffff, 1);
    for (const { x, y, r } of on) for (let j = -r; j < r; j += DOT) {
      const half = Math.round(Math.sqrt(Math.max(0, r * r - (j + DOT / 2) ** 2)) / DOT) * DOT;
      if (half) this.hole.fillRect(x - half, y + j, half * 2, DOT);
    }
  }
  private drawFires(_dt: number): void {
    const now = this.ctx.scene.time.now;
    this.fires.forEach((f, k) => {
      const done = this.stage > k;
      const level = done ? 1.15 : (0.5 + 0.6 * ((f.sim.r - f.def.r0) / (f.def.goal - f.def.r0))) * (0.5 + 0.5 * f.sim.flare);
      f.flames.forEach((img, i) => {
        const mid = f.def.lanes[i] === f.def.x || f.flames.length === 1;
        // 端の火は、火が届いてから灯る
        const s = mid ? level : done || f.sim.awake().includes(i) ? level * 0.8 : 0;
        img.setVisible(s > 0.05).setFrame(Math.floor(now / 110 + i * 1.7) % 4).setScale(Math.max(0.2, Math.round(s * 8) / 8));
        if (s > 0.05) this.ctx.world.flash(img.x, img.y - 16, 60 + 70 * s, 0xff8a40, 0.5 + 0.06 * Math.sin(now / 90 + i));
      });
    });
  }
  private drop(id: string): void { this.shots.get(id)?.img.destroy(); this.shots.delete(id); }
  private drawShots(dt: number): void {
    const { scene, world } = this.ctx;
    this.g.clear();
    const live = new Set<string>();
    this.fires.forEach((f, k) => {
      if (this.stage > k) return;
      for (const s of f.sim.shots) {
        const x = s.x * TILE;
        if (s.t < 0) {
          // 次に出る管の口が、白く光る
          if (s.t > -SHOT_WARN_MS) {
            this.g.fillStyle(0xffffff, Math.floor(s.t / 70) % 2 ? 1 : 0.55).fillRect(x - 11, f.def.mouthY * TILE - 8, 22, 6);
            world.flash(x, f.def.mouthY * TILE, 40, 0xffffff, 0.7);
          }
          continue;
        }
        const id = `${k}:${s.id}`;
        live.add(id);
        let a = this.shots.get(id);
        if (!a) { a = { img: scene.add.image(x, 0, 'bullet_steam', 0).setScale(1.5), trail: 0 }; this.shots.set(id, a); if (this.near(f)) audio.sfx('steam', { volume: 0.28, pitch: 1.5 }); }
        const y = f.sim.yOf(s) * TILE;
        a.img.setPosition(x, y).setDepth(DEPTH.actor + y + 30).setFrame(Math.floor(s.t / 120) % 2);
        a.trail += dt;
        if (a.trail > 90) { a.trail = 0; world.puff(x, y - 6, { rise: 6, ms: 380, dx: (Math.random() - 0.5) * 10, alpha: 0.6, depth: DEPTH.actor + y + 29 }); }
      }
    });
    for (const id of [...this.shots.keys()]) if (!live.has(id)) this.drop(id);
  }
  private drawLid(): void {
    const { hero } = this.ctx;
    if (this.held) this.lid.setPosition(Math.round(hero.x), Math.round(hero.y) - 42 + (hero.moving && Math.floor(this.ctx.scene.time.now / 120) % 2 ? 2 : 0)).setDepth(DEPTH.actor + hero.y + 1);
    else if (this.stage < 2) this.lid.setPosition(LID_POS.x * TILE, LID_POS.y * TILE).setDepth(DEPTH.actor + LID_POS.y * TILE);
  }

  target(): FieldTarget | null {
    const { hero } = this.ctx;
    if (this.stage >= 2 || this.held) return null;
    if (Math.hypot(hero.x / TILE - LID_POS.x, hero.y / TILE - LID_POS.y + 0.1) > 1) return null;
    return {
      id: 'lid', x: LID_POS.x * TILE, y: LID_POS.y * TILE - 36,
      use: () => { this.held = true; audio.sfx('switch'); this.ctx.note('釜のふたを 頭の上に かかげた。 蒸気を 受けられそうだ'); },
    };
  }
}
