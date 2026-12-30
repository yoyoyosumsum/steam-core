import Phaser from 'phaser';
import { FONT, SCENES, type SceneKey } from '../config';
import { buildTextures, preloadOverrides } from '../gfx/registry';
import { createAnims } from '../gfx/anims';
import { state } from '../core/gameState';
// DotGothic16 を 16px でにじまないよう画素に揃えた版（生成: scripts/snap-font.py）
import fontUrl from '../assets/fonts/dotgothic16-snapped.woff2?url';

async function loadFonts(): Promise<void> {
  document.fonts.add(await new FontFace(FONT, `url(${fontUrl})`).load());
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
