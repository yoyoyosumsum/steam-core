import Phaser from 'phaser';
import { GAME_H, GAME_W, TILE } from '../../config';
import { CORES } from '../../data/cores';
import { BOSS_WAKE_LINES, GATE } from '../../data/townMap';
import { INTRO_CARDS, INTRO_LINES } from '../../data/tunnelMap';
import { audio } from '../../audio/index';
import { debug } from '../../systems/debug';
import { input } from '../../systems/input';
import { tween, wait } from '../../systems/transition';
import type { DialogBox } from '../../ui/dialogBox';
import { text } from '../../ui/text';
import type { CoreId, NpcId } from '../../types';
import type { Hero } from './hero';
import { DEPTH, type TownWorld } from './world';

export interface Stage { scene: Phaser.Scene; world: TownWorld; hero: Hero; dialog: DialogBox }

/** ボタンが押されるか、ms が過ぎるまで待つ。押されたら true */
function waitPress(scene: Phaser.Scene, ms = Infinity): Promise<boolean> {
  return new Promise((resolve) => {
    let t = 0;
    const tick = (_: number, dt: number) => {
      t += dt;
      const hit = input.anyPressed('a', 'b', 'y', 'start') && t > 60;
      if (!hit && t < ms) return;
      scene.events.off(Phaser.Scenes.Events.UPDATE, tick);
      resolve(hit);
    };
    scene.events.on(Phaser.Scenes.Events.UPDATE, tick);
  });
}
const black = (scene: Phaser.Scene, a = 1, color = 0x0b0a0d) =>
  scene.add.rectangle(0, 0, GAME_W, GAME_H, color, 1).setOrigin(0, 0).setScrollFactor(0).setDepth(DEPTH.black).setAlpha(a);

export async function pan(scene: Phaser.Scene, x: number, y: number, ms: number): Promise<void> {
  const cam = scene.cameras.main;
  cam.stopFollow();
  await new Promise<void>((r) => { cam.pan(x, y, ms, 'Sine.easeInOut', true, (_c, t) => { if (t >= 1) r(); }); });
}
export function follow(s: Stage): void { s.scene.cameras.main.startFollow(s.hero.sprite, true, 0.18, 0.18, 0, 40); }

/** オープニング。黒画面の数行 → 蒸気の中を落ちてくる → 目を覚ます */
export async function intro(s: Stage): Promise<void> {
  const { scene, hero, world } = s;
  const bg = black(scene);
  hero.setVisible(false);
  for (const card of INTRO_CARDS) {
    const t = text(scene, GAME_W / 2, GAME_H / 2, card, { origin: [0.5, 0.5], align: 'center', lineSpacing: 10 }).setScrollFactor(0).setDepth(DEPTH.black + 1).setAlpha(0);
    scene.tweens.add({ targets: t, alpha: 1, duration: 500 });
    await waitPress(scene, 3400);
    scene.tweens.killTweensOf(t);
    await tween(scene, { targets: t, alpha: 0, duration: 260 });
    t.destroy();
  }
  // 白い蒸気の中へ
  const white = black(scene, 0, 0xefe9df).setDepth(DEPTH.black + 2);
  audio.sfx('steam');
  await tween(scene, { targets: white, alpha: 1, duration: 420 });
  bg.destroy();
  hero.setVisible(true);
  hero.stop('down');
  const spr = hero.sprite;
  const landY = spr.y;
  spr.setY(landY - 330).setAngle(-200).setDepth(DEPTH.actor + 2000);
  scene.tweens.add({ targets: white, alpha: 0, duration: 900, onComplete: () => white.destroy() });
  for (let i = 0; i < 14; i++) scene.time.delayedCall(i * 60, () => world.puff(hero.x + Phaser.Math.Between(-60, 60), landY - Phaser.Math.Between(20, 260), { scale: 2, rise: 60, ms: 1300 }));
  await tween(scene, { targets: spr, y: landY, angle: 0, duration: 900, ease: 'Quad.easeIn' });
  audio.sfx('harddrop');
  scene.cameras.main.shake(260, 0.012);
  world.burst(hero.x, landY, 12, 60);
  // ぺしゃんこ → もどる
  spr.setScale(1.3, 0.55);
  await tween(scene, { targets: spr, scaleX: 1, scaleY: 1, duration: 420, ease: 'Back.easeOut' });
  hero.sync();
  await wait(scene, 450);
  for (const d of ['left', 'right', 'down'] as const) { hero.stop(d); await wait(scene, 260); }
  s.dialog.setBoxY(26);
  await s.dialog.say(INTRO_LINES);
  s.dialog.setBoxY(234);
  hero.stop('right');
}

