import Phaser from 'phaser';
import { GAME_W, SCENES } from '../config';
import { audio } from '../audio/index';
import { state } from '../core/gameState';
import type { NpcId } from '../types';
import { setProbe } from '../systems/debug';
import { input } from '../systems/input';
import { fadeIn, goto, isTransitioning } from '../systems/transition';
import { drawPanel } from '../ui/panel';
import { text } from '../ui/text';

const CX = GAME_W / 2;
const GROUND = 252;
const LINES = [
  '街に 蒸気の音が もどってきた。',
  '止まっていた時計が 動きだし\n冷えていた炉に 火が入る。',
  'だれも 倒さなかった。\nただ ひとつずつ 直しただけだ。',
  '工具ベルトの重さが\nすこしだけ 誇らしい。',
];
const CAST: [NpcId, number][] = [['boiler', 56], ['valve', 134], ['clock', 212], ['spark', 428], ['furnace', 508], ['lantern', 588]];
const LINE_MS = 4200;

export class EndingScene extends Phaser.Scene {
  private line = -1;
  private timer = 0;
  private done = false;
  private body!: Phaser.GameObjects.Text;
  private more!: Phaser.GameObjects.Text;

  constructor() { super(SCENES.ending); }

  create(): void {
    this.line = -1;
    this.timer = 0;
    this.done = false;
    audio.playBgm('ending', { fadeMs: 600 });
    this.add.image(0, 0, 'bg_ending').setOrigin(0, 0);
    const ship = this.add.image(-90, 74, 'title_airship', 1);
    this.tweens.add({ targets: ship, x: GAME_W + 90, duration: 48_000, repeat: -1 });

    this.add.image(CX, GROUND - 4, 'boss_giant', 4).setOrigin(0.5, 1);
    CAST.forEach(([id, x], i) => {
      const s = this.add.sprite(x, GROUND + 4, `npc_${id}`, 1).setOrigin(0.5, 1);
      this.time.delayedCall(i * 130, () => s.play(`npc-${id}-idle`));
    });
    this.add.ellipse(CX, GROUND + 12, 28, 6, 0x3a2a26, 0.4);
    const boy = this.add.sprite(CX, GROUND + 12, 'hero', 0).setOrigin(0.5, 1);
    this.time.addEvent({ delay: 2600, loop: true, callback: () => this.tweens.add({ targets: boy, y: GROUND + 2, duration: 130, yoyo: true, repeat: 1, ease: 'Quad.Out' }) });
    this.time.addEvent({
      delay: 520, loop: true, callback: () => {
        const [x, y] = Phaser.Utils.Array.GetRandom([[258, 22], [382, 22], [286, 10], [354, 10], [70, 176], [500, 176]]);
        const s = this.add.sprite(x, y, 'fx_steam', 0).play({ key: 'fx-steam', frameRate: 4 });
        this.tweens.add({ targets: s, x: x + Phaser.Math.Between(-10, 14), y: y - 30, alpha: 0, duration: 1100, onComplete: () => s.destroy() });
      },
    });

    const g = this.add.graphics();
    drawPanel(g, 60, 276, GAME_W - 120, 76, 'dialog');
    this.body = text(this, CX, 314, '', { origin: [0.5, 0.5], align: 'center', color: '#ffffff', lineSpacing: 6 });
    this.more = text(this, GAME_W - 92, 326, '▼', { color: '#f7dc86' }).setVisible(false);
    setProbe('Ending', () => ({ done: this.done, line: this.line, playMs: state.data.playMs, retries: state.data.retries }));
    fadeIn(this, 1200, 0xffffff);
    this.time.delayedCall(900, () => this.next());
  }

  update(_t: number, dt: number): void {
    if (this.line < 0 || isTransitioning(this)) return;
    const go = input.anyPressed('a', 'y', 'b', 'start');
    if (this.done) {
      if (this.timer > 0) this.timer -= dt;
      else {
        this.more.setVisible(Math.floor(this.time.now / 400) % 2 === 0);
        if (go) { audio.sfx('confirm'); audio.stopBgm(800); goto(this, SCENES.title, {}, { ms: 800 }); }
      }
      return;
    }
    this.timer += dt;
    this.more.setVisible(this.timer > 700 && Math.floor(this.time.now / 300) % 2 === 0);
    if (this.timer >= LINE_MS || (go && this.timer > 250)) this.next();
  }

  private next(): void {
    this.line++;
    this.timer = 0;
    if (this.line >= LINES.length) return this.result();
    this.body.setText(LINES[this.line]).setAlpha(0);
    this.tweens.add({ targets: this.body, alpha: 1, duration: 350 });
  }

  private result(): void {
    this.done = true;
    this.timer = 600;
    audio.sfx('npcClear');
    this.cameras.main.flash(260, 255, 243, 196);
    const sec = Math.floor(state.data.playMs / 1000);
    const time = `${Math.floor(sec / 60)}分${String(sec % 60).padStart(2, '0')}秒`;
    this.body.setAlpha(1).setText(`プレイ時間　${time}　　やり直し　${state.data.retries}回\n${input.label('a')} で タイトルへ`);
    const w = 312;
    const c = this.add.container(CX, -50);
    const g = this.add.graphics();
    drawPanel(g, -w / 2, -28, w, 56, 'brass');
    c.add([g, text(this, 0, 0, 'ステージ1 クリア', { size: 32, origin: [0.5, 0.5], color: '#ffe08a' })]);
    this.tweens.add({ targets: c, y: 40, duration: 700, ease: 'Bounce.Out' });
    for (let i = 0; i < 22; i++) this.time.delayedCall(300 + i * 70, () => {
      const s = this.add.sprite(Phaser.Math.Between(30, GAME_W - 30), Phaser.Math.Between(20, 200), 'fx_spark', 0).play('fx-spark').setBlendMode(Phaser.BlendModes.ADD);
      s.once('animationcomplete', () => s.destroy());
    });
  }
}
