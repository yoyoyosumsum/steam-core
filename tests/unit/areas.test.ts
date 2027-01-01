// 街と地下の通路のつながり。どの場所も、歩いて行けて、行き止まりにならないこと
import { describe, expect, it } from 'vitest';
import { AREA_IDS, AREAS, NPC_POS, areaOf, resolveSpawn, talkSpot } from '../../src/data/areas';
import { driftAt, patchedRows, SOLID_TILES, type AreaDef, type Done, type TilePos } from '../../src/data/areaTypes';
import { ALLEY_DOORS, GEAR_WALLS, HEARTH, LID_POS, MAZES, PILOT } from '../../src/data/fields';
import { NPC_IDS } from '../../src/data/npcs';
import { GATE, GUESTS } from '../../src/data/townMap';
import type { AreaId } from '../../src/types';

const T = 32;
const STEP = 8;
interface R { x: number; y: number; w: number; h: number }
const px = (r: R): R => ({ x: r.x * T, y: r.y * T, w: r.w * T, h: r.h * T });
const NO_SAVE = { area: 'cellar', playerPos: null } as const;

const ALL: Done[] = [...NPC_IDS, 'ice1', 'ice2'];
const overlap = (r: R, o: R) => r.x < o.x + o.w && r.x + r.w > o.x && r.y < o.y + o.h && r.y + r.h > o.y;

/** 主人公の足元（18x10）が入れない場所。TownWorld.blocked と同じ決まり。done は済んだ節目 */
function walls(a: AreaDef, done: readonly Done[]): (x: number, y: number) => boolean {
  const ok = (d?: Done) => !!d && done.includes(d);
  const rows = patchedRows(a, ok);
  const solids: R[] = [
    ...a.props.flatMap((p) => (p.solid ? [{ x: Math.round(p.x * T) - p.solid.w / 2 + (p.solid.dx ?? 0), y: Math.round(p.y * T) - p.solid.h, w: p.solid.w, h: p.solid.h }] : [])),
    ...a.npcs.map((id) => ({ x: NPC_POS[id].x * T - 22, y: NPC_POS[id].y * T - 15, w: 44, h: 16 })),
    ...[...(a.fences ?? []), ...(a.blocks ?? []), ...(a.steams ?? [])].filter((o) => !ok(o.until)).map((o) => px(o.at)),
    ...(a.id === 'hall' ? [{ x: NPC_POS.boss.x * T - 60, y: NPC_POS.boss.y * T - 50, w: 120, h: 50 }] : []),
    ...(a.id === 'gate' && !ok('boiler') ? [px(GATE)] : []),
  ];
  return (x, y) => {
    const r = { x: x - 9, y: y - 10, w: 18, h: 10 };
    if (r.x < 4 || r.y < 0 || r.x + r.w > a.rows[0].length * T - 4 || r.y + r.h > a.rows.length * T) return true;
    for (const cx of [r.x, r.x + 9, r.x + 18]) for (const cy of [r.y, r.y + 10]) if (SOLID_TILES.includes(rows[Math.floor(cy / T)]?.[Math.floor(cx / T)] ?? '#')) return true;
    return solids.some((o) => overlap(r, o));
  };
}
/** 歩きのほかに行き来できる2点。時計塔の歯車は、解いたあとは上にも下にも運んでくれる */
const LIFTS: Partial<Record<string, [TilePos, TilePos][]>> = { tower: GEAR_WALLS.map(({ def, floorY, ledgeY }) => [{ x: def.xs[def.entry[0]], y: floorY }, { x: def.xs[def.exit], y: ledgeY }]) };
/** ある地点から行けるマス */
function reach(a: AreaDef, x0: number, y0: number, done: readonly Done[] = ALL): Set<string> {
  const no = walls(a, done);
  const seen = new Set<string>([`${x0},${y0}`]);
  const q = [[x0, y0]];
  const links = done.includes('clock') ? (LIFTS[a.id] ?? []).flatMap(([p, r]) => [[p, r], [r, p]]) : [];
  while (q.length) {
    const [x, y] = q.pop()!;
    const next = [[x + STEP, y], [x - STEP, y], [x, y + STEP], [x, y - STEP]];
    for (const [p, r] of links) if (Math.hypot(x - p.x * T, y - p.y * T) < STEP) next.push([Math.round((r.x * T - x0) / STEP) * STEP + x0, Math.round((r.y * T - y0) / STEP) * STEP + y0]);
    for (const [nx, ny] of next) {
      const k = `${nx},${ny}`;
      if (seen.has(k) || no(nx, ny)) continue;
      seen.add(k);
      q.push([nx, ny]);
    }
  }
  return seen;
}
const touches = (cells: Set<string>, r: R) => [...cells].some((k) => { const [x, y] = k.split(',').map(Number); return x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h; });

