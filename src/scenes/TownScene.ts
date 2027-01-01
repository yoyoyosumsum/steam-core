import Phaser from 'phaser';
import { SCENES, TILE, type TownData } from '../config';
import { state } from '../core/gameState';
import { audio } from '../audio/index';
import { CORES } from '../data/cores';
import { NEED_CORE_TEXT, NPC_IDS, NPCS } from '../data/npcs';
import { AREAS, NPC_POS, resolveSpawn, talkSpot } from '../data/areas';
import type { AreaDef, ExitDef } from '../data/areaTypes';
import { FROZEN_LINES } from '../data/districtMaps';
import { GEAR_WALLS, MAZES } from '../data/fields';
import { BOSS_ASLEEP, BOSS_AWAKE, CELEBRATE, GUEST_LINES, HALL_LINES, LOCO_CHECK, LOCO_READY, OUTSIDE_LINES, STEAM_LINES } from '../data/townMap';
import { SNORE_LINES } from '../data/tunnelMap';
import { bus, setProbe } from '../systems/debug';
import { input } from '../systems/input';
import { fadeIn, goto, isTransitioning } from '../systems/transition';
import { DialogBox } from '../ui/dialogBox';
import type { CoreId, DialogLine, NpcId } from '../types';
import { coreGet, departLoco, dropBridge, encounter, follow, intro, openGate, repairScene, rouse, wakeBoss, type Stage } from './town/cutscenes';
import { GearGimmick } from './town/gimmicks/gears';
import { HearthGimmick } from './town/gimmicks/hearth';
import { MazeGimmick } from './town/gimmicks/maze';
import type { FieldCtx, FieldTarget, Gimmick } from './town/gimmicks/types';
import { WireGimmick } from './town/gimmicks/wires';
import { Hero } from './town/hero';
import { PauseMenu, TownHud } from './town/hud';
import { DEPTH, toPx, TownWorld, type Rect } from './town/world';

type Target = { kind: 'npc'; id: NpcId } | { kind: 'boss' } | { kind: 'examine'; id: string } | { kind: 'steam'; id: string } | ({ kind: 'field' } & FieldTarget);
const keyOf = (t: Target): string => (t.kind === 'boss' ? 'boss' : t.id);
const narr = (text: string): DialogLine => ({ who: 'narr', text });
/** 出口に足を踏み入れたところ。出口の枠は画面の外まであるので、奥まで歩かなくても移れる */
const exitEdge = ({ at, dir }: ExitDef): { x: number; y: number } => {
  const r = toPx(at);
  const x = dir === 'left' ? r.x + r.w - 3 : dir === 'right' ? r.x + 3 : r.x + r.w / 2;
  const y = dir === 'up' ? r.y + r.h - 3 : dir === 'down' ? r.y + 3 : r.y + r.h / 2;
  return { x: Math.round(x), y: Math.round(y) };
};
/** 隣の場所へ移るときの暗転。片道ms */
const DOOR_MS = 240;

/** 会話の巡回位置。戦闘をはさんでも続きから話してもらう */
const talkCount = new Map<string, number>();
const nextTalk = (key: string, n: number): number => {
  const i = talkCount.get(key) ?? 0;
  talkCount.set(key, i + 1);
  return i % n;
};

/** 場所ごとの仕掛け */
const gimmicksFor = (area: AreaDef, ctx: FieldCtx): Gimmick[] => {
  if (area.id === 'plaza') return MAZES.map((m, i) => new MazeGimmick(ctx, m, `maze${i + 1}`));
  if (area.id === 'tower') return GEAR_WALLS.map((w, i) => new GearGimmick(ctx, w, i));
  if (area.id === 'alley') return [new WireGimmick(ctx)];
  if (area.id === 'foundry') return [new HearthGimmick(ctx)];
  return [];
};
/** 作る側の近道で相手の前へ飛んだときは、そこまでの仕掛けを済ませた扱いにする */
const passFields = (to: TownData['warpTo']): void => {
  if (to === 'clock') state.data.field.tower = 3;
  if (to === 'furnace') state.data.field.foundry = 2;
};

