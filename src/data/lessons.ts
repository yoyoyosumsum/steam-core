import type { DialogLine, Topic } from '../types';

/**
 * はじめての修理で、灯り番のカンテラが教えてくれること。
 * 文中の {left} {a} {select} などは、いま使っている機器のボタン名に置きかわる。
 */

/** 明るく残して見せる場所。ほかは暗くなる */
export type Spot = 'monitor' | 'field' | 'piece' | 'slots' | 'keys' | 'lamps';
/** 実際にやってもらう操作。できるまで先へ進まず、そのあいだツモは落ちてこない */
export type Practice = 'move' | 'rotate' | 'switch' | 'retry';
export interface LessonStep {
  focus?: readonly Spot[];
  say?: readonly DialogLine[];
  practice?: { action: Practice; times: number; prompt: string };
}
const l = (text: string, face: 0 | 1 | 2 = 1, more: Partial<DialogLine> = {}): DialogLine => ({ who: 'lantern', text, face, ...more });

export const LESSONS: Record<Topic, readonly LessonStep[]> = {
  // 1問目の前: 画面の見かたと、動かしかた
  screen: [
    { say: [l('ほれ！ これが コアを 直す 画面じゃ。\nわしの 胸の 中が まる見え じゃろ？', 2)] },
    { focus: ['monitor'], say: [l('右の 窓に 映っとるのが 『お題』。\nわしが 欲しがっとる コアの 形じゃ。')] },
    { focus: ['field'], say: [l('まんなかの 枠が わしの 胸の 中。\nここに お題と 同じ 形を 組んどくれ。')] },
    { focus: ['piece'], say: [l('上に 浮いとる 四角いのが 『ツモ』じゃ。\nこいつを 積んで 形に していく。')] },
    { focus: ['field', 'keys'], practice: { action: 'move', times: 2, prompt: '{left} {right} で\n左右に 動かす' } },
    { focus: ['piece'], say: [l('うまい うまい！ 次は 向きじゃ。\n赤い 熱の 場所を よーく 見ておれ。', 2)] },
    { focus: ['field', 'keys'], practice: { action: 'rotate', times: 2, prompt: '{a} か {b} で\nくるっと 回す' } },
    { focus: ['field'], say: [l('下に 見える 白い 枠が 落ちる 先じゃ。\n場所が 決まったら {up} で ストン！')] },
    { say: [l('急がんで ええ。 右の お題と\n見くらべながら 組んでみい！', 2)] },
  ],
  // 2問目の前: ツモは割れない・消えない
  solid: [
    { say: [l('おお…… 胸が ぽかぽか してきたぞい……\n…………ぐう…………', 0, { speed: 45 }), l('ほわっ！？ ね 寝とらん 寝とらん！\nおまえさんの 腕に うっとり しとったんじゃ！', 2, { shake: true })] },
    { focus: ['monitor'], say: [l('お次は ちいと 背が 高い。\n下の ほうから 順に 見ていくと いい。')] },
    { focus: ['field'], say: [l('ツモは 割れも 崩れも せん。 片足でも\n引っかかれば そこで ピタッと 止まる。'), l('下に すきまが 空いても 平気じゃ。\n横に ならんでも 消えたりは せん。')] },
  ],
  // 新しいコアを手に入れた直後: ツモの切替
  switch: [
    { focus: ['slots'], say: [l('ほほう！ 上の 棚に コアが 二つ\nならんだ じゃろ？', 2), l('明るい ほうが いま 使っとる ツモじゃ。\nこいつは いつでも 切り替えられる！')] },
    { focus: ['slots', 'piece', 'keys'], practice: { action: 'switch', times: 2, prompt: '{l} / {r} で\nツモを 切り替え' } },
    { focus: ['piece'], say: [l('そうそう！ 降りてくる 途中でも\n替えられるぞい。 向きは そのままじゃ。', 2)] },
    { focus: ['monitor'], say: [l('今度の お題は 二つを 使い分けんと\nできん 形じゃ。 さあ 仕上げと いこう！', 2)] },
  ],
  // 置き間違えて、もうお題の形にならなくなったとき
  retry: [
    { focus: ['field'], say: [l('おっと！ このままだと お題と\n同じ 形に ならんのう。'), l('なあに 技師なら だれでも 通る 道じゃ！\nほっほっほ！', 2)] },
    { focus: ['keys'], say: [l('そんな ときは {select} じゃ。 積んだ ツモを\n片づけて この 問題を やり直せる。')] },
    { focus: ['lamps'], say: [l('ただし できるのは この 電球の 数だけ。\n使いきると わしが 眠っちまうぞい！')] },
    { focus: ['field', 'lamps', 'keys'], practice: { action: 'retry', times: 1, prompt: '{select} で\nやり直す' } },
  ],
};
// 盤面の上に出す短いひとこと。盤面の幅に収めるため、1行は全角10文字まで
/** もう教わったあとで、また置き間違えたとき */
export const STUCK_NOTICE = 'お題と\nずれちまったのう\n{select} で\nやり直せるぞい！';
/** 電球を使いきっているとき。もうやり直せないので、出直しをすすめる */
export const STUCK_LAST_NOTICE = 'ずれちまったのう\nもう 電球が 無い\n{select} で\n出直そうかのう';
export const AFTER_RETRY_NOTICE = 'その 調子じゃ！\nもういちど！';
export const REPLAY_PROMPT: DialogLine = l('やりかたを もういちど 聞くかい？');
export const REPLAY_OPTIONS = ['聞く', 'だいじょうぶ'];
