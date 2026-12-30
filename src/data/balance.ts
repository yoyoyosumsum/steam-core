/**
 * 手触りの数値はすべてここ。F2 デバッグパネルから実行中に書き換えられるよう、
 * 定数ではなく「書き換え可能なオブジェクト」にしてある（毎フレーム参照すること）。
 */
export const BALANCE = {
  puzzle: {
    /** 1マス自然落下にかかるms。じっくり考える通常戦なので遅め */
    gravityMs: 1100,
    softDropMs: 45,
    /** 接地してから固定されるまでの猶予ms */
    lockDelayMs: 600,
  },
  boss: {
    gravityMs: 750,
    softDropMs: 35,
    lockDelayMs: 280,
    attackMs: 20_000,
    defenseMs: 12_000,
    damagePerCell: 2,
    perfectMultiplier: 2,
  },
  defense: {
    shieldW: 52,
    shieldSpeed: 270,
    bulletSpeed: 125,
    steamDamage: 8,
    voltDamage: 12,
    /** 冷却セル1個で次の攻撃ターンが延びるms */
    coolBonusMs: 1500,
    coolBonusMaxMs: 6000,
  },
  input: { dasMs: 170, arrMs: 45 },
  town: { walkSpeed: 118 },
};
