import type { TownData } from '../config';
import type { AreaId, Dir, NpcId } from '../types';
import type { AreaDef, TilePos } from './areaTypes';
import { ALLEY, BOSS_POS, DISTRICT_NPC_POS, FOUNDRY, HALL, TOWER } from './districtMaps';
import { TOWN, TOWN_NPC_POS } from './townMap';
import { BEND, CELLAR, LANTERN_POS, SHAFT, START } from './tunnelMap';

export const AREAS: Record<AreaId, AreaDef> = { cellar: CELLAR, bend: BEND, shaft: SHAFT, town: TOWN, tower: TOWER, alley: ALLEY, foundry: FOUNDRY, hall: HALL };
export const AREA_IDS = Object.keys(AREAS) as AreaId[];
/** 話しかける相手の足元（それぞれのいる場所の中での座標） */
export const NPC_POS: Record<NpcId | 'boss', TilePos> = { lantern: LANTERN_POS, ...TOWN_NPC_POS, ...DISTRICT_NPC_POS, boss: BOSS_POS };
export const areaOf = (id: NpcId | 'boss'): AreaId => (id === 'boss' ? 'hall' : AREA_IDS.find((a) => AREAS[a].npcs.includes(id))!);

const TILE = 32;
/** 話しかけるときの立ち位置（相手の足元からの距離px） */
const TALK_DY = 24;
export const talkSpot = (id: NpcId | 'boss'): { x: number; y: number } => ({ x: Math.round(NPC_POS[id].x * TILE), y: Math.round(NPC_POS[id].y * TILE) + TALK_DY });

export interface Spawn { area: AreaId; x: number; y: number; dir: Dir }
/** どこから歩きはじめるか。Phaser非依存 */
export function resolveSpawn(data: TownData, saved: { area: AreaId; playerPos: { x: number; y: number } | null }): Spawn {
  const start: Spawn = { area: 'cellar', x: START.x * TILE, y: START.y * TILE, dir: 'down' };
  const at = (id: NpcId | 'boss'): Spawn => ({ area: areaOf(id), ...talkSpot(id), dir: 'up' });
  const enter = (area: AreaId, entry: string): Spawn => {
    const e = AREAS[area].entries[entry] ?? Object.values(AREAS[area].entries)[0];
    const side = Math.max(-e.spread, Math.min(e.spread, data.lateral ?? 0));
    const level = e.dir === 'left' || e.dir === 'right';
    return { area, x: e.x * TILE + (level ? 0 : side), y: e.y * TILE + (level ? side : 0), dir: e.dir };
  };
  if (data.warpTo === 'start') return start;
  if (data.warpTo === 'gate') return enter('town', 'bottom');
  if (data.warpTo === 'loco') return enter('town', 'loco');
  if (data.warpTo && data.warpTo in AREAS) return enter(data.warpTo as AreaId, Object.keys(AREAS[data.warpTo as AreaId].entries)[0]);
  if (data.warpTo) return at(data.warpTo as NpcId | 'boss');
  if (data.area && AREAS[data.area]) return enter(data.area, data.entry ?? '');
  if (data.intro) return start;
  const r = data.result;
  const who = r && ('npcId' in r ? r.npcId : 'boss');
  if (who && (!saved.playerPos || saved.area !== areaOf(who))) return at(who);
  if (saved.playerPos) return { area: saved.area, ...saved.playerPos, dir: 'up' };
  return saved.area === 'town' ? enter('town', 'bottom') : start;
}
