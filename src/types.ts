// 全モジュール共通の型。Phaser に依存しないこと。
export const COLS = 6;
export const ROWS = 10;

/** '.'=空洞 / 'R'=赤い熱源セル / 'B'=水色の耐熱ガラス（実体あり） */
export type Cell = '.' | 'R' | 'B';
/** board[y][x]、y=0 が最上段、y=9 が床 */
export type Board = Cell[][];
export type Rot = 0 | 1 | 2 | 3;
export type Shape = readonly [readonly ['R' | 'B', 'R' | 'B'], readonly ['R' | 'B', 'R' | 'B']];

export type CoreId = 'CORE_1' | 'CORE_2' | 'CORE_3' | 'CORE_4';
export type NpcId = 'boiler' | 'valve' | 'spark' | 'clock' | 'furnace';
export type BossId = 'giant';
export type SpeakerId = NpcId | BossId | 'hero' | 'narr' | 'system';
export type VoiceId = SpeakerId;

export interface CoreDef {
  id: CoreId;
  /** 画面表示名 */
  name: string;
  nick: string;
  desc: string;
  shape: Shape;
}

/** [coreId, rot, x] の順で落とす */
export type SolutionStep = readonly [CoreId, Rot, number];

export interface PuzzleDef {
  deck: readonly CoreId[];
  /** 下詰めで記載。足りない上段は空行で埋める */
  rows: readonly string[];
  solution: readonly SolutionStep[];
}

export interface QuestionDef extends PuzzleDef {
  /** この問題のクリア直後、パズル画面の中で解放するコア */
  unlockAfter?: CoreId;
  /** 出題時にNPCパネルへ出すひとこと */
  hint?: string;
}

export interface DialogLine {
  who?: SpeakerId;
  text: string;
  /** 顔グラのフレーム 0=故障 1=通常 2=笑顔/驚き（既定は話者に応じて自動） */
  face?: number;
  /** 1文字あたりms（既定 32） */
  speed?: number;
  shake?: boolean;
}

export interface NpcDef {
  id: NpcId;
  /** 種別名（門番オートマタ） */
  title: string;
  name: string;
  maxRetries: number;
  requiredCores: readonly CoreId[];
  questions: readonly QuestionDef[];
  rewardCore?: CoreId;
  dialogue: {
    /** 故障中に話しかけた時（この後「修理する/やめておく」） */
    broken: readonly DialogLine[];
    /** 修理開始の直前 */
    start: readonly DialogLine[];
    /** やり直し上限超過 */
    failed: readonly DialogLine[];
    /** 修理完了直後 */
    repaired: readonly DialogLine[];
    /** 修理後に話しかけた時（複数あれば順に巡回） */
    after: readonly (readonly DialogLine[])[];
  };
}

export interface BossDef {
  id: BossId;
  name: string;
  hp: number;
  playerHp: number;
  attackMs: number;
  defenseMs: number;
  blueprints: readonly PuzzleDef[];
  dialogue: {
    intro: readonly DialogLine[];
    /** ターンの合間のひとこと（順に巡回） */
    barks: readonly string[];
    halfHp: readonly DialogLine[];
    defeated: readonly DialogLine[];
    lose: readonly DialogLine[];
  };
}
