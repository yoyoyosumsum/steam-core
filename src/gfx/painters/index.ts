import type { Painter } from '../pixelCanvas';
import { blockPainters } from './blocks';
import { hero } from './hero';
import { bgPainters } from './backgrounds';
import { fxPainters } from './fx';
import { npcPainters } from './npcs';
import { bossPainters } from './boss';
import { facePainters } from './faces';

/** TEX のキー → 描画関数。無いキーは仮の色ブロックになる */
export const corePainters: Record<string, Painter> = { ...blockPainters, hero, ...npcPainters, ...facePainters, ...bossPainters, ...fxPainters, ...bgPainters };
