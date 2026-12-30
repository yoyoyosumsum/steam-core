import type Phaser from 'phaser';
import { FONT } from '../config';

export interface TextOpts {
  /** 16の倍数だけがドットきっかりに出る */
  size?: 16 | 32 | 48;
  color?: string;
  align?: 'left' | 'center' | 'right';
  origin?: [number, number];
  lineSpacing?: number;
  /** 縁取りの色 */
  outline?: string;
}
/** 全画面共通の文字。ドット文字がにじまないよう整数座標・16px単位で置く */
export function text(scene: Phaser.Scene, x: number, y: number, str: string, o: TextOpts = {}): Phaser.GameObjects.Text {
  const t = scene.add.text(Math.round(x), Math.round(y), str, {
    fontFamily: FONT, fontSize: `${o.size ?? 16}px`, color: o.color ?? '#f8efd8', align: o.align ?? 'left',
    // 日本語の上端が欠けないように余白を取る
    padding: { top: 2, bottom: 2, left: 2, right: 2 },
  });
  t.setLineSpacing(o.lineSpacing ?? 4);
  if (o.outline) t.setStroke(o.outline, 4);
  const [ox, oy] = o.origin ?? [0, 0];
  t.setOrigin(ox, oy);
  return t;
}
