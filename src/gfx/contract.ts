import { NPC_IDS } from '../data/npcs';
import { CORE_IDS } from '../data/cores';

/**
 * 共通テクスチャの約束事。w/h は画面px（1ドット=2px なので、描画キャンバスは w/2 x h/2 ドット）。
 * 複数フレームは横一列に並び、フレーム名は 0,1,2...。
 *
 * 差し替え方法: `src/assets/sprites/<キー>.png` を置くだけ（同じサイズ・同じフレーム並び）。
 * 街専用のタイルと小物は gfx/townTextures.ts にある。
 */
/** late=大きな一枚絵。起動のときではなく、その場所へ入るときに描く（ensureTexture） */
export interface TexDef { w: number; h: number; frames: number; note: string; late?: boolean }
const t = (w: number, h: number, frames: number, note: string): TexDef => ({ w, h, frames, note });

export const TEX: Record<string, TexDef> = {
  // ---- キャラ ----
  hero: t(32, 48, 16, '主人公の少年技師。行=向き(下,左,右,上)x4コマ歩行。index=dir*4+step、step0が立ち'),
  ...Object.fromEntries(NPC_IDS.map((id) => [`npc_${id}`, t(64, 80, 5, '0=故障(消灯・うなだれ) 1..4=修理後の待機ループ(目が灯る)')])),
  npc_lantern_doze: t(64, 80, 4, '直る前のカンテラ。0,1=居眠り 2,3=起きている(火は弱い)'),
  ...Object.fromEntries([...NPC_IDS, 'hero', 'giant'].map((id) => [`face_${id}`, t(96, 96, 3, '会話用の顔。0=故障/真剣 1=通常 2=笑顔/高揚')])),
  boss_giant: t(256, 240, 5, 'ボス全身(胸像でも可)。0,1=待機 2=攻撃 3=ひるみ 4=鎮まった後'),
  boss_town: t(128, 144, 2, '大ボイラーの間にいる姿。0=沈黙 1=暴走(目と炉が赤い)'),

  // ---- ブロック ----
  ...Object.fromEntries(CORE_IDS.map((id) => [`piece_${id}`, t(56, 56, 4, '2x2一体のガラスフレーム入りモジュール。フレーム=rot')])),
  ...Object.fromEntries(CORE_IDS.map((id) => [`coreicon_${id}`, t(40, 40, 1, 'モジュール枠に出す小型アイコン(rot0)')])),
  cell_R: t(28, 28, 1, '完成図モニター用の赤セル(継ぎ目なし。モジュールの境目を見せない)'),
  cell_B: t(28, 28, 1, '完成図モニター用の水色セル'),
  holo_R: t(28, 28, 1, 'ボス戦の背景ホログラム(赤)。線画寄り'),
  holo_B: t(28, 28, 1, 'ボス戦の背景ホログラム(水色)'),
  field_frame: t(200, 312, 1, '落下盤面の機械枠。内側168x280(左上オフセット16,16)は暗い炉内＋うっすら6x10グリッド'),
  monitor_frame: t(200, 312, 1, '完成図モニターの枠。内側は同寸で、暗緑〜紺のブラウン管風'),

  // ---- エフェクト ----
  fx_steam: t(32, 32, 4, '蒸気の塊。0→3で大きく薄く'),
  fx_spark: t(16, 16, 4, '火花'),
  fx_gear: t(32, 32, 4, '小さな歯車の回転'),
  fx_glow: t(128, 128, 1, 'なめらかな円形グロー(白)。ADD合成とtintで使う'),

  // ---- 守備モード ----
  shield: t(56, 16, 1, '主人公が動かす横長シールド'),
  bullet_steam: t(16, 16, 2, '白い蒸気弾(受け止める)'),
  bullet_volt: t(16, 24, 2, '赤い過熱電撃弾(よける)'),
  bullet_cool: t(16, 16, 2, '水色の冷却セル(拾う)'),

  // ---- 画面 ----
  bg_title: t(640, 360, 1, 'タイトル背景。夕暮れの蒸気都市の遠景'),
  bg_puzzle: t(640, 360, 1, '通常戦の背景。薄暗い機械の内部。UIの邪魔をしない低コントラスト'),
  bg_boss: t(640, 360, 1, 'ボス戦の背景。大ボイラー室'),
  bg_ending: t(640, 360, 1, 'ステージクリア。灯りが戻った街の夜明け'),
  logo: t(400, 96, 1, 'タイトルロゴ STEAM CORE'),
  title_airship: t(136, 56, 2, '空を横切る飛行船。0=夕方(タイトル) 1=朝(エンディング)'),
  title_gear: t(128, 128, 6, '隅で回る大歯車。6コマで1歯ぶん回る'),
};
