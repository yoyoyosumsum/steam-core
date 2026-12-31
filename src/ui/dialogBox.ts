import Phaser from 'phaser';
import { GAME_H, GAME_W } from '../config';
import { SPEAKERS } from '../data/speakers';
import type { DialogLine } from '../types';
import { audio } from '../audio/index';
import { debug } from '../systems/debug';
import { input } from '../systems/input';
import { drawPanel } from './panel';
import { text } from './text';

const BOX_H = 116;
const MARGIN = 12;
const LINE_H = 26;
const CHARS_PAUSE: Record<string, number> = { '。': 5, '、': 3, '！': 4, '？': 4, '…': 2, '\n': 1 };

/** UNDERTALE風の会話箱。say() / choose() は読み終わると解決する Promise を返す */
export class DialogBox {
  readonly root: Phaser.GameObjects.Container;
  private g: Phaser.GameObjects.Graphics;
  private body: Phaser.GameObjects.Text;
  private nameTag: Phaser.GameObjects.Text;
  private face: Phaser.GameObjects.Image;
  private arrow: Phaser.GameObjects.Text;
  private optionTexts: Phaser.GameObjects.Text[] = [];
  private cursor: Phaser.GameObjects.Text;
  private boxY: number;

  private queue: DialogLine[] = [];
  private full = '';
  private shown = 0;
  private acc = 0;
  private speed = 32;
  private shake = false;
  private voice: Parameters<typeof audio.voice>[0] = 'narr';
  private resolve: ((v: number) => void) | null = null;
  private options: string[] | null = null;
  private optionIndex = 0;
  private bodyX = 0;
  private bodyY = 0;
  /** 開いた直後の1フレームは入力を受けない（話しかけたボタンで送られるのを防ぐ） */
  private guard = 0;

