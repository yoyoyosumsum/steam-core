#!/usr/bin/env python3
"""DotGothic16 の字形を「16pxで1ドット=ちょうど1画素」に整列させて woff2 にする。

元の字形は1ドットの間隔が約61.7/1000em（=16.2分割）で、16px描画だと必ずにじむ。
各頂点を最寄りのドット境界へ寄せ、62.5/1000em 間隔に置き直す。
使い方: python3 scripts/snap-font.py DotGothic16-Regular.ttf out.woff2   （要 fonttools, brotli）
"""
import sys
from fontTools.ttLib import TTFont
from fontTools.pens.recordingPen import DecomposingRecordingPen
from fontTools.pens.ttGlyphPen import TTGlyphPen

PITCH, X0, Y0, UNIT = 61.7, 36.5, -22.0, 62.5
src, dst = sys.argv[1:3]
f = TTFont(src)


def snapper(vals, base):
    """字ごとにドットの位相が半ドットずれていることがあるので、いちばん合う位相を探してから寄せる"""
    if not vals:
        return lambda v: 0
    err = lambda o: sum(min(((v - o) / PITCH) % 1, 1 - ((v - o) / PITCH) % 1) ** 2 for v in vals)
    # 元の位相を優先し、明らかに良い時だけずらす
    best = min((base + d for d in range(-30, 32, 1)), key=lambda o: (err(o) + 0.0004 * len(vals) * abs(o - base) / 30))
    return lambda v: round(round((v - best) / PITCH) * UNIT)


gs = f.getGlyphSet()
glyf = f['glyf']
new = {}
for name in f.getGlyphOrder():
    rec = DecomposingRecordingPen(gs)
    gs[name].draw(rec)
    pts = [p for _, a in rec.value for p in a if p is not None]
    sx, sy = snapper([p[0] for p in pts], X0), snapper([p[1] for p in pts], Y0)
    pen = TTGlyphPen(None)
    for op, args in rec.value:
        getattr(pen, op)(*[p if p is None else (sx(p[0]), sy(p[1])) for p in args])
    new[name] = pen.glyph()
for name, g in new.items():
    glyf[name] = g
    adv, _ = f['hmtx'][name]
    g.recalcBounds(glyf)
    f['hmtx'][name] = (adv, getattr(g, 'xMin', 0) if g.numberOfContours else 0)
for t in ('fpgm', 'prep', 'cvt ', 'gasp', 'DSIG', 'GPOS', 'GSUB', 'vhea', 'vmtx', 'VORG'):
    if t in f:
        del f[t]
for rec in f['name'].names:
    if rec.nameID in (1, 3, 4, 6, 16):
        rec.string = 'DotGothic16Snapped'
f.flavor = 'woff2'
f.save(dst)
print(dst)
