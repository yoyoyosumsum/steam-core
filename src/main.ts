import Phaser from 'phaser';
import { GAME_H, GAME_W } from './config';
import { audio } from './audio/index';
import { state } from './core/gameState';
import { bus, debug, probe } from './systems/debug';
import { input } from './systems/input';
import { installDebugPanel } from './ui/debugPanel';
import { installTouchControls } from './ui/touchControls';
import { BootScene } from './scenes/BootScene';
import { TitleScene } from './scenes/TitleScene';
import { TownScene } from './scenes/TownScene';
import { PuzzleScene } from './scenes/PuzzleScene';
import { BossScene } from './scenes/BossScene';
import { EndingScene } from './scenes/EndingScene';

const game = new Phaser.Game({
  // ?renderer=canvas は WebGL が無い環境の確認用
  type: new URLSearchParams(location.search).get('renderer') === 'canvas' ? Phaser.CANVAS : Phaser.AUTO,
  parent: 'game',
  width: GAME_W,
  height: GAME_H,
  backgroundColor: '#0b0a0d',
  pixelArt: true,
  roundPixels: true,
  // 中央寄せは index.html の #game（flex）に任せる。両方で寄せると位置がずれる
  scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.NO_CENTER },
  audio: { noAudio: true }, // 音は src/audio の自前シンセだけを使う
  input: { keyboard: false, gamepad: false }, // 入力は src/systems/input に一本化
  banner: false,
  scene: [BootScene, TitleScene, TownScene, PuzzleScene, BossScene, EndingScene],
});

// 半端な拡大率だとドットの太さが不揃いになるので、近くに整数倍があればそちらへ合わせる。
// 小さい画面で縮みすぎるときは、合わせずに画面いっぱいまで広げる。
let snapW = 0;
function snapScale(): void {
  const dpr = window.devicePixelRatio || 1;
  const { width, height } = game.scale.parentSize;
  const s = Math.min(width / GAME_W, height / GAME_H) * dpr;
  const k = Math.floor(s + 0.01);
  const want = k >= 1 && k / s >= 0.85 ? GAME_W / dpr - 0.001 : 0;
  if (Math.abs(want - snapW) < 0.0001) return;
  snapW = want;
  game.scale.setSnap(want, (want * GAME_H) / GAME_W);
}
game.scale.on(Phaser.Scale.Events.RESIZE, snapScale);
game.events.once(Phaser.Core.Events.READY, snapScale);

/** 起動中の表示（index.html）。最初の画面が出たら消す */
let boot = document.getElementById('boot');
let frame = 0;
game.events.on(Phaser.Core.Events.PRE_STEP, (_t: number, dt: number) => {
  frame++;
  if (boot && probe.ready) { boot.remove(); boot = null; }
  input.update(dt);
  state.data.playMs += dt;
});
input.install();
input.onFirstInput(() => audio.unlock());
window.addEventListener('keydown', (e) => { if (e.code === 'KeyM' && !e.repeat) audio.toggleMute(); });
installDebugPanel(game);
installTouchControls();

const api = { game, state, debug, bus, input, audio, get scene() { return probe.scene; }, get ready() { return probe.ready; }, get probe() { return probe.get(); }, get frame() { return frame; } };
declare global { interface Window { __GAME__: typeof api } }
window.__GAME__ = api;
