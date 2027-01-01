import type Phaser from 'phaser';
import { GAME_H, GAME_W } from '../../config';
import { CORE_IDS } from '../../data/cores';
import { NPC_IDS } from '../../data/npcs';
import { state } from '../../core/gameState';
import { audio } from '../../audio/index';
import { input } from '../../systems/input';
import { drawPanel, panel } from '../../ui/panel';
import { text } from '../../ui/text';
import { DEPTH } from './world';

/** 画面隅の小さな情報。手持ちモジュールと修理数 */
export class TownHud {
  private root: Phaser.GameObjects.Container;
  private guide: Phaser.GameObjects.Container | null = null;
  private toast: Phaser.GameObjects.Container | null = null;
  constructor(private scene: Phaser.Scene) {
    this.root = scene.add.container(0, 0).setScrollFactor(0).setDepth(DEPTH.hud);
    this.refresh();
  }
  refresh(): void {
    this.root.removeAll(true);
    const s = this.scene;
    const g = s.add.graphics();
    drawPanel(g, 8, 8, 212, 32, 'dark');
    this.root.add(g);
    CORE_IDS.forEach((id, i) => {
      const x = 16 + i * 26;
      if (state.hasCore(id)) this.root.add(s.add.image(x, 14, `coreicon_${id}`).setOrigin(0, 0).setScale(0.5));
      else {
        const b = s.add.graphics();
        b.fillStyle(0x3b3a45, 1).fillRect(x + 1, 15, 18, 18).fillStyle(0x17131a, 1).fillRect(x + 3, 17, 14, 14);
        this.root.add([b, text(s, x + 10, 24, '?', { origin: [0.5, 0.5], color: '#5a5a68' })]);
      }
    });
    this.root.add(text(s, 126, 13, `修理 ${state.repairedCount}/${NPC_IDS.length}`, { color: '#f7dc86' }));
  }
  setVisible(on: boolean): void { this.root.setVisible(on); this.guide?.setVisible(on); this.toast?.setVisible(on); }
  /** 足を止めない、右上のひとこと。読み終わるころに消える。長いときは真ん中あたりの空白で折る */
  note(str: string): void {
    const s = this.scene;
    this.hideGuide();
    this.toast?.destroy();
    const t = text(s, 0, 0, str, { lineSpacing: 4 });
    if (t.width > 380) {
      const cuts = [...str].map((c, i) => (c === ' ' ? i : -1)).filter((i) => i > 0);
      const at = cuts.reduce((m, i) => (Math.abs(i - str.length / 2) < Math.abs(m - str.length / 2) ? i : m), cuts[0]);
      t.setText(`${str.slice(0, at)}\n${str.slice(at + 1)}`);
    }
    const w = Math.ceil(t.width / 2) * 2 + 28;
    const h = t.text.includes('\n') ? 52 : 32;
    const x = GAME_W - 8 - w;
    t.setPosition(x + 14, 14);
    const g = s.add.graphics();
    drawPanel(g, x, 8, w, h, 'dark');
    const box = s.add.container(0, 0, [g, t]).setScrollFactor(0).setDepth(DEPTH.hud);
    this.toast = box;
    s.tweens.add({ targets: box, alpha: 0, delay: 1800 + str.length * 70, duration: 400, onComplete: () => { box.destroy(); if (this.toast === box) this.toast = null; } });
  }
  showGuide(): void {
    const s = this.scene;
    const w = 424;
    const x = Math.round((GAME_W - w) / 2);
    const g = s.add.graphics();
    drawPanel(g, x, GAME_H - 40, w, 30, 'dark');
    const t = text(s, GAME_W / 2, GAME_H - 25, `←↑↓→ あるく　${input.label('run')} はしる　${input.label('a')} はなす・しらべる`, { origin: [0.5, 0.5], align: 'center' });
    this.guide = s.add.container(0, 0, [g, t]).setScrollFactor(0).setDepth(DEPTH.hud);
  }
  hideGuide(): void {
    const g = this.guide;
    if (!g) return;
    this.guide = null;
    this.scene.tweens.add({ targets: g, alpha: 0, duration: 400, onComplete: () => g.destroy() });
  }
}

