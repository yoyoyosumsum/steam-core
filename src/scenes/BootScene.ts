import Phaser from 'phaser';
import { FONT, SCENES, type SceneKey } from '../config';
import { buildTextures, preloadOverrides } from '../gfx/registry';
import { createAnims } from '../gfx/anims';
import { state } from '../core/gameState';
import jpUrl from '../assets/fonts/dotgothic16-japanese-400-normal.woff2?url';
import latinUrl from '../assets/fonts/dotgothic16-latin-400-normal.woff2?url';

async function loadFonts(): Promise<void> {
  const faces = [
    new FontFace(FONT, `url(${jpUrl})`),
    new FontFace(FONT, `url(${latinUrl})`, { unicodeRange: 'U+0000-00FF' }),
  ];
  await Promise.all(faces.map(async (f) => { document.fonts.add(await f.load()); }));
}

export class BootScene extends Phaser.Scene {
  constructor() { super(SCENES.boot); }
  preload(): void { preloadOverrides(this); }
  create(): void {
    buildTextures(this);
    createAnims(this);
    // フォントが読めなくても止めない（OSのフォントで代用）
    void Promise.race([loadFonts().catch((e) => console.warn('font', e)), new Promise((r) => setTimeout(r, 4000))]).then(() => {
      // 開発用: ?scene=Puzzle&npcId=clock&question=1 のように直接起動できる
      const q = new URLSearchParams(location.search);
      const key = q.get('scene') as SceneKey | null;
      if (key && Object.values(SCENES).includes(key)) {
        state.load();
        const data: Record<string, unknown> = {};
        q.forEach((v, k) => { if (k !== 'scene') data[k] = v === 'true' ? true : v === 'false' ? false : /^\d+$/.test(v) ? Number(v) : v; });
        this.scene.start(key, data);
      } else this.scene.start(SCENES.title);
    });
  }
}
