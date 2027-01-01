// 街の仕掛けを、キー操作だけで解く手順。座標はぜんぶタイル
import type { Page } from '@playwright/test';
import { ALLEY_BELT, ALLEY_DOORS, GEAR_WALLS, HEARTH, ISLAND_X, LID_POS, MAZES, PILOT, WIRES, WIRE_FENCES } from '../../src/data/fields';
import { expect, probe, tap, waitProbe, waitReady, walkOut, walkPath } from './helpers';

const T = 32;
/** 縦か横へ、その位置まで歩く。仕掛けに運ばれ始めたら、そこで手を離す */
export async function go(page: Page, axis: 'x' | 'y', to: number, run = false): Promise<void> {
  const d = to * T - (await probe(page)).player[axis];
  if (Math.abs(d) < 3) return;
  const code = axis === 'x' ? (d < 0 ? 'ArrowLeft' : 'ArrowRight') : (d < 0 ? 'ArrowUp' : 'ArrowDown');
  if (run) await page.keyboard.down('ShiftLeft');
  await page.keyboard.down(code);
  await page.waitForFunction(([a, v, s]) => { const p = window.__GAME__.probe as any; return !p.player || p.holding || ((v as number) - p.player[a as string]) * (s as number) <= 1; }, [axis, to * T, Math.sign(d)] as const, { timeout: 15_000, polling: 'raf' });
  await page.keyboard.up(code);
  if (run) await page.keyboard.up('ShiftLeft');
}
const field = async (page: Page, k = 0) => (await probe(page)).field[k];

// ---- バルブ広場 ----
/** F=格子に乗って飛ぶ / g=金のハンドル / s=銀のハンドル。最初のFは手前の岸から */
export const MAZE_KEYS = ['FFsFggFFFsFF', 'FFggFFFFssFFFggsFFFF'] as const;
const settled = (page: Page, k: number) => page.waitForFunction((n) => (window.__GAME__.probe as any).field?.[n]?.moving === null, k, { timeout: 10_000 });
const flying = (page: Page, k: number) => page.waitForFunction((n) => !['hold', null].includes((window.__GAME__.probe as any).field[n].moving), k, { timeout: 5000 });
/** k=0 は手前の水路（画面では2本目の並び）、k=1 は奥。手前の岸の、格子より下から始める */
export async function playMaze(page: Page, k: 0 | 1, keys: string): Promise<void> {
  const { def, top, grate } = MAZES[k];
  await go(page, 'x', grate.x);
  await go(page, 'y', grate.y);
  await flying(page, k);
  for (const c of keys.slice(1)) {
    await settled(page, k);
    const [col, row] = (await field(page, k)).at as [number, number];
    if (c === 'F') {
      await go(page, 'x', ISLAND_X[col] - 0.75);
      await go(page, 'y', top[row] + 1.05);
      await flying(page, k);
      continue;
    }
    const color = c === 'g' ? 'gold' : 'silver';
    await go(page, 'x', ISLAND_X[col] + [0.9, 2][def.rows[row][col]!.handles!.indexOf(color)]);
    expect((await probe(page)).near).toBe(`maze${k + 1}-${color}`);
    const before = (await field(page, k)).turns[color];
    await tap(page, 'KeyX');
    await page.waitForFunction(([n, h, b]) => (window.__GAME__.probe as any).field[n as number].turns[h as string] !== b, [k, color, before] as const);
  }
  await settled(page, k);
}
export async function crossMaze(page: Page, k: 0 | 1): Promise<void> {
  await playMaze(page, k, MAZE_KEYS[k]);
  expect((await field(page, k)).at).toBe('far');
}
/** 開いた門の手前から、汽車の広場を抜け、2本の水路を渡ってヴァルヴの前まで */
export async function reachValve(page: Page): Promise<void> {
  await walkOut(page, 'station', 'plaza');
  await walkTo(page, 31.5, 31);
  await crossMaze(page, 0);
  await go(page, 'y', 19);
  await crossMaze(page, 1);
  await walkPath(page, 'valve');
}

