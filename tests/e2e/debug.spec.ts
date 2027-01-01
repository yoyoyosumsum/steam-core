// F2 デバッグパネル。「叩き直す」ための道具が本当に効くか
import type { Page } from '@playwright/test';
import { advanceUntil, expect, openWith, probe, test, waitProbe, waitScene, type Seed } from './helpers';

const ALL: Seed = { repairedNpcs: ['lantern', 'boiler', 'valve', 'spark', 'clock', 'furnace'], unlockedCores: ['CORE_1', 'CORE_2', 'CORE_3', 'CORE_4'] };
const panel = (page: Page) => page.locator('#dbg');
async function openPanel(page: Page): Promise<void> {
  await page.keyboard.press('F2');
  await expect(panel(page)).toBeVisible();
}
async function openSection(page: Page, title: string): Promise<void> {
  const d = panel(page).locator('details', { has: page.locator('summary', { hasText: title }) });
  if (!(await d.evaluate((e) => (e as HTMLDetailsElement).open))) await d.locator('summary').click();
}
const button = (page: Page, name: string) => panel(page).getByRole('button', { name, exact: true }).first();
const npcRow = (page: Page, name: string) => panel(page).locator('.npc', { hasText: name });

test('F2で開閉し、NPC・ボスへ何度でもワープできる', async ({ page }) => {
  await openWith(page, '', {});
  await openPanel(page);
  await npcRow(page, 'スパーク').getByRole('button', { name: '街' }).click();
  await waitProbe(page, (p) => p.scene === 'Town' && p.near === 'spark');
  await npcRow(page, 'クロック').getByRole('button', { name: 'Q2' }).click();
  await waitProbe(page, (p) => p.scene === 'Puzzle' && p.npcId === 'clock' && p.question === 1);
  await npcRow(page, 'ファーネス').getByRole('button', { name: 'Q3' }).click();
  await waitProbe(page, (p) => p.scene === 'Puzzle' && p.npcId === 'furnace' && p.question === 2);
  await button(page, '攻撃ターン').click();
  await waitProbe(page, (p) => p.scene === 'Boss' && p.state === 'attack');
  await button(page, '守備モード').click();
  await waitProbe(page, (p) => p.scene === 'Boss' && p.state === 'defense');
  await button(page, 'エンディング').click();
  await waitScene(page, 'Ending');
  await button(page, 'タイトル').click();
  await waitScene(page, 'Title');
  for (const [name, area] of [['門前広場', 'gate'], ['汽車の広場', 'station'], ['機関車', 'station'], ['バルブ広場', 'plaza'], ['時計塔への廊下', 'wayTower'], ['時計塔', 'tower'], ['配電街への廊下', 'wayAlley'], ['配電街', 'alley'], ['溶鉱炉への廊下', 'wayFoundry'], ['溶鉱炉', 'foundry'], ['大ボイラーの間', 'hall']]) {
    await button(page, name).click();
    await page.waitForFunction((a) => window.__GAME__.scene === 'Town' && (window.__GAME__.probe as any).area === a, area);
  }
  await page.keyboard.press('F2');
  await expect(panel(page)).toBeHidden();
});

test('即クリアを3回で街へ戻り、修理が完了する', async ({ page }) => {
  await openWith(page, '?scene=Puzzle&npcId=boiler', {});
  await openPanel(page);
  await button(page, '会話を高速に').click();
  for (const q of [0, 1, 2]) {
    await page.waitForFunction((n) => (window.__GAME__.probe as any).question === n, q);
    await advanceUntil(page, (p) => p.canAct);
    await button(page, 'この問題を即クリア').click();
  }
  await advanceUntil(page, (p) => p.scene === 'Town' && !p.busy, { timeout: 60_000 });
  expect((await probe(page)).repaired).toContain('boiler');
});

test('模範解答の自動操作で、通常戦の問題が解ける', async ({ page }) => {
  await openWith(page, '?scene=Puzzle&npcId=spark&question=1', ALL);
  await advanceUntil(page, (p) => p.canAct);
  await openPanel(page);
  await button(page, '模範解答を見る').click();
  await waitProbe(page, (p) => p.question === 2, 30_000);
});

test('ボス戦の補助: ターン終了・無敵・即撃破', async ({ page }) => {
  await openWith(page, '?scene=Boss&bossId=giant&skipIntro=true', ALL);
  await advanceUntil(page, (p) => p.state === 'attack' && p.canAct);
  await openPanel(page);
  await button(page, '会話を高速に').click();
  await button(page, '無敵').click();
  await button(page, 'ターンを終える').click();
  await waitProbe(page, (p) => p.state === 'defense', 15_000);
  await button(page, 'ターンを終える').click();
  await waitProbe(page, (p) => p.state === 'attack' && p.canAct, 15_000);
  expect((await probe(page)).playerHp).toBe(100);
  await button(page, 'ボスを即撃破').click();
  await advanceUntil(page, (p) => p.scene === 'Ending', { timeout: 60_000 });
});

test('モジュールと修理状態の切替が街に即反映される', async ({ page }) => {
  await openWith(page, '?scene=Town', {});
  await waitScene(page, 'Town');
  await openPanel(page);
  await openSection(page, '進行状況');
  await panel(page).getByRole('button', { name: /モジュール3/ }).click();
  expect(await page.evaluate(() => window.__GAME__.state.data.unlockedCores)).toEqual(['CORE_1', 'CORE_3']);
  await panel(page).getByRole('button', { name: /モジュール3/ }).click();
  expect(await page.evaluate(() => window.__GAME__.state.data.unlockedCores)).toEqual(['CORE_1']);
  await button(page, '全員直す').click();
  await waitProbe(page, (p) => p.repaired.length === 6);
});

test('数値の調整が即効き、再読み込みしても残る', async ({ page }) => {
  await openWith(page, '?scene=Puzzle&npcId=boiler', {});
  await advanceUntil(page, (p) => p.canAct);
  await openPanel(page);
  await openSection(page, '数値の調整');
  const gravity = panel(page).getByLabel('落下 1マスms（数値）').first();
  await gravity.fill('100');
  await gravity.press('Enter');
  await waitProbe(page, (p) => p.y === null || p.y >= 6 || p.pieces > 0, 3000); // 初期値1100msなら3秒では届かない
  await page.reload();
  await waitScene(page, 'Puzzle');
  await openPanel(page);
  await openSection(page, '数値の調整');
  await expect(panel(page).getByLabel('落下 1マスms（数値）').first()).toHaveValue('100');
  await button(page, 'すべて初期値へ戻す').click();
  await expect(panel(page).getByLabel('落下 1マスms（数値）').first()).toHaveValue('1100');
});
