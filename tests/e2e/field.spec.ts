// 街の仕掛け。解く・失敗する・途中でやめる・帰る、をキー操作だけで
import { PipeMaze } from '../../src/core/field/pipeMaze';
import { GEAR_WALLS, MAZES, WIRES } from '../../src/data/fields';
import { crossMaze, crossWire, go, grab, leaveClock, leaveSpark, meltHearth, meltPilot, pickLid, playMaze, quitAndResume, reachClock, reachSpark, reachValve, rideLoco, walkTo } from './field';
import { advanceUntil, challenge, expect, openWith, probe, save, tap, test, texts, waitProbe, waitReady, walkOut, walkPath, type Seed } from './helpers';

const CORES = ['CORE_1', 'CORE_2', 'CORE_3', 'CORE_4'] as const;
const with_ = (...repairedNpcs: NonNullable<Seed['repairedNpcs']>): Seed => ({ repairedNpcs, unlockedCores: [...CORES], seen: ['lantern', 'town', 'hall'] });
const OPEN = with_('lantern', 'boiler', 'valve');
const ALL = with_('lantern', 'boiler', 'valve', 'spark', 'clock', 'furnace');
const T = 32;

/** はじめの状態から、ある飛びかたをするまでの最短の操作 */
function shortest(k: 0 | 1, want: 'bounce' | 'splash'): string {
  const play = (keys: string) => { const m = new PipeMaze(MAZES[k].def); let last: string | undefined; for (const c of keys) { last = undefined; if (c === 'F') last = m.fly().kind; else if (!m.turn(c === 'g' ? 'gold' : 'silver')) return null; } return { m, last }; };
  const seen = new Set<string>();
  const q = ['F'];
  while (q.length) {
    const keys = q.shift()!;
    const r = play(keys);
    if (!r) continue;
    if (r.last === want) return keys;
    const key = JSON.stringify([r.m.at, r.m.turns.gold % 4, r.m.turns.silver % 4]);
    if (seen.has(key) || typeof r.m.at === 'string') continue;
    seen.add(key);
    for (const c of 'Fgs') q.push(keys + c);
  }
  throw new Error(`${want} にならない`);
}

test('広場: 2本の水路を格子とハンドルだけで渡り、ヴァルヴに話しかけられる', async ({ page }) => {
  await openWith(page, '?scene=Town&warpTo=boiler', with_('lantern', 'boiler'));
  await reachValve(page);
  await challenge(page);
  expect((await probe(page)).npcId).toBe('valve');
});

test('広場: 渡ったあと、やめたくなったら水に入って手前の岸へ戻れる。途中で閉じても岸から続く', async ({ page }) => {
  await openWith(page, '?scene=Town&warpTo=boiler', with_('lantern', 'boiler'));
  await walkTo(page, 31.5, 31);
  await playMaze(page, 0, 'FF');
  // 島の上でやめると、つづきは手前の岸から
  await quitAndResume(page);
  expect((await probe(page)).field[0].at).toBe('near');
  expect((await probe(page)).player.y / T).toBeGreaterThan(MAZES[0].grate.y);
  await walkTo(page, 31.5, 31);
  await crossMaze(page, 0);
  expect((await save(page)).playerPos.y / T).toBeLessThan(MAZES[0].fenceY);
  await tap(page, 'ArrowDown');
  await go(page, 'y', MAZES[0].fenceY - 0.15);
  await waitProbe(page, (p) => p.near === 'maze1-drift');
  await tap(page, 'KeyX');
  await waitProbe(page, (p) => p.choosing);
  await tap(page, 'KeyX');
  await waitProbe(page, (p) => p.field[0].at === 'near' && !p.holding && !p.busy);
});

const atCanal = (k: 0 | 1): Seed => ({ ...with_('lantern', 'boiler'), area: 'town', playerPos: { x: 31.5 * T, y: (k ? 19 : 31) * T } });
test('広場: 切れ目のない柵へ飛ぶと、はね返されて元の足場へ戻る', async ({ page }) => {
  await openWith(page, '?scene=Town', atCanal(1));
  await playMaze(page, 1, shortest(1, 'bounce'));
  // ユーザーが見つけた抜け道だったところ。左から2番目の列の、いちばん上
  expect((await probe(page)).field[1].at).toEqual([1, 0]);
  expect((await probe(page)).player.y / T).toBeGreaterThan(MAZES[1].fenceY + 0.5);
});
for (const k of [0, 1] as const) test(`広場: ${k + 1}本目の水路で足場のないほうへ飛ぶと、手前の岸へ流される`, async ({ page }) => {
  await openWith(page, '?scene=Town', atCanal(k));
  await playMaze(page, k, shortest(k, 'splash'));
  expect((await probe(page)).field[k].at).toBe('near');
  expect((await probe(page)).player.y / T).toBeGreaterThan(MAZES[k].grate.y - 0.5);
});

