import { TOWN_H, TOWN_ROWS, TOWN_W } from '../../data/townMap';
import { PAL } from '../palette';
import type { Painter } from '../pixelCanvas';
import { Buf, brickAt, flange, h2, noise, pipeH, pipeV, shade } from './util';

const T = 16;
const COPPER = [PAL.copper0, PAL.copper1, PAL.copper2, PAL.copper3] as const;
const BRASS = [PAL.brass0, PAL.brass1, PAL.brass2, PAL.brass3] as const;
const IRON = [PAL.iron0, PAL.iron1, PAL.iron2, PAL.iron3] as const;
export const WALL_BRICK = { gap: '#3b2427', tones: ['#6c3d38', '#74413a', '#80493e', '#673834'], hi: '#94584a' };
const HALL_BRICK = { gap: '#2b2129', tones: ['#4a3740', '#523d43', '#443239'], hi: '#66494a' };
const OUT_BRICK = { gap: '#443a3d', tones: ['#6b5f5c', '#756861', '#625653'], hi: '#8c7d72' };

const at = (tx: number, ty: number): string => TOWN_ROWS[ty]?.[tx] ?? '#';
const tileAt = (x: number, y: number): string => at(Math.floor(x / T), Math.floor(y / T));

/** 小石を敷いた路面。rowH段ごとに幅のゆらぐ石を並べる */
export function stones(x: number, y: number, rowH: number, w: number, tones: readonly string[], gap: string, hi: string, lo: string, seed: number): string {
  const r = Math.floor(y / rowH);
  const ly = y - r * rowH;
  const off = Math.floor(h2(r, 7, seed) * w);
  const xx = x + off + 1000 * w;
  const c = Math.floor(xx / w);
  const jl = h2(c, r, seed + 1) > 0.6 ? 1 : 0;
  const jr = h2(c + 1, r, seed + 1) > 0.6 ? 1 : 0;
  const lx = xx - c * w - jl;
  const len = w - 1 + jr - jl;
  if (ly === rowH - 1 || lx < 0 || lx >= len) return gap;
  const corner = (lx === 0 || lx === len - 1) && (ly === 0 || ly === rowH - 2);
  if (corner) return gap;
  const v = h2(c, r, seed + 2);
  if (ly === 0) return v > 0.35 ? hi : tones[0];
  if (ly === rowH - 2 || lx === len - 1) return lo;
  return tones[Math.floor(v * tones.length)];
}

