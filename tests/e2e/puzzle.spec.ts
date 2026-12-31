// 通常戦の画面だけを直接起動し、全18問が本当にキー操作で解けることと、画面固有の操作を確かめる
import { NPCS, NPC_IDS } from '../../src/data/npcs';
import { advanceUntil, expect, openWith, playSolution, playStep, probe, setDebug, tap, test, waitProbe, waitScene } from './helpers';

for (const id of NPC_IDS) {
  test(`${NPCS[id].name}の3問をキー操作で解ける`, async ({ page }) => {
    await openWith(page, `?scene=Puzzle&npcId=${id}`, {});
    await setDebug(page, { fastText: true });
    await waitScene(page, 'Puzzle');
    for (const [i, q] of NPCS[id].questions.entries()) {
      await page.waitForFunction((n) => (window.__GAME__.probe as any).question === n, i, { timeout: 20_000 });
      await advanceUntil(page, (p) => p.canAct);
      expect((await probe(page)).deck).toEqual(q.deck);
      await playSolution(page, q.solution);
    }
    await page.waitForFunction(() => window.__GAME__.game.scene.isActive('Town'), null, { timeout: 20_000 });
  });
}

test('A/D・Shift・Q/E でも操作でき、壁で止まる', async ({ page }) => {
  await openWith(page, '?scene=Puzzle&npcId=spark', {});
  await advanceUntil(page, (p) => p.canAct);
  while ((await probe(page)).rot !== 0) await tap(page, 'KeyX');
  await tap(page, 'ShiftLeft');
  expect((await probe(page)).rot).toBe(3);
  await tap(page, 'Enter');
  expect((await probe(page)).rot).toBe(0);
  for (const want of [1, 0, 0]) { await tap(page, 'KeyA'); expect((await probe(page)).x).toBe(want); }
  await page.keyboard.down('KeyD'); // 押しっぱなしで端まで
  await waitProbe(page, (p) => p.x === 4, 3000);
  await page.keyboard.up('KeyD');
  await tap(page, 'KeyQ');
  expect((await probe(page)).slot).toBe(2);
  await tap(page, 'KeyE');
  expect((await probe(page)).slot).toBe(0);
});

test('置き間違えてもクリアにならず、Rでその問題だけやり直せる', async ({ page }) => {
  await openWith(page, '?scene=Puzzle&npcId=valve&question=1', {});
  await advanceUntil(page, (p) => p.canAct);
  await playStep(page, ['CORE_1', 0, 1]);
  await playStep(page, ['CORE_2', 0, 3]);
  await waitProbe(page, (p) => p.canAct && p.pieces === 2);
  await tap(page, 'KeyR');
  await waitProbe(page, (p) => p.canAct && p.pieces === 0);
  expect(await probe(page)).toMatchObject({ question: 1, retriesLeft: NPCS.valve.maxRetries - 1, state: 'playing' });
  await playSolution(page, NPCS.valve.questions[1].solution);
  await waitProbe(page, (p) => p.question === 2, 20_000);
});

test('ポーズ中は時間が止まる', async ({ page }) => {
  await openWith(page, '?scene=Puzzle&npcId=boiler', {});
  await advanceUntil(page, (p) => p.canAct);
  await tap(page, 'Escape');
  await waitProbe(page, (p) => p.state === 'paused');
  const y = (await probe(page)).y;
  await page.waitForTimeout(1600);
  expect((await probe(page)).y).toBe(y);
  await tap(page, 'Escape');
  await waitProbe(page, (p) => p.state === 'playing');
});

test('積み上がったら自動では失敗せず、やり直しを待つ', async ({ page }) => {
  await openWith(page, '?scene=Puzzle&npcId=boiler', {});
  await advanceUntil(page, (p) => p.canAct);
  for (let i = 0; i < 40; i++) {
    const p = await probe(page);
    if (p.board[0] === '......' ? false : !p.canAct) break;
    if (!p.canAct) { await page.waitForTimeout(80); continue; }
    if (p.x % 2) await tap(page, 'ArrowLeft');
    await tap(page, 'ArrowUp');
    await page.waitForTimeout(120);
  }
  const p = await probe(page);
  expect(p.canAct).toBe(false);
  expect(p.state).toBe('playing');
  await tap(page, 'KeyR');
  await waitProbe(page, (q) => q.canAct && q.pieces === 0);
});
