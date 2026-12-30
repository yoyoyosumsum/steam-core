import type Phaser from 'phaser';
import { NPC_IDS } from '../data/npcs';

/** 共通アニメ。キー: hero-walk-down/left/right/up, npc-<id>-idle */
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
}
