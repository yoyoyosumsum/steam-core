import Phaser from 'phaser';
import { CELL, GAME_H, GAME_W, SCENES, type PuzzleData } from '../config';
import { audio } from '../audio/index';
import { boardToRows } from '../core/board';
import type { FallerEvent } from '../core/faller';
import { state } from '../core/gameState';
import { PuzzleSession } from '../core/puzzleSession';
import { BALANCE } from '../data/balance';
import { CORES } from '../data/cores';
import { NPCS } from '../data/npcs';
import { ROWS, type CoreId, type SolutionStep } from '../types';
import { bus, debug, setProbe } from '../systems/debug';
import { input, type Action } from '../systems/input';
import { fadeIn, goto, isTransitioning, tween, wait } from '../systems/transition';
import { DialogBox } from '../ui/dialogBox';
import { FIELD_H, FIELD_W, FieldView, TargetMonitor } from '../ui/fieldView';
import { SelectMenu } from '../ui/menu';
import { drawPanel } from '../ui/panel';
import { SLOT_BAR_W, SlotBar } from '../ui/slotBar';
import { text } from '../ui/text';

type Mode = 'intro' | 'playing' | 'clearing' | 'unlock' | 'paused' | 'failed';

const FIELD_X = 236;
const FIELD_Y = 62;
const MONITOR_X = 448;
const LEFT_X = 8;
const LEFT_W = 204;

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
  /** チュートリアルで一度でも使った操作。使うまでガイドが点滅する */
  private used = new Set<string>();

  constructor() { super(SCENES.puzzle); }

  create(data: PuzzleData): void {
    const npc = NPCS[data.npcId] ?? NPCS.boiler;
    this.session = new PuzzleSession(npc, BALANCE.puzzle, Phaser.Math.Clamp(data.question ?? 0, 0, npc.questions.length - 1));
    this.mode = 'intro';
    this.menu = null;
    this.noticeUntil = 0;
    this.giveUpUntil = 0;
    this.autoplaying = false;
    this.used = new Set();

    this.add.image(0, 0, 'bg_puzzle').setOrigin(0, 0);
    this.field = new FieldView(this, FIELD_X, FIELD_Y);
    this.monitor = new TargetMonitor(this, MONITOR_X, FIELD_Y);
    this.slots = new SlotBar(this, FIELD_X + FIELD_W / 2 - SLOT_BAR_W / 2, 2);
    this.buildLeftPanel();
    this.questionLabel = text(this, MONITOR_X + FIELD_W / 2 + 8, 15, '', { color: '#9be07a', origin: [0.5, 0] });
    this.notice = text(this, FIELD_X + FIELD_W / 2, FIELD_Y + 96, '', { color: '#ffe08a', align: 'center', origin: [0.5, 0.5], outline: '#17131a' }).setDepth(50);
    this.dialog = new DialogBox(this, { y: 122 });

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
        board: boardToRows(f.board), pieces: f.pieces.length, retriesLeft: this.session.retriesLeft, dialog: this.dialog.busy,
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
    this.face = this.add.image(LEFT_X + 8, 58, `face_${npc.id}`, 0).setOrigin(0, 0);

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
      ['switch', multi ? `${L('l')} / ${L('r')} ツモ切替` : ''],
      ['retry', `${L('select')} やり直し`],
    ];
    const teaching = this.session.npc.id === 'boiler' && this.mode === 'playing';
    const blink = Math.floor(this.time.now / 260) % 2 === 0;
    rows.forEach(([k, s], i) => {
      const need = teaching && !this.used.has(k) && (this.session.index === 0 ? ['move', 'rotate', 'drop'].includes(k) : k === 'switch' && multi);
      this.guide[i].setText(s).setColor(need ? (blink ? '#ffe08a' : '#ff9350') : '#b4b5b8');
    });
    this.slots.attention = teaching && multi && !this.used.has('switch');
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
    this.questionLabel.setText(`お題 ${this.session.index + 1}／${this.session.total}`);
    this.monitor.setTarget(this.session.target);
    const banner = this.banner(`問題 ${this.session.index + 1}`);
    await wait(this, 900);
    banner.destroy(true);
    faller.paused = false;
    this.mode = 'playing';
    input.flush();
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
    } else if (this.mode === 'playing' && !isTransitioning(this)) {
      if (input.pressed('start')) this.openPause();
      else if (!this.autoplaying) this.handleInput();
      if (this.mode === 'playing') {
        faller.softDropping = !this.autoplaying && input.isDown('down');
        if (!debug.noGravity || faller.softDropping) this.handleEvents(faller.update(step));
      }
    }

    this.field.sync(faller, step);
    this.slots.update(faller.slot);
    this.updateGuide();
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
    const slot = (['slot1', 'slot2', 'slot3'] as const).findIndex((a) => input.pressed(a));
    const dir = (input.pressed('r') ? 1 : 0) - (input.pressed('l') ? 1 : 0);
    if (slot >= 0 ? f.selectSlot(slot) : dir !== 0 && f.cycleSlot(dir as 1 | -1)) {
      audio.sfx('switch');
      this.used.add('switch');
    } else if (slot >= f.deck.length || (dir !== 0 && f.deck.length === 1)) audio.sfx('error', { volume: 0.5 });
    if (input.pressed('a') && f.rotate(1)) { audio.sfx('rotate'); this.used.add('rotate'); }
    if (input.pressed('b') && f.rotate(-1)) { audio.sfx('rotate', { pitch: 0.9 }); this.used.add('rotate'); }
    for (const [a, dx] of [['left', -1], ['right', 1]] as const) {
      if (input.repeated(a) && f.moveX(dx)) { audio.sfx('move'); this.used.add('move'); }
    }
    if (input.pressed('up') && f.canAct) { this.used.add('drop'); this.handleEvents(f.hardDrop()); }
  }

  private handleEvents(events: FallerEvent[]): void {
    for (const e of events) {
      if (e.type !== 'locked') continue;
      audio.sfx(e.hard ? 'harddrop' : 'land');
      this.field.sync(this.session.faller, 0);
      this.lockFx(e.piece.id, e.piece.x, e.piece.y, e.hard ? Math.min(6, 2 + e.rowsDropped) : 2);
      if (this.session.checkClear()) void this.onQuestionCleared();
      else if (!this.session.faller.spawn()) audio.sfx('error');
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
      this.face.setFrame(1);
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

  /** バトルの途中で新しいコアが手に入る見せ場 */
  private async unlockCeremony(id: CoreId): Promise<void> {
    this.mode = 'unlock';
    const def = CORES[id];
    await this.dialog.say([
      { who: this.session.npc.id, text: '……アタタカイ……\nコレモ…… ツカエ…………', face: 0, speed: 45 },
      { who: 'narr', text: '＊ コアの奥から 別のモジュールが\n　 ころがり出てきた！' },
    ]);
    const dim = this.add.rectangle(0, 0, GAME_W, GAME_H, 0x0b0a0d, 0.82).setOrigin(0, 0);
    const glow = this.add.image(GAME_W / 2, 128, 'fx_glow').setTint(0xffa060).setBlendMode(Phaser.BlendModes.ADD).setScale(2);
    const piece = this.add.image(GAME_W / 2, 128, `piece_${id}`, 0).setScale(0);
    const lines = this.add.container(0, 0, [
      text(this, GAME_W / 2, 206, `${def.name}「${def.nick}」を 手に入れた！`, { color: '#ffe08a', origin: [0.5, 0] }),
      text(this, GAME_W / 2, 234, def.desc, { align: 'center', origin: [0.5, 0] }),
      text(this, GAME_W / 2, 292, `${input.label('l')} / ${input.label('r')} で ツモを切り替え。 落ちてくる途中でも 替えられる！`, { color: '#b9f0f5', origin: [0.5, 0] }),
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