function paintBase(b: Buf): void {
  const cx = 20 * T; const cy = 23 * T;
  for (let y = 0; y < b.h; y++) for (let x = 0; x < b.w; x++) {
    let t = tileAt(x, y);
    const lx = x % T; const ly = y % T;
    let c: string = PAL.ink;
    // 広場は円形。門へ続く帯だけは円の外まで敷石を伸ばす
    if (t === '.' || t === ':') {
      const inside = Math.hypot(x - cx, (y - cy) * 1.25) < 108;
      t = inside || (t === ':' && x >= 18 * T && x < 22 * T && y > 24 * T) ? ':' : '.';
    }
    if (t === 'g' || t === 'G') {
      // 門から崖へ続く砂利道。縁はなだらかに揺らす
      const k = (y - 31 * T) / (6 * T);
      const l = (16.6 + k * 1.1) * T + (noise(3, y, 9, 80) - 0.5) * 12; const r = (22.9 - k * 1.9) * T + (noise(9, y, 9, 83) - 0.5) * 12;
      const e = (h2(x, y, 81) - 0.5) * 5;
      t = x + e > l && x + e < r ? 'g' : 'G';
    }
    switch (t) {
      case '.': c = stones(x, y, 5, 8, ['#6d6360', '#756a64', '#655b59', '#7a6e66'], '#463e41', '#8b7e74', '#574e4e', 1); break;
      case ':': {
        // 広場: 中心から輪になった敷石
        const dx = x - cx; const dy = (y - cy) * 1.25;
        const d = Math.hypot(dx, dy);
        const ring = Math.floor(d / 9);
        const lr = d - ring * 9;
        const segs = Math.max(8, Math.round(ring * 4.4));
        const a = ((Math.atan2(dy, dx) / (Math.PI * 2) + 1 + ring * 0.37) % 1) * segs;
        const seg = Math.floor(a);
        const la = (a - seg) * ((d * Math.PI * 2) / segs);
        if (lr < 1 || la < 1) c = '#54483f';
        else {
          const v = h2(seg, ring, 5);
          c = ring % 4 === 3 ? (v > 0.5 ? '#9a7350' : '#8d6848') : ['#8b7d6c', '#93856f', '#827566', '#9a8b75'][Math.floor(v * 4)];
          if (lr < 2) c = ring % 4 === 3 ? '#b58a5e' : '#ab9b82';
        }
        break;
      }
      case '=': {
        const px = x % 32; const py = y % 32;
        c = (Math.floor(x / 32) + Math.floor(y / 32)) % 2 ? '#514f5b' : '#4b4955';
        if (px === 0 || py === 0) c = '#2f2c37'; else if (px === 1 || py === 1) c = '#6b6a77';
        else if ((px === 4 || px === 28) && (py === 4 || py === 28)) c = '#8a8a96';
        else if ((px === 5 || px === 29) && (py === 5 || py === 29)) c = '#2f2c37';
        else if ((px + py) % 8 === 0 && py % 8 === (px % 16 < 8 ? 3 : 5)) c = '#605e6b';
        break;
      }
      case '%': c = lx % 4 === 0 || ly % 4 === 0 ? ((lx + ly) % 8 === 0 ? '#8a8a96' : '#5d5c69') : '#1d1820'; if (lx === 0 || ly === 0) c = '#6b6a77'; break;
      case '~': c = '#23424a'; break;
      case 'H': c = ly % 5 === 4 ? '#2c2329' : ly % 5 === 0 ? '#a67a55' : h2(Math.floor(y / 5), 3) > 0.5 ? '#875b41' : '#7d533b'; break;
      case 'g': c = stones(x, y, 4, 5, ['#8f7a62', '#87725c', '#978268'], '#6d5a4a', '#a8927a', '#7a6652', 9); break;
      case 'G': {
        const v = noise(x, y, 14, 21) * 0.7 + h2(x, y, 3) * 0.3;
        c = v > 0.62 ? '#6f7a4c' : v > 0.42 ? '#606c44' : v > 0.28 ? '#54603e' : '#4a5438';
        break;
      }
      case '+': {
        const py = y - 26 * T;
        c = h2(x, y, 4) > 0.55 ? '#5c5250' : h2(x, y, 6) > 0.4 ? '#4c4344' : '#6b605a';
        if (x % 11 < 6 && py > 6 && py < 28) c = py === 7 ? '#8a6146' : py === 27 ? '#3d2a23' : h2(x, py, 8) > 0.7 ? '#5d3f2e' : '#6a4632';
        if (py === 10 || py === 22) c = '#b4b5b8'; else if (py === 11 || py === 23) c = '#85868f'; else if (py === 12 || py === 24) c = '#3b3a45';
        break;
      }
      case 'T': {
        const e = stones(x, y, 8, 12, ['#5a4c4d', '#635453', '#544748'], '#3a2f33', '#786664', '#4a3e40', 31);
        c = e; break;
      }
      case 'F': {
        const col = y < 5 * T ? HALL_BRICK : y > 28 * T ? OUT_BRICK : WALL_BRICK;
        c = brickAt(x, y, col, 40); break;
      }
      case 's': c = '#cfc3bd'; break;
      default: c = '#1b161e';
    }
    b.set(x, y, c);
  }
}

