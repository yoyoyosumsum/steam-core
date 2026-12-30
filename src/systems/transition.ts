import type Phaser from 'phaser';
import type { SceneKey } from '../config';
import { input } from './input';
import { probe } from './debug';

const busy = new WeakSet<Phaser.Scene>();

/** フェードして別シーンへ。二重起動は無視する */
export function goto(scene: Phaser.Scene, key: SceneKey, data: object = {}, opts: { ms?: number; color?: number } = {}): void {
  if (busy.has(scene)) return;
  busy.add(scene);
  const { ms = 350, color = 0x000000 } = opts;
  const cam = scene.cameras.main;
  const go = () => {
    busy.delete(scene);
    probe.ready = false;
    input.flush();
    scene.scene.start(key, data);
  };
  cam.fadeOut(ms, (color >> 16) & 255, (color >> 8) & 255, color & 255);
  cam.once('camerafadeoutcomplete', go);
}
export function fadeIn(scene: Phaser.Scene, ms = 350, color = 0x000000): void {
  busy.delete(scene);
  input.flush();
  scene.cameras.main.fadeIn(ms, (color >> 16) & 255, (color >> 8) & 255, color & 255);
}
export const isTransitioning = (scene: Phaser.Scene): boolean => busy.has(scene);

export const wait = (scene: Phaser.Scene, ms: number): Promise<void> =>
  new Promise((r) => { scene.time.delayedCall(ms, () => r()); });
export const tween = (scene: Phaser.Scene, cfg: Phaser.Types.Tweens.TweenBuilderConfig): Promise<void> =>
  new Promise((r) => { scene.tweens.add({ ...cfg, onComplete: () => r() }); });
