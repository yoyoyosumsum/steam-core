import Phaser from 'phaser';
import { GAME_W, SCENES } from '../config';
import { audio } from '../audio/index';
import { state } from '../core/gameState';
import { setProbe } from '../systems/debug';
import { input } from '../systems/input';
import { fadeIn, goto, isTransitioning } from '../systems/transition';
import { drawPanel } from '../ui/panel';
import { text } from '../ui/text';

const NEW = 'はじめから';
const CONT = 'つづきから';
const CX = GAME_W / 2;
/** 背景の煙突の位置。ここから蒸気が上がる */
const CHIMNEYS: [number, number][] = [[102, 206], [250, 222], [368, 214], [424, 246], [570, 232]];

export class TitleScene extends Phaser.Scene {
  private menu: string[] = [];
  private index = 0;
  private waiting = true;
  private confirming = false;
  private guardMs = 0;
  private prompt!: Phaser.GameObjects.Text;
  private box!: Phaser.GameObjects.Container;
  private help!: Phaser.GameObjects.Text;
  private items: Phaser.GameObjects.Text[] = [];

  constructor() { super(SCENES.title); }

  create(): void {
    this.waiting = true;
    this.confirming = false;
    this.items = [];
    this.add.image(0, 0, 'bg_title').setOrigin(0, 0);
    const ship = this.add.image(-90, 158, 'title_airship', 0);
    this.tweens.add({ targets: ship, x: GAME_W + 90, duration: 70_000, repeat: -1 });
    this.tweens.add({ targets: ship, y: 164, duration: 3200, yoyo: true, repeat: -1, ease: 'Sine.InOut' });
    this.add.sprite(622, 340, 'title_gear', 0).play('title-gear');
    this.add.sprite(530, 372, 'title_gear', 3).playReverse('title-gear');

    // 丘の上から街を見下ろす少年
    this.add.ellipse(76, 310, 26, 6, 0x0b0a0d, 0.5);
    const boy = this.add.sprite(76, 310, 'hero', 12).setOrigin(0.5, 1);
    this.time.addEvent({ delay: 4200, loop: true, callback: () => { boy.setFrame(8); this.time.delayedCall(900, () => boy.setFrame(12)); } });
    const glow = this.add.image(26, 220, 'fx_glow').setTint(0xffc36b).setBlendMode(Phaser.BlendModes.ADD).setAlpha(0.32);
    this.tweens.add({ targets: glow, alpha: 0.2, duration: 1300, yoyo: true, repeat: -1, ease: 'Sine.InOut' });
    this.time.addEvent({ delay: 420, loop: true, callback: () => { const [x, y] = Phaser.Utils.Array.GetRandom(CHIMNEYS); this.puff(x, y); } });

    const logo = this.add.image(CX, 66, 'logo');
    logo.setY(-60);
    this.tweens.add({ targets: logo, y: 66, duration: 900, ease: 'Bounce.Out' });
    const coreGlow = this.add.image(CX + 95, 58, 'fx_glow').setTint(0xff5a3a).setBlendMode(Phaser.BlendModes.ADD).setAlpha(0).setScale(0.75);
    this.tweens.add({ targets: coreGlow, alpha: 0.6, delay: 900, duration: 900, yoyo: true, repeat: -1, ease: 'Sine.InOut' });
    text(this, CX, 128, '蒸気の街と小さな技師', { origin: [0.5, 0], outline: '#211a38', color: '#fff3c4' });

    this.prompt = text(this, CX, 250, '画面をクリックするか キーを押してください', { origin: [0.5, 0], outline: '#17131a' });
    this.tweens.add({ targets: this.prompt, alpha: 0.25, duration: 700, yoyo: true, repeat: -1 });
    this.box = this.add.container(0, 0).setVisible(false).setDepth(10);
    this.help = text(this, CX, 334, '', { origin: [0.5, 0], color: '#d9c7a8', outline: '#17131a' }).setVisible(false).setDepth(10);

    fadeIn(this, 500);
    setProbe('Title', () => ({ menu: this.menu, index: this.index, waiting: this.waiting, confirming: this.confirming }));
    this.openMenu(false);
    // 一度でも操作済み（クリア後に戻ってきた等）なら、すぐにメニューを出す
    input.onFirstInput(() => { if (this.scene.isActive() || this.scene.isVisible()) this.start(); });
  }

