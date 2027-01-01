// 街と地下の通路のつながり。どの場所も、歩いて行けて、行き止まりにならないこと
import { describe, expect, it } from 'vitest';
import { AREA_IDS, AREAS, NPC_POS, areaOf, resolveSpawn, talkSpot } from '../../src/data/areas';
import { patchedRows, SOLID_TILES, type AreaDef, type Done, type TilePos } from '../../src/data/areaTypes';
import { ALLEY_DOORS, GEAR_WALLS, HEARTH, LID_POS, MAZES, PILOT } from '../../src/data/fields';
import { NPC_IDS } from '../../src/data/npcs';
import { GATE, GUESTS } from '../../src/data/townMap';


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
    ...(a.id === 'town' && !ok('boiler') ? [px(GATE)] : []),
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
    if (id === 'hall') return expect(AREAS.town.entries[a.exits[0].entry]).toBeTruthy();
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
    const s = at('town', 'bottom');
    const cells = reach(AREAS.town, s.x, s.y, ['lantern']);
    expect(touches(cells, near(talkPos('boiler')))).toBe(true);
    expect(touches(cells, px({ x: 1, y: 28, w: 38, h: 8 }))).toBe(false);
  });
  it('橋が下りるまで、どちらの水路も歩いては越えられない。機関車と手前の格子へは行ける', () => {
    const s = at('town', 'bottom');
    const cells = reach(AREAS.town, s.x, s.y, ['lantern', 'boiler']);
    expect(touches(cells, near(MAZES[0].grate))).toBe(true);
    expect(touches(cells, px({ x: 1, y: 17, w: 38, h: 3 }))).toBe(false);
  });
  it.each([0, 1])('水路%iの着地点・流れつく岸・格子は、立てる場所。向こう岸へ出たら、次へ歩ける', (k) => {
    const { grate, ashore, far } = MAZES[k];
    const no = walls(AREAS.town, ['lantern', 'boiler']);
    for (const p of [grate, ashore, far]) expect(no(p.x * T, p.y * T), JSON.stringify(p)).toBe(false);
    const cells = reach(AREAS.town, far.x * T, far.y * T, ['lantern', 'boiler']);
    const next = k ? talkPos('valve') : MAZES[1].grate;
    expect(touches(cells, near(next))).toBe(true);
    // 橋が下りるまでは、向こう岸から手前へは歩いて戻れない
    expect(touches(cells, near(ashore))).toBe(false);
  });
  it('ヴァルヴを直すまで、3つの地区への道は蒸気でふさがっている', () => {
    const s = { x: MAZES[1].far.x * T, y: MAZES[1].far.y * T };
    for (const [done, open] of [[['lantern', 'boiler'], false], [['lantern', 'boiler', 'valve'], true]] as const) {
      const cells = reach(AREAS.town, s.x, s.y, done);
      for (const e of AREAS.town.exits.filter((x) => x.id !== 'shaft')) expect(touches(cells, px(e.at)), e.id).toBe(open);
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
    const s = at('town', 'loco');
    const a = { ...AREAS.town, props: AREAS.town.props, blocks: GUESTS.map((g) => ({ at: { x: g.x - 22 / T, y: g.y - 15 / T, w: 44 / T, h: 16 / T } })) };
    const cells = reach(a, s.x, s.y);
    for (const g of GUESTS) expect(touches(cells, near({ x: g.x, y: g.y + 0.6 })), g.id).toBe(true);
    expect(touches(cells, px(AREAS.town.exits[0].at))).toBe(true);
  });
});
const talkPos = (id: (typeof NPC_IDS)[number]): TilePos => ({ x: talkSpot(id).x / T, y: talkSpot(id).y / T });

describe('はじめの立ち位置', () => {
  it('はじめからは地下の小部屋。通路を2回まがって街へ出る', () => {
    const s = resolveSpawn({ intro: true }, NO_SAVE);
    expect(s.area).toBe('cellar');
    expect(walls(AREAS.cellar, [])(s.x, s.y)).toBe(false);
    expect(touches(reach(AREAS.cellar, s.x, s.y), px(AREAS.cellar.exits[0].at))).toBe(true);
    const route = ['cellar'];
    for (const next of ['bend', 'shaft', 'town'] as const) { expect(AREAS[route[route.length - 1] as 'cellar'].exits.map((e) => e.to)).toContain(next); route.push(next); }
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
