import type { Painter } from '../pixelCanvas';

/** TEX のキー → 描画関数。無いキーは仮の色ブロックになる */
export const corePainters: Record<string, Painter> = {};
