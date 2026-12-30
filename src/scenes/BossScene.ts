import Phaser from 'phaser';
import { CELL, GAME_H, GAME_W, SCENES, type BossData } from '../config';
import { audio } from '../audio/index';
import { BossSession, calcDamage, type ReleaseResult } from '../core/bossSession';
import { boardToRows } from '../core/board';
import { MAX_LEVEL } from '../core/defenseSim';
import type { FallerEvent } from '../core/faller';
import { state } from '../core/gameState';
import { BALANCE } from '../data/balance';
import { BOSSES } from '../data/bosses';
import type { BossDef, SolutionStep } from '../types';
import { bus, debug, setProbe } from '../systems/debug';
import { input } from '../systems/input';
import { fadeIn, goto, isTransitioning, tween, wait } from '../systems/transition';
import { DialogBox } from '../ui/dialogBox';
import { FIELD_H, FIELD_W, FieldView } from '../ui/fieldView';
import { SelectMenu } from '../ui/menu';
import { SLOT_BAR_W, SlotBar } from '../ui/slotBar';
import { text } from '../ui/text';
import { BossActor } from './boss/bossActor';
import { ShieldDefense, type DefenseMode } from './boss/defenseView';
import { Fx } from './boss/fx';
import { BossHud } from './boss/hud';

type BossState = 'intro' | 'attack' | 'defense' | 'transition' | 'won' | 'lost';

const FIELD_X = 140;
const FIELD_Y = 64;
const CX = FIELD_X + FIELD_W / 2;
/** 会話のときの立ち位置と、戦っているときの立ち位置 */
const BOSS_CENTER = GAME_W / 2;
const BOSS_BATTLE = 496;
const SLOT_X = Math.round(CX - SLOT_BAR_W / 2);

export class BossScene extends Phaser.Scene {
  private boss!: BossDef;
  private session!: BossSession;
  private stateName: BossState = 'intro';
  private field!: FieldView;
  private slots!: SlotBar;
  private hud!: BossHud;
  private actor!: BossActor;
  private fx!: Fx;
  private dialog!: DialogBox;
  private defense: DefenseMode | null = null;
  private menu: { ui: SelectMenu; pick: (i: number) => void } | null = null;
  private cue!: Phaser.GameObjects.Container;
  private cuePlate!: Phaser.GameObjects.Text;
  private perfectShown = false;
  private softLocked = false;
  private halfShown = false;
  private barkIndex = 0;
  private lastSec = 99;
  private auto: { steps: SolutionStep[]; acc: number } | null = null;
  /** 飛んでいるモジュールの着弾待ち */
  private inFlight = 0;

  constructor() { super(SCENES.boss); }

  create(data: Partial<BossData>): void {
    this.boss = BOSSES[data.bossId ?? 'giant'] ?? BOSSES.giant;
    this.stateName = 'intro';
    this.defense = null;
    this.menu = null;
    this.auto = null;
    this.perfectShown = this.softLocked = this.halfShown = false;
    this.barkIndex = 0;
    this.lastSec = 99;
    this.inFlight = 0;

    // デバッグパネルでの変更を即反映するため、値はその都度 BALANCE から読む
    const timing = {
      get gravityMs() { return debug.noGravity ? 1e9 : BALANCE.boss.gravityMs; },
      get softDropMs() { return BALANCE.boss.softDropMs; },
      get lockDelayMs() { return debug.noGravity ? 1e9 : BALANCE.boss.lockDelayMs; },
    };
    const rules = {
      get damagePerCell() { return BALANCE.boss.damagePerCell; },
      get perfectMultiplier() { return BALANCE.boss.perfectMultiplier; },
      get coolBonusMaxMs() { return BALANCE.defense.coolBonusMaxMs; },
    };
    this.session = new BossSession(this.boss, timing, rules);
    this.session.faller.paused = true;

    this.add.image(0, 0, 'bg_boss').setOrigin(0, 0);
    this.fx = new Fx(this);
    const talk = !data.skipIntro && data.startPhase === undefined;
    this.actor = new BossActor(this, this.fx, this.boss.name, this.boss.hp, talk ? BOSS_CENTER : BOSS_BATTLE);
    this.field = new FieldView(this, FIELD_X, FIELD_Y, { hologram: true });
    this.field.root.setDepth(20);
    this.slots = new SlotBar(this, SLOT_X, 2);
    this.slots.root.setDepth(25);
    this.slots.setDeck(this.session.faller.deck);
    this.hud = new BossHud(this, this.boss.playerHp);
    this.buildCue();
    this.dialog = new DialogBox(this);
    this.bindDebug();
    setProbe('Boss', () => this.probe());
    fadeIn(this);

    if (talk) this.setPlayUi(0, 0);
    if (data.startPhase === 'defense') void this.toDefense();
    else if (data.skipIntro) void this.toAttack(true);
    else void this.runIntro();
  }

