// 街の仕掛け。別に書いた計算ではなく、ゲームで動くものをそのまま全通りたどって確かめる
import { describe, expect, it } from 'vitest';
import { GearWall } from '../../src/core/field/gearWall';
import { Hearth, type HearthDef } from '../../src/core/field/hearth';
import { phaseOf, SHOCK_REACH } from '../../src/core/field/liveWires';
import { PipeMaze, type MazeDef, type Spot } from '../../src/core/field/pipeMaze';
import { ALLEY_DOORS, GEAR_WALLS, HEARTH, MAZES, PILOT, WIRES, WIRE_FENCES, gearTuning, hearthTuning } from '../../src/data/fields';
import { BALANCE } from '../../src/data/balance';

// ---- バルブ広場 ----
interface State { at: Spot; gold: number; silver: number }
const keyOf = (s: State) => `${s.at}|${s.gold}|${s.silver}`;
/** 本物の PipeMaze を、届く状態すべてでためす */
function explore(def: MazeDef) {
  const from: State = { at: 'near', gold: 0, silver: 0 };
  const dist = new Map([[keyOf(from), 0]]);
  const ways = new Map([[keyOf(from), 1]]);
  const back = new Map<string, string[]>();
  const queue = [from];
  const exits = new Set<string>();
  for (const s of queue) {
    const k = keyOf(s);
    if (s.at === 'far') continue;
    for (const act of ['fly', 'gold', 'silver'] as const) {
      const m = new PipeMaze(def);
      m.at = s.at;
      m.turns = { gold: s.gold, silver: s.silver };
      if (act === 'fly') {
        const hop = m.fly();
        if (hop.to === 'far') exits.add(String(s.at));
      } else if (!m.turn(act)) continue;
      const to: State = { at: m.at, gold: m.turns.gold % 4, silver: m.turns.silver % 4 };
      const t = keyOf(to);
      back.set(t, [...(back.get(t) ?? []), k]);
      if (!dist.has(t)) { dist.set(t, dist.get(k)! + 1); queue.push(to); ways.set(t, 0); }
      if (dist.get(t) === dist.get(k)! + 1) ways.set(t, ways.get(t)! + ways.get(k)!);
    }
  }
  const goals = queue.filter((s) => s.at === 'far').map(keyOf);
  const best = Math.min(...goals.map((g) => dist.get(g)!));
  const ok = new Set(goals);
  const todo = [...goals];
  while (todo.length) for (const p of back.get(todo.pop()!) ?? []) if (!ok.has(p)) { ok.add(p); todo.push(p); }
  return { best, ways: goals.filter((g) => dist.get(g) === best).reduce((n, g) => n + ways.get(g)!, 0), exits: [...exits], stuck: queue.filter((s) => !ok.has(keyOf(s))).length, states: queue.length };
}
describe('バルブ広場の水路', () => {
  it('手前は12手。抜けられるのは左から3つ目の島だけで、どの状態からも渡れる', () => {
    const r = explore(MAZES[0].def);
    expect(r).toMatchObject({ best: 12, exits: ['2,0'], stuck: 0 });
  });
  it('奥は20手。抜けられるのは右端の島だけで、最短の道は1通り、どの状態からも渡れる', () => {
    const r = explore(MAZES[1].def);
    // 3通りあるのは、金と銀の両方がある島で回す順だけの違い
    expect(r).toMatchObject({ best: 20, ways: 3, exits: ['3,0'], stuck: 0 });
  });
  it('切れ目でない列から北へ飛ぶと、柵にはね返されて元の島にいる', () => {
    for (const { def } of MAZES) for (let c = 0; c < 4; c++) for (let turn = 0; turn < 4; turn++) {
      const m = new PipeMaze(def);
      const i = m.island(c, 0);
      if (!i || c === def.goal) continue;
      m.at = [c, 0];
      m.turns = { gold: turn, silver: turn };
      if (m.heading(i) === 0) { expect(m.fly().kind).toBe('bounce'); expect(m.at).toEqual([c, 0]); } else expect(m.fly().to).not.toBe('far');
    }
  });
});

