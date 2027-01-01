// 街の場所（門前広場・汽車の広場・バルブ広場・時計塔・配電街・溶鉱炉・大ボイラーの間）の地面と壁。地形データから描く。廊下は ways.ts
import { TILE } from '../../config';
import type { AreaDef } from '../../data/areaTypes';
import { FOUNDRY } from '../../data/districtMaps';
import { GEAR_WALLS, HEARTH, ISLAND_X, MAZES, PILOT, WIRES } from '../../data/fields';
import { GATE, GATE_PATH, GATE_ROUND, GATE_YARD, STATION } from '../../data/townMap';
import type { AreaId } from '../../types';
import { PAL } from '../palette';
import type { Painter, PixelCanvas } from '../pixelCanvas';
import { litter, pipes, type At } from './tunnel';
import { Buf, brickAt, flange, h2, noise, pipeH, pipeV, shade, stones, type BrickColors } from './util';

const T = TILE / 2;
const COPPER = [PAL.copper0, PAL.copper1, PAL.copper2, PAL.copper3] as const;
const BRASS = [PAL.brass0, PAL.brass1, PAL.brass2, PAL.brass3] as const;
const IRON = [PAL.iron0, PAL.iron1, PAL.iron2, PAL.iron3] as const;
const OPEN = '.=%:+HIgG';
const OUT_BRICK: BrickColors = { gap: '#443a3d', tones: ['#6b5f5c', '#756861', '#625653'], hi: '#8c7d72' };

export interface Theme {
  /** 石畳: 石の色・目地・光・影。石の大きさ */
  floor: { tones: readonly string[]; gap: string; hi: string; lo: string; h: number; w: number };
  brick: BrickColors;
  top: { tones: readonly string[]; gap: string; hi: string; lo: string; rim: string };
  moss: boolean;
}
/** 石や煉瓦の色。場所の中の位置で変えられる */
export type ThemeAt = (x: number, y: number) => Theme;
/** 地形の記号とは別に、その1ドットだけ塗り替える。null ならいつもの色 */
export type Hook = (x: number, y: number, tile: string, th: Theme) => string | null;
const TOWN: Theme = { floor: { tones: ['#6d6360', '#756a64', '#655b59', '#7a6e66'], gap: '#463e41', hi: '#8b7e74', lo: '#574e4e', h: 6, w: 10 }, brick: { gap: '#3b2427', tones: ['#6c3d38', '#74413a', '#80493e', '#673834'], hi: '#94584a' }, top: { tones: ['#5a4c4d', '#635453', '#544748'], gap: '#3a2f33', hi: '#786664', lo: '#4a3e40', rim: '#a89388' }, moss: true };
export const THEME = {
  gate: { ...TOWN, brick: OUT_BRICK }, station: TOWN, plaza: TOWN,
  // 時計塔: 真鍮と緑青
  tower: { floor: { tones: ['#8a7658', '#94805f', '#7f6c50'], gap: '#4f4232', hi: '#a8946f', lo: '#6c5b43', h: 8, w: 14 }, brick: { gap: '#25352f', tones: ['#466055', '#4d695d', '#3f574d'], hi: '#688a79' }, top: { tones: ['#46574e', '#4e6057', '#3e4f47'], gap: '#2a3631', hi: '#66796e', lo: '#35433c', rim: '#86a093' }, moss: false },
  // 配電街: 夜の青
  alley: { floor: { tones: ['#565c74', '#5f657e', '#4d5369', '#646a84'], gap: '#33374a', hi: '#7d85a2', lo: '#444960', h: 6, w: 10 }, brick: { gap: '#1d2036', tones: ['#353a5c', '#3c4268', '#2f3352'], hi: '#555d8a' }, top: { tones: ['#3b405a', '#434863', '#353a52'], gap: '#22253a', hi: '#5a6080', lo: '#2d3147', rim: '#767da0' }, moss: false },
  // 溶鉱炉: 赤煉瓦とすす
  foundry: { floor: { tones: ['#64504c', '#6e5852', '#5a4845'], gap: '#3a2c2c', hi: '#846a60', lo: '#4b3b39', h: 7, w: 12 }, brick: { gap: '#2b1a1c', tones: ['#5c3330', '#663a34', '#512d2b'], hi: '#84503f' }, top: { tones: ['#4b3a3a', '#544141', '#433434'], gap: '#2c2124', hi: '#6b5453', lo: '#392c2d', rim: '#8d6f68' }, moss: false },
  hall: { floor: { tones: ['#4f4a55', '#57525e', '#47424c'], gap: '#2c2833', hi: '#6e6876', lo: '#3c3843', h: 8, w: 12 }, brick: { gap: '#2b2129', tones: ['#4a3740', '#523d43', '#443239'], hi: '#66494a' }, top: { tones: ['#4a4048', '#534850', '#423840'], gap: '#2a232a', hi: '#6a5d66', lo: '#3a3138', rim: '#85747e' }, moss: false },
} satisfies Partial<Record<AreaId, Theme>>;