/** 歩ける場所ぜんぶ（地下・街・廊下）を受け持つ。場所を移るたびに作り直す */
export class TownScene extends Phaser.Scene {
  private area!: AreaDef;
  private world!: TownWorld;
  private hero!: Hero;
  private dialog!: DialogBox;
  private hud!: TownHud;
  private pauseMenu!: PauseMenu;
  private bubble!: Phaser.GameObjects.Image;
  private busy = false;
  private near: Target | null = null;
  private confettiAcc = 0;
  private gimmicks: Gimmick[] = [];
  /** 全員直ったあとで、3体が機関車のそばに集まっている */
  private gathered = false;

  constructor() { super(SCENES.town); }

  create(data: TownData): void {
    this.busy = false;
    this.near = null;
    passFields(data.warpTo);
    const at = resolveSpawn(data, state.data);
    this.area = AREAS[at.area];
    this.gathered = state.bossReady && data.result?.type !== 'npcCleared' && !(data.warpTo && data.warpTo in NPCS);
    this.world = new TownWorld(this, this.area, this.gathered);
    this.cameras.main.setBounds(0, 0, this.world.w, this.world.h).setBackgroundColor('#0b0a0d');
    this.hero = new Hero(this, this.world, at.x, at.y);
    this.hero.stop(at.dir);
    this.dialog = new DialogBox(this);
    this.hud = new TownHud(this);
    this.pauseMenu = new PauseMenu(this, () => { this.busy = true; this.persist(); audio.stopBgm(300); goto(this, SCENES.title); });
    this.bubble = this.add.image(0, 0, 'town_bubble', 0).setOrigin(0.5, 1).setDepth(DEPTH.over).setVisible(false);
    follow(this.stage);
    this.gimmicks = gimmicksFor(this.area, {
      scene: this, world: this.world, hero: this.hero,
      note: (t) => this.hud.note(t),
      ask: (prompt, options) => { this.placeDialog(); return this.dialog.choose(narr(prompt), options); },
      save: () => this.persist(),
    });
    const off = bus.on('stateChanged', () => { this.world.refresh(); this.hud.refresh(); this.gimmicks.forEach((g) => g.refresh()); });
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, off);

    setProbe('Town', () => ({
      area: this.area.id,
      player: { x: Math.round(this.hero.x), y: Math.round(this.hero.y) },
      busy: this.busy || this.dialog.busy || this.pauseMenu.open,
      dir: this.hero.dir,
      holding: this.holding,
      field: this.gimmicks.map((g) => g.probe()),
      near: this.near ? keyOf(this.near) : null,
      repaired: [...state.data.repairedNpcs],
      gateOpen: this.world.gateOpen,
      bossReady: state.bossReady,
      choosing: this.dialog.choosing,
      headLight: Math.round(this.world.headLight * 100) / 100,
      targets: Object.fromEntries([...this.world.crew, ...(this.world.boss ? ['boss' as const] : [])].map((id) => [id, this.spotOf(id)])),
      exits: Object.fromEntries(this.area.exits.map((e) => [e.id, { ...exitEdge(e), dir: e.dir }])),
    }));