  constructor(private scene: Phaser.Scene, opts: { y?: number; depth?: number } = {}) {
    this.boxY = opts.y ?? GAME_H - BOX_H - 10;
    this.root = scene.add.container(0, 0).setDepth(opts.depth ?? 9000).setScrollFactor(0).setVisible(false);
    this.g = scene.add.graphics();
    this.face = scene.add.image(MARGIN + 12, this.boxY + 10, 'face_hero').setOrigin(0, 0);
    this.body = text(scene, 0, 0, '', { lineSpacing: 6, color: '#ffffff' });
    this.nameTag = text(scene, 0, 0, '', { color: '#f7dc86' });
    this.arrow = text(scene, GAME_W - MARGIN - 28, this.boxY + BOX_H - 30, '▼', { color: '#f7dc86' });
    this.cursor = text(scene, 0, 0, '▶', { color: '#ff4b3a' });
    this.root.add([this.g, this.face, this.body, this.nameTag, this.arrow, this.cursor]);
    scene.events.on(Phaser.Scenes.Events.UPDATE, this.update, this);
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => scene.events.off(Phaser.Scenes.Events.UPDATE, this.update, this));
  }

  get busy(): boolean { return this.resolve !== null; }
  /** 選択肢が出て、選ばれるのを待っている */
  get choosing(): boolean { return this.busy && this.optionTexts.length > 0; }
  /** 会話箱の上下位置を変える（画面下のキャラが隠れるとき等） */
  setBoxY(y: number): void { this.boxY = y; }

  async say(lines: string | DialogLine | readonly DialogLine[]): Promise<void> {
    const list = typeof lines === 'string' ? [{ text: lines }] : Array.isArray(lines) ? [...lines] : [lines as DialogLine];
    if (!list.length) return;
    this.queue = list;
    this.options = null;
    this.next();
    await new Promise<number>((r) => { this.resolve = r; });
  }

  /** 選択肢。返り値は選んだ番号。キャンセル(B)は最後の選択肢扱い */
  async choose(prompt: DialogLine, options: string[]): Promise<number> {
    this.queue = [prompt];
    this.options = options;
    this.optionIndex = 0;
    this.next();
    return new Promise<number>((r) => { this.resolve = r; });
  }

  close(): void {
    this.root.setVisible(false);
    this.clearOptions();
    const r = this.resolve;
    this.resolve = null;
    r?.(this.optionIndex);
  }

  private next(): void {
    const line = this.queue.shift();
    if (!line) return this.close();
    const sp = SPEAKERS[line.who ?? 'narr'];
    const hasFace = !!sp.face && this.scene.textures.exists(sp.face);
    this.voice = sp.voice;
    this.speed = line.speed ?? 32;
    this.shake = line.shake ?? false;
    this.full = line.text;
    this.shown = 0;
    this.acc = 0;
    this.guard = 1;
    this.clearOptions();
    this.g.clear();
    drawPanel(this.g, MARGIN, this.boxY, GAME_W - MARGIN * 2, BOX_H, 'dialog');
    if (sp.name) {
      this.nameTag.setText(sp.name).setVisible(true);
      const w = this.nameTag.width + 16;
      this.g.fillStyle(0x17131a, 1).fillRect(MARGIN + 12, this.boxY - 16, w, 24);
      this.g.fillStyle(0xf8efd8, 1).fillRect(MARGIN + 14, this.boxY - 14, w - 4, 20);
      this.g.fillStyle(0x0b0a0d, 1).fillRect(MARGIN + 16, this.boxY - 12, w - 8, 16);
      this.nameTag.setPosition(MARGIN + 20, this.boxY - 14);
    } else this.nameTag.setVisible(false);
    this.face.setVisible(hasFace);
    if (hasFace) this.face.setTexture(sp.face!, line.face ?? sp.defaultFace).setPosition(MARGIN + 12, this.boxY + 10);
    this.bodyX = MARGIN + (hasFace ? 122 : 22);
    this.bodyY = this.boxY + 18;
    this.body.setPosition(this.bodyX, this.bodyY).setText('');
    this.arrow.setVisible(false).setY(this.boxY + BOX_H - 30);
    this.root.setVisible(true);
    if (this.shake) this.scene.cameras.main.shake(180, 0.004);
  }

  private update(_t: number, dt: number): void {
    if (!this.resolve) return;
    if (this.guard > 0) { this.guard--; return; }
    if (this.shake) this.body.setPosition(this.bodyX + Phaser.Math.Between(-1, 1), this.bodyY + Phaser.Math.Between(-1, 1));
    if (this.shown < this.full.length) {
      if (debug.fastText || input.pressed('b') || input.pressed('a') || input.pressed('y')) this.shown = this.full.length;
      else this.typewrite(dt);
      this.body.setText(this.full.slice(0, this.shown));
      if (this.shown >= this.full.length) this.onLineShown();
      return;
    }
    if (this.options && !this.queue.length) return this.updateOptions();
    this.arrow.setVisible(Math.floor(this.scene.time.now / 300) % 2 === 0);
    if (input.anyPressed('a', 'y', 'b')) {
      audio.sfx('cursor', { volume: 0.5 });
      this.next();
    }
  }

  private typewrite(dt: number): void {
    this.acc += dt;
    while (this.acc >= this.speed && this.shown < this.full.length) {
      const ch = this.full[this.shown++];
      this.acc -= this.speed;
      const pause = CHARS_PAUSE[ch];
      if (pause) this.acc -= pause * this.speed;
      else if (ch !== ' ' && ch !== '　' && this.shown % 2 === 1) audio.voice(this.voice);
      if (this.acc < 0) break;
    }
  }

  private onLineShown(): void {
    if (this.options && !this.queue.length) {
      const y = this.boxY + BOX_H - 38;
      let x = this.bodyX + 24;
      this.optionTexts = this.options.map((o) => {
        const t = text(this.scene, x, y, o, { color: '#ffffff' });
        x += t.width + 48;
        this.root.add(t);
        return t;
      });
      this.refreshCursor();
      this.guard = 1;
    }
  }

  private updateOptions(): void {
    const n = this.options!.length;
    const move = (input.pressed('right') || input.pressed('down') ? 1 : 0) - (input.pressed('left') || input.pressed('up') ? 1 : 0);
    if (move) {
      this.optionIndex = (this.optionIndex + move + n) % n;
      audio.sfx('cursor');
      this.refreshCursor();
    }
    if (input.anyPressed('a', 'y')) {
      audio.sfx('confirm');
      this.close();
    } else if (input.pressed('b')) {
      audio.sfx('cancel');
      this.optionIndex = n - 1;
      this.close();
    }
  }

  private refreshCursor(): void {
    const t = this.optionTexts[this.optionIndex];
    this.optionTexts.forEach((o, i) => o.setColor(i === this.optionIndex ? '#ffe08a' : '#ffffff'));
    this.cursor.setVisible(true).setPosition(t.x - 20, t.y);
  }
  private clearOptions(): void {
    this.optionTexts.forEach((t) => t.destroy());
    this.optionTexts = [];
    this.cursor.setVisible(false);
  }
}
export const DIALOG_LINE_H = LINE_H;
