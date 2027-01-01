// 手触りと見た目の約束: 走る・下入力・移動の練習・起きた灯り番の灯り・場所を移るときの暗転
import type { Page } from '@playwright/test';
import { BALANCE } from '../../src/data/balance';
import { advanceUntil, expect, openWith, probe, setDebug, tap, test, waitProbe, type Seed } from './helpers';

/** 画面の一部の明るさ 0..255 を1フレームごとに記録しはじめる。範囲は 640×360 での座標 */
const watchLight = (page: Page, box = { x: 0, y: 0, w: 640, h: 360 }) => page.evaluate((b) => {
  const { game } = window.__GAME__;
  const c = document.createElement('canvas');
  c.width = 32; c.height = 18;
  const g = c.getContext('2d', { willReadFrequently: true })!;
  const out: { area: string; v: number }[] = [];
  (window as any).__LIGHT__ = out;
  game.events.on('postrender', () => {
    const k = game.canvas.width / 640;
    g.drawImage(game.canvas, b.x * k, b.y * k, b.w * k, b.h * k, 0, 0, 32, 18);
    const d = g.getImageData(0, 0, 32, 18).data;
    let sum = 0;
    for (let i = 0; i < d.length; i += 4) sum += d[i] + d[i + 1] + d[i + 2];
    out.push({ area: (window.__GAME__.probe as any).area, v: sum / (d.length / 4) / 3 });
  });
}, box);
const light = (page: Page) => page.evaluate(() => (window as any).__LIGHT__ as { area: string; v: number }[]);

test('Shiftを押しながら歩くと、1.5倍の速さで走る', async ({ page }) => {
  await openWith(page, '?scene=Town', { area: 'cellar', playerPos: { x: 560, y: 246 }, seen: ['lantern'] });
  await waitProbe(page, (p) => p.area === 'cellar' && !p.busy);
  /** 右へ歩いて、進んだ距離を実際に動いていた時間で割る */
  const speed = () => page.evaluate(() => new Promise<number>((done) => {
    const { game } = window.__GAME__;
    const x = () => (window.__GAME__.probe as any).player.x as number;
    const from = x();
    let ms = 0;
    const step = (_t: number, dt: number) => {
      ms += Math.min(dt, 50);
      if (ms < 600) return;
      game.events.off('poststep', step);
      done(((x() - from) / ms) * 1000);
    };
    game.events.on('poststep', step);
  }));
  await page.keyboard.down('ArrowRight');
  await page.waitForTimeout(100);
  const walk = await speed();
  await page.keyboard.down('ShiftLeft');
  await page.waitForTimeout(100);
  const run = await speed();
  await page.keyboard.up('ShiftLeft');
  await page.waitForTimeout(100);
  const again = await speed();
  await page.keyboard.up('ArrowRight');
  expect(walk).toBeGreaterThan(BALANCE.town.walkSpeed * 0.9);
  expect(run / walk).toBeGreaterThan(1.4);
  expect(run / walk).toBeLessThan(1.6);
  expect(again / walk).toBeLessThan(1.1);
});

const OPEN: Seed = { seen: ['town'], repairedNpcs: ['lantern', 'boiler', 'valve'], unlockedCores: ['CORE_1', 'CORE_2', 'CORE_3', 'CORE_4'] };
const MOVES: [string, string, string[], Seed][] = [
  ['地下の通路から門前広場へ', 'ArrowUp', ['shaft', 'gate'], { area: 'bend', playerPos: { x: 416, y: 60 }, seen: ['lantern', 'snore', 'town'] }],
  ['門をくぐって汽車の広場へ', 'ArrowUp', ['station'], { ...OPEN, area: 'gate', playerPos: { x: 992, y: 150 } }],
  ['汽車の広場からバルブ広場へ', 'ArrowUp', ['plaza'], { ...OPEN, area: 'station', playerPos: { x: 640, y: 150 } }],
  ['バルブ広場から溶鉱炉への廊下へ', 'ArrowUp', ['wayFoundry'], { ...OPEN, area: 'plaza', playerPos: { x: 640, y: 150 } }],
  ['廊下から時計塔へ', 'ArrowLeft', ['tower'], { ...OPEN, area: 'wayTower', playerPos: { x: 150, y: 230 } }],
];
for (const [name, key, route, seed] of MOVES) test(`場所を移るとき、暗転は一度だけ。途中で明るく戻らない（${name}）`, async ({ page }) => {
  await openWith(page, '?scene=Town', seed);
  await page.waitForTimeout(500);
  await watchLight(page);
  await page.keyboard.down('ShiftLeft');
  await page.keyboard.down(key);
  for (const to of route) await page.waitForFunction((t) => (window.__GAME__.probe as any).area === t && window.__GAME__.ready, to, { timeout: 15_000 });
  await page.waitForTimeout(500);
  await page.keyboard.up(key);
  await page.keyboard.up('ShiftLeft');
  const log = await light(page);
  for (const to of route) {
    const at = log.findIndex((f) => f.area === to);
    const out = log.slice(at - 10, at).map((f) => f.v);
    const back = log.slice(at, at + 10).map((f) => f.v);
    const seen = `${to}: ${[...out, NaN, ...back].map((v) => v.toFixed(1)).join(' ')}`;
    // 灯りのゆらぎの分だけ、わずかな上下は見のがす
    out.forEach((v, i) => { if (i) expect(v, seen).toBeLessThanOrEqual(out[i - 1] + 0.5); });
    back.forEach((v, i) => { if (i) expect(v, seen).toBeGreaterThanOrEqual(back[i - 1] - 0.5); });
    expect(out.at(-1), seen).toBeLessThan(1);
    expect(back[0], seen).toBeLessThan(8);
  }
});