/** 苔・すす・錆・ひびなど、タイルの繰り返しを崩す汚し */
function weather(b: Buf): void {
  for (let y = 0; y < b.h; y++) for (let x = 0; x < b.w; x++) {
    const t = tileAt(x, y);
    if (t === '#' || t === 's' || t === '~') continue;
    if (t === '.' || t === ':' || t === '+' || t === '=') {
      const n = noise(x, y, 46, 51);
      const m = 0.86 + n * 0.26;
      b.mul(x, y, m, m, m * 1.01);
      // 溶鉱炉のまわりは煤で黒く、赤みがかる
      const dF = Math.hypot(x - 33 * T, (y - 14.5 * T) * 1.4) / (6 * T);
      if (dF < 1) { const k = 1 - (1 - dF) * (0.35 + 0.25 * noise(x, y, 9, 77)); b.mul(x, y, k * 1.03, k * 0.98, k * 0.97); }
      // 苔: 壁ぎわ・水路ぎわの石の隙間に
      if (t === '.' || t === ':') {
        const nearWall = at(Math.floor(x / T), Math.floor((y - 10) / T)) === 'F' || at(Math.floor(x / T), Math.floor((y + 12) / T)) === '~' || at(Math.floor(x / T), Math.floor((y - 12) / T)) === '~' || x < T * 1.7 || x > b.w - T * 1.7;
        const mo = noise(x, y, 11, 63);
        if (nearWall ? mo > 0.6 : mo > 0.86) if (h2(x, y, 64) > 0.45) b.set(x, y, h2(x, y, 65) > 0.6 ? '#76845a' : PAL.moss);
      }
      // 濡れ・油染み
      const oil = noise(x, y, 17, 90);
      if (oil > 0.82) b.mul(x, y, 0.8, 0.8, 0.86);
    }
    if (t === 'F') {
      const ty = Math.floor(y / T);
      const topY = at(Math.floor(x / T), ty - 1) === 'F' ? (ty - 1) * T : ty * T;
      const d = y - topY;
      // 上端は笠木の影、下端は湿って暗い
      if (d < 5) b.mul(x, y, 0.62 + d * 0.05);
      if (d > 25) b.mul(x, y, 0.9 - (d - 25) * 0.035, 0.92 - (d - 25) * 0.03, 0.9 - (d - 25) * 0.03);
      const s = noise(x, y / 3, 8, 71);
      if (s > 0.62) b.mul(x, y, 0.84, 0.82, 0.84);
      if (s < 0.2 && h2(x, y, 72) > 0.5) b.mul(x, y, 1.12, 1.08, 1.04);
    }
    if (t === 'T') { const m = 0.84 + noise(x, y, 20, 33) * 0.3; b.mul(x, y, m); }
    if (t === 'g') { const m = 0.9 + noise(x, y, 16, 35) * 0.22; b.mul(x, y, m); }
  }
}

/** 建物や壁が落とす影と、角の光 */
function edges(b: Buf): void {
  for (let y = 0; y < b.h; y++) for (let x = 0; x < b.w; x++) {
    const tx = Math.floor(x / T); const ty = Math.floor(y / T);
    const t = at(tx, ty); const ly = y % T; const lx = x % T;
    const walk = '.:=%gG+H'.includes(t);
    if (walk) {
      if (at(tx, ty - 1) === 'F' && ly < 7) b.mul(x, y, 0.55 + ly * 0.06);
      if ('TF'.includes(at(tx - 1, ty)) && lx < 5) b.mul(x, y, 0.66 + lx * 0.07);
    }
    if (t === 'T') {
      if (at(tx, ty + 1) === 'F' || at(tx, ty + 1) !== 'T' && ly > 12) {
        if (ly === 15) b.set(x, y, '#2a2126'); else if (ly === 14) b.set(x, y, '#8f7b74'); else if (ly === 13) b.set(x, y, '#a89388');
      }
      if (at(tx, ty - 1) !== 'T' && ly < 2) b.set(x, y, ly === 0 ? '#2a2126' : '#7d6b67');
      if (at(tx + 1, ty) !== 'T' && at(tx + 1, ty) !== 'F' && tx + 1 < TOWN_W && lx > 13) b.set(x, y, lx === 15 ? '#2a2126' : '#4a3e40');
      if (at(tx - 1, ty) !== 'T' && tx > 0 && lx < 2) b.set(x, y, lx === 0 ? '#2a2126' : '#7d6b67');
    }
  }
}