  // ------------------------------------------------------------ 進行

  private async runIntro(): Promise<void> {
    audio.stopBgm(300);
    audio.sfx('rumble');
    this.cameras.main.shake(500, 0.006);
    await wait(this, 600);
    await this.dialog.say(this.boss.dialogue.intro);
    await this.toAttack(true);
  }

  private async toAttack(first = false): Promise<void> {
    this.stateName = 'transition';
    if (!first) this.session.endDefense();
    const s = this.session;
    s.faller.paused = true;
    this.hud.mode = 'attack';
    this.hud.idle = true;
    this.lastSec = 99;
    this.slots.setDeck(s.faller.deck);
    this.tweens.add({ targets: this.slots.root, y: 2, duration: 220, ease: 'Quad.easeOut' });
    audio.setTempo(1);
    audio.playBgm('boss_attack', { fadeMs: 200 });
    this.syncHud();
    if (first) { this.setPlayUi(1, 260); this.actor.moveTo(BOSS_BATTLE, 300); } else this.nextBark();
    await this.banner('こうげき！', first ? '設計図のとおりに 積みあげろ！' : s.turnMs > this.boss.attackMs ? `冷却ボーナス +${((s.turnMs - this.boss.attackMs) / 1000).toFixed(1)}秒！` : `ターン ${s.turn}`, 0xc9262b);
    this.stateName = 'attack';
    this.hud.idle = false;
    s.faller.paused = false;
    this.newBlueprint();
  }

  private async onTimeUp(): Promise<void> {
    this.stateName = 'transition';
    this.auto = null;
    this.hud.idle = true;
    audio.setTempo(1);
    audio.sfx('timeup');
    this.hideCue();
    this.strip('タイムアップ！', '#ffe08a');
    await wait(this, 420);
    this.release(true, true);
    this.session.faller.active = null;
    await this.impacts();
    if (this.session.phase === 'won') return this.win();
    await wait(this, 420);
    await this.toDefense();
  }

  private async toDefense(): Promise<void> {
    this.stateName = 'transition';
    const s = this.session;
    s.beginDefense();
    s.faller.paused = true;
    this.field.setHologram(null);
    this.hideCue();
    if (!this.halfShown && s.bossHp <= this.boss.hp / 2) {
      this.halfShown = true;
      this.actor.enraged = true;
      audio.sfx('rumble');
      this.cameras.main.shake(420, 0.01);
      this.fx.steam(this.actor.core.x, this.actor.core.y, { n: 12, spread: 80, rise: 60 });
      await this.dialog.say(this.boss.dialogue.halfHp);
    }
    audio.playBgm('boss_defense', { fadeMs: 200 });
    const d = this.makeDefense();
    this.defense = d;
    this.hud.mode = 'defense';
    this.hud.idle = true;
    this.hud.timeMs = d.timeLeftMs;
    this.hud.turnMs = this.boss.defenseMs;
    this.hud.bonusMs = 0;
    this.tweens.add({ targets: this.slots.root, y: -60, duration: 220, ease: 'Quad.easeIn' });
    this.nextBark();
    await Promise.all([this.banner('まもり！', '蒸気を シールドで うけとめろ！', 0x3f8ba6), d.enter()]);
    this.stateName = 'defense';
  }

  /** 盤面・ツモ枠・計器盤をまとめて出し入れする */
  private setPlayUi(alpha: number, ms: number): void {
    const targets = [this.field.root, this.slots.root, ...this.hud.objects, ...this.actor.gauge];
    if (ms) this.tweens.add({ targets, alpha, duration: ms }); else targets.forEach((t) => t.setAlpha(alpha));
  }

