import { describe, expect, it } from 'vitest';
import { ARENA_W, DefenseSim, MAX_LEVEL, SHIELD_Y, buildSchedule, laneX, makeRng, nearestIndex, planSafe, type DefenseEvent, type Shot } from '../../src/core/defenseSim';
import { BALANCE } from '../../src/data/balance';
import { DEFENSE_PATTERNS } from '../../src/data/defensePatterns';

const tuning = { ...BALANCE.defense };
const DURATION = 12_000;
const mk = (seed: number, level: number, schedule?: Shot[]) => new DefenseSim({ seed, level, durationMs: DURATION, tuning, schedule });
const shot = (kind: Shot['kind'], x: number, launchAt = 0): Shot =>
  ({ kind, x, launchAt, hitAt: launchAt + (SHIELD_Y / 125) * 1000, speed: 125, pattern: 't' });
const run = (sim: DefenseSim, dirOf: (s: DefenseSim) => number, dt = 16): DefenseEvent[] => {
  const all: DefenseEvent[] = [];
  for (let i = 0; i < 2000 && !sim.done; i++) all.push(...sim.update(dt, dirOf(sim)));
  return all;
};
const toward = (x: number) => (s: DefenseSim) => (Math.abs(s.shieldX - x) < 3 ? 0 : Math.sign(x - s.shieldX));

/** 理想の動き: 安全な場所の表を作り、狙い弾の位置が決まるたびに作り直して、その中だけを通る */
function idealBot() {
  let plan: ReturnType<typeof planSafe> | null = null;
  let seen = -1;
  return (s: DefenseSim): number => {
    const aimed = Math.max(seen, 0, ...s.bullets.filter((b) => b.shot.aim).map((b) => b.id));
    if (!plan || aimed !== seen) {
      seen = aimed;
      plan = planSafe(s.known, s.timeMs, DURATION + 300, tuning);
    }
    const i = Math.min(plan.safe.length - 1, Math.floor((s.timeMs - plan.t0) / 16) + 2);
    const row = plan.safe[i];
    const here = nearestIndex(plan, s.shieldX);
    // 余裕をもって、安全地帯の内側へ寄る
    let best = -1;
    let score = Infinity;
    for (let k = 0; k < row.length; k++) {
      if (!row[k]) continue;
      const inner = (row[k - 1] ?? 0) + (row[k + 1] ?? 0) + (row[k - 2] ?? 0) + (row[k + 2] ?? 0);
      const v = Math.abs(k - here) + (4 - inner) * 0.4;
      if (v < score) { score = v; best = k; }
    }
    if (best < 0) return 0;
    const dx = plan.xs[best] - s.shieldX;
    return Math.max(-1, Math.min(1, dx / ((tuning.shieldSpeed * 16) / 1000)));
  };
}

describe('当たり判定', () => {
  it('白はシールドで受けるとダメージ0、逃すとダメージ', () => {
    const hit = run(mk(1, 0, [shot('steam', ARENA_W / 2)]), () => 0);
    expect(hit.some((e) => e.type === 'block')).toBe(true);
    const miss = run(mk(1, 0, [shot('steam', laneX(0))]), toward(ARENA_W));
    expect(miss.find((e) => e.type === 'leak')).toMatchObject({ damage: tuning.steamDamage });
  });
  it('赤は触れるとダメージ、よければ無害', () => {
    const touch = run(mk(1, 0, [shot('volt', ARENA_W / 2)]), () => 0);
    expect(touch.find((e) => e.type === 'zap')).toMatchObject({ damage: tuning.voltDamage });
    const avoid = run(mk(1, 0, [shot('volt', ARENA_W / 2)]), toward(ARENA_W));
    expect(avoid.some((e) => e.type === 'zap' || e.type === 'leak')).toBe(false);
  });
  it('水色は拾うと攻撃時間が延び、逃しても損は無い', () => {
    expect(run(mk(1, 0, [shot('cool', ARENA_W / 2)]), () => 0).find((e) => e.type === 'cool')).toMatchObject({ bonusMs: tuning.coolBonusMs });
    expect(run(mk(1, 0, [shot('cool', laneX(0))]), toward(ARENA_W)).some((e) => 'damage' in e)).toBe(false);
  });
  it('両端の弾にもシールドが届く', () => {
    for (const lane of [0, 5]) {
      const ev = run(mk(1, 0, [shot('steam', laneX(lane))]), toward(lane === 0 ? 0 : ARENA_W));
      expect(ev.some((e) => e.type === 'block')).toBe(true);
    }
  });
  it('コマ落ちしても弾がすり抜けない', () => {
    for (const dt of [4, 16, 33, 100, 240]) {
      const ev = run(mk(1, 0, [shot('steam', ARENA_W / 2)]), () => 0, dt);
      expect(ev.filter((e) => e.type === 'block')).toHaveLength(1);
    }
  });
  it('被弾直後は無敵で、まとめて食らわない', () => {
    const ev = run(mk(1, 0, [shot('steam', laneX(0)), shot('steam', laneX(1), 20)]), toward(ARENA_W));
    const dmg = ev.filter((e) => e.type === 'leak').map((e) => (e as { damage: number }).damage);
    expect(dmg).toEqual([tuning.steamDamage, 0]);
  });
  it('シールドは場の外へ出ない', () => {
    const s = mk(1, 0, []);
    s.update(200, 1); s.update(240, 1); s.update(240, 1);
    expect(s.shieldX).toBe(ARENA_W - tuning.shieldW / 2);
  });
});

