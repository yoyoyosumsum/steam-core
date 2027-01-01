// ワープもデバッグ機能も使わず、キー操作だけで最初から最後まで遊び切る通しプレイ
import type { Page } from '@playwright/test';
import { BOSSES } from '../../src/data/bosses';
import { NPCS } from '../../src/data/npcs';
import type { NpcId } from '../../src/types';
import { leaveClock, leaveSpark, reachClock, reachFurnace, reachSpark, reachValve, rideLoco } from './field';
import { advanceUntil, challenge, expect, openWith, playStep, probe, save, solveNpc, tap, test, waitProbe, waitScene, walkOut, walkPath } from './helpers';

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

/** 相手の前まで行く道のりと、直したあとで次へ向かえるところまでの帰り道 */
const TO: Partial<Record<NpcId, (page: Page) => Promise<void>>> = { valve: reachValve, furnace: reachFurnace, clock: reachClock, spark: reachSpark };
const BACK: Partial<Record<NpcId, (page: Page) => Promise<void>>> = { furnace: (page) => walkOut(page, 'wayFoundry', 'plaza'), clock: leaveClock, spark: leaveSpark };

test('通しプレイ: タイトル→地下の通路→街の仕掛けを解いて6体を修理→機関車→ボス→エンディング→タイトル', async ({ page }) => {
  test.setTimeout(900_000);
  const began = Date.now();
  await openWith(page, '');
  await waitScene(page, 'Title');
  await advanceUntil(page, (p) => p.scene === 'Town' && !p.busy, { timeout: 60_000 });

  await walkOut(page, 'bend');

  // 後半3体は順不同でよいので、あえて定義順と逆に回る
  for (const id of ['lantern', 'boiler', 'valve', 'furnace', 'clock', 'spark'] as NpcId[]) {
    if (id === 'boiler') { await walkOut(page, 'shaft', 'gate'); await advanceUntil(page, (p) => !p.busy); }
    await waitProbe(page, (p) => p.scene === 'Town' && !p.busy);
    await (TO[id] ?? ((p: Page) => walkPath(p, id)))(page);
    await challenge(page);
    expect((await probe(page)).npcId).toBe(id);
    await solveNpc(page, NPCS[id].questions);
    expect((await probe(page)).repaired).toContain(id);
    await BACK[id]?.(page);
    console.log(`  ${NPCS[id].name}まで ${Math.round((Date.now() - began) / 1000)}秒`);
  }
  expect((await save(page)).unlockedCores).toEqual(['CORE_1', 'CORE_2', 'CORE_3', 'CORE_4']);

  await walkOut(page, 'station');
  await rideLoco(page);
  await advanceUntil(page, (p) => !p.busy);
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
