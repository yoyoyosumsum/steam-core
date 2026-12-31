import type { CoreDef, CoreId } from '../types';

/**
 * 積んでいく2×2のモジュール。画面での名前は「モジュール1〜4」（コアは、これを積んで作る機械の心臓のほう）。
 * コードとセーブの中では CORE_1〜4 と呼ぶ。
 */
export const CORES: Record<CoreId, CoreDef> = {
  CORE_1: { id: 'CORE_1', name: 'モジュール1', nick: '半熱型', desc: '下半分だけが 熱を持つ\n基本のモジュール。', shape: [['B', 'B'], ['R', 'R']] },
  CORE_2: { id: 'CORE_2', name: 'モジュール2', nick: '一点型', desc: '一か所だけが 熱を持つ\nひかえめなモジュール。', shape: [['B', 'R'], ['B', 'B']] },
  CORE_3: { id: 'CORE_3', name: 'モジュール3', nick: '対角型', desc: 'ななめに 熱が走る\n気まぐれなモジュール。', shape: [['B', 'R'], ['R', 'B']] },
  CORE_4: { id: 'CORE_4', name: 'モジュール4', nick: '高熱型', desc: '一か所だけ ガラスが残った\n熱いモジュール。', shape: [['R', 'B'], ['R', 'R']] },
};
export const CORE_IDS: readonly CoreId[] = ['CORE_1', 'CORE_2', 'CORE_3', 'CORE_4'];
export const INITIAL_CORES: readonly CoreId[] = ['CORE_1'];