/** Esc のポーズメニュー */
export class PauseMenu {
  open = false;
  private root: Phaser.GameObjects.Container | null = null;
  private index = 0;
  private items: Phaser.GameObjects.Text[] = [];
  private help = false;
  constructor(private scene: Phaser.Scene, private onTitle: () => void) {}

  show(): void {
    this.open = true;
    this.index = 0;
    audio.sfx('pause');
    this.drawMenu();
  }
  hide(): void {
    this.open = false;
    this.root?.destroy(true);
    this.root = null;
  }
  update(): void {
    if (!this.open) return;
    if (this.help) {
      if (input.anyPressed('a', 'b', 'y', 'start')) { this.help = false; audio.sfx('cancel'); this.drawMenu(); }
      return;
    }
    const mv = (input.repeated('down') ? 1 : 0) - (input.repeated('up') ? 1 : 0);
    if (mv) { this.index = (this.index + mv + 3) % 3; audio.sfx('cursor'); this.paint(); }
    if (input.anyPressed('b', 'start')) { audio.sfx('cancel'); this.hide(); return; }
    if (!input.anyPressed('a', 'y')) return;
    audio.sfx('confirm');
    if (this.index === 0) this.hide();
    else if (this.index === 1) { this.help = true; this.drawHelp(); }
    else { this.hide(); this.onTitle(); }
  }

  private reset(): Phaser.GameObjects.Container {
    this.root?.destroy(true);
    this.root = this.scene.add.container(0, 0).setScrollFactor(0).setDepth(DEPTH.hud + 100);
    this.root.add(this.scene.add.rectangle(0, 0, GAME_W, GAME_H, 0x0b0a0d, 0.6).setOrigin(0, 0));
    return this.root;
  }
  private drawMenu(): void {
    const r = this.reset();
    r.add(panel(this.scene, 220, 96, 200, 156, 'brass'));
    r.add(text(this.scene, 320, 122, 'ひとやすみ', { origin: [0.5, 0.5], color: '#f7dc86' }));
    this.items = ['つづける', '操作説明', 'タイトルへ'].map((s, i) => text(this.scene, 278, 146 + i * 30, s));
    r.add(this.items);
    r.add(text(this.scene, 0, 0, '▶', { color: '#ff4b3a' }).setName('cur'));
    this.paint();
  }
  private paint(): void {
    this.items.forEach((t, i) => t.setColor(i === this.index ? '#ffe08a' : '#f8efd8'));
    (this.root!.getByName('cur') as Phaser.GameObjects.Text).setPosition(254, this.items[this.index].y);
  }
  private drawHelp(): void {
    const r = this.reset();
    r.add(panel(this.scene, 60, 28, 520, 304, 'brass'));
    r.add(text(this.scene, 320, 54, '操作説明', { origin: [0.5, 0.5], color: '#f7dc86' }));
    const rows: [string, string, string][] = [
      ['', 'キーボード', 'パッド'],
      ['あるく / モジュール移動', '← →（↑ ↓）', '十字・スティック'],
      ['はしる', 'Shift 長押し', 'B 長押し'],
      ['はなす・決定 / 右回転', 'X / Enter', 'A'],
      ['もどる / 左回転', 'Z / Shift', 'B'],
      ['モジュールの切りかえ', 'Q　E（1 2 3）', 'L1　R1'],
      ['いっきに落とす', '↑', '十字キー上'],
      ['熱を放出（ボス戦）', 'Space / C', 'Y'],
      ['やり直し', 'R', 'Select'],
      ['音を消す', 'M', ''],
    ];
    rows.forEach(([a, b, c], i) => {
      const y = 74 + i * 23;
      const col = i ? '#f8efd8' : '#85868f';
      r.add([text(this.scene, 84, y, a, { color: '#b9f0f5' }), text(this.scene, 288, y, b, { color: col }), text(this.scene, 432, y, c, { color: col })]);
    });
    r.add(text(this.scene, 320, 312, `${input.label('b')} もどる`, { origin: [0.5, 0.5], color: '#e8a067' }));
  }
}