function plaza(x: number, y: number): string {
  return stones(x, y, 6, 9, ['#8b7d6c', '#93856f', '#827566', '#9a7350', '#9a8b75'], '#54483f', '#ab9b82', '#75685a', 5);
}
export function base(b: Buf, at: At, themeAt: ThemeAt, hook?: Hook): void {
  for (let y = 0; y < b.h; y++) for (let x = 0; x < b.w; x++) {
    const tx = Math.floor(x / T); const ty = Math.floor(y / T);
    const lx = x % T; const ly = y % T;
    const t = at(tx, ty);
    const th = themeAt(x, y);
    const { floor: f, top } = th;
    let c: string = '#14101a';
    const own = hook?.(x, y, t, th);
    if (own) { b.set(x, y, own); continue; }
    switch (t) {
      case '.': case 'I': c = stones(x, y, f.h, f.w, f.tones, f.gap, f.hi, f.lo, 1); break;
      case ':': c = plaza(x, y); break;
      case '=': {
        const px = x % 32; const py = y % 32;
        c = (Math.floor(x / 32) + Math.floor(y / 32)) % 2 ? '#514f5b' : '#4b4955';
        if (px === 0 || py === 0) c = '#2f2c37'; else if (px === 1 || py === 1) c = '#6b6a77';
        else if ((px === 4 || px === 28) && (py === 4 || py === 28)) c = '#8a8a96';
        else if ((px + py) % 8 === 0 && py % 8 === (px % 16 < 8 ? 3 : 5)) c = '#605e6b';
        break;
      }
      case '%': c = lx % 4 === 0 || ly % 4 === 0 ? ((lx + ly) % 8 === 0 ? '#8a8a96' : '#5d5c69') : '#1d1820'; if (lx === 0 || ly === 0) c = '#6b6a77'; break;
      case '~': c = '#23424a'; break;
      case '+': c = h2(x, y, 4) > 0.55 ? '#5c5250' : h2(x, y, 6) > 0.4 ? '#4c4344' : '#6b605a'; break;
      case 'T': c = stones(x, y, 8, 12, top.tones, top.gap, top.hi, top.lo, 31); break;
      case 'F': c = brickAt(x, y, th.brick, 40); break;
      case 's': c = '#cfc3bd'; break;
      default: if (h2(x >> 2, y >> 2, 3) > 0.9) c = '#1a1521';
    }
    b.set(x, y, c);
  }
}
/** びょうで留めた鉄板の床。時計塔と、その手前の廊下 */
export function plate(x: number, y: number): string {
  const lx = x % 16; const ly = y % 16;
  if (!lx || !ly) return '#33323a';
  if (lx === 1 || ly === 1) return '#928e85';
  if (lx === 15 || ly === 15) return '#484750';
  const rx = lx === 3 || lx === 12; const ry = ly === 3 || ly === 12;
  if (rx && ry) return PAL.brass2;
  if ((lx === 4 || lx === 13) && (ly === 4 || ly === 13)) return '#3b3a45';
  // すべり止めの、ななめの山
  if (lx > 4 && lx < 12 && ly > 4 && ly < 12 && (Math.floor(lx / 4) + Math.floor(ly / 4)) % 2 === ((lx + ly) % 4 === 0 ? 0 : 2)) return '#84817a';
  return h2(Math.floor(x / 16), Math.floor(y / 16), 7) > 0.5 ? '#6b6964' : '#625f5f';
}
/** 汚れ・苔・壁の影・角の光 */
export function weather(b: Buf, at: At, themeAt: ThemeAt): void {
  for (let y = 0; y < b.h; y++) for (let x = 0; x < b.w; x++) {
    const tx = Math.floor(x / T); const ty = Math.floor(y / T);
    const lx = x % T; const ly = y % T;
    const t = at(tx, ty);
    const th = themeAt(x, y);
    if (OPEN.includes(t)) {
      const m = 0.87 + noise(x, y, 42, 51) * 0.25;
      b.mul(x, y, m, m, m * 1.01);
      if (t !== 'g' && t !== 'G') {
        if (noise(x, y, 17, 90) > 0.82) b.mul(x, y, 0.8, 0.8, 0.86);
        if (th.moss && (t === '.' || t === ':')) {
          const wet = at(tx, Math.floor((y - 10) / T)) === 'F' || at(tx, Math.floor((y + 12) / T)) === '~' || at(tx, Math.floor((y - 12) / T)) === '~';
          if (noise(x, y, 11, 63) > (wet ? 0.6 : 0.87) && h2(x, y, 64) > 0.45) b.set(x, y, h2(x, y, 65) > 0.6 ? '#76845a' : PAL.moss);
        }
      }
      if (at(tx, ty - 1) === 'F' && ly < 7) b.mul(x, y, 0.55 + ly * 0.06);
      if ('TF'.includes(at(tx - 1, ty)) && lx < 5) b.mul(x, y, 0.66 + lx * 0.07);
    } else if (t === 'F') {
      let top = ty;
      while (top > 0 && at(tx, top - 1) === 'F') top--;
      const d = y - top * T;
      if (d < 5) b.mul(x, y, 0.62 + d * 0.05);
      if (at(tx, ty + 1) !== 'F' && ly > 8) { const k = 0.9 - (ly - 8) * 0.035; b.mul(x, y, k, k * 1.02, k * 1.02); }
      const s = noise(x, y / 3, 8, 71);
      if (s > 0.64) b.mul(x, y, 0.84, 0.82, 0.84);
      if (s < 0.2 && h2(x, y, 72) > 0.5) b.mul(x, y, 1.12, 1.08, 1.04);
      if ('T#'.includes(at(tx - 1, ty)) && lx < 3) b.mul(x, y, 0.6 + lx * 0.12);
    } else if (t === 'T') {
      b.mul(x, y, 0.84 + noise(x, y, 20, 33) * 0.3);
      const { rim } = th.top;
      const down = at(tx, ty + 1); const up = at(tx, ty - 1); const right = at(tx + 1, ty); const left = at(tx - 1, ty);
      if (down === 'F') { if (ly === 15) b.set(x, y, '#231c25'); else if (ly === 14) b.mul(x, y, 1.25); else if (ly === 13) b.set(x, y, rim); }
      if (!'TF#'.includes(up) && ly < 2) b.set(x, y, ly === 0 ? '#231c25' : rim);
      if (!'TF#'.includes(down) && ly > 13) b.set(x, y, ly === 15 ? '#231c25' : rim);
      if (!'T#'.includes(right) && lx > 13) b.set(x, y, lx === 15 ? '#231c25' : rim);
      if (!'T#'.includes(left) && lx < 2) b.set(x, y, lx === 0 ? '#231c25' : rim);
      if (up === '#' && ly < 1 || down === '#' && ly > 14 || left === '#' && lx < 1 || right === '#' && lx > 14) b.set(x, y, '#231c25');
    } else if (t === '~') {
      // 北側の護岸の正面
      if (at(tx, ty - 1) !== '~' && ly < 9) {
        b.set(x, y, ly === 0 ? '#a49a8c' : brickAt(x, y, { gap: '#352f35', tones: ['#5d5557', '#665d5c', '#554d51'], hi: '#7f7670' }, 44, 10, 5));
        if (ly > 5) b.mul(x, y, 0.6, 0.72, 0.7);
        if (noise(x, 0, 6, 47) > 0.62 && ly > 3 && h2(x, y, 48) > 0.35) b.set(x, y, '#5b7350');
      } else if (at(tx, ty + 1) !== '~' && ly > 13) b.set(x, y, ly === 15 ? '#8f867b' : '#2c2a30');
    }
  }
}

