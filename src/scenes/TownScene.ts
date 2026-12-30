import Phaser from 'phaser';
import { SCENES, TILE, type TownData } from '../config';
import { state } from '../core/gameState';
import { audio } from '../audio/index';
import { CORES } from '../data/cores';
import { NEED_CORE_TEXT, NPC_IDS, NPCS } from '../data/npcs';
import { BOSS_ASLEEP, BOSS_AWAKE, CELEBRATE, EXAMINES, NPC_POS, START } from '../data/townMap';
import { bus, setProbe } from '../systems/debug';
import { input } from '../systems/input';
import { fadeIn, goto } from '../systems/transition';
import { DialogBox } from '../ui/dialogBox';
import type { CoreId, DialogLine, NpcId } from '../types';
import { coreGet, encounter, follow, intro, openGate, repairScene, wakeBoss, type Stage } from './town/cutscenes';
import { Hero } from './town/hero';
import { PauseMenu, TownHud } from './town/hud';
import { DEPTH, TownWorld, WORLD_H, WORLD_W, type Rect } from './town/world';

type Target = { kind: 'npc'; id: NpcId } | { kind: 'boss' } | { kind: 'examine'; id: string };
const keyOf = (t: Target): string => (t.kind === 'boss' ? 'boss' : t.id);
const narr = (text: string): DialogLine => ({ who: 'narr', text });
/** 話しかけるときの立ち位置（相手の足元からの距離px） */
const TALK_DY = 24;

/** 会話の巡回位置。戦闘をはさんでも続きから話してもらう */
const talkCount = new Map<string, number>();
const nextTalk = (key: string, n: number): number => {
  const i = talkCount.get(key) ?? 0;
  talkCount.set(key, i + 1);
  return i % n;
};

export class TownScene extends Phaser.Scene {
  private world!: TownWorld;
  private hero!: Hero;
  private dialog!: DialogBox;
  private hud!: TownHud;
  private pauseMenu!: PauseMenu;
  private bubble!: Phaser.GameObjects.Image;
  private busy = false;
  private near: Target | null = null;
  private confettiAcc = 0;

  constructor() { super(SCENES.town); }

  create(data: TownData): void {
    this.busy = false;
    this.near = null;
    this.cameras.main.setBounds(0, 0, WORLD_W, WORLD_H).setBackgroundColor('#0b0a0d');
    this.world = new TownWorld(this);
    const pos = this.startPos(data);
    this.hero = new Hero(this, this.world, pos.x, pos.y);
    if (data.warpTo === 'start') this.hero.stop('up');
    this.dialog = new DialogBox(this);
    this.hud = new TownHud(this);
    this.pauseMenu = new PauseMenu(this, () => { this.busy = true; this.persist(); audio.stopBgm(300); goto(this, SCENES.title); });
    this.bubble = this.add.image(0, 0, 'town_bubble', 0).setOrigin(0.5, 1).setDepth(DEPTH.over).setVisible(false);
    follow(this.stage);
    const off = bus.on('stateChanged', () => { this.world.refresh(); this.hud.refresh(); });
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, off);

    setProbe('Town', () => ({
      player: { x: Math.round(this.hero.x), y: Math.round(this.hero.y) },
      busy: this.busy || this.dialog.busy || this.pauseMenu.open,
      near: this.near ? keyOf(this.near) : null,
      repaired: [...state.data.repairedNpcs],
      gateOpen: this.world.gateOpen,
      bossGateOpen: this.world.bossGateOpen,
      targets: Object.fromEntries([...NPC_IDS, 'boss' as const].map((id) => [id, this.talkSpot(id)])),
    }));

