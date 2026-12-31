// 街と地下の通路のつながり。どの場所も、歩いて行けて、行き止まりにならないこと
import { describe, expect, it } from 'vitest';
import { AREA_IDS, AREAS, NPC_POS, areaOf, resolveSpawn, talkSpot } from '../../src/data/areas';
import { SOLID_TILES, type AreaDef } from '../../src/data/areaTypes';
import { NPC_IDS } from '../../src/data/npcs';


const T = 32;
const STEP = 8;
interface R { x: number; y: number; w: number; h: number }
const px = (r: R): R => ({ x: r.x * T, y: r.y * T, w: r.w * T, h: r.h * T });
const NO_SAVE = { area: 'cellar', playerPos: null } as const;

/** 主人公の足元（18x10）が入れない場所。TownWorld.blocked と同じ決まり。門は開いているものとする */
function blocked(a: AreaDef, x: number, y: number): boolean {
  const r = { x: x - 9, y: y - 10, w: 18, h: 10 };
  if (r.x < 4 || r.y < 0 || r.x + r.w > a.rows[0].length * T - 4 || r.y + r.h > a.rows.length * T) return true;
  for (const cx of [r.x, r.x + 9, r.x + 18]) for (const cy of [r.y, r.y + 10]) if (SOLID_TILES.includes(a.rows[Math.floor(cy / T)]?.[Math.floor(cx / T)] ?? '#')) return true;
  const solids: R[] = [
    ...a.props.flatMap((p) => (p.solid ? [{ x: Math.round(p.x * T) - p.solid.w / 2 + (p.solid.dx ?? 0), y: Math.round(p.y * T) - p.solid.h, w: p.solid.w, h: p.solid.h }] : [])),
    ...a.npcs.map((id) => ({ x: NPC_POS[id].x * T - 22, y: NPC_POS[id].y * T - 15, w: 44, h: 16 })),
  ];
  return solids.some((o) => r.x < o.x + o.w && r.x + r.w > o.x && r.y < o.y + o.h && r.y + r.h > o.y);
}
/** ある地点から歩いて行けるマス */
function reach(a: AreaDef, x0: number, y0: number): Set<string> {
  const seen = new Set<string>([`${x0},${y0}`]);
  const q = [[x0, y0]];
  while (q.length) {
    const [x, y] = q.pop()!;
    for (const [dx, dy] of [[STEP, 0], [-STEP, 0], [0, STEP], [0, -STEP]]) {
      const k = `${x + dx},${y + dy}`;
      if (seen.has(k) || blocked(a, x + dx, y + dy)) continue;
      seen.add(k);
      q.push([x + dx, y + dy]);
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
    for (const e of a.exits) {
      const back = AREAS[e.to].exits.find((o) => o.to === id);
      expect(AREAS[e.to].entries[e.entry], `${id}→${e.to}`).toBeTruthy();
      expect(back, `${e.to}→${id}`).toBeTruthy();
      expect(a.entries[back!.entry]).toBeTruthy();
    }
  });
  it('どの入口から入っても、引っかからず・戻されず、ほかの出口と全員のところへ歩いて行ける', () => {
    for (const name of Object.keys(a.entries)) for (const lateral of [-999, 0, 999]) {
      const s = resolveSpawn({ area: id, entry: name, lateral }, NO_SAVE);
      expect(s.area).toBe(id);
      expect(blocked(a, s.x, s.y), `${name} ${lateral}`).toBe(false);
      for (const e of a.exits) expect(touches(new Set([`${s.x},${s.y}`]), px(e.at))).toBe(false);
      const cells = reach(a, s.x, s.y);
      for (const e of a.exits) expect(touches(cells, px(e.at)), `${name}→${e.id}`).toBe(true);
      for (const n of a.npcs) { const t = talkSpot(n); expect(touches(cells, { x: t.x - 20, y: t.y - 12, w: 40, h: 24 }), `${name}→${n}`).toBe(true); }
      for (const ex of a.examines) {
        if (a.isTown) continue; // 街の調べものは、ここで置き直していない
        const r = px(ex.at);
        expect(touches(cells, { x: r.x - 26, y: r.y - 20, w: r.w + 52, h: r.h + 46 }), `${name}→${ex.id}`).toBe(true);
      }
    }
  });
});

describe('はじめの立ち位置', () => {
  it('はじめからは地下の小部屋。通路を2回まがって街へ出る', () => {
    const s = resolveSpawn({ intro: true }, NO_SAVE);
    expect(s.area).toBe('cellar');
    expect(blocked(AREAS.cellar, s.x, s.y)).toBe(false);
    expect(touches(reach(AREAS.cellar, s.x, s.y), px(AREAS.cellar.exits[0].at))).toBe(true);
    const route = ['cellar'];
    for (const next of ['bend', 'shaft', 'town'] as const) { expect(AREAS[route[route.length - 1] as 'cellar'].exits.map((e) => e.to)).toContain(next); route.push(next); }
  });
  it('相手はみんな、どこか1か所にだけいる', () => {
    for (const id of NPC_IDS) expect(AREA_IDS.filter((a) => AREAS[a].npcs.includes(id))).toHaveLength(1);
    expect(areaOf('lantern')).toBe('bend');
    expect(areaOf('boss')).toBe('town');
  });
  it('戦闘から戻ると、相手のいる場所に立つ。別の場所のセーブが残っていても取り違えない', () => {
    const far = { area: 'cellar', playerPos: { x: 100, y: 200 } } as const;
    expect(resolveSpawn({ result: { type: 'npcFailed', npcId: 'clock' } }, far)).toMatchObject({ area: 'town', ...talkSpot('clock') });
    expect(resolveSpawn({ result: { type: 'bossLeft' } }, far)).toMatchObject({ area: 'town', ...talkSpot('boss') });
    expect(resolveSpawn({ result: { type: 'npcQuit', npcId: 'lantern' } }, { area: 'bend', playerPos: { x: 500, y: 260 } })).toMatchObject({ area: 'bend', x: 500, y: 260 });
  });
  it('つづきからは、保存した場所の保存した位置', () => {
    expect(resolveSpawn({}, { area: 'shaft', playerPos: { x: 320, y: 300 } })).toMatchObject({ area: 'shaft', x: 320, y: 300 });
  });
});
