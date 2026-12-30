// はじめからの導線と、コア不足の足止め
import { NPCS } from '../../src/data/npcs';
import { advanceUntil, challenge, expect, openWith, probe, save, scene, solveNpc, tap, test, waitProbe, waitScene, walkTo } from './helpers';

test('はじめから→オープニング→門番まで歩く→3問を解く→修理完了→街', async ({ page }) => {
  await openWith(page, '');
  await waitScene(page, 'Title');
  const title = await probe(page);
  expect(title.menu.length).toBeGreaterThan(0);
  await advanceUntil(page, (p) => p.scene === 'Town');
  await advanceUntil(page, (p) => p.scene === 'Town' && !p.busy, { timeout: 60_000 });

  await walkTo(page, 'boiler');
  await challenge(page);
  expect((await probe(page)).npcId).toBe('boiler');
  expect((await probe(page)).question).toBe(0);
  await solveNpc(page, NPCS.boiler.questions);

  expect((await probe(page)).repaired).toContain('boiler');
  expect(await save(page)).toMatchObject({ repairedNpcs: ['boiler'], unlockedCores: ['CORE_1', 'CORE_2'] });
});

test('コアが足りないNPCには挑めず「まだコアが足りていないようだ」と出る', async ({ page }) => {
  await openWith(page, '?scene=Town&warpTo=spark', { repairedNpcs: ['boiler'], unlockedCores: ['CORE_1', 'CORE_2'] });
  await waitScene(page, 'Town');
  await waitProbe(page, (p) => !p.busy && p.near === 'spark');
  const seen: string[] = [];
  await tap(page, 'KeyX');
  for (let i = 0; i < 60; i++) {
    // 会話箱の文字は Phaser の Text に入っている
    seen.push(...await page.evaluate(() => {
      const s = window.__GAME__.game.scene.getScene('Town');
      const out: string[] = [];
      const walk = (list: any[]) => list.forEach((o) => { if (o.type === 'Text' && o.visible) out.push(o.text); if (o.list) walk(o.list); });
      walk(s.children.list as any[]);
      return out;
    }));
    if (!(await probe(page)).busy) break;
    await tap(page, 'KeyX');
    await page.waitForTimeout(40);
  }
  expect(seen.join('\n').replace(/\s/g, '')).toContain('まだコアが足りていないようだ');
  expect(await scene(page)).toBe('Town');
  expect((await probe(page)).busy).toBe(false);
});

test('つづきから: セーブした進行で街に戻れる', async ({ page }) => {
  await openWith(page, '', { repairedNpcs: ['boiler', 'valve'], unlockedCores: ['CORE_1', 'CORE_2', 'CORE_3'] });
  await waitScene(page, 'Title');
  const { menu } = await probe(page);
  const want = (menu as string[]).findIndex((m) => m.includes('つづき'));
  expect(want).toBeGreaterThanOrEqual(0);
  for (let i = 0; i < 6 && (await probe(page)).index !== want; i++) await tap(page, 'ArrowDown');
  expect((await probe(page)).index).toBe(want);
  await advanceUntil(page, (p) => p.scene === 'Town' && !p.busy);
  expect([...(await probe(page)).repaired].sort()).toEqual(['boiler', 'valve']);
});

test('全員直すと街の奥でボスに挑め、導入会話を経て攻撃ターンが始まる', async ({ page }) => {
  await openWith(page, '?scene=Town&warpTo=boss', { repairedNpcs: ['boiler', 'valve', 'spark', 'clock', 'furnace'], unlockedCores: ['CORE_1', 'CORE_2', 'CORE_3', 'CORE_4'] });
  await waitScene(page, 'Town');
  await advanceUntil(page, (p) => p.scene === 'Boss', { timeout: 60_000 });
  expect((await probe(page)).state).toBe('intro');
  await advanceUntil(page, (p) => p.state === 'attack' && p.canAct, { timeout: 60_000 });
  expect(await probe(page)).toMatchObject({ bossHp: 320, playerHp: 100, blueprint: 0 });
});

test('まだ直していないNPCがいる間は、ボス戦に入れない', async ({ page }) => {
  await openWith(page, '?scene=Town&warpTo=boss', { repairedNpcs: ['boiler', 'valve', 'spark', 'clock'], unlockedCores: ['CORE_1', 'CORE_2', 'CORE_3', 'CORE_4'] });
  await waitScene(page, 'Town');
  for (let i = 0; i < 25; i++) { await tap(page, 'KeyX'); await page.waitForTimeout(120); }
  expect(await scene(page)).toBe('Town');
});
