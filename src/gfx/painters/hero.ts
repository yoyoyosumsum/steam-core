import { PAL } from '../palette';
import type { Painter } from '../pixelCanvas';

// 16x24。大きな頭・額のゴーグル・赤いマフラー・革エプロン
const COL: Record<string, string> = {
  o: PAL.ink, h: '#6f402e', H: '#97603c', j: '#4a2a25',
  b: '#3d2a23', y: PAL.brass2, Y: PAL.brass3, G: PAL.glass2, g: PAL.glass4,
  s: PAL.skin1, S: PAL.skin0, t: PAL.skin2, c: '#ee8f73', e: '#2a1c24', m: '#9c4a3a',
  r: '#d8383a', R: '#97222f', q: '#f26a52',
  w: '#efe0bd', W: '#c3a97f', a: '#8b5836', A: '#623a27', B: '#b0774a',
  p: '#43506b', P: '#2f384f', k: '#4c3027', K: '#6e4836', u: PAL.iron2,
};

const DOWN = [
  '.....oooooo.....',
  '...oohHHhhhoo...',
  '..ohhHHhhhhhjo..',
  '..ohHhhhhhhhjo..',
  '.oyyyyybbyyyyyo.',
  '.oyGgGyyyyGgGyo.',
  '.oyGGGyyyyGGGyo.',
  '.oyyyyybbyyyyyo.',
  '.ohhhsjhhhshhjo.',
  '.ohsttttttttsjo.',
  '.oSstettttetsSo.',
  '..ostettttesso..',
  '..oscessssecso..',
  '...oSssmmssSo...',
  '..oqrrrrrrrrRo..',
  '.oRrrRRRRrrrrRo.',
  '.owooBaaaaAoowo.',
  '.owWoaaaaaAowWo.',
  '.owWoaAAAAAowWo.',
  '..osobbyYbboso..',
];
const LEGS_DOWN = {
  stand: ['...oaaaaaaAo....', '...oppPoppPo....', '...okKkokKko....', '...ooooooooo....'],
  l: ['...oaaaaaaAo....', '...oppPoppPo....', '...okKkooooo....', '...ooooo........'],
  r: ['...oaaaaaaAo....', '...oppPoppPo....', '...oooookKko....', '.......ooooo....'],
};

const UP = [
  '.....oooooo.....',
  '...oohHHhhhoo...',
  '..ohhHHhhhhhjo..',
  '..ohHhhhhhhhjo..',
  '.obbbbbbbbbbbbo.',
  '.obbbbbyYbbbbbo.',
  '.ohhhhhbbhhhhjo.',
  '.ohhHhhhhhhhhjo.',
  '.ohhhhhhhhhhjjo.',
  '.oshhhjhhhjhhso.',
  '.oShhjhhjhhjjSo.',
  '..ohjhhjjhhjjo..',
  '..oojohjjojooo..',
  '...oRrrrrrrRo...',
  '..oqrrrrrrrrRo..',
  '.owoRrrRrrRRowo.',
  '.owWoooqrooowWo.',
  '.owWwaoqroawwWo.',
  '.owWwaorRoawwWo.',
  '..osobbooobbso..',
];
// 左向き
const SIDE = [
  '.....oooooo.....',
  '...oohHHhhhoo...',
  '..ohhHHhhhhhjo..',
  '..ohHhhhhhhhhjo.',
  '.oyyyybbbbbbbbo.',
  '.oGgGyybbbbbbbo.',
  '.oGGGyyhhhhhhjo.',
  '.oyyyybhhhhhhjo.',
  '..ohshhhhhhhhjo.',
  '..osstsshshhhjo.',
  '..ostesssSshjo..',
  '..ostesssSsho...',
  '..osscssssSo....',
  '...omsssSSo.oo..',
  '...oqrrrrrroRro.',
  '...oRrrrRRrrrRo.',
  '....oBawwoaRroo.',
  '....oaawWwoao...',
  '....oaawWwoao...',
  '....obbssobbo...',
];
const LEGS_SIDE = {
  stand: ['....oaaaaaAo....', '.....oppPPo.....', '....okKkkko.....', '....ooooooo.....'],
  a: ['....oaaaaaAo....', '...oppPoPPPo....', '..okKko.okkko...', '..ooooo..oooo...'],
  b: ['....oaaaaaAo....', '.....opPPo......', '....okKkkoo.....', '....oooooo......'],
};

export const hero: Painter = (p, f) => {
  const dir = Math.floor(f / 4);
  const step = f % 4;
  const top = dir === 0 ? DOWN : dir === 3 ? UP : SIDE;
  // 踏み出しコマで体が1ドット沈む
  const bob = step % 2 === 1 ? 1 : 0;
  const flip = dir === 2;
  if (dir === 1 || dir === 2) {
    const legs = step === 1 ? LEGS_SIDE.a : step === 3 ? LEGS_SIDE.b : LEGS_SIDE.stand;
    p.sprite(0, 20, legs, COL, flip);
  } else {
    const legs = step === 1 ? LEGS_DOWN.l : step === 3 ? LEGS_DOWN.r : LEGS_DOWN.stand;
    p.sprite(0, 20, legs, COL, dir === 3);
  }
  p.sprite(0, bob, top, COL, flip);
};
