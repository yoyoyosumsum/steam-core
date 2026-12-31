/**
 * 手触りの数値はすべてここ。F2 デバッグパネルから実行中に書き換えられるよう、
 * 定数ではなく「書き換え可能なオブジェクト」にしてある（毎フレーム参照すること）。
 */
export const BALANCE = {
  puzzle: {
    /** 1マス自然落下にかかるms。じっくり考える通常戦なので遅め */
    gravityMs: 1100,
    /** 下を押しているあいだの速さ（自然落下の何倍か） */
    softDropRate: 12,
    /** 接地してから固定されるまでの猶予ms */
    lockDelayMs: 600,
    /** 下を押しているあいだ、その猶予が減る速さ（落下ほど速めず、置く前に直す間を残す） */
    softLockRate: 4,
  },
  boss: {
    gravityMs: 750,
    softDropRate: 12,
    lockDelayMs: 280,
    softLockRate: 4,
    attackMs: 20_000,
    defenseMs: 12_000,
    damagePerCell: 2,
    perfectMultiplier: 2,
  },
  defense: {
    shieldW: 52,
    shieldSpeed: 270,
    /** 弾の基準速度px/秒。難度が上がるごとに speedPerLevel 倍ずつ速くなる */
    bulletSpeed: 138,
    speedPerLevel: 0.06,
    /** 弾が来る間隔の基準ms（難度0 → 難度最大） */
    beatMs: 430,
    beatMinMs: 330,
    /** 発射口が光ってから弾が出るまでの予告ms */
    warnMs: 420,
    steamDamage: 5,
    voltDamage: 9,
    /** 被弾直後の無敵ms。まとめて食らって即死するのを防ぐ */
    hurtInvulnMs: 260,
    /** 冷却セル1個で次の攻撃ターンが延びるms */
    coolBonusMs: 1500,
    coolBonusMaxMs: 6000,
  },
  input: { dasMs: 170, arrMs: 45 },
  /** runRate: 走っているあいだの速さ（歩きの何倍か） */
  town: { walkSpeed: 118, runRate: 1.5 },
};
