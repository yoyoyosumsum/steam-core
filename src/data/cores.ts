import type { CoreDef, CoreId } from '../types';

export const CORES: Record<CoreId, CoreDef> = {
  CORE_1: { id: 'CORE_1', name: 'コア1', nick: '半熱コア', desc: '下半分だけが 熱を持つ\n基本のコア。', shape: [['B', 'B'], ['R', 'R']] },
  CORE_2: { id: 'CORE_2', name: 'コア2', nick: '一点コア', desc: '一か所だけが 熱を持つ\nひかえめなコア。', shape: [['B', 'R'], ['B', 'B']] },
  CORE_3: { id: 'CORE_3', name: 'コア3', nick: '対角コア', desc: 'ななめに 熱が走る\n気まぐれなコア。', shape: [['B', 'R'], ['R', 'B']] },
  CORE_4: { id: 'CORE_4', name: 'コア4', nick: '高熱コア', desc: '一か所だけ ガラスが残った\n熱いコア。', shape: [['R', 'B'], ['R', 'R']] },
};
export const CORE_IDS: readonly CoreId[] = ['CORE_1', 'CORE_2', 'CORE_3', 'CORE_4'];
export const INITIAL_CORES: readonly CoreId[] = ['CORE_1'];
