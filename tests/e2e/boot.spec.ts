// 起動できないときに、真っ黒なまま放っておかないこと
import { expect, test } from '@playwright/test';

test('ふつうに起動すると、起動中の表示は残らない', async ({ page }) => {
  await page.goto('./');
  await page.waitForFunction(() => window.__GAME__?.ready);
  await expect(page.locator('#boot')).toHaveCount(0);
});

test('起動の途中で失敗したら、理由と開き方が画面に出る', async ({ page }) => {
  await page.addInitScript(() => { HTMLCanvasElement.prototype.getContext = () => { throw new Error('絵を描けない環境'); }; });
  await page.goto('./');
  await expect(page.locator('#boot .help')).toHaveCSS('opacity', '1');
  await expect(page.locator('#boot-error')).toContainText('絵を描けない環境');
});

test.describe('スクリプトが動かない開き方', () => {
  test.use({ javaScriptEnabled: false });
  test('ブラウザで開くよう案内が出る', async ({ page }) => {
    await page.goto('./');
    await expect(page.locator('#boot')).toHaveCSS('opacity', '1');
    await expect(page.locator('#boot .help')).toHaveCSS('opacity', '1', { timeout: 8000 });
    await expect(page.locator('#boot .help')).toContainText('ブラウザで 開いてください');
  });
});