/** 居眠りしている相手が、とび起きてこちらに気づく */
export async function rouse(s: Stage, id: NpcId): Promise<void> {
  const { scene, world } = s;
  const npc = world.npcs[id]!;
  const { y } = npc;
  world.doze(id, false);
  audio.sfx('steam', { volume: 0.6, pitch: 1.2 });
  world.puff(npc.x - 14, y - 70, { rise: 26, ms: 600, dx: -14 });
  world.puff(npc.x + 14, y - 70, { rise: 26, ms: 600, dx: 14 });
  const mark = text(scene, npc.x, y - 88, '！', { origin: [0.5, 0.5], color: '#ff4b3a', size: 32, outline: '#17131a' }).setDepth(DEPTH.over);
  npc.setScale(0.9, 1.14);
  await tween(scene, { targets: npc, y: y - 14, scaleX: 1, scaleY: 1, duration: 130, yoyo: true, ease: 'Quad.easeOut' });
  npc.setPosition(npc.x, y).setScale(1);
  await wait(scene, 420);
  mark.destroy();
}

/** 戦闘突入。画面が暗くなり、技師の胸の熱源セルだけが光って飛ぶ */
export async function encounter(s: Stage): Promise<void> {
  const { scene, hero } = s;
  const cam = scene.cameras.main;
  const hx = hero.sprite.x - Math.round(cam.scrollX);
  const hy = hero.sprite.y - Math.round(cam.scrollY);
  const mark = text(scene, hx, hy - 62, '！', { origin: [0.5, 0.5], color: '#ff4b3a', size: 32, outline: '#17131a' }).setScrollFactor(0).setDepth(DEPTH.black + 3);
  audio.sfx('interact');
  await tween(scene, { targets: mark, y: hy - 72, duration: 120, yoyo: true });
  await wait(scene, 160);
  mark.destroy();
  black(scene);
  const ghost = scene.add.image(hx, hy, 'hero', hero.sprite.frame.name).setOrigin(0.5, 1).setScrollFactor(0).setDepth(DEPTH.black + 1);
  const cell = scene.add.image(hx, hy - 20, 'town_heat', 0).setScrollFactor(0).setDepth(DEPTH.black + 2).setScale(0.5);
  for (let i = 0; i < 4; i++) {
    cell.setVisible(i % 2 === 0);
    if (i % 2 === 0) audio.sfx('tick', { pitch: 1.2 });
    await wait(scene, 85);
  }
  cell.setVisible(true);
  ghost.destroy();
  audio.sfx('switch');
  await tween(scene, { targets: cell, x: GAME_W / 2, y: GAME_H / 2, scale: 1, duration: 420, ease: 'Cubic.easeInOut' });
  cell.setFrame(1);
  audio.sfx('turn');
  await tween(scene, { targets: cell, scale: 3, alpha: 0, duration: 260, ease: 'Quad.easeIn' });
}

/** 修理完了。蒸気を噴き、目が灯り、動き出す */
export async function repairScene(s: Stage, id: NpcId): Promise<void> {
  const { scene, world } = s;
  const npc = world.npcs[id]!;
  const { x, y } = npc;
  await wait(scene, 250);
  // 少年が一歩さがって、直した相手がよく見えるようにする
  const back = { y: s.hero.y };
  await tween(scene, { targets: back, y: back.y + 20, duration: 200, ease: 'Quad.easeOut', onUpdate: () => { s.hero.y = back.y; s.hero.sync(); } });
  // 冷えた体が小さく震えはじめる
  audio.sfx('rumble', { volume: 0.5 });
  for (let i = 0; i < 12; i++) {
    npc.setX(x + (i % 2 ? 2 : -2));
    if (i % 3 === 0) world.puff(x + Phaser.Math.Between(-22, 22), y - Phaser.Math.Between(10, 60), { rise: 20, ms: 500 });
    await wait(scene, 48);
  }
  npc.setX(x);
  npc.stop();
  npc.setTexture(`npc_${id}`, 0);
  // 目が、ちか、ちか、ぱっ
  for (const [f, ms] of [[1, 70], [0, 160], [1, 60], [0, 240]] as const) { npc.setFrame(f); if (f) audio.sfx('tick', { pitch: 1.4 }); await wait(scene, ms); }
  audio.sfx('steam');
  audio.sfx('repair');
  scene.cameras.main.flash(160, 255, 240, 214);
  scene.cameras.main.shake(220, 0.008);
  world.burst(x, y - 20, 18, 74);
  world.setNpc(id, true);
  npc.setScale(1.18, 0.84);
  await tween(scene, { targets: npc, scaleX: 1, scaleY: 1, duration: 520, ease: 'Elastic.easeOut' });
  await tween(scene, { targets: npc, y: y - 12, duration: 130, yoyo: true, ease: 'Quad.easeOut', repeat: 1 });
  npc.setY(y);
  await world.wakeZone(id);
}

