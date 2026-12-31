import type { AreaId, DialogLine, Dir, NpcId } from '../types';

export interface TilePos { x: number; y: number }
export interface TileRect { x: number; y: number; w: number; h: number }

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
}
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
  /** 門・シャッター・水路・大ボイラーがある（街だけ） */
  isTown?: boolean;
}
export const SOLID_TILES = '#TF~s';