function canal(b: Buf): void {
  for (let x = 0; x < b.w; x++) for (let y = 18 * T; y < 20 * T; y++) {
    if (tileAt(x, y) !== '~') continue;
    const d = y - 18 * T;
    if (d < 9) {
      // 北側の護岸の正面が見える
      let c = brickAt(x, y, { gap: '#352f35', tones: ['#5d5557', '#665d5c', '#554d51'], hi: '#7f7670' }, 44, 10, 5);
      if (d === 0) c = '#a49a8c'; else if (d === 1) c = '#7f7670';
      b.set(x, y, c);
      if (d > 5) b.mul(x, y, 0.6, 0.72, 0.7);
      if (noise(x, 0, 6, 47) > 0.62 && d > 3 && h2(x, y, 48) > 0.35) b.set(x, y, '#5b7350');
    } else if (d > 30) b.set(x, y, '#8f867b');
    else if (d > 29) b.set(x, y, '#2c2a30');
  }
}

function roofs(p: Parameters<Painter>[0]): void {
  // 街の外にひろがる屋根なみ。暗い色の瓦屋根と煙突のシルエット
  const block = (x0: number, w: number, base: number, seed: number) => {
    let x = x0;
    let i = 0;
    while (x < x0 + w) {
      const ww = Math.min(26 + Math.floor(h2(i, seed, 1) * 22), x0 + w - x);
      const hh = 34 + Math.floor(h2(i, seed, 2) * 40);
      const y = base - hh;
      const tone = ['#2f262e', '#352a31', '#2a222b'][Math.floor(h2(i, seed, 3) * 3)];
      p.rect(x, y, ww, hh, tone).rect(x, y, ww, 2, '#4b3b40').rect(x + ww - 1, y, 1, hh, '#1b161e');
      for (let r = y + 5; r < base; r += 5) {
        p.rect(x, r, ww - 1, 1, '#221b24');
        for (let k = (r % 2) * 3; k < ww - 1; k += 6) p.px(x + k, r - 1, '#221b24').px(x + k, r - 2, '#221b24');
      }
      if (h2(i, seed, 4) > 0.4) {
        const cx = x + 4 + Math.floor(h2(i, seed, 5) * Math.max(1, ww - 14));
        const ch = 12 + Math.floor(h2(i, seed, 6) * 14);
        p.rect(cx, y - ch, 7, ch + 6, '#3b2d33').rect(cx, y - ch, 2, ch + 6, '#4d3b3f').rect(cx - 1, y - ch - 2, 9, 3, '#4d3b3f').rect(cx - 1, y - ch + 1, 9, 1, '#1b161e');
      }
      if (h2(i, seed, 7) > 0.5) {
        const wx = x + 6 + Math.floor(h2(i, seed, 8) * Math.max(1, ww - 16));
        p.rect(wx, y + 12, 7, 8, '#1b161e').rect(wx + 1, y + 13, 5, 6, '#3f3444').rect(wx + 3, y + 13, 1, 6, '#1b161e');
      }
      x += ww;
      i++;
    }
  };
  for (const [bx, bw] of [[0, 12 * T], [28 * T, 12 * T]] as const) {
    p.rect(bx, 0, bw, 9 * T, '#1f1a24');
    block(bx, bw, 3 * T, 101 + bx);
    block(bx, bw, 5 * T + 6, 102 + bx);
    block(bx, bw, 7 * T + 4, 103 + bx);
    block(bx, bw, 9 * T, 104 + bx);
  }
}

