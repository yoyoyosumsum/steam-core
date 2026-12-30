/**
 * 守備モードの攻撃パターン（たたき台）。Phaser非依存。
 *
 * 弾は「発射する時刻」ではなく「シールドの高さに届く時刻(hit)」で書く。
 * 速さの違う弾を混ぜても、受け手から見たリズムがそのまま譜面になる。
 *  - lane: 0..5（パズル盤面の6列と同じ位置。小数も可）
 *  - hit : パターン先頭からのms
 * できた譜面は defenseSim 側で「必ずノーダメージで抜けられるか」を機械的に確かめてから使う。
 */
export type BulletKind = 'steam' | 'volt' | 'cool';

export interface ShotSpec {
  hit: number;
  kind: BulletKind;
  lane: number;
  /** 弾速の倍率 */
  speed?: number;
  /** 揺れながら落ちる。ampはpx。シールドに近づくほど揺れは収まる */
  sway?: { amp: number; periodMs: number };
  /** 発射した瞬間のシールド位置を基準にする。on=真上から / away=離れた側 */
  aim?: 'on' | 'away';
}
export interface PatternCtx {
  /** 0..1 */
  rng: () => number;
  /** 0(初回)..5 */
  level: number;
  /** この難度での1拍ms */
  beat: number;
  int(min: number, max: number): number;
  sign(): 1 | -1;
}
export interface PatternDef {
  id: string;
  name: string;
  minLevel: number;
  build(c: PatternCtx): ShotSpec[];
}

const MAX_LANE = 5;
const clampLane = (l: number, lo = 0, hi = MAX_LANE) => Math.max(lo, Math.min(hi, l));
/** 端で折り返しながら歩く */
const bounce = (l: number, d: number): [number, number] => (l + d < 0 || l + d > MAX_LANE ? [l - d, -d] : [l + d, d]);

/** 左右どちらかの端から、階段状に流れてくる連弾 */
const stream: PatternDef = {
  id: 'stream', name: '流し撃ち', minLevel: 0,
  build({ beat, level, sign }) {
    const out: ShotSpec[] = [];
    let d = sign() as number;
    let lane = d > 0 ? 0 : MAX_LANE;
    const n = 6 + Math.min(4, level);
    for (let i = 0; i < n; i++) {
      out.push({ hit: i * beat * 0.62, kind: 'steam', lane });
      [lane, d] = bounce(lane, d);
    }
    return out;
  },
};

/** 赤い壁に1か所だけ隙間があり、そこに白が来る。隙間が左右に動く */
const wall: PatternDef = {
  id: 'wall', name: '紅白の壁', minLevel: 0,
  build({ beat, level, int, sign }) {
    const out: ShotSpec[] = [];
    let gap = int(1, 4);
    const rows = 3 + (level >= 3 ? 1 : 0);
    for (let r = 0; r < rows; r++) {
      const t = r * beat * 1.75;
      for (let l = 0; l <= MAX_LANE; l++) if (Math.abs(l - gap) >= 2) out.push({ hit: t, kind: 'volt', lane: l });
      out.push({ hit: t, kind: 'steam', lane: gap });
      const step = int(2, 3) * sign();
      gap = gap + step < 0 || gap + step > MAX_LANE ? gap - step : gap + step;
      gap = clampLane(gap);
    }
    return out;
  },
};

/** 冷却セルが左右の端に同時に落ちる。片方しか間に合わない。真ん中の白も待っている */
const choice: PatternDef = {
  id: 'choice', name: 'ふたつにひとつ', minLevel: 0,
  build({ beat, level, sign }) {
    const s = sign();
    const out: ShotSpec[] = [
      { hit: 0, kind: 'steam', lane: 2.5 },
      { hit: beat * 1.1, kind: 'cool', lane: 0 },
      { hit: beat * 1.1, kind: 'cool', lane: 5 },
      { hit: beat * 2.2, kind: 'steam', lane: 2.5 + s },
    ];
    if (level >= 2) out.push({ hit: beat * 1.1, kind: 'volt', lane: 2.5 });
    return out;
  },
};

/** 気まぐれに飛び散る蒸気。次の1発を読み続ける */
const splash: PatternDef = {
  id: 'splash', name: '蒸気しぶき', minLevel: 0,
  build({ beat, level, int, sign }) {
    const out: ShotSpec[] = [];
    let lane = int(0, MAX_LANE);
    const n = 5 + Math.floor(level / 2);
    for (let i = 0; i < n; i++) {
      out.push({ hit: i * beat * 0.95, kind: 'steam', lane });
      const step = int(1, 4) * sign();
      lane = lane + step < 0 || lane + step > MAX_LANE ? clampLane(lane - step) : lane + step;
    }
    return out;
  },
};

/** 赤がこちらを狙って落ちてくる。よけた先に白が来る */
const aimed: PatternDef = {
  id: 'aimed', name: '狙い撃ち', minLevel: 0,
  build({ beat, level }) {
    const out: ShotSpec[] = [];
    const n = 3 + (level >= 3 ? 1 : 0);
    const gap = Math.max(500, beat * 1.5);
    for (let i = 0; i < n; i++) {
      out.push({ hit: i * gap, kind: 'volt', lane: 0, aim: 'on' });
      out.push({ hit: i * gap, kind: 'steam', lane: 0, aim: 'away' });
    }
    return out;
  },
};