  /** 守備モードの方式を差し替える場所 */
  private makeDefense(): DefenseMode {
    const half = this.halfShown;
    const turn = this.session.turn;
    const level = Math.min(MAX_LEVEL, turn - 1 + (half ? (turn === 1 ? 1 : 2) : 0));
    return new ShieldDefense(this, this.fx, FIELD_X, FIELD_Y, {
      seed: Math.floor(Math.random() * 0xffffffff), level, durationMs: this.boss.defenseMs, tuning: BALANCE.defense,
    });
  }

  private async endDefense(): Promise<void> {
    this.stateName = 'transition';
    const d = this.defense!;
    await d.leave();
    d.destroy();
    this.defense = null;
    await this.toAttack();
  }

  private async win(): Promise<void> {
    if (this.stateName === 'won') return;
    this.stateName = 'won';
    this.auto = null;
    this.session.faller.paused = true;
    this.hideCue();
    this.field.setHologram(null);
    this.defense?.destroy();
    this.defense = null;
    this.hud.idle = true;
    audio.setTempo(1);
    audio.stopBgm(200);
    this.fx.flash(0xffffff, 0.8, 500);
    audio.sfx('bossDown');
    this.actor.hurt(0, false);
    this.setPlayUi(0, 700);
    // 溜まっていた蒸気が、強く→弱く抜けていく
    for (let i = 0; i < 14; i++) {
      const k = 1 - i / 14;
      const { x, y } = this.actor.core;
      this.cameras.main.shake(140, 0.012 * k);
      this.fx.steam(x + Phaser.Math.Between(-90, 90), y + Phaser.Math.Between(-90, 60), { n: 2 + Math.round(5 * k), spread: 30, rise: 70, scale: 1 + k });
      if (i % 3 === 0) audio.sfx('steam', { volume: 0.4 + k * 0.6, pitch: 0.7 + 0.03 * i });
      if (i === 5) this.actor.moveTo(BOSS_CENTER, 700);
      if (i === 9) {
        this.actor.setCalm();
        this.fx.glow(x, y, 0xb9f0f5, { from: 0.6, to: 4, ms: 1200 });
        audio.sfx('repair');
      }
      await wait(this, 150 + i * 14);
    }
    await wait(this, 700);
    await this.dialog.say(this.boss.dialogue.defeated);
    state.data.bossCleared = true;
    state.save();
    goto(this, SCENES.ending, {}, { ms: 900, color: 0xffffff });
  }

  private async lose(): Promise<void> {
    if (this.stateName === 'lost') return;
    this.stateName = 'lost';
    audio.setTempo(1);
    audio.playBgm('gameover', { fadeMs: 200 });
    audio.sfx('fail');
    this.cameras.main.shake(400, 0.014);
    const veil = this.add.rectangle(0, 0, GAME_W, GAME_H, 0xf8efd8, 0).setOrigin(0, 0).setDepth(80);
    this.fx.steam(CX, FIELD_Y + FIELD_H - 30, { n: 14, spread: 70, rise: 90, scale: 2 });
    await tween(this, { targets: veil, fillAlpha: 0.9, duration: 900 });
    this.defense?.destroy();
    this.defense = null;
    await tween(this, { targets: veil, fillAlpha: 1, duration: 200 });
    await this.dialog.say(this.boss.dialogue.lose);
    const dark = this.add.rectangle(0, 0, GAME_W, GAME_H, 0x0b0a0d, 1).setOrigin(0, 0).setDepth(81).setAlpha(0);
    await tween(this, { targets: dark, alpha: 1, duration: 300 });
    const again = (await this.openMenu('それでも……', ['もう一度いどむ', '街へ戻る'], 0)) === 0;
    if (again) goto(this, SCENES.boss, { bossId: this.boss.id, skipIntro: true });
    else goto(this, SCENES.town, { result: { type: 'bossLeft' } });
  }

  // ------------------------------------------------------------ 毎フレーム

