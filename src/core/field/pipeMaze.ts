// バルブ広場の水路。格子に乗ると管の向きへ飛び、ハンドルで同じ色の管をまとめて回す。Phaser非依存。
/** gold・silver=同じ色のハンドルで回る / fixed=回らない */
export type PipeKind = 'gold' | 'silver' | 'fixed';
export type PipeColor = Exclude<PipeKind, 'fixed'>;
/** 0=北 1=東 2=南 3=西 */
export type Heading = 0 | 1 | 2 | 3;
export interface Island { kind: PipeKind; dir: Heading; handles?: readonly PipeColor[] }
export interface MazeDef {
  /** 北の段から順に、西から東へ。null は島なし */
  rows: readonly (readonly (Island | null)[])[];
  /** 手前の岸から飛んで乗る、いちばん南の段の列 */
  entry: number;
  /** 鉄柵の切れ目がある列。北へ抜けられるのはここだけ */
  goal: number;
}
/** near=手前の岸 far=向こう岸 [列,段]=島の上 */
export type Spot = 'near' | 'far' | readonly [number, number];
export type Hop =
  /** ふつうに飛んで着地 */
  | { kind: 'land'; to: Spot; dir: Heading }
  /** 島のないほうへ飛んで水に落ち、手前の岸まで流される。over=落ちる場所 */
  | { kind: 'splash'; to: 'near'; dir: Heading; over: readonly [number, number] }
  /** 鉄柵にはね返されて、元の島へ戻る */
  | { kind: 'bounce'; to: readonly [number, number]; dir: Heading };

const STEP: readonly (readonly [number, number])[] = [[0, -1], [1, 0], [0, 1], [-1, 0]];

export class PipeMaze {
  at: Spot = 'near';
  /** それぞれの色を右へ90度回した回数 */
  turns: Record<PipeColor, number> = { gold: 0, silver: 0 };
  constructor(readonly def: MazeDef) {}

  island(c: number, r: number): Island | null { return this.def.rows[r]?.[c] ?? null; }
  get here(): Island | null { return typeof this.at === 'string' ? null : this.island(...(this.at as [number, number])); }
  heading(i: Island): Heading { return ((i.dir + (i.kind === 'fixed' ? 0 : this.turns[i.kind])) % 4) as Heading; }

  /** 格子に乗った。どう飛ぶかを返し、着く先へ移る */
  fly(): Hop {
    const hop = this.aim();
    this.at = hop.to;
    return hop;
  }
  private aim(): Hop {
    const last = this.def.rows.length - 1;
    if (this.at === 'near') return { kind: 'land', to: [this.def.entry, last], dir: 0 };
    if (this.at === 'far') throw new Error('向こう岸に格子は無い');
    const [c, r] = this.at;
    const dir = this.heading(this.here!);
    const [nc, nr] = [c + STEP[dir][0], r + STEP[dir][1]];
    if (nr < 0) return c === this.def.goal ? { kind: 'land', to: 'far', dir } : { kind: 'bounce', to: [c, r], dir };
    if (nr > last) return { kind: 'land', to: 'near', dir };
    if (!this.island(nc, nr)) return { kind: 'splash', to: 'near', dir, over: [nc, nr] };
    return { kind: 'land', to: [nc, nr], dir };
  }
  /** 向こう岸から水に入り、手前の岸まで流されて戻る */
  drift(): void { this.at = 'near'; }
  /** いま立っている島のハンドルを回す。その色のハンドルが無ければ何も起きない */
  turn(color: PipeColor): boolean {
    if (!this.here?.handles?.includes(color)) return false;
    this.turns[color]++;
    return true;
  }
}