/** ゆらゆら揺れながら落ちてくる。最後にどこへ来るか */
const zigzag: PatternDef = {
  id: 'zigzag', name: 'ゆらぎ弾', minLevel: 1,
  build({ beat, level, int, sign }) {
    const out: ShotSpec[] = [];
    let lane = int(1, 4);
    const n = 4 + Math.floor(level / 2);
    for (let i = 0; i < n; i++) {
      out.push({ hit: i * beat * 1.1, kind: 'steam', lane, speed: 0.88, sway: { amp: 46 * sign(), periodMs: 1050 } });
      const step = int(1, 3) * sign();
      lane = lane + step < 0 || lane + step > MAX_LANE ? clampLane(lane - step) : lane + step;
    }
    return out;
  },
};

/** 赤い両側の柱が蛇行する。はみ出さないように縫いながら白を拾う */
const corridor: PatternDef = {
  id: 'corridor', name: '赤い回廊', minLevel: 1,
  build({ beat, level, int, sign }) {
    const out: ShotSpec[] = [];
    let c = int(1, 4);
    let d = sign() as number;
    const n = 7 + Math.min(3, level);
    for (let i = 0; i < n; i++) {
      const t = i * beat * 0.6;
      if (c - 2 >= 0) out.push({ hit: t, kind: 'volt', lane: c - 2 });
      if (c + 2 <= MAX_LANE) out.push({ hit: t, kind: 'volt', lane: c + 2 });
      if (i % 2 === 1) out.push({ hit: t, kind: 'steam', lane: c });
      if (i % 2 === 1) {
        if (c + d < 0.5 || c + d > 4.5) d = -d;
        c += d;
      }
    }
    return out;
  },
};

/** 端、端、端。大きく振られる */
const pincer: PatternDef = {
  id: 'pincer', name: '往復ビンタ', minLevel: 1,
  build({ beat, level, sign }) {
    const out: ShotSpec[] = [];
    let side = sign() as number;
    const n = 4 + Math.floor(level / 2);
    for (let i = 0; i < n; i++) {
      out.push({ hit: i * beat * 1.05, kind: 'steam', lane: side > 0 ? 5 : 0 });
      if (i % 2 === 1) out.push({ hit: i * beat * 1.05, kind: 'steam', lane: side > 0 ? 4 : 1 });
      side = -side;
    }
    return out;
  },
};

/** 遅い弾を速い弾が追い越す。撃たれた順と届く順が違う */
const overtake: PatternDef = {
  id: 'overtake', name: '追い越し', minLevel: 2,
  build({ beat, int, sign }) {
    const s = sign();
    const near = (l: number) => clampLane(l);
    const a = 2.5 + s * 2;
    const b = 2.5 - s * 2;
    return [
      { hit: 0, kind: 'steam', lane: a, speed: 1.6 },
      { hit: beat * 1.1, kind: 'steam', lane: b, speed: 0.75 },
      { hit: beat * 2.0, kind: 'steam', lane: near(b + s * int(1, 2)), speed: 1.6 },
      { hit: beat * 2.0, kind: 'volt', lane: a + s * 0.5, speed: 0.75 },
      { hit: beat * 3.2, kind: 'steam', lane: a, speed: 0.75 },
      { hit: beat * 3.2, kind: 'steam', lane: near(a - s), speed: 1.6 },
    ];
  },
};

/** 赤い斜めの雨が端から端へ走る。どこかで隙間をくぐって反対側の白へ */
const sweep: PatternDef = {
  id: 'sweep', name: '赤い掃射', minLevel: 2,
  build({ beat, level, sign }) {
    const s = sign();
    const at = (i: number) => (s > 0 ? i : MAX_LANE - i);
    const out: ShotSpec[] = [];
    // これより詰めると、赤と赤の間をくぐる時間が物理的に無くなる
    const dt = Math.max(330, beat * 0.85);
    out.push({ hit: 0, kind: 'steam', lane: at(5) });
    for (let i = 0; i <= MAX_LANE; i++) out.push({ hit: dt * (i + 1), kind: 'volt', lane: at(i) });
    out.push({ hit: dt * 6 + beat * 0.8, kind: 'steam', lane: at(0) });
    if (level >= 4) out.push({ hit: dt * 6 + beat * 1.9, kind: 'steam', lane: at(4) });
    return out;
  },
};

/** 白いふた粒と赤が隣り合わせ。半歩ずらして白だけ受ける */
const shoulder: PatternDef = {
  id: 'shoulder', name: '半身', minLevel: 1,
  build({ beat, level, int, sign }) {
    const out: ShotSpec[] = [];
    const n = 4 + (level >= 4 ? 1 : 0);
    let w = int(1, 4);
    for (let i = 0; i < n; i++) {
      const s = w <= 1 ? 1 : w >= 4 ? -1 : sign();
      out.push({ hit: i * beat * 1.35, kind: 'steam', lane: w });
      out.push({ hit: i * beat * 1.35, kind: 'volt', lane: w + s * 1.25 });
      w = clampLane(w - s * int(0, 1) + s * int(1, 2), 1, 4);
    }
    return out;
  },
};

export const DEFENSE_PATTERNS: readonly PatternDef[] = [
  stream, wall, choice, splash, aimed, zigzag, corridor, pincer, shoulder, overtake, sweep,
];
/** 初回の守備ターンは「受ける→よける→拾う」を順に見せる */
export const OPENING: readonly string[] = ['stream', 'wall', 'choice'];