describe.each(AREA_IDS.map((id) => [id, AREAS[id]] as const))('%s', (id, a) => {
  it('地形の行の長さがそろっている', () => {
    expect(new Set(a.rows.map((r) => r.length)).size).toBe(1);
  });
  it('出入口は、相手側の入口と行き来でつながっている', () => {
    // 大ボイラーの間だけは、来るときは機関車、帰りは歩き
    if (id === 'hall') return expect(AREAS[a.exits[0].to].entries[a.exits[0].entry]).toBeTruthy();
    for (const e of a.exits) {
      const back = AREAS[e.to].exits.find((o) => o.to === id);
      expect(AREAS[e.to].entries[e.entry], `${id}→${e.to}`).toBeTruthy();
      expect(back, `${e.to}→${id}`).toBeTruthy();
      expect(a.entries[back!.entry]).toBeTruthy();
    }
  });
  it('どの入口から入っても、引っかからず・戻されない。全部済んだあとは、ほかの出口・全員・調べものへ行ける', () => {
    const no = walls(a, NPC_IDS.slice(0, 1));
    for (const name of Object.keys(a.entries)) for (const lateral of [-999, 0, 999]) {
      const s = resolveSpawn({ area: id, entry: name, lateral }, NO_SAVE);
      expect(s.area).toBe(id);
      expect(no(s.x, s.y), `${name} ${lateral}`).toBe(false);
      for (const e of a.exits) expect(touches(new Set([`${s.x},${s.y}`]), px(e.at))).toBe(false);
      const cells = reach(a, s.x, s.y);
      for (const e of a.exits) expect(touches(cells, px(e.at)), `${name}→${e.id}`).toBe(true);
      for (const n of a.npcs) { const t = talkSpot(n); expect(touches(cells, { x: t.x - 20, y: t.y - 12, w: 40, h: 24 }), `${name}→${n}`).toBe(true); }
      for (const ex of a.examines) {
        const r = px(ex.at);
        expect(touches(cells, { x: r.x - 26, y: r.y - 20, w: r.w + 52, h: r.h + 46 }), `${name}→${ex.id}`).toBe(true);
      }
    }
  });
});

