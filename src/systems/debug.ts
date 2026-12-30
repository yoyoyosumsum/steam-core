// デバッグ用のフラグとイベント。パネルUIは src/ui/debugPanel.ts、処理の実体は各シーンが購読して行う。
type Handler = (payload?: unknown) => void;

class Bus {
  private map = new Map<string, Set<Handler>>();
  on(ev: DebugEvent, fn: Handler): () => void {
    if (!this.map.has(ev)) this.map.set(ev, new Set());
    this.map.get(ev)!.add(fn);
    return () => this.map.get(ev)?.delete(fn);
  }
  emit(ev: DebugEvent, payload?: unknown): void { [...(this.map.get(ev) ?? [])].forEach((f) => f(payload)); }
}

export type DebugEvent =
  /** 現問題を即クリア（通常戦） */
  | 'solve'
  /** 模範解答を自動で操作して見せる（通常戦・ボス攻撃ターン） */
  | 'autoplay'
  /** ボスを即撃破 */
  | 'winBoss'
  /** ボス戦の現在ターンを終わらせる */
  | 'skipTurn'
  /** プレイヤーHP全回復 */
  | 'heal'
  /** state を外から書き換えた。街は見た目を作り直す */
  | 'stateChanged';

export const bus = new Bus();

export const debug = {
  /** ボス戦でHPが減らない */
  invincible: false,
  /** 通常戦・ボス戦で自然落下しない */
  noGravity: false,
  /** ボス攻撃ターンのタイマーを止める */
  freezeTimer: false,
  /** 着地予測の表示 */
  showGhost: true,
  /** 通常戦のやり直し回数を減らさない */
  infiniteRetries: false,
  /** 会話を一瞬で表示 */
  fastText: false,
  /** 街の壁抜け */
  noclip: false,
};

/** E2Eテストとデバッグ用に、現在のシーンが自分の状態を覗かせる */
export const probe: { scene: string; ready: boolean; get: () => Record<string, unknown> } = {
  scene: '', ready: false, get: () => ({}),
};
export function setProbe(scene: string, get: () => Record<string, unknown>): void {
  probe.scene = scene;
  probe.get = get;
  probe.ready = true;
}
