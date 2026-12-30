// タッチ端末だけに出す仮想パッド（DOM）と、全画面切替（F）。
import { audio } from '../audio/index';
import { input, type Action } from '../systems/input';

const CSS = `
#pad{position:fixed;inset:0;z-index:20;pointer-events:none;font:600 15px/1 system-ui,"Hiragino Sans","Noto Sans JP",sans-serif;user-select:none;-webkit-user-select:none;-webkit-touch-callout:none;--u:min(15vh,64px)}
#pad button,#pad .dpad{pointer-events:auto;touch-action:none;-webkit-tap-highlight-color:transparent}
#pad button{position:absolute;display:grid;place-items:center;margin:0;padding:0;font:inherit;color:#f8efd8;background:rgba(59,58,69,.55);border:2px solid rgba(217,167,65,.65);border-radius:50%;width:var(--u);height:var(--u)}
#pad button.on{background:rgba(217,167,65,.75);color:#17131a}
#pad .dpad{position:absolute;left:max(10px,env(safe-area-inset-left));bottom:calc(var(--u)*.35);width:calc(var(--u)*2.7);height:calc(var(--u)*2.7)}
#pad .dpad i{position:absolute;display:grid;place-items:center;width:34%;height:34%;font-style:normal;color:#f8efd8;background:rgba(59,58,69,.6);border:2px solid rgba(217,167,65,.6);border-radius:6px}
#pad .dpad i.on{background:rgba(217,167,65,.75);color:#17131a}
#pad .dpad [data-a=up]{left:33%;top:0}#pad .dpad [data-a=down]{left:33%;bottom:0}#pad .dpad [data-a=left]{left:0;top:33%}#pad .dpad [data-a=right]{right:0;top:33%}
#pad .right{position:absolute;right:max(10px,env(safe-area-inset-right));bottom:calc(var(--u)*.35);width:calc(var(--u)*2.7);height:calc(var(--u)*2.7)}
#pad .right [data-a=a]{right:0;top:33%;color:#ffb0a4}#pad .right [data-a=b]{left:33%;bottom:0;color:#f7dc86}#pad .right [data-a=y]{left:0;top:26%;color:#b9f0f5}
#pad .l,#pad .r{border-radius:8px;width:calc(var(--u)*1.35);height:calc(var(--u)*.8)}
#pad .l{left:max(10px,env(safe-area-inset-left));top:max(8px,env(safe-area-inset-top))}
#pad .r{right:max(10px,env(safe-area-inset-right));top:max(8px,env(safe-area-inset-top))}
#pad .sys{position:absolute;pointer-events:none;display:flex;gap:6px}
#pad .sys button{position:static;width:auto;min-width:44px;height:32px;padding:0 9px;border-radius:6px;font-size:12px;border-width:1px;opacity:.8}
/* 横向き: 画面の左右の余白に指を置く。やり直し等は L1/R1 の下に縦積み */
#pad .sys.sl{left:max(10px,env(safe-area-inset-left));top:calc(max(8px,env(safe-area-inset-top)) + var(--u)*.8 + 8px);flex-direction:column}
#pad .sys.sr{right:max(10px,env(safe-area-inset-right));top:calc(max(8px,env(safe-area-inset-top)) + var(--u)*.8 + 8px);flex-direction:column}
@media (orientation:landscape){html.touch #game{inset:0 calc(min(15vh,64px)*1.5) 0 calc(min(15vh,64px)*1.5)}}
/* 縦向き: ゲーム画面を上に寄せ、下半分を丸ごとパッドにする */
@media (orientation:portrait){
 html.touch #game{inset:env(safe-area-inset-top) 0 auto 0;height:calc(100vw*9/16)}
 #pad{--u:min(16.4vw,11vh,92px)}
 #pad .dpad,#pad .right{bottom:max(9vh,env(safe-area-inset-bottom))}
 #pad .l,#pad .r{top:calc(100vw*9/16 + env(safe-area-inset-top) + 18px)}
 #pad .sys.sl,#pad .sys.sr{flex-direction:row;top:calc(100vw*9/16 + env(safe-area-inset-top) + 24px + var(--u)*.8)}
}
`;

function toggleFullscreen(): void {
  try {
    const p = document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.();
    p?.catch?.(() => { /* 埋め込み先が許可していない */ });
  } catch { /* 未対応 */ }
}

