/**
 * 守備モード（たたき台）の純粋ロジック。Phaser非依存・シード固定で再現できる。
 *
 * 白い蒸気弾=シールドで受ける / 赤い電撃弾=よける / 水色の冷却セル=拾うと得。
 * 方式ごと差し替えるときは、このファイルと scenes/boss/defenseView.ts を入れ替える。
 */
import { CELL } from '../config';
import { COLS, ROWS } from '../types';
import { DEFENSE_PATTERNS, OPENING, type BulletKind, type PatternCtx, type PatternDef, type ShotSpec } from '../data/defensePatterns';

export type { BulletKind } from '../data/defensePatterns';

export const ARENA_W = COLS * CELL;
export const ARENA_H = ROWS * CELL;
/** シールドの中心の高さ */
export const SHIELD_Y = 220;
/** 逃した弾がはじける高さ */
export const FLOOR_Y = 262;
export const MAX_LEVEL = 5;

const CATCH_BAND = 10;
const VOLT_BAND = 7;
/** 白と水色は少し甘く、赤は少し見逃す */
const CATCH_MARGIN = 6;
const VOLT_MARGIN = 0;
const EDGE = 8;

export interface DefenseTuning {
  shieldW: number; shieldSpeed: number;
  bulletSpeed: number; speedPerLevel: number;
  beatMs: number; beatMinMs: number; warnMs: number;
  steamDamage: number; voltDamage: number; hurtInvulnMs: number;
  coolBonusMs: number;
}

export interface Shot {
  kind: BulletKind;
  /** シールドの高さに届く時刻 */
  hitAt: number;
  /** 発射時刻 */
  launchAt: number;
  /** シールドの高さでのx。狙い弾は発射時に決まる */
  x: number;
  speed: number;
  sway?: ShotSpec['sway'];
  aim?: ShotSpec['aim'];
  pattern: string;
}
export interface Bullet { id: number; kind: BulletKind; x: number; y: number; shot: Shot; passed: boolean }

export type DefenseEvent =
  | { type: 'pattern'; name: string }
  | { type: 'warn'; kind: BulletKind; x: number; ms: number }
  | { type: 'fire'; id: number; kind: BulletKind; x: number }
  | { type: 'block'; id: number; x: number; y: number }
  | { type: 'leak'; id: number; x: number; y: number; damage: number }
  | { type: 'zap'; id: number; x: number; y: number; damage: number }
  | { type: 'cool'; id: number; x: number; y: number; bonusMs: number }
  | { type: 'end' };

/** mulberry32 */
export function makeRng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const laneX = (lane: number): number => (lane + 0.5) * CELL;

/** 壁で跳ね返る */
function fold(x: number): number {
  const lo = EDGE;
  const span = ARENA_W - EDGE * 2;
  let v = (((x - lo) % (span * 2)) + span * 2) % (span * 2);
  if (v > span) v = span * 2 - v;
  return lo + v;
}
export const shotY = (s: Shot, t: number): number => (s.speed * (t - s.launchAt)) / 1000;
export function shotX(s: Shot, t: number): number {
  if (!s.sway) return s.x;
  const remain = Math.max(0, s.hitAt - t);
  const life = s.hitAt - s.launchAt;
  return fold(s.x + s.sway.amp * Math.sin((2 * Math.PI * remain) / s.sway.periodMs) * Math.min(1, (remain / life) * 1.6));
}

const levelBeat = (t: DefenseTuning, level: number): number => t.beatMs + (t.beatMinMs - t.beatMs) * (level / MAX_LEVEL);
const levelSpeed = (t: DefenseTuning, level: number): number => t.bulletSpeed * (1 + t.speedPerLevel * level);

// ---------------------------------------------------------------- 抜けられるかの検算

const PLAN_DT = 16;
const PLAN_DX = 4;
export interface Plan { t0: number; safe: Uint8Array[]; xs: number[] }

