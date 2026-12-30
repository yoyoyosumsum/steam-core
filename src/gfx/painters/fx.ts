import { PAL } from '../palette';
import type { Painter } from '../pixelCanvas';
import { R, ball, bayer, cylH, gear, layer } from './kit';

const steam: Painter = (p, f) => {
  const r = [3.4, 5, 6.2, 7][f];
  const keep = [1.2, 0.95, 0.62, 0.34][f];
  const blobs = [[0, 0, 0.85], [-0.5, 0.22, 0.6], [0.52, 0.12, 0.58], [-0.2, -0.42, 0.55], [0.3, -0.34, 0.5], [0.1, 0.42, 0.58]];
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
    let v = -1;
    for (const [bx, by, br] of blobs) v = Math.max(v, 1 - Math.hypot(x - 7.5 - bx * r, y - 7.5 - by * r) / (br * r));
    if (v < 0 || bayer(x, y) + 0.5 > keep) continue;
    p.px(x, y, v > 0.45 ? PAL.white : v > 0.18 ? PAL.steam : '#c8bfb8');
  }
};
const spark: Painter = (p, f) => {
  const c = [PAL.white, PAL.volt, PAL.hot3, PAL.hot2][f];
  const n = [1, 3, 3, 2][f];
  p.rect(3, 3, 2, 2, f < 3 ? PAL.white : c);
  for (let i = 1; i <= n; i++) {
    if (f === 3 && i === 1) continue;
    p.px(3 - i, 3 - i, c).px(4 + i, 4 + i, c).px(4 + i, 3 - i, c).px(3 - i, 4 + i, c);
    if (f < 3) p.rect(3, 3 - i, 2, 1, c).rect(3, 4 + i, 2, 1, c).rect(3 - i, 3, 1, 2, c).rect(4 + i, 3, 1, 2, c);
  }
};
const fxGear: Painter = (p, f) => layer(p, (q) => { gear(q, 7.5, 7.5, 6.6, 8, f * Math.PI / 16, R.brass, 2); });
const glow: Painter = (p) => {
  const g = p.ctx.createRadialGradient(p.ox + 32, 32, 0, p.ox + 32, 32, 32);
  g.addColorStop(0, 'rgba(255,255,255,0.95)'); g.addColorStop(0.35, 'rgba(255,255,255,0.42)'); g.addColorStop(0.7, 'rgba(255,255,255,0.1)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  p.ctx.fillStyle = g; p.ctx.fillRect(p.ox, 0, 64, 64);
};
const shield: Painter = (p) => layer(p, (q) => {
  cylH(q, 1, 2, 26, 5, R.brass);
  q.rect(4, 1, 20, 2, PAL.glass2).rect(4, 1, 20, 1, PAL.glass4).rect(6, 3, 16, 1, PAL.glass1);
  for (const x of [1, 24]) { q.rect(x, 1, 3, 6, PAL.copper2).rect(x, 1, 3, 1, PAL.copper3).rect(x, 6, 3, 1, PAL.copper0); }
  q.rect(12, 4, 4, 3, PAL.hot1).rect(13, 4, 2, 2, PAL.hot4);
});
const bulletSteam: Painter = (p, f) => layer(p, (q) => { ball(q, 3.5, 3.5, f ? 3 : 2.7, f ? 2.7 : 3, ['#a59da0', '#d6cec8', PAL.steam, PAL.white], 0); }, { outline: '#6f6672' });
const bulletVolt: Painter = (p, f) => layer(p, (q) => {
  const rows = f ? ['...HH.', '..HY..', '.HYH..', '.HYYH.', '..HYYH', '...HYH', '..HYH.', '.HYH..', '.HH...', '.H....'] : ['.HH...', '..YH..', '..HYH.', '.HYYH.', 'HYYH..', 'HYH...', '.HYH..', '..HYH.', '...HH.', '....H.'];
  q.sprite(1, 1, rows, { H: PAL.hot2, Y: PAL.hot4 });
}, { outline: PAL.hot0 });
const bulletCool: Painter = (p, f) => layer(p, (q) => {
  q.rect(1, 1, 6, 6, PAL.glass2).rect(1, 1, 6, 1, PAL.glass4).rect(1, 1, 1, 6, PAL.glass4).rect(1, 6, 6, 1, PAL.glass1).rect(6, 1, 1, 6, PAL.glass1);
  if (f) q.px(3, 4, PAL.white).px(4, 3, PAL.white).px(5, 2, PAL.white); else q.px(2, 4, PAL.white).px(3, 3, PAL.white).px(4, 2, PAL.white);
}, { outline: PAL.glass0 });

export const fxPainters: Record<string, Painter> = {
  fx_steam: steam, fx_spark: spark, fx_gear: fxGear, fx_glow: glow,
  shield, bullet_steam: bulletSteam, bullet_volt: bulletVolt, bullet_cool: bulletCool,
};
