// タッチ端末の仮想パッド
import { devices } from '@playwright/test';
import { advanceUntil, expect, openWith, probe, test, waitProbe } from './helpers';

const { defaultBrowserType: _, ...phone } = devices['Pixel 7 landscape'];
test.use(phone);

test('スマホでは仮想パッドが出て、タップで操作できる', async ({ page }) => {
  await openWith(page, '?scene=Puzzle&npcId=spark', {});
  await expect(page.locator('#pad')).toBeVisible();
  await advanceUntil(page, (p) => p.canAct);
  const before = await probe(page);
  await page.locator('#pad').getByText('A', { exact: true }).tap();
  await waitProbe(page, (p) => p.rot !== null);
  await page.waitForTimeout(150);
  expect((await probe(page)).rot).toBe((before.rot + 1) % 4);
});