    audio.playBgm('town');
    fadeIn(this);
    const r = data.result;
    if (data.intro && !data.warpTo) void this.run(async () => { await this.playIntro(); });
    else if (r?.type === 'npcCleared') void this.run(() => this.onCleared(r.npcId, r.retriesUsed));
    else if (r?.type === 'npcFailed') void this.run(() => this.dialog.say(NPCS[r.npcId].dialogue.failed));
    else if (!state.repairedCount && !data.result) this.hud.showGuide();
  }

  update(_t: number, dt: number): void {
    this.pauseMenu.update();
    const free = !this.busy && !this.dialog.busy && !this.pauseMenu.open;
    if (free) {
      this.hero.update(dt);
      this.near = this.findTarget();
      if (input.anyPressed('a', 'y') && this.near) { this.hud.hideGuide(); void this.run(() => this.interact(this.near!)); }
      else if (input.pressed('start')) { this.hero.stop(); this.pauseMenu.show(); input.flush(); }
    }
    this.hero.sync();
    const show = free && !!this.near;
    this.bubble.setVisible(show);
    if (show) this.bubble.setPosition(...this.bubblePos(this.near!)).setFrame(Math.floor(this.time.now / 260) % 2);
    this.world.update(dt, this.hero.sprite.x, this.hero.sprite.y);
    if (state.data.bossCleared) this.celebrate(dt);
  }

  /** 目印は、機械なら相手の頭上、調べものなら自分の頭上 */
  private bubblePos(t: Target): [number, number] {
    if (t.kind === 'npc') return [NPC_POS[t.id].x * TILE, NPC_POS[t.id].y * TILE - 82];
    if (t.kind === 'boss') return [NPC_POS.boss.x * TILE, NPC_POS.boss.y * TILE - 142];
    return [Math.round(this.hero.x), Math.round(this.hero.y) - 50];
  }

  private get stage(): Stage { return { scene: this, world: this.world, hero: this.hero, dialog: this.dialog }; }

  /** 会話や演出のあいだ操作を止める */
  private async run(fn: () => Promise<void>): Promise<void> {
    this.busy = true;
    if (this.hero.moving) this.hero.stop();
    this.hud.setVisible(false);
    await fn();
    if (!this.scene.isActive()) return;
    this.hud.refresh();
    this.hud.setVisible(true);
    input.flush();
    this.busy = false;
  }

  private talkSpot(id: NpcId | 'boss'): { x: number; y: number } {
    const p = NPC_POS[id];
    return { x: Math.round(p.x * TILE), y: Math.round(p.y * TILE) + TALK_DY };
  }
  private startPos(data: TownData): { x: number; y: number } {
    const start = { x: START.x * TILE, y: START.y * TILE };
    if (data.warpTo) return data.warpTo === 'start' ? start : this.talkSpot(data.warpTo);
    if (data.intro) return start;
    const r = data.result;
    if (state.data.playerPos) return state.data.playerPos;
    if (r && 'npcId' in r) return this.talkSpot(r.npcId);
    return r?.type === 'bossLeft' ? this.talkSpot('boss') : start;
  }
  private persist(): void {
    state.data.playerPos = { x: Math.round(this.hero.x), y: Math.round(this.hero.y) };
    state.save();
  }

  // ---------------------------------------------------------------- 話しかける・調べる

  private findTarget(): Target | null {
    const { x, y, dir } = this.hero;
    const f = { up: [0, -26], down: [0, 14], left: [-20, -5], right: [20, -5] }[dir];
    const probe: Rect = { x: x + f[0] - 12, y: y + f[1] - 12, w: 24, h: 24 };
    const hit = (r: Rect) => probe.x < r.x + r.w && probe.x + probe.w > r.x && probe.y < r.y + r.h && probe.y + probe.h > r.y;
    const npcs: [Target, Rect][] = NPC_IDS.map((id) => [{ kind: 'npc', id }, { x: NPC_POS[id].x * TILE - 24, y: NPC_POS[id].y * TILE - 18, w: 48, h: 20 }]);
    npcs.push([{ kind: 'boss' }, { x: NPC_POS.boss.x * TILE - 60, y: NPC_POS.boss.y * TILE - 50, w: 120, h: 50 }]);
    const faced = npcs.find(([, r]) => hit(r));
    if (faced) return faced[0];
    // ぴったり向いていなくても、すぐそばにいる機械には話しかけられる
    const close = npcs.find(([, r]) => x > r.x - 18 && x < r.x + r.w + 18 && y > r.y - 6 && y < r.y + r.h + 24);
    const ex = EXAMINES.find((e) => (e.id !== 'shutter' || !this.world.bossGateOpen) && hit({ x: e.at.x * TILE, y: e.at.y * TILE, w: e.at.w * TILE, h: e.at.h * TILE }));
    return ex ? { kind: 'examine', id: ex.id } : close ? close[0] : null;
  }

  private async interact(t: Target): Promise<void> {
    if (t.kind === 'npc') return this.talkNpc(t.id);
    if (t.kind === 'boss') return this.talkBoss();
    const e = EXAMINES.find((d) => d.id === t.id)!;
    const set = e.later && state.repairedCount >= e.later.repaired ? e.later.lines : e.lines;
    audio.sfx('cursor');
    await this.say(set[nextTalk(`${e.id}:${set === e.lines ? 0 : 1}`, set.length)]);
  }

  /** 主人公が画面の下寄りにいるときは、会話箱を上に出す */
  private async say(lines: readonly DialogLine[] | DialogLine): Promise<void> {
    this.placeDialog();
    await this.dialog.say(lines);
  }
  private placeDialog(): void {
    const sy = this.hero.y - this.cameras.main.scrollY;
    this.dialog.setBoxY(sy > 256 ? 26 : 234);
  }

  private async talkNpc(id: NpcId): Promise<void> {
    const npc = NPCS[id];
    audio.sfx('interact');
    if (state.isRepaired(id)) {
      const spr = this.world.npcs[id];
      this.tweens.add({ targets: spr, y: spr.y - 6, duration: 90, yoyo: true });
      if (state.data.bossCleared) return this.say(CELEBRATE[id]);
      const { after } = npc.dialogue;
      return this.say(after[nextTalk(id, after.length)]);
    }
    await this.say(npc.dialogue.broken);
    const missing = state.missingCores(npc);
    if (missing.length) {
      audio.sfx('error');
      const names = missing.map((c) => `「${CORES[c].nick}」`).join('と');
      return this.say([narr(`＊ ${NEED_CORE_TEXT}`), narr(`＊ 足りないのは ${names}。\n　 ほかの機械を 直せば 手に入るかもしれない。`)]);
    }
    if ((await this.dialog.choose(narr(`＊ ${npc.name}を 修理する？`), ['修理する', 'やめておく'])) !== 0) return;
    await this.say(npc.dialogue.start);
    this.persist();
    audio.stopBgm(250);
    await encounter(this.stage);
    goto(this, SCENES.puzzle, { npcId: id }, { ms: 120 });
    await new Promise(() => {});
  }

  private async talkBoss(): Promise<void> {
    audio.sfx('interact');
    if (state.data.bossCleared) return this.say(CELEBRATE.boss);
    if (!state.bossReady) return this.say(BOSS_ASLEEP);
    await this.say(BOSS_AWAKE);
    if ((await this.dialog.choose(narr('＊ 大ボイラーを 直しに いく？'), ['いどむ', 'まだ やめておく'])) !== 0) return;
    this.persist();
    audio.stopBgm(250);
    await encounter(this.stage);
    goto(this, SCENES.boss, { bossId: 'giant' }, { ms: 120 });
    await new Promise(() => {});
  }

  // ---------------------------------------------------------------- 節目の演出

  private async playIntro(): Promise<void> {
    await intro(this.stage);
    state.data.introSeen = true;
    this.persist();
    this.hud.showGuide();
  }

  private async onCleared(id: NpcId, retriesUsed: number): Promise<void> {
    const npc = NPCS[id];
    const spot = this.talkSpot(id);
    this.hero.place(spot.x, spot.y, 'up');
    follow(this.stage);
    const wasReady = state.bossReady;
    // 途中で閉じられても失わないよう、先に記録してから見せる
    const gained = state.completeNpc(npc);
    state.data.retries += retriesUsed;
    this.persist();
    const midBattle = new Set<CoreId>(npc.questions.map((q) => q.unlockAfter).filter((c): c is CoreId => !!c));

    await repairScene(this.stage, id);
    await this.say(npc.dialogue.repaired);
    for (const c of gained) {
      if (midBattle.has(c)) {
        audio.sfx('confirm');
        await this.say(narr(`＊ ${CORES[c].name}「${CORES[c].nick}」が\n　 工具箱に しっかり おさまった。`));
      } else await coreGet(this.stage, c);
    }
    if (id === 'boiler') { await openGate(this.stage); follow(this.stage); }
    if (!wasReady && state.bossReady && !state.data.bossCleared) { await wakeBoss(this.stage); follow(this.stage); }
  }

  /** ボスを直した後の街。紙ふぶきと、はずむ機械たち */
  private celebrate(dt: number): void {
    this.confettiAcc += dt;
    if (this.confettiAcc < 130) return;
    this.confettiAcc = 0;
    const v = this.cameras.main.worldView;
    const x = v.x + Math.random() * v.width;
    const c = this.add.image(x, v.y - 6, 'town_confetti', Phaser.Math.Between(0, 3)).setDepth(DEPTH.over - 1);
    this.tweens.add({ targets: c, y: v.y + v.height + 10, x: x + Phaser.Math.Between(-50, 50), angle: 360 * (Math.random() > 0.5 ? 1 : -1), duration: 3600 + Math.random() * 1600, onComplete: () => c.destroy() });
    if (Math.random() < 0.12) {
      const s = this.world.npcs[NPC_IDS[Phaser.Math.Between(0, 4)]];
      if (!this.tweens.isTweening(s)) this.tweens.add({ targets: s, y: s.y - 10, duration: 140, yoyo: true, ease: 'Quad.easeOut' });
    }
  }
}