// ---- 時計塔 ----
const PRESS = [[1, 0], [0, -1], [-1, 0], [0, 1]] as const;
/** 本物の GearWall を、レバーの全通り×つかまる所×乗り移る順の全通りで動かす。1か所の入り口につき1回だけ押す */
function climbs(k: number) {
  const { def } = GEAR_WALLS[k];
  const won: { levers: string; path: string; ms: number; slack: number }[] = [];
  const clone = (w: GearWall): GearWall => {
    const c = new GearWall(def, gearTuning());
    return Object.assign(c, w, { dirs: [...w.dirs], turned: [...w.turned], gear: [...w.gear], got: new Set(w.got), trail: [] });
  };
  for (let bits = 0; bits < 2 ** def.levers.length; bits++) for (const e of def.entry) {
    const w0 = new GearWall(def, gearTuning());
    def.levers.forEach((_, i) => { if (bits >> i & 1) w0.flip(i); });
    w0.grasp(e);
    const stack = [{ w: w0, path: `${e}`, ms: 0, skip: -1 }];
    while (stack.length) {
      const s = stack.pop()!;
      let at = -1;
      let gone = s.skip;
      while (s.w.mode === 'ride') {
        s.w.step(1000 / 60, 0, 0);
        s.ms += 1000 / 60;
        if (s.w.reach < 0) gone = -1;
        else if (s.w.reach !== gone) { at = s.w.reach; break; }
      }
      if (s.w.mode !== 'ride') continue;
      stack.push({ ...s, w: clone(s.w), skip: at });
      const go = clone(s.w);
      go.step(1000 / 60, PRESS[at][0], PRESS[at][1]);
      const path = s.path + 'RULD'[at];
      if ((go.mode as string) === 'top') won.push({ levers: go.dirs.join(), path, ms: s.ms, slack: 1 - go.heat });
      else stack.push({ w: go, path, ms: s.ms, skip: (at + 2) % 4 });
    }
  }
  return won;
}
describe('時計塔の歯車', () => {
  it('1問目: はじめの向きでは熱で止まり、レバーを倒すと、玉を拾って上まで行ける', () => {
    const won = climbs(0);
    expect(won.map((w) => w.levers)).toEqual(['-1']);
    expect(won[0].slack).toBeGreaterThan(0.15);
  });
  it('2問目: 下の中央からつかまり、左→上→右→右の1通りだけ', () => {
    const won = climbs(1);
    expect(won).toHaveLength(1);
    expect(won[0].path).toBe('1LURRU');
    expect(won[0].slack).toBeGreaterThan(0.06);
  });
  it('3問目: 左のレバーだけを倒し、右→中→左→上→右の1通りだけ', () => {
    const won = climbs(2);
    expect(won).toHaveLength(1);
    expect(won[0]).toMatchObject({ levers: '-1,1', path: '1ULURU' });
    expect(won[0].slack).toBeGreaterThan(0.06);
  });
  it('失敗すると下の床へ戻され、レバーの向きは残る', () => {
    const w = new GearWall(GEAR_WALLS[2].def, gearTuning());
    w.flip(0);
    w.grasp(0);
    const seen: string[] = [];
    for (let i = 0; i < 1200 && !seen.includes('dropped'); i++) seen.push(...w.step(1000 / 60, 0, 0));
    expect(seen.filter((e) => e !== 'cool')).toEqual(['overheat', 'rewind', 'dropped']);
    expect(w.mode).toBe('floor');
    expect(w.dirs).toEqual([-1, 1]);
    expect(w.got.size).toBe(0);
  });
});

