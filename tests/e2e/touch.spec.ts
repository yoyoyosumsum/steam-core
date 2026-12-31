// タッチ端末の仮想パッド
import { devices } from '@playwright/test';
import { advanceUntil, expect, openWith, probe, test, texts, waitProbe } from './helpers';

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


test('灯り番は、画面にあるボタンの名前でやり直しを教えてくれる', async ({ page }) => {
  await openWith(page, '?scene=Puzzle&npcId=lantern', { area: 'bend' });
  const pad = (name: string) => page.locator('#pad').getByText(name, { exact: true });
  // 指だけで、教わりながら最初の1つを左端に置き間違える
  for (let i = 0; i < 200 && (await probe(page)).practice !== 'retry'; i++) {
    const p = await probe(page);
    await pad(p.canAct ? (p.x > 0 ? '◀' : '▲') : p.practice === 'move' ? (p.x > 2 ? '◀' : '▶') : 'A').tap();
    await page.waitForTimeout(80);
  }
  expect((await probe(page)).practice).toBe('retry');
  const said = await texts(page, 'Puzzle');
  expect(said).toContain('『やり直し』でやり直す');
  expect(said).toContain('左上の『やり直し』');
  expect(said).not.toContain('Select');
  await pad('やり直し').tap();
  await waitProbe(page, (p) => p.canAct && p.pieces === 0);
});
