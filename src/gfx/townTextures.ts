import type { TexDef } from './contract';
import type { Painter } from './pixelCanvas';
import { buildingPainters } from './town/buildings';
import { GROUND_TEX, groundPainter } from './town/ground';
import { propPainters } from './town/props';
import { tunnelPainter, tunnelProps, tunnelSize } from './town/tunnel';
import { BEND, CELLAR, SHAFT } from '../data/tunnelMap';
import type { AreaDef } from '../data/areaTypes';

const t = (w: number, h: number, frames: number, note: string): TexDef => ({ w, h, frames, note });

const tunnel = (a: AreaDef): TexDef => t(tunnelSize(a).w, tunnelSize(a).h, 1, '地下の通路の一枚絵。tunnelMap.ts の地形から描く');

/** 街と地下の通路専用のタイル・建物・小物。どれも足元中央を基準に置く */
export const TOWN_TEX: Record<string, TexDef> = {
  town_ground: t(GROUND_TEX.w, GROUND_TEX.h, 1, '街の地面と壁の一枚絵。townMap.ts の地形から描く'),
  tunnel_cellar: tunnel(CELLAR),
  tunnel_bend: tunnel(BEND),
  tunnel_shaft: tunnel(SHAFT),
  tunnel_lamp: t(28, 38, 2, '地下の壁掛けランプ 0=消灯 1=点灯'),
  tunnel_stove: t(40, 68, 5, '灯り番のストーブとやかん 0=冷 1..4=火'),
  town_water: t(128, 40, 1, '水路の水面。横につなげて流す'),
  town_house_a: t(128, 160, 2, '民家(緑屋根) 0=消灯 1=点灯'),
  town_house_b: t(128, 160, 2, '民家(赤屋根) 0=消灯 1=点灯'),
  town_house_c: t(128, 160, 2, 'せともの店 0=消灯 1=点灯'),
  town_clock: t(160, 228, 3, '時計塔 0=停止 1,2=振り子'),
  town_furnace: t(224, 192, 4, '溶鉱炉の建屋 0=消火 1..3=炎'),
  town_switch: t(160, 160, 4, '配電盤小屋 0=停電 1..3=通電'),
  town_monument: t(128, 144, 5, '広場の配管塔 0=停止 1..4=バルブ回転'),
  town_gate: t(128, 96, 4, '街の門扉 0=閉→3=開'),
  town_gate_arch: t(128, 96, 2, '街の門の手前側アーチ 0=消灯 1=点灯'),
  town_bossgate: t(128, 96, 4, '大ボイラー室のシャッター 0=閉→3=開'),
  town_bossgate_arch: t(128, 96, 2, 'シャッターの枠 0=消灯 1=赤灯'),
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
  town_pillar: t(48, 128, 1, '大ボイラー室の柱'),
  town_cat: t(32, 26, 3, 'ねじまきネコ 0=停止 1,2=稼働'),
  town_gear_l: t(96, 96, 4, '壁の大歯車'),
  town_gear_m: t(64, 64, 4, '壁の中歯車'),
  town_bubble: t(24, 22, 2, '調べられる目印'),
  town_light: t(256, 256, 1, '灯りの丸'),
  town_confetti: t(8, 8, 4, 'お祝いの紙ふぶき'),
  town_heat: t(32, 32, 2, '戦闘突入で飛ぶ熱源セル'),
};
export const townPainters: Record<string, Painter> = { town_ground: groundPainter, ...buildingPainters, ...propPainters, tunnel_cellar: tunnelPainter(CELLAR), tunnel_bend: tunnelPainter(BEND), tunnel_shaft: tunnelPainter(SHAFT), ...tunnelProps };
