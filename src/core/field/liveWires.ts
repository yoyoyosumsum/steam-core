// 配電街の電撃。電線ごとに決まったリズムで走り、走る前に細い赤い線が出る。Phaser非依存。座標は街のタイル単位。
/** リズム。periodMs ごとに、beats の時刻から onMs のあいだ走る */
export interface Rhythm { periodMs: number; onMs: number; beats: readonly number[] }
export interface Wire {
  x: number;
  /** 始まりのずれms */
  offset: number;
  rhythm: Rhythm;
  /** しびれたとき、ここまで戻される（その電線の手前） */
  back: number;
}
export interface WirePhase { live: boolean; warn: boolean; /** 次に走るまでのms */ nextMs: number }
export const WARN_MS = 550;
/** 電線の中心からこれより近いとしびれる */
export const SHOCK_REACH = 0.33;

export function phaseOf(w: Wire, t: number): WirePhase {
  const { periodMs: p, onMs, beats } = w.rhythm;
  const out: WirePhase = { live: false, warn: false, nextMs: Infinity };
  for (const b of beats) {
    const k = (((t - w.offset - b) % p) + p) % p;
    if (k < onMs) out.live = true;
    if (k > p - WARN_MS) out.warn = true;
    out.nextMs = Math.min(out.nextMs, p - k);
  }
  if (out.live) out.warn = false;
  return out;
}
/** x にいる主人公が、いましびれる電線 */
export const shockedBy = (wires: readonly Wire[], x: number, t: number): Wire | null => wires.find((w) => Math.abs(x - w.x) < SHOCK_REACH && phaseOf(w, t).live) ?? null;
