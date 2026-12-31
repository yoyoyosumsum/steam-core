import type Phaser from 'phaser';
import { NPC_IDS } from '../data/npcs';

/** 共通アニメ。キー: hero-walk-down/left/right/up, npc-<id>-idle, npc-lantern-doze/awake, fx-steam/fx-spark(1回再生), fx-gear, title-gear */
export function createAnims(scene: Phaser.Scene): void {
  (['down', 'left', 'right', 'up'] as const).forEach((dir, i) => {
    if (scene.anims.exists(`hero-walk-${dir}`)) return;
    scene.anims.create({
      key: `hero-walk-${dir}`, frameRate: 8, repeat: -1,
      frames: [1, 2, 3, 0].map((s) => ({ key: 'hero', frame: i * 4 + s })),
    });
  });
  NPC_IDS.forEach((id) => {
    if (scene.anims.exists(`npc-${id}-idle`)) return;
    scene.anims.create({
      key: `npc-${id}-idle`, frameRate: 5, repeat: -1,
      frames: [1, 2, 3, 4].map((f) => ({ key: `npc_${id}`, frame: f })),
    });
  });
  for (const [key, frames, frameRate] of [['npc-lantern-doze', [0, 0, 1, 1, 1], 1.6], ['npc-lantern-awake', [2, 3], 2.5]] as const) {
    if (!scene.anims.exists(key)) scene.anims.create({ key, frameRate, repeat: -1, frames: frames.map((frame) => ({ key: 'npc_lantern_doze', frame })) });
  }
  const once = (key: string, tex: string, frames: number, frameRate: number, repeat: number) => {
    if (!scene.anims.exists(key)) scene.anims.create({ key, frameRate, repeat, frames: Array.from({ length: frames }, (_, frame) => ({ key: tex, frame })) });
  };
  once('fx-steam', 'fx_steam', 4, 7, 0);
  once('fx-spark', 'fx_spark', 4, 16, 0);
  once('fx-gear', 'fx_gear', 4, 10, -1);
  once('title-gear', 'title_gear', 6, 8, -1);
}