  update(_t: number, rawDt: number): void {
    const dt = Math.min(rawDt, 100);
    if (this.menu) {
      const i = this.menu.ui.update();
      if (i !== null) {
        const m = this.menu;
        this.menu = null;
        m.ui.destroy();
        m.pick(i);
      }
      return;
    }
    if (isTransitioning(this)) return;
    if (input.pressed('start') && (this.stateName === 'attack' || this.stateName === 'defense')) { void this.pause(); return; }

    if (this.stateName === 'attack') this.updateAttack(dt);
    else if (this.stateName === 'defense') this.updateDefense(dt);
    this.actor.update(dt);
    this.syncHud();
    this.hud.update(dt);
    this.field.sync(this.session.faller, dt);
    this.slots.update(this.session.faller.slot);
    if (this.cue.visible) this.cuePlate.setColor(Math.floor(this.time.now / 160) % 2 ? '#17131a' : '#c9262b');
  }

  private updateAttack(dt: number): void {
    const f = this.session.faller;
    if (this.auto) this.stepAuto(dt);
    else {
      // 1コマの中は必ず 切替→回転→移動→落下→放出 の順
      const slot = (['slot1', 'slot2', 'slot3'] as const).findIndex((a) => input.pressed(a));
      let switched = slot >= 0 && f.selectSlot(slot);
      if (input.pressed('l')) switched = f.cycleSlot(-1) || switched;
      if (input.pressed('r')) switched = f.cycleSlot(1) || switched;
      if (switched) audio.sfx('switch');
      if (input.pressed('a') && f.rotate(1)) audio.sfx('rotate');
      if (input.pressed('b') && f.rotate(-1)) audio.sfx('rotate', { pitch: 0.9 });
      if (input.repeated('left') && f.moveX(-1)) audio.sfx('move');
      if (input.repeated('right') && f.moveX(1)) audio.sfx('move');
      // 固定した勢いで次のツモまで落とさないよう、下は押し直しを求める
      if (!input.isDown('down')) this.softLocked = false;
      f.softDropping = input.isDown('down') && !this.softLocked;
      // 完成したら次のツモは宙で待つ。「いま撃て」の間を作る
      if (input.pressed('up')) this.handle(f.hardDrop());
      else if (!this.perfectShown || f.softDropping) this.handle(f.update(dt));
      if (this.stateName === 'attack' && input.pressed('y')) this.release(false);
    }
    if (this.stateName !== 'attack') return;
    if (this.session.phase === 'won') { void this.finishByRelease(); return; }

    if (debug.freezeTimer) return;
    const timeup = this.session.tickAttack(dt);
    const sec = Math.ceil(this.session.timeLeftMs / 1000);
    if (sec < this.lastSec && sec <= 5 && sec > 0) {
      audio.sfx('tick', { pitch: 1 + (5 - sec) * 0.08 });
      audio.setTempo(1.25);
    }
    this.lastSec = sec;
    if (timeup) void this.onTimeUp();
  }

  private async finishByRelease(): Promise<void> {
    this.stateName = 'transition';
    this.hud.idle = true;
    await this.impacts();
    await this.win();
  }

  private handle(events: FallerEvent[]): void {
    const f = this.session.faller;
    for (const e of events) {
      if (e.type !== 'locked') continue;
      this.softLocked = true;
      const fit = this.sparkleMatches(e.piece.x, e.piece.y);
      audio.sfx(e.hard ? 'harddrop' : 'land', { pitch: 0.9 + fit * 0.06 });
      if (e.hard && e.rowsDropped > 1) this.fx.steam(FIELD_X + (e.piece.x + 1) * CELL, FIELD_Y + (e.piece.y + 2) * CELL, { n: 2, spread: 26, rise: 8, scale: 0.5, alpha: 0.6 });
      this.afterBoardChange();
      if (!f.spawn()) {
        // 詰まったら炉が勝手に吐き出す
        this.strip('あふれた！', '#ff9350');
        this.release(true);
      }
    }
  }

  /** 置いた4マスのうち、設計図と合ったマスだけを光らせる。合った数を返す */
  private sparkleMatches(px: number, py: number): number {
    const { board } = this.session.faller;
    let n = 0;
    for (let y = py; y < py + 2; y++) for (let x = px; x < px + 2; x++) {
      if (this.session.target[y][x] === '.' || board[y][x] !== this.session.target[y][x]) continue;
      n++;
      const g = this.add.rectangle(FIELD_X + (x + 0.5) * CELL, FIELD_Y + (y + 0.5) * CELL, CELL - 4, CELL - 4, 0xffffff, 0.75).setDepth(23);
      this.tweens.add({ targets: g, alpha: 0, scale: 1.25, duration: 220, onComplete: () => g.destroy() });
    }
    return n;
  }

