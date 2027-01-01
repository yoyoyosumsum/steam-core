/** 画面は 640x360 固定。ドット絵は「1ドット=2px」で焼いたテクスチャを等倍で置く。 */
export const GAME_W = 640;
export const GAME_H = 360;
/** ドット1粒の画面px */
export const PX = 2;
/** パズル1マスの画面px */
export const CELL = 28;
/** 街タイル1枚の画面px */
export const TILE = 32;
export const FONT = 'DotGothic16';

export const SCENES = {
  boot: 'Boot',
  title: 'Title',
  town: 'Town',
  puzzle: 'Puzzle',
  boss: 'Boss',
  ending: 'Ending',
} as const;
export type SceneKey = (typeof SCENES)[keyof typeof SCENES];

/** シーン起動時に渡すデータ */
export interface TownData {
  /** はじめから: オープニングを流す */
  intro?: boolean;
  result?:
    | { type: 'npcCleared'; npcId: import('./types').NpcId; retriesUsed: number }
    | { type: 'npcFailed'; npcId: import('./types').NpcId }
    | { type: 'npcQuit'; npcId: import('./types').NpcId }
    | { type: 'bossLeft' };
  /** 場所を移るとき: 行き先と、どの出入口から現れるか。lateral は通路の中心からのずれpx */
  area?: import('./types').AreaId;
  entry?: string;
  lateral?: number;
  /** デバッグ: この相手の目の前に立たせる。start=初期位置の小部屋 gate=街の門の前 loco=機関車の前 tower・alley・foundry=その場所の入口 */
  warpTo?: import('./types').NpcId | 'boss' | 'start' | 'gate' | 'loco' | 'tower' | 'alley' | 'foundry';
}
export interface PuzzleData {
  npcId: import('./types').NpcId;
  /** デバッグ用: 途中の問題から */
  question?: number;
}
export interface BossData {
  bossId: import('./types').BossId;
  /** デバッグ用: 導入会話を飛ばす */
  skipIntro?: boolean;
  startPhase?: 'attack' | 'defense';
}
