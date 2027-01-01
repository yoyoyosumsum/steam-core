// はじめからの導線と、モジュール不足の足止め
import { NPCS } from '../../src/data/npcs';
import { walkTo } from './field';
import { advanceUntil, challenge, expect, openWith, playStep, probe, save, SAVE_KEY, scene, solveNpc, tap, test, texts, waitProbe, waitReady, waitScene, walkOut, walkPath } from './helpers';

test('はじめから→小部屋で目覚める→L字の通路の灯り番を直す→縦の通路→街の門番', async ({ page }) => {
  await openWith(page, '');
  await waitScene(page, 'Title');
  const title = await probe(page);
  expect(title.menu.length).toBeGreaterThan(0);
  await advanceUntil(page, (p) => p.scene === 'Town');
  await advanceUntil(page, (p) => p.scene === 'Town' && !p.busy, { timeout: 60_000 });

  expect((await probe(page)).area).toBe('cellar');
  await walkOut(page, 'bend');
  await walkPath(page, 'lantern');
  await challenge(page);
  expect(await probe(page)).toMatchObject({ npcId: 'lantern', question: 0 });
  await solveNpc(page, NPCS.lantern.questions);
  expect((await probe(page)).repaired).toEqual(['lantern']);
  expect(await save(page)).toMatchObject({ area: 'bend', repairedNpcs: ['lantern'], unlockedCores: ['CORE_1', 'CORE_2'], seen: ['lantern', 'screen', 'solid', 'switch'] });

  await walkOut(page, 'shaft');
  await walkOut(page, 'town');
  await advanceUntil(page, (p) => !p.busy);
  await walkPath(page, 'boiler');
  await challenge(page);
  expect((await probe(page)).npcId).toBe('boiler');
});

test('通路は来た道も戻れ、読み込み直しても同じ場所から続く', async ({ page }) => {
  await openWith(page, '?scene=Town&warpTo=gate', { seen: ['lantern', 'town'] });
  for (const to of ['shaft', 'bend', 'cellar', 'bend', 'shaft']) await walkOut(page, to);
  const before = await probe(page);
  await page.goto('./?scene=Town');
  await waitReady(page);
  expect((await probe(page)).area).toBe('shaft');
  expect(Math.hypot((await probe(page)).player.x - before.player.x, (await probe(page)).player.y - before.player.y)).toBeLessThan(40);
});

test('灯り番に気づかず先へ行こうとすると、いちどだけ いびきが聞こえる', async ({ page }) => {
  await openWith(page, '?scene=Town', { area: 'bend', playerPos: { x: 416, y: 60 }, introSeen: true });
  await page.keyboard.down('ArrowUp');
  await waitProbe(page, (p) => p.busy);
  await page.keyboard.up('ArrowUp');
  await tap(page, 'KeyX');
  expect(await texts(page, 'Town')).toContain('ぐう');
  await advanceUntil(page, (p) => !p.busy);
  expect((await probe(page)).area).toBe('bend');
  await walkOut(page, 'shaft');
});

test('灯り番を飛ばして門番に話しかけると、モジュールが足りない', async ({ page }) => {
  await openWith(page, '?scene=Town&warpTo=boiler', {});
  await waitProbe(page, (p) => p.near === 'boiler');
  for (let i = 0; i < 25; i++) { await tap(page, 'KeyX'); await page.waitForTimeout(60); }
  expect(await scene(page)).toBe('Town');
});

test('置き間違えると、やり直しかたを教わる。教わるのは一度だけで、ほかの相手は何も言わない', async ({ page }) => {
  await openWith(page, '?scene=Puzzle&npcId=lantern', { area: 'bend' });
  await advanceUntil(page, (p) => p.practice === 'move');
  // 手本のあいだ、ツモは落ちてこない。求められていない操作も受けつけない
  await page.waitForTimeout(1500);
  await tap(page, 'ArrowUp');
  expect(await probe(page)).toMatchObject({ y: 0, pieces: 0, practice: 'move', canAct: false });
  await advanceUntil(page, (p) => p.canAct);
  await playStep(page, ['CORE_1', 0, 0]);
  await waitProbe(page, (p) => p.dialog);
  await advanceUntil(page, (p) => p.practice === 'retry');
  expect(await texts(page, 'Puzzle')).toContain('Rでやり直す');
  await tap(page, 'KeyR');
  await waitProbe(page, (p) => p.canAct && p.pieces === 0);
  expect(await probe(page)).toMatchObject({ question: 0, retriesLeft: NPCS.lantern.maxRetries - 1, state: 'playing', stuck: false });
  // 二度目は手を止めさせず、ひとことだけ
  await playStep(page, ['CORE_1', 0, 0]);
  await waitProbe(page, (p) => p.stuck && p.canAct);
  expect(await texts(page, 'Puzzle')).toContain('Rでやり直せるぞい');
  await tap(page, 'KeyR');
  await waitProbe(page, (p) => p.pieces === 0 && !p.stuck);

  await page.goto('./?scene=Puzzle&npcId=boiler');
  await waitReady(page);
  await advanceUntil(page, (p) => p.canAct);
  await playStep(page, ['CORE_1', 0, 0]);
  await page.waitForTimeout(700);
  expect(await probe(page)).toMatchObject({ stuck: false, dialog: false, state: 'playing' });
});

