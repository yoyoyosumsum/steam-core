import Phaser from 'phaser';
import { drawPanel } from '../../ui/panel';
import { text } from '../../ui/text';
import { input } from '../../systems/input';

const X = 6;
const W = 112;

/** 画面左の計器盤: 残り時間・一致数・自分のHP・操作ガイド */
export class BossHud {
  /** フェード用に、置いたものをまとめて持つ */
  readonly objects: (Phaser.GameObjects.Graphics | Phaser.GameObjects.Text | Phaser.GameObjects.Container)[];
  private g: Phaser.GameObjects.Graphics;
  private timeLabel: Phaser.GameObjects.Text;
  private timeBig: Phaser.GameObjects.Text;
  private timeSmall: Phaser.GameObjects.Text;
  private midLabel: Phaser.GameObjects.Text;
  private midValue: Phaser.GameObjects.Text;
  private midSub: Phaser.GameObjects.Text;
  private hpText: Phaser.GameObjects.Text;
  private help: Phaser.GameObjects.Text;
  private legend: Phaser.GameObjects.Container;
  private hpShown: number;
  private hpFlash = 0;
  private t = 0;

  mode: 'attack' | 'defense' = 'attack';
  timeMs = 0;
  turnMs = 1;
  match = { matched: 0, total: 1, perfect: false };
  power = 0;
  bonusMs = 0;
  hp: number;
  /** 時間を強調しない（ターンの合間） */
  idle = true;

  constructor(private scene: Phaser.Scene, private hpMax: number) {
    this.hp = this.hpShown = hpMax;
    const d = 31;
    this.g = scene.add.graphics().setDepth(30);
    this.timeLabel = text(scene, X + 10, 58, 'のこり', { color: '#b4b5b8' }).setDepth(d);
    this.timeBig = text(scene, X + 64, 74, '', { size: 48, origin: [0.5, 0] }).setDepth(d);
    this.timeSmall = text(scene, X + 88, 100, '').setDepth(d);
    this.midLabel = text(scene, X + 10, 144, '一致', { color: '#b4b5b8' }).setDepth(d);
    this.midValue = text(scene, X + W - 10, 144, '', { origin: [1, 0] }).setDepth(d);
    this.midSub = text(scene, X + 10, 184, '').setDepth(d);
    const hpLabel = text(scene, X + 10, 222, 'HP', { color: '#b4b5b8' }).setDepth(d);
    this.hpText = text(scene, X + W - 10, 222, '', { origin: [1, 0] }).setDepth(d);
    this.help = text(scene, X + 10, 276, '', { lineSpacing: 6 }).setDepth(d);
    const row = (i: number, key: string, str: string, color: string) => [
      scene.add.image(X + 18, 290 + i * 24, key, 0), text(scene, X + 32, 281 + i * 24, str, { color }),
    ];
    this.legend = scene.add.container(0, 0, [
      ...row(0, 'bullet_steam', 'うける', '#f8efd8'), ...row(1, 'bullet_volt', 'よける', '#ff9350'), ...row(2, 'bullet_cool', 'ひろう', '#7fd0e2'),
    ]).setDepth(d).setVisible(false);
    this.objects = [this.g, this.timeLabel, this.timeBig, this.timeSmall, this.midLabel, this.midValue, this.midSub, hpLabel, this.hpText, this.help, this.legend];
  }

  hurt(): void { this.hpFlash = 300; }

  update(dt: number): void {
    this.t += dt;
    this.hpFlash = Math.max(0, this.hpFlash - dt);
    this.hpShown += (this.hp - this.hpShown) * (1 - Math.exp(-dt / 70));
    if (Math.abs(this.hp - this.hpShown) < 0.5) this.hpShown = this.hp;
    const g = this.g.clear();
    const even = (v: number) => Math.max(0, Math.round(v / 2) * 2);
    const attack = this.mode === 'attack';

    // 残り時間
    const sec = this.timeMs / 1000;
    const hurry = attack && !this.idle && sec <= 5;
    const blink = hurry && Math.floor(this.t / 125) % 2 === 0;
    drawPanel(g, X, 50, W, 82, 'dark');
    if (hurry) g.fillStyle(0xc9262b, blink ? 0.75 : 0.35).fillRect(X + 2, 52, W - 4, 78);
    const c = hurry ? (blink ? '#ffffff' : '#ffe08a') : attack ? '#f8efd8' : '#b9f0f5';
    const whole = String(Math.floor(sec));
    if (this.timeBig.text !== whole) this.timeBig.setText(whole);
    this.timeBig.setColor(c).setX(X + 50);
    this.timeSmall.setText(`.${Math.floor((sec * 10) % 10)}`).setColor(c).setX(Math.round(this.timeBig.x + this.timeBig.width / 2 - 2));
    this.timeBig.setScale(1);
    const tw = W - 20;
    g.fillStyle(0x17131a, 1).fillRect(X + 10, 120, tw, 6);
    g.fillStyle(hurry ? 0xff4b3a : attack ? 0xd9a741 : 0x7fd0e2, 1).fillRect(X + 10, 120, even(tw * Math.min(1, this.timeMs / this.turnMs)), 6);

    // 一致数 / 冷却ボーナス
    drawPanel(g, X, 136, W, 72, 'dark');
    g.fillStyle(0x17131a, 1).fillRect(X + 10, 168, tw, 10);
    if (attack) {
      const { matched, total, perfect } = this.match;
      const hot = perfect && Math.floor(this.t / 110) % 2 === 0;
      this.midLabel.setText('一致');
      this.midValue.setText(`${matched}/${total}`).setColor(perfect ? (hot ? '#ffffff' : '#ffe08a') : '#f8efd8');
      g.fillStyle(perfect ? (hot ? 0xffffff : 0xffe08a) : 0x9be07a, 1).fillRect(X + 10, 168, even((tw * matched) / total), 10);
      this.midSub.setText(`威力 ${this.power}`).setColor(perfect ? '#ff9350' : '#b4b5b8');
    } else {
      this.midLabel.setText('冷却');
      this.midValue.setText(`+${(this.bonusMs / 1000).toFixed(1)}`).setColor('#b9f0f5');
      g.fillStyle(0x7fd0e2, 1).fillRect(X + 10, 168, even(tw * Math.min(1, this.bonusMs / 6000)), 10);
      this.midSub.setText('次の攻撃へ').setColor('#b4b5b8');
    }

    // 自分のHP
    drawPanel(g, X, 212, W, 50, 'dark');
    const low = this.hpShown / this.hpMax <= 0.3;
    if (this.hpFlash > 0) g.fillStyle(0xff4b3a, 0.7).fillRect(X + 2, 214, W - 4, 46);
    g.fillStyle(0x17131a, 1).fillRect(X + 10, 244, tw, 10);
    g.fillStyle(low ? 0xff4b3a : 0x9be07a, 1).fillRect(X + 10, 244, even((tw * this.hpShown) / this.hpMax), 10);
    this.hpText.setText(String(Math.round(this.hpShown))).setColor(low ? '#ff9350' : '#f8efd8');

    // 操作
    drawPanel(g, X, 266, W, 88, 'dark');
    this.legend.setVisible(!attack);
    this.help.setVisible(attack);
    if (attack) {
      const ready = this.match.matched > 0;
      this.help.setText(`${input.label('a')} ${input.label('b')} 回転\n↑ 落とす\n${input.label('y')} 放出`).setColor(ready ? '#f8efd8' : '#b4b5b8');
    }
  }
}