describe('街の仕掛けと、通れる場所', () => {
  const at = (area: keyof typeof AREAS, entry: string) => resolveSpawn({ area, entry }, NO_SAVE);
  const near = (p: TilePos, d = 0.6): R => px({ x: p.x - d, y: p.y - d, w: d * 2, h: d * 2 });
  it('門番を直すまで、街へは入れない', () => {
    const s = at('gate', 'bottom');
    const town = px(AREAS.gate.exits.find((e) => e.to === 'station')!.at);
    const cells = reach(AREAS.gate, s.x, s.y, ['lantern']);
    expect(touches(cells, near(talkPos('boiler')))).toBe(true);
    expect(touches(cells, town)).toBe(false);
    expect(touches(reach(AREAS.gate, s.x, s.y, ['lantern', 'boiler']), town)).toBe(true);
  });
  it('橋が下りるまで、どちらの水路も歩いては越えられない。手前の格子へは行ける', () => {
    const s = at('plaza', 'bottom');
    const cells = reach(AREAS.plaza, s.x, s.y, ['lantern', 'boiler']);
    expect(touches(cells, near(MAZES[0].grate))).toBe(true);
    expect(touches(cells, px({ x: 1, y: 17, w: 38, h: 3 }))).toBe(false);
  });
  it.each([0, 1])('水路%iの着地点・流れつく岸・格子は、立てる場所。向こう岸へ出たら、次へ歩ける', (k) => {
    const { grate, ashore, far } = MAZES[k];
    const no = walls(AREAS.plaza, ['lantern', 'boiler']);
    for (const p of [grate, ashore, far]) expect(no(p.x * T, p.y * T), JSON.stringify(p)).toBe(false);
    const cells = reach(AREAS.plaza, far.x * T, far.y * T, ['lantern', 'boiler']);
    const next = k ? talkPos('valve') : MAZES[1].grate;
    expect(touches(cells, near(next))).toBe(true);
    // 橋が下りるまでは、向こう岸から手前へは歩いて戻れない
    expect(touches(cells, near(ashore))).toBe(false);
  });
  it('ヴァルヴを直すまで、3つの地区への道は蒸気でふさがっている', () => {
    const s = { x: MAZES[1].far.x * T, y: MAZES[1].far.y * T };
    for (const [done, open] of [[['lantern', 'boiler'], false], [['lantern', 'boiler', 'valve'], true]] as const) {
      const cells = reach(AREAS.plaza, s.x, s.y, done);
      for (const e of AREAS.plaza.exits.filter((x) => x.id !== 'station')) expect(touches(cells, px(e.at)), e.id).toBe(open);
    }
  });
  it('時計塔は、歯車を登らないと1階ぶんも上がれない。歯車の下・上の床・レバーの前には立てる', () => {
    const s = at('tower', 'door');
    const no = walls(AREAS.tower, []);
    let from = { x: s.x, y: s.y };
    for (const [i, { def, floorY, ledgeY, leverY }] of GEAR_WALLS.entries()) {
      const cells = reach(AREAS.tower, from.x, from.y, []);
      for (const c of def.entry) expect(touches(cells, near({ x: def.xs[c], y: floorY }, 0.3)), `${i}-${c}`).toBe(true);
      for (const x of def.levers) expect(touches(cells, near({ x, y: leverY + 0.5 }, 0.5)), `${i} lever ${x}`).toBe(true);
      const top = { x: def.xs[def.exit], y: ledgeY };
      expect(touches(cells, near(top))).toBe(false);
      expect(no(top.x * T, top.y * T)).toBe(false);
      from = { x: top.x * T, y: top.y * T };
    }
    expect(touches(reach(AREAS.tower, from.x, from.y, []), near(talkPos('clock')))).toBe(true);
  });
  it('配電街は、柵の切れ目と戸口をたどれば、いちばん奥まで歩ける', () => {
    const s = at('alley', 'left');
    const cells = reach(AREAS.alley, s.x, s.y, []);
    for (const x of ALLEY_DOORS) expect(touches(cells, near({ x, y: 8.5 }, 0.9))).toBe(true);
    expect(touches(cells, near(talkPos('spark')))).toBe(true);
  });
  it('溶鉱炉は、手前の氷がとけると火床の部屋へ入れ、奥の氷がとけるとファーネスの前へ近道が開く', () => {
    const s = at('foundry', 'bottom');
    const fire = { x: HEARTH.x, y: 11.3 };
    const go = (done: Done[]) => touches(reach(AREAS.foundry, s.x, s.y, done), near(fire));
    expect([go([]), go(['ice1']), go(['ice1', 'ice2'])]).toEqual([false, true, true]);
    const start = reach(AREAS.foundry, s.x, s.y, []);
    for (const p of [LID_POS, { x: PILOT.x, y: 4.9 }, talkPos('furnace')]) expect(touches(start, near(p, 0.9)), JSON.stringify(p)).toBe(true);
    // 火床の部屋から見て: 奥の氷だけで近道がふさがっている
    const room = (done: Done[]) => touches(reach({ ...AREAS.foundry, patches: AREAS.foundry.patches!.filter((p) => p.when !== 'ice1') }, 27 * T, 16 * T, done), near(talkPos('furnace')));
    expect([room(['ice1']), room(['ice1', 'ice2'])]).toEqual([false, true]);
  });
  it('全員直ったあと、機関車のそばに集まる3体は、だれにも重ならず話しかけられる', () => {
    const s = at('station', 'loco');
    const a = { ...AREAS.station, blocks: GUESTS.map((g) => ({ at: { x: g.x - 22 / T, y: g.y - 15 / T, w: 44 / T, h: 16 / T } })) };
    const cells = reach(a, s.x, s.y);
    for (const g of GUESTS) expect(touches(cells, near({ x: g.x, y: g.y + 0.6 })), g.id).toBe(true);
    for (const e of AREAS.station.exits) expect(touches(cells, px(e.at)), e.id).toBe(true);
  });
});

