import { expect, test as base, type Page } from '@playwright/test';
import type { SaveData } from '../../src/core/gameState';
import type { SolutionStep } from '../../src/types';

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
export type Seed = Partial<SaveData>;

/** 進行状況をセーブに仕込んでから開く。2回目以降の画面読み込みでは、ゲーム自身が書いたセーブを使う */
export async function openWith(page: Page, query: string, seed?: Seed): Promise<void> {
  if (seed) {
    await page.addInitScript(([key, raw]) => {
      if (sessionStorage.getItem('seeded')) return;
      sessionStorage.setItem('seeded', '1');
      localStorage.setItem(key, raw);
    }, [SAVE_KEY, JSON.stringify({ version: 1, unlockedCores: ['CORE_1'], repairedNpcs: [], bossCleared: false, introSeen: true, seen: [], area: 'gate', playerPos: null, field: { tower: 0, foundry: 0 }, playMs: 0, retries: 0, ...seed })] as const);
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

/** 灯り番に「やってみい」と言われた操作。左右移動だけは、右へ動かして元の列(2)へ戻す */
const PRACTICE: Record<string, string> = { rotate: 'KeyX', switch: 'KeyE', retry: 'KeyR' };
/** cond を満たすまで会話を送り続ける。操作の手本を求められたら、そのとおりに動かす */
export async function advanceUntil(page: Page, cond: (p: Probe) => unknown, opts: { key?: string; timeout?: number } = {}): Promise<void> {
  const src = `(() => { const p = window.__GAME__.probe; return !!(window.__GAME__.ready && (${cond.toString()})({ scene: window.__GAME__.scene, ...p })); })()`;
  const end = Date.now() + (opts.timeout ?? 40_000);
  for (;;) {
    if (await page.evaluate(src)) return;
    if (Date.now() > end) throw new Error(`会話が進まない: ${cond.toString()}\n${JSON.stringify(await probe(page))}`);
    const { practice, x } = await probe(page);
    await tap(page, practice === 'move' ? (x > 2 ? 'ArrowLeft' : 'ArrowRight') : PRACTICE[practice] ?? opts.key ?? 'KeyX');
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

/** 当たり判定を見て道順を出し、その角を順に歩く。target は相手のID・出口の行き先・画素での位置 */
export async function walkPath(page: Page, target: string | { x: number; y: number }): Promise<void> {
  const path = await page.evaluate((t) => {
    const G = window.__GAME__;
    const town = G.game.scene.getScene('Town') as any;
    const { player, targets, exits } = G.probe as any;
    const S = 8;
    const goal = typeof t === 'string' ? targets[t] ?? exits[t] : t;
    const free = (x: number, y: number) => !town.world.blocked({ x: x - 9, y: y - 9, w: 18, h: 10 });
    const key = (x: number, y: number) => `${x},${y}`;
    const q: [number, number][] = [[0, 0]];
    const prev = new Map<string, string | null>([[key(0, 0), null]]);
    let end: string | null = null;
    while (q.length) {
      const [i, j] = q.shift()!;
      const x = player.x + i * S; const y = player.y + j * S;
      if (Math.abs(x - goal.x) <= S && Math.abs(y - goal.y) <= S) { end = key(i, j); break; }
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const k = key(i + dx, j + dy);
        if (prev.has(k) || !free(x + dx * S, y + dy * S)) continue;
        prev.set(k, key(i, j));
        q.push([i + dx, j + dy]);
      }
    }
    if (!end) return null;
    const pts: { x: number; y: number }[] = [];
    for (let k: string | null = end; k; k = prev.get(k) ?? null) { const [i, j] = k.split(',').map(Number); pts.unshift({ x: player.x + i * S, y: player.y + j * S }); }
    // 曲がり角だけ残す
    return [...pts.filter((p, n) => n > 0 && (n === pts.length - 1 || Math.sign(pts[n + 1].x - p.x) !== Math.sign(p.x - pts[n - 1].x) || Math.sign(pts[n + 1].y - p.y) !== Math.sign(p.y - pts[n - 1].y))), goal];
  }, target);
  expect(path, `${JSON.stringify(target)} への道が無い`).not.toBeNull();
  const { area: from, targets } = await probe(page);
  const left = async () => { const p = await probe(page); return p.scene !== 'Town' || !p.player || p.area !== from; };
  for (const pt of path!) {
    for (const axis of ['x', 'y'] as const) {
      if (await left()) return;
      const here = (await probe(page)).player;
      const d = pt[axis] - here[axis];
      if (Math.abs(d) < 3) continue;
      const code = axis === 'x' ? (d < 0 ? 'ArrowLeft' : 'ArrowRight') : (d < 0 ? 'ArrowUp' : 'ArrowDown');
      await page.keyboard.down(code);
      await page.waitForFunction(([a, v, s, o]) => {
        const p = window.__GAME__.probe as any;
        return !p.player || p.area !== o || ((v as number) - p.player[a as string]) * (s as number) <= 1;
      }, [axis, pt[axis], Math.sign(d), from] as const, { timeout: 20_000, polling: 'raf' }).catch(() => {});
      await page.keyboard.up(code);
    }
  }
  // 出口なら、着いた時点で暗転が始まっている
  if (typeof target !== 'string' || !targets[target]) return;
  // 相手のほうを向く
  if ((await probe(page)).near !== target) await tap(page, 'ArrowUp');
  expect((await probe(page)).near, JSON.stringify(await probe(page))).toBe(target);
}

/** いま画面に出ている文字ぜんぶ。空白と改行は除く */
export const texts = (page: Page, key: string) => page.evaluate((k) => {
  const out: string[] = [];
  const walk = (list: any[]) => list.forEach((o) => { if (o.type === 'Text' && o.visible) out.push(o.text); if (o.list) walk(o.list); });
  walk(window.__GAME__.game.scene.getScene(k).children.list as any[]);
  return out.join('\n').replace(/\s/g, '');
}, key);
/** 出口まで歩いて、隣の場所へ移る。続けて書くと、順に通り抜ける */
export async function walkOut(page: Page, ...route: string[]): Promise<void> {
  for (const to of route) {
    await walkPath(page, to);
    await waitProbe(page, (p) => p.scene === 'Town' && !!p.player);
    await page.waitForFunction((t) => (window.__GAME__.probe as any).area === t && window.__GAME__.ready, to, { timeout: 5000 });
  }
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
