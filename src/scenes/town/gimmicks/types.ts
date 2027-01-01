import type Phaser from 'phaser';
import type { Hero } from '../hero';
import type { TownWorld } from '../world';

export interface FieldCtx {
  scene: Phaser.Scene;
  world: TownWorld;
  hero: Hero;
  /** 足を止めない、右上のひとこと */
  note(text: string): void;
  /** 選んでもらう。選ばれた番号を返す */
  ask(prompt: string, options: string[]): Promise<number>;
  /** いまの進みぐあいを記録する */
  save(): void;
}
/** 決定ボタンで使えるもの。x・y は目印を出すところ(px) */
export interface FieldTarget { id: string; x: number; y: number; use(): void | Promise<void> }

/** 街の仕掛け1つぶん。ルールは core/field にあり、ここは見た目と操作だけを持つ */
export interface Gimmick {
  /** true のあいだ、主人公を仕掛けが動かす（歩く操作は効かない） */
  readonly holding: boolean;
  /** いまの立ち位置から続けられるか（島の上や歯車の上では false） */
  readonly safe: boolean;
  /** free=会話もポーズもしていない。dt は止まっているあいだ 0 */
  update(dt: number, free: boolean): void;
  target(): FieldTarget | null;
  /** セーブの内容に見た目を合わせ直す */
  refresh(): void;
  /** 仕掛けのそばにいるあいだ、全体が見えるように止めておくカメラの中心(px)。省いた軸は主人公を追う */
  frame?(): { x?: number; y?: number } | null;
  /** E2E 用 */
  probe(): unknown;
}
