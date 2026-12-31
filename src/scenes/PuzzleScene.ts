import Phaser from 'phaser';
import { CELL, GAME_H, GAME_W, SCENES, type PuzzleData } from '../config';
import { audio } from '../audio/index';
import { boardToRows } from '../core/board';
import type { Box } from '../core/cutOut';
import type { FallerEvent } from '../core/faller';
import { state } from '../core/gameState';
import { PracticeGoal, type Practice } from '../core/practice';
import { PuzzleSession } from '../core/puzzleSession';
import { BALANCE } from '../data/balance';
import { CORES } from '../data/cores';
import { AFTER_RETRY_NOTICE, LESSONS, REPLAY_OPTIONS, REPLAY_PROMPT, STUCK_LAST_NOTICE, STUCK_NOTICE, type LessonStep, type Spot } from '../data/lessons';
import { NPCS } from '../data/npcs';
import { ROWS, type CoreId, type DialogLine, type SolutionStep, type Topic } from '../types';
import { bus, debug, setProbe } from '../systems/debug';
import { input, type Action } from '../systems/input';
import { fadeIn, goto, isTransitioning, tween, wait } from '../systems/transition';
import { DialogBox } from '../ui/dialogBox';
import { FIELD_H, FIELD_W, FieldView, TargetMonitor } from '../ui/fieldView';
import { SelectMenu } from '../ui/menu';
import { drawPanel } from '../ui/panel';
import { SLOT_BAR_W, SlotBar } from '../ui/slotBar';
import { Spotlight } from '../ui/spotlight';
import { text } from '../ui/text';

/** lesson=教わっているあいだ。practice が決まっているときだけ、その操作を受けつける */
type Mode = 'intro' | 'lesson' | 'playing' | 'clearing' | 'unlock' | 'paused' | 'failed';

const FIELD_X = 236;
const FIELD_Y = 62;
const MONITOR_X = 448;
const LEFT_X = 8;
const LEFT_W = 204;
const SPOTS: Record<Exclude<Spot, 'piece'>, Box> = {
  field: { x: FIELD_X - 14, y: FIELD_Y - 14, w: FIELD_W + 28, h: FIELD_H + 28 },
  monitor: { x: MONITOR_X - 14, y: FIELD_Y - 14, w: FIELD_W + 28, h: FIELD_H + 28 },
  slots: { x: 156, y: 2, w: 328, h: 42 },
  keys: { x: LEFT_X, y: 234, w: LEFT_W, h: 120 },
  lamps: { x: LEFT_X + 118, y: 102, w: LEFT_W - 120, h: 58 },
};
/** 会話箱の位置。見せたい場所を隠さないほうへ寄せる */
const BOX_TOP = 26;
const BOX_MIDDLE = 122;
const BOX_BOTTOM = 234;

/** 通常NPC戦。じっくり思考パズル */
export class PuzzleScene extends Phaser.Scene {
  private session!: PuzzleSession;
  private field!: FieldView;
  private monitor!: TargetMonitor;
  private slots!: SlotBar;
  private dialog!: DialogBox;
  private menu: SelectMenu | null = null;
  private mode: Mode = 'intro';
  private modeBeforePause: Mode = 'playing';
  private face!: Phaser.GameObjects.Image;
  private glow!: Phaser.GameObjects.Image;
  private gauges!: Phaser.GameObjects.Graphics;
  private hintText!: Phaser.GameObjects.Text;
  private notice!: Phaser.GameObjects.Text;
  private noticeUntil = 0;
  private questionLabel!: Phaser.GameObjects.Text;
  private guide!: Phaser.GameObjects.Text[];
  private giveUpUntil = 0;
  private autoplaying = false;
  private spot!: Spotlight;
  private prompt!: Phaser.GameObjects.Container;
  private practice: { action: Practice; goal: PracticeGoal; done: () => void } | null = null;
  /** 左右移動の練習で、戻ってくる場所のしるし */
  private home!: Phaser.GameObjects.Graphics;
  /** 教わりなおす（いちど教わったことも、もういちど話してもらう） */
  private replay = false;
  /** 置き間違えたまま。やり直すまで、やり直しの案内が点滅する */
  private stuck = false;
  /** 教わっている相手のとき、一度でも使った操作。使うまで操作の一覧が点滅する */
  private used = new Set<string>();

