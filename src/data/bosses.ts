import type { BossDef, BossId } from '../types';
import { BALANCE } from './balance';

const giant: BossDef = {
  id: 'giant',
  name: '暴走蒸気巨兵',
  hp: 320,
  playerHp: 100,
  get attackMs() { return BALANCE.boss.attackMs; },
  get defenseMs() { return BALANCE.boss.defenseMs; },
  blueprints: [
    {
      deck: ['CORE_1', 'CORE_3', 'CORE_4'],
      rows: ['..BB..', '..RR..', 'RBRRBR', 'BRBBRB', 'BRBRRB', 'RRRBRR', '.BRRB.', '.BRRB.'],
      solution: [['CORE_1', 3, 1], ['CORE_1', 1, 3], ['CORE_4', 3, 0], ['CORE_3', 0, 2], ['CORE_4', 0, 4], ['CORE_3', 1, 0], ['CORE_1', 2, 2], ['CORE_3', 0, 4], ['CORE_1', 0, 2]],
    },
    {
      deck: ['CORE_1', 'CORE_2', 'CORE_4'],
      rows: ['.BBBB.', '.BRRB.', '.RRRR.', '.RBBR.', 'BRRRRB', 'BRBRRB', 'BRBBRB', 'RRRRRR'],
      solution: [['CORE_4', 3, 0], ['CORE_1', 0, 2], ['CORE_4', 0, 4], ['CORE_1', 3, 0], ['CORE_4', 2, 2], ['CORE_1', 1, 4], ['CORE_4', 1, 1], ['CORE_4', 2, 3], ['CORE_2', 1, 1], ['CORE_2', 2, 3]],
    },
    {
      deck: ['CORE_2', 'CORE_3', 'CORE_4'],
      rows: ['RBBBBR', 'BRBRRB', 'BRRRRB', 'BBRBBB', '.BRRB.', '.RBBR.', 'RB..BR', 'RR..RR'],
      solution: [['CORE_4', 0, 0], ['CORE_4', 3, 4], ['CORE_3', 0, 1], ['CORE_3', 1, 3], ['CORE_2', 0, 0], ['CORE_4', 1, 2], ['CORE_2', 3, 4], ['CORE_3', 1, 0], ['CORE_2', 1, 2], ['CORE_3', 0, 4]],
    },
  ],
  dialogue: {
    intro: [
      { who: 'narr', text: '＊ 地面の底から 重たい音がする。' },
      { who: 'giant', text: 'ゴ……ゴゴ……\nアツ……イ…………', face: 0, speed: 60, shake: true },
      { who: 'giant', text: 'トマレ……ナイ……\nダレカ…… トメテ……クレ……', face: 0, speed: 60 },
      { who: 'hero', text: '（この街の 大ボイラーだ。\n　 熱がたまりすぎて 暴れてる……！）', face: 1 },
      { who: 'hero', text: '（コアに 正しい熱の形を たたきこめば\n　 きっと 直せる！）', face: 2 },
    ],
    barks: [
      'アツイ…… アツイ……！',
      'ニゲロ…… チイサイノ……',
      'ウデガ…… カッテニ…… ウゴク……',
      'ソノ カタチ…… シッテイル……',
      'マダ…… トマレナイ……！',
    ],
    halfHp: [
      { who: 'giant', text: 'ピシッ……', face: 0, shake: true },
      { who: 'hero', text: '（胸の装甲が ひらいた！\n　 蒸気が強くなる…… 気をつけて！）', face: 1 },
    ],
    defeated: [
      { who: 'giant', text: '………………', face: 0, speed: 90 },
      { who: 'giant', text: '……ああ。 すずしい。', face: 1, speed: 60 },
      { who: 'giant', text: 'ひさしぶりに しずかだ。\nありがとう 小さな技師さん。', face: 2 },
    ],
    lose: [
      { who: 'narr', text: '＊ 蒸気に まかれて 目の前が 白くなった……' },
      { who: 'giant', text: 'ニゲロ…… ト…… イッタノニ……', face: 0, speed: 50 },
    ],
  },
};

export const BOSSES: Record<BossId, BossDef> = { giant };