/**
 * 時刻×位置の格子を後ろから解き、「ここにいればこの先ノーダメージで抜けられる」場所を全部求める。
 * 速度は実際より少し遅く見積もるので、ここで解ければ本番でも必ず抜けられる。
 */
export function planSafe(shots: readonly Shot[], t0: number, t1: number, tune: Pick<DefenseTuning, 'shieldW' | 'shieldSpeed'>): Plan {
  const half = tune.shieldW / 2;
  const xs: number[] = [];
  for (let x = half; x <= ARENA_W - half + 0.01; x += PLAN_DX) xs.push(x);
  const steps = Math.ceil((t1 - t0) / PLAN_DT) + 1;
  const safe: Uint8Array[] = Array.from({ length: steps }, () => new Uint8Array(xs.length).fill(1));
  for (const s of shots) {
    if (s.kind === 'cool') continue;
    if (s.kind === 'volt') {
      const pad = ((VOLT_BAND + 2) / s.speed) * 1000 + PLAN_DT;
      const from = Math.max(0, Math.floor((s.hitAt - pad - t0) / PLAN_DT));
      const to = Math.min(steps - 1, Math.ceil((s.hitAt + pad - t0) / PLAN_DT));
      for (let i = from; i <= to; i++) {
        const bx = shotX(s, t0 + i * PLAN_DT);
        xs.forEach((x, k) => { if (Math.abs(x - bx) < half + VOLT_MARGIN + 2) safe[i][k] = 0; });
      }
    } else {
      const i = Math.round((s.hitAt - t0) / PLAN_DT);
      if (i < 0 || i >= steps) continue;
      xs.forEach((x, k) => { if (Math.abs(x - s.x) > half + CATCH_MARGIN - 3) safe[i][k] = 0; });
    }
  }
  // 1刻みで動けるマス数。端数は「何刻みに1回」で表すと複雑なので、切り捨てて安全側に倒す
  const reach = Math.max(1, Math.floor((tune.shieldSpeed * PLAN_DT) / 1000 / PLAN_DX));
  for (let i = steps - 2; i >= 0; i--) {
    for (let k = 0; k < xs.length; k++) {
      if (!safe[i][k]) continue;
      let ok = 0;
      for (let d = -reach; d <= reach; d++) if (safe[i + 1][k + d]) ok = 1;
      safe[i][k] = ok;
    }
  }
  return { t0, safe, xs };
}
export const nearestIndex = (p: Plan, x: number): number => Math.max(0, Math.min(p.xs.length - 1, Math.round((x - p.xs[0]) / PLAN_DX)));

// ---------------------------------------------------------------- 譜面づくり

function makeCtx(rng: () => number, level: number, beat: number): PatternCtx {
  return {
    rng, level, beat,
    int: (a, b) => a + Math.floor(rng() * (b - a + 1)),
    sign: () => (rng() < 0.5 ? -1 : 1),
  };
}

