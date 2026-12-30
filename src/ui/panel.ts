import Phaser from 'phaser';

export type PanelStyle = 'dialog' | 'brass' | 'dark';
/** UIの箱。dialog=黒地に白枠(UNDERTALE風) / brass=真鍮の機械枠 / dark=半透明の下敷き */
export function drawPanel(g: Phaser.GameObjects.Graphics, x: number, y: number, w: number, h: number, style: PanelStyle): void {
  if (style === 'dark') {
    g.fillStyle(0x17131a, 0.82).fillRect(x, y, w, h);
    g.fillStyle(0x5a5a68, 1).fillRect(x, y, w, 2).fillRect(x, y + h - 2, w, 2).fillRect(x, y, 2, h).fillRect(x + w - 2, y, 2, h);
    return;
  }
  if (style === 'dialog') {
    g.fillStyle(0x17131a, 1).fillRect(x, y, w, h);
    g.fillStyle(0xf8efd8, 1).fillRect(x + 2, y + 2, w - 4, h - 4);
    g.fillStyle(0x0b0a0d, 1).fillRect(x + 6, y + 6, w - 12, h - 12);
    return;
  }
  g.fillStyle(0x17131a, 1).fillRect(x, y, w, h);
  g.fillStyle(0xa3762c, 1).fillRect(x + 2, y + 2, w - 4, h - 4);
  g.fillStyle(0xf7dc86, 1).fillRect(x + 2, y + 2, w - 4, 2).fillRect(x + 2, y + 2, 2, h - 4);
  g.fillStyle(0x6b4a1e, 1).fillRect(x + 2, y + h - 4, w - 4, 2).fillRect(x + w - 4, y + 2, 2, h - 4);
  g.fillStyle(0x241e26, 1).fillRect(x + 8, y + 8, w - 16, h - 16);
  g.fillStyle(0x17131a, 1).fillRect(x + 8, y + 8, w - 16, 2).fillRect(x + 8, y + 8, 2, h - 16);
  // 四隅のリベット
  for (const [cx, cy] of [[x + 4, y + 4], [x + w - 8, y + 4], [x + 4, y + h - 8], [x + w - 8, y + h - 8]]) {
    g.fillStyle(0xf7dc86, 1).fillRect(cx, cy, 4, 4);
    g.fillStyle(0x6b4a1e, 1).fillRect(cx + 2, cy + 2, 2, 2);
  }
}
export function panel(scene: Phaser.Scene, x: number, y: number, w: number, h: number, style: PanelStyle): Phaser.GameObjects.Graphics {
  const g = scene.add.graphics();
  drawPanel(g, x, y, w, h, style);
  return g;
}
