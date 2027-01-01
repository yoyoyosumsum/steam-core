// 時計塔の歯車の壁。つかまると全部の歯車がいっしょに回り、熱がたまりきる前に登りきる。Phaser非依存。
// 座標は街のタイル単位。角度は度で、0=右 90=上 180=左 270=下。反時計回りを正とする。
export interface GearWallDef {
  /** 歯車の中心。列のx・段のy（上から） */
  xs: readonly number[];
  ys: readonly number[];
  /** つかまる位置の、中心からの距離 */
  grip: number;
  /** 列のあいだが離れていて、レバーが一列ずつ向きを変える。false なら全部がかみ合い、レバーは全体を変える */
  split?: boolean;
  /** 水色の玉。[列, 段, 角度]。通ると熱がさめる */
  orbs: readonly (readonly [number, number, number])[];
  /** 下の床からつかまれる列 */
  entry: readonly number[];
  /** てっぺんから上の床へ出られる列（いちばん上の段） */
  exit: number;
  /** レバーのx。split なら列ごとに1本 */
  levers: readonly number[];
  /** 四分の一回転の遅さと、熱のたまりやすさ（ふつうの壁を1として） */
  slow?: number;
  hot?: number;
}
export interface GearTuning {
  /** 四分の一回転にかかるms */
  quarterMs: number;
  /** 熱で止まるまでに回れる量（四分の一回転いくつ分か） */
  heatQuarters: number;
}
export type GearEvent = 'hop' | 'cool' | 'overheat' | 'rewind' | 'dropped' | 'top';
/** ride=つかまって回っている hot=熱で止まった back=逆回りで下の床へ戻される */
export type GearMode = 'floor' | 'ride' | 'hot' | 'back' | 'top';

/** 隣へ乗り移れる角度と、そのときの方向 */
const SIDES: readonly { a: number; dx: number; dy: number }[] = [{ a: 0, dx: 1, dy: 0 }, { a: 90, dx: 0, dy: -1 }, { a: 180, dx: -1, dy: 0 }, { a: 270, dx: 0, dy: 1 }];
const HOP_SLACK = 25;
const EXIT_SLACK = 16;
const ORB_SLACK = 9;
const STOP_MS = 600;
const BACK_MS = 1300;
const IDLE_DEG_MS = 0.009;
const rad = (d: number): number => (d * Math.PI) / 180;
/** 角度の差 -180..180 */
const diff = (a: number, b: number): number => ((((a - b) % 360) + 540) % 360) - 180;

export class GearWall {
  mode: GearMode = 'floor';
  /** 列ごとの向き。split でなければ先頭だけを使う */
  dirs: number[];
  /** 列ごとの、いままでに回った角度（絵のため） */
  turned: number[];
  /** つかまっている歯車 [列, 段] と角度 */
  gear: [number, number] = [0, 0];
  angle = 270;
  /** 0..1 */
  heat = 0;
  got = new Set<number>();
  tries = 0;
  /** いま乗り移れる（出られる）方向。SIDES の番号。無ければ -1 */
  reach = -1;
  private since = 0;
  private trail: { x: number; y: number; turned: number[] }[] = [];