export function buildSchedule(rng: () => number, level: number, durationMs: number, tune: DefenseTuning, patterns: readonly PatternDef[] = DEFENSE_PATTERNS): Shot[] {
  const beat = levelBeat(tune, level);
  const base = levelSpeed(tune, level);
  const ctx = makeCtx(rng, level, beat);
  const travel = (mul = 1) => (SHIELD_Y / (base * mul)) * 1000;
  const lastHit = durationMs - 200;

  const convert = (p: PatternDef, start: number): Shot[] => {
    const specs = p.build(ctx);
    // 遅い弾が開始前に発射される計算になるときは、パターンごと後ろへずらす
    const early = Math.min(...specs.map((s) => start + s.hit - travel(s.speed) - tune.warnMs));
    const shift = early < 0 ? -early : 0;
    return specs.map((s) => {
      const hitAt = start + shift + s.hit;
      return { kind: s.kind, hitAt, launchAt: hitAt - travel(s.speed), x: laneX(s.lane), speed: base * (s.speed ?? 1), sway: s.sway, aim: s.aim, pattern: p.name };
    });
  };

  const pool = patterns.filter((p) => p.minLevel <= level);
  const queue = level === 0 ? OPENING.map((id) => patterns.find((p) => p.id === id)).filter((p): p is PatternDef => !!p) : [];
  const recent: string[] = [];
  let coolGiven = queue.some((p) => p.id === 'choice');
  const shots: Shot[] = [];
  let cursor = tune.warnMs + travel();

  while (cursor < lastHit) {
    let p = queue.shift();
    if (!p) {
      const cands = pool.filter((c) => !recent.includes(c.id));
      p = cands[Math.floor(rng() * cands.length)] ?? pool[0];
      // 冷却セルは毎ターン必ず一度は拾う機会を作る
      if (!coolGiven && recent.length >= 1) p = pool.find((c) => c.id === 'choice') ?? p;
    }
    if (p.id === 'choice') coolGiven = true;
    recent.push(p.id);
    if (recent.length > 3) recent.shift();

    // 抜け道の無い並びになったら引き直す。何度引いてもだめなら赤を抜く（白だけなら受けきれる間隔にしてある）
    for (let tries = 0; tries < 24; tries++) {
      let add = convert(p, cursor).filter((s) => s.hitAt <= lastHit);
      if (tries >= 20) add = add.filter((s) => s.kind !== 'volt');
      if (!add.length) break;
      if (tries < 23 && !solvable([...shots, ...add], durationMs, tune)) continue;
      shots.push(...add);
      break;
    }
    const end = Math.max(cursor, ...shots.map((s) => s.hitAt));
    cursor = end + Math.max(460, beat);
  }
  return shots.sort((a, b) => a.launchAt - b.launchAt);
}

/** 狙い弾は前後に十分な間があり、位置も発射時に抜け道つきで決まるので検算から外す */
function solvable(shots: readonly Shot[], durationMs: number, tune: DefenseTuning): boolean {
  const plan = planSafe(shots.filter((s) => !s.aim), 0, durationMs, tune);
  return plan.safe[0][nearestIndex(plan, ARENA_W / 2)] === 1;
}

// ---------------------------------------------------------------- 本体

export interface DefenseSimOptions { seed: number; level: number; durationMs: number; tuning: DefenseTuning; schedule?: Shot[] }

export class DefenseSim {
  shieldX = ARENA_W / 2;
  timeMs = 0;
  bullets: Bullet[] = [];
  done = false;
  readonly level: number;
  readonly durationMs: number;
  /** 受けた・逃した・触れた・拾った の数 */
  readonly stats = { blocked: 0, leaked: 0, zapped: 0, cooled: 0 };
  private queue: Shot[];
  private warned = new Set<Shot>();
  private lastPattern = '';
  private nextId = 1;
  private invuln = 0;
  private readonly tune: DefenseTuning;

  constructor(o: DefenseSimOptions) {
    this.level = Math.max(0, Math.min(MAX_LEVEL, o.level));
    this.durationMs = o.durationMs;
    this.tune = o.tuning;
    this.queue = o.schedule ?? buildSchedule(makeRng(o.seed), this.level, o.durationMs, o.tuning);
  }

  get timeLeftMs(): number { return Math.max(0, this.durationMs - this.timeMs); }
  /** これから来る弾（テストのお手本プレイ用）。狙い弾は発射されるまで位置が決まらないので含めない */
  get known(): Shot[] { return [...this.bullets.filter((b) => !b.passed).map((b) => b.shot), ...this.queue.filter((s) => !s.aim)]; }

  /** dir: -1左 / 0 / 1右 */
  update(dt: number, dir: number): DefenseEvent[] {
    const ev: DefenseEvent[] = [];
    // コマ落ちしても弾がシールドをすり抜けないように、細かく刻んで進める
    let rest = Math.min(dt, 250);
    while (rest > 0 && !this.done) {
      const h = Math.min(8, rest);
      rest -= h;
      this.step(h, dir, ev);
    }
    return ev;
  }

