// 全シーンがエラーゼロで立ち上がること。エラー検出は helpers の noErrors が全テストで行う
import { expect, openWith, probe, test, waitScene, type Seed } from './helpers';

const ALL: Seed = { repairedNpcs: ['lantern', 'boiler', 'valve', 'spark', 'clock', 'furnace'], unlockedCores: ['CORE_1', 'CORE_2', 'CORE_3', 'CORE_4'] };
const SCREENS: [string, string, Seed?][] = [
  ['タイトル', ''],
  ['地下の小部屋（最初）', '?scene=Town&warpTo=start', {}],
  ['L字の通路', '?scene=Town&warpTo=lantern', {}],
  ['縦の通路', '?scene=Town', { area: 'shaft', playerPos: { x: 320, y: 300 } }],
  ['門前広場（最初）', '?scene=Town', {}],
  ['汽車の広場', '?scene=Town&warpTo=station', { repairedNpcs: ['lantern', 'boiler'] }],
  ['バルブ広場', '?scene=Town&warpTo=valve', { repairedNpcs: ['lantern', 'boiler'] }],
  ['時計塔', '?scene=Town&warpTo=tower', { repairedNpcs: ['lantern', 'boiler', 'valve'] }],
  ['配電街', '?scene=Town&warpTo=alley', { repairedNpcs: ['lantern', 'boiler', 'valve'] }],
  ['溶鉱炉', '?scene=Town&warpTo=foundry', { repairedNpcs: ['lantern', 'boiler', 'valve'] }],
  ['時計塔への廊下', '?scene=Town&warpTo=wayTower', { repairedNpcs: ['lantern', 'boiler', 'valve'] }],
  ['配電街への廊下', '?scene=Town&warpTo=wayAlley', { repairedNpcs: ['lantern', 'boiler', 'valve'] }],
  ['溶鉱炉への廊下', '?scene=Town&warpTo=wayFoundry', { repairedNpcs: ['lantern', 'boiler', 'valve'] }],
  ['溶鉱炉への廊下（修理後）', '?scene=Town&warpTo=wayFoundry', ALL],
  ['時計塔（修理後）', '?scene=Town&warpTo=clock', ALL],
  ['配電街（修理後）', '?scene=Town&warpTo=spark', ALL],
  ['溶鉱炉（修理後）', '?scene=Town&warpTo=furnace', ALL],
  ['機関車のそば（全員修理後）', '?scene=Town&warpTo=loco', ALL],
  ['大ボイラーの間', '?scene=Town&warpTo=boss', ALL],
  ['クリア後の街', '?scene=Town&warpTo=loco', { ...ALL, bossCleared: true }],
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
