// 操作の練習が済んだかどうか。Phaser非依存。

/** 実際にやってもらう操作。できるまで先へ進まず、そのあいだツモは落ちてこない */
export type Practice = 'move' | 'rotate' | 'switch' | 'retry';

/** 左右移動は、いちど動かしてから元の列に戻せたら済み。ほかは times 回できたら済み */
export class PracticeGoal {
  private away = false;
  private count = 0;
  constructor(readonly action: Practice, readonly home: number, private readonly times = 1) {}

  /** 求めた操作が効くたびに、いまの列を渡して呼ぶ。済んだら true */
  did(x: number): boolean {
    if (this.action !== 'move') return ++this.count >= this.times;
    if (x !== this.home) this.away = true;
    return this.away && x === this.home;
  }
}