  private step(h: number, dir: number, ev: DefenseEvent[]): void {
    this.timeMs += h;
    this.invuln = Math.max(0, this.invuln - h);
    const half = this.tune.shieldW / 2;
    this.shieldX = Math.max(half, Math.min(ARENA_W - half, this.shieldX + (dir * this.tune.shieldSpeed * h) / 1000));

    for (const s of this.queue) {
      if (s.launchAt - this.tune.warnMs > this.timeMs) break;
      if (this.warned.has(s)) continue;
      this.warned.add(s);
      if (s.pattern !== this.lastPattern) {
        this.lastPattern = s.pattern;
        ev.push({ type: 'pattern', name: s.pattern });
      }
      // 狙い弾の口は、いまのシールド位置を見せておく（実際の位置は発射の瞬間に決まる）
      ev.push({ type: 'warn', kind: s.kind, x: this.muzzleX(s), ms: s.launchAt - this.timeMs });
    }
    while (this.queue.length && this.queue[0].launchAt <= this.timeMs) {
      const s = this.queue.shift()!;
      if (s.aim) s.x = this.aimX(s);
      const b: Bullet = { id: this.nextId++, kind: s.kind, x: shotX(s, this.timeMs), y: 0, shot: s, passed: false };
      this.bullets.push(b);
      ev.push({ type: 'fire', id: b.id, kind: b.kind, x: b.x });
    }

    this.bullets = this.bullets.filter((b) => this.moveBullet(b, ev));
    if (this.timeMs >= this.durationMs && (this.bullets.every((b) => b.kind !== 'steam') || this.timeMs >= this.durationMs + 900)) {
      this.done = true;
      ev.push({ type: 'end' });
    }
  }

  /** false を返した弾は消える */
  private moveBullet(b: Bullet, ev: DefenseEvent[]): boolean {
    b.x = shotX(b.shot, this.timeMs);
    b.y = shotY(b.shot, this.timeMs);
    const dx = Math.abs(b.x - this.shieldX);
    const dy = Math.abs(b.y - SHIELD_Y);
    const half = this.tune.shieldW / 2;
    if (b.kind === 'volt') {
      if (!b.passed && dy <= VOLT_BAND && dx < half + VOLT_MARGIN) {
        ev.push({ type: 'zap', id: b.id, x: b.x, y: b.y, damage: this.hurt(this.tune.voltDamage) });
        this.stats.zapped++;
        return false;
      }
    } else if (!b.passed && dy <= CATCH_BAND && dx <= half + CATCH_MARGIN) {
      if (b.kind === 'steam') {
        ev.push({ type: 'block', id: b.id, x: b.x, y: SHIELD_Y - 8 });
        this.stats.blocked++;
      } else {
        ev.push({ type: 'cool', id: b.id, x: b.x, y: SHIELD_Y - 8, bonusMs: this.tune.coolBonusMs });
        this.stats.cooled++;
      }
      return false;
    }
    if (b.y > SHIELD_Y + CATCH_BAND) b.passed = true;
    if (b.y < FLOOR_Y) return true;
    if (b.kind === 'steam') {
      ev.push({ type: 'leak', id: b.id, x: b.x, y: FLOOR_Y, damage: this.hurt(this.tune.steamDamage) });
      this.stats.leaked++;
      return false;
    }
    return b.y < ARENA_H;
  }

  private hurt(n: number): number {
    if (this.invuln > 0) return 0;
    this.invuln = this.tune.hurtInvulnMs;
    return n;
  }
  private aimX(s: Shot): number {
    const lo = laneX(0);
    const hi = laneX(5);
    if (s.aim === 'on') return Math.max(lo, Math.min(hi, this.shieldX));
    return this.shieldX < ARENA_W / 2 ? Math.min(hi, this.shieldX + 84) : Math.max(lo, this.shieldX - 84);
  }
  private muzzleX(s: Shot): number { return s.aim ? this.aimX(s) : shotX(s, s.launchAt); }
}
