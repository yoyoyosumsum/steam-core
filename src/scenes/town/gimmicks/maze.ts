import type Phaser from 'phaser';
import { TILE } from '../../../config';
import { audio } from '../../../audio/index';
import { PipeMaze, type Heading, type Hop, type PipeColor } from '../../../core/field/pipeMaze';
import { state } from '../../../core/gameState';
import { BALANCE } from '../../../data/balance';
import { ISLAND_X, type MazePlace } from '../../../data/fields';
import type { Dir } from '../../../types';
import { DEPTH } from '../world';
import type { FieldCtx, FieldTarget, Gimmick } from './types';

const FACE: readonly Dir[] = ['up', 'right', 'down', 'left'];
const NAME = { gold: '金色', silver: '銀色' } as const;
/** 格子の位置と、ハンドルの位置。島の真ん中からのずれ（タイル） */
const GRATE = { x: -0.75, y: 1.05 };
const HANDLE_X = [1.05, 2.05];
type Move =
  | { kind: 'hold'; t: number }
  | { kind: 'fly'; t: number; ms: number; from: P; to: P; hop: Hop; high: number }
  | { kind: 'back'; t: number; from: P; to: P; hop: Hop }
  | { kind: 'drift'; t: number; from: P; to: P };
interface P { x: number; y: number }

/** バルブ広場の水路。格子に乗ると飛び、ハンドルで同じ色の管がまとめて回る */
export class MazeGimmick implements Gimmick {
  private maze: PipeMaze;
  private move: Move | null = null;
  /** 格子から いちど離れるまで、また飛ばない。つづきから始めて格子の上に立っていても、いきなり飛ばない */
  private armed = false;
  private pipes: { img: Phaser.GameObjects.Image; c: number; r: number }[] = [];
  private told = new Set<string>();
  private puffAcc = 0;

  constructor(private ctx: FieldCtx, readonly place: MazePlace, readonly name: string) {
    this.maze = new PipeMaze(place.def);
    const { scene } = ctx;
    place.def.rows.forEach((row, r) => row.forEach((i, c) => {
      if (!i) return;
      const x = ISLAND_X[c]; const y = place.top[r];
      scene.add.image((x - 1.5) * TILE - 4, y * TILE, i.handles?.length === 2 ? 'field_island_w' : 'field_island').setOrigin(0, 0).setDepth(DEPTH.shadow - 0.4);
      this.pipes.push({ img: scene.add.image((x + GRATE.x) * TILE, (y + 1) * TILE, `field_pipe_${i.kind}`, i.dir).setDepth(DEPTH.shadow - 0.2), c, r });
      (i.handles ?? []).forEach((h, k) => scene.add.image((x + HANDLE_X[k]) * TILE, (y + 1.3) * TILE, `field_hand_${h}`).setOrigin(0.5, 1).setDepth(DEPTH.actor + (y + 1.3) * TILE));
    }));
    scene.add.image(place.grate.x * TILE, place.grate.y * TILE, 'field_pipe_fixed', 0).setDepth(DEPTH.shadow - 0.2);
  }

  get holding(): boolean { return !!this.move; }
  get safe(): boolean { return !this.move && typeof this.maze.at === 'string'; }
  refresh(): void { /* 管の向きは覚えておかない。入りなおすと初めの向き */ }
  probe(): unknown { return { at: this.maze.at, turns: { ...this.maze.turns }, moving: this.move?.kind ?? null }; }

  /** 水路に近づいたら、手前の格子から向こう岸まで全部を画面に入れる */
  frame(): { x: number; y: number } | null {
    const { hero } = this.ctx;
    const { fenceY } = this.place;
    const y = hero.y / TILE;
    return hero.x / TILE > 22.3 && y > fenceY + 0.5 && y < fenceY + 10.2 ? { x: 30 * TILE, y: (fenceY + 4.9) * TILE } : null;
  }
  private once(key: string, text: string): void { if (!this.told.has(key)) { this.told.add(key); this.ctx.note(text); } }