  private afterBoardChange(): void {
    this.field.highlightHologram(this.session.faller.board, this.session.target);
    const m = this.session.match;
    if (m.perfect && !this.perfectShown) {
      this.perfectShown = true;
      this.showCue();
    }
  }

  private updateDefense(dt: number): void {
    const d = this.defense!;
    for (const o of d.update(dt)) {
      if (o.type === 'fire') this.actor.attackPose();
      else if (o.type === 'bonus') this.session.addBonusTime(o.ms);
      else if (o.amount > 0) {
        const n = debug.invincible ? 0 : o.amount;
        this.session.damagePlayer(n);
        this.hud.hurt();
        this.fx.pop(o.x, o.y - 14, n ? `-${n}` : '無敵', { color: '#ff9350' });
        this.fx.flash(0xc9262b, 0.22, 160);
        this.cameras.main.shake(140, 0.008);
      }
    }
    if (this.session.phase === 'lost') void this.lose();
    else if (d.done) void this.endDefense();
  }

  // ------------------------------------------------------------ 放出

  /** last=時間切れの強制放出。次の設計図はまだ映さない */
  private release(forced: boolean, last = false): void {
    const f = this.session.faller;
    this.field.sync(f, 0);
    if (!forced && f.pieces.length === 0) {
      audio.sfx('error');
      this.fx.pop(CX, FIELD_Y + FIELD_H - 40, 'からっぽだ', { color: '#b4b5b8', ms: 500 });
      return;
    }
    const imgs = f.pieces.length ? this.field.detachPieces() : [];
    const res = this.session.release(forced)!;
    this.auto = null;
    this.hideCue();
    if (imgs.length) this.launch(imgs, res);
    if (!last && this.session.phase === 'attack') this.newBlueprint();
    else this.field.setHologram(null);
  }

  private newBlueprint(): void {
    this.perfectShown = false;
    this.field.setHologram(this.session.target);
    this.slots.setDeck(this.session.faller.deck);
    const line = this.add.rectangle(FIELD_X, FIELD_Y + FIELD_H, FIELD_W, 4, 0xb9f0f5, 0.8).setOrigin(0, 0.5).setDepth(22);
    this.tweens.add({ targets: line, y: FIELD_Y, alpha: 0, duration: 240, onComplete: () => line.destroy() });
  }

  /** 積んだモジュールがボスの炉心へ突き刺さる。操作は止めない */
  private launch(imgs: Phaser.GameObjects.Image[], res: ReleaseResult): void {
    const { core } = this.actor;
    const big = res.perfect;
    const hp = this.session.bossHp;
    audio.sfx(big ? 'releasePerfect' : 'release');
    this.inFlight++;
    const hold = big ? 230 : 40;
    if (big) {
      this.fx.flash(0xffe08a, 0.35, 220);
      this.fx.glow(CX, FIELD_Y + FIELD_H * 0.6, 0xffe08a, { from: 1, to: 3.4, ms: 420 });
    }
    imgs.forEach((img, i) => {
      img.setOrigin(0.5, 0.5).setPosition(img.x + CELL, img.y + CELL).setDepth(45);
      if (big) img.setTintFill(0xfff6d8);
      // いったん盤面の右へ浮き上がって（溜め）、炉心へ一直線
      this.tweens.add({ targets: img, x: img.x + 26, y: img.y - 16, scale: big ? 1.06 : 0.92, duration: hold, ease: 'Quad.easeOut' });
      if (big) this.time.delayedCall(70, () => img.clearTint());
      this.tweens.add({
        targets: img, x: core.x + Phaser.Math.Between(-18, 18), y: core.y + Phaser.Math.Between(-18, 18), scale: 0.45, angle: Phaser.Math.Between(-200, 200),
        delay: hold + i * (big ? 14 : 22), duration: big ? 190 : 230, ease: 'Quad.easeIn',
        onComplete: () => { this.fx.sparks(img.x, img.y, { n: 2, dist: 24 }); img.destroy(); },
      });
    });
    this.time.delayedCall(hold + imgs.length * (big ? 14 : 22) + (big ? 190 : 230), () => {
      this.inFlight--;
      this.actor.setHp(hp);
      this.actor.hurt(res.damage, big);
      if (big) this.fx.flash(0xffffff, 0.45, 160);
    });
  }