    audio.playBgm('town');
    const moved = !!data.area;
    fadeIn(this, moved ? DOOR_MS : undefined);
    if (moved) this.persist();
    const r = data.result;
    if (data.intro && !data.warpTo) void this.run(async () => { await this.playIntro(); });
    else if (r?.type === 'npcCleared') void this.run(() => this.onCleared(r.npcId, r.retriesUsed));
    else if (r?.type === 'npcFailed') void this.run(() => this.onFailed(r.npcId));
    else if (moved && this.area.id === 'gate' && state.see('town')) void this.run(async () => { this.persist(); await this.say(OUTSIDE_LINES); });
    else if (moved && this.area.id === 'hall' && state.see('hall')) void this.run(async () => { this.persist(); await this.say(HALL_LINES); });
    else if (!state.repairedCount && !data.result) this.hud.showGuide();
  }

  update(_t: number, dt: number): void {
    this.pauseMenu.update();
    const free = !this.busy && !this.dialog.busy && !this.pauseMenu.open && !isTransitioning(this);
    // 仕掛けは、会話のあいだも動きつづける。止まるのはポーズだけ
    for (const g of this.gimmicks) g.update(this.pauseMenu.open ? 0 : dt, free);
    if (free) {
      if (this.holding) this.near = null;
      else {
        this.hero.update(dt);
        this.near = this.findTarget();
        const exit = this.area.exits.find((e) => this.inside(toPx(e.at)));
        if (exit) return this.leave(exit);
      }
      if (input.anyPressed('a', 'y') && this.near) { this.hud.hideGuide(); void this.run(() => this.interact(this.near!)); }
      else if (input.pressed('start')) { this.hero.stop(); this.pauseMenu.show(); input.flush(); }
    }
    if (!this.holding && this.gimmicks.every((g) => g.safe)) this.hero.safe = { x: this.hero.x, y: this.hero.y };
    this.hero.sync();
    const fix = this.gimmicks.map((g) => g.frame?.()).find((f) => f);
    const { x, y } = this.hero.sprite;
    this.cameras.main.setFollowOffset(fix?.x === undefined ? 0 : x - fix.x, fix?.y === undefined ? 40 : y - fix.y);
    const show = free && !!this.near;
    this.bubble.setVisible(show);
    if (show) this.bubble.setPosition(...this.bubblePos(this.near!)).setFrame(Math.floor(this.time.now / 260) % 2);
    this.world.update(dt, this.hero.sprite.x, this.hero.sprite.y);
    if (state.data.bossCleared) this.celebrate(dt);
  }

  /** 目印は、機械なら相手の頭上、調べものなら自分の頭上 */
  private bubblePos(t: Target): [number, number] {
    if (t.kind === 'npc') { const p = this.world.spots[t.id]!; return [p.x * TILE, p.y * TILE - 82]; }
    if (t.kind === 'field') return [Math.round(t.x), Math.round(t.y)];
    if (t.kind === 'boss') return [NPC_POS.boss.x * TILE, NPC_POS.boss.y * TILE - 142];
    return [Math.round(this.hero.x), Math.round(this.hero.y) - 50];
  }

  private get holding(): boolean { return this.gimmicks.some((g) => g.holding); }
  /** 話しかけるときの立ち位置 */
  private spotOf(id: NpcId | 'boss'): { x: number; y: number } {
    const p = id === 'boss' ? null : this.world.spots[id];
    return p ? { x: Math.round(p.x * TILE), y: Math.round(p.y * TILE) + 24 } : talkSpot(id);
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

  private inside(r: Rect): boolean { return this.hero.x >= r.x && this.hero.x <= r.x + r.w && this.hero.y >= r.y && this.hero.y <= r.y + r.h; }

  /** 通路の端を踏んだ。暗転して隣の場所へ。押しっぱなしなら、そのまま歩き続けられる */
  private leave(e: ExitDef): void {
    // 灯り番に気づかず通りすぎそうなときだけ、いびきで知らせる
    if (this.area.id === 'bend' && e.to === 'shaft' && !state.isRepaired('lantern') && !state.hasSeen('lantern') && state.see('snore')) {
      this.hero.place(this.hero.x, this.hero.y + 20, 'down');
      void this.run(() => this.say(SNORE_LINES));
      return;
    }
    const center = AREAS[e.to].entries[e.entry];
    const mid = e.dir === 'left' || e.dir === 'right' ? (e.at.y + e.at.h / 2) * TILE + 10 : (e.at.x + e.at.w / 2) * TILE;
    const off = (e.dir === 'left' || e.dir === 'right' ? this.hero.y : this.hero.x) - mid;
    this.hero.stop(center.dir);
    this.hud.setVisible(false);
    goto(this, SCENES.town, { area: e.to, entry: e.entry, lateral: Math.round(off) } satisfies TownData, { ms: DOOR_MS });
  }

  private persist(): void {
    state.data.area = this.area.id;
    const at = this.gimmicks.every((g) => g.safe) ? this.hero : this.hero.safe;
    state.data.playerPos = { x: Math.round(at.x), y: Math.round(at.y) };
    state.save();
  }

  // ---------------------------------------------------------------- 話しかける・調べる

  private findTarget(): Target | null {
    const { x, y, dir } = this.hero;
    const f = { up: [0, -26], down: [0, 14], left: [-20, -5], right: [20, -5] }[dir];
    const probe: Rect = { x: x + f[0] - 12, y: y + f[1] - 12, w: 24, h: 24 };
    const hit = (r: Rect) => probe.x < r.x + r.w && probe.x + probe.w > r.x && probe.y < r.y + r.h && probe.y + probe.h > r.y;
    for (const g of this.gimmicks) { const t = g.target(); if (t) return { kind: 'field', ...t }; }
    const npcs: [Target, Rect][] = this.world.crew.map((id) => { const p = this.world.spots[id]!; return [{ kind: 'npc', id }, { x: p.x * TILE - 24, y: p.y * TILE - 18, w: 48, h: 20 }]; });
    if (this.world.boss) npcs.push([{ kind: 'boss' }, { x: NPC_POS.boss.x * TILE - 60, y: NPC_POS.boss.y * TILE - 50, w: 120, h: 50 }]);
    const faced = npcs.find(([, r]) => hit(r));
    if (faced) return faced[0];
    // ぴったり向いていなくても、すぐそばにいる機械には話しかけられる
    const close = npcs.find(([, r]) => x > r.x - 18 && x < r.x + r.w + 18 && y > r.y - 6 && y < r.y + r.h + 24);
    const ex = this.area.examines.find((e) => hit(toPx(e.at)));
    if (ex) return { kind: 'examine', id: ex.id };
    if (close) return close[0];
    return this.area.steams?.some((s) => !state.done(s.until) && hit(toPx(s.at))) ? { kind: 'steam', id: 'steam' } : null;
  }

  private async interact(t: Target): Promise<void> {
    if (t.kind === 'npc') return this.talkNpc(t.id);
    if (t.kind === 'boss') return this.talkBoss();
    if (t.kind === 'field') return t.use();
    if (t.kind === 'steam') { audio.sfx('cursor'); return this.say(STEAM_LINES); }
    if (t.id === 'loco') return this.boardLoco();
    const e = this.area.examines.find((d) => d.id === t.id)!;
    const { later } = e;
    const set = later && (later.by ? state.isRepaired(later.by) : state.repairedCount >= (later.repaired ?? 0)) ? later.lines : e.lines;
    audio.sfx('cursor');
    await this.say(set[nextTalk(`${e.id}:${set === e.lines ? 0 : 1}`, set.length)]);
  }

  /** 機関車。直した相手のぶんだけ用意がととのい、全員そろうと大ボイラーまで乗っていける */
  private async boardLoco(): Promise<void> {
    audio.sfx('cursor');
    const e = this.area.examines.find((d) => d.id === 'loco')!;
    if (!state.bossReady) {
      await this.say(e.lines[nextTalk('loco', e.lines.length)]);
      return this.say(narr(`＊ ${LOCO_CHECK.map((c) => (state.isRepaired(c.id) ? c.done : c.yet)).join('\n　 ')}`));
    }
    this.placeDialog();
    if ((await this.dialog.choose(LOCO_READY, ['乗る', 'まだ やめておく'])) !== 0) return;
    this.persist();
    await departLoco(this.stage);
    goto(this, SCENES.town, { area: 'hall', entry: 'bottom' } satisfies TownData, { ms: 300 });
    await new Promise(() => {});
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
      const spr = this.world.npcs[id]!;
      this.tweens.add({ targets: spr, y: spr.y - 6, duration: 90, yoyo: true });
      if (state.data.bossCleared) return this.say(CELEBRATE[id]);
      const guest = this.gathered && GUEST_LINES[id];
      if (guest) return this.say(guest);
      const { after } = npc.dialogue;
      return this.say(after[nextTalk(id, after.length)]);
    }
    if (id === 'furnace' && !state.done('ice2')) return this.say(FROZEN_LINES);
    if (npc.dialogue.wake) await this.wakeUp(id);
    else await this.say(npc.dialogue.broken);
    const missing = state.missingCores(npc);
    if (missing.length) {
      audio.sfx('error');
      const names = missing.map((c) => `${CORES[c].name}「${CORES[c].nick}」`).join('と');
      return this.say([narr(`＊ ${NEED_CORE_TEXT}`), narr(`＊ 足りないのは ${names}。\n　 ほかの機械を 直せば 手に入るかもしれない。`)]);
    }
    if ((await this.dialog.choose(narr(`＊ ${npc.name}を 修理する？`), ['修理する', 'やめておく'])) !== 0) return this.nodOff(id, npc.dialogue.decline ?? []);
    await this.say(npc.dialogue.start);
    this.persist();
    audio.stopBgm(250);
    await encounter(this.stage);
    goto(this, SCENES.puzzle, { npcId: id }, { ms: 120 });
    await new Promise(() => {});
  }

  /** 居眠りしている相手を起こす。はじめてのときは、身の上話から */
  private async wakeUp(id: NpcId): Promise<void> {
    const { broken, wake = [], again = [] } = NPCS[id].dialogue;
    const first = state.see('lantern');
    await this.say(first ? broken : again.slice(0, 1));
    await rouse(this.stage, id);
    await this.say(first ? wake : again.slice(1));
  }
  /** 話の途中で、また眠ってしまう。寝息のセリフ（顔0）から先は眠った姿で */
  private async nodOff(id: NpcId, lines: readonly DialogLine[]): Promise<void> {
    if (!lines.length) return;
    const at = lines.findIndex((l) => l.face === 0);
    await this.say(lines.slice(0, at));
    this.world.doze(id, true);
    await this.say(lines.slice(at));
  }
  private async onFailed(id: NpcId): Promise<void> {
    const { failed, wake } = NPCS[id].dialogue;
    if (!wake) return this.dialog.say(failed);
    this.world.doze(id, false);
    await this.nodOff(id, failed);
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
    const spot = this.spotOf(id);
    this.hero.place(spot.x, spot.y, 'up');
    if (npc.dialogue.wake) this.world.doze(id, false);
    follow(this.stage);
    const wasReady = state.bossReady;
    // 途中で閉じられても失わないよう、先に記録してから見せる
    const gained = state.completeNpc(npc);
    state.data.retries += retriesUsed;
    this.persist();
    const midBattle = new Set<CoreId>(npc.questions.map((q) => q.unlockAfter).filter((c): c is CoreId => !!c));

    await repairScene(this.stage, id);
    this.gimmicks.forEach((g) => g.refresh());
    await this.say(npc.dialogue.repaired);
    for (const c of gained) {
      if (midBattle.has(c)) {
        audio.sfx('confirm');
        await this.say(narr(`＊ ${CORES[c].name}「${CORES[c].nick}」が\n　 工具箱に しっかり おさまった。`));
      } else await coreGet(this.stage, c);
    }
    if (id === 'boiler') { await openGate(this.stage); follow(this.stage); }
    if (id === 'valve') { await dropBridge(this.stage); follow(this.stage); }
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
      const s = this.world.npcs[NPC_IDS[Phaser.Math.Between(0, NPC_IDS.length - 1)]];
      if (s && !this.tweens.isTweening(s)) this.tweens.add({ targets: s, y: s.y - 10, duration: 140, yoyo: true, ease: 'Quad.easeOut' });
    }
  }
}