// ---- 時計塔 ----
const KEY: Record<string, string> = { U: 'ArrowUp', L: 'ArrowLeft', R: 'ArrowRight' };
/** 壁ごとの、倒すレバーの位置・つかまる歯車のx・押す向き */
export const TOWER_KEYS = [{ lever: 14, x: 10, path: 'U' }, { lever: 8.2, x: 10, path: 'LURRU' }, { lever: 6.3, x: 12, path: 'ULURU' }] as const;
export async function climbWall(page: Page, k: number): Promise<void> {
  const { lever, x, path } = TOWER_KEYS[k];
  const { leverY } = GEAR_WALLS[k];
  await go(page, 'x', lever);
  await go(page, 'y', leverY + 0.5);
  await tap(page, 'KeyX');
  await go(page, 'x', x);
  await grab(page, k);
  for (const c of path) {
    const was = JSON.stringify((await field(page, k)).gear);
    await page.keyboard.down(KEY[c]);
    await page.waitForFunction(([n, g]) => { const f = (window.__GAME__.probe as any).field[n as number]; return JSON.stringify(f.gear) !== g || f.mode !== 'ride'; }, [k, was] as const, { timeout: 12_000, polling: 'raf' });
    await page.keyboard.up(KEY[c]);
  }
  await waitProbe(page, (p) => !p.holding);
  expect((await field(page, k)).solved, `壁${k}: ${JSON.stringify(await field(page, k))}`).toBe(true);
}
export async function grab(page: Page, k: number): Promise<void> {
  await go(page, 'y', GEAR_WALLS[k].floorY + 0.1);
  await page.keyboard.down('ArrowUp');
  await waitProbe(page, (p) => p.holding);
  await page.keyboard.up('ArrowUp');
}
/** 広場から廊下を通って時計塔に入り、3つの壁を登ってクロックの前まで */
export async function reachClock(page: Page): Promise<void> {
  await walkOut(page, 'wayTower', 'tower');
  for (const k of [0, 1, 2]) await climbWall(page, k);
  await walkPath(page, 'clock');
}
/** 直したあと。手すりの切れ目から下りて、廊下を通って広場へ戻る */
export async function leaveClock(page: Page): Promise<void> {
  for (const k of [2, 1, 0]) {
    const { def, floorY, ledgeY } = GEAR_WALLS[k];
    await go(page, 'x', def.xs[def.exit]);
    await page.keyboard.down('ArrowDown');
    await waitProbe(page, (p) => p.holding);
    await page.keyboard.up('ArrowDown');
    await waitProbe(page, (p) => !p.holding);
    expect(Math.abs((await probe(page)).player.y / T - floorY), `${ledgeY}`).toBeLessThan(0.3);
  }
  await walkOut(page, 'wayTower', 'plaza');
}

// ---- 配電街 ----
/** 電線の手前で待ち、走り終わった直後に渡る。しびれたら、同じ電線からやり直す */
export async function crossWire(page: Page, k: number): Promise<void> {
  const { x } = WIRES[k];
  for (let tries = 0; tries < 5; tries++) {
    await waitProbe(page, (p) => !p.holding);
    await go(page, 'x', x - 0.55);
    await page.waitForFunction((i) => { const w = (window.__GAME__.probe as any).field[0].wires[i]; return !w.live && w.next > 800; }, k, { timeout: 12_000, polling: 'raf' });
    await go(page, 'x', x + 0.5);
    if ((await probe(page)).player.x / T > x + 0.4) return;
  }
  throw new Error(`電線${k}を渡れない`);
}
export async function reachSpark(page: Page): Promise<void> {
  await walkOut(page, 'wayAlley', 'alley');
  const things = [...WIRES.map((w, k) => ({ x: w.x, go: () => crossWire(page, k) })),
    ...WIRE_FENCES.map((f) => ({ x: f.x, go: async () => { await go(page, 'x', f.x - 0.6); await go(page, 'y', f.from + 0.72); await go(page, 'x', f.x + 0.6); } })),
    ...ALLEY_DOORS.map((x) => ({ x, go: async () => {
      await go(page, 'y', 8.9);
      await page.keyboard.down('ArrowRight');
      await waitProbe(page, (p) => p.field[0].sliding);
      await page.keyboard.up('ArrowRight');
      await waitProbe(page, (p) => !p.holding);
    } }))].sort((a, b) => a.x - b.x);
  for (const t of things) await t.go();
  await walkPath(page, 'spark');
}
/** 直したあと。動く歩道に乗って街の入口へ。廊下を通って広場へ戻る */
export async function leaveSpark(page: Page): Promise<void> {
  await go(page, 'x', 69);
  await go(page, 'y', ALLEY_BELT.y + 0.5);
  await page.keyboard.down('ShiftLeft');
  await page.keyboard.down('ArrowLeft');
  await page.waitForFunction(() => (window.__GAME__.probe as any).area === 'wayAlley' && window.__GAME__.ready, null, { timeout: 30_000 });
  await page.keyboard.up('ArrowLeft');
  await page.keyboard.up('ShiftLeft');
  await walkOut(page, 'plaza');
}