  private async impacts(): Promise<void> {
    while (this.inFlight > 0) await wait(this, 50);
    await wait(this, 260);
  }

  // ------------------------------------------------------------ 表示

  private buildCue(): void {
    const big = text(this, CX, FIELD_Y + 34, 'PERFECT!', { size: 32, color: '#ffe08a', origin: [0.5, 0.5], outline: '#7c1420' });
    const g = this.add.graphics();
    g.fillStyle(0x17131a, 1).fillRect(CX - 80, FIELD_Y + 54, 160, 28);
    g.fillStyle(0xd9a741, 1).fillRect(CX - 78, FIELD_Y + 56, 156, 24);
    this.cuePlate = text(this, CX, FIELD_Y + 68, '', { color: '#17131a', origin: [0.5, 0.5] });
    this.cue = this.add.container(0, 0, [big, g, this.cuePlate]).setDepth(42).setVisible(false);
  }
  private showCue(): void {
    this.cuePlate.setText(`${input.label('y')} で 放出！`);
    this.cue.setVisible(true).setAlpha(0).setY(16);
    this.tweens.killTweensOf(this.cue);
    this.tweens.add({ targets: this.cue, y: 0, alpha: 1, duration: 180, ease: 'Back.easeOut' });
    this.fx.glow(CX, FIELD_Y + FIELD_H * 0.6, 0xffe08a, { from: 1, to: 3, ms: 500 });
    this.fx.sparks(CX, FIELD_Y + FIELD_H * 0.6, { n: 14, dist: 110, tint: 0xffe08a });
    audio.sfx('clear');
  }
  private hideCue(): void {
    this.tweens.killTweensOf(this.cue);
    this.cue.setVisible(false);
  }

  /** 盤面の上に出す短い帯 */
  private strip(str: string, color: string): void {
    const y = FIELD_Y + FIELD_H / 2;
    const g = this.add.graphics();
    g.fillStyle(0x17131a, 0.9).fillRect(CX - 124, y - 24, 248, 48);
    g.fillStyle(0xc9262b, 1).fillRect(CX - 124, y - 24, 248, 4).fillRect(CX - 124, y + 20, 248, 4);
    const c = this.add.container(0, 0, [g, text(this, CX + 8, y, str, { size: 32, color, origin: [0.5, 0.5] })]).setDepth(48);
    this.tweens.add({ targets: c, alpha: 0, delay: 720, duration: 160, onComplete: () => c.destroy(true) });
  }

  private async banner(title: string, sub: string, color: number): Promise<void> {
    audio.sfx('turn');
    const y = 178;
    const g = this.add.graphics();
    g.fillStyle(0x17131a, 0.92).fillRect(0, y - 40, GAME_W, 80);
    g.fillStyle(color, 1).fillRect(0, y - 40, GAME_W, 4).fillRect(0, y + 36, GAME_W, 4);
    const t = text(this, GAME_W / 2, y - 12, title, { size: 32, origin: [0.5, 0.5] });
    const s = text(this, GAME_W / 2, y + 20, sub, { color: '#f7dc86', origin: [0.5, 0.5] });
    const c = this.add.container(-GAME_W, 0, [g, t, s]).setDepth(60);
    await tween(this, { targets: c, x: 0, duration: 170, ease: 'Quad.easeOut' });
    await wait(this, 640);
    await tween(this, { targets: c, x: GAME_W, duration: 150, ease: 'Quad.easeIn' });
    c.destroy(true);
  }

  private nextBark(): void {
    const { barks } = this.boss.dialogue;
    this.actor.say(barks[this.barkIndex++ % barks.length]);
  }

  private syncHud(): void {
    const s = this.session;
    const h = this.hud;
    h.hp = s.playerHp;
    if (h.mode === 'attack') {
      h.timeMs = s.timeLeftMs;
      h.turnMs = s.turnMs;
      h.match = s.match;
      h.power = calcDamage(h.match.matched, h.match.perfect, s.rules);
    } else if (this.defense) {
      h.timeMs = this.defense.timeLeftMs;
      h.bonusMs = s.bonusMs;
    }
  }