test('時計塔: 3つの壁を登ってクロックに会える。途中で閉じても、登った床から続く', async ({ page }) => {
  await openWith(page, '?scene=Town', { ...OPEN, area: 'town', playerPos: { x: 90, y: 210 } });
  await reachClock(page);
  expect((await save(page)).field.tower).toBe(3);
  await challenge(page);
  expect((await probe(page)).npcId).toBe('clock');
});

test('時計塔: 熱がたまると元の床へ戻される。つかまったまま閉じても、床から続く', async ({ page }) => {
  await openWith(page, '?scene=Town&warpTo=tower', OPEN);
  await go(page, 'x', 10);
  await grab(page, 0);
  await page.waitForFunction(() => (window.__GAME__.probe as any).field[0].heat > 0.9, null, { timeout: 20_000 });
  await waitProbe(page, (p) => !p.holding);
  expect(await probe(page)).toMatchObject({ area: 'tower', field: [{ solved: false, mode: 'floor' }, {}, {}] });
  expect(Math.abs((await probe(page)).player.y / T - GEAR_WALLS[0].floorY)).toBeLessThan(0.2);
  await grab(page, 0);
  await quitAndResume(page);
  expect(await probe(page)).toMatchObject({ area: 'tower', holding: false });
  expect((await probe(page)).player.y / T).toBeGreaterThan(GEAR_WALLS[0].floorY - 0.3);
  await walkOut(page, 'town');
});

test('時計塔: 直したあとは、手すりの切れ目から すぐ下りられる', async ({ page }) => {
  await openWith(page, '?scene=Town&warpTo=clock', with_('lantern', 'boiler', 'valve', 'clock'));
  await waitProbe(page, (p) => p.near === 'clock');
  await leaveClock(page);
});

test('配電街: 3つの部屋を抜けてスパークに会える。部屋の途中で閉じても続く', async ({ page }) => {
  await openWith(page, '?scene=Town', { ...OPEN, area: 'town', playerPos: { x: 1190, y: 210 } });
  await reachSpark(page);
  expect((await probe(page)).field[0].room).toBe(2);
  await challenge(page);
  expect((await probe(page)).npcId).toBe('spark');
});

test('配電街: 電撃が走る線に立っているとしびれ、その電線の手前へ戻される', async ({ page }) => {
  await openWith(page, '?scene=Town&warpTo=alley', OPEN);
  await go(page, 'x', WIRES[0].x);
  await waitProbe(page, (p) => p.field[0].shocks === 1);
  await waitProbe(page, (p) => !p.holding);
  expect(Math.abs((await probe(page)).player.x / T - WIRES[0].back)).toBeLessThan(0.2);
  await crossWire(page, 0);
});

test('配電街: 直したあとは、動く歩道で まっすぐ帰れる', async ({ page }) => {
  await openWith(page, '?scene=Town&warpTo=spark', with_('lantern', 'boiler', 'valve', 'spark'));
  await waitProbe(page, (p) => p.near === 'spark');
  await leaveSpark(page);
});

test('溶鉱炉: はじめは凍っていて話せない。蒸気を受けて火を広げると、氷がとけて話せる', async ({ page }) => {
  await openWith(page, '?scene=Town&warpTo=foundry', OPEN);
  await walkPath(page, 'furnace');
  await tap(page, 'KeyX');
  await waitProbe(page, (p) => p.busy);
  await advanceUntil(page, (p) => !p.busy);
  expect((await probe(page)).scene).toBe('Town');
  // ふたを持たずに見ているだけでは、火は広がらない
  await walkTo(page, 27, 5.4);
  await page.waitForTimeout(3000);
  expect((await probe(page)).field[0]).toMatchObject({ stage: 0, blocked: 0 });
  await pickLid(page);
  await meltPilot(page);
  expect((await save(page)).field.foundry).toBe(1);
  // 途中で閉じても、とけた氷はとけたまま。ふたは拾い直す
  await page.goto('./?scene=Town');
  await waitReady(page);
  expect((await probe(page)).field[0]).toMatchObject({ stage: 1, lid: false });
  await pickLid(page);
  await meltHearth(page);
  expect((await save(page)).field.foundry).toBe(2);
  await walkPath(page, 'furnace');
  await challenge(page);
  expect((await probe(page)).npcId).toBe('furnace');
});

test('機関車: 全員直すと大ボイラーの間まで乗っていける。帰りは歩いて街へ', async ({ page }) => {
  await openWith(page, '?scene=Town&warpTo=loco', ALL);
  await rideLoco(page);
  await advanceUntil(page, (p) => !p.busy);
  await walkOut(page, 'town');
  await walkPath(page, 'spark');
  await tap(page, 'KeyX');
  await waitProbe(page, (p) => p.busy);
  expect((await texts(page, 'Town')).length).toBeGreaterThan(5);
});