// ---- 溶鉱炉 ----
/** ふたを拾い、飛んでくる蒸気を追いかけて受ける。stage が進むまで続ける */
async function shield(page: Page, stage: number): Promise<void> {
  let held: string | null = null;
  const press = async (code: string | null) => { if (code === held) return; if (held) await page.keyboard.up(held); if (code) await page.keyboard.down(code); held = code; };
  const end = Date.now() + 90_000;
  for (;;) {
    const p = await probe(page);
    const f = p.field[0];
    if (f.stage >= stage) break;
    if (Date.now() > end) throw new Error(`火が広がりきらない ${JSON.stringify(f)}`);
    const next = (f.shots as { x: number; y: number }[]).filter((s) => s.y < p.player.y / T - 0.6).sort((a, b) => b.y - a.y)[0];
    const d = next ? next.x * T - p.player.x : 0;
    await press(Math.abs(d) < 5 ? null : d < 0 ? 'ArrowLeft' : 'ArrowRight');
  }
  await press(null);
}
export async function pickLid(page: Page): Promise<void> {
  await go(page, 'y', LID_POS.y + 0.1);
  await go(page, 'x', LID_POS.x + 0.5);
  await waitProbe(page, (p) => p.near === 'lid');
  await tap(page, 'KeyX');
  await waitProbe(page, (p) => p.field[0].lid);
}
export async function meltPilot(page: Page): Promise<void> {
  await go(page, 'x', PILOT.x);
  await go(page, 'y', 4.9);
  await shield(page, 1);
}
/** 火床の部屋へ入り、3本の管の蒸気を受けきる */
export async function meltHearth(page: Page): Promise<void> {
  await go(page, 'x', PILOT.x - 1);
  await go(page, 'y', PILOT.fireY + 1);
  await go(page, 'x', PILOT.x);
  await go(page, 'y', 11.2);
  await go(page, 'x', HEARTH.x);
  await shield(page, 2);
}
export async function reachFurnace(page: Page): Promise<void> {
  await walkOut(page, 'wayFoundry', 'foundry');
  const lidX = LID_POS.x + 0.5;
  await walkTo(page, lidX, LID_POS.y + 0.1);
  await pickLid(page);
  await meltPilot(page);
  await meltHearth(page);
  await walkPath(page, 'furnace');
}
/** 当たり判定を避けて、ある地点まで歩く */
export const walkTo = (page: Page, x: number, y: number): Promise<void> => walkPath(page, { x: x * T, y: y * T });

// ---- 機関車 ----
/** 汽車の広場で、機関車の前に立つ */
export const toLoco = (page: Page): Promise<void> => walkTo(page, 12, 10.5);
export async function rideLoco(page: Page): Promise<void> {
  await toLoco(page);
  if ((await probe(page)).near !== 'loco') await tap(page, 'ArrowUp');
  await waitProbe(page, (p) => p.near === 'loco');
  await tap(page, 'KeyX');
  await waitProbe(page, (p) => p.choosing);
  await tap(page, 'KeyX');
  await page.waitForFunction(() => (window.__GAME__.probe as any).area === 'hall' && window.__GAME__.ready, null, { timeout: 30_000 });
}

/** ポーズから「タイトルへ」を選んで終え、読み込み直して「つづき」の場所から始める */
export async function quitAndResume(page: Page): Promise<void> {
  await tap(page, 'Escape');
  await waitProbe(page, (p) => p.busy);
  await tap(page, 'ArrowUp');
  await tap(page, 'KeyX');
  await waitProbe(page, (p) => p.scene === 'Title');
  await page.goto('./?scene=Town');
  await waitReady(page);
  await waitProbe(page, (p) => p.scene === 'Town' && !p.busy);
}