function details(p: Parameters<Painter>[0]): void {
  // 雲海: もこもこの蒸気
  const puffRow = (row: number, off: number) => {
    for (let x = -6; x < 40 * T + 6; x += 9) {
      const tx = Math.floor((x + off) / T);
      const s = TOWN_ROWS.findIndex((r, i) => i >= 31 && r[Math.max(0, Math.min(39, tx))] === 's');
      if (s < 0) continue;
      const y = s * T + row * 9 + Math.floor(h2(x, row, 7) * 7) + 3;
      const r = 8 + Math.floor(h2(x, row, 8) * 5);
      p.ellipse(x + off, y + 2, r, r * 0.8, row === 0 ? '#a99aa0' : '#b9aaab').ellipse(x + off - 1, y, r - 1, r * 0.7, row === 0 ? '#c4b6b2' : '#d3c7c0').ellipse(x + off - 2, y - 2, r * 0.6, r * 0.4, '#e6dcd2');
    }
  };
  for (let row = 0; row < 14; row++) puffRow(row, (row % 2) * 5);

  // 雲海をわたる渡り板。手すりと支柱、地下へ下りる段
  const gy = 36 * T;
  for (const x of [17 * T, 21 * T - 3]) {
    p.rect(x, gy - 2, 3, 3 * T + 2, PAL.brass1).rect(x, gy - 2, 1, 3 * T + 2, PAL.brass3).rect(x + 2, gy - 2, 1, 3 * T + 2, PAL.brass0);
    for (let y = gy - 3; y < 39 * T; y += 14) p.rect(x - 1, y, 5, 5, PAL.ink).rect(x, y + 1, 3, 3, PAL.brass2).rect(x, y + 1, 3, 1, PAL.brass3);
  }
  p.rect(17 * T + 3, gy - 2, 4 * T - 6, 2, PAL.iron3).rect(17 * T + 3, gy, 4 * T - 6, 1, '#2f2c37');
  for (let j = 0; j < T; j++) p.rect(17 * T + 3, 38 * T + j, 4 * T - 6, 1, `rgba(23,19,26,${(0.75 * j / T).toFixed(3)})`);

  // 草むらの葉と小石
  for (let i = 0; i < 620; i++) {
    const x = Math.floor(h2(i, 1, 200) * 640); const y = 31 * T + Math.floor(h2(i, 2, 200) * 5 * T);
    const t = tileAt(x, y);
    if (t === 'G') {
      const k = h2(i, 3, 200);
      if (k < 0.72) p.px(x, y, '#8a955c').px(x, y + 1, '#6f7a4c').px(x + 2, y + 1, '#8a955c').px(x + 1, y + 2, '#434c33');
      else if (k < 0.8) p.px(x, y, PAL.brass3).px(x, y + 1, '#54603e');
      else if (k < 0.88) p.rect(x, y, 3, 2, '#a49a8c').rect(x, y + 2, 3, 1, '#3f4632');
    } else if (t === 'g' && h2(i, 4, 200) > 0.6) p.rect(x, y, 2, 1, '#b9a488').px(x, y + 1, '#65533f');
  }

  // 石畳の欠けと水たまり
  for (let i = 0; i < 230; i++) {
    const x = Math.floor(h2(i, 1, 210) * 640); const y = 12 * T + Math.floor(h2(i, 2, 210) * 16 * T);
    const t = tileAt(x, y);
    if (t !== '.' && t !== ':') continue;
    const k = h2(i, 3, 210);
    if (k < 0.35) p.line(x, y, x + 3, y + 2, '#3a3237').line(x + 3, y + 2, x + 2 + Math.floor(h2(i, 5, 210) * 6), y + 5, '#3a3237');
    else if (k < 0.5) p.rect(x, y, 4, 2, '#4d4446').rect(x + 1, y + 1, 4, 2, '#3f373b');
    else if (k < 0.56 && tileAt(x + 14, y + 6) === t) p.ellipse(x + 7, y + 3, 8, 3, '#4a5560').ellipse(x + 7, y + 3, 6, 2, '#5a6b76').rect(x + 4, y + 2, 4, 1, '#93a7ac');
    else if (k < 0.62) p.rect(x, y, 2, 2, PAL.brass1).px(x, y, PAL.brass3); // 落ちたネジ
  }
  // マンホール
  for (const [mx, my] of [[12.8, 26.6], [30, 26.4], [13.4, 16.4], [26.6, 16.2], [19.5, 16.6], [24.6, 24.6], [15.6, 22.8]] as const) {
    const x = Math.round(mx * T); const y = Math.round(my * T);
    p.ellipse(x, y, 9, 6, '#2f2a32').ellipse(x, y - 0.5, 8, 5, PAL.iron1).ellipse(x, y, 6.5, 3.8, PAL.iron0);
    for (let i = -5; i <= 5; i += 2) p.rect(x + i, y - 2, 1, 5, '#17131a');
    p.rect(x - 5, y - 5, 6, 1, PAL.iron3);
  }

  // 北の壁: 太い銅の配管、窓、ポスター、排気口
  const wy = 10 * T;
  pipeH(p, T, wy + 5, 17 * T, COPPER, 6); pipeH(p, 22 * T, wy + 5, 17 * T, COPPER, 6);
  pipeH(p, T, wy + 21, 6 * T, IRON, 4); pipeH(p, 30 * T, wy + 21, 9 * T, IRON, 4);
  for (const fx of [1.4, 9.6, 16.2, 23.4, 28.6, 37.6]) {
    flange(p, Math.round(fx * T), wy + 3, 5, 10, COPPER);
    pipeV(p, Math.round(fx * T), wy + 13, 19, COPPER, 5);
    flange(p, Math.round(fx * T) - 1, wy + 27, 7, 4, COPPER);
    shade(p, Math.round(fx * T) + 5, wy + 14, 2, 17, 0.35);
  }
  shade(p, T, wy + 11, 17 * T, 2, 0.35); shade(p, 22 * T, wy + 11, 17 * T, 2, 0.35);
  for (const [x, s] of [[12.2, 1], [28.3, 0], [37.9, 2]] as const) {
    const px = Math.round(x * T) + 2; const py = wy + 15;
    p.rect(px, py, 11, 14, '#2a2126').rect(px, py, 10, 13, '#d8c49a').rect(px, py, 10, 1, '#efdfb8');
    if (s === 0) p.ellipse(px + 4.5, py + 5, 3, 3, PAL.copper1).ellipse(px + 4.5, py + 5, 1, 1, '#d8c49a').rect(px + 2, py + 10, 6, 1, '#6a4632');
    if (s === 1) p.rect(px + 2, py + 2, 6, 5, PAL.hot1).rect(px + 3, py + 3, 1, 2, '#efdfb8').rect(px + 2, py + 9, 6, 1, '#6a4632').rect(px + 2, py + 11, 4, 1, '#6a4632');
    if (s === 2) { for (let i = 0; i < 5; i++) p.rect(px + 2, py + 2 + i * 2, 6 - (i % 2) * 2, 1, '#6a4632'); }
  }

  // 南の壁(外側): 石の控え壁、紋章、配管
  const sy = 29 * T;
  for (const bx of [0, 4.5, 9, 13.5, 24.5, 29, 33.5, 38]) {
    const x = Math.round(bx * T);
    p.rect(x, sy - 2, 18, 34, '#7a6c66').rect(x, sy - 2, 2, 34, '#97877c').rect(x + 16, sy - 2, 2, 34, '#4b4143').rect(x - 1, sy - 4, 20, 3, '#a49a8c').rect(x - 1, sy - 1, 20, 1, '#443a3d');
    for (let j = 6; j < 32; j += 7) p.rect(x + 2, sy + j, 14, 1, '#5b5050');
    p.rect(x - 1, sy + 28, 20, 4, '#675a57').rect(x - 1, sy + 28, 20, 1, '#8c7d72');
    shade(p, x + 18, sy + 1, 3, 31, 0.35);
  }
  pipeH(p, 0, sy + 9, 17 * T + 8, BRASS, 5); pipeH(p, 22 * T + 8, sy + 9, 17 * T + 8, BRASS, 5);
  for (const bx of [2.6, 7.4, 11.9, 15.4, 23.2, 27.2, 31.8, 36.4]) flange(p, Math.round(bx * T), sy + 7, 4, 9, BRASS);
  for (let x = 0; x < 640; x++) if (tileAt(x, sy + 30) === 'F' && noise(x, 0, 5, 220) > 0.55) for (let j = 0; j < 6 + h2(x, 1, 221) * 5; j++) if (h2(x, j, 222) > 0.3) p.px(x, sy + 31 - j, j < 3 ? '#606c44' : '#54603e');

  // 大ボイラー室の奥の壁
  const hy = 2 * T;
  for (const x of [13.2, 15.1, 24.4, 26.2]) { pipeV(p, Math.round(x * T), T, 3 * T - 3, IRON, 9); flange(p, Math.round(x * T) - 2, hy + 6, 13, 5, IRON); flange(p, Math.round(x * T) - 2, hy + 24, 13, 5, IRON); }
  pipeH(p, 13 * T, hy + 12, 14 * T, COPPER, 8); shade(p, 13 * T, hy + 20, 14 * T, 3, 0.4);
  for (const x of [14, 17, 22.4, 25.6]) flange(p, Math.round(x * T), hy + 10, 6, 12, COPPER);
  // 計器
  for (const x of [16.7, 23.0]) {
    const gx = Math.round(x * T); const gy = hy + 6;
    p.ellipse(gx, gy, 6, 6, PAL.ink).ellipse(gx, gy, 5, 5, PAL.brass2).ellipse(gx, gy, 3.6, 3.6, PAL.cream).line(gx, gy, gx + 2, gy - 2, PAL.hot1);
  }
  // 床の警告縞と、ボスの足元の焦げ
  for (let x = 14 * T; x < 26 * T; x++) for (let y = 8 * T - 5; y < 8 * T; y++) if (tileAt(x, y) === '=') p.px(x, y, (x + y) % 10 < 5 ? '#b8892f' : '#2a2126');
  for (let y = 4 * T; y < 7 * T; y++) for (let x = 15 * T; x < 25 * T; x++) {
    const d = Math.hypot(x - 20 * T, (y - 5.8 * T) * 1.7) / (4 * T);
    if (d < 1 && h2(x, y, 230) > d) p.px(x, y, d < 0.6 ? 'rgba(23,15,20,0.55)' : 'rgba(23,15,20,0.32)');
  }
  // 橋の手すり側板と影
  for (const [bx, bw] of [[5, 2], [18, 4], [33, 2]] as const) {
    const x = bx * T; const w = bw * T;
    p.rect(x, 18 * T, 2, 32, PAL.brass1).rect(x, 18 * T, 1, 32, PAL.brass3).rect(x + w - 2, 18 * T, 2, 32, PAL.brass1).rect(x + w - 1, 18 * T, 1, 32, PAL.brass0);
    for (let y = 18 * T; y < 20 * T; y += 8) p.rect(x, y, 3, 3, PAL.brass2).rect(x + w - 3, y, 3, 3, PAL.brass2);
    shade(p, x + w, 18 * T + 9, 4, 20, 0.4);
  }
  // 線路の車止め
  p.rect(9 * T - 2, 26 * T + 5, 6, 22, PAL.ink).rect(9 * T - 1, 26 * T + 6, 4, 20, PAL.hot1).rect(9 * T - 1, 26 * T + 10, 4, 3, PAL.cream).rect(9 * T - 1, 26 * T + 18, 4, 3, PAL.cream);
}

export const groundPainter: Painter = (p) => {
  const b = new Buf(p.w, p.h);
  paintBase(b);
  weather(b);
  canal(b);
  edges(b);
  b.put(p.ctx, p.ox);
  roofs(p);
  details(p);
};
export const GROUND_TEX = { w: TOWN_W * 32, h: TOWN_H * 32 };