describe('落ちつく道のり', () => {
  /** その場所に立ったとき画面に映る範囲。カメラと同じく、主人公より少し上が真ん中で、端では止まる */
  const view = (a: AreaDef, x: number, y: number): R => {
    const w = a.rows[0].length * T; const h = a.rows.length * T;
    const lim = (v: number, size: number, max: number) => (max <= size ? (max - size) / 2 : Math.max(0, Math.min(max - size, v)));
    return { x: lim(x - 320, 640, w), y: lim(y - 40 - 180, 360, h), w: 640, h: 360 };
  };
  const arrive = (area: AreaId, entry: string) => { const s = resolveSpawn({ area, entry }, NO_SAVE); return view(AREAS[area], s.x, s.y); };
  /** 立っている物の絵のおおよその範囲 */
  const body = (p: TilePos, w: number, h: number): R => ({ x: p.x * T - w / 2, y: p.y * T - h, w, h });

  it('坑道を出た瞬間には、門も門番も映らない。半分より奥まで歩いて、はじめて見える', () => {
    const v = arrive('gate', 'bottom');
    const gate = px(GATE); const boiler = body(NPC_POS.boiler, 96, 96);
    expect([overlap(v, gate), overlap(v, boiler)]).toEqual([false, false]);
    const s = resolveSpawn({ area: 'gate', entry: 'bottom' }, NO_SAVE);
    // 草地のどこを通っても、下から12タイル歩くまでは映らない
    for (const k of reach(AREAS.gate, s.x, s.y, ['lantern'])) {
      const [x, y] = k.split(',').map(Number);
      if (y < s.y - 12 * T) continue;
      const at = view(AREAS.gate, x, y);
      expect(overlap(at, gate) || overlap(at, boiler), k).toBe(false);
    }
  });
  it('門をくぐった瞬間には汽車が、汽車の広場を抜けた瞬間には水路が、まだ映らない', () => {
    const loco = AREAS.station.props.find((p) => p.tex === 'town_loco')!;
    expect(overlap(arrive('station', 'south'), body(loco, 192, 96))).toBe(false);
    const v = arrive('plaza', 'bottom');
    const top = Math.floor(v.y / T);
    expect(AREAS.plaza.rows.slice(top).join('')).not.toContain('~');
  });
  it.each([['wayTower', 'tower', 'clock'], ['wayAlley', 'alley', 'spark'], ['wayFoundry', 'foundry', 'furnace']] as const)('%s は地下の廊下2本ぶん。だれもいない、仕掛けも無い一本道', (id, to, npc) => {
    const a = AREAS[id];
    const along = a.drift!.axis;
    const corridor = AREAS.cellar.rows[0].length - 14;
    expect(along === 'x' ? a.rows[0].length : a.rows.length).toBeGreaterThanOrEqual(corridor * 2);
    expect([a.npcs, a.fences ?? [], a.blocks ?? [], a.steams ?? [], a.patches ?? []]).toEqual([[], [], [], [], []]);
    expect(a.exits.map((e) => e.to).sort()).toEqual(['plaza', to].sort());
    expect(a.examines.length).toBeLessThanOrEqual(1);
    expect(a.hush).toBe(npc);
  });
  it.each(['wayTower', 'wayAlley', 'wayFoundry'] as const)('%s の景色は、広場の側で0、奥の側で1。途中で後もどりしない', (id) => {
    const a = AREAS[id];
    const d = a.drift!;
    const from = a.entries.plaza; const to = Object.entries(a.entries).find(([k]) => k !== 'plaza')![1];
    const at = Array.from({ length: 41 }, (_, i) => driftAt(d, from.x + ((to.x - from.x) * i) / 40, from.y + ((to.y - from.y) * i) / 40));
    expect([at[0], at[40]]).toEqual([0, 1]);
    for (let i = 1; i < at.length; i++) { expect(at[i]).toBeGreaterThanOrEqual(at[i - 1]); expect(at[i] - at[i - 1]).toBeLessThan(0.08); }
  });
  it('時計塔への廊下の歯車は、塔に近い側にだけある', () => {
    const gears = AREAS.wayTower.props.filter((p) => p.tex.startsWith('town_gear'));
    expect(gears.length).toBeGreaterThan(4);
    for (const g of gears) expect(driftAt(AREAS.wayTower.drift!, g.x, g.y), String(g.x)).toBeGreaterThan(0.45);
  });
});
const talkPos = (id: (typeof NPC_IDS)[number]): TilePos => ({ x: talkSpot(id).x / T, y: talkSpot(id).y / T });