  private openMenu(title: string, labels: string[], cancelIndex: number): Promise<number> {
    return new Promise((pick) => { this.menu = { ui: new SelectMenu(this, title, labels, cancelIndex), pick }; });
  }
  private async pause(): Promise<void> {
    audio.sfx('pause');
    this.tweens.pauseAll();
    this.time.paused = true;
    const i = await this.openMenu('ポーズ', ['つづける', '街へ戻る'], 0);
    this.time.paused = false;
    this.tweens.resumeAll();
    input.flush();
    if (i === 1) {
      audio.setTempo(1);
      goto(this, SCENES.town, { result: { type: 'bossLeft' } });
    }
  }

  // ------------------------------------------------------------ デバッグ

  private bindDebug(): void {
    const off = [
      bus.on('solve', () => {
        if (this.stateName !== 'attack') return;
        const f = this.session.faller;
        this.auto = null;
        f.reset();
        for (const [core, rot, x] of this.session.blueprint.solution) {
          f.selectSlot(f.deck.indexOf(core));
          Object.assign(f.active!, { rot, x });
          f.hardDrop();
          f.spawn();
        }
        this.perfectShown = false;
        this.afterBoardChange();
      }),
      bus.on('autoplay', () => {
        if (this.stateName !== 'attack') return;
        this.session.faller.reset();
        this.perfectShown = false;
        this.hideCue();
        this.field.highlightHologram(this.session.faller.board, this.session.target);
        this.auto = { steps: [...this.session.blueprint.solution], acc: 0 };
      }),
      bus.on('winBoss', () => {
        if (this.stateName !== 'attack' && this.stateName !== 'defense') return;
        this.session.bossHp = 0;
        this.session.phase = 'won';
        this.session.faller.active = null;
        this.actor.setHp(0);
        void this.win();
      }),
      bus.on('skipTurn', () => {
        if (this.stateName === 'attack') { this.session.timeLeftMs = 0; void this.onTimeUp(); } else if (this.stateName === 'defense') void this.endDefense();
      }),
      bus.on('heal', () => { this.session.playerHp = this.boss.playerHp; }),
    ];
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      off.forEach((fn) => fn());
      this.time.paused = false;
      audio.setTempo(1);
    });
  }

  /** 模範解答を1手ずつ、人の操作と同じ手順で見せる */
  private stepAuto(dt: number): void {
    const a = this.auto!;
    const f = this.session.faller;
    a.acc += dt;
    if (a.acc < 70 || !f.active) return;
    a.acc = 0;
    const step = a.steps[0];
    if (!step) { this.auto = null; return; }
    const [core, rot, x] = step;
    const slot = f.deck.indexOf(core);
    if (f.slot !== slot) { f.selectSlot(slot); audio.sfx('switch'); }
    else if (f.active.rot !== rot) { f.rotate((rot - f.active.rot + 4) % 4 === 3 ? -1 : 1); audio.sfx('rotate'); }
    else if (f.active.x !== x) { f.moveX(x > f.active.x ? 1 : -1); audio.sfx('move'); }
    else { a.steps.shift(); this.handle(f.hardDrop()); }
  }

  private probe(): Record<string, unknown> {
    const s = this.session;
    const f = s.faller;
    const m = s.match;
    return {
      state: this.stateName, canAct: this.stateName === 'attack' && f.canAct && !this.menu,
      timeLeftMs: Math.round(this.stateName === 'defense' && this.defense ? this.defense.timeLeftMs : s.timeLeftMs),
      bossHp: s.bossHp, playerHp: s.playerHp, turn: s.turn, blueprint: s.blueprintIndex, deck: f.deck, slot: f.slot,
      rot: f.active?.rot ?? null, x: f.active?.x ?? null, y: f.active?.y ?? null,
      board: boardToRows(f.board), pieces: f.pieces.length, matched: m.matched, total: m.total, bonusMs: s.bonusMs, menu: !!this.menu,
      ...(this.defense?.probe() ?? { shieldX: null, bullets: [] }),
    };
  }
}