  constructor() { super(SCENES.puzzle); }

  create(data: PuzzleData): void {
    const npc = NPCS[data.npcId] ?? NPCS.lantern;
    this.session = new PuzzleSession(npc, BALANCE.puzzle, Phaser.Math.Clamp(data.question ?? 0, 0, npc.questions.length - 1));
    this.mode = 'intro';
    this.menu = null;
    this.noticeUntil = 0;
    this.giveUpUntil = 0;
    this.autoplaying = false;
    this.used = new Set();
    this.practice = null;
    this.replay = false;
    this.stuck = false;

    this.add.image(0, 0, 'bg_puzzle').setOrigin(0, 0);
    this.field = new FieldView(this, FIELD_X, FIELD_Y);
    this.monitor = new TargetMonitor(this, MONITOR_X, FIELD_Y);
    this.slots = new SlotBar(this, FIELD_X + FIELD_W / 2 - SLOT_BAR_W / 2, 2);
    this.buildLeftPanel();
    this.questionLabel = text(this, MONITOR_X + FIELD_W / 2 + 18, 15, '', { color: '#9be07a', origin: [0.5, 0] });
    this.notice = text(this, FIELD_X + FIELD_W / 2, FIELD_Y + 96, '', { color: '#ffe08a', align: 'center', origin: [0.5, 0.5], outline: '#17131a' }).setDepth(50);
    this.home = this.add.graphics().setDepth(41);
    this.dialog = new DialogBox(this, { y: BOX_MIDDLE });
    this.spot = new Spotlight(this);
    this.prompt = this.add.container(0, 0).setDepth(8600).setVisible(false);

    const offs = [
      bus.on('solve', () => this.debugSolve()),
      bus.on('autoplay', () => void this.debugAutoplay()),
    ];
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => offs.forEach((f) => f()));

    setProbe('Puzzle', () => {
      const f = this.session.faller;
      return {
        npcId: npc.id, question: this.session.index, state: this.mode, canAct: this.mode === 'playing' && f.canAct,
        deck: f.deck, slot: f.slot, rot: f.active?.rot ?? null, x: f.active?.x ?? null, y: f.active?.y ?? null,
        board: boardToRows(f.board), pieces: f.pieces.length, retriesLeft: this.session.retriesLeft, dialog: this.dialog.busy, practice: this.practice?.action ?? null, stuck: this.stuck,
      };
    });