/** 新しいモジュールを高くかかげる */
export async function coreGet(s: Stage, id: CoreId): Promise<void> {
  const { scene, hero } = s;
  const c = CORES[id];
  const D = DEPTH.black + 10;
  const bg = black(scene, 0).setDepth(D);
  hero.stop('down');
  const all: Phaser.GameObjects.GameObject[] = [bg];
  await tween(scene, { targets: bg, alpha: 0.86, duration: 260 });
  const rays = scene.add.graphics({ x: GAME_W / 2, y: 132 }).setScrollFactor(0).setDepth(D + 1);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    rays.fillStyle(i % 2 ? 0xd9a741 : 0xc2703f, 0.3).fillTriangle(0, 0, Math.cos(a - 0.12) * 420, Math.sin(a - 0.12) * 420, Math.cos(a + 0.12) * 420, Math.sin(a + 0.12) * 420);
  }
  const glow = scene.add.image(GAME_W / 2, 132, 'town_light').setScrollFactor(0).setDepth(D + 2).setTint(0xffc56e).setBlendMode(Phaser.BlendModes.ADD).setAlpha(0.7);
  const img = scene.add.image(GAME_W / 2, 132, `piece_${id}`, 0).setScrollFactor(0).setDepth(D + 3).setScale(0);
  all.push(rays, glow, img);
  scene.tweens.add({ targets: rays, angle: 360, duration: 24000, repeat: -1 });
  audio.sfx('unlock');
  await tween(scene, { targets: img, scale: 2, duration: 420, ease: 'Back.easeOut' });
  scene.tweens.add({ targets: img, y: 126, duration: 900, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
  const mk = (y: number, str: string, color: string, size: 16 | 32 = 16) => {
    const t = text(scene, GAME_W / 2, y, str, { origin: [0.5, 0], align: 'center', color, size, outline: '#17131a', lineSpacing: 6 }).setScrollFactor(0).setDepth(D + 4);
    all.push(t);
    return t;
  };
  mk(214, `${c.name}「${c.nick}」`, '#f7dc86', 32);
  mk(256, 'を 手に入れた！', '#f8efd8');
  mk(282, c.desc, '#b9f0f5');
  await wait(scene, 500);
  const next = mk(334, `${input.label('a')} つぎへ`, '#e8a067');
  scene.tweens.add({ targets: next, alpha: 0.25, duration: 500, yoyo: true, repeat: -1 });
  if (!debug.fastText) await waitPress(scene);
  audio.sfx('confirm');
  await tween(scene, { targets: all, alpha: 0, duration: 260 });
  all.forEach((o) => o.destroy());
}

/** 街の門が開く */
export async function openGate(s: Stage): Promise<void> {
  const { scene, world } = s;
  const gx = (GATE.x + GATE.w / 2) * TILE; const gy = (GATE.y + 2) * TILE;
  await pan(scene, gx, gy, 500);
  audio.sfx('gate');
  scene.cameras.main.shake(900, 0.004);
  for (let f = 1; f <= 3; f++) {
    await wait(scene, 300);
    world.setGate(f);
    for (const dx of [-52, 52]) world.puff(gx + dx, gy + 30, { rise: 24, ms: 700, dx: dx > 0 ? 20 : -20 });
  }
  await wait(scene, 450);
}

/** 水路の橋が下りる */
export async function dropBridge(s: Stage): Promise<void> {
  await pan(s.scene, 20 * TILE, 13 * TILE, 650);
  await s.world.dropBridges();
  await wait(s.scene, 350);
}

/** 全員そろった。地鳴りのあと、機関車が汽笛で呼ぶ。どの場所にいても起きる */
export async function wakeBoss(s: Stage): Promise<void> {
  const { scene, hero } = s;
  const cam = scene.cameras.main;
  await wait(scene, 500);
  audio.stopBgm(500);
  audio.sfx('rumble');
  cam.shake(1300, 0.012);
  hero.stop('down');
  const bg = black(scene, 0, 0x14060a);
  await tween(scene, { targets: bg, alpha: 0.75, duration: 220, yoyo: true, repeat: 2 });
  bg.destroy();
  s.dialog.setBoxY(234);
  await s.dialog.say(BOSS_WAKE_LINES.slice(0, 1));
  for (const ms of [260, 620]) { audio.sfx('whistle'); await wait(scene, ms); }
  await s.dialog.say(BOSS_WAKE_LINES.slice(1));
  audio.playBgm('town', { fadeMs: 800 });
}

/** 機関車に乗って、トンネルの奥へ走りだす */
export async function departLoco(s: Stage): Promise<void> {
  const { scene, world, hero } = s;
  const cam = scene.cameras.main;
  const [body] = world.loco;
  audio.stopBgm(900);
  audio.sfx('interact');
  // 運転室へ とびのる
  hero.stop('up');
  await tween(scene, { targets: hero.sprite, x: body.x - 62, duration: 260, ease: 'Sine.easeInOut' });
  await tween(scene, { targets: hero.sprite, y: body.y - 34, duration: 220, ease: 'Back.easeOut' });
  hero.setVisible(false);
  world.puff(body.x - 62, body.y - 30, { rise: 16, ms: 420 });
  await wait(scene, 250);
  for (const ms of [240, 560]) { audio.sfx('whistle'); await wait(scene, ms); }
  for (const n of Object.values(world.npcs)) scene.tweens.add({ targets: n, y: n.y - 8, duration: 140, yoyo: true, repeat: 3, ease: 'Quad.easeOut' });
  const from = body.x;
  const run = { x: 0, smoke: 0, chug: 0 };
  cam.startFollow(body, true, 0.16, 0.16, 0, 20);
  await tween(scene, {
    targets: run, x: world.w + 4 * TILE - from, duration: 3600, ease: 'Quad.easeIn',
    onUpdate: () => {
      world.loco.forEach((o) => o.setX(Math.round(from + run.x)));
      world.flash(body.x + 88, body.y - 74, 150, 0xfff0b0, 0.8);
      const now = scene.time.now;
      if (now > run.smoke) { run.smoke = now + 110; world.puff(body.x + 44, body.y - 104, { rise: 40, dx: -40, ms: 1100, scale: 2, depth: body.depth + 2 }); }
      if (now > run.chug) { run.chug = now + Math.max(130, 420 - run.x * 0.4); audio.sfx('steam', { volume: 0.5, pitch: 0.75 }); }
    },
  });
  // 暗いトンネルを走る
  const D = DEPTH.black;
  const bg = black(scene, 0);
  await tween(scene, { targets: bg, alpha: 1, duration: 260 });
  const view = scene.add.tileSprite(0, 84, GAME_W, 192, 'field_scenery').setOrigin(0, 0).setScrollFactor(0).setDepth(D + 1).setAlpha(0);
  const beam = scene.add.image(470, 196, 'town_light').setScrollFactor(0).setDepth(D + 3).setTint(0xfff0b0).setBlendMode(Phaser.BlendModes.ADD).setScale(1.5, 0.7).setAlpha(0);
  const cars = ['town_loco', 'town_loco_on', 'town_loco_on', 'town_loco_on'].map((k, i) => scene.add.image(GAME_W / 2, 272, k, Math.max(0, i - 1)).setOrigin(0.5, 1).setScrollFactor(0).setDepth(D + 2).setAlpha(0));
  const boy = scene.add.image(GAME_W / 2 - 94, 256, 'hero', 8).setOrigin(0.5, 1).setScrollFactor(0).setDepth(D + 1.5).setAlpha(0);
  scene.tweens.add({ targets: [view, boy, ...cars], alpha: 1, duration: 300 });
  scene.tweens.add({ targets: beam, alpha: 0.5, duration: 300 });
  let chug = 0;
  await new Promise<void>((resolve) => {
    let t = 0;
    const tick = (_: number, dt: number) => {
      t += dt;
      chug += dt;
      view.tilePositionX += Math.round((dt * 0.46) / 2) * 2;
      const bob = Math.floor(t / 130) % 2 ? 2 : 0;
      cars.forEach((c) => c.setY(272 - bob));
      boy.setY(256 - bob);
      if (chug > 130) {
        chug = 0;
        audio.sfx('steam', { volume: 0.4, pitch: 0.8 });
        const p = scene.add.image(GAME_W / 2 + 44, 168, 'fx_steam', 0).setScrollFactor(0).setDepth(D + 2).setScale(2);
        scene.tweens.add({ targets: p, x: p.x - 260, y: p.y - 46, alpha: 0, duration: 800, onUpdate: (w) => p.setFrame(Math.min(3, Math.floor(w.progress * 4))), onComplete: () => p.destroy() });
      }
      if (t < 2900) return;
      scene.events.off(Phaser.Scenes.Events.UPDATE, tick);
      resolve();
    };
    scene.events.on(Phaser.Scenes.Events.UPDATE, tick);
  });
  audio.sfx('whistle');
}
