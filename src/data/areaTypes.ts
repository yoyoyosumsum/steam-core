import type { AreaId, DialogLine, Dir, NpcId } from '../types';

export interface TilePos { x: number; y: number }
export interface TileRect { x: number; y: number; w: number; h: number }

/** 済むと街が変わる節目。相手のID=その相手が直った ice1・ice2=溶鉱炉の氷がとけた（手前・奥） */
export type Done = NpcId | 'ice1' | 'ice2';

export interface PropDef {
  tex: string;
  /** 足元中央のタイル座標（小数可） */
  x: number;
  y: number;
  /** この相手が直ると、灯る・動き出す */
  zone?: NpcId;
  /** 当たり判定(px)。足元中央から上へ h。省略=なし */
  solid?: { w: number; h: number; dx?: number };
  /** 動き出したときのコマ送り */
  spin?: number;
  flip?: boolean;
  /** 床に貼り付く（重なり順の対象外） */
  flat?: boolean;
  /** 重なり順の補正px */
  depth?: number;
  /** はじめから灯っている街灯 */
  lit?: boolean;
}
/** 済むと地形が入れ替わる（橋が下りる・氷がとける） */
export interface PatchDef { when: Done; at: TileRect; to: string }
/** 鉄柵・手すり。細いほうが厚み */
export interface FenceDef { at: TileRect; until?: Done; /** rail=塔の手すり */ rail?: boolean }
/** 吹き出す蒸気で通れないところ */
export interface SteamDef { at: TileRect; until: Done }
/** zone を省くと、はじめから灯っている・噴いている */
export interface LightDef { x: number; y: number; r: number; color: number; zone?: NpcId }
export interface VentDef { x: number; y: number; zone?: NpcId; every: number; big?: boolean }
/** 調べもの。at はタイル座標の矩形 */
export interface ExamineDef {
  id: string;
  at: TileRect;
  lines: readonly (readonly DialogLine[])[];
  /** この人数以上直っていると代わりに出る */
  later?: { repaired: number; lines: readonly (readonly DialogLine[])[] };
}
/** 踏むと画面が切り替わって隣の場所へ移る。dir は出ていく向き */
export interface ExitDef { id: string; at: TileRect; dir: Dir; to: AreaId; entry: string }
/** 隣の場所から入ってきたときの立ち位置。spread は通路の中心から左右にずれてよい幅px */
export interface EntryDef extends TilePos { dir: Dir; spread: number }

export interface AreaDef {
  id: AreaId;
  /** 地形。1文字=1タイル(32px)。記号の意味は townMap.ts の冒頭 */
  rows: readonly string[];
  /** 地面と壁の一枚絵のテクスチャ */
  ground: string;
  npcs: readonly NpcId[];
  props: readonly PropDef[];
  lights: readonly LightDef[];
  vents: readonly VentDef[];
  examines: readonly ExamineDef[];
  exits: readonly ExitDef[];
  entries: Readonly<Record<string, EntryDef>>;
  /** 灯りの土台の色。by の相手が直ると off→on。by を省くと街全体の修理数に合わせて明るくなる */
  ambient: { off: number; on: number; by?: NpcId };
  /** 暗い場所で、主人公のまわりがどれだけ見えるか */
  heroGlow?: { r: number; a: number };
  /** 街のなか（地下の通路ではない） */
  isTown?: boolean;
  patches?: readonly PatchDef[];
  fences?: readonly FenceDef[];
  steams?: readonly SteamDef[];
  /** 画面ごとに区切って映す部屋の、左端のx。戸口をまたぐと、隣の部屋へ画面が一気に流れる */
  rooms?: readonly number[];
  /** 柵やふたなど、仕掛けの置き物の当たり判定(タイル) */
  blocks?: readonly { at: TileRect; until?: Done }[];
}
export const SOLID_TILES = '#TF~sI';
/** 済んだ節目に合わせて、地形を入れ替えた行 */
export function patchedRows(a: AreaDef, done: (d: Done) => boolean): string[] {
  const rows = a.rows.map((r) => [...r]);
  for (const p of a.patches ?? []) if (done(p.when)) for (let y = p.at.y; y < p.at.y + p.at.h; y++) for (let x = p.at.x; x < p.at.x + p.at.w; x++) rows[y][x] = p.to;
  return rows.map((r) => r.join(''));
}
