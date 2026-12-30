// 各NPCをキー操作だけで解き切る。やり直し上限の扱いもここ
import type { Page } from '@playwright/test';
import { NPCS } from '../../src/data/npcs';
import type { CoreId, NpcId } from '../../src/types';
import { advanceUntil, challenge, expect, openWith, playStep, probe, save, setDebug, solveNpc, tap, test, waitProbe, waitScene } from './helpers';

const CASES: { id: NpcId; before: NpcId[]; cores: CoreId[]; gain: CoreId[] }[] = [
  { id: 'boiler', before: [], cores: ['CORE_1'], gain: ['CORE_2'] },
  { id: 'valve', before: ['boiler'], cores: ['CORE_1', 'CORE_2'], gain: ['CORE_3'] },
  { id: 'spark', before: ['boiler', 'valve'], cores: ['CORE_1', 'CORE_2', 'CORE_3'], gain: ['CORE_4'] },
  { id: 'clock', before: ['boiler', 'valve', 'spark'], cores: ['CORE_1', 'CORE_2', 'CORE_3', 'CORE_4'], gain: [] },
  { id: 'furnace', before: ['boiler', 'valve', 'spark', 'clock'], cores: ['CORE_1', 'CORE_2', 'CORE_3', 'CORE_4'], gain: [] },
];

for (const c of CASES) {
  test(`${NPCS[c.id].name}: 話しかけて3問解くと直り、コアが増える`, async ({ page }) => {
    await openWith(page, `?scene=Town&warpTo=${c.id}`, { repairedNpcs: c.before, unlockedCores: c.cores });
    await setDebug(page, { fastText: true });
    await waitScene(page, 'Town');
    await challenge(page);
    expect((await probe(page)).npcId).toBe(c.id);
    expect((await probe(page)).retriesLeft).toBe(NPCS[c.id].maxRetries);
    await solveNpc(page, NPCS[c.id].questions);
    const s = await save(page);
    expect([...s.repairedNpcs].sort()).toEqual([...c.before, c.id].sort());
    expect(s.unlockedCores).toEqual([...c.cores, ...c.gain]);
  });
}

/** 1手置いてはやり直し、残り0回・1手置いた状態にする */
async function exhaustRetries(page: Page, max: number): Promise<void> {
  for (let left = max; left > 0; left--) {
    await playStep(page, ['CORE_1', 0, 0]);
    expect((await probe(page)).retriesLeft).toBe(left);
    await tap(page, 'KeyR');
    await waitProbe(page, (p) => p.canAct && p.pieces === 0);
  }
  expect((await probe(page)).retriesLeft).toBe(0);
  await playStep(page, ['CORE_1', 0, 0]);
}

test('やり直し上限を超えると街へ戻され、再挑戦は1問目から', async ({ page }) => {
  await openWith(page, '?scene=Town&warpTo=clock', { repairedNpcs: ['boiler', 'valve', 'spark'], unlockedCores: ['CORE_1', 'CORE_2', 'CORE_3', 'CORE_4'] });
  await setDebug(page, { fastText: true });
  await waitScene(page, 'Town');
  await challenge(page);
  await advanceUntil(page, (p) => p.canAct);
  // 1問目は解いて、2問目で使い切る
  for (const step of NPCS.clock.questions[0].solution) await playStep(page, step);
  await advanceUntil(page, (p) => p.question === 1 && p.canAct);
  // まだ何も置いていなければ、Rを押しても回数は減らない
  await tap(page, 'KeyR');
  expect((await probe(page)).retriesLeft).toBe(NPCS.clock.maxRetries);
  await exhaustRetries(page, NPCS.clock.maxRetries);
  // 残り0回: 1度目は警告、2度目で失敗
  await tap(page, 'KeyR');
  expect((await probe(page)).state).toBe('playing');
  await tap(page, 'KeyR');
  await advanceUntil(page, (p) => p.scene === 'Town' && !p.busy);
  expect((await probe(page)).repaired).not.toContain('clock');
  // 再挑戦は1問目・回数も満タン
  await challenge(page);
  await advanceUntil(page, (p) => p.canAct);
  expect(await probe(page)).toMatchObject({ npcId: 'clock', question: 0, retriesLeft: NPCS.clock.maxRetries, pieces: 0 });
});

test('1体目を途中で諦めると、バトル中に解放したコア2は手元に残らない', async ({ page }) => {
  await openWith(page, '?scene=Puzzle&npcId=boiler&question=1', {});
  await advanceUntil(page, (p) => p.canAct);
  for (const step of NPCS.boiler.questions[1].solution) await playStep(page, step);
  await advanceUntil(page, (p) => p.question === 2 && p.canAct);
  expect((await probe(page)).deck).toEqual(['CORE_1', 'CORE_2']);
  // 落下中の切替は向きと位置を保つ
  await tap(page, 'KeyX');
  const a = await probe(page);
  await tap(page, 'KeyE');
  const b = await probe(page);
  expect(b.slot).toBe(1);
  expect([b.rot, b.x]).toEqual([a.rot, a.x]);
  await exhaustRetries(page, NPCS.boiler.maxRetries);
  await tap(page, 'KeyR');
  await tap(page, 'KeyR');
  await advanceUntil(page, (p) => p.scene === 'Town' && !p.busy);
  expect(await page.evaluate(() => window.__GAME__.state.data.unlockedCores)).toEqual(['CORE_1']);
});
