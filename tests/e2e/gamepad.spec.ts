// ゲームパッド操作。ブラウザの Gamepad API を偽物に差し替え、ボタン番号から正しい動作になるかを見る
import type { Page } from '@playwright/test';
import { advanceUntil, expect, openWith, playStep, probe, test, waitProbe, type Seed } from './helpers';

const ALL: Seed = { repairedNpcs: ['lantern', 'boiler', 'valve', 'spark', 'clock', 'furnace'], unlockedCores: ['CORE_1', 'CORE_2', 'CORE_3', 'CORE_4'] };
const BTN = { south: 0, east: 1, west: 2, north: 3, l1: 4, r1: 5, select: 8, up: 12, down: 13, left: 14, right: 15 };

async function plug(page: Page, id: string): Promise<void> {
  await page.addInitScript((padId) => {
    const pad = { id: padId, index: 0, connected: true, mapping: 'standard', axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, touched: false, value: 0 })) };
    (window as any).__PAD__ = pad;
    navigator.getGamepads = () => [pad as unknown as Gamepad, null, null, null];
  }, id);
}
async function push(page: Page, i: number): Promise<void> {
  for (const on of [true, false]) {
    const f = await page.evaluate(([n, v]) => { (window as any).__PAD__.buttons[n as number].pressed = v; return window.__GAME__.frame; }, [i, on] as const);
    await page.waitForFunction((n) => window.__GAME__.frame >= n + 2, f);
  }
}

test('Xbox系: A=右回転 B=左回転 L1/R1=切替 十字=移動 上=即落下 Select=やり直し', async ({ page }) => {
  await plug(page, 'Xbox 360 Controller (STANDARD GAMEPAD Vendor: 045e Product: 028e)');
  await openWith(page, '?scene=Puzzle&npcId=spark', ALL);
  await advanceUntil(page, (p) => p.canAct);
  const rot = (await probe(page)).rot;
  await push(page, BTN.south);
  expect((await probe(page)).rot).toBe((rot + 1) % 4);
  await push(page, BTN.east);
  expect((await probe(page)).rot).toBe(rot);
  await push(page, BTN.r1);
  expect((await probe(page)).slot).toBe(1);
  await push(page, BTN.l1);
  expect((await probe(page)).slot).toBe(0);
  const x = (await probe(page)).x;
  await push(page, BTN.left);
  expect((await probe(page)).x).toBe(x - 1);
  await page.evaluate(() => { (window as any).__PAD__.axes[0] = 1; });
  await waitProbe(page, (p) => p.x === 4, 3000);
  await page.evaluate(() => { (window as any).__PAD__.axes[0] = 0; });
  await push(page, BTN.up);
  await waitProbe(page, (p) => p.pieces === 1 && p.canAct);
  await push(page, BTN.select);
  await waitProbe(page, (p) => p.pieces === 0);
});

test('任天堂系: 刻印どおり、右側のAで右回転・下側のBで左回転・左側のYで放出', async ({ page }) => {
  await plug(page, 'Pro Controller (STANDARD GAMEPAD Vendor: 057e Product: 2009)');
  await openWith(page, '?scene=Boss&bossId=giant&skipIntro=true', ALL);
  await advanceUntil(page, (p) => p.state === 'attack' && p.canAct);
  const rot = (await probe(page)).rot;
  await push(page, BTN.east);
  expect((await probe(page)).rot).toBe((rot + 1) % 4);
  await push(page, BTN.south);
  expect((await probe(page)).rot).toBe(rot);
  await playStep(page, ['CORE_1', 3, 1]);
  await waitProbe(page, (p) => p.canAct && p.pieces >= 1);
  await push(page, BTN.north); // 任天堂配列の上はX。何も起きない
  expect((await probe(page)).bossHp).toBe(320);
  await push(page, BTN.west);
  await waitProbe(page, (p) => p.bossHp < 320, 3000);
});
