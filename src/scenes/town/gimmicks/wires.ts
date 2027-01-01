import type Phaser from 'phaser';
import { GAME_W, TILE } from '../../../config';
import { audio } from '../../../audio/index';
import { phaseOf, shockedBy, type Wire } from '../../../core/field/liveWires';
import { state } from '../../../core/gameState';
import { ALLEY } from '../../../data/districtMaps';
import { BALANCE } from '../../../data/balance';
import { ALLEY_BELT, WIRES } from '../../../data/fields';
import { DEPTH } from '../world';
import type { FieldCtx, FieldTarget, Gimmick } from './types';

const ROOMS = ALLEY.rooms!;
const W = ALLEY.rows[0].length;
const SLIDE_MS = 700;
/** 戸口をまたいだあと、隣の部屋の中に立つ位置（境目からのタイル数） */
const INSIDE = 1.1;
const TOP = 3 * TILE;
const BOTTOM = 13 * TILE;

/** 配電街。電撃が走った一瞬だけ部屋が見える。右端の戸口で、画面が一気に隣の部屋へ流れる */
export class WireGimmick implements Gimmick {
  private t = 0;
  private room = 0;
  private slide: { t: number; from: number; to: number; x0: number; x1: number } | null = null;
  private shock: { t: number; wire: Wire } | null = null;
  private safeMs = 0;
  private g: Phaser.GameObjects.Graphics;
  private belt: Phaser.GameObjects.TileSprite;
  private was = new Map<Wire, string>();
  private told = new Set<string>();
  private shocks = 0;

  constructor(private ctx: FieldCtx) {
    const { scene } = ctx;
    this.g = scene.add.graphics().setDepth(DEPTH.light + 2);
    this.belt = scene.add.tileSprite(ALLEY_BELT.x0 * TILE, ALLEY_BELT.y * TILE, (ALLEY_BELT.x1 - ALLEY_BELT.x0) * TILE, TILE, 'field_belt').setOrigin(0, 0).setDepth(DEPTH.water);
    this.room = this.roomAt(ctx.hero.x);
    this.bound();
    this.refresh();
  }
  private roomAt(px: number): number { return ROOMS.filter((x) => px >= x * TILE).length - 1; }
  /** カメラの端を、いまの部屋に合わせる */
  private range(k: number): [number, number] {
    const a = ROOMS[k] * TILE; const b = (ROOMS[k + 1] ?? W) * TILE;
    return [a, Math.max(a, b - GAME_W)];
  }
  private bound(): void {
    const [a, b] = this.range(this.room);
    this.ctx.scene.cameras.main.setBounds(a, 0, b - a + GAME_W, this.ctx.world.h);
  }

  get holding(): boolean { return !!this.slide || !!this.shock; }
  get safe(): boolean { return !this.holding; }
  refresh(): void { this.belt.setVisible(state.isRepaired('spark')); }
  probe(): unknown { return { room: this.room, sliding: !!this.slide, shocks: this.shocks, wires: WIRES.map((w) => { const p = phaseOf(w, this.t); return { x: w.x, live: p.live, next: Math.round(p.nextMs) }; }) }; }
  target(): FieldTarget | null { return null; }
  private once(key: string, text: string): void { if (!this.told.has(key)) { this.told.add(key); this.ctx.note(text); } }

