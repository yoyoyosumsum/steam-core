import { expect, test as base, type Page } from '@playwright/test';
import type { CoreId, NpcId, SolutionStep } from '../../src/types';

type Probe = Record<string, any>;

/** 全テスト共通: コンソールエラーとページエラーが1つでも出たら失敗させる */
export const test = base.extend<{ noErrors: void }>({
  noErrors: [async ({ page }, use) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(`pageerror: ${e.stack ?? e.message}`));
    page.on('console', (m) => { if (m.type() === 'error') errors.push(`console: ${m.text()} (${m.location().url})`); });
    await use();
    expect(errors, 'コンソール/ページエラー').toEqual([]);
  }, { auto: true }],
});
export { expect };

export const SAVE_KEY = 'steam-core-save-v1';
export interface Seed { unlockedCores?: CoreId[]; repairedNpcs?: NpcId[]; bossCleared?: boolean; introSeen?: boolean }

/** 進行状況をセーブに仕込んでから開く。2回目以降の画面読み込みでは、ゲーム自身が書いたセーブを使う */
export async function openWith(page: Page, query: string, seed?: Seed): Promise<void> {
  if (seed) {
    await page.addInitScript(([key, raw]) => {
      if (sessionStorage.getItem('seeded')) return;
      sessionStorage.setItem('seeded', '1');
      localStorage.setItem(key, raw);
    }, [SAVE_KEY, JSON.stringify({ version: 1, unlockedCores: ['CORE_1'], repairedNpcs: [], bossCleared: false, introSeen: true, playerPos: null, playMs: 0, retries: 0, ...seed })] as const);
  }
  await page.goto(`./${query}`);
  await waitReady(page);
}
export const waitReady = (page: Page) => page.waitForFunction(() => window.__GAME__?.ready, null, { timeout: 30_000 });

export const scene = (page: Page) => page.evaluate(() => window.__GAME__.scene);
export const probe = (page: Page): Promise<Probe> => page.evaluate(() => ({ scene: window.__GAME__.scene, ...window.__GAME__.probe }));
export const save = (page: Page): Promise<any> => page.evaluate((k) => JSON.parse(localStorage.getItem(k) ?? 'null'), SAVE_KEY);
export const setDebug = (page: Page, flags: Record<string, boolean>) => page.evaluate((f) => { Object.assign(window.__GAME__.debug, f); }, flags);

export async function waitScene(page: Page, name: string, timeout = 20_000): Promise<void> {
  await page.waitForFunction((n) => window.__GAME__.ready && window.__GAME__.scene === n, name, { timeout });
}
/** probe が cond を満たすまで待つ。cond はブラウザ内で評価される */
export async function waitProbe(page: Page, cond: (p: Probe) => unknown, timeout = 15_000): Promise<void> {
  await page.waitForFunction(`(() => { const p = window.__GAME__.probe; return window.__GAME__.ready && (${cond.toString()})({ scene: window.__GAME__.scene, ...p }); })()`, null, { timeout });
}

/** 1回押して離す。ゲーム側は次のフレームで1回分として受け取る */
export async function tap(page: Page, code: string): Promise<void> {
  const f = await page.evaluate(() => window.__GAME__.frame);
  await page.keyboard.down(code);
  await page.keyboard.up(code);
  await page.waitForFunction((n) => window.__GAME__.frame >= n + 2, f);
}

/** cond を満たすまで会話を送り続ける */
export async function advanceUntil(page: Page, cond: (p: Probe) => unknown, opts: { key?: string; timeout?: number } = {}): Promise<void> {
  const src = `(() => { const p = window.__GAME__.probe; return !!(window.__GAME__.ready && (${cond.toString()})({ scene: window.__GAME__.scene, ...p })); })()`;
  const end = Date.now() + (opts.timeout ?? 40_000);
  for (;;) {
    if (await page.evaluate(src)) return;
    if (Date.now() > end) throw new Error(`会話が進まない: ${cond.toString()}\n${JSON.stringify(await probe(page))}`);
    await tap(page, opts.key ?? 'KeyX');
    await page.waitForTimeout(60);
  }
}