// ---- 配電街 ----
describe('配電街の電線', () => {
  const walk = (BALANCE.town.walkSpeed / 32) / 1000;
  it('どの電線も、止まる場所から歩いて渡れる。待ち時間は4秒まで', () => {
    for (const w of WIRES) {
      // 手前で待つ場所。ほかの電線にも触れない
      const wait = w.x - SHOCK_REACH - 0.25;
      for (const o of WIRES) if (o !== w) expect(Math.abs(o.x - wait), `${w.x}`).toBeGreaterThan(SHOCK_REACH);
      const need = (0.25 + SHOCK_REACH * 2) / walk;
      for (let t0 = 0; t0 < w.rhythm.periodMs; t0 += 100) {
        let t = t0;
        const clear = (): boolean => { for (let d = 0; d <= need; d += 16) if (phaseOf(w, t + d).live) return false; return true; };
        while (!clear()) t += 16;
        expect(t - t0, `${w.x}`).toBeLessThan(4000);
      }
    }
  });
  it('走る前には必ず細い線が出る', () => {
    for (const w of WIRES) for (let t = 0; t < w.rhythm.periodMs; t += 10) if (!phaseOf(w, t).live && phaseOf(w, t + 10).live) expect(phaseOf(w, t).warn, `${w.x} ${t}`).toBe(true);
  });
  it('戻される場所は、その電線より手前で、しびれない', () => {
    for (const w of WIRES) { expect(w.back).toBeLessThan(w.x); for (const o of WIRES) expect(Math.abs(o.x - w.back)).toBeGreaterThan(SHOCK_REACH); }
  });
  it('3部屋とも、電線4本と柵3枚', () => {
    const edges = [10, ...ALLEY_DOORS, 76];
    for (let k = 0; k < 3; k++) {
      const inside = (x: number) => x > edges[k] && x < edges[k + 1];
      expect(WIRES.filter((w) => inside(w.x))).toHaveLength(4);
      expect(WIRE_FENCES.filter((f) => inside(f.x))).toHaveLength(3);
    }
  });
});

// ---- 溶鉱炉 ----
/** 人のつもりで動かす。delay=蒸気を見てから動くまで、slip=立つ場所のずれ */
function play(def: HearthDef, seed: number, delay: number, slip: number, move = true): number {
  let n = seed * 9301 + 49297;
  const rnd = () => { n = (n * 9301 + 49297) % 233280; return n / 233280; };
  const h = new Hearth(def, hearthTuning(), rnd);
  const me = { x: def.x + 1.1, y: def.fireY - 0.7 };
  const seen: number[] = [];
  let ms = 0;
  while (!h.won && ms < 60_000) {
    seen.push(h.shots[0]?.x ?? seen[seen.length - 1] ?? def.x);
    const goal = seen[Math.max(0, seen.length - 1 - Math.round(delay / 16))] + slip * Math.sin(seed * 7.1 + Math.floor(ms / 1300) * 3.7);
    const d = goal - me.x;
    const v = (BALANCE.town.walkSpeed / 32) * 0.016;
    if (move && Math.abs(d) > 0.12) me.x += Math.sign(d) * Math.min(v, Math.abs(d));
    h.step(16, move ? me : null);
    ms += 16;
  }
  return ms;
}
describe('溶鉱炉の火', () => {
  const runs = (def: HearthDef, delay: number, slip: number) => Array.from({ length: 60 }, (_, i) => play(def, i + 1, delay, slip)).sort((a, b) => a - b);
  it('ふたで受けなければ、いつまでも広がらない', () => {
    for (const def of [PILOT, HEARTH]) for (let i = 1; i <= 5; i++) expect(play(def, i, 0, 0, false)).toBeGreaterThanOrEqual(60_000);
  });
  it('1本だけの蒸気は、遅れて動いても10秒以内に終わる', () => {
    expect(runs(PILOT, 400, 0.5)[59]).toBeLessThan(10_000);
  });
  it('3本の蒸気は、0.25秒の遅れなら全員が25秒以内。0.4秒でも半分が30秒以内', () => {
    expect(runs(HEARTH, 250, 0.4)[59]).toBeLessThan(25_000);
    expect(runs(HEARTH, 400, 0.5)[30]).toBeLessThan(30_000);
  });
  it('一か所に立ったままでは、1分たってもほとんど終わらない', () => {
    for (const x of [25, 26.2, 27.4, 28.4, 29.4]) {
      let wins = 0;
      for (let i = 1; i <= 100; i++) {
        let n = i * 7919;
        const rnd = () => { n = Math.imul(n ^ (n >>> 15), 2246822519) + 0x6d2b79f5 | 0; return (n >>> 0) / 2 ** 32; };
        const h = new Hearth(HEARTH, hearthTuning(), rnd);
        for (let ms = 0; ms < 60_000; ms += 16) h.step(16, { x, y: 11.9 });
        if (h.won) wins++;
      }
      expect(wins, `x=${x}`).toBeLessThanOrEqual(5);
    }
  });
});