    audio.playBgm('puzzle');
    fadeIn(this);
    void this.beginQuestion();
  }

  // ---------------------------------------------------------------- 画面

  private buildLeftPanel(): void {
    const { npc } = this.session;
    const g = this.add.graphics();
    drawPanel(g, LEFT_X, 4, 144, 40, 'dark');
    text(this, LEFT_X + 72, 13, npc.name, { color: '#f7dc86', origin: [0.5, 0] });
    drawPanel(g, LEFT_X, 50, 112, 112, 'brass');
    this.glow = this.add.image(LEFT_X + 56, 106, 'fx_glow').setTint(0xff6a3a).setBlendMode(Phaser.BlendModes.ADD).setAlpha(0);
    this.face = this.add.image(LEFT_X + 8, 58, `face_${npc.id}`, npc.teacher ? 1 : 0).setOrigin(0, 0);

    drawPanel(g, LEFT_X + 116, 50, LEFT_W - 116, 112, 'dark');
    text(this, LEFT_X + 124, 58, '修理', { color: '#b4b5b8' });
    text(this, LEFT_X + 124, 106, 'やり直し', { color: '#b4b5b8' });
    this.gauges = this.add.graphics();
    this.drawGauges();

    drawPanel(g, LEFT_X, 168, LEFT_W, 60, 'dark');
    this.hintText = text(this, LEFT_X + 10, 176, '', { color: '#f8efd8', lineSpacing: 2 });

    drawPanel(g, LEFT_X, 234, LEFT_W, 120, 'dark');
    this.guide = Array.from({ length: 5 }, (_, i) => text(this, LEFT_X + 10, 239 + i * 22, ''));
  }

  private drawGauges(): void {
    const g = this.gauges.clear();
    const x = LEFT_X + 126;
    for (let i = 0; i < this.session.total; i++) {
      const done = i < this.session.index || this.session.status === 'cleared' || (i === this.session.index && this.session.status === 'questionCleared');
      const now = i === this.session.index;
      g.fillStyle(0x17131a, 1).fillRect(x + i * 24, 80, 20, 14);
      g.fillStyle(now ? 0xf7dc86 : 0x5a5a68, 1).fillRect(x + i * 24, 80, 20, 2).fillRect(x + i * 24, 92, 20, 2).fillRect(x + i * 24, 80, 2, 14).fillRect(x + i * 24 + 18, 80, 2, 14);
      if (done) g.fillStyle(0xff4b3a, 1).fillRect(x + i * 24 + 4, 84, 12, 6).fillStyle(0xffe08a, 1).fillRect(x + i * 24 + 4, 84, 12, 2);
    }
    // やり直しの残り＝予備の電球
    const max = this.session.npc.maxRetries;
    for (let i = 0; i < max; i++) {
      const left = i < this.session.retriesLeft;
      const bx = x + i * 14;
      g.fillStyle(0x17131a, 1).fillRect(bx, 130, 12, 16);
      g.fillStyle(left ? 0x7fd0e2 : 0x332a33, 1).fillRect(bx + 2, 132, 8, 8);
      if (left) g.fillStyle(0xf0ffff, 1).fillRect(bx + 2, 132, 4, 2);
      g.fillStyle(left ? 0xa3762c : 0x3b3a45, 1).fillRect(bx + 4, 140, 4, 4);
    }
  }

  private updateGuide(): void {
    const L = (a: Action) => input.label(a);
    const multi = this.session.faller.deck.length > 1;
    const rows: [string, string][] = [
      ['move', `${L('left')}${L('right')} 動かす`],
      ['rotate', `${L('a')} / ${L('b')} 回す`],
      ['drop', `${L('up')} 落とす  ${L('down')} 速く`],
      ['switch', multi ? `${L('l')}/${L('r')} モジュール切替` : ''],
      ['retry', input.device === 'touch' ? `左上の ${L('select')}` : `${L('select')} やり直し`],
    ];
    const teaching = !!this.session.npc.teacher && (this.mode === 'playing' || this.mode === 'lesson');
    const blink = Math.floor(this.time.now / 260) % 2 === 0;
    rows.forEach(([k, s], i) => {
      const fresh = !this.used.has(k) && (this.session.index === 0 ? ['move', 'rotate', 'drop'].includes(k) : k === 'switch' && multi);
      const need = teaching && (this.practice ? k === this.practice.action : k === 'retry' ? this.stuck : fresh && this.mode === 'playing');
      this.guide[i].setText(s).setColor(need ? (blink ? '#ffe08a' : '#ff9350') : '#b4b5b8');
    });
    this.slots.attention = teaching && multi && !this.used.has('switch') && (!this.practice || this.practice.action === 'switch');
  }

  private say(msg: string, ms = 1800): void {
    this.notice.setText(msg);
    this.noticeUntil = this.time.now + ms;
  }

  // ---------------------------------------------------------------- 進行

  private async beginQuestion(unlocked?: CoreId): Promise<void> {
    this.mode = 'intro';
    const { faller } = this.session;
    faller.paused = true;
    this.drawGauges();
    this.slots.setDeck(faller.deck, unlocked ? { animateFrom: faller.deck.length - 1 } : {});
    this.hintText.setText(this.session.question.hint ?? '');
    this.questionLabel.setText(`本来の形 ${this.session.index + 1}／${this.session.total}`);
    this.monitor.setTarget(this.session.target);
    await this.teach();
    this.mode = 'intro';
    faller.paused = true;
    const banner = this.banner(`問題 ${this.session.index + 1}`);
    await wait(this, 900);
    banner.destroy(true);
    faller.paused = false;
    this.mode = 'playing';
    input.flush();
  }

  // ---------------------------------------------------------------- 教わる

  /** この問題の前に教えることがあれば、先に教わる */
  private async teach(): Promise<void> {
    const { npc, index, question } = this.session;
    if (!npc.teacher || !question.teach) return;
    await wait(this, 420);
    // 二度目からは、聞きたいときだけ
    if (index === 0 && state.hasSeen('screen')) {
      this.dialog.setBoxY(BOX_MIDDLE);
      this.replay = (await this.dialog.choose(REPLAY_PROMPT, REPLAY_OPTIONS)) === 0;
    }
    if (this.replay || !state.hasSeen(question.teach)) await this.lesson(question.teach);
  }

  private async lesson(topic: Topic): Promise<void> {
    this.mode = 'lesson';
    this.noticeUntil = 0;
    this.session.faller.paused = true;
    for (const step of LESSONS[topic]) await this.lessonStep(step);
    this.spot.clear();
    this.dialog.setBoxY(BOX_MIDDLE);
    state.see(topic);
    input.flush();
  }

  private async lessonStep(step: LessonStep): Promise<void> {
    const focus = step.focus ?? [];
    if (focus.length) this.spot.focus(focus.map((s) => this.spotBox(s))); else this.spot.clear();
    if (step.say) {
      const high = focus.some((s) => s === 'monitor' || s === 'field' || s === 'keys');
      this.dialog.setBoxY(high ? BOX_TOP : BOX_BOTTOM);
      await this.dialog.say(this.fill(step.say));
    }
    if (step.practice) await this.doPractice(step.practice);
  }
  private spotBox(s: Spot): Box {
    if (s !== 'piece') return SPOTS[s];
    const a = this.session.faller.active;
    return { x: FIELD_X + (a?.x ?? 2) * CELL - 4, y: FIELD_Y + (a?.y ?? 0) * CELL - 4, w: CELL * 2 + 8, h: CELL * 2 + 8 };
  }
  /** ボタン名の {a} などを、いま使っている機器の表記にする */
  private label(s: string): string { return s.replace(/\{(\w+)\}/g, (_, a: string) => input.label(a as Action)); }
  private fill(lines: readonly DialogLine[]): DialogLine[] { return lines.map((l) => ({ ...l, text: this.label(l.text) })); }

  /** 手本どおりに操作してもらう。できるまで、ツモは宙で待っている */
  private async doPractice({ action, times, prompt }: NonNullable<LessonStep['practice']>): Promise<void> {
    const t = text(this, MONITOR_X + FIELD_W / 2, 190, this.label(prompt), { align: 'center', origin: [0.5, 0.5], color: '#ffe08a', lineSpacing: 6 });
    const g = this.add.graphics();
    drawPanel(g, MONITOR_X - 14, 156, FIELD_W + 28, 68, 'brass');
    this.prompt.removeAll(true);
    this.prompt.add([g, t]).setVisible(true);
    this.session.faller.paused = false;
    input.flush();
    await new Promise<void>((done) => { this.practice = { action, goal: new PracticeGoal(action, this.session.faller.active?.x ?? 0, times), done }; });
    this.practice = null;
    this.session.faller.paused = true;
    audio.sfx('confirm');
    await wait(this, 320);
    this.prompt.setVisible(false);
  }
  private updatePractice(): void {
    const p = this.practice!;
    const f = this.session.faller;
    let ok = false;
    if (p.action === 'move') ok = this.inputMove();
    else if (p.action === 'rotate') ok = this.inputRotate();
    else if (p.action === 'switch') ok = this.inputSwitch();
    else if (input.pressed('select')) { this.requestRetry(); ok = f.pieces.length === 0; }
    if (ok && p.goal.did(f.active?.x ?? 0)) p.done();
  }

  /** 元の場所から離れているあいだ、戻ってくる場所を点線で示す */
  private drawHome(): void {
    const g = this.home.clear();
    const a = this.session.faller.active;
    const p = this.practice;
    if (p?.action !== 'move' || !a || a.x === p.goal.home) return;
    const x = FIELD_X + p.goal.home * CELL;
    const y = FIELD_Y + a.y * CELL;
    const s = CELL * 2;
    g.fillStyle(0xffe08a, Math.floor(this.time.now / 260) % 2 ? 1 : 0.55);
    for (let i = 0; i < s; i += 8) g.fillRect(x + i, y, 4, 2).fillRect(x + i + 4, y + s - 2, 4, 2).fillRect(x, y + i + 4, 2, 4).fillRect(x + s - 2, y + i, 2, 4);
  }

  /** 教えてくれる相手のときだけ: もうお題の形にならない置き方をしたら声をかける */
  private async onStuck(): Promise<void> {
    if (this.stuck) return;
    this.stuck = true;
    if (state.hasSeen('retry')) return this.say(this.label(this.session.retriesLeft > 0 || debug.infiniteRetries ? STUCK_NOTICE : STUCK_LAST_NOTICE), 3600);
    this.mode = 'lesson';
    this.session.faller.paused = true;
    await wait(this, 260);
    await this.lesson('retry');
    this.session.faller.paused = false;
    this.mode = 'playing';
    this.say(AFTER_RETRY_NOTICE);
  }

  private banner(msg: string, color = '#f7dc86'): Phaser.GameObjects.Container {
    const g = this.add.graphics();
    g.fillStyle(0x17131a, 0.88).fillRect(0, -26, FIELD_W, 52);
    g.fillStyle(0xd9a741, 1).fillRect(0, -26, FIELD_W, 2).fillRect(0, 24, FIELD_W, 2);
    const t = text(this, FIELD_W / 2, 0, msg, { color, origin: [0.5, 0.5], size: 32 });
    if (t.width > FIELD_W - 8) t.setFontSize(16);
    const c = this.add.container(FIELD_X, FIELD_Y + FIELD_H / 2, [g, t]).setDepth(60).setScale(1, 0);
    this.tweens.add({ targets: c, scaleY: 1, duration: 120 });
    return c;
  }

  update(_t: number, dt: number): void {
    const { faller } = this.session;
    const step = Math.min(dt, 50);

    if (this.menu) {
      const pick = this.menu.update();
      if (pick !== null) this.onPausePick(pick);
    } else if (this.practice) this.updatePractice();
    else if (this.mode === 'playing' && !isTransitioning(this)) {
      if (input.pressed('start')) this.openPause();
      else if (!this.autoplaying) this.handleInput();
      if (this.mode === 'playing') {
        faller.holdDown(!this.autoplaying && input.isDown('down'));
        if (!debug.noGravity || faller.softDropping) this.handleEvents(faller.update(step));
      }
    }

    this.field.sync(faller, step);
    this.slots.update(faller.slot);
    this.updateGuide();
    this.drawHome();
    const show = this.time.now < this.noticeUntil || (faller.blocked && this.mode === 'playing');
    if (faller.blocked && this.time.now >= this.noticeUntil) this.notice.setText(`もう 積めない！\n${input.label('select')} で やり直そう`);
    this.notice.setVisible(show);
    // 直るほど顔の奥が温まる
    const heat = (this.session.index + (this.session.status === 'questionCleared' || this.session.status === 'cleared' ? 1 : 0)) / this.session.total;
    this.glow.setAlpha(Phaser.Math.Linear(this.glow.alpha, heat * (0.75 + Math.sin(this.time.now / 260) * 0.12), 0.06));
  }

  private handleInput(): void {
    const f = this.session.faller;
    if (input.pressed('select')) return this.requestRetry();
    // 1フレームに重なった入力は 切替→回転→移動→落下 の順で処理する
    this.inputSwitch();
    this.inputRotate();
    this.inputMove();
    if (input.pressed('up') && f.canAct) { this.used.add('drop'); this.handleEvents(f.hardDrop()); }
  }
  /** 以下、実際に動いたら true */
  private inputSwitch(): boolean {
    const f = this.session.faller;
    const slot = (['slot1', 'slot2', 'slot3'] as const).findIndex((a) => input.pressed(a));
    const dir = (input.pressed('r') ? 1 : 0) - (input.pressed('l') ? 1 : 0);
    if (slot >= 0 ? f.selectSlot(slot) : dir !== 0 && f.cycleSlot(dir as 1 | -1)) {
      audio.sfx('switch');
      this.used.add('switch');
      return true;
    }
    if (slot >= f.deck.length || (dir !== 0 && f.deck.length === 1)) audio.sfx('error', { volume: 0.5 });
    return false;
  }
  private inputRotate(): boolean {
    const f = this.session.faller;
    let ok = false;
    for (const [a, dir] of [['a', 1], ['b', -1]] as const) if (input.pressed(a) && f.rotate(dir)) { audio.sfx('rotate', { pitch: dir > 0 ? 1 : 0.9 }); ok = true; }
    if (ok) this.used.add('rotate');
    return ok;
  }
  private inputMove(): boolean {
    let ok = false;
    for (const [a, dx] of [['left', -1], ['right', 1]] as const) if (input.repeated(a) && this.session.faller.moveX(dx)) { audio.sfx('move'); ok = true; }
    if (ok) this.used.add('move');
    return ok;
  }

  private handleEvents(events: FallerEvent[]): void {
    for (const e of events) {
      if (e.type !== 'locked') continue;
      audio.sfx(e.hard ? 'harddrop' : 'land');
      this.field.sync(this.session.faller, 0);
      this.lockFx(e.piece.id, e.piece.x, e.piece.y, e.hard ? Math.min(6, 2 + e.rowsDropped) : 2);
      if (this.session.checkClear()) { void this.onQuestionCleared(); continue; }
      if (!this.session.faller.spawn()) audio.sfx('error');
      if (this.session.npc.teacher && !this.autoplaying && this.session.stuck) void this.onStuck();
    }
  }

  private lockFx(id: number, x: number, y: number, power: number): void {
    const img = this.field.spriteOf(id);
    if (img) {
      img.setTintFill(0xffffff);
      this.time.delayedCall(50, () => img.active && img.clearTint());
    }
    this.tweens.killTweensOf(this.field.root);
    this.field.root.setY(FIELD_Y + power);
    this.tweens.add({ targets: this.field.root, y: FIELD_Y, duration: 130, ease: 'Back.easeOut' });
    for (const side of [0, 1]) this.puff(FIELD_X + (x + side * 2) * CELL, FIELD_Y + (y + 2) * CELL - 6, side ? 1 : -1);
  }

  private puff(x: number, y: number, dir: number, scale = 1): void {
    const s = this.add.image(x, y, 'fx_steam', 0).setAlpha(0.7).setScale(scale).setDepth(40);
    this.tweens.add({ targets: s, x: x + dir * 18, y: y - 8, alpha: 0, duration: 380, ease: 'Quad.easeOut', onUpdate: (tw) => s.setFrame(Math.min(3, Math.floor(tw.progress * 4))), onComplete: () => s.destroy() });
  }

  // ---------------------------------------------------------------- やり直し・中断

  private requestRetry(): void {
    const s = this.session;
    if (s.faller.pieces.length === 0 && !s.faller.blocked) { audio.sfx('error', { volume: 0.5 }); return; }
    if (s.retriesLeft <= 0 && !debug.infiniteRetries && this.time.now > this.giveUpUntil) {
      // 残り0回の誤操作で全部が消えないよう、一度だけ確認する
      this.giveUpUntil = this.time.now + 3000;
      audio.sfx('warn');
      this.say(`もう やり直せない！\nもう一度 ${input.label('select')} で\n修理を あきらめる`, 3000);
      return;
    }
    if (debug.infiniteRetries) s.retriesUsed = Math.max(-1, s.retriesUsed - 1);
    if (s.retry() === 'failed') return void this.onFailed();
    this.noticeUntil = 0;
    this.stuck = false;
    if (s.npc.teacher) state.see('retry');
    audio.sfx('retry');
    this.crumble();
    this.drawGauges();
    this.cameras.main.shake(100, 0.003);
  }

  /** 積んだモジュールを崩して片付ける */
  private crumble(): void {
    this.field.detachPieces().forEach((img, i) => {
      img.setDepth(45);
      this.tweens.add({
        targets: img, y: img.y + 220, x: img.x + Phaser.Math.Between(-30, 30), angle: Phaser.Math.Between(-50, 50), alpha: 0,
        duration: 480 + i * 30, ease: 'Quad.easeIn', onComplete: () => img.destroy(),
      });
    });
  }

  private async onFailed(): Promise<void> {
    this.mode = 'failed';
    this.session.faller.paused = true;
    this.noticeUntil = 0;
    state.data.retries += this.session.retriesUsed;
    audio.stopBgm(300);
    audio.sfx('fail');
    this.crumble();
    this.face.setFrame(0);
    this.tweens.add({ targets: this.face, alpha: 0.35, duration: 600 });
    this.banner('修理 失敗……', '#ff9350');
    await wait(this, 1400);
    goto(this, SCENES.town, { result: { type: 'npcFailed', npcId: this.session.npc.id } }, { ms: 500 });
  }

  private openPause(): void {
    audio.sfx('pause');
    this.modeBeforePause = this.mode;
    this.mode = 'paused';
    this.menu = new SelectMenu(this, 'ひとやすみ', ['つづける', 'この問題を やり直す', '街へ戻る（1問目から）'], 0);
  }
  private onPausePick(i: number): void {
    this.menu?.destroy();
    this.menu = null;
    this.mode = this.modeBeforePause;
    input.flush();
    if (i === 1) this.requestRetry();
    if (i === 2) {
      this.mode = 'paused';
      state.data.retries += this.session.retriesUsed;
      goto(this, SCENES.town, { result: { type: 'npcQuit', npcId: this.session.npc.id } });
    }
  }

  // ---------------------------------------------------------------- クリア

  private async onQuestionCleared(): Promise<void> {
    this.mode = 'clearing';
    this.stuck = false;
    const s = this.session;
    const last = s.status === 'cleared';
    s.faller.active = null;
    s.faller.paused = true;
    this.noticeUntil = 0;
    await wait(this, 160);
    audio.sfx('clear');
    // 組み上がったコアが下から順に脈打つ
    const cells = s.target.flatMap((row, y) => row.map((c, x) => ({ c, x, y }))).filter((o) => o.c !== '.');
    cells.forEach(({ c, x, y }) => {
      const r = this.add.rectangle(FIELD_X + x * CELL + CELL / 2, FIELD_Y + y * CELL + CELL / 2, CELL, CELL, c === 'R' ? 0xffe08a : 0xf0ffff).setAlpha(0).setDepth(42);
      this.tweens.add({ targets: r, alpha: { from: 0, to: 0.9 }, duration: 110, delay: (ROWS - 1 - y) * 55, yoyo: true, onComplete: () => r.destroy() });
    });
    await wait(this, 640);
    // できあがったコアがNPCの胸へ飛んでいく
    const tx = LEFT_X + 56;
    const ty = 106;
    const parts = this.field.detachPieces();
    s.faller.takeAll();
    await Promise.all(parts.map((img) => {
      const ox = img.x + CELL;
      const oy = img.y + CELL;
      img.setOrigin(0.5, 0.5).setPosition(ox, oy).setDepth(46);
      return tween(this, { targets: img, x: tx + (ox - FIELD_X - FIELD_W / 2) * 0.25, y: ty + (oy - FIELD_Y - FIELD_H / 2) * 0.25, scale: 0.25, duration: 380, ease: 'Cubic.easeIn' });
    }));
    parts.forEach((p) => p.destroy());
    audio.sfx('repair', { pitch: 1 + s.index * 0.12 });
    this.cameras.main.shake(90, 0.004);
    this.drawGauges();
    this.face.setTintFill(0xffe08a);
    this.time.delayedCall(90, () => this.face.clearTint());
    for (let i = 0; i < 6; i++) this.puff(tx + Phaser.Math.Between(-40, 40), ty + Phaser.Math.Between(-10, 40), i % 2 ? 1 : -1, 1.5);

    if (last) {
      audio.stopBgm(400);
      audio.sfx('npcClear');
      this.face.setFrame(s.npc.teacher ? 2 : 1);
      const b = this.banner('修理 完了！', '#ffe08a');
      await wait(this, 1700);
      b.destroy(true);
      goto(this, SCENES.town, { result: { type: 'npcCleared', npcId: s.npc.id, retriesUsed: s.retriesUsed } }, { ms: 500, color: 0xf8efd8 });
      return;
    }
    await wait(this, 450);
    const { unlocked } = s.advance();
    if (unlocked) await this.unlockCeremony(unlocked);
    await this.beginQuestion(unlocked);
  }

  /** バトルの途中で新しいモジュールが手に入る見せ場 */
  private async unlockCeremony(id: CoreId): Promise<void> {
    this.mode = 'unlock';
    const def = CORES[id];
    this.dialog.setBoxY(BOX_MIDDLE);
    await this.dialog.say(this.session.npc.dialogue.unlock ?? []);
    const dim = this.add.rectangle(0, 0, GAME_W, GAME_H, 0x0b0a0d, 0.82).setOrigin(0, 0);
    const glow = this.add.image(GAME_W / 2, 128, 'fx_glow').setTint(0xffa060).setBlendMode(Phaser.BlendModes.ADD).setScale(2);
    const piece = this.add.image(GAME_W / 2, 128, `piece_${id}`, 0).setScale(0);
    const lines = this.add.container(0, 0, [
      text(this, GAME_W / 2, 206, `${def.name}「${def.nick}」を 手に入れた！`, { color: '#ffe08a', origin: [0.5, 0] }),
      text(this, GAME_W / 2, 234, def.desc, { align: 'center', origin: [0.5, 0] }),
      text(this, GAME_W / 2, 292, `${input.label('l')} / ${input.label('r')} で モジュールを切り替え。 落ちてくる途中でも 替えられる！`, { color: '#b9f0f5', origin: [0.5, 0] }),
    ]).setAlpha(0);
    const next = text(this, GAME_W / 2, 326, `▼ ${input.label('a')}`, { color: '#f7dc86', origin: [0.5, 0] }).setVisible(false);
    const all = this.add.container(0, 0, [dim, glow, piece, lines, next]).setDepth(8000);
    audio.sfx('unlock');
    this.tweens.add({ targets: glow, alpha: { from: 0.4, to: 1 }, duration: 500, yoyo: true, repeat: -1 });
    await tween(this, { targets: piece, scale: 2, angle: 360, duration: 620, ease: 'Back.easeOut' });
    await tween(this, { targets: lines, alpha: 1, duration: 200 });
    next.setVisible(true);
    this.tweens.add({ targets: next, y: 330, duration: 300, yoyo: true, repeat: -1 });
    await this.waitPress();
    audio.sfx('confirm');
    this.tweens.killTweensOf([glow, next]);
    all.destroy(true);
  }

  private waitPress(): Promise<void> {
    return new Promise((r) => {
      input.flush();
      const check = () => {
        if (!input.anyPressed('a', 'b', 'y')) return;
        this.events.off(Phaser.Scenes.Events.UPDATE, check);
        r();
      };
      this.events.on(Phaser.Scenes.Events.UPDATE, check);
    });
  }

  // ---------------------------------------------------------------- デバッグ

  private debugSolve(): void {
    if (this.mode !== 'playing') return;
    const f = this.session.faller;
    f.reset(f.deck);
    this.field.detachPieces().forEach((i) => i.destroy());
    this.session.question.solution.forEach((st) => {
      this.aim(st);
      f.hardDrop();
      f.spawn();
    });
    this.field.sync(f, 0);
    if (this.session.checkClear()) void this.onQuestionCleared();
  }

  private aim([core, rot, x]: SolutionStep): void {
    const f = this.session.faller;
    f.selectSlot(f.deck.indexOf(core));
    if (!f.active) return;
    while (f.active.rot !== rot) f.rotate(1);
    while (f.active.x !== x && f.moveX(f.active.x < x ? 1 : -1));
  }

  /** 模範解答を、手の動きが見える速さで実演する */
  private async debugAutoplay(): Promise<void> {
    if (this.mode !== 'playing' || this.autoplaying) return;
    this.autoplaying = true;
    const f = this.session.faller;
    this.crumble();
    f.reset(f.deck);
    for (const [core, rot, x] of this.session.question.solution) {
      const beat = () => wait(this, 110);
      await beat();
      if (f.selectSlot(f.deck.indexOf(core))) { audio.sfx('switch'); await beat(); }
      while (f.active && f.active.rot !== rot) { f.rotate(1); audio.sfx('rotate'); await beat(); }
      while (f.active && f.active.x !== x && f.moveX(f.active.x < x ? 1 : -1)) { audio.sfx('move'); await beat(); }
      this.handleEvents(f.hardDrop());
      if (this.mode !== 'playing') break;
    }
    this.autoplaying = false;
  }
}
