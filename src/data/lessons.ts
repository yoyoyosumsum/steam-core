import type { Practice } from '../core/practice';
import type { DialogLine, Topic } from '../types';

/**
 * はじめての修理で、灯り番のカンテラが教えてくれること。
 * 右の窓に映るのは相手の「本来のコア」の形。技師はモジュールを積んで同じ形のコアを新しくこしらえ、渡してあげる。
 * 文中の {left} {a} {select} などは、いま使っている機器のボタン名に置きかわる。
 */

/** 明るく残して見せる場所。ほかは暗くなる */
export type Spot = 'monitor' | 'field' | 'piece' | 'slots' | 'keys' | 'lamps';
export interface LessonStep {
  focus?: readonly Spot[];
  say?: readonly DialogLine[];
  /** times: 何回できたら済みか。move は回数ではなく「動かして元の場所に戻せたら」済み */
  practice?: { action: Practice; times?: number; prompt: string };
}
const l = (text: string, face: 0 | 1 | 2 = 1, more: Partial<DialogLine> = {}): DialogLine => ({ who: 'lantern', text, face, ...more });

export const LESSONS: Record<Topic, readonly LessonStep[]> = {
  // 1問目の前: 画面の見かたと、動かしかた
  screen: [
    { say: [l('ほれ！ これが コアを 作る 画面じゃ。\n老いぼれた コアの かわりを こしらえるぞい！', 2)] },
    { focus: ['monitor'], say: [l('右の 窓に 映っとるのが わしの コアの\n本来の 形じゃ。 ほれぼれ するじゃろ？')] },
    { focus: ['field'], say: [l('まんなかの 枠が おまえさんの 作業台。\nここで 同じ 形の コアを 組んどくれ。')] },
    { focus: ['piece'], say: [l('上に 浮いとる 四角いのが 『モジュール』。\nこいつを 積んで コアに していくんじゃ。')] },
    { focus: ['field', 'keys'], practice: { action: 'move', prompt: '{left} {right} で 動かして\n元の 場所に もどす' } },
    { focus: ['piece'], say: [l('うまい うまい！ 次は 向きじゃ。\n赤い 熱の 場所を よーく 見ておれ。', 2)] },
    { focus: ['field', 'keys'], practice: { action: 'rotate', times: 2, prompt: '{a} か {b} で\nくるっと 回す' } },
    { focus: ['field'], say: [l('下に 見える 白い 枠が 落ちる 先じゃ。\n場所が 決まったら {up} で ストン！')] },
    { say: [l('急がんで ええ。 右の 形と 見くらべながら\nわしの 新しい コアを 作ってみい！', 2)] },
  ],
  // 2問目の前: モジュールは割れない・消えない
  solid: [
    { say: [l('おお…… 胸が ぽかぽか してきたぞい……\n…………ぐう…………', 0, { speed: 45 }), l('ほわっ！？ ね 寝とらん 寝とらん！\nおまえさんの 腕に うっとり しとったんじゃ！', 2, { shake: true })] },
    { focus: ['monitor'], say: [l('お次の コアは ちいと 背が 高い。\n下の ほうから 順に 見ていくと いい。')] },
    { focus: ['field'], say: [l('モジュールは 割れも 崩れも せん。 片足でも\n引っかかれば そこで ピタッと 止まる。'), l('下に すきまが 空いても 平気じゃ。\n横に ならんでも 消えたりは せん。')] },
  ],
  // 新しいモジュールを手に入れた直後: 切替
  switch: [
    { focus: ['slots'], say: [l('ほほう！ 上の 棚に モジュールが 二つ\nならんだ じゃろ？', 2), l('明るい ほうが いま 使っとる モジュールじゃ。\nこいつは いつでも 切り替えられる！')] },
    { focus: ['slots', 'piece', 'keys'], practice: { action: 'switch', times: 2, prompt: '{l} / {r} で\nモジュールを 切り替え' } },
    { focus: ['piece'], say: [l('そうそう！ 降りてくる 途中でも\n替えられるぞい。 向きは そのままじゃ。', 2)] },
    { focus: ['monitor'], say: [l('お次の コアは 二つを 使い分けんと\nできん 形じゃ。 さあ 仕上げと いこう！', 2)] },
  ],
  // 置き間違えて、もう本来の形にならなくなったとき
  retry: [
    { focus: ['field'], say: [l('おっと！ このままだと わしの コアの\n本来の 形に ならんのう。'), l('なあに 技師なら だれでも 通る 道じゃ！\nほっほっほ！', 2)] },
    { focus: ['keys'], say: [l('そんな ときは {select} じゃ。 積んだ モジュールを\n片づけて はじめから 作り直せる。')] },
    { focus: ['lamps'], say: [l('ただし できるのは この 電球の 数だけ。\n使いきると わしが 眠っちまうぞい！')] },
    { focus: ['field', 'lamps', 'keys'], practice: { action: 'retry', times: 1, prompt: '{select} で\nやり直す' } },
  ],
};
// 盤面の上に出す短いひとこと。盤面の幅に収めるため、1行は全角10文字まで
/** もう教わったあとで、また置き間違えたとき */
export const STUCK_NOTICE = '本来の 形と\nずれちまったのう\n{select} で\nやり直せるぞい！';
/** 電球を使いきっているとき。もうやり直せないので、出直しをすすめる */
export const STUCK_LAST_NOTICE = 'ずれちまったのう\nもう 電球が 無い\n{select} で\n出直そうかのう';
export const AFTER_RETRY_NOTICE = 'その 調子じゃ！\nもういちど！';
export const REPLAY_PROMPT: DialogLine = l('やりかたを もういちど 聞くかい？');
export const REPLAY_OPTIONS = ['聞く', 'だいじょうぶ'];
