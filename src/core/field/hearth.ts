// 溶鉱炉の火。放っておけば自分で広がり、管から飛んでくる蒸気が当たるたびに押し戻される。Phaser非依存。座標は街のタイル単位。
export interface HearthDef {
  /** 火の中心x。端の管はここから遠い順に、火が届くまで凍っている */
  x: number;
  /** 蒸気の出る管のx */
  lanes: readonly number[];
  /** 管の口のy / 蒸気が火に当たるy */
  mouthY: number;
  fireY: number;
  /** とけている範囲の半径: 始まり / 氷の壁がとける */
  r0: number;
  goal: number;
}
export interface HearthTuning {
  /** 蒸気の速さ 毎秒タイル */
  shotSpeed: number;
  /** 蒸気の間隔ms。火が広がるほど縮み、管が3本とも出るようになったら floorAllMs より短くしない */
  gapMs: number; gapShrinkMs: number; gapFloorMs: number; gapFloorAllMs: number;
  /** いちばん遠い管どうしのときに足すms */
  farMs: number;
  /** 1発の間に広がる / 当たると縮む */
  grow: number; push: number;
  /** ふたで受けられる左右の幅 */
  lidReach: number;
}
export interface Shot { id: number; x: number; /** 出てからのms。負のあいだは予告 */ t: number }
export type HearthEvent = { type: 'block' | 'hit'; x: number; y: number } | { type: 'thawPipe'; lane: number } | { type: 'win' };
/** 出る前に白く光る時間 */
export const SHOT_WARN_MS = 500;

export class Hearth {
  r: number;
  /** 火の勢い 0..1。当たると0に落ちて、すぐ戻る（絵のため） */
  flare = 0.4;
  shots: Shot[] = [];
  won = false;
  blocked = 0;
  hits = 0;
  private next: number;
  private gap: number;
  private last: number;
  private run = 1;
  private ids = 0;
  private open: Set<number>;

  constructor(readonly def: HearthDef, readonly tune: HearthTuning, private rnd: () => number = Math.random) {
    this.r = def.r0;
    this.gap = tune.gapMs;
    this.last = this.awake()[0];
    this.open = new Set(this.awake());
    // はじめから火に当たっているように、1発目はもう飛んでいる
    this.shots.push({ id: this.ids++, x: def.lanes[this.last], t: 250 });
    this.next = 750;
  }
  /** 火が届いていて、蒸気を出せる管 */
  awake(): number[] {
    const { x, lanes } = this.def;
    return lanes.map((_, k) => k).filter((k) => Math.abs(lanes[k] - x) < this.r - (lanes[k] === x ? 0 : 0.1));
  }
  yOf(s: Shot): number { return this.def.mouthY + Math.max(0, s.t / 1000) * this.tune.shotSpeed; }

  /** lid=ふたを持って立っている足元。持っていなければ null */
  step(ms: number, lid: { x: number; y: number } | null): HearthEvent[] {
    if (this.won) return [];
    const { def, tune } = this;
    const out: HearthEvent[] = [];
    this.flare = Math.min(1, this.flare + ms * 0.0022);
    this.r += (tune.grow * ms) / this.gap;
    const awake = this.awake();
    for (const k of awake) if (!this.open.has(k)) { this.open.add(k); out.push({ type: 'thawPipe', lane: k }); }
    this.next -= ms;
    if (this.next <= 0) this.launch(awake);
    for (const s of this.shots) s.t += ms;
    this.shots = this.shots.filter((s) => {
      if (s.t < 0) return true;
      const y = this.yOf(s);
      // ふたは頭の上。その高さに来た蒸気を受ける
      if (lid && Math.abs(lid.x - s.x) < tune.lidReach && lid.y < def.fireY + 0.5 && y >= lid.y - 1.55 && y < Math.max(lid.y - 0.7, def.mouthY + 0.5)) {
        this.blocked++;
        out.push({ type: 'block', x: s.x, y });
        return false;
      }
      if (y < def.fireY) return true;
      this.hits++;
      this.r = Math.max(def.r0, this.r - tune.push);
      this.flare = 0;
      out.push({ type: 'hit', x: s.x, y });
      return false;
    });
    if (this.r >= def.goal) { this.won = true; this.shots = []; out.push({ type: 'win' }); }
    return out;
  }
  private launch(awake: readonly number[]): void {
    const { def, tune } = this;
    // 同じ管ばかりは続けない。一か所に立ったままでは、運だけで終わらないように
    const pool = this.run >= 3 && awake.length > 1 ? awake.filter((k) => k !== this.last) : awake;
    const k = pool[Math.min(pool.length - 1, Math.floor(this.rnd() * pool.length))];
    this.run = k === this.last ? this.run + 1 : 1;
    const level = 1 + (this.r - def.r0) / tune.grow;
    const s: Shot = { id: this.ids++, x: def.lanes[k], t: -SHOT_WARN_MS };
    this.shots.push(s);
    this.next = Math.max(awake.length === 3 ? tune.gapFloorAllMs : tune.gapFloorMs, tune.gapMs - level * tune.gapShrinkMs);
    if (Math.abs(k - this.last) === 2) { s.t -= tune.farMs; this.next += tune.farMs; }
    this.last = k;
    this.gap = this.next;
  }
}
