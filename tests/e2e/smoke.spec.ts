// 全シーンがエラーゼロで立ち上がること。エラー検出は helpers の noErrors が全テストで行う
import { expect, openWith, probe, test, waitScene, type Seed } from './helpers';

const ALL: Seed = { repairedNpcs: ['lantern', 'boiler', 'valve', 'spark', 'clock', 'furnace'], unlockedCores: ['CORE_1', 'CORE_2', 'CORE_3', 'CORE_4'] };
const SCREENS: [string, string, Seed?][] = [
  ['タイトル', ''],
  ['地下の小部屋（最初）', '?scene=Town&warpTo=start', {}],
  ['L字の通路', '?scene=Town&warpTo=lantern', {}],
  ['縦の通路', '?scene=Town', { area: 'shaft', playerPos: { x: 320, y: 300 } }],
  ['街（最初）', '?scene=Town', {}],
  ['街（全員修理後）', '?scene=Town&warpTo=boss', ALL],
  ['通常戦', '?scene=Puzzle&npcId=furnace&question=2', ALL],
  ['ボス攻撃ターン', '?scene=Boss&bossId=giant&skipIntro=true', ALL],
  ['ボス守備ターン', '?scene=Boss&bossId=giant&skipIntro=true&startPhase=defense', ALL],
  ['エンディング', '?scene=Ending', { ...ALL, bossCleared: true }],
];
for (const [name, query, seed] of SCREENS) {
  test(`${name}がエラーなく表示され、動き続ける`, async ({ page }) => {
    await openWith(page, query, seed);
    const want = new URLSearchParams(query).get('scene') ?? 'Title';
    await waitScene(page, want);
    const f = await page.evaluate(() => window.__GAME__.frame);
    await page.waitForTimeout(2500);
    expect(await page.evaluate(() => window.__GAME__.frame)).toBeGreaterThan(f + 10);
    expect((await probe(page)).scene).toBe(want);
  });
}
