import Phaser from 'phaser';
import { PX } from '../config';
import { TEX, type TexDef } from './contract';
import { PixelCanvas, type Painter } from './pixelCanvas';
import { corePainters } from './painters/index';
import { TOWN_TEX, townPainters } from './townTextures';

const overrides = import.meta.glob('../assets/sprites/*.png', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;
export const ALL_TEX: Record<string, TexDef> = { ...TEX, ...TOWN_TEX };
const painters: Record<string, Painter> = { ...corePainters, ...townPainters };

const keyOf = (path: string) => path.split('/').pop()!.replace(/\.png$/, '');

/** 差し替え画像があれば読み込む（BootScene.preload から） */
export function preloadOverrides(scene: Phaser.Scene): void {
  for (const [path, url] of Object.entries(overrides)) {
    const key = keyOf(path);
    const d = ALL_TEX[key];
    if (d) scene.load.spritesheet(key, url, { frameWidth: d.w, frameHeight: d.h });
  }
}

/** まだ無いテクスチャをすべてその場で描く（BootScene.create から）。場所の一枚絵は、入るときに描く */
export function buildTextures(scene: Phaser.Scene): void {
  for (const [key, d] of Object.entries(ALL_TEX)) if (!d.late) ensureTexture(scene, key);
}
/** まだ無ければ、いま描く。描いた絵は残るので、2度目からはすぐ使える */
export function ensureTexture(scene: Phaser.Scene, key: string): string {
  if (!scene.textures.exists(key)) bake(scene, key, ALL_TEX[key], painters[key]);
  return key;
}

export function bake(scene: Phaser.Scene, key: string, d: TexDef, paint?: Painter): void {
  const aw = Math.round(d.w / PX);
  const ah = Math.round(d.h / PX);
  const src = document.createElement('canvas');
  src.width = aw * d.frames;
  src.height = ah;
  const sctx = src.getContext('2d')!;
  for (let f = 0; f < d.frames; f++) {
    const p = new PixelCanvas(sctx, f * aw, aw, ah);
    if (paint) paint(p, f); else placeholder(p, key);
  }
  const tex = scene.textures.createCanvas(key, d.w * d.frames, d.h)!;
  const ctx = tex.getContext();
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(src, 0, 0, d.w * d.frames, d.h);
  for (let f = 0; f < d.frames; f++) tex.add(f, 0, f * d.w, 0, d.w, d.h);
  tex.refresh();
}

function placeholder(p: PixelCanvas, key: string): void {
  let h = 0;
  for (const ch of key) h = (h * 31 + ch.charCodeAt(0)) % 360;
  p.rect(0, 0, p.w, p.h, `hsl(${h} 30% 30%)`).box(0, 0, p.w, p.h, `hsl(${h} 60% 60%)`);
}