  update(dt: number, free: boolean): void {
    const { hero } = this.ctx;
    if (this.move) { this.advance(dt); return; }
    const { maze, place } = this;
    const at = { x: hero.x / TILE, y: hero.y / TILE };
    if (typeof maze.at === 'string') maze.at = at.y < place.fenceY + 1 ? 'far' : 'near';
    if (!free || maze.at === 'far') return;
    const g = this.grate();
    const on = Math.abs(at.x - g.x) < 0.4 && Math.abs(at.y - g.y) < 0.42;
    if (!on) this.armed = true;
    else if (this.armed) {
      this.armed = false;
      hero.stop(FACE[this.heading()]);
      this.move = { kind: 'hold', t: 0 };
      audio.sfx('tick');
    }
  }
  /** いま乗れる格子 */
  private grate(): P {
    const { at } = this.maze;
    if (typeof at === 'string') return this.place.grate;
    return { x: ISLAND_X[at[0]] + GRATE.x, y: this.place.top[at[1]] + GRATE.y };
  }
  private heading(): Heading { const i = this.maze.here; return i ? this.maze.heading(i) : 0; }
  private landing(c: number, r: number): P { return { x: ISLAND_X[c] + 0.25, y: this.place.top[r] + 1.35 }; }

  private advance(dt: number): void {
    const { hero, world } = this.ctx;
    const m = this.move!;
    m.t += dt;
    const g = this.grate();
    if (m.kind === 'hold') {
      hero.lift = 1 + Math.round(Math.sin(m.t / 24));
      this.puffAcc += dt;
      if (this.puffAcc > 70) { this.puffAcc = 0; world.puff(g.x * TILE + (Math.random() - 0.5) * 20, g.y * TILE + 4, { rise: 20, ms: 420 }); }
      if (m.t >= BALANCE.field.pipeHoldMs) this.launch(g);
      return;
    }
    if (m.kind === 'drift') {
      const u = Math.min(1, m.t / 900);
      hero.lift = -6 + Math.sin(m.t / 90) * 3;
      this.put(m.from, m.to, u);
      this.puffAcc += dt;
      if (this.puffAcc > 110) { this.puffAcc = 0; world.puff(hero.x, hero.y, { rise: 12, ms: 420, alpha: 0.6 }); }
      if (u >= 1) this.land('up');
      return;
    }
    const ms = m.kind === 'back' ? 420 : m.ms;
    const u = Math.min(1, m.t / ms);
    hero.lift = Math.sin(u * Math.PI) * (m.kind === 'back' ? 20 : m.high);
    this.put(m.from, m.to, u);
    if (u < 1) return;
    const { hop } = m;
    if (hop.kind === 'bounce' && m.kind === 'fly') {
      // 鉄柵にぶつかって、元の島へ
      audio.sfx('block');
      this.ctx.scene.cameras.main.shake(90, 0.004);
      this.once('bounce', '鉄柵に はね返された。 切れ目は 1か所だけだ');
      this.move = { kind: 'back', t: 0, from: m.to, to: this.landing(...(hop.to as [number, number])), hop };
      return;
    }
    if (hop.kind === 'splash') {
      audio.sfx('steam', { volume: 0.7, pitch: 0.8 });
      world.burst(hero.x, hero.y + 8, 8, 44);
      this.once('splash', '島の無いほうへ 飛ぶと、 手前の岸まで 流される');
      this.move = { kind: 'drift', t: 0, from: m.to, to: this.place.ashore };
      return;
    }
    audio.sfx('land');
    world.puff(hero.x, hero.y, { rise: 10, ms: 420 });
    this.land(FACE[hop.dir]);
    if (hop.to === 'far') this.ctx.save();
    else if (hop.to === 'near' && hop.dir === 2) this.once('south', '南向きの管に 乗ると、 手前の岸へ 戻る');
    else if ((this.maze.here?.handles?.length ?? 0) === 2) this.once('two', 'ハンドルが 2つある。 金と銀、 どちらも 回せる');
    else if (this.maze.here?.handles) this.once('handle', 'ハンドルだ。 同じ色の管が ぜんぶ いっしょに 回りそうだ');
  }
  private put(a: P, b: P, u: number): void {
    const { hero } = this.ctx;
    hero.x = (a.x + (b.x - a.x) * u) * TILE;
    hero.y = (a.y + (b.y - a.y) * u) * TILE;
  }
  private launch(from: P): void {
    const { maze, place, ctx } = this;
    const start = { x: ctx.hero.x / TILE, y: ctx.hero.y / TILE };
    const hop = maze.fly();
    audio.sfx('steam');
    ctx.world.burst(from.x * TILE, from.y * TILE + 8, 6, 26);
    ctx.hero.stop(FACE[hop.dir]);
    const ms = BALANCE.field.pipeFlyMs;
    let to: P;
    if (hop.kind === 'splash') to = { x: hop.over[0] in ISLAND_X ? ISLAND_X[hop.over[0]] : start.x + (hop.dir === 1 ? 3 : -3), y: place.top[hop.over[1]] + 1.2 };
    else if (hop.kind === 'bounce') to = { x: ISLAND_X[hop.to[0]] - 0.3, y: place.fenceY + 0.85 };
    else to = hop.to === 'far' ? place.far : hop.to === 'near' ? place.ashore : this.landing(...(hop.to as [number, number]));
    // 南の岸へは、格子のない段に下りる
    this.move = { kind: 'fly', t: 0, ms, from: start, to, hop, high: hop.kind === 'bounce' ? 30 : 46 };
  }
  /** 着地。島の上なら、その島の中だけを歩ける */
  private land(dir: Dir): void {
    const { hero, world } = this.ctx;
    const { at } = this.maze;
    this.move = null;
    this.armed = false;
    hero.lift = 0;
    hero.stop(dir);
    if (typeof at === 'string') { world.confine = null; return; }
    const [c, r] = at;
    const wide = this.maze.here!.handles?.length === 2 ? 2.25 : 1.25;
    const x0 = (ISLAND_X[c] - 1.25) * TILE; const x1 = (ISLAND_X[c] + wide) * TILE;
    const y0 = (this.place.top[r] + 0.7) * TILE; const y1 = (this.place.top[r] + 1.55) * TILE;
    world.confine = (b) => { const x = b.x + b.w / 2; const y = b.y + b.h; return x >= x0 && x <= x1 && y >= y0 && y <= y1; };
  }