/** 解答の1手を、ツモ選択→回転→移動→ハードドロップのキー操作で置く */
export async function playStep(page: Page, [core, rot, x]: SolutionStep): Promise<void> {
  await waitProbe(page, (p) => p.canAct);
  let p = await probe(page);
  const slot = (p.deck as string[]).indexOf(core);
  expect(slot, `${core} がツモ枠に無い`).toBeGreaterThanOrEqual(0);
  const change = async (key: string, field: string) => {
    const before = p[field];
    await page.keyboard.down(key);
    await page.keyboard.up(key);
    await page.waitForFunction(([f, b]) => (window.__GAME__.probe as any)[f as string] !== b, [field, before] as const, { timeout: 5000 });
    p = await probe(page);
  };
  if (p.slot !== slot) await change(`Digit${slot + 1}`, 'slot');
  expect(p.slot).toBe(slot);
  while (p.rot !== rot) await change(rot === (p.rot + 3) % 4 ? 'KeyZ' : 'KeyX', 'rot');
  while (p.x !== x) await change(p.x < x ? 'ArrowRight' : 'ArrowLeft', 'x');
  const n = p.pieces;
  await page.keyboard.down('ArrowUp');
  await page.keyboard.up('ArrowUp');
  await page.waitForFunction((c) => { const q = window.__GAME__.probe as any; return q.pieces !== c || !q.canAct; }, n, { timeout: 5000 });
}
export async function playSolution(page: Page, steps: readonly SolutionStep[]): Promise<void> {
  for (const s of steps) await playStep(page, s);
}

/** 街で目標のそばまで実際に歩く。軸ごとに進み、引っかかったらもう片方の軸でよける */
export async function walkTo(page: Page, target: string, timeout = 30_000): Promise<void> {
  const end = Date.now() + timeout;
  const goal = (await probe(page)).targets[target] as { x: number; y: number };
  expect(goal, `targets.${target}`).toBeTruthy();
  let prefer: 'x' | 'y' = 'y';
  while (Date.now() < end) {
    const p = await probe(page);
    if (p.near === target) return;
    const d = { x: goal.x - p.player.x, y: goal.y - p.player.y };
    if (Math.abs(d[prefer]) < 6) prefer = prefer === 'x' ? 'y' : 'x';
    const key = prefer === 'x' ? (d.x < 0 ? 'ArrowLeft' : 'ArrowRight') : (d.y < 0 ? 'ArrowUp' : 'ArrowDown');
    await page.keyboard.down(key);
    await page.waitForTimeout(Math.min(400, Math.max(60, Math.abs(d[prefer]) * 7)));
    await page.keyboard.up(key);
    const q = await probe(page);
    if (Math.hypot(q.player.x - p.player.x, q.player.y - p.player.y) < 2) prefer = prefer === 'x' ? 'y' : 'x';
  }
  throw new Error(`${target} まで歩けない: ${JSON.stringify(await probe(page))}`);
}

/** 目の前の相手に話しかけ、「修理する」を選んでパズル画面へ */
export async function challenge(page: Page): Promise<void> {
  await waitProbe(page, (p) => p.scene === 'Town' && !p.busy);
  await advanceUntil(page, (p) => p.scene === 'Puzzle');
}
/** 3問すべてをキー操作で解き、修理演出が終わって街で動けるようになるまで進める */
export async function solveNpc(page: Page, questions: readonly { solution: readonly SolutionStep[] }[]): Promise<void> {
  for (let i = 0; i < questions.length; i++) {
    await page.waitForFunction((n) => (window.__GAME__.probe as any).question === n, i, { timeout: 20_000 });
    await advanceUntil(page, (p) => p.canAct);
    await playSolution(page, questions[i].solution);
  }
  await advanceUntil(page, (p) => p.scene === 'Town' && !p.busy, { timeout: 60_000 });
}
