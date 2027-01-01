import type { TexDef } from './contract';
import type { Painter } from './pixelCanvas';
import { buildingPainters } from './town/buildings';
import { districtPainter, island } from './town/district';
import { fieldPainters, wheelSize } from './town/field';
import { propPainters } from './town/props';
import { tunnelPainter, tunnelProps, tunnelSize } from './town/tunnel';
import { ramp, wayPainter } from './town/ways';
import { ALLEY, FOUNDRY, HALL, TOWER } from '../data/districtMaps';
import { GATE_YARD, PLAZA, STATION } from '../data/townMap';
import { WAY_ALLEY, WAY_FOUNDRY, WAY_TOWER } from '../data/wayMaps';
import { BEND, CELLAR, SHAFT } from '../data/tunnelMap';
import type { AreaDef } from '../data/areaTypes';

const t = (w: number, h: number, frames: number, note: string): TexDef => ({ w, h, frames, note });

const ground = (a: AreaDef, note: string): TexDef => ({ ...t(tunnelSize(a).w, tunnelSize(a).h, 1, note), late: true });
const tunnel = (a: AreaDef): TexDef => ground(a, '地下の通路の一枚絵。tunnelMap.ts の地形から描く');

/** 街と地下の通路専用のタイル・建物・小物。どれも足元中央を基準に置く */
export const TOWN_TEX: Record<string, TexDef> = {
  ground_gate: ground(GATE_YARD, '門前広場の一枚絵。townMap.ts の地形から描く'),
  ground_station: ground(STATION, '汽車の広場の一枚絵'),
  ground_plaza: ground(PLAZA, 'バルブ広場の一枚絵'),
  ground_way_tower: ground(WAY_TOWER, '時計塔への廊下の一枚絵。wayMaps.ts の地形から描く'),
  ground_way_alley: ground(WAY_ALLEY, '配電街への廊下の一枚絵'),
  ground_way_foundry: ground(WAY_FOUNDRY, '溶鉱炉への廊下の一枚絵（とけたあと）'),
  ground_way_foundry_cold: ground(WAY_FOUNDRY, '溶鉱炉への廊下の一枚絵（凍っているあいだ）'),
  ground_tower: ground(TOWER, '時計塔の一枚絵。districtMaps.ts の地形から描く'),
  ground_alley: ground(ALLEY, '配電街の一枚絵'),
  ground_foundry: ground(FOUNDRY, '溶鉱炉の一枚絵（とけたあと）'),
  ground_foundry_cold: ground(FOUNDRY, '溶鉱炉の一枚絵（凍っているあいだ）'),
  ground_hall: ground(HALL, '大ボイラーの間の一枚絵'),
  tunnel_cellar: tunnel(CELLAR),
  tunnel_bend: tunnel(BEND),
  tunnel_shaft: tunnel(SHAFT),
  tunnel_lamp: t(28, 38, 2, '地下の壁掛けランプ 0=消灯 1=点灯'),
  tunnel_stove: t(40, 68, 5, '灯り番のストーブとやかん 0=冷 1..4=火'),
  town_water: t(128, 40, 1, '水路の水面。横につなげて流す'),
  town_house_a: t(128, 160, 2, '民家(緑屋根) 0=消灯 1=点灯'),
  town_house_b: t(128, 160, 2, '民家(赤屋根) 0=消灯 1=点灯'),
  town_house_c: t(128, 160, 2, 'せともの店 0=消灯 1=点灯'),
  town_station: t(192, 160, 2, '汽車の広場の駅舎 0=消灯 1=点灯'),
  town_fountain: t(160, 112, 5, '門前広場の噴水 0=涸れている 1..4=水がめぐる'),
  town_furnace: t(224, 192, 4, '溶鉱炉の建屋 0=消火 1..3=炎'),
  town_switch: t(160, 160, 4, '配電盤小屋 0=停電 1..3=通電'),
  town_monument: t(128, 144, 5, '広場の配管塔 0=停止 1..4=バルブ回転'),
  town_gate: t(128, 96, 4, '街の門扉 0=閉→3=開'),
  town_gate_arch: t(128, 96, 2, '街の門の手前側アーチ 0=消灯 1=点灯'),
  town_lamp: t(32, 80, 2, '街灯 0=消灯 1=点灯'),
  town_barrel: t(28, 36, 1, 'タル'),
  town_crate: t(30, 34, 1, '木箱'),
  town_crates: t(64, 68, 1, '積んだ木箱'),
  town_sign: t(30, 38, 1, '立て札'),
  town_board: t(64, 56, 1, '入口の案内板'),
  town_bench: t(64, 32, 1, 'ベンチ'),
  town_fence: t(32, 30, 1, '鉄柵'),
  town_tree: t(66, 88, 1, '木'),
  town_scrap: t(66, 50, 1, 'ガラクタの山'),
  town_coal: t(66, 42, 1, '石炭の山'),
  town_tank: t(64, 112, 1, '給水タンク'),
  town_loco: t(192, 112, 1, '小さな蒸気機関車'),
  town_loco_on: t(192, 112, 3, '機関車に重ねる 0=前照灯 1=運転室の時計 2=釜の火'),
  town_pillar: t(48, 128, 1, '大ボイラー室の柱'),
  town_cat: t(32, 26, 3, 'ねじまきネコ 0=停止 1,2=稼働'),
  town_gear_l: t(96, 96, 4, '壁の大歯車'),
  town_gear_m: t(64, 64, 4, '壁の中歯車'),
  town_bubble: t(24, 22, 2, '調べられる目印'),
  town_light: t(256, 256, 1, '灯りの丸'),
  town_ramp: t(512, 16, 1, '廊下の灯りのグラデーション'),
  town_confetti: t(8, 8, 4, 'お祝いの紙ふぶき'),
  town_heat: t(32, 32, 2, '戦闘突入で飛ぶ熱源セル'),
  field_wheel_l: t(wheelSize(50, 9), wheelSize(50, 9), 1, '時計塔の大歯車'),
  field_wheel_m: t(wheelSize(29, 6), wheelSize(29, 6), 1, '時計塔の中歯車'),
  field_wheel_s: t(wheelSize(20, 5), wheelSize(20, 5), 1, '時計塔の小歯車'),
  field_lever: t(42, 58, 2, '歯車のレバー 0=左 1=右'),
  field_pipe_gold: t(88, 88, 4, '水路の金の管 0=北 1=東 2=南 3=西'),
  field_pipe_silver: t(88, 88, 4, '水路の銀の管'),
  field_pipe_fixed: t(88, 88, 4, '水路の回らない管'),
  field_hand_gold: t(36, 52, 1, '金の管のハンドル（丸）'),
  field_hand_silver: t(36, 52, 1, '銀の管のハンドル（横棒）'),
  field_fence_h: t(32, 36, 1, '横にのびる鉄柵。つなげて敷く'),
  field_fence_v: t(24, 48, 1, '縦にのびる鉄柵。1タイルぶん'),
  field_rail: t(32, 28, 1, '時計塔の手すり。つなげて敷く'),
  field_flame: t(48, 64, 4, '火'),
  field_brazier: t(48, 40, 1, '種火の台'),
  field_lid: t(56, 30, 1, '釜のふた'),
  field_orb: t(24, 24, 2, '歯車の熱をさます玉'),
  field_belt: t(32, 32, 1, '動く歩道。横につなげて流す'),
  field_bridge: t(128, 256, 2, '水路の橋 0=落ちている 1=渡れる'),
  field_island: t(3 * 32 + 8, 74, 1, '水路の小島'),
  field_island_w: t(4 * 32 + 8, 74, 1, 'ハンドルが2つある小島'),
  field_scenery: t(384, 192, 1, '機関車の窓の外。横につなげて流す'),
};
export const townPainters: Record<string, Painter> = {
  ground_gate: districtPainter(GATE_YARD), ground_station: districtPainter(STATION), ground_plaza: districtPainter(PLAZA),
  ground_way_tower: wayPainter(WAY_TOWER), ground_way_alley: wayPainter(WAY_ALLEY), ground_way_foundry: wayPainter(WAY_FOUNDRY), ground_way_foundry_cold: wayPainter(WAY_FOUNDRY, { cold: true }), town_ramp: ramp,
  ground_tower: districtPainter(TOWER), ground_alley: districtPainter(ALLEY), ground_foundry: districtPainter(FOUNDRY), ground_foundry_cold: districtPainter(FOUNDRY, { cold: true }), ground_hall: districtPainter(HALL),
  ...buildingPainters, ...propPainters, ...fieldPainters, field_island: island(3), field_island_w: island(4), tunnel_cellar: tunnelPainter(CELLAR), tunnel_bend: tunnelPainter(BEND), tunnel_shaft: tunnelPainter(SHAFT), ...tunnelProps,
};