// ---------------------------------------------------------------- 門前広場
const GRAVEL = (x: number, y: number): string => stones(x, y, 4, 5, ['#8f7a62', '#87725c', '#978268'], '#6d5a4a', '#a8927a', '#7a6652', 9);
/** 砂利道の折れ線までの距離（タイル） */
function pathGap(x: number, y: number): number {
  let d = Infinity;
  for (let i = 1; i < GATE_PATH.length; i++) {
    const [ax, ay] = GATE_PATH[i - 1]; const [bx, by] = GATE_PATH[i];
    const k = Math.max(0, Math.min(1, ((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / ((bx - ax) ** 2 + (by - ay) ** 2)));
    d = Math.min(d, Math.hypot(x - ax - (bx - ax) * k, y - ay - (by - ay) * k));
  }
  return d;
}
/** マスの真ん中が道から3タイルより遠い */
const farTile = ((): ((tx: number, ty: number) => boolean) => {
  const memo = new Map<number, boolean>();
  return (tx, ty) => {
    const k = ty * 100 + tx;
    let v = memo.get(k);
    if (v === undefined) memo.set(k, (v = pathGap(tx + 0.5, ty + 0.5) > 3));
    return v;
  };
})();
const roundAt = (x: number, y: number): number => Math.hypot((x - GATE_ROUND.x) / GATE_ROUND.rx, (y - GATE_ROUND.y) / GATE_ROUND.ry);
/** 草地の上に、坑道の口から門まで続く砂利道と、噴水をかこむ丸い敷石を描く */
const yard: Hook = (x, y, t) => {
  if (t !== 'G') return null;
  const tx = x / T; const ty = y / T;
  const r = roundAt(tx, ty);
  if (r < 1) return r > 0.95 ? '#4b4143' : r > 0.9 ? (h2(Math.floor(Math.atan2(ty - GATE_ROUND.y, tx - GATE_ROUND.x) * 14), 1, 84) > 0.5 ? '#a49a8c' : '#8f867b') : plaza(x, y);
  // 縁はなだらかに揺らす。道から遠いマスでは、距離を細かく測らない
  const d = (farTile(Math.floor(tx), Math.floor(ty)) ? 9 : pathGap(tx, ty)) + (noise(x, y, 11, 80) - 0.5) * 0.9 + (h2(x, y, 81) - 0.5) * 0.3;
  if (d < 1.3) return GRAVEL(x, y);
  const v = noise(x, y, 14, 21) * 0.7 + h2(x, y, 3) * 0.3;
  if (d < 1.5 && v > 0.4) return '#6d6a48';
  return v > 0.62 ? '#6f7a4c' : v > 0.42 ? '#606c44' : v > 0.28 ? '#54603e' : '#4a5438';
};
/** 雲海: もこもこの蒸気。岸へ少しだけ乗り上げる */
function clouds(p: PixelCanvas, at: At): void {
  const sea = (x: number, y: number) => at(Math.floor(x / T), Math.floor(y / T)) === 's';
  const pier = (x: number, y: number) => '=%'.includes(at(Math.floor(x / T), Math.floor(y / T)));
  for (let row = 0, y = -4; y < p.h + 8; row++, y += 8) for (let x = -6 + (row % 2) * 5; x < p.w + 8; x += 9) {
    const cx = x + Math.floor(h2(x, row, 7) * 6); const cy = y + Math.floor(h2(x, row, 9) * 6);
    if (!sea(cx, cy) || pier(cx - 11, cy) || pier(cx + 11, cy) || pier(cx - 11, cy - 8) || pier(cx + 11, cy - 8)) continue;
    const r = 8 + Math.floor(h2(x, row, 8) * 5);
    // 岸ぎわは影になって少し濃い
    const shore = !sea(cx, cy - 14) || !sea(cx - 14, cy) || !sea(cx + 14, cy);
    p.ellipse(cx, cy + 2, r, r * 0.8, shore ? '#a99aa0' : '#bdaeae').ellipse(cx - 1, cy, r - 1, r * 0.7, shore ? '#c4b6b2' : '#d5c9c2').ellipse(cx - 2, cy - 2, r * 0.6, r * 0.4, '#e6dcd2');
  }
}
function gateYard(p: PixelCanvas): void {
  const at: At = (tx, ty) => GATE_YARD.rows[ty]?.[tx] ?? 's';
  const tile = (x: number, y: number) => at(Math.floor(x / T), Math.floor(y / T));
  clouds(p, at);
  // 雲海をわたる渡り板。手すりと支柱、地下へ下りる段
  const top = 33 * T; const end = GATE_YARD.rows.length * T; const x0 = 8 * T; const w = 4 * T;
  for (const x of [x0, x0 + w - 3]) {
    p.rect(x, top - 2, 3, end - top + 2, PAL.brass1).rect(x, top - 2, 1, end - top + 2, PAL.brass3).rect(x + 2, top - 2, 1, end - top + 2, PAL.brass0);
    for (let y = top - 3; y < end; y += 14) p.rect(x - 1, y, 5, 5, PAL.ink).rect(x, y + 1, 3, 3, PAL.brass2).rect(x, y + 1, 3, 1, PAL.brass3);
  }
  p.rect(x0 + 3, top - 2, w - 6, 2, PAL.iron3).rect(x0 + 3, top, w - 6, 1, '#2f2c37');
  for (let j = 0; j < T; j++) p.rect(x0 + 3, end - T + j, w - 6, 1, `rgba(23,19,26,${(0.75 * j / T).toFixed(3)})`);

  // 草むらの葉・花・小石。道と敷石の上には落とさない
  for (let i = 0; i < 2600; i++) {
    const x = Math.floor(h2(i, 1, 200) * p.w); const y = 3 * T + Math.floor(h2(i, 2, 200) * (p.h - 6 * T));
    if (tile(x, y) !== 'G' || tile(x + 3, y + 3) !== 'G') continue;
    const near = farTile(Math.floor(x / T), Math.floor(y / T)) ? 9 : pathGap(x / T, y / T); const k = h2(i, 3, 200);
    if (roundAt(x / T, y / T) < 1.06) continue;
    if (near < 1.7) { if (near < 1.1 && h2(i, 4, 200) > 0.6) p.rect(x, y, 2, 1, '#b9a488').px(x, y + 1, '#65533f'); continue; }
    if (k < 0.74) p.px(x, y, '#8a955c').px(x, y + 1, '#6f7a4c').px(x + 2, y + 1, '#8a955c').px(x + 1, y + 2, '#434c33');
    else if (k < 0.82) p.px(x, y, PAL.brass3).px(x, y + 1, '#54603e');
    else if (k < 0.86) p.px(x, y, '#d9cfe0').px(x + 1, y, '#b9a6c4').px(x, y + 1, '#54603e');
    else if (k < 0.9) p.rect(x, y, 3, 2, '#a49a8c').rect(x, y + 2, 3, 1, '#3f4632');
  }

  // 街の壁(外側): 石の控え壁、配管、つた
  const sy = (GATE.y + 1) * T; const g0 = GATE.x * T; const g1 = (GATE.x + GATE.w) * T;
  for (const bx of [2, 6.5, 11, 15.5, 20, GATE.x - 4.5, GATE.x + GATE.w + 2.5, 40]) {
    const x = Math.round(bx * T);
    p.rect(x, sy - 2, 18, 34, '#7a6c66').rect(x, sy - 2, 2, 34, '#97877c').rect(x + 16, sy - 2, 2, 34, '#4b4143').rect(x - 1, sy - 4, 20, 3, '#a49a8c').rect(x - 1, sy - 1, 20, 1, '#443a3d');
    for (let j = 6; j < 32; j += 7) p.rect(x + 2, sy + j, 14, 1, '#5b5050');
    p.rect(x - 1, sy + 28, 20, 4, '#675a57').rect(x - 1, sy + 28, 20, 1, '#8c7d72');
    shade(p, x + 18, sy + 1, 3, 31, 0.35);
  }
  pipeH(p, 0, sy + 9, g0 - 8, BRASS, 5); pipeH(p, g1 + 8, sy + 9, p.w - g1 - 8, BRASS, 5);
  for (const bx of [4.8, 9.2, 13.8, 18.2, 22.6, 27.4, GATE.x + GATE.w + 1.2, 38.4, 42.4]) flange(p, Math.round(bx * T), sy + 7, 4, 9, BRASS);
  for (let x = 0; x < p.w; x++) if (tile(x, sy + 30) === 'F' && noise(x, 0, 5, 220) > 0.55) for (let j = 0; j < 6 + h2(x, 1, 221) * 5; j++) if (h2(x, j, 222) > 0.3) p.px(x, sy + 31 - j, j < 3 ? '#606c44' : '#54603e');
}

// ---------------------------------------------------------------- 汽車の広場
function rails(p: PixelCanvas, y: number, x0: number, x1: number): void {
  for (let i = x0 * T; i < x1 * T; i += 11) for (let j = 7; j < 27; j++) p.rect(i, y * T + j, 6, 1, j === 7 ? '#8a6146' : j === 26 ? '#3d2a23' : h2(i, j, 8) > 0.7 ? '#5d3f2e' : '#6a4632');
  for (const r of [10, 22]) p.rect(x0 * T, y * T + r, (x1 - x0) * T, 1, '#b4b5b8').rect(x0 * T, y * T + r + 1, (x1 - x0) * T, 1, '#85868f').rect(x0 * T, y * T + r + 2, (x1 - x0) * T, 1, '#3b3a45');
}
function station(p: PixelCanvas): void {
  const y = 8; const W0 = STATION.rows[0].length;
  rails(p, y, 1, W0);
  // ホームの縁石と、線路をわたる踏み板
  for (const [a, b] of [[1, 18], [22, W0]]) for (const [ey, c0, c1] of [[y * T - 4, '#b0a594', '#6b605a'], [(y + 2) * T, '#8f867b', '#5b5050']] as const) {
    p.rect(a * T, ey, (b - a) * T, 3, c0).rect(a * T, ey + 3, (b - a) * T, 1, c1);
    for (let x = a * T + 10; x < b * T; x += 12) p.rect(x, ey, 1, 3, c1);
  }
  for (let x = a0(18); x < a0(22); x += 8) p.rect(x, y * T - 2, 8, 2 * T + 4, '#3d2a23').rect(x, y * T - 1, 7, 2 * T + 2, h2(x, 1, 8) > 0.5 ? '#7d5a40' : '#72503a').rect(x, y * T - 1, 1, 2 * T + 2, '#946c4c');
  for (const r of [10, 22]) p.rect(18 * T, y * T + r, 4 * T, 2, '#9fa0a6').rect(18 * T, y * T + r + 2, 4 * T, 1, '#2f2c37');
  p.rect(T - 2, y * T + 5, 6, 22, PAL.ink).rect(T - 1, y * T + 6, 4, 20, PAL.hot1).rect(T - 1, y * T + 10, 4, 3, PAL.cream).rect(T - 1, y * T + 18, 4, 3, PAL.cream); // 車止め
  // 広場の真ん中の、羅針盤のもよう
  const cx = 20 * T; const cy = Math.round(14.5 * T);
  for (const [r, c] of [[34, '#54483f'], [33, '#ab9b82'], [30, '#54483f']] as const) for (let a = 0; a < 360; a++) p.px(Math.round(cx + Math.cos(a * 0.01745) * r), Math.round(cy + Math.sin(a * 0.01745) * r * 0.76), c);
  for (const [dx, dy, l] of [[0, -1, 24], [0, 1, 24], [1, 0, 30], [-1, 0, 30]] as const) for (let i = 2; i < l; i++) { const k = Math.round((1 - i / l) * 4); p.rect(cx + dx * i - (dy ? k : 0), cy + dy * i - (dx ? k : 0), dy ? k * 2 + 1 : 1, dx ? k * 2 + 1 : 1, i % 2 ? '#5a4a40' : '#6a574a'); }
  p.ellipse(cx, cy, 4, 3, PAL.brass1).ellipse(cx, cy - 0.5, 3, 2, PAL.brass3);
}
const a0 = (x: number): number => x * T;

// ---------------------------------------------------------------- バルブ広場
const WATER_PIPE = { gold: ['#5a4a48', '#8f6a2c', '#d9a741', '#f7dc86'], silver: ['#3c4354', '#5f6a80', '#8d98ad', '#eef3fa'] } as const;
/** 足元の丸い格子 */
function grate(p: PixelCanvas, x: number, y: number): void {
  const X = Math.round(x * T); const Y = Math.round(y * T);
  p.ellipse(X, Y, 13, 9, PAL.ink).ellipse(X, Y, 12, 8, PAL.brass1).ellipse(X, Y - 0.5, 11, 7, PAL.brass2).ellipse(X, Y, 9, 5.6, '#1d1820');
  for (let i = -8; i < 9; i += 3) p.rect(X + i, Y - 4, 1, 9, PAL.iron1);
  p.rect(X - 7, Y - 7, 7, 1, PAL.brass3);
}
function valvePlaza(p: PixelCanvas): void {
  // 北の壁を下りる配管
  for (const fx of [12.4, 15.6, 24.2, 27.8, 37.2]) { const x = Math.round(fx * T); pipeV(p, x, T + 11, 20, COPPER, 5); flange(p, x - 1, 2 * T + 11, 7, 4, COPPER); shade(p, x + 5, T + 12, 2, 18, 0.35); }

  for (const { def, top, fenceY } of MAZES) {
    // 水に沈んだ管。同じ色のハンドルと噴き出し口をつないでいる
    const spots = { gold: [] as number[][], silver: [] as number[][] };
    def.rows.forEach((row, r) => row.forEach((i, c) => { if (!i) return; if (i.kind !== 'fixed') spots[i.kind].push([ISLAND_X[c] - 0.75, top[r] + 1]); for (const h of i.handles ?? []) spots[h].push([ISLAND_X[c] + 0.9, top[r] + 1]); }));
    for (const [k, dx, y] of [['gold', 0, top[0] + 2.35], ['silver', 0.45, top[1] + 2.3]] as const) {
      const xs = spots[k].map((s) => s[0]);
      const x0 = Math.min(...xs) + dx; const x1 = Math.max(...xs) + dx;
      pipeH(p, Math.round(x0 * T), Math.round(y * T), Math.round((x1 - x0) * T) + 5, WATER_PIPE[k], 5);
      for (const [sx, sy] of spots[k]) pipeV(p, Math.round((sx + dx) * T), Math.round(Math.min(sy, y) * T), Math.round(Math.abs(sy - y) * T) + 5, WATER_PIPE[k], 5);
    }
    shade(p, 22 * T, (fenceY + 0.6) * T, 17 * T, 7.2 * T, 0.28, '24,58,66');
  }
  for (const { grate: g, ashore } of MAZES) {
    grate(p, g.x, g.y);
    // 流されたときに上がる、水ぎわの小さな段
    for (let j = 0; j < 3; j++) p.rect((ashore.x - 0.7) * T, (Math.floor(ashore.y) + 0.02) * T - 1 - j * 3, 1.4 * T, 3, ['#4b4143', '#6b605a', '#8f867b'][j]);
  }
}

/** 水路の小島。w=横のタイル数。左上の格子に乗ると飛ぶ */
export const island = (w: number): Painter => (p) => {
  const W = w * T;
  p.rect(0, 3, W + 4, 34, '#1a343c').rect(2, 0, W, 33, PAL.ink);
  for (let y = 1; y < 27; y++) for (let x = 1; x < W - 1; x++) p.px(2 + x, y, y === 1 ? '#b8a88e' : plaza(x + 30, y + 7));
  p.rect(3, 27, W - 2, 5, '#5d5557').rect(3, 27, W - 2, 1, '#7f7670');
  for (let k = 4; k < W - 2; k += 9) p.rect(3 + k, 27, 1, 5, '#352f35');
  for (const x of [4, W - 2]) p.rect(x, 3, 2, 2, PAL.brass2).rect(x, 23, 2, 2, PAL.brass2);
  grate(p, (2 + 0.75 * T) / T, 1);
};

// ---------------------------------------------------------------- 時計塔
function tower(p: PixelCanvas): void {
  for (const { def, ledgeY } of GEAR_WALLS) {
    const y = Math.ceil(ledgeY) * T;
    p.rect(3 * T, y, 14 * T, 3, '#a8946f').rect(3 * T, y, 14 * T, 1, '#cdb98f').rect(3 * T, y + 3, 14 * T, 2, '#1b161e');
    // 歯車の裏を通る軸と、列ごとにレバーへ下りる棒
    const low = Math.max(...def.ys);
    if (def.split) def.xs.forEach((x, c) => {
      const lx = Math.round(def.levers[c] * T) - 2;
      pipeV(p, lx, y + 8, Math.round((low + 1.8) * T) - y - 8, BRASS, 5);
      for (const gy of def.ys) p.rect(lx, Math.round(gy * T) - 2, Math.round((x - def.levers[c]) * T) + 4, 4, PAL.ink).rect(lx, Math.round(gy * T) - 1, Math.round((x - def.levers[c]) * T) + 4, 2, PAL.brass1);
    });
    else for (const gy of def.ys) p.rect(4 * T, Math.round(gy * T) - 3, 12 * T, 6, '#2a3631').rect(4 * T, Math.round(gy * T) - 2, 12 * T, 1, '#688a79');
  }
  // 大時計の裏側
  const cx = 10 * T; const cy = 24;
  p.ellipse(cx, cy, 23, 22, PAL.ink).ellipse(cx, cy, 21, 20, PAL.brass1).ellipse(cx - 1, cy - 1, 20, 19, PAL.brass2).ellipse(cx, cy, 18, 17, '#d9cfae');
  for (let i = 0; i < 12; i++) p.rect(cx + Math.cos(i * 0.5236) * 15 - 1, cy + Math.sin(i * 0.5236) * 14 - 1, 2, 2, PAL.ink);
  p.line(cx, cy, cx - 9, cy, PAL.ink).line(cx, cy + 1, cx - 9, cy + 1, PAL.ink).line(cx, cy, cx - 10, cy - 11, PAL.ink).ellipse(cx, cy, 2, 2, PAL.hot1);
  for (const x of [5.4, 13.9]) { const X = Math.round(x * T); pipeV(p, X, T + 2, 30, IRON, 7); flange(p, X - 2, T + 10, 11, 5, IRON); }
}

// ---------------------------------------------------------------- 配電街
function alley(p: PixelCanvas): void {
  for (const { x: wx } of WIRES) {
    const x = Math.round(wx * T);
    p.rect(x - 2, 3 * T, 5, 10 * T, '#17131a').rect(x - 1, 3 * T, 3, 10 * T, '#3b3a45').rect(x, 3 * T, 1, 10 * T, '#6b4a4a');
    for (let y = 3.4; y < 13; y += 2.2) p.rect(x - 4, y * T, 9, 4, PAL.ink).rect(x - 3, y * T + 1, 7, 2, PAL.brass1).rect(x - 3, y * T + 1, 7, 1, PAL.brass3);
    p.rect(x - 5, 2 * T + 2, 11, 15, PAL.ink).rect(x - 4, 2 * T + 3, 9, 13, PAL.iron1).rect(x - 4, 2 * T + 3, 9, 1, PAL.iron3).rect(x - 2, 2 * T + 6, 5, 5, PAL.hot0);
  }
}

// ---------------------------------------------------------------- 溶鉱炉
function foundry(p: PixelCanvas): void {
  const mouth = (x: number, y: number) => { const X = Math.round(x * T); pipeV(p, X - 4, Math.round(y * T) - 30, 26, IRON, 9); flange(p, X - 6, Math.round(y * T) - 8, 13, 7, BRASS); p.rect(X - 4, Math.round(y * T) - 2, 9, 2, PAL.ink); };
  for (const x of HEARTH.lanes) mouth(x, HEARTH.mouthY);
  for (const x of PILOT.lanes) mouth(x, PILOT.mouthY);
  const X = Math.round(24.1 * T); const Y = Math.round((HEARTH.fireY + 0.3) * T); const w = 99;
  p.rect(X, Y, w, 13, PAL.ink).rect(X + 1, Y + 1, w - 2, 11, PAL.iron1).rect(X + 1, Y + 1, w - 2, 1, PAL.iron3).rect(X + 3, Y + 2, w - 6, 4, '#1b161e');
  for (let i = 6; i < w - 6; i += 9) p.rect(X + i, Y + 7, 5, 4, PAL.brass1).rect(X + i, Y + 7, 5, 1, PAL.brass3);
  // 炉へ続く、灰のこぼれた床
  for (let y = 14 * T; y < 18 * T; y++) for (let x = 9 * T; x < 20 * T; x++) { const d = Math.hypot((x - 14.5 * T) / 5, (y - 14 * T) / 3) / T; if (d < 1 && h2(x, y, 230) > d + 0.25) p.px(x, y, 'rgba(23,15,20,0.4)'); }
}
/** いちめんの霜。とけたところは下の絵が見える。k は場所ごとの霜の濃さ 0..1 */
export function frost(p: PixelCanvas, at: At, k: (x: number, y: number) => number = () => 1): void {
  const img = p.ctx.getImageData(p.ox, 0, p.w, p.h);
  const d = img.data;
  const mix = (i: number, r: number, g: number, b: number, a: number) => { d[i] += (r - d[i]) * a; d[i + 1] += (g - d[i + 1]) * a; d[i + 2] += (b - d[i + 2]) * a; };
  for (let y = 0; y < p.h; y++) for (let x = 0; x < p.w; x++) {
    const t = at(Math.floor(x / T), Math.floor(y / T)); const i = (y * p.w + x) * 4;
    const n = noise(x, y, 22, 11) * 0.6 + noise(x, y, 7, 12) * 0.4;
    const a = k(x, y);
    // 薄いうちは、まだらに。濃くなるほど全体へ広がる
    if (a <= 0) continue;
    if (t === '.') { mix(i, 206, 228, 244, n > 0.72 - a * 0.36 ? 0.3 + a * 0.3 : 0.34 * a * a); if (h2(x, y, 31) > 1 - 0.015 * a) mix(i, 255, 255, 255, 1); }
    else if (t === 'F') mix(i, 168, 206, 232, noise(x, y, 9, 15) > 0.95 - a * 0.4 ? 0.2 + a * 0.26 : 0.16 * a);
    else if (t === 'T') mix(i, 190, 214, 234, n > 0.9 - a * 0.4 ? 0.2 + a * 0.22 : 0.2 * a);
  }
  p.ctx.putImageData(img, p.ox, 0);
}
/** 道をふさぐ氷 */
function ice(p: PixelCanvas): void {
  for (const { at: r } of FOUNDRY.patches!) for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) {
    const X = x * T; const Y = y * T;
    for (let j = 0; j < T; j++) for (let i = 0; i < T; i++) p.px(X + i, Y + j, h2(Math.floor((X + i + Y + j) / 7), 2) > 0.5 ? '#a8d3e6' : '#8fc0d8');
    p.rect(X, Y, T, 2, '#dff2fb').rect(X + 2, Y + 5, 3, 7, '#c8e6f4').rect(X + 10, Y + 3, 1, 6, '#c8e6f4').rect(X, Y + 14, T, 2, '#6fa3bf');
  }
}

// ---------------------------------------------------------------- 大ボイラーの間
function hall(p: PixelCanvas): void {
  for (const x of [3.2, 5.1, 14.4, 16.2]) { const X = Math.round(x * T); pipeV(p, X, T, 3 * T - 3, IRON, 9); flange(p, X - 2, 2 * T + 6, 13, 5, IRON); flange(p, X - 2, 2 * T + 24 - T, 13, 5, IRON); }
  for (const x of [6.7, 13.0]) { const gx = Math.round(x * T); p.ellipse(gx, 2 * T + 2, 6, 6, PAL.ink).ellipse(gx, 2 * T + 2, 5, 5, PAL.brass2).ellipse(gx, 2 * T + 2, 3.6, 3.6, PAL.cream).line(gx, 2 * T + 2, gx + 2, 2 * T, PAL.hot1); }
  for (let x = 4 * T; x < 16 * T; x++) for (let y = 11 * T - 5; y < 11 * T; y++) p.px(x, y, (x + y) % 10 < 5 ? '#b8892f' : '#2a2126');
  for (let y = 6 * T; y < 11 * T; y++) for (let x = 4 * T; x < 16 * T; x++) { const d = Math.hypot(x - 10 * T, (y - 8.2 * T) * 1.7) / (5 * T); if (d < 1 && h2(x, y, 230) > d) p.px(x, y, d < 0.6 ? 'rgba(23,15,20,0.5)' : 'rgba(23,15,20,0.3)'); }
}

const DETAILS: Partial<Record<AreaId, (p: PixelCanvas) => void>> = { gate: gateYard, station, plaza: valvePlaza, tower, alley, foundry, hall };
/** 塔の歯車の壁には配管を通さない */
const PIPED: readonly AreaId[] = ['station', 'alley', 'foundry', 'hall'];

export const districtPainter = (area: AreaDef, o: { cold?: boolean } = {}): Painter => (p) => {
  const { rows, id } = area;
  const th: Theme = THEME[id as keyof typeof THEME];
  const at: At = (tx, ty) => { const row = rows[Math.max(0, Math.min(rows.length - 1, ty))]; return row[Math.max(0, Math.min(row.length - 1, tx))]; };
  const b = new Buf(p.w, p.h);
  base(b, at, () => th, id === 'gate' ? yard : id === 'tower' ? (x, y, t) => (t === '.' ? plate(x, y) : null) : undefined);
  weather(b, at, () => th);
  b.put(p.ctx, p.ox);
  if (PIPED.includes(id)) pipes(p, rows);
  else if (id === 'plaza') pipes(p, rows.slice(0, 9));
  litter(p, at, Math.round((p.w * p.h) / 1400), 95 + rows.length);
  DETAILS[id]?.(p);
  if (o.cold) { frost(p, at); ice(p); }
};