describe('譜面', () => {
  it('パターンは8種類以上あり、idが重複しない', () => {
    expect(DEFENSE_PATTERNS.length).toBeGreaterThanOrEqual(8);
    expect(new Set(DEFENSE_PATTERNS.map((p) => p.id)).size).toBe(DEFENSE_PATTERNS.length);
  });
  it('同じシードなら同じ譜面', () => {
    const a = buildSchedule(makeRng(7), 3, DURATION, tuning);
    const b = buildSchedule(makeRng(7), 3, DURATION, tuning);
    expect(a).toEqual(b);
  });
  it('毎ターン冷却セルが出て、弾は時間内に届き、口は場の中にある', () => {
    for (let seed = 0; seed < 60; seed++) for (let level = 0; level <= MAX_LEVEL; level++) {
      const s = buildSchedule(makeRng(seed), level, DURATION, tuning);
      expect(s.some((b) => b.kind === 'cool')).toBe(true);
      expect(s.every((b) => b.hitAt <= DURATION && b.launchAt >= 0)).toBe(true);
      expect(s.every((b) => b.x >= laneX(0) - 0.01 && b.x <= laneX(5) + 0.01)).toBe(true);
    }
  });
  it('全パターンがいつかは使われる', () => {
    const used = new Set<string>();
    for (let seed = 0; seed < 80; seed++) buildSchedule(makeRng(seed), 4, DURATION, tuning).forEach((s) => used.add(s.pattern));
    expect(used.size).toBe(DEFENSE_PATTERNS.length);
  });
  it('赤を使うパターンから、検算の都合で赤が抜け落ちることはめったに無い', () => {
    const redPatterns = ['紅白の壁', '赤い回廊', '赤い掃射', '半身'];
    const total: Record<string, number> = {};
    const bare: Record<string, number> = {};
    for (let seed = 0; seed < 60; seed++) for (const level of [1, 3, 5]) {
      const s = buildSchedule(makeRng(seed), level, DURATION, tuning);
      for (const name of redPatterns) {
        const mine = s.filter((b) => b.pattern === name);
        if (mine.length < 3) continue;
        total[name] = (total[name] ?? 0) + 1;
        if (!mine.some((b) => b.kind === 'volt')) bare[name] = (bare[name] ?? 0) + 1;
      }
    }
    for (const name of redPatterns) {
      expect(total[name], name).toBeGreaterThan(10);
      expect((bare[name] ?? 0) / total[name], name).toBeLessThan(0.05);
    }
  });
  it('難度が上がるほど弾が増える', () => {
    const count = (level: number) => {
      let n = 0;
      for (let seed = 0; seed < 80; seed++) n += buildSchedule(makeRng(seed), level, DURATION, tuning).length;
      return n;
    };
    expect(count(3)).toBeGreaterThan(count(0));
    expect(count(5)).toBeGreaterThan(count(2));
  });
  for (let level = 0; level <= MAX_LEVEL; level++) {
    it(`難度${level}: 理想の動きなら必ずノーダメージで抜けられる（80シード）`, () => {
      const failed: number[] = [];
      for (let seed = 0; seed < 80; seed++) {
        const sim = mk(seed * 7919 + level, level);
        const ev = run(sim, idealBot());
        if (ev.some((e) => e.type === 'leak' || e.type === 'zap')) failed.push(seed);
      }
      expect(failed).toEqual([]);
    });
  }
});