export function installTouchControls(): void {
  if (typeof document === 'undefined') return;
  window.addEventListener('keydown', (e) => {
    if (e.code !== 'KeyF' || e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
    if (/^(INPUT|SELECT|TEXTAREA)$/.test((e.target as HTMLElement | null)?.tagName ?? '')) return;
    toggleFullscreen();
  });
  const mq = window.matchMedia('(pointer: coarse)');
  if (mq.matches) build();
  // マウス付きの端末でも、実際に指で触ったら出す
  else window.addEventListener('touchstart', build, { once: true, passive: true });
}

let built = false;
function build(): void {
  if (built) return;
  built = true;
  document.documentElement.classList.add('touch');
  input.device = 'touch'; // 画面のボタン表記を最初からパッド表記にする
  const style = document.createElement('style');
  style.textContent = CSS;
  document.head.append(style);

  const root = document.createElement('div');
  root.id = 'pad';
  const button = (label: string, cls = ''): HTMLButtonElement => {
    const b = document.createElement('button');
    b.type = 'button';
    b.tabIndex = -1;
    b.textContent = label;
    b.className = cls;
    b.addEventListener('contextmenu', (e) => e.preventDefault());
    return b;
  };
  /** 押している間だけ on。指がボタンの外へ滑っても、離すまでは押しっぱなし */
  const act = (label: string, a: Action, cls = ''): HTMLButtonElement => {
    const b = button(label, cls);
    b.dataset.a = a;
    b.setAttribute('aria-label', a);
    const set = (on: boolean) => { input.setVirtual(a, on); b.classList.toggle('on', on); };
    b.addEventListener('pointerdown', (e) => { e.preventDefault(); try { b.setPointerCapture(e.pointerId); } catch { /* noop */ } set(true); });
    for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) b.addEventListener(ev, () => { if (b.classList.contains('on')) set(false); });
    return b;
  };
  const tap = (label: string, fn: () => void): HTMLButtonElement => {
    const b = button(label);
    b.addEventListener('click', fn);
    return b;
  };
  const div = (cls: string, ...kids: HTMLElement[]): HTMLDivElement => {
    const d = document.createElement('div');
    d.className = cls;
    d.append(...kids);
    return d;
  };

  const mute = tap('', () => { audio.toggleMute(); label(); });
  const label = (): void => { mute.textContent = audio.muted ? '音 OFF' : '音 ON'; };
  label();
  root.append(
    dpad(),
    div('right', act('A', 'a'), act('B', 'b'), act('Y', 'y')),
    act('L1', 'l', 'l'), act('R1', 'r', 'r'),
    div('sys sl', act('やり直し', 'select'), act('ポーズ', 'start')),
    div('sys sr', mute, tap('全画面', toggleFullscreen), tap('F2', () => window.dispatchEvent(new Event('steamcore:toggle-debug')))),
  );
  document.body.append(root);

  // ピンチ・ダブルタップ拡大・長押しメニューを抑える（デバッグパネルのスクロールは生かす）
  const inPanel = (e: Event) => !!(e.target as HTMLElement | null)?.closest?.('#dbg');
  document.addEventListener('gesturestart', (e) => e.preventDefault());
  document.addEventListener('touchmove', (e) => { if (!inPanel(e)) e.preventDefault(); }, { passive: false });
  document.addEventListener('contextmenu', (e) => { if (!inPanel(e)) e.preventDefault(); });
  window.addEventListener('blur', () => root.querySelectorAll<HTMLElement>('.on').forEach((b) => { b.classList.remove('on'); if (b.dataset.a) input.setVirtual(b.dataset.a as Action, false); }));

  // #game の大きさを変えたので、Phaser に測り直させる
  const refit = () => { window.dispatchEvent(new Event('resize')); };
  requestAnimationFrame(refit);
  setTimeout(refit, 300);
}

/** 十字キー。指を滑らせて方向を変えられる。斜めは街の移動のときだけ意味を持つ */
function dpad(): HTMLDivElement {
  const box = document.createElement('div');
  box.className = 'dpad';
  const arrows = ([['up', '▲'], ['left', '◀'], ['right', '▶'], ['down', '▼']] as const).map(([a, ch]) => {
    const i = document.createElement('i');
    i.dataset.a = a;
    i.textContent = ch;
    box.append(i);
    return { a, i };
  });
  let id: number | null = null;
  const apply = (on: Set<Action>): void => arrows.forEach(({ a, i }) => {
    if (on.has(a) === i.classList.contains('on')) return;
    i.classList.toggle('on', on.has(a));
    input.setVirtual(a, on.has(a));
  });
  const read = (e: PointerEvent): void => {
    const r = box.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width - 0.5;
    const y = (e.clientY - r.top) / r.height - 0.5;
    const on = new Set<Action>();
    if (Math.hypot(x, y) > 0.1) {
      // 主方向を優先し、ほぼ真斜めのときだけ2方向（誤ってハードドロップしないように）
      const ax = Math.abs(x);
      const ay = Math.abs(y);
      if (ax >= ay * 0.7) on.add(x < 0 ? 'left' : 'right');
      if (ay > ax * 1.45 || (ay >= ax * 0.7 && ax >= ay * 0.7 && diagonalOk())) on.add(y < 0 ? 'up' : 'down');
      if (!on.size) on.add(y < 0 ? 'up' : 'down');
    }
    apply(on);
  };
  box.addEventListener('pointerdown', (e) => { e.preventDefault(); id = e.pointerId; try { box.setPointerCapture(id); } catch { /* noop */ } read(e); });
  box.addEventListener('pointermove', (e) => { if (e.pointerId === id) read(e); });
  for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) box.addEventListener(ev, (e) => { if (e.pointerId === id) { id = null; apply(new Set()); } });
  return box;
}
const diagonalOk = (): boolean => window.__GAME__?.scene === 'Town';
