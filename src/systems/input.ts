import { BALANCE } from '../data/balance';

/**
 * 操作はすべて「アクション」で扱う。
 *  a=右回転/決定  b=左回転/キャンセル/走る  y=ボス戦の放出  l/r=ツモ切替  select=やり直し  start=ポーズ
 */
export type Action =
  | 'left' | 'right' | 'up' | 'down'
  | 'a' | 'b' | 'y' | 'l' | 'r'
  | 'slot1' | 'slot2' | 'slot3'
  | 'select' | 'start';

export const ACTIONS: readonly Action[] = [
  'left', 'right', 'up', 'down', 'a', 'b', 'y', 'l', 'r', 'slot1', 'slot2', 'slot3', 'select', 'start',
];

// IMEがONでも効くよう event.code で判定する
const KEYMAP: Record<string, Action> = {
  ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right',
  ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down',
  KeyX: 'a', Enter: 'a', NumpadEnter: 'a',
  KeyZ: 'b', ShiftLeft: 'b', ShiftRight: 'b', Backspace: 'b',
  Space: 'y', KeyC: 'y',
  KeyQ: 'l', KeyE: 'r', Digit1: 'slot1', Digit2: 'slot2', Digit3: 'slot3',
  KeyR: 'select', Escape: 'start', KeyP: 'start',
};

type Device = 'keyboard' | 'gamepad' | 'touch';

class InputManager {
  /** 最後に触った入力機器。ボタン表記の出し分けに使う */
  device: Device = 'keyboard';
  /** デバッグパネル操作中などゲーム入力を止める */
  enabled = true;
  private keys = new Set<string>();
  private virtual = new Set<Action>();
  private latch = new Set<Action>();
  private down = new Set<Action>();
  private just = new Set<Action>();
  private held = new Map<Action, number>();
  private rep = new Set<Action>();
  private installed = false;
  private firstInputHandlers: (() => void)[] = [];
  private hadInput = false;

  install(): void {
    if (this.installed || typeof window === 'undefined') return;
    this.installed = true;
    window.addEventListener('keydown', (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const t = e.target as HTMLElement | null;
      if (t && /^(INPUT|SELECT|TEXTAREA)$/.test(t.tagName)) return;
      this.notifyFirst();
      const a = KEYMAP[e.code];
      if (!a) return;
      e.preventDefault();
      this.device = 'keyboard';
      if (!e.repeat && !this.keys.has(e.code)) this.latch.add(a);
      this.keys.add(e.code);
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.code));
    window.addEventListener('blur', () => this.keys.clear());
    window.addEventListener('pointerdown', () => this.notifyFirst());
  }

  /** 音声の解禁など、最初のユーザー操作で1度だけ呼ばれる */
  onFirstInput(fn: () => void): void { if (this.hadInput) fn(); else this.firstInputHandlers.push(fn); }

  /** 画面上のタッチボタン等から */
  setVirtual(a: Action, on: boolean): void {
    this.device = 'touch';
    if (on) { if (!this.virtual.has(a)) this.latch.add(a); this.virtual.add(a); } else this.virtual.delete(a);
  }

  /** ゲームループの先頭で1フレームに1回だけ呼ぶ（main.ts） */
  update(dt: number): void {
    const now = new Set<Action>(this.virtual);
    for (const code of this.keys) { const a = KEYMAP[code]; if (a) now.add(a); }
    this.readPads(now);
    this.just.clear();
    this.rep.clear();
    if (!this.enabled) {
      this.latch.clear();
      this.down.clear();
      this.held.clear();
      return;
    }
    for (const a of ACTIONS) {
      const latched = this.latch.has(a);
      const isDown = now.has(a);
      if (latched || (isDown && !this.down.has(a))) {
        this.just.add(a);
        this.rep.add(a);
        this.held.set(a, 0);
      } else if (isDown) {
        const before = this.held.get(a) ?? 0;
        const after = before + dt;
        this.held.set(a, after);
        const { dasMs, arrMs } = BALANCE.input;
        if (after >= dasMs) {
          const n = (t: number) => (t < dasMs ? -1 : Math.floor((t - dasMs) / arrMs));
          if (n(after) > n(before)) this.rep.add(a);
        }
      }
      if (isDown) this.down.add(a); else this.down.delete(a);
    }
    this.latch.clear();
  }

  isDown(a: Action): boolean { return this.down.has(a) || this.just.has(a); }
  /** 押した瞬間だけ true */
  pressed(a: Action): boolean { return this.just.has(a); }
  anyPressed(...as: Action[]): boolean { return as.some((a) => this.just.has(a)); }
  /** 押した瞬間＋押しっぱなしの連続入力（DAS/ARR） */
  repeated(a: Action): boolean { return this.rep.has(a); }
  /** シーン切替時などに、溜まった入力を捨てる */
  flush(): void { this.latch.clear(); this.just.clear(); this.rep.clear(); }

  /** 画面に出すボタン名。例: label('a') → キーボードなら "X"、パッドなら "A"。仮想パッドは、ボタンに書いてある名前 */
  label(a: Action | 'run'): string {
    const kb: Record<Action | 'run', string> = {
      run: 'Shift',
      left: '←', right: '→', up: '↑', down: '↓', a: 'X', b: 'Z', y: 'Space', l: 'Q', r: 'E',
      slot1: '1', slot2: '2', slot3: '3', select: 'R', start: 'Esc',
    };
    const pad: Record<Action | 'run', string> = {
      run: 'B',
      left: '←', right: '→', up: '↑', down: '↓', a: 'A', b: 'B', y: 'Y', l: 'L1', r: 'R1',
      slot1: '', slot2: '', slot3: '', select: 'Select', start: 'Start',
    };
    if (this.device === 'touch' && a === 'select') return '『やり直し』';
    if (this.device === 'touch' && a === 'start') return '『ポーズ』';
    return (this.device === 'keyboard' ? kb : pad)[a];
  }

  private notifyFirst(): void {
    if (this.hadInput) return;
    this.hadInput = true;
    this.firstInputHandlers.forEach((f) => f());
    this.firstInputHandlers = [];
  }

  private readPads(now: Set<Action>): void {
    if (typeof navigator === 'undefined' || !navigator.getGamepads) return;
    let pads: (Gamepad | null)[] = [];
    try { pads = [...navigator.getGamepads()]; } catch { return; }
    for (const p of pads) {
      if (!p || !p.connected) continue;
      const b = (i: number) => !!p.buttons[i]?.pressed;
      // 任天堂系パッドは A/B・X/Y の刻印位置が逆なので、刻印どおりに効くよう入れ替える
      const nin = /nintendo|pro controller|joy-?con|057e/i.test(p.id);
      const [A, B, , Y] = nin ? [1, 0, 3, 2] : [0, 1, 2, 3];
      const set: [Action, boolean][] = [
        ['a', b(A)], ['b', b(B)], ['y', b(Y)],
        ['l', b(4) || b(6)], ['r', b(5) || b(7)],
        ['select', b(8)], ['start', b(9)],
        ['up', b(12) || (p.axes[1] ?? 0) < -0.55], ['down', b(13) || (p.axes[1] ?? 0) > 0.55],
        ['left', b(14) || (p.axes[0] ?? 0) < -0.45], ['right', b(15) || (p.axes[0] ?? 0) > 0.45],
      ];
      for (const [a, on] of set) if (on) { now.add(a); this.device = 'gamepad'; this.notifyFirst(); }
    }
  }
}

export const input = new InputManager();