  update(_t: number, dt: number): void {
    if (this.waiting) {
      // パッドの最初の一押しなど、イベントで拾えない入力もここで受ける
      if (input.anyPressed('a', 'b', 'y', 'start', 'select')) this.start();
      return;
    }
    if (this.guardMs > 0) { this.guardMs -= dt; return; }
    if (isTransitioning(this)) return;
    const d = (input.repeated('down') ? 1 : 0) - (input.repeated('up') ? 1 : 0);
    if (d) {
      this.index = (this.index + d + this.menu.length) % this.menu.length;
      audio.sfx('cursor');
      this.refresh();
    }
    if (input.anyPressed('a', 'y', 'start')) this.decide();
    else if (input.pressed('b') && this.confirming) { audio.sfx('cancel'); this.openMenu(true); }
  }

  private start(): void {
    if (!this.waiting) return;
    this.waiting = false;
    this.guardMs = 180;
    input.flush();
    audio.playBgm('title');
    audio.sfx('steam', { volume: 0.6 });
    this.prompt.setVisible(false);
    this.openMenu(true);
    this.help.setVisible(true).setText(`↑↓ えらぶ　 ${input.label('a')} 決定　 M 消音　 F2 デバッグ`);
    for (const [x, y] of CHIMNEYS) this.puff(x, y);
  }

  private openMenu(show: boolean): void {
    this.confirming = false;
    const has = state.hasSave();
    this.menu = has ? [NEW, CONT] : [NEW];
    this.index = has ? 1 : 0;
    this.build('', show);
  }

  private decide(): void {
    const pick = this.menu[this.index];
    if (this.confirming) {
      if (this.index === 0) this.newGame(); else { audio.sfx('cancel'); this.openMenu(true); }
      return;
    }
    audio.sfx('confirm');
    if (pick === CONT) {
      if (state.load()) goto(this, SCENES.town, {});
      else this.openMenu(true);
    } else if (state.hasSave()) {
      this.confirming = true;
      this.menu = ['はい', 'いいえ'];
      this.index = 1;
      this.build('いまの記録に 上書きされます。\nはじめから 始めますか？', true);
    } else this.newGame();
  }

  private newGame(): void {
    audio.sfx('confirm');
    audio.stopBgm(500);
    state.reset();
    goto(this, SCENES.town, { intro: true }, { ms: 600 });
  }

  private build(message: string, show: boolean): void {
    this.box.removeAll(true);
    this.items = [];
    const lines = message ? message.split('\n').length : 0;
    const w = message ? 288 : 184;
    const h = 28 + lines * 22 + (lines ? 8 : 0) + this.menu.length * 26;
    const y = Math.round(248 - h / 2);
    const g = this.add.graphics();
    drawPanel(g, CX - w / 2, y, w, h, 'brass');
    this.box.add(g);
    if (message) this.box.add(text(this, CX, y + 14, message, { origin: [0.5, 0], align: 'center' }));
    this.menu.forEach((m, i) => {
      const t = text(this, CX, y + 15 + lines * 22 + (lines ? 8 : 0) + i * 26, m, { origin: [0.5, 0] });
      this.items.push(t);
      this.box.add(t);
    });
    const gear = this.add.sprite(0, 0, 'fx_gear', 0).play('fx-gear').setName('cursor').setScale(0.5);
    this.box.add(gear);
    this.box.setVisible(show);
    this.refresh();
  }

  private refresh(): void {
    this.items.forEach((t, i) => t.setColor(i === this.index ? '#ffe08a' : '#b8a68c'));
    const t = this.items[this.index];
    (this.box.getByName('cursor') as Phaser.GameObjects.Sprite).setPosition(Math.round(t.x - t.width / 2 - 14), t.y + 10);
  }

  private puff(x: number, y: number): void {
    const s = this.add.sprite(x, y, 'fx_steam', 0).setTint(0xf3b7a0).setAlpha(0.8);
    s.play({ key: 'fx-steam', frameRate: 3 });
    this.tweens.add({ targets: s, x: x + Phaser.Math.Between(14, 34), y: y - Phaser.Math.Between(34, 54), alpha: 0, duration: 1700, onComplete: () => s.destroy() });
  }
}