describe('はじめの立ち位置', () => {
  it('はじめからは地下の小部屋。通路を2回まがって門前広場へ、汽車の広場の次がバルブ広場', () => {
    const s = resolveSpawn({ intro: true }, NO_SAVE);
    expect(s.area).toBe('cellar');
    expect(walls(AREAS.cellar, [])(s.x, s.y)).toBe(false);
    expect(touches(reach(AREAS.cellar, s.x, s.y), px(AREAS.cellar.exits[0].at))).toBe(true);
    const route = ['cellar'];
    for (const next of ['bend', 'shaft', 'gate', 'station', 'plaza'] as const) { expect(AREAS[route[route.length - 1] as 'cellar'].exits.map((e) => e.to)).toContain(next); route.push(next); }
  });
  it('相手はみんな、どこか1か所にだけいる', () => {
    for (const id of NPC_IDS) expect(AREA_IDS.filter((a) => AREAS[a].npcs.includes(id))).toHaveLength(1);
    expect(areaOf('lantern')).toBe('bend');
    expect(areaOf('boss')).toBe('hall');
  });
  it('戦闘から戻ると、相手のいる場所に立つ。別の場所のセーブが残っていても取り違えない', () => {
    const far = { area: 'cellar', playerPos: { x: 100, y: 200 } } as const;
    expect(resolveSpawn({ result: { type: 'npcFailed', npcId: 'clock' } }, far)).toMatchObject({ area: 'tower', ...talkSpot('clock') });
    expect(resolveSpawn({ result: { type: 'bossLeft' } }, far)).toMatchObject({ area: 'hall', ...talkSpot('boss') });
    expect(resolveSpawn({ result: { type: 'npcQuit', npcId: 'lantern' } }, { area: 'bend', playerPos: { x: 500, y: 260 } })).toMatchObject({ area: 'bend', x: 500, y: 260 });
  });
  it('つづきからは、保存した場所の保存した位置', () => {
    expect(resolveSpawn({}, { area: 'shaft', playerPos: { x: 320, y: 300 } })).toMatchObject({ area: 'shaft', x: 320, y: 300 });
  });
});