test('灯り番が起きると、頭と周りだけが明るくなる。眠ると消える', async ({ page }) => {
  await openWith(page, '?scene=Town&warpTo=lantern', { area: 'bend' });
  await waitProbe(page, (p) => p.near === 'lantern' && !p.busy);
  /** カンテラの頭のまわりと、離れた通路の明るさ */
  const measure = async () => {
    const at = async (b: { x: number; y: number; w: number; h: number }) => { await watchLight(page, b); await page.waitForTimeout(150); return (await light(page)).at(-1)!.v; };
    return { head: await at({ x: 490, y: 130, w: 80, h: 60 }), hall: await at({ x: 60, y: 100, w: 200, h: 120 }) };
  };
  const asleep = await measure();
  expect((await probe(page)).headLight).toBe(0);
  await advanceUntil(page, (p) => p.headLight >= 0.99);
  await page.waitForTimeout(200);
  const awake = await measure();
  expect(awake.head / asleep.head, JSON.stringify({ asleep, awake })).toBeGreaterThan(1.6);
  expect(awake.hall / asleep.hall, JSON.stringify({ asleep, awake })).toBeLessThan(1.1);
  // 話を最後まで聞いて、断る
  await advanceUntil(page, (p) => p.choosing);
  await tap(page, 'ArrowDown');
  await advanceUntil(page, (p) => !p.busy);
  await waitProbe(page, (p) => p.headLight <= 0.01);
});

test('左右移動の練習は、動かしてから元の場所に戻すと済む', async ({ page }) => {
  await openWith(page, '?scene=Puzzle&npcId=lantern', { area: 'bend' });
  await advanceUntil(page, (p) => p.practice === 'move');
  const home = (await probe(page)).x;
  for (const [key, x] of [['ArrowRight', home + 1], ['ArrowRight', home + 2], ['ArrowLeft', home + 1]] as const) {
    await tap(page, key);
    await page.waitForTimeout(120);
    expect(await probe(page)).toMatchObject({ practice: 'move', x });
  }
  await tap(page, 'ArrowLeft');
  await waitProbe(page, (p) => p.practice !== 'move');
  expect((await probe(page)).x).toBe(home);
});

test('下を押すと12倍で落ち、次のモジュールには勢いが残らない', async ({ page }) => {
  await openWith(page, '?scene=Puzzle&npcId=boiler', {});
  // 自然落下を止めておき、下を押した分だけを測る
  await setDebug(page, { noGravity: true });
  await advanceUntil(page, (p) => p.canAct);
  /** 1段落ちるのにかかった時間を、ゲーム内の時計で測る。続けて3段の平均 */
  const pace = () => page.evaluate(() => new Promise<number>((done) => {
    const { game } = window.__GAME__;
    const y = () => (window.__GAME__.probe as any).y as number;
    let ms = 0; let from = -1; let last = y();
    const step = (_t: number, dt: number) => {
      ms += Math.min(dt, 50);
      if (y() === last) return;
      last = y();
      if (from < 0) { from = last; ms = 0; return; }
      if (last - from < 3) return;
      game.events.off('poststep', step);
      done(ms / 3);
    };
    game.events.on('poststep', step);
  }));
  const measuring = pace();
  await page.keyboard.down('ArrowDown');
  const fast = await measuring;
  expect(Math.abs(fast - BALANCE.puzzle.gravityMs / 12), `${fast}ms`).toBeLessThan(25);
  // 押したまま置く。次は、押し直すまで自然落下のまま
  await waitProbe(page, (p) => p.canAct && p.pieces === 1);
  await page.waitForTimeout(400);
  expect((await probe(page)).y).toBe(0);
  await setDebug(page, { noGravity: false });
  const next = await pace();
  expect(Math.abs(next - BALANCE.puzzle.gravityMs), `${next}ms`).toBeLessThan(40);
  await page.keyboard.up('ArrowDown');
  await tap(page, 'KeyR');
  await waitProbe(page, (p) => p.canAct && p.pieces === 0);
  const again = pace();
  await page.keyboard.down('ArrowDown');
  expect(await again).toBeLessThan(150);
  await page.keyboard.up('ArrowDown');
});
