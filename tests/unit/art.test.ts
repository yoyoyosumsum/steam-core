// 宣言したテクスチャすべてに描画関数があること（無いキーは仮の色ブロックで表示されてしまう）
import { expect, it } from 'vitest';
import { TEX } from '../../src/gfx/contract';
import { corePainters } from '../../src/gfx/painters/index';
import { TOWN_TEX, townPainters } from '../../src/gfx/townTextures';

it('共通テクスチャに描き忘れが無い', () => {
  expect(Object.keys(TEX).filter((k) => !corePainters[k])).toEqual([]);
});
it('街テクスチャに描き忘れが無い', () => {
  expect(Object.keys(TOWN_TEX).length).toBeGreaterThan(0);
  expect(Object.keys(TOWN_TEX).filter((k) => !townPainters[k])).toEqual([]);
});
it('ドットの大きさ(2px)で割り切れるサイズだけを使う', () => {
  for (const [k, d] of Object.entries({ ...TEX, ...TOWN_TEX })) expect([k, d.w % 2, d.h % 2]).toEqual([k, 0, 0]);
});
