// ボス戦: 高速構築→Y放出→時間切れ→守備→勝敗
import type { Page } from '@playwright/test';
import { BOSSES } from '../../src/data/bosses';
import { advanceUntil, expect, openWith, playStep, probe, setDebug, tap, test, waitProbe, waitScene, type Seed } from './helpers';

const READY: Seed = { repairedNpcs: ['lantern', 'boiler', 'valve', 'spark', 'clock', 'furnace'], unlockedCores: ['CORE_1', 'CORE_2', 'CORE_3', 'CORE_4'] };
const BOSS = BOSSES.giant;
const URL = '?scene=Boss&bossId=giant&skipIntro=true';
const plan = (p: { blueprint: number }) => BOSS.blueprints[p.blueprint % BOSS.blueprints.length].solution;

async function startAttack(page: Page, seed: Seed = READY): Promise<void> {
  await openWith(page, URL, seed);
  await waitScene(page, 'Boss');
  await advanceUntil(page, (p) => p.state === 'attack' && p.canAct);
}

test('設計図を制限時間内にキー操作で組み、Yでパーフェクト放出→即次のお題', async ({ page }) => {
  await startAttack(page);
  expect(await probe(page)).toMatchObject({ bossHp: 320, playerHp: 100, blueprint: 0 });
  for (const step of BOSS.blueprints[0].solution) await playStep(page, step);
  const before = await probe(page);
  expect(before.timeLeftMs, '20秒以内に組めること').toBeGreaterThan(0);
  await tap(page, 'Space');
  await waitProbe(page, (p) => p.bossHp < 320, 3000);
  const after = await probe(page);
  expect(after.bossHp).toBe(320 - 36 * 2 * 2);
  expect(after).toMatchObject({ state: 'attack', pieces: 0, blueprint: 1, deck: BOSS.blueprints[1].deck });
});

test('時間切れで強制放出→守備ターン→また攻撃ターン', async ({ page }) => {
  await startAttack(page);
  // 待っている間に次のツモが積まれてダメージが変わらないよう、自然落下だけ止める
  await setDebug(page, { invincible: true, noGravity: true });
  for (const step of BOSS.blueprints[0].solution.slice(0, 2)) await playStep(page, step);
  await waitProbe(page, (p) => p.state !== 'attack', 40_000);
  await waitProbe(page, (p) => p.bossHp === 320 - 8 * 2, 5000);
  await waitProbe(page, (p) => p.state === 'defense', 15_000);

  // シールドが左右に動き、画面端で止まる
  await page.keyboard.down('ArrowLeft');
  await page.waitForTimeout(900);
  const left = (await probe(page)).shieldX;
  await page.waitForTimeout(200);
  expect((await probe(page)).shieldX).toBeCloseTo(left, 0);
  await page.keyboard.up('ArrowLeft');
  await page.keyboard.down('KeyD');
  await page.waitForTimeout(500);
  await page.keyboard.up('KeyD');
  expect((await probe(page)).shieldX).toBeGreaterThan(left + 20);
  await waitProbe(page, (p) => p.bullets.length > 0, 10_000);

  await waitProbe(page, (p) => p.state === 'attack' && p.canAct, 40_000);
  expect(await probe(page)).toMatchObject({ playerHp: 100, pieces: 0 });
});

test('キー操作だけで倒し切り、エンディングまで進む', async ({ page }) => {
  await startAttack(page);
  await setDebug(page, { invincible: true, fastText: true });
  let hp = 320;
  while (hp > 0) {
    await advanceUntil(page, (p) => p.scene !== 'Boss' || p.state === 'won' || (p.state === 'attack' && p.canAct), { key: 'Enter', timeout: 60_000 });
    const p = await probe(page);
    if (p.state !== 'attack') break;
    const todo = plan(p as { blueprint: number }).slice(p.pieces);
    // HPが残りわずかなら全部組まずに撃つ
    const need = Math.min(todo.length, p.bossHp <= 40 ? Math.max(1, 6 - p.pieces) : todo.length);
    try {
      for (const step of todo.slice(0, need)) {
        await playStep(page, step);
        if ((await probe(page)).state !== 'attack') break;
      }
    } catch (e) {
      if ((await probe(page)).state === 'attack') throw e; // 時間切れで中断されたのでなければ本当の失敗
    }
    await tap(page, 'Space');
    hp = (await probe(page)).bossHp ?? 0;
  }
  await advanceUntil(page, (p) => p.scene === 'Ending', { timeout: 60_000 });
  await waitScene(page, 'Ending');
  expect(await page.evaluate(() => window.__GAME__.state.data.bossCleared)).toBe(true);
});

test('HPが尽きると敗北し、もう一度挑める', async ({ page }) => {
  await startAttack(page);
  await setDebug(page, { fastText: true });
  await page.keyboard.down('ArrowLeft'); // 端に張り付いて受け損ねる
  for (let i = 0; i < 12; i++) {
    const p = await probe(page);
    if (p.state === 'lost') break;
    if (p.state === 'attack') await page.evaluate(() => window.__GAME__.bus.emit('skipTurn'));
    await waitProbe(page, (q) => q.state === 'defense' || q.state === 'lost', 15_000);
    await waitProbe(page, (q) => q.state === 'attack' || q.state === 'lost', 30_000);
  }
  await page.keyboard.up('ArrowLeft');
  expect(await probe(page)).toMatchObject({ state: 'lost', playerHp: 0 });
  await advanceUntil(page, (p) => p.scene === 'Boss' && p.state === 'attack' && p.canAct, { timeout: 40_000 });
  expect(await probe(page)).toMatchObject({ playerHp: 100, bossHp: 320, blueprint: 0 });
});