  update(dt: number, free: boolean): void {
    const { hero, scene } = this.ctx;
    this.t += dt;
    this.safeMs -= dt;
    const calm = state.isRepaired('spark');
    if (this.slide) {
      const s = this.slide;
      s.t += dt;
      const u = Math.min(1, s.t / SLIDE_MS);
      const e = u < 0.5 ? 2 * u * u : 1 - (2 - 2 * u) ** 2 / 2;
      scene.cameras.main.setScroll(s.from + (s.to - s.from) * e, scene.cameras.main.scrollY);
      hero.x = s.x0 + (s.x1 - s.x0) * e;
      if (u >= 1) { this.slide = null; this.bound(); hero.stop(); scene.cameras.main.startFollow(hero.sprite, true, 0.18, 0.18, 0, 40); this.ctx.save(); }
    } else if (this.shock) {
      const s = this.shock;
      s.t += dt;
      hero.sprite.setTintFill(Math.floor(s.t / 60) % 2 ? 0xffe45c : 0x17131a);
      if (s.t >= BALANCE.field.shockMs) {
        hero.sprite.clearTint();
        hero.place(s.wire.back * TILE, hero.y, 'right');
        this.safeMs = BALANCE.field.shockSafeMs;
        this.shock = null;
      }
    } else if (free) {
      const next = this.roomAt(hero.x);
      if (next !== this.room) this.pass(next);
      else if (!calm && this.safeMs <= 0) {
        const w = shockedBy(WIRES, hero.x / TILE, this.t);
        if (w) this.hit(w);
      } else if (calm && hero.y > ALLEY_BELT.y * TILE && hero.y <= (ALLEY_BELT.y + 1) * TILE && hero.x > ALLEY_BELT.x0 * TILE && hero.x < ALLEY_BELT.x1 * TILE) {
        hero.push(-dt * 0.15, 0);
        hero.sync();
      }
    }
    if (calm) this.belt.tilePositionX += dt * 0.15;
    this.draw(calm);
  }
  private hit(w: Wire): void {
    const { hero, world, scene } = this.ctx;
    this.shock = { t: 0, wire: w };
    this.shocks++;
    hero.stop();
    audio.sfx('zap');
    audio.sfx('hurt', { volume: 0.7 });
    scene.cameras.main.shake(160, 0.007);
    world.burst(hero.x, hero.y, 5, 30);
    this.once('shock', 'しびれた。 細い線が 出たら 待って、 走りおわってから わたろう');
  }
  private pass(next: number): void {
    const { hero, scene } = this.ctx;
    const dir = Math.sign(next - this.room);
    const edge = ROOMS[Math.max(next, this.room)] * TILE;
    const [a, b] = this.range(next);
    const cam = scene.cameras.main;
    const x1 = edge + dir * INSIDE * TILE;
    cam.stopFollow();
    cam.setBounds(0, 0, this.ctx.world.w, this.ctx.world.h);
    hero.stop(dir > 0 ? 'right' : 'left');
    hero.sprite.play(`hero-walk-${hero.dir}`, true);
    audio.sfx('release', { volume: 0.35, pitch: 1.3 });
    this.slide = { t: 0, from: cam.scrollX, to: Math.max(a, Math.min(b, x1 - GAME_W / 2)), x0: hero.x, x1 };
    this.room = next;
  }

  private draw(calm: boolean): void {
    const { hero, world, scene } = this.ctx;
    const { g } = this;
    const v = scene.cameras.main.worldView;
    g.clear();
    for (const w of WIRES) {
      const x = Math.round(w.x * TILE) + 1;
      if (x < v.x - 200 || x > v.right + 200) continue;
      if (calm) { g.fillStyle(0xffe45c, 0.35 + 0.2 * Math.sin(this.t / 240 + w.x)).fillRect(x - 1, TOP, 2, BOTTOM - TOP); continue; }
      const p = phaseOf(w, this.t);
      const now = p.live ? 'live' : p.warn ? 'warn' : '';
      if (now !== (this.was.get(w) ?? '')) {
        this.was.set(w, now);
        const near = Math.abs(hero.x - x) < 260;
        if (near && now === 'live') audio.sfx('zap', { volume: Math.abs(hero.x - x) < 110 ? 0.6 : 0.3 });
        else if (near && now === 'warn') audio.sfx('tick', { volume: 0.35, pitch: 0.8 });
      }
      if (p.warn) {
        // 走る前の、細い赤い線
        if (Math.floor(this.t / 70) % 3) g.fillStyle(0xff4b3a, 0.9).fillRect(x - 1, TOP, 2, BOTTOM - TOP);
        world.flash(x, TOP - 10, 44, 0xff6a50, 0.6);
      }
      if (!p.live) continue;
      for (const [width, color, seed] of [[10, 0xff4b3a, 1], [6, 0xff9350, 2], [2, 0xffffff, 2]] as const) {
        g.fillStyle(color, width === 10 ? 0.55 : 1);
        for (let y = TOP; y < BOTTOM; y += 8) {
          const j = Math.sin(y * 0.9 + Math.floor(this.t / 45) * 2.1 + seed) * 6;
          g.fillRect(Math.round((x + j - width / 2) / 2) * 2, y, width, 10);
        }
      }
      for (const [dy, a] of [[1.5, 0.9], [5, 1], [8.5, 0.9]] as const) world.flash(x, TOP + dy * TILE, 200, 0xffb0a0, a);
    }
  }
}