test('街が1枚だったころのセーブからでも、直した続きから遊べる', async ({ page }) => {
  await page.addInitScript(([k, raw]) => localStorage.setItem(k, raw), [SAVE_KEY, JSON.stringify({ version: 1, unlockedCores: ['CORE_1', 'CORE_2'], repairedNpcs: ['boiler'], bossCleared: false, introSeen: true, playerPos: { x: 733, y: 798 }, playMs: 5, retries: 1 })] as const);
  await openWith(page, '?scene=Town');
  // そのころの立ち位置は、いまの街には無い。街の入口から、開いた門をくぐって先へ進める
  await waitProbe(page, (p) => p.area === 'town' && p.gateOpen && !p.busy);
  expect([...(await probe(page)).repaired].sort()).toEqual(['boiler', 'lantern']);
  await walkTo(page, 31.5, 31);
});

test('モジュールが足りないNPCには挑めず「まだモジュールが足りていないようだ」と出る', async ({ page }) => {
  await openWith(page, '?scene=Town&warpTo=spark', { repairedNpcs: ['lantern'], unlockedCores: ['CORE_1', 'CORE_2'] });
  await waitScene(page, 'Town');
  await waitProbe(page, (p) => !p.busy && p.near === 'spark');
  const seen: string[] = [];
  await tap(page, 'KeyX');
  for (let i = 0; i < 60; i++) {
    seen.push(await texts(page, 'Town'));
    if (!(await probe(page)).busy) break;
    await tap(page, 'KeyX');
    await page.waitForTimeout(40);
  }
  expect(seen.join('\n')).toContain('まだモジュールが足りていないようだ');
  expect(await scene(page)).toBe('Town');
  expect((await probe(page)).busy).toBe(false);
});

test('つづきから: セーブした進行で街に戻れる', async ({ page }) => {
  await openWith(page, '', { repairedNpcs: ['lantern', 'boiler'], unlockedCores: ['CORE_1', 'CORE_2', 'CORE_3'] });
  await waitScene(page, 'Title');
  const { menu } = await probe(page);
  const want = (menu as string[]).findIndex((m) => m.includes('つづき'));
  expect(want).toBeGreaterThanOrEqual(0);
  for (let i = 0; i < 6 && (await probe(page)).index !== want; i++) await tap(page, 'ArrowDown');
  expect((await probe(page)).index).toBe(want);
  await advanceUntil(page, (p) => p.scene === 'Town' && !p.busy);
  expect([...(await probe(page)).repaired].sort()).toEqual(['boiler', 'lantern']);
});

test('全員直すと大ボイラーの間でボスに挑め、導入会話を経て攻撃ターンが始まる', async ({ page }) => {
  await openWith(page, '?scene=Town&warpTo=boss', { repairedNpcs: ['lantern', 'boiler', 'valve', 'spark', 'clock', 'furnace'], unlockedCores: ['CORE_1', 'CORE_2', 'CORE_3', 'CORE_4'] });
  await waitScene(page, 'Town');
  await advanceUntil(page, (p) => p.scene === 'Boss', { timeout: 60_000 });
  expect((await probe(page)).state).toBe('intro');
  await advanceUntil(page, (p) => p.state === 'attack' && p.canAct, { timeout: 60_000 });
  expect(await probe(page)).toMatchObject({ bossHp: 320, playerHp: 100, blueprint: 0 });
});

test('まだ直していないNPCがいる間は、機関車が動かず、ボス戦に入れない', async ({ page }) => {
  await openWith(page, '?scene=Town&warpTo=loco', { repairedNpcs: ['lantern', 'boiler', 'valve', 'spark', 'clock'], unlockedCores: ['CORE_1', 'CORE_2', 'CORE_3', 'CORE_4'] });
  await waitScene(page, 'Town');
  await walkTo(page, 9, 34.4);
  await tap(page, 'ArrowUp');
  const seen: string[] = [];
  for (let i = 0; i < 25; i++) { await tap(page, 'KeyX'); await page.waitForTimeout(120); seen.push(await texts(page, 'Town')); }
  expect(seen.join('\n')).toContain('釜');
  expect(await probe(page)).toMatchObject({ scene: 'Town', area: 'town', choosing: false });
});
