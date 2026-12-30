// ワープもデバッグ機能も使わず、キー操作だけで最初から最後まで遊び切る通しプレイ
import type { Page } from '@playwright/test';
import { BOSSES } from '../../src/data/bosses';
import { NPCS } from '../../src/data/npcs';
import type { NpcId } from '../../src/types';
import { advanceUntil, challenge, expect, openWith, playStep, probe, save, solveNpc, tap, test, waitScene } from './helpers';

/** 当たり判定を見て道順を出し、その角を順に歩く */
async function walkPath(page: Page, target: string): Promise<void> {
  const path = await page.evaluate((t) => {
    const G = window.__GAME__;
    const town = G.game.scene.getScene('Town') as any;
    const { player, targets } = G.probe as any;
    const S = 8;
    const goal = targets[t];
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
  expect(path, `${target} への道が無い`).not.toBeNull();
  for (const pt of path!) {
    for (const axis of ['x', 'y'] as const) {
      const here = (await probe(page)).player;
      const d = pt[axis] - here[axis];
      if (Math.abs(d) < 3) continue;
      const code = axis === 'x' ? (d < 0 ? 'ArrowLeft' : 'ArrowRight') : (d < 0 ? 'ArrowUp' : 'ArrowDown');
      await page.keyboard.down(code);
      await page.waitForFunction(([a, v, s]) => {
        const p = (window.__GAME__.probe as any).player;
        return ((v as number) - p[a as string]) * (s as number) <= 1;
      }, [axis, pt[axis], Math.sign(d)] as const, { timeout: 8000, polling: 'raf' }).catch(() => {});
      await page.keyboard.up(code);
    }
  }
  // 相手のほうを向く
  if ((await probe(page)).near !== target) await tap(page, 'ArrowUp');
  expect((await probe(page)).near, JSON.stringify(await probe(page))).toBe(target);
}

/** 守備: 白と水色を取りに行き、赤はよける */
async function defend(page: Page): Promise<void> {
  let held: string | null = null;
  const press = async (code: string | null) => {
    if (code === held) return;
    if (held) await page.keyboard.up(held);
    if (code) await page.keyboard.down(code);
    held = code;
  };
  for (;;) {
    const p = await probe(page);
    if (p.state !== 'defense') break;
    const live = (p.bullets as { kind: string; x: number; y: number }[]).filter((b) => b.y < 236).sort((a, b) => b.y - a.y);
    const want = live.find((b) => b.kind === 'steam') ?? live.find((b) => b.kind === 'cool');
    const danger = live.find((b) => b.kind === 'volt' && b.y > 170 && Math.abs(b.x - p.shieldX) < 38);
    const d = danger && (!want || want.y < danger.y) ? (danger.x > p.shieldX ? -99 : 99) : want ? want.x - p.shieldX : 0;
    await press(Math.abs(d) < 8 ? null : d < 0 ? 'ArrowLeft' : 'ArrowRight');
  }
  await press(null);
}

test('通しプレイ: タイトル→5体を修理→ボス→エンディング→タイトル', async ({ page }) => {
  test.setTimeout(420_000);
  await openWith(page, '');
  await waitScene(page, 'Title');
  await advanceUntil(page, (p) => p.scene === 'Town' && !p.busy, { timeout: 60_000 });

  // 後半2体は順不同でよいので、あえて定義順と逆に回る
  for (const id of ['boiler', 'valve', 'spark', 'furnace', 'clock'] as NpcId[]) {
    await walkPath(page, id);
    await challenge(page);
    expect((await probe(page)).npcId).toBe(id);
    await solveNpc(page, NPCS[id].questions);
    expect((await probe(page)).repaired).toContain(id);
  }
  expect((await save(page)).unlockedCores).toEqual(['CORE_1', 'CORE_2', 'CORE_3', 'CORE_4']);

  await walkPath(page, 'boss');
  await advanceUntil(page, (p) => p.scene === 'Boss' && p.state === 'attack' && p.canAct, { timeout: 60_000 });
  let turns = 0;
  while ((await probe(page)).scene === 'Boss') {
    const p = await probe(page);
    if (p.state === 'attack' && p.canAct) {
      const step = BOSSES.giant.blueprints[p.blueprint % 3].solution[p.pieces];
      if (p.matched === p.total || !step) { await tap(page, 'Space'); continue; }
      try { await playStep(page, step); } catch (e) { if ((await probe(page)).state === 'attack' && (await probe(page)).canAct) throw e; }
    } else if (p.state === 'defense') { turns++; await defend(page); console.log(`  守備${turns}回目のあと HP ${(await probe(page)).playerHp}`); }
    else if (p.state === 'lost') throw new Error('ボスに負けた');
    else { await tap(page, 'KeyX'); await page.waitForTimeout(60); }
  }
  await waitScene(page, 'Ending');
  expect(await save(page)).toMatchObject({ bossCleared: true });
  await advanceUntil(page, (p) => p.scene === 'Title', { timeout: 60_000 });
});