  target(): FieldTarget | null {
    if (this.move) return null;
    const { hero } = this.ctx;
    const { at, here } = this.maze;
    const x = hero.x / TILE;
    if (at === 'far') {
      const { far, fenceY } = this.place;
      if (state.isRepaired('valve') || hero.dir !== 'down' || Math.abs(x - far.x) > 1 || Math.abs(hero.y / TILE - (fenceY - 0.2)) > 0.6) return null;
      return { id: `${this.name}-drift`, x: hero.x, y: hero.y - 50, use: () => this.drift() };
    }
    if (at === 'near' || !here?.handles) return null;
    const cx = ISLAND_X[(at as [number, number])[0]];
    const near = here.handles.map((h, k) => ({ h, hx: cx + HANDLE_X[k] })).map((o) => ({ ...o, d: Math.abs(o.hx - x) })).sort((a, b) => a.d - b.d)[0];
    if (near.d > 0.85) return null;
    return { id: `${this.name}-${near.h}`, x: near.hx * TILE, y: (this.place.top[(at as [number, number])[1]] + 1.3) * TILE - 58, use: () => this.turn(near.h) };
  }
  private async drift(): Promise<void> {
    if ((await this.ctx.ask('＊ 水に入って、 手前の岸へ 戻る？', ['戻る', 'やめておく'])) !== 0) return;
    const { hero } = this.ctx;
    const from = { x: this.place.far.x, y: this.place.fenceY + 1 };
    this.maze.drift();
    hero.stop('down');
    audio.sfx('steam', { volume: 0.7, pitch: 0.8 });
    this.ctx.world.burst(from.x * TILE, from.y * TILE, 8, 44);
    this.move = { kind: 'drift', t: 0, from, to: this.place.ashore };
  }
  private turn(color: PipeColor): void {
    if (!this.maze.turn(color)) return;
    audio.sfx('turn', { volume: 0.8 });
    audio.sfx('rotate');
    this.once(color, `${NAME[color]}の管が ぜんぶ いっしょに 回った`);
    for (const p of this.pipes) {
      const i = this.maze.island(p.c, p.r)!;
      if (i.kind !== color) continue;
      const to = this.maze.heading(i);
      this.ctx.scene.tweens.killTweensOf(p.img);
      p.img.setFrame((to + 3) % 4).setAngle(0);
      this.ctx.scene.tweens.add({ targets: p.img, angle: 90, duration: 190, ease: 'Quad.easeOut', onComplete: () => p.img.setFrame(to).setAngle(0) });
      this.ctx.world.puff(p.img.x, p.img.y, { rise: 16, ms: 420, alpha: 0.5 });
    }
  }
}
