import { expect, test, type Page } from '@playwright/test';

/** navigator.getGamepads を差し替えて、パッドの刻印どおりに効くかを確かめる */
async function withPad(page: Page, id: string) {
  await page.addInitScript((padId) => {
    const pad = { id: padId, connected: true, mapping: 'standard', index: 0, axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })) };
    (window as unknown as { __pad: typeof pad }).__pad = pad;
    navigator.getGamepads = () => [pad as unknown as Gamepad];
  }, id);
  await page.goto('/?scene=Puzzle&npcId=spark');
  await page.waitForFunction(() => window.__GAME__?.probe.canAct === true);
  await page.evaluate(() => { window.__GAME__.debug.noGravity = true; });
}
const probe = (page: Page) => page.evaluate(() => window.__GAME__.probe as Record<string, unknown>);
async function tap(page: Page, button: number) {
  const set = (on: boolean) => page.evaluate(([b, v]) => { (window as any).__pad.buttons[b as number].pressed = v; }, [button, on] as const);
  const frames = async (n: number) => { const f = await page.evaluate(() => window.__GAME__.frame); await page.waitForFunction((t) => window.__GAME__.frame > t, f + n); };
  await set(true); await frames(2); await set(false); await frames(2);
}

for (const [name, id, A, B] of [
  ['標準配列', 'Xbox Wireless Controller (STANDARD GAMEPAD Vendor: 045e)', 0, 1],
  ['任天堂配列', 'Pro Controller (STANDARD GAMEPAD Vendor: 057e Product: 2009)', 1, 0],
] as const) {
  test(`パッド ${name}: A右回転 B左回転 L1/R1切替 十字移動 上で即着地 Selectでやり直し`, async ({ page }) => {
    await withPad(page, id);
    await tap(page, A);
    expect((await probe(page)).rot).toBe(1);
    await tap(page, B); await tap(page, B);
    expect((await probe(page)).rot).toBe(3);
    await tap(page, 5);
    expect((await probe(page)).slot).toBe(1);
    await tap(page, 4); await tap(page, 4);
    expect((await probe(page)).slot).toBe(2);
    await tap(page, 14);
    expect((await probe(page)).x).toBe(1);
    await tap(page, 15); await tap(page, 15);
    expect((await probe(page)).x).toBe(3);
    // 切替しても向きは変わらない
    expect((await probe(page)).rot).toBe(3);
    await tap(page, 12);
    expect((await probe(page)).pieces).toBe(1);
    await tap(page, 8);
    expect(await probe(page)).toMatchObject({ pieces: 0, retriesLeft: 3 });
  });
}