  constructor(readonly def: GearWallDef, readonly tune: GearTuning) {
    this.dirs = def.levers.map(() => 1);
    this.turned = def.xs.map(() => 0);
  }
  /** その歯車が回る向き。1=反時計 -1=時計。かみ合った隣どうしは逆 */
  spin(c: number, r: number): number {
    return this.def.split ? this.dirs[c] * (r % 2 ? -1 : 1) : this.dirs[0] * ((c + r) % 2 ? -1 : 1);
  }
  /** つかまっている手の位置 */
  get hand(): { x: number; y: number } {
    if (this.mode === 'back' && this.trail.length) {
      const u = Math.min(1, this.since / BACK_MS);
      return this.trail[Math.max(0, Math.floor((1 - u) * (this.trail.length - 1)))];
    }
    const [c, r] = this.gear;
    return { x: this.def.xs[c] + Math.cos(rad(this.angle)) * this.def.grip, y: this.def.ys[r] - Math.sin(rad(this.angle)) * this.def.grip };
  }
  /** 水色の玉の位置 */
  orbAt(k: number): { x: number; y: number } {
    const [c, r, d] = this.def.orbs[k];
    return { x: this.def.xs[c] + Math.cos(rad(d)) * this.def.grip, y: this.def.ys[r] - Math.sin(rad(d)) * this.def.grip };
  }
  /** x のところに立って上を押したとき、つかまれる列。無ければ -1 */
  graspable(x: number): number { return this.def.entry.find((c) => Math.abs(x - this.def.xs[c]) < 0.8) ?? -1; }
  grasp(c: number): void {
    this.mode = 'ride';
    this.gear = [c, this.def.ys.length - 1];
    this.angle = 270;
    this.heat = 0;
    this.got.clear();
    this.trail = [];
  }
  flip(k: number): void { this.dirs[k] *= -1; }

  private turn(deg: number): void { this.turned = this.turned.map((t, c) => t + (this.def.split ? this.dirs[c] : this.dirs[0]) * deg); }

  step(ms: number, x: number, y: number): GearEvent[] {
    const out: GearEvent[] = [];
    if (this.mode === 'floor' || this.mode === 'top') {
      this.turn((this.mode === 'top' ? 4 : 1) * IDLE_DEG_MS * ms);
      this.heat = Math.max(0, this.heat - ms / 500);
    } else if (this.mode === 'ride') this.ride(ms, x, y, out);
    else if (this.mode === 'hot') {
      this.since += ms;
      if (this.since >= STOP_MS) { this.mode = 'back'; this.since = 0; out.push('rewind'); }
    } else {
      this.since += ms;
      const u = Math.min(1, this.since / BACK_MS);
      this.turned = this.trail[Math.max(0, Math.floor((1 - u) * (this.trail.length - 1)))]?.turned ?? this.turned;
      this.heat = 1 - u;
      if (u >= 1) { this.mode = 'floor'; this.got.clear(); out.push('dropped'); }
    }
    return out;
  }

  private ride(ms: number, x: number, y: number, out: GearEvent[]): void {
    const { def, tune } = this;
    const quarter = tune.quarterMs * (def.slow ?? 1);
    const deg = (90 / quarter) * ms;
    this.turn(deg);
    this.angle += this.spin(...this.gear) * deg;
    this.heat += (ms / (quarter * tune.heatQuarters)) * (def.hot ?? 1);
    const held = [x > 0, y < 0, x < 0, y > 0];
    this.reach = -1;
    for (let q = 0; q < 4; q++) {
      const [c, r] = this.gear;
      const { a, dx, dy } = SIDES[q];
      const e = diff(this.angle, a);
      if (c === def.exit && r === 0 && q === 1) {
        if (Math.abs(e) >= EXIT_SLACK) continue;
        this.reach = q;
        if (!held[q]) continue;
        this.mode = 'top';
        out.push('top');
        return;
      }
      const to: [number, number] = [c + dx, r + dy];
      if (Math.abs(e) >= HOP_SLACK || def.xs[to[0]] === undefined || def.ys[to[1]] === undefined) continue;
      this.reach = q;
      if (!held[q]) continue;
      const same = this.spin(c, r) === this.spin(...to);
      this.gear = to;
      this.angle = a + 180 + (same ? e : -e);
      out.push('hop');
      break;
    }
    def.orbs.forEach(([c, r, d], k) => {
      if (this.got.has(k) || c !== this.gear[0] || r !== this.gear[1] || Math.abs(diff(this.angle, d)) >= ORB_SLACK) return;
      this.got.add(k);
      this.heat = 0;
      out.push('cool');
    });
    this.trail.push({ ...this.hand, turned: this.turned });
    if (this.heat < 1) return;
    this.mode = 'hot';
    this.since = 0;
    this.tries++;
    this.reach = -1;
    out.push('overheat');
  }
}
